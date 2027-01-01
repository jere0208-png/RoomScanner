/*
  LA MÉMOIRE DE PROFONDEUR, ET CE QU'ON Y RELIT — géométrie inventée : une
  fenêtre de 1,20 m, un coffre de 14 cm sur 24 au-dessus, une gaine de 30 cm
  sur 20 plus loin, une caméra de 256 par 192 points. Ce qu'on vérifie : un scan
  court laisse assez de points, le DESSOUS du coffre en fait partie, la fenêtre
  peut n'être annoncée qu'à la fin, et ne pas avoir regardé se dit. Et combien
  coûtent une image et tout un logement, en temps et en mémoire.
*/
import Foundation
import simd

private typealias B = LectureDuRelief.Boite
private let L = 256, H = 192

private func fenetre(_ dx: Float = 0, _ dy: Float = 0) -> B {
  B(transform: repere(0, SIMD3(dx, 1.5 + dy, 0)), dimensions: SIMD3(1.2, 1.0, 0))
}
private func mur(_ angle: Float = 0) -> B { B(transform: repere(angle, SIMD3(0.5, 1.25, 0)), dimensions: SIMD3(5, 2.5, 0)) }

/// La caméra en `o`, tournée vers `vers`, la tête droite.
private func oeil(_ o: SIMD3<Float>, vers: SIMD3<Float>, vitesse: Float = 0.3) -> (MemoireDeProfondeur.Oeil, simd_float4x4) {
  let z = simd_normalize(o - vers)
  let x = simd_normalize(SIMD3<Float>(z.z, 0, -z.x))
  let y = SIMD3<Float>(z.y * x.z - z.z * x.y, z.z * x.x - z.x * x.z, z.x * x.y - z.y * x.x)
  let m = simd_float4x4(columns: (SIMD4(x.x, x.y, x.z, 0), SIMD4(y.x, y.y, y.z, 0), SIMD4(z.x, z.y, z.z, 0), SIMD4(o.x, o.y, o.z, 1)))
  return (MemoireDeProfondeur.Oeil(position: o, inverse: m.inverse, fx: 210, fy: 210, cx: 128, cy: 96,
                                   largeur: Float(L), hauteur: Float(H), vitesse: vitesse), m)
}

/// Le mur (z = 0), le coffre et la gaine devant lui, le vide de la vitre, le sol : la distance le long de l'axe, ou rien.
private func profondeur(_ o: SIMD3<Float>, _ d: SIMD3<Float>) -> Float? {
  var t = Float.infinity
  let boites: [[(Float, Float)]] = [[(-0.65, 0.65), (2.0, 2.24), (0, 0.14)], [(1.8, 2.1), (0, 2.5), (0, 0.2)]]
  for b in boites {
    var (de, a) = (Float(0), Float.infinity)
    for k in 0..<3 {
      let (p, q) = ((b[k].0 - o[k]) / d[k], (b[k].1 - o[k]) / d[k])
      de = max(de, min(p, q))
      a = min(a, max(p, q))
    }
    if de <= a, de > 0 { t = min(t, de) }
  }
  if d.y < 0 { t = min(t, -o.y / d.y) }
  let mur = -o.z / d.z
  let p = o + d * mur
  let vitre = abs(p.x) < 0.6 && p.y > 1.0 && p.y < 2.0
  if mur > 0, mur < t { return vitre ? nil : mur }
  return t.isFinite ? t : nil
}

/// Une image : la carte de profondeur et sa confiance, comme ARKit les tend.
private func image(_ o: SIMD3<Float>, _ m: simd_float4x4) -> [Float32] {
  var z = [Float32](repeating: 0, count: L * H)
  for j in 0..<H { for i in 0..<L {
    let d = m * SIMD4<Float>((Float(i) + 0.5 - 128) / 210, -(Float(j) + 0.5 - 96) / 210, -1, 0)
    if let t = profondeur(o, SIMD3(d.x, d.y, d.z)) { z[j * L + i] = t + bruit(0.004) }
  } }
  return z
}

/// Le temps passé dans la mémoire, seule (ms).
@discardableResult
private func regarder(
  _ a: inout MemoireDeProfondeur, _ o: SIMD3<Float>, vers: SIMD3<Float>, vitesse: Float = 0.3, confiance: UInt8 = 2,
  toute: [Float32]? = nil, decale: SIMD3<Float> = SIMD3(0, 0, 0)
) -> Double {
  let (_, m) = oeil(o, vers: vers, vitesse: vitesse)
  let z = toute ?? image(o, m)
  let (vue, pose) = oeil(o + decale, vers: vers + decale, vitesse: vitesse)
  let sure = [UInt8](repeating: confiance, count: L * H)
  let t = Date()
  z.withUnsafeBytes { zb in
    sure.withUnsafeBytes { sb in
      a.verser(profondeur: zb.baseAddress!, ligne: L * 4, confiance: sb.baseAddress!, ligneConfiance: L, oeil: vue, pose: pose)
    }
  }
  return Date().timeIntervalSince(t) * 1000
}

