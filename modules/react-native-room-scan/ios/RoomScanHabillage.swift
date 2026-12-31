import Foundation
import QuartzCore
import UIKit
import simd

/**
 LE DESSIN DE CE QUI S'ALLUME, par-dessus la vue du scan d'Apple.

 Apple ne laisse rien changer à ses traits, mais laisse poser une vue devant la
 sienne. Celle-ci est transparente, ne prend aucun appui, et ne décide de rien
 (voir `RoomScanHabillageRegle`).

 LA FLUIDITÉ D'ABORD. Rien n'est redessiné pendant le scan : trois traits
 lumineux dessinés une fois au départ, étirés et posés par la carte graphique ;
 des faces unies, déformées de même. Pas de seconde vue 3D. L'horloge dort dès
 que plus rien ne brille, et la caméra n'est même plus lue.

 AUCUNE IMAGE D'ARKIT N'EST RETENUE : `oeil` rend des nombres, et la prise
 repart aussitôt (ARKit cale quand on garde ses images).
 */
final class HabillageDuScan: NSObject {

  /// Transparente, sourde aux doigts et aux lecteurs d'écran : ce qui compte est dit autrement.
  let vue: UIView = {
    let v = UIView(frame: .zero)
    v.isUserInteractionEnabled = false
    v.accessibilityElementsHidden = true
    v.isAccessibilityElement = false
    v.backgroundColor = .clear
    v.clipsToBounds = true
    return v
  }()

  /// La caméra de l'instant, pour un écran de cette taille ; `nil` quand elle ne sait pas où elle est.
  var oeil: ((CGSize) -> OeilDuScan?)?
  /// L'habillage vient de se retirer, ou de revenir pour un scan neuf : le compteur reprend ses vibrations, ou les rend.
  var quandIlChange: ((Bool) -> Void)?

  private var regle = AllumageDuScan()
  private var retrait = RetraitDeLHabillage()
  private var monde: Int?
  private var annonce = false
  private var lien: CADisplayLink?
  private var calme = false
  private let doigt = UIImpactFeedbackGenerator(style: .light)
  /// Pour comparer, à l'essai : `-sans-habillage YES`.
  private let coupe = UserDefaults.standard.bool(forKey: "sans-habillage")

  private var images = 0
  private var temps: Double = 0
  private var pireTemps: Double = 0

  private lazy var traits = TraitsLumineux()
  private var faces: [CALayer] = []
  private var aretes: [(bleu: CALayer, blanc: CALayer)] = []
  private let fond = CALayer()
  private let lignes = CALayer()
  private let etiquette = EtiquetteDuScan()

  override init() {
    super.init()
    for c in [fond, lignes] { vue.layer.addSublayer(c) }
    vue.layer.addSublayer(etiquette.calque)
  }

  var allume: Bool { !coupe && retrait.pourquoi == nil }

  // MARK: - Ce qu'on lui dit

  /// Un relevé neuf : tout est à découvrir, et l'habillage a de nouveau sa chance.
  func nouveauReleve() {
    eteindre()
    regle = AllumageDuScan()
    retrait = RetraitDeLHabillage()
    monde = nil
    annonce = false
    images = 0
    temps = 0
    pireTemps = 0
  }

  /// Par-dessus la vue du scan, à sa taille.
  func poser(dans boite: UIView) {
    vue.frame = boite.bounds
    vue.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    boite.addSubview(vue)
  }

  /// Pause, « Terminer », abandon : plus rien à l'écran, et plus rien ne tourne.
  func eteindre() {
    regle.eteindre()
    lien?.invalidate()
    lien = nil
    ranger()
  }

  /**
   CE QUE LE RELEVÉ GARDE À CET INSTANT, une copie, donnée APRÈS que les nombres
   sont partis au JavaScript. `monde` : le repère de la session ; il change, on
   repart de rien, puisque les places d'avant ne veulent plus rien dire.
   */
  func lire(_ formes: [FormeDuScan], monde: Int, phrase: Bool) {
    if let avant = self.monde, avant != monde { regle = AllumageDuScan() }
    self.monde = monde
    if !annonce {
      annonce = true
      quandIlChange?(allume)
    }
    guard allume, vue.window != nil else { return }
    let t = CACurrentMediaTime()
    guard let vague = regle.lire(formes, oeil: oeil?(vue.bounds.size), phrase: phrase, t: t) else { return }
    calme = UIAccessibility.isReduceMotionEnabled
    if vague.vibre { doigt.impactOccurred() }
    if let mots = vague.mots, UIAccessibility.isVoiceOverRunning, !phrase {
      UIAccessibility.post(notification: .announcement, argument: mots)
    }
    demarrer()
  }

