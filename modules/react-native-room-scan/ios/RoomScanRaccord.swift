import Foundation
import simd

/**
 LA PIÈCE SUIVANTE, DANS LE MONDE DE LA PREMIÈRE.

 Apple ne réunit que des scans de même origine (`capturedStructure(from:)` :
 « otherwise, the function fails »). « Scanner une autre pièce » ouvrait une
 session neuve, d'origine neuve. Apple donne le chemin (WWDC23, 10192) : garder
 la carte du monde, la rendre à la session suivante, attendre qu'ARKit s'y
 reconnaisse, puis lancer RoomPlan.

 Ici, la seule décision : attendre encore, lancer, ou renoncer. Renoncer, c'est
 une vue neuve et le scan d'avant, sans un mot. Sans ARKit, exprès : déroulé sur
 Linux par `tools/essais-swift`.
 */
struct Raccord {
  enum Ordre { case attendre, lancer, renoncer }
  /// Comment cela a fini, pour le diagnostic. `saut` : reconnu, puis RoomPlan a déplacé l'origine. `sansCarte` : ARKit n'en avait pas donné.
  enum Issue: String { case retrouve, delai, coupe, saut, sansCarte }

  /// Apple cherche « quelques secondes » ; on ne fait pas attendre plus longtemps, à partir de la première image.
  static let ATTENTE = 5.0
  /// La caméra met parfois plus d'une seconde à s'ouvrir ; sans image du tout, on n'attend pas sans fin.
  static let SANS_IMAGE = 4.0
  /// Reconnu, et resté tranquille : l'origine vient de sauter dans l'ancien monde.
  static let CALME = 0.3
  /// D'un dixième de seconde à l'autre, une main fait trente centimètres au plus.
  static let SAUT: Float = 0.5

  private(set) var premiereImage: Double?
  private(set) var seCherche = false
  private(set) var duree = 0.0
  private var normalDepuis: Double?
  private var place: SIMD3<Float>?

  /// Un regard tous les dixièmes de seconde ; `t` : depuis qu'on a rendu la carte.
  mutating func battre(_ etat: FilDuRetour.Etat, place p: SIMD3<Float>?, t: Double) -> Ordre {
    duree = t
    guard etat != .absent else {
      normalDepuis = nil
      return t >= Self.SANS_IMAGE && premiereImage == nil ? .renoncer : depasse(t)
    }
    if premiereImage == nil { premiereImage = t }
    var bouge = false
    if let avant = place, let p = p { bouge = simd_distance(avant, p) > Self.SAUT }
    place = p
    switch etat {
    case .relocalise:
      seCherche = true
      normalDepuis = nil
    case .normal where seCherche:
      if normalDepuis == nil || bouge { normalDepuis = t }
      if t - (normalDepuis ?? t) >= Self.CALME - 1e-6 { return .lancer }
    case .demarre:
      // Il est reparti de zéro : ce monde-là n'est plus l'ancien.
      if seCherche { return .renoncer }
    default:
      // Normal sans s'être cherché : rien ne dit que la carte a servi.
      normalDepuis = nil
    }
    return depasse(t)
  }

  private func depasse(_ t: Double) -> Ordre {
    return t - (premiereImage ?? t) >= Self.ATTENTE ? .renoncer : .attendre
  }

  /**
   CES PASSAGES ONT-ILS TOUS LE MÊME MONDE, prouvé ? Le même numéro de monde
   (voir `RoomScanManager.mondes`), et aucun scan interrompu en route : ARKit
   repart alors d'où il croit être, sans le dire.
   */
  static func memeMonde(_ p: [(repere: Int, trait: Int, monde: Int)]) -> Bool {
    Set(p.map { $0.monde }).count == 1
      && !p.contains { a in p.contains { $0.repere == a.repere && $0.trait != a.trait } }
  }
}

