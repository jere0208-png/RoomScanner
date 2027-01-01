import Foundation
import simd

/**
 LE DESSUS DES MEUBLES BAS — vrai scan du patron : une plaque de cuisson sous
 les yeux, et RoomPlan n'en dit rien.

 Un meuble ne donnait qu'UNE couleur pour son dessus, lue en quatre points : une
 plaque n'y laissait pas de trace. On garde ici la clarté de chaque case de quatre
 centimètres, et si la surface s'y creuse (la cuve d'un évier). Le rectangle
 sombre se cherche ensuite en JavaScript (`geometry/plaqueDeCuisson`).

 Les cases sont au MONDE, pas au meuble : RoomPlan retaille sa boîte pendant tout
 le scan. Sans ARKit, exprès : déroulé sur Linux par `tools/essais-swift`.
 */
struct MemoireDesDessus {

  static let PAS: Float = 0.04
  /// Une case en a assez vu : elle ne coûte plus rien.
  static let ASSEZ = 16
  /// Ce qu'il faut de vues pour qu'une case compte.
  static let MIN = 3
  /// La hauteur d'un meuble qui porte un plan de travail, du sol (m).
  static let HAUTEURS: ClosedRange<Float> = 0.7...1.1

  enum Vue { case net, muet, creux }

  struct Case {
    var clartes: [UInt8] = []
    var vues = 0
    var muettes = 0
    var creuses = 0
  }

  private(set) var cases: [Int64: Case] = [:]

  /**
   Ce que vaut un regard sur le plan. `auDessus` : de l'œil au plan, à la verticale.
   Le verre d'une plaque renvoie mal le LiDAR : sans confiance, la profondeur ne
   dit rien, mais la couleur reste bonne. `nil` : quelque chose est posé là, ou passe devant.
   */
  static func juger(mesure: Float, attendue: Float, auDessus: Float, confiance: Int) -> Vue? {
    guard mesure > 0.05, attendue > 0.05 else { return confiance == 0 ? .muet : nil }
    let ecart = (1 - mesure / attendue) * auDessus
    if confiance == 0 { return ecart > 0.08 ? nil : .muet }
    if ecart > 0.035 { return nil }
    return ecart < -0.04 ? .creux : .net
  }

  static func cle(_ x: Float, _ z: Float) -> Int64 {
    Reperes.cle(Int((x / PAS).rounded(.down)), Int((z / PAS).rounded(.down)))
  }

  mutating func noter(_ cle: Int64, clarte: UInt8, vue: Vue) {
    var c = cases.removeValue(forKey: cle) ?? Case()
    c.vues += 1
    if vue == .creux { c.creuses += 1 }
    if vue == .muet { c.muettes += 1 }
    c.clartes.append(clarte)
    cases[cle] = c
  }

  func pleine(_ cle: Int64) -> Bool { (cases[cle]?.vues ?? 0) >= Self.ASSEZ }

  /// Les cases du monde sous une boîte : leur clé, leur centre.
  static func sous(_ b: LectureDuRelief.Boite) -> [(cle: Int64, x: Float, z: Float)] {
    let (c, ax, az) = axes(b)
    let (w, d) = (b.dimensions.x / 2, b.dimensions.z / 2)
    guard w > 0, d > 0, w < 4, d < 2, c.x.isFinite, c.z.isFinite, abs(c.x) < 1_000, abs(c.z) < 1_000 else { return [] }
    let (ex, ez) = (abs(ax.x) * w + abs(az.x) * d, abs(ax.y) * w + abs(az.y) * d)
    var out: [(cle: Int64, x: Float, z: Float)] = []
    for i in Int(((c.x - ex) / PAS).rounded(.down))...Int(((c.x + ex) / PAS).rounded(.down)) {
      for j in Int(((c.z - ez) / PAS).rounded(.down))...Int(((c.z + ez) / PAS).rounded(.down)) {
        let (x, z) = ((Float(i) + 0.5) * PAS, (Float(j) + 0.5) * PAS)
        let (dx, dz) = (x - c.x, z - c.z)
        guard abs(dx * ax.x + dz * ax.y) < w, abs(dx * az.x + dz * az.y) < d else { continue }
        out.append((Reperes.cle(i, j), x, z))
      }
    }
    return out
  }

  private static func axes(_ b: LectureDuRelief.Boite) -> (centre: SIMD3<Float>, x: SIMD2<Float>, z: SIMD2<Float>) {
    let t = b.transform
    return (
      SIMD3<Float>(t.columns.3.x, t.columns.3.y, t.columns.3.z),
      SIMD2<Float>(t.columns.0.x, t.columns.0.z), SIMD2<Float>(t.columns.2.x, t.columns.2.z))
  }

  /// Le dessus d'un meuble du plan livré, en cases de cinq centimètres, de la façade (−z) au dos. `nil` : jamais regardé.
  func plateau(_ b: LectureDuRelief.Boite, pose: Reperes.Pose) -> [String: Any]? {
    guard !cases.isEmpty else { return nil }
    let (c, ax, az) = Self.axes(b)
    let (w, d) = (b.dimensions.x, b.dimensions.z)
    guard w.isFinite, d.isFinite, w > 0, d > 0 else { return nil }
    let cols = Int(max(4, min(60, (w / 0.05).rounded())))
    let rows = Int(max(4, min(24, (d / 0.05).rounded())))
    var clarte: [Int] = []
    var creux: [Int] = []
    var muets: [Int] = []
    var connues = 0
    for r in 0..<rows {
      for k in 0..<cols {
        var siennes = Set<Int64>()
        for (i, j) in [(Float(0.25), Float(0.25)), (0.75, 0.25), (0.25, 0.75), (0.75, 0.75)] {
          let u: Float = ((Float(k) + i) / Float(cols) - 0.5) * w
          let v: Float = ((Float(r) + j) / Float(rows) - 0.5) * d
          let x: Float = c.x + ax.x * u + az.x * v
          let z: Float = c.z + ax.y * u + az.y * v
          let q = pose.reprendre(SIMD3<Float>(x, c.y, z))
          siennes.insert(Self.cle(q.x, q.z))
        }
        let lot = siennes.compactMap { cases[$0] }
        let vues = lot.reduce(0) { $0 + $1.vues }
        guard vues >= Self.MIN else {
          clarte.append(-1)
          creux.append(0)
          muets.append(0)
          continue
        }
        connues += 1
        let triees = lot.flatMap { $0.clartes }.sorted()
        clarte.append(Int(triees[triees.count / 2]))
        creux.append(lot.reduce(0) { $0 + $1.creuses } * 100 / vues)
        muets.append(lot.reduce(0) { $0 + $1.muettes } * 100 / vues)
      }
    }
    guard connues > 0 else { return nil }
    return ["cols": cols, "rows": rows, "clarte": clarte, "creux": creux, "muets": muets]
  }
}
