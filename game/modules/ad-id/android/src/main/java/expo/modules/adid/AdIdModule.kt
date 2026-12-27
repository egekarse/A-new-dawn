package expo.modules.adid

import android.util.Log
import com.google.android.gms.ads.MobileAds
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Turns off the id that AdMob makes up for each player of our apps (publisher first-party ID). The ad library has a call for it, but nothing behind it. */
class AdIdModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AdId")

    AsyncFunction("off") {
      val done = MobileAds.putPublisherFirstPartyIdEnabled(false)
      Log.i("AdId", "off: $done")
      Unit
    }.runOnQueue(Queues.MAIN)
  }
}