/// Le téléphone à une image : où il est, et comment il est tourné.
struct Regard {
  let place: SIMD3<Float>
  /// Les lignes x et z de son orientation : de quoi lire un tour autour de la verticale, même téléphone penché.
  private let x: SIMD3<Float>
  private let z: SIMD3<Float>
  /// L'heure de l'image.
  let t: Double

  init(_ m: simd_float4x4, t: Double) {
    let (a, b, c, d) = m.columns
    place = SIMD3<Float>(d.x, d.y, d.z)
    x = SIMD3<Float>(a.x, b.x, c.x)
    z = SIMD3<Float>(a.z, b.z, c.z)
    self.t = t
  }

  /// De combien il a tourné autour de la verticale depuis `a`, en radians.
  func tour(depuis a: Regard) -> Float {
    atan2(simd_dot(x, a.z) - simd_dot(z, a.x), simd_dot(x, a.x) + simd_dot(z, a.z))
  }
}

/**
 L'ORIGINE A-T-ELLE BOUGÉ ? RoomPlan peut la déplacer en partant, ou ARKit
 repartir de zéro, sans le dire : la pièce se poserait de travers. Une main
 continue son geste d'une image à la suivante, l'origine, elle, saute. Le
 premier regard est pris juste AVANT de lancer RoomPlan.

 TROIS RÉPONSES. Les images se suivent et la place saute : c'est l'origine, ce
 scan a son monde à lui et la pièce va à côté (`raison`). Il a manqué des
 images pendant que la main bougeait : rien ne dit qui a bougé, alors c'est au
 plan de le prouver, par deux murs ou portes revus qui se croisent, sinon à
 côté (`doute`, voir `placeProuvee` dans `geometry/passagesRecales`). Le reste :
 même origine.
 */
struct SuiteDuMonde {
  /// `zero` : ARKit repart, ou se cherche. `trou` : trop longtemps sans image pour en répondre.
  enum Raison: String { case saut, tour, trou, zero }
  /// Ce qui arrive en route, pour le diagnostic : nos relances d'ARKit, et ce qui a fait douter.
  enum Fait: String { case relief, profondeur, retrait, saut, tour, trou }

  /// Ce qu'une main n'explique pas d'une image à l'autre (m).
  static let PAS: Float = 0.1
  /// Le scan lancé, ARKit se corrige encore de quelques centimètres ; au-delà, l'origine a sauté.
  static let PAS_ENSUITE: Float = 0.25
  static let DEPART = 5.0
  static let TOUR: Float = 6 * .pi / 180
  /// Plus long que trois images : on ne sait plus ce que la main a fait.
  static let MANQUE: Float = 0.1
  /// La caméra peut manquer un moment quand RoomPlan la prend ; au-delà, même le plan ne répond plus de rien.
  static let TROU = 3.0
  /// Un geste se prolonge sans changer d'allure pendant ce temps-là.
  private static let ELAN: Float = 0.3
  /// Une main posée (m/s, rad/s) : quelques images perdues n'y cachent rien.
  private static let POSEE: (pas: Float, tour: Float) = (0.25, 15 * .pi / 180)
  /// Le diagnostic n'en garde pas plus.
  private static let FAITS_MAX = 24

  private(set) var raison: Raison?
  private(set) var doute = false
  /// Les plus grands écarts vus, pour le diagnostic (m, radians, s).
  private(set) var saut: Float = 0
  private(set) var tour: Float = 0
  private(set) var trou = 0.0
  private(set) var duree = 0.0
  /// Quand (s), quoi, combien (cm, degrés, dixièmes de seconde) ; et ce que la main n'explique pas dans cet écart-là (cm, degrés).
  private(set) var faits: [(a: Double, quoi: Fait, vaut: Int, cm: Int?, deg: Int?)] = []
  /// RoomPlan est installé : les images se suivent de nouveau. D'ici là, la personne vise encore la porte.
  var installe: Bool { suivies >= 10 }
  /// Le moment de relancer ARKit s'il le faut : les images arrivent, et la main ne bouge presque pas.
  var tranquille: Bool { raison != nil || (installe && posees >= 10) }
  private var suivies = 0
  private var posees = 0
  private let debut: Double
  private var avant: Regard
  private var allure: (pas: SIMD3<Float>, tour: Float)?
  private var manquait = false
  /// ARKit se cherchait à l'image d'avant : sa place d'alors ne se compare à rien.
  private var perdu = false

