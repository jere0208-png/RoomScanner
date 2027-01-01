import Foundation
import simd

/**
 LE SUIVI GLISSE, ET CHAQUE IMAGE SE RECALE.

 D'un passage à l'autre, ARKit se trompe de quelques centimètres sur l'endroit
 où il est : au premier vrai relevé, le plafond et la face du coffre existaient
 en deux exemplaires. Avant d'entrer dans la mémoire, une image se compare à ce
 que la mémoire tient déjà AU MÊME ENDROIT : surface contre surface, le long de
 sa normale. Un doublage de cinq centimètres n'est pas ailleurs, c'est une autre
 surface : il ne trompe pas.

 DANS LE DOUTE, RIEN. Trop peu de surfaces communes, un écart qui reste, plus de
 sept centimètres : la correction ne bouge pas. Et l'on ne corrige que dans les
 directions que l'image montre : un mur nu ne dit rien de sa longueur. Si le suivi
 a sauté, ce que l'image ne montre pas ne se sait plus : sa correction d'avant,
 gardée, ferait deux fois l'erreur. Et tant que rien ne l'a redit, un point qui
 regarde par là et tombe à côté de ce que la mémoire tient N'ENTRE PAS : un second
 plafond, trois centimètres sous le premier, retiendrait ensuite tous les suivants.
 Ce que la mémoire n'a jamais vu par là attend aussi dehors, un moment.

 Sans ARKit, comme la mémoire. Le même calcul, pour le banc : `tools/epreuves/recalage.ts`.
 Ne touche ni aux murs de RoomPlan, ni aux photos : seulement à nos points.
 */
struct Recalage {

  /// Jamais plus, en tout (m).
  static let MAX: Float = 0.07
  /// Il en faut tant de comparés, et cette part de ceux de l'image.
  static let COMPARES = 120
  static let PART: Float = 0.35
  /// Une direction compte si elle porte cette part des surfaces comparées.
  static let DIRECTION: Float = 0.12
  /// Ce qui reste d'écart, en médiane, une fois recalé (m) : au-delà, ce n'est pas un glissement.
  static let RESTE: Float = 0.016
  /// La part du chemin faite à chaque image.
  static let PAS: Float = 0.8
  /// Un écart pareil d'une image à l'autre (m) : le suivi a sauté.
  static let SAUT: Float = 0.015
  /// Ce qui n'est pas redit n'entre pas au-delà de cet écart (m).
  static let ECARTE: Float = 0.01
  /// Une direction perdue se redit avec moins de preuves, et s'attend tant d'images au plus : une pièce neuve doit pouvoir entrer.
  static let PERDUE: Float = 0.04
  static let ATTENDRE = 40
  static let TEMOINS = 600

  /// Un point de l'image, et où regarde sa surface : à l'horizontale, ou droit vers le bas.
  struct Temoin {
    let p: SIMD3<Float>
    let n: SIMD3<Float>
  }

  private(set) var correction = SIMD3<Float>(0, 0, 0)
  private(set) var images = 0
  /// Les directions que rien n'a redites depuis le dernier saut, et combien de points elles ont tenus dehors.
  private var tues: [SIMD3<Float>] = []
  private var depuis = 0
  private(set) var ecartes = 0
  var doute: Bool { !tues.isEmpty }
  private var doutes = [Int](repeating: 0, count: 3)
  /// Combien d'images corrigées de 0, 1, 2… centimètres.
  private var tailles = [Int](repeating: 0, count: 8)
  /// Quand la correction a changé d'un centimètre ou plus : le rang de l'image, et les trois axes en millimètres.
  private var moments: [[Int]] = []
  private var dernier = SIMD3<Float>(0, 0, 0)

