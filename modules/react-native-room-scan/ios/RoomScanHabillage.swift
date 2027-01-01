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

  /// Ce que le LiDAR a lu de ces endroits, demandé à sa file, rendu sur le fil principal.
  var memoire: (([EndroitDuScan], @escaping ([LuDeLEndroit]) -> Void) -> Void)?

  private var regle = AllumageDuScan()
  private var guide = GuideDesEndroits()
  /// Ce que le lecteur de coffres a dit de chaque mur, tant qu'il n'en dit pas autre chose.
  private var direct = LectureEnDirect()
  /// Un relevé recommencé entre-temps : la réponse d'avant ne le concerne plus.
  private var tour = 0
  private var retrait = RetraitDeLHabillage()
  private var monde: Int?
  private var annonce = false
  private var lien: CADisplayLink?
  private var calme = false
  private let doigt = UIImpactFeedbackGenerator(style: .light)
  /// Pour comparer, à l'essai : `-sans-habillage YES`.
  private let coupe = UserDefaults.standard.bool(forKey: "sans-habillage")

  /// L'arrêt net d'un relevé précédent, gardé d'un lancement à l'autre.
  private var filet = FiletDeLHabillage()
  private static let COFFRET = "habillage-filet"
  /// Pour l'essai : comme si le relevé d'avant s'était arrêté net.
  private var arretFeint = UserDefaults.standard.bool(forKey: "essai-panne")

  private var images = 0
  private var temps: Double = 0
  private var pireTemps: Double = 0

  private lazy var traits = TraitsLumineux()
  private var faces: [CALayer] = []
  private var aretes: [(bleu: CALayer, blanc: CALayer)] = []
  private let fond = CALayer()
  private let lignes = CALayer()
  private lazy var coins = CoinsDuScan(traits: traits)
  private let etiquette = EtiquetteDuScan()
  var cadreDeLEtiquette: CGRect? { etiquette.cadre }
  /// Le nom à l'écran en ce moment ; pour l'essai aussi.
  var nomDit: String? { regle.etiquette(CACurrentMediaTime())?.nom }

  override init() {
    super.init()
    for c in [fond, lignes] { vue.layer.addSublayer(c) }
    vue.layer.addSublayer(coins.calque)
    vue.layer.addSublayer(etiquette.calque)
    let garde = UserDefaults.standard.dictionary(forKey: Self.COFFRET) ?? [:]
    filet = FiletDeLHabillage(enCours: garde["enCours"] as? Bool ?? false, pannes: garde["pannes"] as? Int ?? 0, version: garde["version"] as? String ?? "")
    // L'app mise de côté, le système peut la fermer : ce n'est pas une panne.
    NotificationCenter.default.addObserver(self, selector: #selector(deCote), name: UIApplication.didEnterBackgroundNotification, object: nil)
  }

  @objc private func deCote() { noterLeFilet { $0.arret() } }

  /// Rien ne s'écrit si rien n'a changé : une fois par allumage, pas par image.
  private func noterLeFilet(_ f: (inout FiletDeLHabillage) -> Void) {
    let avant = filet
    f(&filet)
    guard filet != avant else { return }
    UserDefaults.standard.set(["enCours": filet.enCours, "pannes": filet.pannes, "version": filet.version], forKey: Self.COFFRET)
  }

  /// Le relevé est allé au bout.
  func reussi() {
    guard allume, images > 0 else { return }
    noterLeFilet { $0.reussi() }
  }

  var allume: Bool { !coupe && retrait.pourquoi == nil }

  // MARK: - Ce qu'on lui dit

  /// Un relevé neuf : tout est à découvrir, et l'habillage a de nouveau sa chance.
  func nouveauReleve() {
    // Avant d'éteindre, qui dirait que tout s'est bien fini.
    if arretFeint {
      filet.enCours = true
      arretFeint = false
    }
    var permis = true
    let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? ""
    noterLeFilet { permis = $0.partir(version: version) }
    eteindre()
    regle = AllumageDuScan()
    guide = GuideDesEndroits()
    direct = LectureEnDirect()
    tour &+= 1
    retrait = RetraitDeLHabillage()
    if !permis { retrait.couper("panne") }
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
    guide.eteindre()
    lien?.invalidate()
    lien = nil
    ranger()
    noterLeFilet { $0.arret() }
  }

  /**
   CE QUE LE RELEVÉ GARDE À CET INSTANT, une copie, donnée APRÈS que les nombres
   sont partis au JavaScript. `monde` : le repère de la session ; il change, on
   repart de rien, puisque les places d'avant ne veulent plus rien dire.
   `ferme` : plus de trou au contour. `ailleurs` : le bandeau envoie déjà quelque part.
   */
  func lire(_ formes: [FormeDuScan], monde: Int, phrase: Bool, ferme: Bool, ailleurs: Bool) {
    if let avant = self.monde, avant != monde {
      regle = AllumageDuScan()
      guide = GuideDesEndroits()
      direct = LectureEnDirect()
      tour &+= 1
    }
    self.monde = monde
    if !annonce {
      annonce = true
      quandIlChange?(allume)
    }
    guard allume, vue.window != nil else { return }
    let t = CACurrentMediaTime()
    let formes = formes.filter { $0.juste }
    let o = oeil?(vue.bounds.size).flatMap { $0.juste ? $0 : nil }
    calme = UIAccessibility.isReduceMotionEnabled
    if let vague = regle.lire(formes + direct.coffres, oeil: o, phrase: phrase, t: t) {
      if vague.vibre { doigt.impactOccurred() }
      if let mots = vague.mots, UIAccessibility.isVoiceOverRunning, !phrase {
        UIAccessibility.post(notification: .announcement, argument: mots)
      }
    }
    chercher(formes, o, phrase: phrase, ferme: ferme, ailleurs: ailleurs, t: t)
    if regle.actif(t) || guide.actif(t) { demarrer() }
  }

  /// Le lecteur de coffres a répondu (voir `LectureEnDirect`) ; cela se montre à la lecture suivante.
  func recevoir(_ lectures: [[String: Any]]) {
    direct.recevoir(lectures)
  }

  /// Un seul endroit à voir, et ce que la mémoire de profondeur en a déjà.
  private func chercher(_ formes: [FormeDuScan], _ o: OeilDuScan?, phrase: Bool, ferme: Bool, ailleurs: Bool, t: Double) {
    // Qui écoute l'écran ne voit pas les coins : ils ne lui serviraient à rien.
    guard memoire != nil, !UIAccessibility.isVoiceOverRunning else { return }
    let demandes = guide.lire(formes + direct.coffres, aVoir: direct.aVoir, oeil: o, occupe: phrase || regle.etiquette(t) != nil, ailleurs: ailleurs, ferme: ferme, t: t)
    guard !demandes.isEmpty else { return }
    let tour = self.tour
    memoire?(demandes) { [weak self] lus in
      guard let self = self, self.tour == tour else { return }
      let t = CACurrentMediaTime()
      for (e, l) in zip(demandes, lus) where self.guide.recevoir(e.cle, l, t: t) {
        if self.regle.vibrer(t) { self.doigt.impactOccurred() }
      }
    }
  }

  /// Une seconde de plus au compteur d'images du relevé : c'est lui qui juge.
  func seconde(images n: Int, cameraLente: Bool, chaleur: Int) {
    guard !coupe else { return }
    guard retrait.seconde(images: n, dessine: lien != nil, cameraLente: cameraLente, chaleur: chaleur) else { return }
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
    out["endroits"] = guide.montres
    out["endroitsLus"] = guide.reussis
    if !regle.noms.isEmpty { out["noms"] = regle.noms }
    if !guide.suites.isEmpty {
      out["suites"] = guide.suites.map { s -> [String: Any] in
        ["quoi": "\(s.rang)", "a": Int(s.a.rounded()), "duree": (s.duree * 10).rounded() / 10, "lu": Int((s.lu * 100).rounded()), "fin": s.fin]
      }
    }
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
    noterLeFilet { $0.dessine() }
  }

  /// Pour l'essai : dessine-t-il en ce moment, et pourquoi s'est-il retiré.
  var dessine: Bool { lien != nil }
  var retire: String? { retrait.pourquoi }

  @objc private func battre(_ l: CADisplayLink) {
    let t = CACurrentMediaTime()
    guard regle.actif(t) || guide.actif(t) else {
      lien?.invalidate()
      lien = nil
      ranger()
      doigt.prepare()
      return
    }
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    if let o = oeil?(vue.bounds.size), o.juste { poser(o, t, ecoule: l.targetTimestamp - l.timestamp) } else { cacher() }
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
        let c = Self.reprendre(&faces, nf, dans: fond)
        nf += 1
        c.transform = Self.deformation(p)
        c.opacity = plein * e.force * (1 - e.blanc)
      }
      for (a, b) in d.aretes {
        let m = (a + b) / 2
        guard let s = o.trait(m + (a - m) * e.trace, m + (b - m) * e.trace) else { continue }
        let paire = arete(na)
        na += 1
        // Un coffre se borde de blanc vif : il se détache du mur, bleu lui aussi.
        paire.bleu.contents = traits.image(e.forme.genre == .coffre ? .vif : .bleu)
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
    coins.poser(guide.dessin(t, calme: calme), oeil: o, haut: Float(marge.top) + 150, bas: o.hauteur - Float(marge.bottom) - 240,
                t: t, ecoule: ecoule, calme: calme)
    let place = PlaceDeLEtiquette(largeur: o.largeur, hauteur: o.hauteur, margeHaut: Float(marge.top), margeBas: Float(marge.bottom))
    etiquette.poser(regle.etiquette(t), oeil: o, place: place, ecoule: ecoule, calme: calme)
  }

  private func cacher() {
    for f in faces { f.opacity = 0 }
    for a in aretes {
      a.bleu.opacity = 0
      a.blanc.opacity = 0
    }
    etiquette.calque.opacity = 0
    coins.calque.opacity = 0
  }

  private func ranger() {
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    cacher()
    etiquette.oublier()
    coins.cacher()
    CATransaction.commit()
  }

  // MARK: - Les calques, faits une fois et repris

  private static let CARRE: CGFloat = 100

  /// Un carré bleu uni, repris d'une image à l'autre.
  static func reprendre(_ faits: inout [CALayer], _ k: Int, dans fond: CALayer) -> CALayer {
    if k < faits.count { return faits[k] }
    let c = CALayer()
    c.anchorPoint = .zero
    c.bounds = CGRect(x: 0, y: 0, width: CARRE, height: CARRE)
    c.backgroundColor = TraitsLumineux.BLEU.cgColor
    fond.addSublayer(c)
    faits.append(c)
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
  /// Les deux premiers brillent sur ce qui s'allume ; `vif` borde un coffre ; `coin` et son `bord` font les quatre coins.
  enum Sorte { case bleu, blanc, vif, coin, bord }
  static let BLEU = UIColor(red: 0x3D / 255, green: 0x77 / 255, blue: 1, alpha: 1)
  /// Le halo tient dans ces vingt-six points ; le trait plein en fait trois et demi.
  static let HAUT: CGFloat = 26

  private lazy var bleu = Self.dessiner(coeur: UIColor(red: 0.62, green: 0.76, blue: 1, alpha: 1), halo: Self.BLEU)
  private lazy var blanc = Self.dessiner(coeur: .white, halo: UIColor(white: 1, alpha: 0.5))

  private lazy var vif = Self.dessiner(coeur: .white, halo: Self.BLEU)
  private lazy var coin = Self.dessiner(coeur: .white, epais: 4.5)
  private lazy var bord = Self.dessiner(coeur: UIColor(red: 0x1F / 255, green: 0x5B / 255, blue: 1, alpha: 1), epais: 10)

  private static func dessiner(coeur: UIColor, halo: UIColor? = nil, epais: CGFloat = 3.5) -> CGImage? {
    let taille = CGSize(width: HAUT * 2 + 2, height: HAUT)
    let f = UIGraphicsImageRendererFormat()
    f.scale = 3
    f.opaque = false
    return UIGraphicsImageRenderer(size: taille, format: f).image { c in
      let r = epais / 2
      let trait = CGRect(x: HAUT / 2 - r, y: HAUT / 2 - r, width: HAUT + 2 + epais, height: epais)
      let chemin = UIBezierPath(roundedRect: trait, cornerRadius: r)
      coeur.setFill()
      guard let halo = halo else { return chemin.fill() }
      // Deux ombres l'une sur l'autre : un halo dense près du trait, léger au bord.
      for flou in [CGFloat(10), 4] {
        c.cgContext.setShadow(offset: .zero, blur: flou, color: halo.cgColor)
        chemin.fill()
      }
    }.cgImage
  }

  func calque(_ s: Sorte) -> CALayer {
    let c = CALayer()
    c.contents = image(s)
    c.contentsScale = 3
    // Les deux bouts gardent leur arrondi ; seul le milieu s'étire.
    let l = Self.HAUT * 2 + 2
    c.contentsCenter = CGRect(x: Self.HAUT / l, y: 0, width: 2 / l, height: 1)
    c.opacity = 0
    return c
  }

  func image(_ s: Sorte) -> CGImage? {
    switch s {
    case .bleu: return bleu
    case .blanc: return blanc
    case .vif: return vif
    case .coin: return coin
    case .bord: return bord
    }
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
  /// 1 tant que ce qu'elle nomme est dans l'image ; elle s'efface avec lui, sans clignoter.
  private var la: Float = 1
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

  /// Ce qu'elle couvre à l'écran, son fil compris ; pour l'essai, qui guette la maquette d'Apple.
  var cadre: CGRect? {
    guard calque.opacity > 0.05 else { return nil }
    let r = CGRect(x: pastille.position.x - pastille.bounds.width / 2, y: pastille.position.y - pastille.bounds.height / 2,
                   width: pastille.bounds.width, height: pastille.bounds.height)
    return point.opacity > 0 ? r.union(CGRect(x: point.position.x - 4.5, y: point.position.y - 4.5, width: 9, height: 9)) : r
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
      la = 1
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
    la += ((e.visible(oeil) ? 1 : 0) - la) * k
    calque.opacity = e.force * la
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
