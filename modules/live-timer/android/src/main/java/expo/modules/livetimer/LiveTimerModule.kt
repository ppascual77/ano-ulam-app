package expo.modules.livetimer

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

// The cook timer as a running notification, one per meal: Android draws the
// countdown itself (a chronometer counting down to the end time), so nothing
// here ticks. Silent, on its own "Running timers" channel; it goes by itself
// at the end time, when the app's "Time's up" alert rings instead. A tap opens
// cook mode on the timer's step (anoulam://cook-timer). No buttons: pausing
// or stopping from here while the app is closed couldn't move the scheduled
// "Time's up" alert, so those stay in the app.

class TimerPayload : Record {
  @Field val label: String = ""
  @Field val context: String = ""
  @Field val headline: String = ""
  @Field val mealName: String = ""
  @Field val stepCount: Int = 0
  @Field val step: Int = 0
  /** Running: when it ends, ms since 1970. null while paused. */
  @Field val endAt: Double? = null
  @Field val total: Double = 0.0
  @Field val left: Double = 0.0
  @Field val paused: Boolean = false
  @Field val done: Boolean = false
  @Field val question: String? = null
  @Field val more: Int = 0
}

private const val CHANNEL_ID = "live-timers"
private const val TAG_PREFIX = "live-timer:"
private const val NOTIFICATION_ID = 7301
private const val BRAND_GREEN = "#286046"

private fun clock(seconds: Double): String {
  val s = maxOf(0, Math.round(seconds).toInt())
  return if (s >= 3600) String.format("%d:%02d:%02d", s / 3600, (s % 3600) / 60, s % 60) else String.format("%d:%02d", s / 60, s % 60)
}

class LiveTimerModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private fun manager() = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  private fun ensureChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    if (manager().getNotificationChannel(CHANNEL_ID) != null) return
    val channel = NotificationChannel(CHANNEL_ID, "Running timers", NotificationManager.IMPORTANCE_LOW).apply {
      description = "Cook timers counting down while you're away from the app"
      setShowBadge(false)
      setSound(null, null)
      enableVibration(false)
    }
    manager().createNotificationChannel(channel)
  }

  private fun smallIcon(): Int {
    val id = context.resources.getIdentifier("notification_icon", "drawable", context.packageName)
    return if (id != 0) id else context.applicationInfo.icon
  }

  private fun openIntent(mealKey: String, step: Int): PendingIntent {
    val uri = Uri.Builder()
      .scheme("anoulam")
      .authority("cook-timer")
      .appendQueryParameter("meal", mealKey)
      .appendQueryParameter("step", step.toString())
      .build()
    val intent = Intent(Intent.ACTION_VIEW, uri).apply {
      setPackage(context.packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    }
    return PendingIntent.getActivity(context, mealKey.hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  override fun definition() = ModuleDefinition {
    Name("LiveTimer")

    /** Notifications allowed for the app. */
    Function("isEnabled") {
      NotificationManagerCompat.from(context).areNotificationsEnabled()
    }

    /** Meals with a running-timer notification showing now. */
    Function("activeMeals") {
      manager().activeNotifications
        .mapNotNull { it.tag }
        .filter { it.startsWith(TAG_PREFIX) }
        .map { it.removePrefix(TAG_PREFIX) }
    }

    /** Shows the meal's timer, or updates the one showing. */
    Function("show") { mealKey: String, payload: TimerPayload ->
      if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return@Function false
      ensureChannel()
      val endAt = payload.endAt?.toLong()
      val now = System.currentTimeMillis()
      val running = !payload.paused && !payload.done && endAt != null && endAt > now
      val more = if (payload.more > 0) (if (payload.more == 1) " · +1 more timer" else " · +${payload.more} more timers") else ""
      val headline = payload.headline.ifEmpty { payload.label }
      val stepLine = if (payload.stepCount > 0) "Step ${payload.step + 1} of ${payload.stepCount}" else "Step ${payload.step + 1}"
      val builder = NotificationCompat.Builder(context, CHANNEL_ID)
        .setSmallIcon(smallIcon())
        .setColor(Color.parseColor(BRAND_GREEN))
        .setContentTitle(if (payload.paused) "Paused, ${clock(payload.left)} left · $headline" else headline)
        .setContentText(payload.question ?: "$stepLine · ${payload.mealName}")
        .setSubText(payload.mealName + more)
        .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
        .setPriority(NotificationCompat.PRIORITY_LOW)
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .setSilent(true)
        .setContentIntent(openIntent(mealKey, payload.step))
      if (running) {
        builder
          .setUsesChronometer(true)
          .setChronometerCountDown(true)
          .setWhen(endAt!!)
          .setShowWhen(true)
          // Gone at the end time, app closed or not: "Time's up" rings then.
          .setTimeoutAfter(endAt - now)
      } else {
        builder.setUsesChronometer(false).setShowWhen(false)
      }
      if (!running && !payload.paused) {
        manager().cancel(TAG_PREFIX + mealKey, NOTIFICATION_ID)
        return@Function false
      }
      manager().notify(TAG_PREFIX + mealKey, NOTIFICATION_ID, builder.build())
      true
    }

    /** Takes the meal's timer away. `dismissAfter` is iOS only. */
    Function("end") { mealKey: String, _: TimerPayload?, _: Double ->
      manager().cancel(TAG_PREFIX + mealKey, NOTIFICATION_ID)
    }

    /** Takes away every timer notification not in `keep`. */
    Function("endAllExcept") { keep: List<String> ->
      manager().activeNotifications
        .mapNotNull { it.tag }
        .filter { it.startsWith(TAG_PREFIX) && !keep.contains(it.removePrefix(TAG_PREFIX)) }
        .forEach { manager().cancel(it, NOTIFICATION_ID) }
    }
  }
}
