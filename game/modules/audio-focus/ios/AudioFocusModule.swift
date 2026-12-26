import AVFoundation
import ExpoModulesCore

/// Whether the player listens to something else, and word of it when that starts or ends.
public class AudioFocusModule: Module {
  private var watcher: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    Name("AudioFocus")
    Events("onChange")

    OnCreate {
      self.watcher = NotificationCenter.default.addObserver(
        forName: AVAudioSession.silenceSecondaryAudioHintNotification, object: nil, queue: .main
      ) { [weak self] note in
        guard let hint = note.userInfo?[AVAudioSessionSilenceSecondaryAudioHintTypeKey] as? UInt else { return }
        self?.sendEvent("onChange", ["others": hint == AVAudioSession.SilenceSecondaryAudioHintType.begin.rawValue])
      }
    }
    OnDestroy {
      if let watcher = self.watcher { NotificationCenter.default.removeObserver(watcher) }
    }

    Function("free") { () -> Bool in !AVAudioSession.sharedInstance().secondaryAudioShouldBeSilencedHint }
    // There is nothing to claim here. The game's sound mixes with that of others, and the note above says when to stop.
    Function("take") { () -> Bool in true }
    Function("give") { () -> Void in }
  }
}