private struct Compte {
  var face = 0, dessous = 0, mur = 0, total = 0
  init(_ r: [String: Any]?) {
    let v = r?["profondeur"] as? [Int] ?? []
    total = v.count / 3
    for i in stride(from: 0, to: v.count, by: 3) {
      let (u, h, w) = (v[i], v[i + 1], v[i + 2])
      if abs(u) < 600, h > 20, h < 220, abs(w - 140) < 20 { face += 1 }
      if abs(u) < 600, abs(h) < 20, w > 30, w < 115 { dessous += 1 }
      if abs(u) > 700, abs(w) < 20 { mur += 1 }
    }
  }
}

/**
 CE QUE BAVE UNE ARÊTE : deux meubles devant un mur, l'image brouillée de
 `sigma` pixels dans l'inverse de la distance. La mesure doit retrouver `sigma`.
 `doute` : ce que l'iPhone dit de ses pixels.
 */
private func baveMesuree(_ sigma: Float, doute: UInt8 = 2, vide: Bool = false) -> (MemoireDeProfondeur, Float?) {
  let meubles: [[(Float, Float)]] = vide ? [] : [[(-1.0, -0.4), (0, 1.2), (0, 0.45)], [(0.3, 0.9), (0.5, 1.6), (0, 0.3)]]
  var a = MemoireDeProfondeur()
  for k in 0..<10 {
    let (o, vers) = (SIMD3<Float>(Float(k) * 0.2 - 1, 1.45, 2.2), SIMD3<Float>(Float(k) * 0.1 - 0.5, 1.1, 0))
    let (_, m) = oeil(o, vers: vers)
    var q = [Float](repeating: 0, count: L * H)
    for j in 0..<H { for i in 0..<L {
      let r = m * SIMD4<Float>((Float(i) + 0.5 - 128) / 210, -(Float(j) + 0.5 - 96) / 210, -1, 0)
      let d = SIMD3<Float>(r.x, r.y, r.z)
      var t = d.z < 0 ? -o.z / d.z : Float(8)
      if d.y < 0 { t = min(t, -o.y / d.y) }
      if d.y > 0 { t = min(t, (2.5 - o.y) / d.y) }
      if d.x < 0 { t = min(t, (-2 - o.x) / d.x) }
      for b in meubles {
        var (de, a) = (Float(0), Float.infinity)
        for k in 0..<3 {
          let (x, y) = ((b[k].0 - o[k]) / d[k], (b[k].1 - o[k]) / d[k])
          (de, a) = (max(de, min(x, y)), min(a, max(x, y)))
        }
        if de <= a, de > 0 { t = min(t, de) }
      }
      q[j * L + i] = 1 / t
    } }
    let rayon = Int((2.5 * sigma).rounded(.up))
    let poids = (-rayon...rayon).map { exp(-Float($0 * $0) / (2 * sigma * sigma)) }
    for (dx, dy) in [(1, 0), (0, 1)] {
      let avant = q
      for j in 0..<H { for i in 0..<L {
        var (somme, n) = (Float(0), Float(0))
        for e in -rayon...rayon {
          let (x, y) = (i + e * dx, j + e * dy)
          guard x >= 0, y >= 0, x < L, y < H else { continue }
          somme += avant[y * L + x] * poids[e + rayon]
          n += poids[e + rayon]
        }
        q[j * L + i] = somme / n
      } }
    }
    regarder(&a, o, vers: vers, confiance: doute, toute: q.map { 1 / $0 + bruit(0.004) })
  }
  return (a, a.bave)
}

/// Une case du devant d'un mur, dépliée : le long, la profondeur, où elle regarde, un seul endroit.
private func deplier(_ r: [String: Any]?) -> [(u: Float, w: Float, quoi: Int, seul: Bool)] {
  guard let t = r?["cases"] as? String, let d = Data(base64Encoded: t) else { return [] }
  let o = [UInt8](d)
  return stride(from: 0, to: o.count, by: 4).map { i -> (u: Float, w: Float, quoi: Int, seul: Bool) in
    let k: Int = Int(o[i]) + Int(o[i + 1]) * 256 + Int(o[i + 2]) * 65_536 + Int(o[i + 3]) * 16_777_216
    let u: Float = (Float(k & 0x3FF) + 0.5) * 0.02
    let w: Float = (Float((k >> 15) & 0x7F) + 0.5) * 0.01 - 0.4
    return (u: u, w: w, quoi: (k >> 22) & 3, seul: k & (1 << 27) != 0)
  }
}

