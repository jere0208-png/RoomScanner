import Foundation
import QuartzCore
import UIKit
import simd

/**
 LE DESSIN DES QUATRE COINS, et de la lueur quand l'endroit est hors de l'image.

 Des coins blancs bordés de bleu : les traits d'Apple sont blancs aussi, et en
 plein soleil un trait blanc seul se perd. Comme pour le reste, tout est dessiné
 une fois, puis seulement déplacé.
 */
final class CoinsDuScan {
  let calque = CALayer()
  private let fonds = CALayer()
  private let bords = CALayer()
  private let coeurs = CALayer()
  private let lueur = CALayer()
  private let chevrons = CALayer()
  private var teintes: [CALayer] = []
  private var colonnes: [CALayer] = []
  private var bras: [(bord: CALayer, coeur: CALayer)] = []

  private var cle: String?
  /// Ce qui est déjà peint : il rejoint ce qui est lu en douceur, sans jamais le devancer.
  private var peint: [[Float]] = []
  private var dehors: Float = 0
  /// Une lueur légère, sans chevrons, quand le bord de l'écran coupe ce qui reste à lire.
  private var coupe: Float = 0
  private var bord: SIMD2<Float>?
  /*
    ELLE INVITE, ELLE N'AVEUGLE PAS. Pleine, elle noyait l'heure et le compteur :
    un tiers de moins, et son cœur hors de l'écran, il n'en reste que le bord.
  */
  private static let RAYON: CGFloat = 200
  private static let FORCE: Float = 0.66
  private static let LEGERE: Float = 0.4
  private static let AU_LARGE: Float = 36

  init(traits: TraitsLumineux) {
    for c in [lueur, fonds, bords, coeurs, chevrons] { calque.addSublayer(c) }
    for _ in 0..<8 {
      let paire = (bord: traits.calque(.bord), coeur: traits.calque(.coin))
      bords.addSublayer(paire.bord)
      coeurs.addSublayer(paire.coeur)
      bras.append(paire)
    }
    lueur.contents = Self.dessinerLaLueur()
    lueur.bounds = CGRect(x: 0, y: 0, width: Self.RAYON * 2, height: Self.RAYON * 2)
    chevrons.contents = Self.dessinerLesChevrons()
    chevrons.contentsScale = 3
    chevrons.bounds = CGRect(x: 0, y: 0, width: 56, height: 64)
    cacher()
  }

  func cacher() {
    calque.opacity = 0
    cle = nil
    peint = []
    dehors = 0
    coupe = 0
    bord = nil
  }