  /// Une seconde de plus au compteur d'images du relevé : c'est lui qui juge.
  func seconde(images n: Int, cameraLente: Bool) {
    guard !coupe else { return }
    guard retrait.seconde(images: n, dessine: lien != nil, cameraLente: cameraLente) else { return }
    eteindre()
    quandIlChange?(false)
  }

  /// Pour le diagnostic : des nombres et un mot, jamais de géométrie.
  func mesures() -> [String: Any] {
    var out = retrait.enNombres()
    out["allume"] = allume
    out["elements"] = regle.total
    out["vagues"] = regle.vagues
    out["vibrations"] = regle.vibrations
    out["etiquettes"] = regle.etiquettes
    out["images"] = images
    if images > 0 {
      out["temps"] = (temps * 100_000 / Double(images)).rounded() / 100
      out["pireTemps"] = (pireTemps * 100_000).rounded() / 100
    }
    return out
  }

  // MARK: - Image par image

  private func demarrer() {
    guard lien == nil else { return }
    let l = CADisplayLink(target: self, selector: #selector(battre(_:)))
    l.preferredFrameRateRange = CAFrameRateRange(minimum: 30, maximum: 60, preferred: 60)
    l.add(to: .main, forMode: .common)
    lien = l
  }

  @objc private func battre(_ l: CADisplayLink) {
    let t = CACurrentMediaTime()
    guard regle.actif(t) else {
      lien?.invalidate()
      lien = nil
      ranger()
      doigt.prepare()
      return
    }
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    if let o = oeil?(vue.bounds.size) { poser(o, t, ecoule: l.targetTimestamp - l.timestamp) } else { cacher() }
    CATransaction.commit()
    let duree = CACurrentMediaTime() - t
    images += 1
    temps += duree
    pireTemps = max(pireTemps, duree)
  }

  private func poser(_ o: OeilDuScan, _ t: Double, ecoule: Double) {
    var (nf, na) = (0, 0)
    for e in regle.eclats(t, calme: calme) {
      let d = e.forme.dessin(vuDe: o.position)
      // Une boîte se remplit franchement ; un mur entier noierait l'image.
      let plein: Float = e.forme.genre == .mur ? 0.16 : e.forme.enVolume ? 0.42 : 0.28
      for f in d.faces {
        guard let p = o.plan(f) else { continue }
        let c = face(nf)
        nf += 1
        c.transform = Self.deformation(p)
        c.opacity = plein * e.force * (1 - e.blanc)
      }
      for (a, b) in d.aretes {
        let m = (a + b) / 2
        guard let s = o.trait(m + (a - m) * e.trace, m + (b - m) * e.trace) else { continue }
        let paire = arete(na)
        na += 1
        TraitsLumineux.tendre(paire.bleu, s.a, s.b)
        TraitsLumineux.tendre(paire.blanc, s.a, s.b)
        paire.bleu.opacity = e.force * (1 - e.blanc)
        paire.blanc.opacity = e.force * e.blanc
      }
    }
    for k in nf..<max(nf, faces.count) { faces[k].opacity = 0 }
    for k in na..<max(na, aretes.count) {
      aretes[k].bleu.opacity = 0
      aretes[k].blanc.opacity = 0
    }
    let marge = vue.window?.safeAreaInsets ?? .zero
    // Sous la phrase d'Apple et nos boutons ; au-dessus de sa maquette, de la pause et de « Terminer ».
    let place = PlaceDeLEtiquette(largeur: o.largeur, haut: Float(marge.top) + 130, bas: o.hauteur - Float(marge.bottom) - 215)
    etiquette.poser(regle.etiquette(t), oeil: o, place: place, ecoule: ecoule, calme: calme)
  }

  private func cacher() {
    for f in faces { f.opacity = 0 }
    for a in aretes {
      a.bleu.opacity = 0
      a.blanc.opacity = 0
    }
    etiquette.calque.opacity = 0
  }

  private func ranger() {
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    cacher()
    etiquette.oublier()
    CATransaction.commit()
  }

  // MARK: - Les calques, faits une fois et repris

  private static let CARRE: CGFloat = 100

  private func face(_ k: Int) -> CALayer {
    if k < faces.count { return faces[k] }
    let c = CALayer()
    c.anchorPoint = .zero
    c.bounds = CGRect(x: 0, y: 0, width: Self.CARRE, height: Self.CARRE)
    c.backgroundColor = TraitsLumineux.BLEU.cgColor
    fond.addSublayer(c)
    faces.append(c)
    return c
  }

  private func arete(_ k: Int) -> (bleu: CALayer, blanc: CALayer) {
    if k < aretes.count { return aretes[k] }
    let paire = (bleu: traits.calque(.bleu), blanc: traits.calque(.blanc))
    lignes.addSublayer(paire.bleu)
    lignes.addSublayer(paire.blanc)
    aretes.append(paire)
    return paire
  }

  /// Les trois colonnes de la règle, dans la matrice de Core Animation (vecteurs en ligne).
  static func deformation(_ p: OeilDuScan.Plan) -> CATransform3D {
    let k = 1 / Self.CARRE
    var t = CATransform3DIdentity
    t.m11 = CGFloat(p.x.x) * k
    t.m12 = CGFloat(p.x.y) * k
    t.m14 = CGFloat(p.x.z) * k
    t.m21 = CGFloat(p.y.x) * k
    t.m22 = CGFloat(p.y.y) * k
    t.m24 = CGFloat(p.y.z) * k
    t.m41 = CGFloat(p.o.x)
    t.m42 = CGFloat(p.o.y)
    t.m44 = CGFloat(p.o.z)
    return t
  }
}

/// Les traits de lumière, dessinés une seule fois : la carte graphique les étire par le milieu.
final class TraitsLumineux {
  enum Sorte { case bleu, blanc }
  static let BLEU = UIColor(red: 0x3D / 255, green: 0x77 / 255, blue: 1, alpha: 1)
  /// Le halo tient dans ces vingt-six points ; le trait plein en fait trois et demi.
  static let HAUT: CGFloat = 26

