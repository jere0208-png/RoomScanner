/*
  LA PLAQUE SUR LE PLAN DE TRAVAIL — un plan clair inventé, une plaque noire que le
  LiDAR lit mal, la cuve creuse d'un évier, une bouilloire posée là, et une boîte de
  RoomPlan qui bouge de quelques centimètres pendant le scan.
*/
import Foundation
import simd

func lesDessus() {
  func boite(_ c: SIMD3<Float>, _ cap: Float) -> LectureDuRelief.Boite {
    LectureDuRelief.Boite(transform: repere(cap, c), dimensions: SIMD3(1.8, 0.92, 0.62))
  }
  let (centre, cap) = (SIMD3<Float>(2, 0.46, -1), Float(0.6))
  let vraie = boite(centre, cap)
  let t = vraie.transform
  var m = MemoireDesDessus()
  for image in 0..<90 {
    let oeil = SIMD3<Float>(Float.random(in: 0.5...2.5, using: &h), 1.5, Float.random(in: -0.5...1.5, using: &h))
    let bouge = boite(centre + SIMD3(Float.random(in: -0.04...0.04, using: &h), 0, Float.random(in: -0.04...0.04, using: &h)), cap)
    for c in MemoireDesDessus.sous(bouge) where !m.pleine(c.cle) && tire(0.5) {
      let (dx, dz) = (c.x - centre.x, c.z - centre.z)
      let u = dx * t.columns.0.x + dz * t.columns.0.z
      let v = dx * t.columns.2.x + dz * t.columns.2.z
      guard abs(u) < 0.9, abs(v) < 0.31 else { continue }
      let plaque = u > 0 && u < 0.58 && v > -0.26 && v < 0.25
      let cuve = u > -0.7 && u < -0.3 && abs(v) < 0.2
      let bouilloire = image < 45 && u > 0.7 && v > 0.1
      let dessusDeLOeil = oeil.y - 0.92
      // À vingt centimètres au fond de la cuve, à vingt-cinq au-dessus pour la bouilloire.
      let hauteur: Float = (cuve ? -0.2 : bouilloire ? 0.25 : 0) + Float.random(in: -0.01...0.01, using: &h)
      let attendue = simd_length(SIMD3(c.x - oeil.x, dessusDeLOeil, c.z - oeil.z))
      let mesure = attendue * (1 - hauteur / dessusDeLOeil)
      guard let vue = MemoireDesDessus.juger(mesure: plaque ? attendue * Float.random(in: 0.97...1.5, using: &h) : mesure,
        attendue: attendue, auDessus: dessusDeLOeil, confiance: plaque ? 0 : 2) else { continue }
      m.noter(c.cle, clarte: UInt8((plaque ? 30 : bouilloire ? 10 : 170) + Int.random(in: -8...8, using: &h)), vue: vue)
    }
  }
  // Le plan livré est tourné et déplacé : la lecture suit la pose du passage.
  let pose = Reperes.Pose(c: cos(0.9), s: sin(0.9), t: SIMD3(4, 0, -3))
  let q = pose.placer(centre)
  let a = pose.tourner(SIMD2(t.columns.0.x, t.columns.0.z))
  let b = pose.tourner(SIMD2(t.columns.2.x, t.columns.2.z))
  let livree = LectureDuRelief.Boite(
    transform: simd_float4x4(columns: (SIMD4(a.x, 0, a.y, 0), SIMD4(0, 1, 0, 0), SIMD4(b.x, 0, b.y, 0), SIMD4(q.x, q.y, q.z, 1))),
    dimensions: vraie.dimensions)
  guard let p = m.plateau(livree, pose: pose), let cols = p["cols"] as? Int, let rows = p["rows"] as? Int,
        let clarte = p["clarte"] as? [Int], let creux = p["creux"] as? [Int], let muets = p["muets"] as? [Int] else {
    return verifier("le dessus d'un meuble bas se lit", false)
  }
  verifier("le dessus a ses cases de cinq centimètres", cols == 36 && rows == 12 && clarte.count == 432, "\(cols) × \(rows)")
  var (justes, total, fond, sourdes) = (0, 0, 0, 0)
  for r in 0..<rows {
    for k in 0..<cols {
      let (u, v) = ((Float(k) + 0.5) * 0.05 - 0.9, (Float(r) + 0.5) * (0.62 / 12) - 0.31)
      let i = r * cols + k
      // Les bords, à une case près, peuvent hésiter.
      let loin = abs(u) > 0.06 && abs(u - 0.58) > 0.06 && abs(v + 0.26) > 0.06 && abs(v - 0.25) > 0.06 && abs(u) < 0.84
      guard loin else { continue }
      let plaque = u > 0 && u < 0.58 && v > -0.26 && v < 0.25
      total += 1
      if clarte[i] >= 0, (clarte[i] < 60) == plaque { justes += 1 }
      if u > -0.64, u < -0.36, abs(v) < 0.14, creux[i] >= 50 { fond += 1 }
      if plaque, muets[i] == 100 { sourdes += 1 }
    }
  }
  verifier("la plaque noire se lit à sa place, et rien d'autre n'est noir", justes == total, "\(justes)/\(total)")
  verifier("la cuve est creuse", fond >= 20, "\(fond) cases")
  verifier("le verre muet garde sa couleur", sourdes > 40, "\(sourdes) cases")
  verifier("ce qui est posé sur le plan ne se lit pas", MemoireDesDessus.juger(mesure: 0.9, attendue: 1.2, auDessus: 0.6, confiance: 2) == nil)
  verifier("un meuble jamais regardé ne dit rien", MemoireDesDessus().plateau(livree, pose: pose) == nil)
}