/// Une gaine de 30 cm, de `de` à `de` + 0,30 le long du mur : ce qu'on en a.
private struct Gaine {
  var face = 0, joues = [0, 0], nu = 0, derriere = 0, deux = 0, total = 0
  init(_ r: [String: Any]?, de: Float) {
    for c in deplier(r) {
      total += 1
      if !c.seul { deux += 1 }
      let u: Float = c.u - de
      let dedans = u > 0.05 && u < 0.25
      if dedans, c.w < 0.1 { derriere += 1 }
      if c.quoi == 0, dedans, abs(c.w - 0.2) < 0.03 { face += 1 }
      if c.quoi == 0, abs(c.w) < 0.03 { nu += 1 }
      guard c.w > 0.04, c.w < 0.16 else { continue }
      if abs(u) < 0.04, c.quoi == 3 { joues[0] += 1 }
      if abs(u - 0.3) < 0.04, c.quoi == 2 { joues[1] += 1 }
    }
  }
}

func lesAbords() {
  let debout: [Float] = (0..<8).flatMap { (k: Int) -> [Float] in [Float(k) * 0.1 - 0.4, 2.0] }
  func rendu(_ a: MemoireDeProfondeur, _ b: LectureDuRelief.Boite? = nil, _ trajet: [Float]? = nil) -> [String: Any]? {
    a.auHaut(b ?? fenetre(), sommets: [], trajet: trajet ?? debout)
  }
  func regard(_ r: [String: Any]?) -> [String: Int] { r?["regard"] as? [String: Int] ?? [:] }
  func nombre(_ r: [String: Any]?, _ quoi: String) -> Int { (r?[quoi] as? [Int])?.count ?? 0 }

  // Deux secondes devant le mur, SANS QU'AUCUNE FENÊTRE NE SOIT ANNONCÉE : dix images.
  var court = MemoireDeProfondeur()
  for k in 0..<10 { regarder(&court, SIMD3(Float(k) * 0.05 - 0.25, 1.45, 2.0), vers: SIMD3(0, 1.8, 0)) }
  let r = rendu(court)
  let c = Compte(r)
  verifier("la fenêtre annoncée à la fin : la face, le mur et le DESSOUS du coffre y sont",
           c.face > 200 && c.dessous > 25 && c.mur > 100, "\(c)")
  verifier("et l'on sait qu'on l'a regardée", regard(r)["lent"] == 10, "\(regard(r))")

  // Au bord des choses, l'iPhone bave : de combien se mesure, sur les arêtes dont il est sûr.
  let baves = [Float(0.7), 1, 1.5, 2].map { baveMesuree($0).1 ?? -1 }
  verifier("la bave d'une arête se retrouve, au cinquième de pixel près", zip(baves, [Float(0.7), 1, 1.5, 2]).allSatisfy { abs($0 - $1) < 0.25 }, "\(baves)")
  let (douteux, rien) = baveMesuree(1, doute: 0)
  verifier("là où il doute, rien ne se mesure", rien == nil && (douteux.bilan()["aretes"] as? [Int])?.prefix(2) == [0, 0], "\(douteux.bilan()["aretes"] ?? "")")
  verifier("une pièce vide n'a que ses coins : la bave ne se dit pas", baveMesuree(1, vide: true).1 == nil)
  // Vu de loin, un point le dit ; vu de près, il chasse ceux de loin, et eux ne le chassent pas.
  var deuxDistances = MemoireDeProfondeur()
  func parDistance(_ m: MemoireDeProfondeur) -> (loin: Int, pres: Int) {
    var n = (loin: 0, pres: 0)
    m.parcourir({ abs($0.x) < 0.3 && $0.y > 1.9 && $0.y < 2.4 }) { if $0.loin { n.loin += 1 } else { n.pres += 1 } }
    return n
  }
  for k in 0..<5 { regarder(&deuxDistances, SIMD3(Float(k) * 0.05, 1.45, 3.1), vers: SIMD3(0, 1.9, 0)) }
  let deLoin = parDistance(deuxDistances)
  for k in 0..<5 { regarder(&deuxDistances, SIMD3(Float(k) * 0.05, 1.45, 1.8), vers: SIMD3(0, 1.9, 0)) }
  let dePres = parDistance(deuxDistances)
  for k in 0..<5 { regarder(&deuxDistances, SIMD3(Float(k) * 0.05, 1.45, 3.1), vers: SIMD3(0, 1.9, 0)) }
  let encore = parDistance(deuxDistances)
  verifier("un point vu de près chasse ceux qu'on a vus de loin, jamais l'inverse",
    deLoin.pres == 0 && deLoin.loin > 100 && dePres.pres > 100 && dePres.loin < dePres.pres / 10 && encore.pres >= dePres.pres, "\(deLoin) puis \(dePres) puis \(encore)")
  // Où regarde chaque point, pour rejouer un relevé : un octet chacun, la face vers la pièce, le dessous couché.
  let sens = [UInt8](Data(base64Encoded: r?["sens"] as? String ?? "") ?? Data())
  let lesPoints = r?["profondeur"] as? [Int] ?? []
  let bienTournes = sens.count * 3 == lesPoints.count && sens.indices.allSatisfy { k in
    let (u, h, w) = (lesPoints[k * 3], lesPoints[k * 3 + 1], lesPoints[k * 3 + 2])
    return !(abs(u) < 500 && h > 60 && h < 180 && abs(w - 140) < 15) || sens[k] < 25 || (sens[k] > 225 && sens[k] < 250)
  }
  verifier("chaque point rendu dit où il regarde", bienTournes && sens.contains(255), "\(sens.count) octets")

  // Jamais levé les yeux : la baie est au bord haut de l'image, son dessus dehors.
  var bas = MemoireDeProfondeur()
  for _ in 0..<10 { regarder(&bas, SIMD3(0, 1.45, 1.2), vers: SIMD3(0, 0.9, 0)) }
  verifier("le haut jamais dans le champ : « hors champ »", regard(rendu(bas))["champ"] == 0, "\(regard(rendu(bas)))")
  var loin = MemoireDeProfondeur()
  for _ in 0..<10 { regarder(&loin, SIMD3(0, 1.45, 4.5), vers: SIMD3(0, 1.8, 0)) }
  let l = regard(rendu(loin))
  verifier("de trop loin : vu, jamais de près, aucun point", l["champ"] == 10 && l["pres"] == 0 && l["lus"] == 0, "\(l)")
  var vite = MemoireDeProfondeur()
  for _ in 0..<10 { regarder(&vite, SIMD3(0, 1.45, 2), vers: SIMD3(0, 1.8, 0), vitesse: 3) }
  let v = regard(rendu(vite))
  verifier("trop vite : de près, jamais posé, aucun point", v["pres"] == 10 && v["lent"] == 0 && v["lus"] == 0, "\(v)")

  // La confiance : basse, rien ; moyenne, à part ; et un point sûr chasse les moyens.
  var basse = MemoireDeProfondeur()
  for _ in 0..<5 { regarder(&basse, SIMD3(0, 1.45, 2), vers: SIMD3(0, 1.8, 0), confiance: 0) }
  let part = (basse.bilan()["confiance"] as? [Int]) ?? []
  verifier("confiance basse : comptée, jamais gardée", basse.compte == 0 && part == [0, 0, 100], "\(part)")
  var moyen = MemoireDeProfondeur()
  for _ in 0..<5 { regarder(&moyen, SIMD3(0, 1.45, 2), vers: SIMD3(0, 1.8, 0), confiance: 1) }
  let rm = rendu(moyen)
  verifier("confiance moyenne : rendue à part", nombre(rm, "profondeur") == 0 && nombre(rm, "moyens") > 1500 && moyen.points().isEmpty)
  for _ in 0..<5 { regarder(&moyen, SIMD3(0, 1.45, 2), vers: SIMD3(0, 1.8, 0)) }
  let rs = rendu(moyen)
  verifier("un point sûr chasse les moyens", nombre(rs, "profondeur") > 10 * nombre(rs, "moyens"), "\(nombre(rs, "profondeur") / 3) sûrs, \(nombre(rs, "moyens") / 3) moyens")

  // RoomPlan renomme, retourne, pose après coup : la mémoire n'en sait rien, et n'a pas à le savoir.
  verifier("la fenêtre voisine n'hérite pas du regard", regard(rendu(court, fenetre(3.4)))["champ"] == 0)
  let surPlace = rendu(court, nil, [])
  verifier("un scan fait sur place sait de quel côté est la pièce", Compte(surPlace).face == c.face)
  let tournee = B(transform: repere(.pi, SIMD3(0, 1.5, 0)), dimensions: SIMD3(1.2, 1.0, 0))
  verifier("et RoomPlan peut retourner la fenêtre", abs(Compte(rendu(court, tournee, [])).face - c.face) < 5)
  verifier("jamais regardée, pas de chemin : on ne devine pas le côté", rendu(MemoireDeProfondeur(), nil, []) == nil)

  // LE DEVANT DU MUR : la gaine, ses deux joues, le nu à côté ; et le mur peut être retourné.
  var large = MemoireDeProfondeur()
  for k in 0..<30 {
    let x = Float(k) * 0.1 - 0.5
    let hauteurs: [Float] = [0.5, 1.3, 2.1]
    regarder(&large, SIMD3<Float>(x, 1.45, 1.9), vers: SIMD3<Float>(1.0 + x * 0.4, hauteurs[k % 3], 0))
  }
  let chemin: [Float] = (0..<30).flatMap { (k: Int) -> [Float] in [Float(k) * 0.1 - 0.5, 1.9] }
  // Le mur commence à −2 m : la gaine est à 3,80 m de son bout.
  let g = Gaine(large.devant(mur(), baies: [fenetre()], meubles: [], trajet: chemin), de: 3.8)
  verifier("la gaine : sa face, ses deux joues, le mur nu, rien derrière",
           g.face > 150 && g.joues[0] > 10 && g.joues[1] > 10 && g.nu > 300 && g.derriere < g.face / 20, "\(g)")
  verifier("vue de deux endroits, et on le sait", g.deux > g.total / 3)
  let d = large.devant(mur(), baies: [fenetre(), fenetre(9)], meubles: [], trajet: chemin)
  verifier("les baies du mur, à leur place", d?["baies"] as? [[Int]] == [[1400, 2600]], "\(String(describing: d?["baies"]))")
  let inverse = Gaine(large.devant(mur(.pi), baies: [], meubles: [], trajet: chemin), de: 0.9)
  verifier("le mur retourné : la même gaine, à l'autre bout, ses joues du bon côté",
           abs(inverse.face - g.face) < g.face / 4 && inverse.joues[0] > 10 && inverse.joues[1] > 10, "\(inverse)")

  // LE TEMPS ET LA MÉMOIRE. Une minute sur place, puis un logement sans fin : la même image, posée ailleurs.
  var temps: [Double] = []
  let o = SIMD3<Float>(0, 1.45, 2.0)
  let vers = SIMD3<Float>(0, 1.5, 0)
  let une = image(o, oeil(o, vers: vers).1)
  for k in 0..<300 { temps.append(regarder(&court, o, vers: vers, toute: une, decale: SIMD3(Float(k % 20) * 0.02, 0, 0))) }
  func ms(_ x: Double) -> String { String(format: "%.2f", x) }
  let tries = temps.sorted()
  let apres = Compte(rendu(court))
  verifier("une minute devant : borné, et le dessous y est encore",
           apres.total <= MemoireDeProfondeur.POINTS_RENDUS && apres.dessous > 20, "\(apres), \(ms(tries[150])) ms par image, pire \(ms(tries[299])) (Linux)")
  var logement = MemoireDeProfondeur()
  temps = []
  var points: [(Int, Int)] = []
  for k in 0..<3000 {
    temps.append(regarder(&logement, o, vers: vers, toute: une, decale: SIMD3(Float(k % 60) * 0.5, 0, Float(k / 60) * 0.7)))
    if k % 500 == 499 { points.append((logement.compte, logement.octetsPris)) }
  }
  let long = temps.sorted()
  let mo = points.map { "\($0.0) cases \(String(format: "%.1f", Double($0.1) / 1e6)) Mo" }.joined(separator: ", ")
  verifier("un logement sans fin : la mémoire s'arrête à son plafond, et le dit",
           logement.octetsPris < 19_000_000 && logement.places == MemoireDeProfondeur.PLACES_MAX && logement.refus > 0, mo)
  verifier("et une image ne coûte pas plus cher à la fin", long[1500] < 25,
           "médiane \(ms(long[1500])) ms, 99 sur 100 sous \(ms(long[2970])), pire \(ms(long[2999])) (Linux)")
  verifier("ce qui était déjà vu reste lisible", logement.points().count > 100_000)
  let t = Date()
  _ = logement.auHaut(fenetre(), sommets: [], trajet: debout)
  let tb = Date().timeIntervalSince(t) * 1000
  let t2 = Date()
  _ = logement.devant(mur(), baies: [], meubles: [], trajet: chemin)
  print("     relire, mémoire pleine : une baie \(ms(tb)) ms, un mur \(ms(Date().timeIntervalSince(t2) * 1000)) ms (Linux)")
}