  /// `ecart` : à quelle distance, le long de cette normale, la mémoire tient la même surface.
  mutating func suivre(_ tous: [Temoin], memoireVide: Bool, ecart: (SIMD3<Float>, SIMD3<Float>) -> Float?) {
    images += 1
    depuis += 1
    if depuis > Self.ATTENDRE { tues = [] }
    defer { noter() }
    guard !memoireVide else { return }
    let pas = max(1, tous.count / Self.TEMOINS)
    let temoins = stride(from: 0, to: tous.count, by: pas).map { tous[$0] }
    func mesurer(_ c: SIMD3<Float>) -> [(n: SIMD3<Float>, s: Float)] {
      temoins.compactMap { t in ecart(t.p + c, t.n).map { (t.n, $0) } }
    }
    var c = correction
    var vus = mesurer(c)
    func assez() -> Bool { vus.count >= Self.COMPARES && Float(vus.count) >= Self.PART * Float(temoins.count) }
    guard assez() else {
      doutes[0] += 1
      return
    }
    var montre: [SIMD3<Float>] = []
    for _ in 0..<4 {
      let r = Self.resoudre(vus, perdues: tues)
      montre = r.montre
      c += r.pas
      vus = mesurer(c)
      if simd_length(r.pas) < 0.0005 { break }
    }
    guard simd_length(c) <= Self.MAX else {
      doutes[1] += 1
      return
    }
    guard vus.count >= Self.COMPARES, Self.mediane(vus.map { abs($0.s) }) <= Self.RESTE else {
      doutes[2] += 1
      return
    }
    // Redire enfin une direction perdue n'est pas un saut : sinon la hauteur ferait oublier les murs, et les murs la hauteur.
    if simd_length(Self.sans(tues, c - correction)) > Self.SAUT {
      func garder(_ x: SIMD3<Float>) -> SIMD3<Float> { montre.reduce(SIMD3<Float>(0, 0, 0)) { $0 + $1 * simd_dot(x, $1) } }
      correction = garder(correction)
      c = garder(c)
      depuis = 0
      tues = [SIMD3<Float>(1, 0, 0), SIMD3<Float>(0, 1, 0), SIMD3<Float>(0, 0, 1)]
    }
    // Ce que cette image montre est redit ; il reste ce qu'elle ne montre pas.
    tues = tues.reduce(into: [SIMD3<Float>]()) { reste, t in
      let r = Self.sans(reste, Self.sans(montre, t))
      if simd_length(r) > 0.3 { reste.append(simd_normalize(r)) }
    }
    correction += (c - correction) * Self.PAS
  }

  /// Un point déjà corrigé, et où il regarde : entre-t-il ?
  mutating func admettre(_ p: SIMD3<Float>, _ n: SIMD3<Float>, ecart: (SIMD3<Float>, SIMD3<Float>) -> Float?) -> Bool {
    guard tues.contains(where: { abs(simd_dot($0, n)) > 0.3 }) else { return true }
    if let e = ecart(p, n), abs(e) <= Self.ECARTE { return true }
    ecartes += 1
    return false
  }

  /// `x`, moins ce qu'il a le long de ces directions, d'équerre entre elles.
  private static func sans(_ directions: [SIMD3<Float>], _ x: SIMD3<Float>) -> SIMD3<Float> {
    directions.reduce(x) { $0 - $1 * simd_dot(x, $1) }
  }

  private static func mediane(_ x: [Float]) -> Float {
    let s = x.sorted()
    return s.isEmpty ? .infinity : s[s.count / 2]
  }

  /// Le déplacement qui réduit le mieux ces écarts, et les directions où on les voit ; un écart isolé ne pèse presque pas.
  private static func resoudre(_ vus: [(n: SIMD3<Float>, s: Float)], perdues: [SIMD3<Float>]) -> (pas: SIMD3<Float>, montre: [SIMD3<Float>]) {
    let m = max(0.01, 1.5 * mediane(vus.map { abs($0.s) }))
    var (xx, xz, zz, yy) = (Float(0), Float(0), Float(0), Float(0))
    var b = SIMD3<Float>(0, 0, 0)
    for v in vus {
      let w = 1 / (1 + (v.s / m) * (v.s / m))
      xx += w * v.n.x * v.n.x
      xz += w * v.n.x * v.n.z
      zz += w * v.n.z * v.n.z
      yy += w * v.n.y * v.n.y
      b += v.n * (w * v.s)
    }
    func seuil(_ v: SIMD3<Float>) -> Float { (simd_length(sans(perdues, v)) < 0.5 ? PERDUE : DIRECTION) * (xx + zz + yy) }
    var montre: [SIMD3<Float>] = []
    var t = SIMD3<Float>(0, 0, 0)
    if yy > seuil(SIMD3<Float>(0, 1, 0)) {
      t.y = b.y / yy
      montre.append(SIMD3<Float>(0, 1, 0))
    }
    // Les deux directions du sol où les murs se voient le plus, et le moins.
    let angle = 0.5 * atan2(2 * xz, xx - zz)
    for (dx, dz) in [(cos(angle), sin(angle)), (-sin(angle), cos(angle))] {
      let poids = xx * dx * dx + 2 * xz * dx * dz + zz * dz * dz
      guard poids > seuil(SIMD3<Float>(dx, 0, dz)) else { continue }
      let combien = (b.x * dx + b.z * dz) / poids
      t.x += combien * dx
      t.z += combien * dz
      montre.append(SIMD3<Float>(dx, 0, dz))
    }
    return (t, montre)
  }

  private mutating func noter() {
    tailles[min(7, Int(simd_length(correction) * 100))] += 1
    guard simd_distance(correction, dernier) >= 0.01, moments.count < 80 else { return }
    dernier = correction
    moments.append([images] + [correction.x, correction.y, correction.z].map { Int(($0 * 1000).rounded()) })
  }

  /// Pour le diagnostic : de combien, et quand. Des nombres, aucune place.
  func bilan() -> [String: Any] {
    ["images": images, "doutes": doutes, "tailles": tailles, "moments": moments, "ecartes": ecartes]
  }
}
