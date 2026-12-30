import ExpoModulesCore

/// One small text in the iCloud key-value store. It belongs to the Apple account of the phone, so nobody has to sign in.
public class CloudSaveModule: Module {
  private var watcher: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    Name("CloudSave")
    Events("onChange")

    OnCreate {
      let store = NSUbiquitousKeyValueStore.default
      self.watcher = NotificationCenter.default.addObserver(
        forName: NSUbiquitousKeyValueStore.didChangeExternallyNotification, object: store, queue: .main
      ) { [weak self] _ in self?.sendEvent("onChange", [:]) }
      store.synchronize()
    }
    OnDestroy {
      if let watcher = self.watcher { NotificationCenter.default.removeObserver(watcher) }
    }

    AsyncFunction("state") { () -> String in "on" }
    AsyncFunction("signIn") { () -> Bool in true }
    AsyncFunction("read") { () -> String in NSUbiquitousKeyValueStore.default.string(forKey: "save") ?? "" }
    AsyncFunction("write") { (text: String) in
      NSUbiquitousKeyValueStore.default.set(text, forKey: "save")
      NSUbiquitousKeyValueStore.default.synchronize()
    }
    AsyncFunction("clear") { () in
      NSUbiquitousKeyValueStore.default.removeObject(forKey: "save")
      NSUbiquitousKeyValueStore.default.synchronize()
    }
  }
}
