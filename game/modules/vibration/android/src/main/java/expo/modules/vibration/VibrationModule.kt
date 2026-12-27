package expo.modules.vibration

import android.content.Context
import android.media.AudioAttributes
import android.os.Build
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Asks the motor itself, as part of a game. The feedback of a view, which expo-haptics uses for its short clicks, counts as touch
 * feedback: the phone may drop it without a word, and then the switch in our settings means nothing.
 */
@Suppress("DEPRECATION") // The older calls are for the older phones.
class VibrationModule : Module() {
  private val motor: Vibrator?
    get() {
      val context = appContext.reactContext ?: return null
      return if (Build.VERSION.SDK_INT >= 31) (context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
      else context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
    }

  /** Milliseconds, and strength up to 255. The clicks that phones bring themselves are too faint on some to be felt in a game. */
  private fun shape(kind: String): Pair<LongArray, IntArray> = when (kind) {
    "tick" -> longArrayOf(0, 15) to intArrayOf(0, 130)
    "heavy" -> longArrayOf(0, 35) to intArrayOf(0, 255)
    "double" -> longArrayOf(0, 22, 70, 30) to intArrayOf(0, 200, 0, 255)
    else -> longArrayOf(0, 22) to intArrayOf(0, 200)
  }

  override fun definition() = ModuleDefinition {
    Name("Vibration")

    // False when this phone has no motor.
    Function("play") { kind: String ->
      val motor = motor
      if (motor == null || !motor.hasVibrator()) return@Function false
      val (times, strengths) = shape(kind)
      when {
        Build.VERSION.SDK_INT >= 33 ->
          motor.vibrate(VibrationEffect.createWaveform(times, strengths, -1), VibrationAttributes.createForUsage(VibrationAttributes.USAGE_MEDIA))
        Build.VERSION.SDK_INT >= 26 -> motor.vibrate(VibrationEffect.createWaveform(times, strengths, -1), GAME)
        else -> motor.vibrate(times, -1, GAME)
      }
      true
    }
  }

  private companion object {
    val GAME: AudioAttributes = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
  }
}
