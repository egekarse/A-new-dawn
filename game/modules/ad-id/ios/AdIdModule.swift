import ExpoModulesCore
import GoogleMobileAds

/// Turns off the id that AdMob makes up for each player of our apps (publisher first-party ID). The ad library has a call for it, but nothing behind it.
public class AdIdModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AdId")

    AsyncFunction("off") { () -> Void in
      MobileAds.shared.requestConfiguration.setPublisherFirstPartyIDEnabled(false)
    }.runOnQueue(.main)
  }
}
