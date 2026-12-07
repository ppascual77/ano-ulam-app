import ActivityKit
import Foundation

// What the app hands the cook timer's Live Activity. KEEP IN STEP with the
// copy in targets/live-timer/LiveTimerAttributes.swift (the widget): ActivityKit
// matches the two by type name and fields, and a mismatch shows nothing.
struct LiveTimerAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    /** What's cooking: "Chicken" (the timer's label). */
    var label: String
    /** "Adobo · Step 3" */
    var context: String
    /** The step's headline ("Sauté the shrimp until pink"). */
    var headline: String
    /** "Sipo Eggs" */
    var mealName: String
    /** How many steps the meal has; 0 when unknown. */
    var stepCount: Int
    /** The timer's step (0-based), for the tap back into cook mode. */
    var step: Int
    /** Running: when it ends, seconds since 1970. nil while paused. */
    var endAt: Double?
    /** This run's length in seconds (for the progress bar). */
    var total: Double
    /** Paused: seconds left. */
    var left: Double
    var paused: Bool
    /** Time's up (the app saw it end). With the app closed, the activity's
     *  stale date (its end time) says the same. */
    var done: Bool
    /** The step's doneness question ("Is it golden?"), shown the whole run. */
    var question: String?
    /** Other timers of this meal still going. */
    var more: Int
  }

  /** The meal it belongs to (its id, or its name without one). */
  var mealKey: String
}