  private lazy var bleu = Self.dessiner(coeur: UIColor(red: 0.62, green: 0.76, blue: 1, alpha: 1), halo: Self.BLEU)
  private lazy var blanc = Self.dessiner(coeur: .white, halo: UIColor(white: 1, alpha: 0.5))

  private static func dessiner(coeur: UIColor, halo: UIColor) -> CGImage? {
    let taille = CGSize(width: HAUT * 2 + 2, height: HAUT)
    let f = UIGraphicsImageRendererFormat()
    f.scale = 3
    f.opaque = false
    return UIGraphicsImageRenderer(size: taille, format: f).image { c in
      let trait = CGRect(x: HAUT / 2 - 1.75, y: HAUT / 2 - 1.75, width: HAUT + 5.5, height: 3.5)
      let chemin = UIBezierPath(roundedRect: trait, cornerRadius: 1.75)
      coeur.setFill()
      // Deux ombres l'une sur l'autre : un halo dense près du trait, léger au bord.
      for flou in [CGFloat(10), 4] {
        c.cgContext.setShadow(offset: .zero, blur: flou, color: halo.cgColor)
        chemin.fill()
      }
    }.cgImage
  }

  func calque(_ s: Sorte) -> CALayer {
    let c = CALayer()
    c.contents = s == .bleu ? bleu : blanc
    c.contentsScale = 3
    // Les deux bouts gardent leur arrondi ; seul le milieu s'étire.
    let l = Self.HAUT * 2 + 2
    c.contentsCenter = CGRect(x: Self.HAUT / l, y: 0, width: 2 / l, height: 1)
    c.opacity = 0
    return c
  }

  static func tendre(_ c: CALayer, _ a: SIMD2<Float>, _ b: SIMD2<Float>) {
    let d = b - a
    let long = CGFloat((d * d).sum().squareRoot())
    c.bounds = CGRect(x: 0, y: 0, width: long + HAUT, height: HAUT)
    c.position = CGPoint(x: CGFloat(a.x + b.x) / 2, y: CGFloat(a.y + b.y) / 2)
    c.setAffineTransform(CGAffineTransform(rotationAngle: CGFloat(atan2(d.y, d.x))))
  }
}

/// La pastille sombre, sa coche, son nom, et le fil jusqu'à ce qu'elle nomme.
final class EtiquetteDuScan {
  let calque = CALayer()
  private let pastille = CALayer()
  private let mots = CALayer()
  private let fil = CALayer()
  private let point = CALayer()
  private var id: String?
  private var large: CGFloat = 0
  private var ici: SIMD2<Float>?
  static let HAUT: CGFloat = 38