/// On se tourne d'un coup vers un mur, on s'arrête dessus, on repart : chaque arrêt doit laisser une image.
func laPoseLue() {
  var (arrets, muets, gardees, immobiles) = (0, 0, 0, 0)
  var pose = PoseLue()
  var avant: Float?
  let o = SIMD3<Float>(0, 1.45, 0)
  for tour in 0..<60 {
    let vers = Float(tour) * 0.9
    var ici = 0
    for lecture in 0..<6 {
      // Cinq lectures par seconde ; la main arrêtée tremble d'un cinquième de degré.
      let a = vers + Float.random(in: -0.0035...0.0035, using: &h)
      let vitesse = avant.map { abs(a - $0) * 5 } ?? 0
      avant = a
      let visee = SIMD3<Float>(sin(a), 0, cos(a))
      guard pose.neuve(o, visee) else { immobiles += 1; continue }
      pose.lue(o, visee, vitesse: vitesse)
      if vitesse <= MemoireDeProfondeur.TROP_VITE { ici += 1 } else if lecture > 0 { muets += 1 }
    }
    arrets += ici > 0 ? 1 : 0
    gardees += ici
  }
  verifier("un arrêt après un virage trop rapide laisse son image", arrets == 60 && muets == 0, "\(arrets) sur 60")
  verifier("et la main arrêtée ne relit pas la même", gardees == 60 && immobiles == 241, "\(gardees) gardées, \(immobiles) sautées")
}

