import UIKit
import React

/// LE VERRE DES BOUTONS POSES SUR LE PLAN.
///
/// Demande du patron : des boutons comme ceux de l'app Claude. C'est la
/// matiere du systeme, pas une imitation : le verre d'iOS 26 la ou il existe,
/// le flou fin des versions d'avant. Les deux suivent tout seuls « Reduire la
/// transparence » et le contraste renforce.
///
/// La vue ne prend aucun appui : elle n'est que le FOND des boutons, que
/// React pose par-dessus.
final class VueDeVerre: UIVisualEffectView {
  /// Le theme de l'app peut differer de celui du telephone (Profil, Apparence).
  @objc var sombre: Bool = false {
    didSet { overrideUserInterfaceStyle = sombre ? .dark : .light }
  }

  @objc var rayon: NSNumber = 0 {
    didSet { setNeedsLayout() }
  }

  init() {
    super.init(effect: VueDeVerre.matiere())
    isUserInteractionEnabled = false
    clipsToBounds = true
    layer.cornerCurve = .continuous
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) { fatalError("init(coder:) indisponible") }

  private static func matiere() -> UIVisualEffect {
    #if compiler(>=6.2)
    if #available(iOS 26.0, *) {
      return UIGlassEffect()
    }
    #endif
    return UIBlurEffect(style: .systemThinMaterial)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    let r = min(CGFloat(truncating: rayon), bounds.height / 2, bounds.width / 2)
    if layer.cornerRadius != r { layer.cornerRadius = r }
  }
}

@objc(RoomScanVerreManager)
final class RoomScanVerreManager: RCTViewManager {
  override static func requiresMainQueueSetup() -> Bool { true }
  override func view() -> UIView! { VueDeVerre() }
}
