/*
  LE RIDEAU N'EST PAS LE MUR — murs inventés. Le plan de RoomPlan est décalé de
  0 à 6 cm, devant ou derrière la vraie face, parfois de travers ; un rideau pend
  à quelques centimètres, plis compris ; l'œil se promène ; le LiDAR tremble d'un
  centimètre. La lecture suit les refus de `FrameImage.color` : soixante degrés de
  biais, et huit centimètres le long du rayon.
*/
import Dispatch
import Foundation
import simd

private struct Scene {
  /// La vraie face, devant (+) ou derrière (−) le plan, en mètres ; et ce qu'elle prend d'un bout à l'autre.
  var decalage: Float
  var travers: Float = 0
  /// Le rideau : devant la face, et les colonnes qu'il couvre.
  var rideau: Float?
  var colonnes: Set<Int> = []
  /// La fenêtre, dont la vitre est au fond de l'embrasure.
  var fenetre: ClosedRange<Float>?
}

private let murPeint = LectureDuRelief.Boite(transform: repere(0.6, SIMD3(3, 1.25, -2)), dimensions: SIMD3(3.6, 2.5, 0))
private func baieDe(_ u: ClosedRange<Float>) -> LectureDuRelief.Boite {
  let p = murPeint.transform * SIMD4<Float>((u.lowerBound + u.upperBound) / 2, 0.3, 0.02, 1)
  return LectureDuRelief.Boite(transform: repere(0.6, SIMD3(p.x, p.y, p.z)), dimensions: SIMD3(u.upperBound - u.lowerBound, 1.3, 0))
}

/// Un scan : les écarts médians des vingt-quatre cases, et ce que chacune montrait.
private func scanner(_ s: Scene) -> (ecarts: [Float?], tissu: [Bool]) {
  var lots = [[Float]](repeating: [], count: 24)
  var tissu = [Bool](repeating: false, count: 24)
  let plis = (0..<24).map { _ in Float.random(in: -0.015...0.015, using: &h) }
  for k in 0..<24 { tissu[k] = s.rideau != nil && s.colonnes.contains(k % 6) }
  for _ in 0..<60 {
    let oeil = SIMD2<Float>(Float.random(in: -2.5...2.5, using: &h), Float.random(in: 0.9...3.5, using: &h))
    for k in 0..<24 where Float.random(in: 0..<1, using: &h) < 0.4 {
      let u = (Float(k % 6) + 0.5) * 0.6 - 1.8
      let v = 1.25 - (Float(k / 6) + 0.5) * 0.625
      let dist = SIMD3<Float>(oeil.x - u, 0.3 - v, oeil.y)
      let l = simd_length(dist)
      guard oeil.y / l > 0.5 else { continue }
      var e = s.decalage + s.travers * u / 3.6
      if tissu[k], let r = s.rideau { e += r + plis[k] } else if let f = s.fenetre, f.contains(u), v < 0.95, v > -0.35 { e -= 0.05 }
      let z = l * Float.random(in: 0.86...1, using: &h)
      let bruit = Float.random(in: -1...1, using: &h) + Float.random(in: -1...1, using: &h)
      let mesure = z * (1 - e / oeil.y) + bruit * (0.006 + 0.003 * z)
      guard abs(mesure - z) < 0.08 else { continue }
      lots[k].append(PeintureDuMur.ecart(mesure: mesure, attendue: z, distance: oeil.y))
    }
  }
  return (lots.map { l in l.count < 4 ? nil : Array(l.prefix(24)).sorted()[min(l.count, 24) / 2] }, tissu)
}

