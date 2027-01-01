import Foundation
import simd

/**
 LE RECALAGE, éprouvé sur une pièce dessinée dont on déplace la pose d'un écart
 CONNU : on sait ce qu'il fallait corriger, et où il ne fallait rien corriger.
 */

private let (L, H) = (256, 192)
private typealias Boite = [(Float, Float)]

/// Une caisse sous le plafond, une armoire, un meuble bas.
private let MEUBLES: [Boite] = [[(0, 4), (2.25, 2.6), (0, 0.2)], [(3.4, 4), (0, 2), (1, 2.4)], [(0, 0.45), (0, 0.8), (0.8, 2)]]

private func pose(_ o: SIMD3<Float>, vers: SIMD3<Float>) -> simd_float4x4 {
  let z = simd_normalize(o - vers)
  let x = simd_normalize(SIMD3<Float>(z.z, 0, -z.x))
  let y = SIMD3<Float>(z.y * x.z - z.z * x.y, z.z * x.x - z.x * x.z, z.x * x.y - z.y * x.x)
  return simd_float4x4(columns: (SIMD4(x.x, x.y, x.z, 0), SIMD4(y.x, y.y, y.z, 0), SIMD4(z.x, z.y, z.z, 0), SIMD4(o.x, o.y, o.z, 1)))
}

/// `nu` : un seul mur, sans bord ni plafond.
private func distance(_ o: SIMD3<Float>, _ d: SIMD3<Float>, _ meubles: [Boite], nu: Bool) -> Float {
  var t = Float(20)
  func plan(_ k: Int, _ v: Float) {
    let x = (v - o[k]) / d[k]
    if x > 1e-5 { t = min(t, x) }
  }
  plan(2, 0)
  if nu { return t }
  plan(0, 0)
  plan(0, 4)
  plan(1, 0)
  plan(1, 2.6)
  plan(2, 3.2)
  for b in meubles {
    var (de, a) = (Float(0), Float.infinity)
    for k in 0..<3 {
      let (p, q) = ((b[k].0 - o[k]) / d[k], (b[k].1 - o[k]) / d[k])
      (de, a) = (max(de, min(p, q)), min(a, max(p, q)))
    }
    if de <= a, de > 0 { t = min(t, de) }
  }
  return t
}

private struct Passage {
  var memoire = MemoireDeProfondeur()
  var temps: [Double] = []
  /// Ce qu'il reste d'écart après correction, image par image (m).
  var restes: [SIMD3<Float>] = []

  mutating func image(_ o: SIMD3<Float>, vers: SIMD3<Float>, glisse: SIMD3<Float>, meubles: [Boite] = MEUBLES, nu: Bool = false) {
    let m = pose(o, vers: vers)
    var z = [Float32](repeating: 0, count: L * H)
    for j in 0..<H { for i in 0..<L {
      let d = m * SIMD4<Float>((Float(i) + 0.5 - 128) / 210, -(Float(j) + 0.5 - 96) / 210, -1, 0)
      z[j * L + i] = distance(o, SIMD3(d.x, d.y, d.z), meubles, nu: nu) + bruit(0.005)
    } }
    let la = pose(o + glisse, vers: vers + glisse)
    let sure = [UInt8](repeating: 2, count: L * H)
    let t = Date()
    z.withUnsafeBytes { zb in
      sure.withUnsafeBytes { sb in
        memoire.verser(profondeur: zb.baseAddress!, ligne: L * 4, confiance: sb.baseAddress!, ligneConfiance: L,
                       oeil: MemoireDeProfondeur.Oeil(position: o + glisse, inverse: la.inverse, fx: 210, fy: 210, cx: 128, cy: 96,
                                                      largeur: Float(L), hauteur: Float(H), vitesse: 0.3), pose: la)
      }
    }
    temps.append(Date().timeIntervalSince(t) * 1000)
    restes.append(memoire.recalage.correction + glisse)
  }

  /// Un tour de la pièce en `n` images, le téléphone qui monte et qui descend.
  mutating func tour(_ n: Int, glisse: (Int) -> SIMD3<Float>, meubles: [Boite] = MEUBLES) {
    for k in 0..<n {
      let a = Float(k) / Float(n) * 2 * .pi
      let o = SIMD3<Float>(2 + 0.7 * cos(a), 1.45, 1.6 + 0.5 * sin(a))
      image(o, vers: SIMD3(o.x - 2 * cos(a + 0.3), 1.45 + 0.9 * sin(Float(k) * 1.9), o.z - 2 * sin(a + 0.3)), glisse: glisse(k), meubles: meubles)
    }
  }
}

private func pire(_ x: ArraySlice<SIMD3<Float>>) -> Float { x.map { simd_length($0) }.max() ?? 0 }
private func cm(_ x: Float) -> String { String(format: "%.1f cm", x * 100) }

