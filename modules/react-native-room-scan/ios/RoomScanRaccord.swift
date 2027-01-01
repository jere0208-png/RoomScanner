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
