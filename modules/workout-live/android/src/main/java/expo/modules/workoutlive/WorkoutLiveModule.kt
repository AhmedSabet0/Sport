package expo.modules.workoutlive

import android.content.Context
import android.content.Intent
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

class LiveOptions : Record {
  @Field val title: String = ""
  @Field val text: String = ""

  /** Epoch ms the clock counts from (or down to). 0 hides the clock. */
  @Field val clockAt: Double = 0.0
  @Field val countDown: Boolean = false

  /** What to show once a countdown reaches zero. */
  @Field val thenTitle: String = ""
  @Field val thenText: String = ""
  @Field val thenClockAt: Double = 0.0

  /** Epoch ms after which the service stops by itself. */
  @Field val expiresAt: Double = 0.0

  /** Deep link opened when the notification is tapped. */
  @Field val url: String = ""

  /** A Bluetooth watch is connected and has to stay connected. */
  @Field val withDevice: Boolean = false
}

/**
 * Keeps the app alive during a workout and shows it as an ongoing notification,
 * so the pulse from the watch keeps arriving while the screen is off.
 */
class WorkoutLiveModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("WorkoutLive")

    // Returns false instead of throwing: a missing service must never break a workout.
    Function("show") { options: LiveOptions ->
      val intent = Intent(context, WorkoutLiveService::class.java).apply {
        putExtra("title", options.title)
        putExtra("text", options.text)
        putExtra("clockAt", options.clockAt.toLong())
        putExtra("countDown", options.countDown)
        putExtra("thenTitle", options.thenTitle)
        putExtra("thenText", options.thenText)
        putExtra("thenClockAt", options.thenClockAt.toLong())
        putExtra("expiresAt", options.expiresAt.toLong())
        putExtra("url", options.url)
        putExtra("withDevice", options.withDevice)
      }
      return@Function try {
        if (WorkoutLiveService.update(intent)) true else context.startService(intent) != null
      } catch (e: RuntimeException) {
        false
      }
    }

    Function("hide") {
      try {
        context.stopService(Intent(context, WorkoutLiveService::class.java))
      } catch (e: RuntimeException) {
        false
      }
    }
  }
}
