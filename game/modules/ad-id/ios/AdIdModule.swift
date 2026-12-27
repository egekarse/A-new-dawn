import AppTrackingTransparency
import ExpoModulesCore
import GoogleMobileAds

/// Turns off the id that AdMob makes up for each player of our apps (publisher first-party ID). The ad library has a call for it, but nothing behind it.
public class AdIdModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AdId")

    AsyncFunction("off") { () -> Void in
      MobileAds.shared.requestConfiguration.setPublisherFirstPartyIDEnabled(false)
    }.runOnQueue(.main)

    // Apple's question, once in the life of the app. Everything but a yes, also no answer yet, turns on limited ads: AdMob then uses no ids. It reads the key by itself.
    AsyncFunction("track") { (ask: Bool, promise: Promise) in
      let settle = { (yes: Bool) in
        if yes {
          UserDefaults.standard.removeObject(forKey: "gad_has_consent_for_cookies")
        } else {
          UserDefaults.standard.set(0, forKey: "gad_has_consent_for_cookies")
        }
        promise.resolve(yes)
      }
      if ask && ATTrackingManager.trackingAuthorizationStatus == .notDetermined {
        ATTrackingManager.requestTrackingAuthorization { settle($0 == .authorized) }
      } else {
        settle(ask && ATTrackingManager.trackingAuthorizationStatus == .authorized)
      }
    }.runOnQueue(.main)
  }
}
