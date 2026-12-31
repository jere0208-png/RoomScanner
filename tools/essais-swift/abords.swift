/*
  LE HAUT D'UNE BAIE, REGARDÉ OU NON — géométrie inventée : une fenêtre de
  1,20 m, un coffre de 14 cm sur 24 au-dessus, une caméra de 256 par 192 points
  de profondeur. Ce qu'on vérifie : un scan court laisse assez de points, le
  DESSOUS du coffre en fait partie, et ne pas avoir regardé se dit.
*/
import Foundation
import simd

private typealias B = LectureDuRelief.Boite

private func fenetre(_ dx: Float = 0, _ dy: Float = 0) -> B {
  B(transform: repere(0, SIMD3(dx, 1.5 + dy, 0)), dimensions: SIMD3(1.2, 1.0, 0))
}

/// La caméra en `o`, tournée vers `vers`, la tête droite.
private func oeil(_ o: SIMD3<Float>, vers: SIMD3<Float>, vitesse: Float = 0.3) -> (AbordsDesBaies.Oeil, simd_float4x4) {
  let z = simd_normalize(o - vers)
  let x = simd_normalize(SIMD3<Float>(z.z, 0, -z.x))
  let y = SIMD3<Float>(z.y * x.z - z.z * x.y, z.z * x.x - z.x * x.z, z.x * x.y - z.y * x.x)
  let m = simd_float4x4(columns: (SIMD4(x.x, x.y, x.z, 0), SIMD4(y.x, y.y, y.z, 0), SIMD4(z.x, z.y, z.z, 0), SIMD4(o.x, o.y, o.z, 1)))
  return (AbordsDesBaies.Oeil(position: o, inverse: m.inverse, fx: 210, fy: 210, cx: 128, cy: 96,
                              largeur: 256, hauteur: 192, vitesse: vitesse), m)
}

/// Le mur (z = 0), le coffre devant lui, le vide de la vitre : la distance le long de l'axe, ou rien.
private func profondeur(_ o: SIMD3<Float>, _ d: SIMD3<Float>) -> Float? {
  var t = Float.infinity
  // Le coffre : u ± 0,65, de 2,00 à 2,24 m, 14 cm.
  var (de, a) = (Float(0), Float.infinity)
  for (min0, max0, k) in [(Float(-0.65), Float(0.65), 0), (2.0, 2.24, 1), (0, 0.14, 2)] {
    let (p, q) = ((min0 - o[k]) / d[k], (max0 - o[k]) / d[k])
    de = max(de, min(p, q))
    a = min(a, max(p, q))
  }
  if de <= a, de > 0 { t = de }
  let mur = -o.z / d.z
  let p = o + d * mur
  let vitre = abs(p.x) < 0.6 && p.y > 1.0 && p.y < 2.0
  if mur > 0, mur < t, !vitre { t = mur }
  return t.isFinite ? t : nil
}