  func poser(_ d: GuideDesEndroits.Dessin?, oeil: OeilDuScan, haut: Float, bas: Float, t: Double, ecoule: Double, calme: Bool) {
    guard let d = d else {
      if cle != nil { cacher() }
      return
    }
    let e = d.endroit
    let vu = e.part(oeil)
    if cle != e.cle || peint.count != e.pans.count || zip(peint, e.pans).contains(where: { $0.count != $1.nu }) {
      cle = e.cle
      peint = e.pans.map { [Float](repeating: 0, count: $0.nu) }
      dehors = vu < 0.25 ? 1 : 0
      coupe = 0
      bord = nil
    }
    let k = Float(1 - exp(-max(0, ecoule) * 7))
    dehors += ((vu < 0.25 ? 1 : 0) - dehors) * k
    calque.opacity = d.force
    // Un mur manque : on dit où tourner, rien à encadrer une fois devant.
    let ici = e.rang == .trou ? 0 : 1 - dehors

    var (nt, nc) = (0, 0)
    for (l, pan) in e.pans.enumerated() {
      if let p = oeil.plan(FormeDuScan.Face(o: pan.o, u: pan.u, v: pan.v)) {
        let c = HabillageDuScan.reprendre(&teintes, nt, dans: fonds)
        nt += 1
        c.transform = HabillageDuScan.deformation(p)
        c.opacity = 0.16 * ici
      }
      let u = pan.u / Float(pan.nu)
      for i in 0..<pan.nu {
        let but: Float = d.fini ? 1 : d.lu.teinte(l, i)
        peint[l][i] += (but - peint[l][i]) * k
        guard peint[l][i] > 0.02, let p = oeil.plan(FormeDuScan.Face(o: pan.o + u * Float(i), u: u, v: pan.v)) else { continue }
        let c = HabillageDuScan.reprendre(&colonnes, nc, dans: fonds)
        nc += 1
        c.transform = HabillageDuScan.deformation(p)
        c.opacity = 0.55 * peint[l][i] * ici
      }
    }
    for j in nt..<max(nt, teintes.count) { teintes[j].opacity = 0 }
    for j in nc..<max(nc, colonnes.count) { colonnes[j].opacity = 0 }

    for (paire, s) in zip(bras, e.bras(ecart: d.ecart)) {
      guard let trait = oeil.trait(s.0, s.1) else {
        paire.bord.opacity = 0
        paire.coeur.opacity = 0
        continue
      }
      TraitsLumineux.tendre(paire.bord, trait.a, trait.b)
      TraitsLumineux.tendre(paire.coeur, trait.a, trait.b)
      paire.bord.opacity = ici
      paire.coeur.opacity = ici
    }

    let reste = vu < 0.25 || d.fini ? nil : e.manque(oeil, lu: d.lu)
    coupe += ((reste == nil ? 0 : 1) - coupe) * k
    lueur.opacity = max(dehors * Self.FORCE, coupe * Self.LEGERE)
    chevrons.opacity = dehors
    guard max(dehors, coupe) > 0.01 else {
      bord = nil
      return
    }
    // Rien de nouveau à montrer : elle s'efface où elle est, sans courir le long du bord.
    if vu < 0.25 || reste != nil || bord == nil {
      let vers = LueurDuBord(vers: vu < 0.25 ? e.centre : reste ?? e.centre, oeil: oeil, haut: haut, bas: bas)
      let ou = vers.bord + SIMD2<Float>(cos(vers.angle), sin(vers.angle)) * Self.AU_LARGE
      bord = bord.map { $0 + (ou - $0) * k } ?? ou
    }
    if let p = bord { lueur.position = CGPoint(x: CGFloat(p.x), y: CGFloat(p.y)) }
    guard dehors > 0.01 else { return }
    let b = LueurDuBord(vers: e.centre, oeil: oeil, haut: haut, bas: bas)
    // Un va-et-vient de cinq points dans le sens où tourner ; immobile si l'on a réduit les animations.
    let pas = calme ? 0 : Float(2.5 + 2.5 * sin(t * 4))
    chevrons.position = CGPoint(x: CGFloat(b.chevron.x + cos(b.angle) * pas), y: CGFloat(b.chevron.y + sin(b.angle) * pas))
    chevrons.setAffineTransform(CGAffineTransform(rotationAngle: CGFloat(b.angle)))
  }

  private static func dessinerLaLueur() -> CGImage? {
    let f = UIGraphicsImageRendererFormat()
    // Un dégradé n'a pas besoin de détail : une image par point suffit.
    f.scale = 1
    f.opaque = false
    let taille = CGSize(width: RAYON * 2, height: RAYON * 2)
    return UIGraphicsImageRenderer(size: taille, format: f).image { c in
      let teintes = [UIColor(red: 0.80, green: 0.87, blue: 1, alpha: 0.95), UIColor(red: 0x3D / 255, green: 0x77 / 255, blue: 1, alpha: 0.80),
                     UIColor(red: 0x1F / 255, green: 0x5B / 255, blue: 1, alpha: 0.30), UIColor(red: 0x1F / 255, green: 0x5B / 255, blue: 1, alpha: 0)]
      guard let d = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: teintes.map { $0.cgColor } as CFArray,
                               locations: [0, 0.28, 0.66, 1]) else { return }
      let m = CGPoint(x: RAYON, y: RAYON)
      c.cgContext.drawRadialGradient(d, startCenter: m, startRadius: 0, endCenter: m, endRadius: RAYON, options: [])
    }.cgImage
  }

  /// Deux chevrons vers la droite, le second plus pâle ; un trait sombre dessous, pour les murs clairs.
  private static func dessinerLesChevrons() -> CGImage? {
    let f = UIGraphicsImageRendererFormat()
    f.scale = 3
    f.opaque = false
    return UIGraphicsImageRenderer(size: CGSize(width: 56, height: 64), format: f).image { _ in
      for (x, force) in [(CGFloat(14), CGFloat(0.5)), (30, 1)] {
        let p = UIBezierPath()
        p.move(to: CGPoint(x: x, y: 12))
        p.addLine(to: CGPoint(x: x + 14, y: 32))
        p.addLine(to: CGPoint(x: x, y: 52))
        p.lineCapStyle = .round
        p.lineJoinStyle = .round
        p.lineWidth = 9
        UIColor(red: 12 / 255, green: 14 / 255, blue: 20 / 255, alpha: 0.55 * force).setStroke()
        p.stroke()
        p.lineWidth = 5
        UIColor(white: 1, alpha: force).setStroke()
        p.stroke()
      }
    }.cgImage
  }
}