func leRecalage() {
  print("LE RECALAGE À LA SOURCE")
  let rien = SIMD3<Float>(0, 0, 0)

  var sain = Passage()
  sain.tour(24) { _ in rien }
  sain.tour(24) { _ in rien }
  verifier("un suivi juste ne bouge pas de plus d'un centimètre et demi", pire(sain.restes[...]) < 0.015, cm(pire(sain.restes[...])))

  let ecart = SIMD3<Float>(0.03, -0.035, 0.025)
  // Huit bruits : un seul passait au vert un jour et pas le lendemain.
  var deux = Passage()
  var (milieux, queues, doubles): ([Float], [Float], [Float]) = ([], [], [])
  for _ in 0..<8 {
    deux = Passage()
    deux.tour(24) { _ in rien }
    deux.tour(24) { _ in ecart }
    // Le plafond ne se revoit qu'au tiers du tour : avant lui, rien ne dit la hauteur.
    let fin = deux.restes[38...].map { simd_length($0) }.sorted()
    milieux.append(fin[fin.count / 2])
    queues.append(fin[fin.count * 9 / 10])
    // Le plafond, loin des bords et de la caisse : un seul exemplaire.
    let haut = deux.memoire.points().filter { $0.y > 2.5 && $0.x > 0.4 && $0.x < 3.2 && $0.z > 0.4 && $0.z < 2.9 }.map { abs($0.y - 2.6) }
    doubles.append(Float(haut.filter { $0 > 0.02 }.count) / Float(max(1, haut.count)))
  }
  verifier("un second passage décalé de \(cm(simd_length(ecart))) revient sur le premier, huit fois sur huit",
           milieux.allSatisfy { $0 < 0.012 } && queues.allSatisfy { $0 < 0.025 },
           "médianes \(milieux.map(cm)), neuf sur dix \(queues.map(cm))")
  verifier("et la mémoire ne tient qu'un plafond", doubles.allSatisfy { $0 < 0.1 }, "\(doubles.map { String(format: "%.0f %%", $0 * 100) })")
  let bilan = deux.memoire.recalage.bilan()
  let moments = bilan["moments"] as? [[Int]] ?? []
  verifier("et le diagnostic dit de combien, et quand", moments.contains { (25...32).contains($0[0]) } && !moments.contains { $0[0] < 20 }, "\(bilan)")

  var loin = Passage()
  loin.tour(24) { _ in rien }
  loin.tour(24) { _ in SIMD3(0.15, 0, 0.12) }
  verifier("quinze centimètres, ce n'est plus un glissement : jamais plus de sept de corrigés",
           loin.restes[24...].allSatisfy { simd_length($0 - SIMD3<Float>(0.15, 0, 0.12)) <= Recalage.MAX + 0.001 }, "\(loin.memoire.recalage.bilan()["doutes"] ?? "")")

  var nu = Passage()
  for k in 0..<12 { nu.image(SIMD3(1 + Float(k) * 0.1, 1.45, 2), vers: SIMD3(1 + Float(k) * 0.1, 1.45, 0), glisse: rien, nu: true) }
  for k in 0..<12 { nu.image(SIMD3(1 + Float(k) * 0.1, 1.45, 2), vers: SIMD3(1 + Float(k) * 0.1, 1.45, 0), glisse: SIMD3(0.04, 0.03, 0.03), nu: true) }
  let c = nu.memoire.recalage.correction
  verifier("un mur nu ne corrige que sa distance, ni sa longueur ni sa hauteur", abs(c.x) < 0.005 && abs(c.y) < 0.005 && abs(c.z + 0.03) < 0.01, "\(c)")

  // Le suivi saute pendant qu'on ne regarde plus le haut : la correction de hauteur d'avant ne vaut plus.
  var saute = Passage()
  saute.tour(24) { _ in rien }
  saute.tour(24) { _ in SIMD3(0.03, 0.04, 0.03) }
  let avant = saute.memoire.recalage.correction
  for k in 0..<4 {
    saute.image(SIMD3(1 + Float(k) * 0.05, 1.1, 2.2), vers: SIMD3(0.2, 1.0, 0.3), glisse: SIMD3(-0.03, -0.04, -0.03))
  }
  verifier("après un saut, ce que l'image ne montre pas ne garde pas l'ancienne correction",
           abs(avant.y + 0.04) < 0.015 && abs(saute.memoire.recalage.correction.y) < 0.015, "\(avant.y) puis \(saute.memoire.recalage.correction.y)")

  // Et si rien ne la redit jamais, on n'attend pas sans fin : une pièce neuve doit entrer.
  let attend = saute.memoire.recalage.doute
  for k in 0..<Recalage.ATTENDRE {
    saute.image(SIMD3(1 + Float(k % 4) * 0.05, 1.1, 2.2), vers: SIMD3(0.2, 1.0, 0.3), glisse: SIMD3(-0.03, -0.04, -0.03))
  }
  verifier("la hauteur perdue s'attend, puis ne s'attend plus", attend && !saute.memoire.recalage.doute)

  var bouge = Passage()
  bouge.tour(24) { _ in rien }
  bouge.tour(24, glisse: { _ in rien }, meubles: [MEUBLES[0], [(3.4, 4), (0, 2), (1.05, 2.45)], [(0.06, 0.51), (0, 0.8), (0.8, 2)]])
  verifier("deux meubles déplacés de cinq centimètres ne déplacent pas la pièce", pire(bouge.restes[24...]) < 0.015, cm(pire(bouge.restes[24...])))

  // Le prix : la même suite, avec et sans.
  var sans = Passage()
  sans.memoire.recale = false
  sans.tour(24) { _ in rien }
  sans.tour(24) { _ in rien }
  func milieu(_ x: [Double]) -> Double { x.sorted()[x.count / 2] }
  verifier("sans recalage, rien n'est corrigé", sans.memoire.recalage.images == 0 && sans.memoire.recalage.correction == rien)
  verifier("et il coûte moins de quatre millisecondes par image", milieu(sain.temps) - milieu(sans.temps) < 4,
           String(format: "%.2f ms avec, %.2f sans, pire %.2f (Linux)", milieu(sain.temps), milieu(sans.temps), sain.temps.max() ?? 0))
}