/**
 Virages vifs entre deux arrêts, cinq lectures par seconde. Une image prise à
 plus d'un quart de tour par seconde ne se garde pas ; et chaque arrêt laisse la sienne.
 */
func lAllure() {
  var (gardees, floues, arrets, vus) = (0, 0, 0, 0)
  var (gardeesAvant, flouesAvant) = (0, 0)
  for _ in 0..<40 {
    var gestes: [(t0: Double, t1: Double, a0: Double, a1: Double)] = []
    var (t, a) = (0.0, 0.0)
    while t < 60 {
      let d = Double.random(in: 0.3...1.2, using: &h)
      gestes.append((t, t + d, a, a)); t += d
      let k = Double.random(in: 0.25...0.7, using: &h)
      let b = a + (Bool.random(using: &h) ? 1 : -1) * Double.random(in: 0.5...2.1, using: &h)
      gestes.append((t, t + k, a, b)); (t, a) = (t + k, b)
    }
    func ou(_ t: Double) -> (angle: Double, geste: Int) {
      let i = gestes.firstIndex { t < $0.t1 } ?? gestes.count - 1
      let g = gestes[i], s = min(1, max(0, (t - g.t0) / (g.t1 - g.t0)))
      return (g.a0 + (g.a1 - g.a0) * s * s * (3 - 2 * s) + 0.0035 * sin(23 * t), i)
    }
    func viser(_ t: Double) -> SIMD3<Float> { let x = ou(t).angle; return SIMD3<Float>(Float(sin(x)), 0, Float(cos(x))) }
    /// L'image la plus récente à cet instant : ARKit en livre une tous les soixantièmes.
    func image(_ t: Double) -> Double { (t * 60).rounded(.down) / 60 }
    let o = SIMD3<Float>(0, 1.45, 0)
    var (pose, poseAvant) = (PoseLue(), PoseLue())
    var lectureAvant: Allure?
    var ici = Set<Int>()
    var k = 1.0
    while k * 0.2 < t - 0.3 {
      let un = image(k * 0.2 + Double.random(in: 0...0.024, using: &h))
      let deux = image(un + Allure.ECART + Double.random(in: 0.001...0.018, using: &h))
      k += 1
      let vraie = { (t: Double) in abs(ou(t + 0.004).angle - ou(t - 0.004).angle) / 0.008 }
      // Avant : la moyenne depuis la lecture d'avant.
      let l = Allure(quand: un, visee: viser(un))
      let v = lectureAvant?.vitesse(l) ?? 0
      lectureAvant = l
      if poseAvant.neuve(o, l.visee) {
        poseAvant.lue(o, l.visee, vitesse: v)
        if v <= MemoireDeProfondeur.TROP_VITE { gardeesAvant += 1; flouesAvant += vraie(un) > 1.57 ? 1 : 0 }
      }
      // Maintenant, dans l'ordre de `RoomColorSampler`.
      guard pose.neuve(o, l.visee) else { ici.insert(ou(un).geste); continue }
      let m = Allure(quand: deux, visee: viser(deux))
      guard let w = l.vitesse(m), pose.neuve(o, m.visee) else { continue }
      pose.lue(o, m.visee, vitesse: w)
      guard w <= MemoireDeProfondeur.TROP_VITE else { continue }
      gardees += 1
      floues += vraie(deux) > 1.57 ? 1 : 0
      ici.insert(ou(deux).geste)
    }
    for (i, g) in gestes.enumerated() where i % 2 == 0 && i > 0 && g.t1 < t - 0.5 && g.t1 - g.t0 > 0.45 {
      arrets += 1
      vus += ici.contains(i) ? 1 : 0
    }
  }
  let part = { (n: Int, sur: Int) in "\(n) sur \(sur)" }
  verifier("une image prise en plein virage ne se garde plus", Double(floues) < 0.05 * Double(gardees) && flouesAvant > 3 * floues,
    "\(part(floues, gardees)), \(part(flouesAvant, gardeesAvant)) d'une lecture à l'autre")
  verifier("et chaque arrêt d'une demi-seconde laisse la sienne", vus == arrets, part(vus, arrets))
}

