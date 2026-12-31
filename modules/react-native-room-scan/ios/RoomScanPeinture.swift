import Foundation
import simd

/**
 CE QUE CHAQUE CASE D'UN MUR A VRAIMENT VU — un soir de scan, le mur de la
 fenêtre est sorti presque noir : c'était le rideau.

 Une case se lit à moins de huit centimètres du plan que RoomPlan donne au mur ;
 un rideau y passe. Resserrer ce seuil perdrait des murs entiers : ce plan se
 trompe parfois de plusieurs centimètres. On garde donc, avec chaque couleur, de
 combien le point mesuré est DEVANT le plan. À la fin seulement, on sait où est la
 vraie face : l'écart le plus reculé qui revient sur plusieurs cases. Ce qui est
 nettement devant n'est pas de la peinture.

 Les couleurs rendues ne changent pas : la grille dit seulement, à côté, ce que
 vaut chacune. Sans ARKit, exprès : déroulé sur Linux par `tools/essais-swift`.
 */
enum PeintureDuMur {
  /// Les valeurs rendues au JavaScript (`SurfaceTexture.cases`).
  static let nonVue = 0
  static let mur = 1
  static let baie = 2
  static let devant = 3

  /// Des cases qui s'accordent à deux centimètres près sont une même face.
  static let accord: Float = 0.02
  /// Au-delà, devant la face, ce n'est plus le mur : le bruit du LiDAR tient en deçà.
  static let nettement: Float = 0.03
  /// Autour d'une baie : son cadre, et ce que RoomPlan se trompe sur ses bords.
  static let marge: Float = 0.06

  /// De combien le point mesuré est devant le plan (négatif : derrière), à l'aplomb du mur.
  /// `distance` : de l'œil au plan, à l'aplomb. Les deux profondeurs, sur le même rayon.
  @inline(__always)
  static func ecart(mesure: Float, attendue: Float, distance: Float) -> Float {
    (1 - mesure / attendue) * distance
  }

  /// L'emprise d'une baie sur un mur, dans le repère du mur ; `nil` si elle n'est pas à lui.
  static func emprise(_ b: LectureDuRelief.Boite, sur m: LectureDuRelief.Boite) -> (u: ClosedRange<Float>, v: ClosedRange<Float>)? {
    func axe(_ c: SIMD4<Float>) -> SIMD3<Float> { SIMD3(c.x, c.y, c.z) }
    let (x, y, z) = (axe(m.transform.columns.0), axe(m.transform.columns.1), axe(m.transform.columns.2))
    guard abs(simd_dot(axe(b.transform.columns.0), x)) > 0.94 else { return nil }
    let d = axe(b.transform.columns.3) - axe(m.transform.columns.3)
    let (u, v) = (simd_dot(d, x), simd_dot(d, y))
    let (l, h) = (b.dimensions.x / 2, b.dimensions.y / 2)
    guard abs(simd_dot(d, z)) < 0.25, abs(u) < m.dimensions.x / 2 + l, abs(v) < m.dimensions.y / 2 + h else { return nil }
    return ((u - l - marge)...(u + l + marge), (v - h - marge)...(v + h + marge))
  }

  /**
   L'état de chaque case, ligne par ligne depuis le haut.
   `ecarts` : l'écart médian de la case, `nil` si on ne l'a pas assez vue.
   */
  static func cases(ecarts: [Float?], colonnes: Int, lignes: Int, sur m: LectureDuRelief.Boite, baies: [LectureDuRelief.Boite]) -> [Int] {
    let trous = baies.compactMap { emprise($0, sur: m) }
    let (w, h) = (m.dimensions.x, m.dimensions.y)
    var etat = [Int](repeating: nonVue, count: ecarts.count)
    var vus: [Float] = []
    for k in ecarts.indices {
      let u = (Float(k % colonnes) + 0.5) / Float(colonnes) * w - w / 2
      let v = h / 2 - (Float(k / colonnes) + 0.5) / Float(lignes) * h
      // Le fond d'une embrasure est le point le plus reculé du mur : il ne dit rien de sa face.
      if trous.contains(where: { $0.u.contains(u) && $0.v.contains(v) }) {
        etat[k] = baie
      } else if let e = ecarts[k] {
        etat[k] = mur
        vus.append(e)
      }
    }
    guard let f = face(vus) else { return etat }
    for k in ecarts.indices where etat[k] == mur {
      if let e = ecarts[k], e > f + nettement { etat[k] = devant }
    }
    return etat
  }

  /// La vraie face : l'écart le plus reculé qui revient sur un cinquième des cases, trois au moins.
  static func face(_ ecarts: [Float]) -> Float? {
    let e = ecarts.sorted()
    let assez = max(3, e.count / 5)
    guard e.count >= assez else { return nil }
    for i in 0...(e.count - assez) where e[i + assez - 1] - e[i] <= accord {
      return e[i + assez / 2]
    }
    return nil
  }
}
