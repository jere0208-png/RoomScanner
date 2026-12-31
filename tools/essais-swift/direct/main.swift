/*
  LE RELEVÉ NE CHANGE PAS, À L'OCTET PRÈS — habillage ou non.

  Trois cents pièces inventées passent par le vrai calcul du direct (le code de
  l'app, sorti par `extraire.py`) et tout ce qui part au JavaScript s'écrit ici,
  une ligne par lecture. `temoin.txt` a été écrit par le code d'AVANT la pièce
  qui s'allume (31a4eb2) : la moindre différence se voit.
*/
import Foundation
import RoomPlan
import simd

var graine: UInt64 = 20_261_231
func hasard(_ a: Float, _ b: Float) -> Float {
  graine = graine &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
  return a + (b - a) * Float(graine >> 40) / Float(1 << 24)
}
func numero(_ k: Int) -> UUID { UUID(uuidString: String(format: "00000000-0000-4000-8000-%012d", k))! }
func pose(_ x: Float, _ y: Float, _ z: Float, _ a: Float) -> simd_float4x4 {
  simd_float4x4(columns: (SIMD4(cos(a), 0, -sin(a), 0), SIMD4(0, 1, 0, 0), SIMD4(sin(a), 0, cos(a), 0), SIMD4(x, y, z, 1)))
}
func surete() -> CapturedRoom.Confidence { let r = hasard(0, 1); return r < 0.2 ? .low : r < 0.5 ? .medium : .high }

for essai in 0..<300 {
  var r = CapturedRoom()
  let (l, p, h) = (hasard(2, 6), hasard(2, 6), hasard(2.3, 2.8))
  let d = Float.pi / 2
  // La pièce, la chambre d'à côté qu'on n'aperçoit que par la porte, et des murs qui manquent.
  let murs: [(Float, Float, Float, Float)] = [
    (0, -p / 2, l, 0), (l / 2, 0, p, d), (0, p / 2, l, 2 * d), (-l / 2, 0, p, -d),
    (l / 2 + 3, 0, p, d), (l / 2 + 1.5, -p / 2, 3, 0), (l / 2 + 1.5, p / 2, 3, 0),
  ]
  for (k, m) in murs.enumerated() where hasard(0, 1) < 0.88 {
    r.walls.append(.init(numero(k), SIMD3(m.2, h, 0), pose(m.0, h / 2, m.1, m.3 + hasard(-0.02, 0.02)), surete()))
  }
  r.doors.append(.init(numero(20), SIMD3(0.8, 2, 0), pose(l / 2, 1, hasard(-0.5, 0.5), d), surete()))
  if hasard(0, 1) < 0.5 { r.doors.append(.init(numero(21), SIMD3(1.8, h - 0.05, 0), pose(-l / 2, h / 2, 0, -d), surete())) }
  for k in 0..<Int(hasard(0, 4)) { r.windows.append(.init(numero(30 + k), SIMD3(1, 1.2, 0), pose(hasard(-1, l), 1.5, -p / 2, 0), surete())) }
  if hasard(0, 1) < 0.3 { r.openings.append(.init(numero(40), SIMD3(1, 2, 0), pose(0, 1, p / 2, 0), surete())) }
  for k in 0..<Int(hasard(0, 6)) {
    r.objects.append(.init(numero(50 + k), SIMD3(1.2, 0.8, 0.6), pose(hasard(-l / 2, l), 0.4, hasard(-p / 2, p / 2), hasard(0, 3)), surete(), k % 2 == 0 ? .sofa : .chair))
  }
  var chemin: [Float] = []
  for _ in 0..<Int(hasard(0, 40)) { chemin += [hasard(-l / 2.5, l / 2.5), hasard(-p / 2.5, p / 2.5)] }
  let cible = hasard(0, 1) < 0.5 ? numero(Int(hasard(0, 7))) : nil
  let camera = hasard(0, 1) < 0.9 ? pose(hasard(-1, 1), 1.5, hasard(-1, 1), hasard(0, 6)) : nil
  let a = RoomScanManager.analyserLeDirect(r, chemin: chemin, cible: cible, camera: camera)
  let corps = try JSONSerialization.data(withJSONObject: a.corps.mapValues { v -> Any in
    if let f = v as? Float { return "\(f)" }
    if let m = v as? [String: Any] { return m.mapValues { "\($0)" } }
    return v
  }, options: [.sortedKeys])
  print(essai, a.apercu, a.cible?.uuidString ?? "-", a.murValide, String(decoding: corps, as: UTF8.self))
}