  init(_ r: Regard) {
    avant = r
    debut = r.t
  }

  /// Nous relançons ARKit : la date, pour la comparer aux trous.
  mutating func noter(_ quoi: Fait, _ vaut: Int = 0, cm: Int? = nil, deg: Int? = nil) {
    guard faits.count < Self.FAITS_MAX else { return }
    faits.append((duree, quoi, vaut, cm, deg))
  }

  /**
   LE VERDICT RENDU, ON DATE ENCORE. Un saut franc arrêtait tout : le diagnostic
   ne disait plus rien de la suite du scan. La suite ne juge plus : ni la raison,
   ni le doute, ni les pires écarts ne changent, seuls les faits s'ajoutent.
   */
  mutating func lire(_ etat: FilDuRetour.Etat, _ regard: Regard?) {
    guard raison != nil else {
      juger(etat, regard)
      return
    }
    if etat == .demarre || etat == .relocalise {
      perdu = true
      return
    }
    guard let r = regard, r.t > avant.t else { return }
    if perdu {
      // Il s'est retrouvé, ailleurs peut-être : on repart de là, ce n'est pas un saut de plus.
      (perdu, manquait, allure, suivies, posees) = (false, false, nil, 0, 0)
      avant = r
      duree = r.t - debut
      return
    }
    let verdict = (raison, doute, saut, tour, trou)
    raison = nil
    juger(etat, r)
    (raison, doute, saut, tour, trou) = verdict
  }

  private mutating func juger(_ etat: FilDuRetour.Etat, _ regard: Regard?) {
    if etat == .demarre || etat == .relocalise {
      raison = .zero
      perdu = true
      return
    }
    guard let r = regard, r.t > avant.t else { return }
    let dt = Float(r.t - avant.t)
    trou = max(trou, Double(dt))
    duree = r.t - debut
    let (pas, angle) = (r.place - avant.place, r.tour(depuis: avant))
    /*
      AU MIEUX, AU PIRE. Un trou court : le geste a continué, c'est à lui qu'on
      compare. Plus long, la main a pu s'arrêter ou continuer : pour douter, on
      prend le pire des deux, sinon un saut se cache dans le geste d'en face.
    */
    var (loin, tourne) = (simd_length(pas), abs(angle))
    var (auPire, tourneAuPire) = (loin, tourne)
    if let a = allure {
      let (suite, suiteDuTour) = (simd_length(pas - a.pas * dt), abs(angle - a.tour * dt))
      if dt < Self.ELAN {
        (auPire, tourneAuPire) = (suite, suiteDuTour)
        (loin, tourne) = (min(loin, suite), min(tourne, suiteDuTour))
      } else {
        (auPire, tourneAuPire) = (max(loin, suite), max(tourne, suiteDuTour))
      }
    }
    saut = max(saut, loin)
    tour = max(tour, tourne)
    let (cm, degres) = (Int((auPire * 100).rounded()), Int((tourneAuPire * 180 / .pi).rounded()))
    let permis = duree < Self.DEPART ? Self.PAS : Self.PAS_ENSUITE
    if Double(dt) > Self.TROU {
      raison = .trou
      noter(.trou, Int((dt * 10).rounded()), cm: cm, deg: degres)
    } else if dt > Self.MANQUE {
      noter(.trou, Int((dt * 10).rounded()), cm: cm, deg: degres)
      // Au départ, celui qui vise la porte a pu faire un petit geste.
      let geste = Self.PAS + (duree < Self.DEPART ? 0.15 * (dt - Self.MANQUE) : 0)
      if dt > 1 || auPire > geste || tourneAuPire > Self.TOUR {
        doute = true
        if auPire > geste { noter(.saut, cm) }
        if tourneAuPire > Self.TOUR { noter(.tour, degres) }
      }
    } else if loin > permis || tourne > Self.TOUR {
      noter(loin > permis ? .saut : .tour, loin > permis ? cm : degres, cm: cm, deg: degres)
      // La première image après un trou : on ne connaît pas encore l'allure de la main.
      if manquait { doute = true } else { raison = loin > permis ? .saut : .tour }
    } else if loin > Self.PAS {
      doute = true
      noter(.saut, cm, cm: cm, deg: degres)
    }
    suivies = dt < Self.MANQUE ? suivies + 1 : 0
    let posee = dt < Self.MANQUE && simd_length(pas) < Self.POSEE.pas * dt && abs(angle) < Self.POSEE.tour * dt
    posees = posee ? posees + 1 : 0
    manquait = dt > Self.MANQUE
    // Un saut n'est pas l'allure d'une main.
    allure = dt < Self.ELAN && raison == nil ? (pas / dt, angle / dt) : nil
    avant = r
  }

