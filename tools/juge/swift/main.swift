// ESSAI du contre-expert, jamais fusionné : l'ancienne règle et la nouvelle (`PoseLue`, le vrai fichier) sur les mêmes gestes.
import Foundation
import simd

struct Hasard: RandomNumberGenerator {
  var e: UInt64
  mutating func next() -> UInt64 {
    e &+= 0x9E37_79B9_7F4A_7C15
    var z = e
    z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
    z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
    return z ^ (z >> 31)
  }
}
var h = Hasard(e: 77)
func u(_ a: Double, _ b: Double) -> Double { Double.random(in: a...b, using: &h) }

/// La règle d'avant, recopiée de 3990bf6 (`RoomScanTexture.tick`).
struct Avant {
  var d: (SIMD3<Float>, SIMD3<Float>)?
  mutating func neuve(_ p: SIMD3<Float>, _ v: SIMD3<Float>) -> Bool {
    if let x = d, simd_distance(x.0, p) < 0.02, simd_dot(x.1, v) > 0.99985 { return false }
    d = (p, v)
    return true
  }
}

struct Geste { var t0, t1, a0, a1, x0, x1: Double; var arret: Bool }
struct Compte { var arrets = 0, couverts = 0, gardees = 0, jetees = 0, lues = 0, floues = 0, minutes = 0.0, pire = 0.0 }

func scenario(_ nom: String, arret: ClosedRange<Double>, angle: ClosedRange<Double>, duree: ClosedRange<Double>, marche: Double, tremble: Double, periode: Double) {
  var (av, ap) = (Compte(), Compte())
  for _ in 0..<40 {
    var gestes: [Geste] = []
    var (t, a, x) = (0.0, 0.0, 0.0)
    while t < 90 {
      let d = u(arret.lowerBound, arret.upperBound)
      gestes.append(Geste(t0: t, t1: t + d, a0: a, a1: a, x0: x, x1: x, arret: true)); t += d
      let (b, y) = (a + (u(0, 1) < 0.5 ? -1 : 1) * u(angle.lowerBound, angle.upperBound) * .pi / 180, x + u(-marche, marche))
      let k = u(duree.lowerBound, duree.upperBound)
      gestes.append(Geste(t0: t, t1: t + k, a0: a, a1: b, x0: x, x1: y, arret: false)); (t, a, x) = (t + k, b, y)
    }
    let (p1, p2, p3) = (u(0, 6), u(0, 6), u(0, 6))
    func ou(_ t: Double) -> (Double, Double, Int) {
      let i = gestes.firstIndex { t < $0.t1 } ?? gestes.count - 1
      let g = gestes[i], s = min(1, max(0, (t - g.t0) / (g.t1 - g.t0))), f = s * s * (3 - 2 * s)
      let r = tremble * .pi / 180 * (sin(7 * t + p1) + 0.6 * sin(23 * t + p2) + 0.4 * sin(51 * t + p3)) / 1.3
      return (g.a0 + (g.a1 - g.a0) * f + r, g.x0 + (g.x1 - g.x0) * f + 0.002 * sin(5 * t + p2), i)
    }
    for neuve in [false, true] {
      var (vieux, pose) = (Avant(), PoseLue())
      var c = Compte()
      var avant: (Double, SIMD3<Float>)?
      var vus = Set<Int>()
      var gardees: [(SIMD3<Float>, SIMD3<Float>)] = []
      var g2 = Hasard(e: UInt64(p1 * 1e6))
      var n = 0
      while true {
        n += 1
        let ici = Double(n) * periode + Double.random(in: 0...0.024, using: &g2)
        if ici > t { break }
        let image = ici - Double.random(in: 0...0.017, using: &g2)
        let (al, xx, i) = ou(image)
        let p = SIMD3<Float>(Float(xx), 1.45, 0), v = SIMD3<Float>(Float(sin(al)), 0, Float(cos(al)))
        var vitesse: Float = 0
        if let q = avant, ici - q.0 < 1 { vitesse = acos(max(-1, min(1, simd_dot(q.1, v)))) / Float(ici - q.0) }
        avant = (ici, v)
        guard neuve ? pose.neuve(p, v) : vieux.neuve(p, v) else { continue }
        c.lues += 1
        if neuve { pose.lue(p, v, vitesse: vitesse) }
        if vitesse > MemoireDeProfondeur.TROP_VITE { c.jetees += 1; continue }
        c.gardees += 1
        gardees.append((p, v))
        let vraie = abs(ou(image + 0.005).0 - ou(image - 0.005).0) / 0.01
        if vraie > 1.57 { c.floues += 1; c.pire = max(c.pire, vraie) }
        if gestes[i].arret { vus.insert(i) }
      }
      for (i, g) in gestes.enumerated() where g.arret && i > 0 && g.t1 <= t {
        c.arrets += 1
        let (p, v) = (SIMD3<Float>(Float(g.x0), 1.45, 0), SIMD3<Float>(Float(sin(g.a0)), 0, Float(cos(g.a0))))
        if vus.contains(i) || gardees.contains(where: { simd_distance($0.0, p) < 0.03 && simd_dot($0.1, v) > 0.9996 }) { c.couverts += 1 }
      }
      c.minutes = t / 60
      func plus(_ s: inout Compte) { s.arrets += c.arrets; s.couverts += c.couverts; s.gardees += c.gardees; s.jetees += c.jetees; s.lues += c.lues; s.floues += c.floues; s.minutes += c.minutes; s.pire = max(s.pire, c.pire) }
      if neuve { plus(&ap) } else { plus(&av) }
    }
  }
  func dire(_ c: Compte) -> String { "arrets vus \(c.couverts)/\(c.arrets), lues/min \(Int(Double(c.lues) / c.minutes)), jetees/min \(Int(Double(c.jetees) / c.minutes)), gardees floues \(c.floues) sur \(c.gardees) (pire \(Int(c.pire * 57.3)) deg/s)" }
  print("\(nom)\n   avant : \(dire(av))\n   apres : \(dire(ap))")
}
for (n, p) in [("5 lectures/s", 0.2), ("chaud, une sur deux", 0.4)] {
  scenario("\(n), arrets courts 0,3-0,8 s, virages vifs", arret: 0.3...0.8, angle: 30...120, duree: 0.25...0.7, marche: 0.1, tremble: 0.2, periode: p)
  scenario("\(n), arrets 0,8-2 s, virages vifs", arret: 0.8...2, angle: 30...120, duree: 0.25...0.7, marche: 0.1, tremble: 0.2, periode: p)
  scenario("\(n), main qui tremble (0,6 deg)", arret: 0.8...2, angle: 30...120, duree: 0.25...0.7, marche: 0.1, tremble: 0.6, periode: p)
  scenario("\(n), balayage calme en marchant", arret: 0.2...0.6, angle: 20...60, duree: 0.8...2, marche: 0.8, tremble: 0.3, periode: p)
  scenario("\(n), trepied", arret: 3...8, angle: 30...90, duree: 0.3...0.6, marche: 0, tremble: 0.02, periode: p)
}
