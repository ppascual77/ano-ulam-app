import ActivityKit
import SwiftUI
import WidgetKit

// The cook timer on the lock screen and in the Dynamic Island, for the
// meal's timer that ends soonest (docs/live-activity-plan.md).
//   running   the step and label, a live countdown and progress bar drawn
//             by iOS (the app never ticks it), the doneness question
//   paused    the time left, frozen and grey
//   time's up orange "Time's up": the app says so when it sees the end, and
//             with the app closed the activity goes stale at the end time
//             and shows the same by itself
// A tap opens cook mode on the timer's step (anoulam://cook-timer).

private let green = Color("brandGreen")
private let orange = Color("brandOrange")
private let ink = Color("inkEmphasis")
private let subtle = Color("inkSubtle")

private func cookLink(_ context: ActivityViewContext<LiveTimerAttributes>) -> URL? {
  var parts = URLComponents()
  parts.scheme = "anoulam"
  parts.host = "cook-timer"
  parts.queryItems = [
    URLQueryItem(name: "meal", value: context.attributes.mealKey),
    URLQueryItem(name: "step", value: String(context.state.step)),
  ]
  return parts.url
}

private func clock(_ seconds: Double) -> String {
  let s = max(0, Int(seconds.rounded()))
  return s >= 3600 ? String(format: "%d:%02d:%02d", s / 3600, (s % 3600) / 60, s % 60) : String(format: "%d:%02d", s / 60, s % 60)
}

/** "Step 3 of 6" ("Step 3" when the step count is unknown). */
private func stepLine(_ state: LiveTimerAttributes.ContentState) -> String {
  state.stepCount > 0 ? "Step \(state.step + 1) of \(state.stepCount)" : "Step \(state.step + 1)"
}

/** The run as a date range, never backwards (a range whose start is after
 *  its end would crash the view). */
private func runRange(_ state: LiveTimerAttributes.ContentState) -> ClosedRange<Date>? {
  guard let endAt = state.endAt else { return nil }
  let end = Date(timeIntervalSince1970: endAt)
  let start = end.addingTimeInterval(-max(state.total, 1))
  return start...end
}

private struct TimerStatus {
  let ended: Bool
  let paused: Bool
  init(_ context: ActivityViewContext<LiveTimerAttributes>) {
    ended = context.state.done || (context.isStale && !context.state.paused)
    paused = context.state.paused && !ended
  }
}

/** The time: live countdown, frozen time left, or "Time's up". */
private struct Countdown: View {
  let state: LiveTimerAttributes.ContentState
  let status: TimerStatus
  let size: CGFloat
  /** On the Dynamic Island's black: light text. */
  var onDark = false

  var body: some View {
    if status.ended {
      Text("Time's up")
        .font(.system(size: size * 0.62, weight: .bold, design: .rounded))
        .foregroundColor(orange)
    } else if status.paused {
      Text(clock(state.left))
        .font(.system(size: size, weight: .bold, design: .rounded))
        .monospacedDigit()
        .foregroundColor(onDark ? .gray : subtle)
    } else if let range = runRange(state) {
      Text(timerInterval: range, countsDown: true)
        .font(.system(size: size, weight: .bold, design: .rounded))
        .monospacedDigit()
        .foregroundColor(onDark ? .white : ink)
        .multilineTextAlignment(.trailing)
    }
  }
}

/** The run so far, an orange line like the timer capsule in the app. */
private struct RunBar: View {
  let state: LiveTimerAttributes.ContentState
  let status: TimerStatus

  var body: some View {
    Group {
      if status.ended {
        ProgressView(value: 1)
      } else if status.paused {
        ProgressView(value: state.total > 0 ? min(1, max(0, (state.total - state.left) / state.total)) : 0)
      } else if let range = runRange(state) {
        ProgressView(timerInterval: range, countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }
      }
    }
    .progressViewStyle(.linear)
    .tint(status.paused ? subtle : orange)
  }
}

private struct LockScreenView: View {
  let context: ActivityViewContext<LiveTimerAttributes>

