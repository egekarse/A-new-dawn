package expo.modules.cloudsave

import android.app.Application
import android.content.Context
import android.content.pm.PackageManager
import com.google.android.gms.games.PlayGamesSdk
import expo.modules.core.interfaces.ApplicationLifecycleListener
import expo.modules.core.interfaces.Package

/** The Play Games id of this app, or null while none is set in app.config.js. Without one the library must not start. */
internal fun playGamesId(context: Context): String? =
  context.packageManager.getApplicationInfo(context.packageName, PackageManager.GET_META_DATA)
    .metaData?.getString("com.google.android.gms.games.APP_ID")?.takeIf { it.isNotBlank() }

class CloudSavePackage : Package {
  override fun createApplicationLifecycleListeners(context: Context): List<ApplicationLifecycleListener> = listOf(
    object : ApplicationLifecycleListener {
      override fun onCreate(application: Application) {
        if (playGamesId(application) != null) PlayGamesSdk.initialize(application)
      }
    }
  )
}
