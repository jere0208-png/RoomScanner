import QuartzCore
import React
import UIKit

/**
 LE PLUS LONG GEL DE L'ÉCRAN pendant qu'une vue 3D s'ouvre (`src/ui/ouvertures3d`).
 L'essai sur un iPhone simulé ne dit pas ce que fait un vrai : ce nombre-là le dira,
 dans le diagnostic que la personne envoie elle-même. Un battement par image, le
 temps de l'ouverture seulement.
 */
final class VeilleDuFil: NSObject {
  static let partage = VeilleDuFil()

  private struct Suivi {
    var dernier: Double
    var gel = 0.0
    /// L'app est passée au fond : le trou n'est pas un gel, et la durée ne veut rien dire.
    var coupe = false
  }
  /// Fil principal seulement.
  private var suivis: [Int: Suivi] = [:]
  private var lien: CADisplayLink?

  override private init() {
    super.init()
    NotificationCenter.default.addObserver(
      self, selector: #selector(auFond), name: UIApplication.didEnterBackgroundNotification, object: nil)
  }

  @objc private func auFond() {
    for id in suivis.keys { suivis[id]?.coupe = true }
  }

  /// `depuis` : pris à l'appel, pour compter aussi l'attente du fil principal.
  func commencer(_ id: Int, depuis: Double) {
    suivis[id] = Suivi(dernier: depuis)
    relever()
    guard lien == nil else { return }
    let l = CADisplayLink(target: self, selector: #selector(relever))
    l.add(to: .main, forMode: .common)
    lien = l
  }

  @objc private func relever() {
    let t = CACurrentMediaTime()
    for (id, s) in suivis {
      suivis[id]?.gel = max(s.gel, t - s.dernier)
      suivis[id]?.dernier = t
    }
  }

  /// Millisecondes, ou rien si l'app est passée au fond entre-temps.
  func finir(_ id: Int) -> Int? {
    relever()
    let s = suivis.removeValue(forKey: id)
    if suivis.isEmpty {
      lien?.invalidate()
      lien = nil
    }
    guard let s = s, !s.coupe else { return nil }
    return Int((s.gel * 1000).rounded())
  }
}

extension RoomScanVisiteRegie {
  @objc func veiller(_ id: NSNumber) {
    let depuis = CACurrentMediaTime()
    DispatchQueue.main.async { VeilleDuFil.partage.commencer(id.intValue, depuis: depuis) }
  }

  @objc func finDeVeille(_ id: NSNumber, gel: @escaping RCTResponseSenderBlock) {
    DispatchQueue.main.async {
      let ms = VeilleDuFil.partage.finir(id.intValue)
      gel([ms.map { NSNumber(value: $0) as Any } ?? NSNull()])
    }
  }
}
