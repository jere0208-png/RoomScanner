import Foundation
import simd

/**
 CE QU'ARKIT FAIT QUAND ON REVIENT — une mesure, rien d'autre.

 Après un appel, ARKit cherche quelques secondes à se reconnaître, puis repart
 de zéro sans le dire. Et des développeurs rapportent que RoomPlan déplace
 l'origine en reprenant, même ARKit resté allumé. Aucun essai sans iPhone ne dit
 ce qu'il en est : on l'écrit au diagnostic. Le scan n'en sait rien.
 */
struct FilDuRetour {
  enum Etat: String { case absent, demarre, relocalise, limite, normal }

  /// Assez pour ses quelques secondes, et pour s'être remis à scanner.
  static let AU_PLUS = 20.0
  /// Normal depuis trois secondes : il ne changera plus d'avis.
  static let CALME = 3.0
  private static let ETATS = 12

  /// « fond » : l'app était de côté. « pause » : on reprend.
  let cause: String
  let absence: Double
  private(set) var etats: [(etat: Etat, a: Double)] = []
  /// Le plus grand pas de la caméra d'un regard à l'autre : une main fait dix centimètres, une origine qui bouge, des mètres.
  private(set) var saut: Float = 0
  private var place: SIMD3<Float>?

  init(cause: String, absence: Double) {
    self.cause = cause
    self.absence = absence
  }

  /// `t` : depuis le retour. Rend vrai quand il n'y a plus rien à attendre.
  mutating func lire(_ etat: Etat, place p: SIMD3<Float>?, t: Double) -> Bool {
    if etats.last?.etat != etat, etats.count < Self.ETATS { etats.append((etat, t)) }
    if let p = p {
      if let avant = place { saut = max(saut, simd_distance(avant, p)) }
      place = p
    }
    return t >= Self.AU_PLUS || (etat == .normal && t - (etats.last?.a ?? t) >= Self.CALME)
  }

  /// Il s'est cherché, puis retrouvé, sans repartir de zéro entre les deux.
  var retrouve: Bool {
    guard let i = etats.lastIndex(where: { $0.etat == .relocalise }) else { return false }
    let suite = etats[(i + 1)...].map { $0.etat }
    return suite.contains(.normal) && !suite.contains(.demarre) && !suite.contains(.absent)
  }

  /// Des mots et des nombres : ni mur, ni position.
  func enNombres() -> [String: Any] {
    [
      "cause": cause, "absence": Int(absence.rounded()), "retrouve": retrouve, "saut": Int((saut * 100).rounded()),
      "suivi": etats.map { ["etat": $0.etat.rawValue, "a": ($0.a * 10).rounded() / 10] as [String: Any] },
    ]
  }
}