func laPeintureDuMur() {
  print("\n--- la peinture du mur")
  let decalages: [Float] = [-0.06, -0.05, -0.04, -0.03, -0.02, -0.01, 0, 0.01, 0.02, 0.03, 0.04, 0.05, 0.06]
  func dire(_ s: Scene) -> (etats: [Int], tissu: [Bool], vues: Int) {
    let r = scanner(s)
    let baies = s.fenetre.map { [baieDe($0)] } ?? []
    return (PeintureDuMur.cases(ecarts: r.ecarts, colonnes: 6, lignes: 4, sur: murPeint, baies: baies), r.tissu, r.ecarts.filter { $0 != nil }.count)
  }

  // Sans rideau : un mur ne perd pas ses cases, d'aplomb ou de travers.
  for travers in [Float(0), 0.03, 0.06] {
    var pire: Float = 1
    var ou: Float = 0
    var perdus = 0
    for d in decalages {
      var garde = 0, vues = 0
      for _ in 0..<200 {
        let r = dire(Scene(decalage: d, travers: travers))
        let g = r.etats.filter { $0 == PeintureDuMur.mur }.count
        garde += g; vues += r.vues
        if r.vues >= 8 && g < 3 { perdus += 1 }
      }
      let part = Float(garde) / Float(max(1, vues))
      if part < pire { pire = part; ou = d }
    }
    verifier("mur nu, de travers de \(Int(travers * 100)) cm : aucun mur perdu", perdus == 0, "\(perdus) perdus sur 2600")
    verifier("mur nu, de travers de \(Int(travers * 100)) cm : ses cases restent", pire > (travers > 0.05 ? 0.5 : 0.95),
             "au pire \(Int(pire * 100)) % gardées, décalage \(Int((ou * 100).rounded())) cm")
  }

  // Avec rideau sur quatre colonnes : il ne vote plus, le mur si.
  for (nom, fenetre) in [("sans fenêtre", nil as ClosedRange<Float>?), ("devant une fenêtre", -1.2...0.2)] {
    for r in [Float(0.05), 0.07] {
      var trompes = 0, lus = 0, vides = 0, tissuDit = 0, tissuVu = 0
      var avant = 0
      for d in decalages {
        for _ in 0..<200 {
          let x = dire(Scene(decalage: d, rideau: r, colonnes: [0, 1, 2, 3], fenetre: fenetre))
          let murs = x.etats.indices.filter { x.etats[$0] == PeintureDuMur.mur }
          let faux = murs.filter { x.tissu[$0] }.count
          tissuDit += faux
          tissuVu += x.etats.indices.filter { x.tissu[$0] && x.etats[$0] != PeintureDuMur.nonVue && x.etats[$0] != PeintureDuMur.baie }.count
          if murs.count < 3 { vides += 1; continue }
          lus += 1
          if faux * 2 > murs.count { trompes += 1 }
          if x.etats.indices.filter({ x.tissu[$0] && x.etats[$0] != PeintureDuMur.nonVue }).count * 2 > x.vues { avant += 1 }
        }
      }
      verifier("rideau à \(Int(r * 100)) cm, \(nom) : il ne l'emporte plus", Float(trompes) < Float(lus) * 0.02,
               "\(trompes) murs sur \(lus) (\(avant) avant la règle), \(vides) sans avis ; \(tissuDit) cases de tissu crues sur \(tissuVu)")
    }
  }

  // Le plan posé sur le rideau, la vraie face hors de portée : rien ne le dit, et l'essai l'avoue.
  let cache = dire(Scene(decalage: -0.12, rideau: 0.12, colonnes: [0, 1, 2, 3]))
  verifier("mur hors de portée derrière le rideau : ses cases se disent non vues", cache.etats.enumerated().allSatisfy { $0.offset % 6 < 4 || $0.element == PeintureDuMur.nonVue })

  // L'emprise d'une baie, et celle du mur d'à côté.
  let f = PeintureDuMur.cases(ecarts: [Float?](repeating: 0, count: 24), colonnes: 6, lignes: 4, sur: murPeint, baies: [baieDe(-1.2...0.2)])
  verifier("la fenêtre retire ses cases, et elles seules", f.enumerated().allSatisfy { ($0.element == PeintureDuMur.baie) == ([1, 2].contains($0.offset % 6) && $0.offset / 6 < 3) }, "\(f)")
  let ailleurs = LectureDuRelief.Boite(transform: repere(0.6 + .pi / 2, SIMD3(3, 1.25, -2)), dimensions: SIMD3(1, 1.3, 0))
  verifier("la baie d'un autre mur ne retire rien", PeintureDuMur.emprise(ailleurs, sur: murPeint) == nil)

  // Ce que la mesure ajoute à une lecture : une division, un produit, et la même place en mémoire.
  verifier("la quatrième valeur ne prend pas de place", MemoryLayout<SIMD4<Float>>.stride == MemoryLayout<SIMD3<Float>>.stride)
  let zs = (0..<4096).map { _ in Float.random(in: 0.8...4, using: &h) }
  func chrono(_ corps: () -> Float) -> Double {
    var meilleur = Double.infinity
    for _ in 0..<7 {
      let t = DispatchTime.now().uptimeNanoseconds
      let x = corps()
      let ns = Double(DispatchTime.now().uptimeNanoseconds - t)
      if x == 12345 { print("") }
      meilleur = min(meilleur, ns)
    }
    return meilleur / (4096 * 200)
  }
  let sans = chrono { var x: Float = 0; for _ in 0..<200 { for z in zs { let m = z * 1.003; if abs(m - z) < 0.08 { x += z } } }; return x }
  let avec = chrono { var x: Float = 0; for _ in 0..<200 { for z in zs { let m = z * 1.003; if abs(m - z) < 0.08 { x += z + PeintureDuMur.ecart(mesure: m, attendue: z, distance: z * 0.8) } } }; return x }
  let e: [Float?] = (0..<24).map { _ in Float.random(in: -0.02...0.02, using: &h) }
  let t2 = DispatchTime.now().uptimeNanoseconds
  var somme = 0
  for _ in 0..<10_000 { somme += PeintureDuMur.cases(ecarts: e, colonnes: 6, lignes: 4, sur: murPeint, baies: [baieDe(-1.2...0.2)])[0] }
  let parMur = Double(DispatchTime.now().uptimeNanoseconds - t2) / 10_000 / 1000
  verifier("la mesure coûte moins de dix nanosecondes par lecture (Linux)", avec - sans < 10, String(format: "%.2f ns de plus ; la règle, une fois à la fin : %.1f µs par mur%@", avec - sans, parMur, somme < 0 ? "!" : ""))
}
