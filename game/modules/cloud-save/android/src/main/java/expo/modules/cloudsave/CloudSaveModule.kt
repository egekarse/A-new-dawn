package expo.modules.cloudsave

import android.app.Activity
import com.google.android.gms.games.PlayGames
import com.google.android.gms.games.SnapshotsClient
import com.google.android.gms.games.snapshot.Snapshot
import com.google.android.gms.games.snapshot.SnapshotMetadataChange
import com.google.android.gms.tasks.Task
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val NAME = "save"

/** One small text in the saved games of the player's Google Play Games account. */
class CloudSaveModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CloudSave")
    Events("onChange")

    AsyncFunction("state") { promise: Promise ->
      val activity = appContext.currentActivity
      val context = appContext.reactContext
      if (activity == null || context == null || playGamesId(context) == null) return@AsyncFunction promise.resolve("none")
      PlayGames.getGamesSignInClient(activity).isAuthenticated.addOnCompleteListener {
        promise.resolve(if (it.isSuccessful && it.result.isAuthenticated) "on" else "out")
      }
    }
    AsyncFunction("signIn") { promise: Promise ->
      val activity = front(promise) ?: return@AsyncFunction
      PlayGames.getGamesSignInClient(activity).signIn().addOnCompleteListener {
        promise.resolve(it.isSuccessful && it.result.isAuthenticated)
      }
    }
    AsyncFunction("read") { promise: Promise ->
      val activity = front(promise) ?: return@AsyncFunction
      open(activity).then(promise) { snapshot ->
        val text = String(snapshot.snapshotContents.readFully(), Charsets.UTF_8)
        PlayGames.getSnapshotsClient(activity).discardAndClose(snapshot).then(promise) { promise.resolve(text) }
      }
    }
    AsyncFunction("write") { text: String, promise: Promise ->
      val activity = front(promise) ?: return@AsyncFunction
      open(activity).then(promise) { snapshot ->
        snapshot.snapshotContents.writeBytes(text.toByteArray(Charsets.UTF_8))
        PlayGames.getSnapshotsClient(activity).commitAndClose(snapshot, SnapshotMetadataChange.EMPTY_CHANGE).then(promise) { promise.resolve(null) }
      }
    }
    AsyncFunction("clear") { promise: Promise ->
      val activity = front(promise) ?: return@AsyncFunction
      open(activity).then(promise) { snapshot ->
        PlayGames.getSnapshotsClient(activity).delete(snapshot.metadata).then(promise) { promise.resolve(null) }
      }
    }
  }

  private fun front(promise: Promise): Activity? =
    appContext.currentActivity ?: run {
      promise.reject(CodedException("The game is not on screen"))
      null
    }

  /** Two phones that wrote at the same time: the newer copy wins here, and the game itself joins the older one on its next start. */
  private fun open(activity: Activity): Task<Snapshot> =
    PlayGames.getSnapshotsClient(activity)
      .open(NAME, true, SnapshotsClient.RESOLUTION_POLICY_MOST_RECENTLY_MODIFIED)
      .continueWith { it.result.data ?: throw IllegalStateException("two copies") }

  private fun <T> Task<T>.then(promise: Promise, next: (T) -> Unit) {
    addOnCompleteListener {
      if (!it.isSuccessful) return@addOnCompleteListener promise.reject(CodedException("The cloud did not answer", it.exception))
      try {
        next(it.result)
      } catch (e: Exception) {
        promise.reject(CodedException("The save could not be read", e))
      }
    }
  }
}