/// La hauteur que la carte donne à un endroit (cm) ; 0 : rien.
private func hauteurLue(_ carte: [String: Any]?, _ q: SIMD3<Float>) -> Int { plafond(carte, q) }

/**
 LE COFFRE D'UN ANGLE À L'AUTRE — un plafond à 2,60 m, un coffre de 30 cm sur 35
 sur tout le mur, et RoomPlan qui arrête ce mur dessous, à 2,25. Ce qui repart
 vers le JavaScript doit porter la face, le dessous ET le plafond, à leur place.
 */
func leDessusDUnMur() {
  let (haut, bas, avance) = (Float(2.6), Float(2.25), Float(0.30))
  func rayon(_ o: SIMD3<Float>, _ d: SIMD3<Float>) -> Float? {
    var t = Float.infinity
    if d.y > 0 { t = min(t, (haut - o.y) / d.y) }
    if d.y < 0 { t = min(t, -o.y / d.y) }
    if d.z < 0 {
      let face = (avance - o.z) / d.z
      if o.y + d.y * face > bas { t = min(t, face) } else if d.y > 0 {
        let dessous = (bas - o.y) / d.y
        if o.z + d.z * dessous > 0 { t = min(t, dessous) }
      }
      t = min(t, -o.z / d.z)
    }
    return t.isFinite ? t : nil
  }
  var a = MemoireDeProfondeur()
  for k in 0..<14 {
    let x = -1.6 + 3.2 * Float(k) / 13
    let (o, vers) = (SIMD3<Float>(x, 1.45, 2.0), SIMD3<Float>(x * 0.8, 1.9 + 0.3 * Float(k % 3), 0))
    let (_, m) = oeil(o, vers: vers)
    var z = [Float32](repeating: 0, count: L * H)
    for j in 0..<H { for i in 0..<L {
      let d = m * SIMD4<Float>((Float(i) + 0.5 - 128) / 210, -(Float(j) + 0.5 - 96) / 210, -1, 0)
      if let t = rayon(o, SIMD3(d.x, d.y, d.z)) { z[j * L + i] = t + bruit(0.004) }
    } }
    regarder(&a, o, vers: vers, toute: z)
  }
  func pan(_ x: Float, _ haut: Float) -> B { B(transform: repere(0, SIMD3(x, haut / 2, 0)), dimensions: SIMD3(4, haut, 0)) }
  let debut = Date()
  let rendu = a.auDessus(pan(0, bas), tropBas: true, trajet: [0, 2, 0.5, 2])
  let ms = Date().timeIntervalSince(debut) * 1000
  let octets = [UInt8](Data(base64Encoded: rendu?["points"] as? String ?? "") ?? Data())
  var (face, dessous, plafond, ailleurs, total) = (0, 0, 0, 0, 0)
  for k in stride(from: 0, to: octets.count - 5, by: 6) {
    func lire(_ i: Int) -> Int { Int(octets[k + i]) | Int(octets[k + i + 1]) << 8 }
    let (v, w, quoi) = (Float(lire(2)) / 1000 - 1, Float(lire(4) & 4095) / 1000 - 0.5, (lire(4) >> 12) & 3)
    total += 1
    if v > 0.05, v < 0.3 {
      if quoi == 0, abs(w - avance) < 0.03 { face += 1 } else { ailleurs += 1 }
    } else if quoi == 3, abs(v) < 0.03, w < avance + 0.02 { dessous += 1 } else if quoi == 3, abs(v - 0.35) < 0.03, w > avance - 0.02 { plafond += 1 }
  }
  verifier("au-dessus d'un mur arrêté sous son coffre : la face, le dessous, le plafond",
    face > 150 && dessous > 60 && plafond > 300 && ailleurs < face / 10 && rendu?["cote"] as? Int == 1,
    "\(face), \(dessous) et \(plafond) points sur \(total), \(ailleurs) ailleurs, \((ms * 10).rounded() / 10) ms")
  // RoomPlan a pu monter ce mur jusqu'au plafond : le coffre qui en descend le fait rendre quand même. Un mur nu, non.
  let plein = a.auDessus(pan(0, haut), tropBas: false, trajet: [0, 2, 0.5, 2])
  let nu = a.auDessus(B(transform: repere(0, SIMD3(0, 1.3, -1)), dimensions: SIMD3(4, haut, 0)), tropBas: false, trajet: [0, 2, 0.5, 2])
  verifier("un mur monté au plafond se rend si quelque chose y pend, sinon non", plein != nil && nu == nil)
  func s(_ id: String, _ haut: Float) -> Reperes.Surface { Reperes.Surface(id: id, boite: pan(0, haut)) }
  let relus = MemoireDeProfondeur.arretesTropBas([s("coffre", 2.25), s("voisin", 2.6), s("gardeCorps", 1), s("double", 5)]).map { $0.id }
  verifier("seul le mur arrêté trop bas se relit", relus == ["coffre"], relus.joined(separator: ", "))
  let t0 = Date()
  let direct = a.hautsEnDirect([s("coffre", bas), s("gardeCorps", 1), Reperes.Surface(id: "voisin", boite: B(transform: repere(0, SIMD3(0, 1.3, -1)), dimensions: SIMD3(4, haut, 0)))], trajet: [0, 2, 0.5, 2])
  let direct1 = Date().timeIntervalSince(t0) * 1000
  let nets = direct.first?["regards"] as? [Int] ?? []
  let place = direct.first?["place"] as? [Double] ?? []
  verifier("pendant le scan : le même mur, les mêmes points, où il est, et combien on l'a regardé",
    direct.count == 1 && direct[0]["id"] as? String == "coffre" && direct[0]["points"] as? String == rendu?["points"] as? String
      && abs((direct[0]["sommet"] as? Double ?? 0) - Double(bas)) < 0.001 && place.count == 4 && nets.count == 5 && nets[2] > 0 && nets.allSatisfy { $0 <= 14 },
    "\(nets) regards, \((direct1 * 10).rounded() / 10) ms")

  /*
    LA CARTE DU PLAFOND, SANS MAILLAGE : le plafond au milieu, le dessous du coffre
    contre le mur, et rien sous un meuble déclaré à cet endroit.
  */
  func mur(_ id: String, _ z: Float) -> Reperes.Surface {
    Reperes.Surface(id: id, boite: B(transform: repere(0, SIMD3(0, haut / 2, z)), dimensions: SIMD3(4, haut, 0)))
  }
  let deux = [mur("fond", 0), mur("face", 2.6)]
  let t1 = Date()
  let carte = a.carteDuPlafond(murs: deux, meubles: [])
  let msCarte = Date().timeIntervalSince(t1) * 1000
  let armoire = B(transform: repere(0, SIMD3(0, 1.2, 0.2)), dimensions: SIMD3(4, 2.4, 0.5))
  let sansArmoire = a.carteDuPlafond(murs: deux, meubles: [armoire])
  let (milieu, contre, dessous2) = (hauteurLue(carte, SIMD3(0.1, 0, 1.1)), hauteurLue(carte, SIMD3(0.1, 0, 0.1)), hauteurLue(sansArmoire, SIMD3(0.1, 0, 0.1)))
  let bord = Int((bas * 100 + (haut - bas) * 100 * max(0, 1 - avance / 0.25)).rounded())
  verifier("la carte du plafond se fait avec la profondeur", pres(milieu, Int((haut * 100).rounded())) && pres(contre, bord, 6),
    "\(milieu) cm au milieu, \(contre) contre le mur (attendu \(bord)), \((msCarte * 10).rounded() / 10) ms")
  verifier("ce qui est sous un meuble déclaré n'est pas un plafond", dessous2 == 0 || dessous2 > 250, "\(dessous2) cm")
  verifier("sans mur, sans mémoire : aucune carte", a.carteDuPlafond(murs: [], meubles: []) == nil && MemoireDeProfondeur().carteDuPlafond(murs: deux, meubles: []) == nil)
}
