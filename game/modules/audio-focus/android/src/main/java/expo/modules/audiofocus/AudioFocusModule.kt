package expo.modules.audiofocus

import android.content.Context
import android.media.AudioManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Whether the player listens to something else, and word of it when that starts or ends. */
@Suppress("DEPRECATION") // The newer calls do the same but need Android 8. These work on every version.
class AudioFocusModule : Module() {
  private val audio get() = appContext.reactContext?.getSystemService(Context.AUDIO_SERVICE) as? AudioManager

  private val listener = AudioManager.OnAudioFocusChangeListener { change ->
    // For something short like a spoken direction Android turns the music down by itself.
    if (change != AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK) sendEvent("onChange", mapOf("others" to (change < 0)))
  }

  override fun definition() = ModuleDefinition {
    Name("AudioFocus")
    Events("onChange")

    // The mode is another one during a call, also one in a messenger. The sounds of the game count as somebody else's here.
    Function("free") { audio?.run { mode == AudioManager.MODE_NORMAL && !isMusicActive } ?: true }
    Function("take") {
      audio?.requestAudioFocus(listener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
    }
    Function("give") {
      audio?.abandonAudioFocus(listener)
      Unit
    }
    OnDestroy { audio?.abandonAudioFocus(listener) }
  }
}
