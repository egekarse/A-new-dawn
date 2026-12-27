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

  /** The phone's own click where Android has them, otherwise a push of so many milliseconds. */
  private fun effect(kind: String): VibrationEffect {
    if (Build.VERSION.SDK_INT >= 29) {
      VibrationEffect.createPredefined(
        when (kind) {
          "tick" -> VibrationEffect.EFFECT_TICK
          "heavy" -> VibrationEffect.EFFECT_HEAVY_CLICK
          "double" -> VibrationEffect.EFFECT_DOUBLE_CLICK
          else -> VibrationEffect.EFFECT_CLICK
        }
      ).let { return it }
    }
    return if (kind == "double") VibrationEffect.createWaveform(DOUBLE, -1) else VibrationEffect.createOneShot(length(kind), VibrationEffect.DEFAULT_AMPLITUDE)
  }

  private fun length(kind: String) = when (kind) {
    "tick" -> 12L
    "heavy" -> 35L
    else -> 20L
  }

  override fun definition() = ModuleDefinition {
    Name("Vibration")

    // False when this phone has no motor.
    Function("play") { kind: String ->
      val motor = motor
      if (motor == null || !motor.hasVibrator()) return@Function false
      when {
        Build.VERSION.SDK_INT >= 33 -> motor.vibrate(effect(kind), VibrationAttributes.createForUsage(VibrationAttributes.USAGE_MEDIA))
        Build.VERSION.SDK_INT >= 26 -> motor.vibrate(effect(kind), GAME)
        kind == "double" -> motor.vibrate(DOUBLE, -1, GAME)
        else -> motor.vibrate(length(kind), GAME)
      }
      true
    }
  }

  private companion object {
    val DOUBLE = longArrayOf(0, 20, 80, 25)
    val GAME: AudioAttributes = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
  }
}
