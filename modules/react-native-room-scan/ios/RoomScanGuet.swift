import ARKit
import Foundation

/**
 LE GUET DE L'ORIGINE, trente regards par seconde tant que dure une pièce de
 plus (voir `SuiteDuMonde`). Sur sa file : RoomPlan occupe le fil principal en
 partant, et c'est justement là que l'origine peut bouger. Il ne fait que lire
 la caméra de l'instant, sans retenir l'image.
 */
@available(iOS 16.0, *)
final class GuetDuMonde {
  private let file = DispatchQueue(label: "scan.origine", qos: .userInitiated)
  private var minuterie: DispatchSourceTimer?
  /// Sur `file`.
  private var suite: SuiteDuMonde?

  var actif: Bool { minuterie != nil }

  /// `dernier` : la place connue juste avant de lancer RoomPlan. `installe` : une fois, sur le fil principal, quand ses images arrivent.
  func partir(_ session: ARSession, depuis dernier: Regard, installe: @escaping () -> Void) {
    _ = arreter()
    var dit = false
    file.sync { suite = SuiteDuMonde(dernier) }
    let t = DispatchSource.makeTimerSource(queue: file)
    t.schedule(deadline: .now() + 1.0 / 30, repeating: 1.0 / 30, leeway: .milliseconds(3))
    t.setEventHandler { [weak self, weak session] in
      guard let self = self, let session = session, self.suite?.raison == nil else { return }
      let vu = Self.regard(session)
      self.suite?.lire(vu.etat, vu.regard)
      guard !dit, let s = self.suite, s.installe || s.raison != nil else { return }
      dit = true
      DispatchQueue.main.async(execute: installe)
    }
    minuterie = t
    t.resume()
  }

  /// Peut-on relancer ARKit sans cacher un saut de l'origine ? Toujours, quand on ne guette pas.
  var tranquille: Bool { actif ? file.sync { suite?.tranquille ?? true } : true }

  /// Nous allons relancer ARKit, et pourquoi.
  func noter(_ quoi: SuiteDuMonde.Fait) {
    guard actif else { return }
    file.async { [weak self] in self?.suite?.noter(quoi) }
  }

  /// Ce qu'il a vu ; `nil` : il ne guettait pas.
  func arreter() -> SuiteDuMonde? {
    guard let t = minuterie else { return nil }
    t.cancel()
    minuterie = nil
    return file.sync {
      defer { suite = nil }
      return suite
    }
  }

  /// L'état du suivi et le téléphone ; l'image repart en sortant.
  static func regard(_ session: ARSession) -> (etat: FilDuRetour.Etat, regard: Regard?) {
    autoreleasepool {
      guard let image = session.currentFrame else { return (.absent, nil) }
      return (etat(image.camera.trackingState), Regard(image.camera.transform, t: image.timestamp))
    }
  }

  private static func etat(_ e: ARCamera.TrackingState) -> FilDuRetour.Etat {
    switch e {
    case .normal: return .normal
    case .notAvailable: return .absent
    case .limited(.relocalizing): return .relocalise
    case .limited(.initializing): return .demarre
    default: return .limite
    }
  }
}