  /// Des nombres et des mots : ni mur, ni position.
  func enNombres() -> [String: Any] {
    var out: [String: Any] = [
      "saut": Int((saut * 100).rounded()), "tour": Int((tour * 180 / .pi).rounded()),
      "trou": (trou * 10).rounded() / 10, "duree": Int(duree.rounded()),
    ]
    if let r = raison { out["raison"] = r.rawValue }
    if doute { out["doute"] = true }
    if !faits.isEmpty {
      out["faits"] = faits.map { f -> [String: Any] in
        var d: [String: Any] = ["a": (f.a * 10).rounded() / 10, "quoi": f.quoi.rawValue, "vaut": f.vaut]
        if let cm = f.cm { d["cm"] = cm }
        if let deg = f.deg { d["deg"] = deg }
        return d
      }
    }
    return out
  }
}

extension Reperes {
  /// Ce que chaque session a vu, par identifiant, dans l'ordre des sessions.
  static func lots(_ p: [(repere: Int, ids: [String])]) -> [[String]] {
    var ordre: [Int] = []
    var out: [Int: [String]] = [:]
    for (r, ids) in p {
      if out[r] == nil { ordre.append(r) }
      out[r, default: []] += ids
    }
    return ordre.compactMap { out[$0] }
  }

  /**
   DE COMBIEN DEUX PASSAGES SE DÉCALENT — la porte vue des deux côtés le dit le
   long du mur, et l'écart de ses deux faces donne l'épaisseur lue. En
   centimètres ; `nil` : aucune porte commune. C'est LE nombre qui dit ce qu'ARKit
   dérive d'une pièce à l'autre : sous 5, la cloison est juste.
   */
  static func porteCommune(_ a: Releve, _ b: Releve) -> (long: Int, epaisseur: Int)? {
    var mieux: (long: Float, large: Float)?
    for o in a.baies {
      guard let u = o.axe else { continue }
      for q in b.baies {
        guard let v = q.axe, abs(u.x * v.x + u.y * v.y) > 0.985, abs(o.largeur - q.largeur) < 0.2,
              abs(o.centre.y - q.centre.y) < 0.4 else { continue }
        let d = SIMD2<Float>(q.centre.x - o.centre.x, q.centre.z - o.centre.z)
        let long = abs(d.x * u.x + d.y * u.y)
        let large = abs(d.y * u.x - d.x * u.y)
        guard long < 1, large < 0.6, long < mieux?.long ?? 1 else { continue }
        mieux = (long, large)
      }
    }
    return mieux.map { (Int(($0.long * 100).rounded()), Int(($0.large * 100).rounded())) }
  }
}
