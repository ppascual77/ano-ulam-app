import ActivityKit
import ExpoModulesCore

// The cook timer's Live Activity (lock screen + Dynamic Island), one per
// meal, drawn by the widget in targets/live-timer. The app shows, updates and
// ends it; iOS draws the countdown itself, so nothing here ticks.

struct TimerPayload: Record {
  @Field var label: String = ""
  @Field var context: String = ""
  @Field var headline: String = ""
  @Field var mealName: String = ""
  @Field var stepCount: Int = 0
  @Field var step: Int = 0
  /** Running: when it ends, ms since 1970. nil while paused. */
  @Field var endAt: Double? = nil
  @Field var total: Double = 0
  @Field var left: Double = 0
  @Field var paused: Bool = false
  @Field var done: Bool = false
  @Field var question: String? = nil
  @Field var more: Int = 0

  var state: LiveTimerAttributes.ContentState {
    LiveTimerAttributes.ContentState(
      label: label,
      context: context,
      headline: headline.isEmpty ? label : headline,
      mealName: mealName,
      stepCount: stepCount,
      step: step,
      endAt: endAt.map { $0 / 1000 },
      total: total,
      left: left,
      paused: paused,
      done: done,
      question: question,
      more: more
    )
  }

  /** Running: stale at its end, when the widget shows "Time's up" by itself
   *  (the app may be closed by then). */
  var staleDate: Date? {
    guard !paused, !done, let endAt else { return nil }
    return Date(timeIntervalSince1970: endAt / 1000)
  }
}

private func activity(for mealKey: String) -> Activity<LiveTimerAttributes>? {
  Activity<LiveTimerAttributes>.activities.first { $0.attributes.mealKey == mealKey && $0.activityState == .active }
}

public final class LiveTimerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("LiveTimer")

    /** Live Activities allowed (Settings > AnoUlam > Live Activities). */
    Function("isEnabled") { () -> Bool in
      ActivityAuthorizationInfo().areActivitiesEnabled
    }

    /** Meals with a timer activity showing now (after a relaunch, too). */
    Function("activeMeals") { () -> [String] in
      Activity<LiveTimerAttributes>.activities.filter { $0.activityState == .active }.map { $0.attributes.mealKey }
    }

    /** Shows the meal's timer, or updates the one showing. */
    AsyncFunction("show") { (mealKey: String, payload: TimerPayload) -> Bool in
      let content = ActivityContent(state: payload.state, staleDate: payload.staleDate)
      if let current = activity(for: mealKey) {
        await current.update(content)
        return true
      }
      guard ActivityAuthorizationInfo().areActivitiesEnabled else { return false }
      do {
        _ = try Activity.request(attributes: LiveTimerAttributes(mealKey: mealKey), content: content, pushType: nil)
        return true
      } catch {
        return false
      }
    }

    /** Ends the meal's timer: at once, or (time's up) showing the final
     *  state for `dismissAfter` seconds. */
    AsyncFunction("end") { (mealKey: String, payload: TimerPayload?, dismissAfter: Double) in
      for current in Activity<LiveTimerAttributes>.activities where current.attributes.mealKey == mealKey {
        let final = payload.map { ActivityContent(state: $0.state, staleDate: nil) }
        let policy: ActivityUIDismissalPolicy = dismissAfter > 0 ? .after(Date().addingTimeInterval(dismissAfter)) : .immediate
        await current.end(final, dismissalPolicy: policy)
      }
    }

    /** Ends every timer activity not in `keep` (left over from before). */
    AsyncFunction("endAllExcept") { (keep: [String]) in
      for current in Activity<LiveTimerAttributes>.activities where !keep.contains(current.attributes.mealKey) {
        await current.end(nil, dismissalPolicy: .immediate)
      }
    }
  }
}