/// Une image : ce que `FrameImage.verser` fait, sans ARKit.
private func regarder(_ a: inout AbordsDesBaies, _ o: SIMD3<Float>, vers: SIMD3<Float>, vitesse: Float = 0.3, sure: Bool = true) {
  let (vue, m) = oeil(o, vers: vers, vitesse: vitesse)
  for b in 0..<a.compte {
    guard let c = a.cadrer(b, vue) else { continue }
    for j in stride(from: max(3, Int(c.y0 * 192)), to: min(189, Int(c.y1 * 192)), by: 2) {
      for i in stride(from: max(3, Int(c.x0 * 256)), to: min(253, Int(c.x1 * 256)), by: 2) {
        let d = m * SIMD4<Float>((Float(i) + 0.5 - 128) / 210, -(Float(j) + 0.5 - 96) / 210, -1, 0)
        let dir = SIMD3<Float>(d.x, d.y, d.z)
        guard let z = profondeur(o, dir), z > 0.3, z < AbordsDesBaies.PORTEE else { continue }
        let p = o + dir * z + SIMD3(bruit(0.005), bruit(0.005), bruit(0.005))
        if sure { a.ajouter(p, a: b) } else { a.douter(p, a: b) }
      }
    }
  }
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

func lesAbords() {
  let debout: [Float] = (0..<8).flatMap { [Float($0) * 0.1 - 0.4, 2.0] }
  func neuf() -> AbordsDesBaies {
    var a = AbordsDesBaies()
    a.suivre([(id: "f", boite: fenetre())])
    return a
  }
  func rendu(_ a: AbordsDesBaies, _ id: String = "f", _ b: LectureDuRelief.Boite? = nil) -> [String: Any]? {
    a.rendre(b ?? fenetre(), id: id, nuage: [], sommets: [], trajet: debout)
  }
  func regard(_ r: [String: Any]?) -> [String: Int] { r?["regard"] as? [String: Int] ?? [:] }

  // Deux secondes devant la fenêtre : dix images.
  var court = neuf()
  for k in 0..<10 { regarder(&court, SIMD3(Float(k) * 0.05 - 0.25, 1.45, 2.0), vers: SIMD3(0, 1.8, 0)) }
  let r = rendu(court)
  let c = Compte(r)
  verifier("deux secondes devant une fenêtre : la face, le mur et le DESSOUS du coffre y sont",
           c.face > 300 && c.dessous > 40 && c.mur > 150, "\(c)")
  verifier("et l'on sait qu'on l'a regardée", regard(r)["lent"] == 10, "\(regard(r))")

  // Le nuage général, sur les mêmes images : ce qu'on avait avant.
  var ancien = NuageDeProfondeur()
  for k in 0..<5 {
    let o = SIMD3<Float>(Float(k) * 0.1 - 0.25, 1.45, 2.0)
    let (_, m) = oeil(o, vers: SIMD3(0, 1.8, 0))
    for j in stride(from: 3, to: 189, by: 6) { for i in stride(from: 3, to: 253, by: 6) {
      let d = m * SIMD4<Float>((Float(i) + 0.5 - 128) / 210, -(Float(j) + 0.5 - 96) / 210, -1, 0)
      let dir = SIMD3<Float>(d.x, d.y, d.z)
      if let z = profondeur(o, dir) { ancien.ajouter(o + dir * z + SIMD3(bruit(0.005), bruit(0.005), bruit(0.005))) }
    } }
  }
  let avant = ancien.points().filter { abs($0.x) < 0.6 && $0.y > 2.02 && $0.y < 2.22 && abs($0.z - 0.14) < 0.02 }.count
  verifier("l'ancien nuage n'en avait presque rien : c'était le défaut", avant * 5 < c.face, "face : \(avant) avant, \(c.face) maintenant")

  // Jamais levé les yeux : la baie est au bord haut de l'image, son dessus dehors.
  var bas = neuf()
  for _ in 0..<10 { regarder(&bas, SIMD3(0, 1.45, 1.2), vers: SIMD3(0, 0.9, 0)) }
  verifier("le haut jamais dans le champ : « hors champ »", regard(rendu(bas))["champ"] == 0, "\(regard(rendu(bas)))")
  var loin = neuf()
  for _ in 0..<10 { regarder(&loin, SIMD3(0, 1.45, 4.5), vers: SIMD3(0, 1.8, 0)) }
  let l = regard(rendu(loin))
  verifier("de trop loin : vu, jamais de près, aucun point", l["champ"] == 10 && l["pres"] == 0 && l["lus"] == 0, "\(l)")
  var vite = neuf()
  for _ in 0..<10 { regarder(&vite, SIMD3(0, 1.45, 2), vers: SIMD3(0, 1.8, 0), vitesse: 3) }
  let v = regard(rendu(vite))
  verifier("trop vite : de près, jamais posé, aucun point", v["pres"] == 10 && v["lent"] == 0 && v["lus"] == 0, "\(v)")
  var flou = neuf()
  for _ in 0..<10 { regarder(&flou, SIMD3(0, 1.45, 2), vers: SIMD3(0, 1.8, 0), sure: false) }
  let f = regard(rendu(flou))
  verifier("l'iPhone n'était pas sûr : compté, jamais gardé", f["lus"] == 0 && (f["faibles"] ?? 0) > 100, "\(f)")

  // RoomPlan déplace sa fenêtre de vingt centimètres, puis lui change de nom.
  court.suivre([(id: "f", boite: fenetre(0.2))])
  court.suivre([(id: "f", boite: fenetre())])
  let bouge = Compte(rendu(court))
  verifier("la fenêtre bouge et revient : les points restent", bouge.face > c.face / 2 && bouge.dessous > c.dessous / 3, "\(bouge)")
  verifier("elle change de nom : ses points la suivent", Compte(rendu(court, "g")).face == bouge.face)
  verifier("et ce qu'on a regardé aussi", regard(rendu(court, "g"))["lent"] == 10)
  // La voisine, à deux mètres : rien à elle.
  let voisine = rendu(court, "v", fenetre(2.6))
  verifier("la fenêtre voisine n'hérite pas du regard", regard(voisine)["champ"] == 0)

  // Le côté de la pièce : d'où on l'a regardée, même sans avoir marché.
  let surPlace = court.rendre(fenetre(), id: "f", nuage: [], sommets: [], trajet: [])
  verifier("un scan fait sur place sait de quel côté est la pièce", Compte(surPlace).face == bouge.face)
  let tournee = B(transform: repere(.pi, SIMD3(0, 1.5, 0)), dimensions: SIMD3(1.2, 1.0, 0))
  verifier("et RoomPlan peut retourner la fenêtre", Compte(court.rendre(tournee, id: "f", nuage: [], sommets: [], trajet: [])).face == bouge.face)
  // Jamais annoncée pendant le scan : le nuage général et le chemin en tiennent lieu.
  let tard = AbordsDesBaies()
  let grains = ancien.points()
  let dici = Compte(tard.rendre(fenetre(), id: "f", nuage: grains, sommets: [], trajet: debout))
  let dela = Compte(tard.rendre(fenetre(), id: "f", nuage: grains, sommets: [], trajet: (0..<8).flatMap { [Float($0) * 0.1, -2.0] }))
  verifier("annoncée après coup : ce que le nuage en a ; vue de l'autre pièce, rien n'avance", dici.face > 0 && dela.face == 0, "\(dici.face), \(dela.face)")
  verifier("ni regard ni chemin : on ne devine pas le côté", tard.rendre(fenetre(), id: "f", nuage: grains, sommets: [], trajet: []) == nil)

  // Trente-trois baies : la dernière n'est pas suivie, et on le dit.
  var plein = AbordsDesBaies()
  plein.suivre((0..<33).map { (id: "b\($0)", boite: fenetre(Float($0) * 3)) })
  verifier("la trente-troisième baie : « trop de baies », pas « jamais dans l'image »",
           regard(plein.rendre(fenetre(96), id: "b32", nuage: [], sommets: [], trajet: (0..<8).flatMap { [96 + Float($0) * 0.1, 2.0] }))["trop"] == 1
             && regard(plein.rendre(fenetre(93), id: "b31", nuage: [], sommets: [], trajet: (0..<8).flatMap { [93 + Float($0) * 0.1, 2.0] }))["trop"] == 0)

  // On longe la fenêtre d'en face, elle passe derrière l'épaule : on ne relit pas l'image entière.
  var longe = neuf()
  let (contre, _) = oeil(SIMD3(0.9, 1.45, 0.5), vers: SIMD3(2.5, 1.6, 0.6))
  let part = longe.cadrer(0, contre).map { ($0.x1 - $0.x0) * ($0.y1 - $0.y0) } ?? 0
  verifier("un coin derrière l'objectif : la zone seule est relue", part < 0.75, "\(Int(part * 100)) % de l'image")
  let (presque, _) = oeil(SIMD3(0.2, 1.45, 0.4), vers: SIMD3(0.2, 1.9, 0))
  let toute = longe.cadrer(0, presque).map { ($0.x1 - $0.x0) * ($0.y1 - $0.y0) } ?? 0
  verifier("tout contre et de face : rien n'est coupé", toute > 0.95, "\(Int(toute * 100)) %")

  // Une minute sur place : la mémoire et ce qu'on envoie restent bornés, les proportions aussi.
  let t = Date()
  for k in 0..<300 { regarder(&court, SIMD3(Float(k % 20) * 0.05 - 0.5, 1.45, 2.0), vers: SIMD3(0, 1.8, 0)) }
  let ms = Date().timeIntervalSince(t) * 1000 / 300
  let long = Compte(rendu(court))
  verifier("une minute devant : borné, et le dessous y est encore",
           long.total <= AbordsDesBaies.POINTS_RENDUS && long.dessous > 60, "\(long), \(String(format: "%.1f", ms)) ms par image (Linux)")
}