  init() {
    pastille.backgroundColor = UIColor(red: 12 / 255, green: 14 / 255, blue: 20 / 255, alpha: 0.88).cgColor
    pastille.cornerRadius = Self.HAUT / 2
    mots.contentsScale = 3
    for c in [fil, point] {
      c.backgroundColor = UIColor.white.cgColor
      c.shadowColor = UIColor.black.cgColor
      c.shadowOpacity = 0.35
      c.shadowRadius = 2
      c.shadowOffset = .zero
    }
    point.bounds = CGRect(x: 0, y: 0, width: 9, height: 9)
    point.cornerRadius = 4.5
    point.shadowPath = UIBezierPath(ovalIn: point.bounds).cgPath
    for c in [fil, point, pastille, mots] { calque.addSublayer(c) }
    calque.opacity = 0
  }

  func oublier() {
    id = nil
    ici = nil
  }

  func poser(_ e: AllumageDuScan.Etiquette?, oeil: OeilDuScan, place: PlaceDeLEtiquette, ecoule: Double, calme: Bool) {
    guard let e = e else {
      calque.opacity = 0
      oublier()
      return
    }
    if id != e.id {
      ecrire(e.nom)
      id = e.id
      ici = nil
    }
    let ancre = oeil.point(e.ancre)
    // Passée derrière, elle reste où elle était le temps de finir.
    guard let vers = ancre.map({ place.centre(ancre: $0, pastille: Float(large)) }) ?? ici else {
      calque.opacity = 0
      return
    }
    // La main tremble, pas les mots : la pastille suit avec un temps de retard.
    let k = Float(1 - exp(-max(0, ecoule) * 14))
    let c = ici.map { $0 + (vers - $0) * k } ?? vers
    ici = c
    calque.opacity = e.force
    let monte = calme ? 0 : CGFloat(1 - e.force) * 8
    let centre = CGPoint(x: CGFloat(c.x), y: CGFloat(c.y) + monte)
    pastille.position = centre
    mots.position = centre
    guard let a = ancre, place.fil(ancre: a, centre: c, pastille: Float(large)) else {
      fil.opacity = 0
      point.opacity = 0
      return
    }
    fil.opacity = 1
    point.opacity = 1
    point.position = CGPoint(x: CGFloat(a.x), y: CGFloat(a.y))
    let haut = centre.y + Self.HAUT / 2
    let l = max(0, CGFloat(a.y) - haut)
    fil.bounds = CGRect(x: 0, y: 0, width: 2, height: l)
    fil.shadowPath = CGPath(rect: fil.bounds, transform: nil)
    fil.position = CGPoint(x: CGFloat(a.x), y: haut + l / 2)
  }

  /// Le nom se dessine une fois, à son arrivée ; ensuite, il ne fait que se déplacer.
  private func ecrire(_ nom: String) {
    let texte = NSAttributedString(string: nom, attributes: [
      .font: UIFont.systemFont(ofSize: 17, weight: .bold), .foregroundColor: UIColor.white,
    ])
    let t = texte.size()
    let coche: CGFloat = 19
    large = ceil(10 + coche + 8 + t.width + 16)
    let taille = CGSize(width: large, height: Self.HAUT)
    let f = UIGraphicsImageRendererFormat()
    f.scale = 3
    f.opaque = false
    mots.contents = UIGraphicsImageRenderer(size: taille, format: f).image { _ in
      let rond = CGRect(x: 10, y: (Self.HAUT - coche) / 2, width: coche, height: coche)
      TraitsLumineux.BLEU.setFill()
      UIBezierPath(ovalIn: rond).fill()
      let v = UIBezierPath()
      v.move(to: CGPoint(x: rond.minX + 5.4, y: rond.midY + 0.3))
      v.addLine(to: CGPoint(x: rond.minX + 8.4, y: rond.midY + 3.3))
      v.addLine(to: CGPoint(x: rond.minX + 13.8, y: rond.midY - 3))
      v.lineWidth = 2.1
      v.lineCapStyle = .round
      v.lineJoinStyle = .round
      UIColor.white.setStroke()
      v.stroke()
      texte.draw(at: CGPoint(x: rond.maxX + 8, y: (Self.HAUT - t.height) / 2))
    }.cgImage
    mots.bounds = CGRect(origin: .zero, size: taille)
    pastille.bounds = mots.bounds
  }
}