  var body: some View {
    let state = context.state
    let status = TimerStatus(context)
    VStack(alignment: .leading, spacing: 10) {
      HStack(alignment: .center, spacing: 12) {
        Image("logo")
          .resizable()
          .scaledToFit()
          .frame(width: 24, height: 34)
        VStack(alignment: .leading, spacing: 2) {
          Text(status.ended ? "Time's up · \(state.mealName)" : status.paused ? "Paused · \(state.mealName)" : "\(stepLine(state)) · \(state.mealName)")
            .font(.caption)
            .fontWeight(.semibold)
            .foregroundColor(status.ended ? orange : subtle)
            .lineLimit(1)
          Text(state.headline)
            .font(.headline)
            .foregroundColor(ink)
            .lineLimit(2)
        }
        Spacer(minLength: 8)
        Countdown(state: state, status: status, size: 34)
          .frame(maxWidth: 140, alignment: .trailing)
      }
      RunBar(state: state, status: status)
      if let question = state.question, !status.ended {
        HStack(spacing: 6) {
          Image(systemName: "eye")
            .font(.caption)
            .foregroundColor(green)
          Text(question)
            .font(.caption)
            .foregroundColor(ink)
            .lineLimit(1)
        }
      }
      if state.more > 0 {
        Text(state.more == 1 ? "+1 more timer" : "+\(state.more) more timers")
          .font(.caption2)
          .foregroundColor(subtle)
      }
    }
    .padding(16)
  }
}

struct LiveTimerWidget: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: LiveTimerAttributes.self) { context in
      LockScreenView(context: context)
        .activityBackgroundTint(Color.white)
        .activitySystemActionForegroundColor(green)
        .widgetURL(cookLink(context))
    } dynamicIsland: { context in
      let state = context.state
      let status = TimerStatus(context)
      return DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          HStack(spacing: 8) {
            Image("logo")
              .resizable()
              .scaledToFit()
              .frame(width: 18, height: 26)
            Text(status.ended ? "Time's up" : status.paused ? "Paused" : stepLine(state))
              .font(.caption)
              .fontWeight(.semibold)
              .foregroundColor(status.ended ? orange : .white.opacity(0.75))
              .lineLimit(1)
          }
          .padding(.leading, 4)
        }
        DynamicIslandExpandedRegion(.trailing) {
          Countdown(state: state, status: status, size: 28, onDark: true)
            .frame(maxWidth: 110, alignment: .trailing)
            .padding(.trailing, 4)
        }
        DynamicIslandExpandedRegion(.bottom) {
          VStack(alignment: .leading, spacing: 6) {
            VStack(alignment: .leading, spacing: 2) {
              Text(state.headline)
                .font(.subheadline)
                .fontWeight(.semibold)
                .foregroundColor(.white)
                .lineLimit(2)
              Text(state.mealName)
                .font(.caption)
                .foregroundColor(.white.opacity(0.6))
                .lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            RunBar(state: state, status: status)
            if let question = state.question, !status.ended {
              HStack(spacing: 6) {
                Image(systemName: "eye").font(.caption2).foregroundColor(.white.opacity(0.7))
                Text(question).font(.caption).foregroundColor(.white.opacity(0.85)).lineLimit(1)
              }
            }
          }
          .padding(.horizontal, 4)
        }
      } compactLeading: {
        Image(systemName: status.ended ? "bell.fill" : "timer")
          .foregroundColor(status.ended ? orange : status.paused ? .gray : orange)
      } compactTrailing: {
        if status.ended {
          Text("Done").font(.caption).fontWeight(.semibold).foregroundColor(orange)
        } else if status.paused {
          Text(clock(state.left)).monospacedDigit().foregroundColor(.gray).frame(maxWidth: 52)
        } else if let range = runRange(state) {
          Text(timerInterval: range, countsDown: true)
            .monospacedDigit()
            .foregroundColor(.white)
            .multilineTextAlignment(.trailing)
            .frame(maxWidth: 52)
        }
      } minimal: {
        if !status.ended, !status.paused, let range = runRange(state) {
          ProgressView(timerInterval: range, countsDown: true) { EmptyView() } currentValueLabel: {
            Image(systemName: "timer").font(.system(size: 9)).foregroundColor(orange)
          }
          .progressViewStyle(.circular)
          .tint(orange)
        } else {
          Image(systemName: status.ended ? "bell.fill" : "timer")
            .foregroundColor(status.ended ? orange : .gray)
        }
      }
      .widgetURL(cookLink(context))
      .keylineTint(orange)
    }
  }
}

@main
struct LiveTimerBundle: WidgetBundle {
  var body: some Widget {
    LiveTimerWidget()
  }
}
