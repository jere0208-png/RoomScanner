/*
  DEUX PIÈCES, DEUX MONDES — géométrie inventée. Chaque scan part face à sa
  fenêtre : dans leurs repères, les deux chambres se superposent. La première
  n'a pas de coffre, et 2,50 m sous plafond ; la seconde a un coffre de 14 cm
  et 2,20 m. L'ancien chemin (le dernier maillage contre toutes les baies) est
  déroulé à côté du neuf : il DOIT se tromper, sinon l'essai ne prouve rien.
*/
import ARKit
import Foundation
import simd

private typealias B = LectureDuRelief.Boite

private func pivot(_ a: Float, _ t: SIMD3<Float>) -> simd_float4x4 { repere(a, t) }

/// Une chambre rectangulaire, dans le repère de sa propre session.
struct Chambre {
  let nom: String
  let l: Float, p: Float, h: Float
  let coffre: Float
  /// Du départ de la caméra au mur de la fenêtre.
  let recul: Float
  let sol: Float = -1.4

  /// Un plan vertical : son centre, la direction de sa largeur.
  func pan(_ id: String, _ x: Float, _ z: Float, _ a: Float, _ largeur: Float, _ bas: Float, _ haut: Float) -> Reperes.Surface {
    Reperes.Surface(id: "\(nom)-\(id)", boite: LectureDuRelief.Boite(
      transform: repere(a, SIMD3(x, sol + (bas + haut) / 2, z)), dimensions: SIMD3(largeur, haut - bas, 0)))
  }
  var murs: [Reperes.Surface] {
    [
      pan("n", 0, -recul, 0, l, 0, h), pan("s", 0, p - recul, 0, l, 0, h),
      pan("o", -l / 2, p / 2 - recul, .pi / 2, p, 0, h), pan("e", l / 2, p / 2 - recul, .pi / 2, p, 0, h),
    ]
  }
  var baies: [Reperes.Surface] { [pan("f", 0.2, -recul, 0, 1.2, 0.95, 2.0)] }
  func passage(_ r: Int) -> Reperes.Passage { Reperes.Passage(repere: r, murs: murs, baies: baies, meubles: []) }
  /// La caméra fait le tour, au milieu.
  var trajet: [Float] { (0..<24).flatMap { k -> [Float] in [cos(Float(k) * 0.26) * 0.6, sin(Float(k) * 0.26) * 0.6 + 0.2] } }

  /// Le maillage d'ARKit : une grille de quatre centimètres, un centimètre de bruit.
  func maillage() -> [ARMeshAnchor] {
    var out: [ARMeshAnchor] = []
    func nappe(_ nu: Int, _ nv: Int, _ classe: UInt8, _ point: (Float, Float) -> SIMD3<Float>) {
      var s: [SIMD3<Float>] = []
      var f: [UInt32] = []
      for j in 0...nv { for i in 0...nu { s.append(point(Float(i) / Float(nu), Float(j) / Float(nv))) } }
      let w = UInt32(nu + 1)
      for j in 0..<UInt32(nv) { for i in 0..<UInt32(nu) {
        let a = j * w + i
        f += [a, a + 1, a + w, a + 1, a + w + 1, a + w]
      } }
      let g = ARMeshGeometry(sommets: s, faces: f, classes: [UInt8](repeating: classe, count: f.count / 3))
      out.append(ARMeshAnchor(transform: repere(0, SIMD3(0, 0, 0)), geometry: g))
    }
    let (cl, cp, ch) = (Int(l / 0.04), Int(p / 0.04), Int(h / 0.04))
    nappe(cl, ch, 1) { u, v in
      let x = (u - 0.5) * l
      let y = v * h
      let c = abs(x - 0.2) < 0.65 && y > 2.0 && y < 2.24 ? coffre : 0
      return SIMD3(x, sol + y, -recul + c + bruit(0.01))
    }
    nappe(cl, ch, 1) { u, v in SIMD3((u - 0.5) * l, sol + v * h, p - recul + bruit(0.01)) }
    for x in [-l / 2, l / 2] { nappe(cp, ch, 1) { u, v in SIMD3(x + bruit(0.01), sol + v * h, u * p - recul) } }
    nappe(cl, cp, 2) { u, v in SIMD3((u - 0.5) * l, sol + bruit(0.01), v * p - recul) }
    nappe(cl, cp, 3) { u, v in SIMD3((u - 0.5) * l, sol + h + bruit(0.01), v * p - recul) }
    return out
  }
}

/// Déplacer une surface, comme le ferait une réunion ; `id` peut changer.
func deplacer(_ s: Reperes.Surface, _ a: Float, _ t: SIMD3<Float>, id: String? = nil) -> Reperes.Surface {
  func tourne(_ v: SIMD4<Float>) -> SIMD4<Float> { SIMD4(cos(a) * v.x - sin(a) * v.z, v.y, sin(a) * v.x + cos(a) * v.z, v.w) }
  let c = s.boite.transform.columns
  let k = tourne(c.3)
  let m = simd_float4x4(columns: (tourne(c.0), c.1, tourne(c.2), SIMD4(k.x + t.x, k.y + t.y, k.z + t.z, 1)))
  return Reperes.Surface(id: id ?? s.id, boite: B(transform: m, dimensions: s.boite.dimensions))
}

/// L'avancée lue au-dessus d'une baie (cm), ou `nil` : pas lue.
func avance(_ profils: [String: [String: Any]], _ id: String) -> Int? {
  guard let p = profils[id], let e = p["ecarts"] as? [Int], let k = p["nombres"] as? [Int] else { return nil }
  // De deux à vingt centimètres au-dessus de son haut.
  let v = (6..<15).filter { k[$0] >= 6 }.map { e[$0] }.sorted()
  return v.count >= 3 ? v[v.count / 2] : nil
}

/// La hauteur sous plafond (cm) à un endroit du plan ; 0 : pas vue.
func plafond(_ v: [String: Any]?, _ q: SIMD3<Float>) -> Int {
  guard let v = v, let pas = v["pas"] as? Float, let x = v["minX"] as? Float, let z = v["minZ"] as? Float,
        let c = v["cols"] as? Int, let r = v["rows"] as? Int, let h = v["plafond"] as? [Int] else { return 0 }
  let i = Int(((q.x - x) / pas).rounded(.down)), j = Int(((q.z - z) / pas).rounded(.down))
  return i >= 0 && i < c && j >= 0 && j < r ? h[j * c + i] : 0
}
func pres(_ a: Int?, _ b: Int, _ tol: Int = 2) -> Bool { a.map { abs($0 - b) <= tol } ?? false }

func lesReperes() {
  let une = Chambre(nom: "A", l: 4, p: 3.2, h: 2.5, coffre: 0, recul: 1.60)
  let deux = Chambre(nom: "B", l: 3.6, p: 3, h: 2.2, coffre: 0.14, recul: 1.62)
  let (m1, m2) = (une.maillage(), deux.maillage())
  func lire(_ r: Int, _ passages: [Reperes.Passage], _ m: [ARMeshAnchor], _ t: [Float])
    -> (lecture: Reperes.Lecture, bons: [Reperes.Passage], decales: Int, recouvre: Int) {
    Reperes.lire(repere: r, passages: passages, sommets: RoomScanMaillage.sommetsDuMonde(m),
                 surface: RoomScanMaillage.surfaceDuMonde(m).points,
                 volume: RoomScanMaillage.construire(m)["volume"] as? [String: Any], trajet: t)
  }

  // Un seul scan : rien ne change, à l'octet.
  let seul = lire(1, [une.passage(1)], m1, une.trajet)
  let l1 = Reperes.livrer(passages: [une.passage(1)], lectures: [1: seul.lecture], murs: une.murs, baies: une.baies)
  let avant1 = RoomScanMaillage.profilsAuDessus(
    sommets: RoomScanMaillage.sommetsDuMonde(m1),
    baies: une.baies.map { RoomScanMaillage.Baie(id: $0.id, transform: $0.boite.transform, largeur: $0.largeur, hauteur: $0.hauteur) },
    trajet: une.trajet)
  verifier("un scan d'un trait : les mêmes profils qu'avant",
           NSDictionary(dictionary: l1.dessus as [String: Any]).isEqual(to: avant1 as [String: Any]) && l1.poses[1]?.estIdentite == true)
  verifier("et le même plafond", plafond(l1.volume, SIMD3(0, 0, 0)) > 245 && l1.sansPlace == 0 && seul.recouvre > 80, "\(plafond(l1.volume, SIMD3(0, 0, 0))) cm, recouvre \(seul.recouvre) %")

  // La seconde pièce, dans une session neuve. Trois façons de les réunir.
  let trajet = une.trajet + deux.trajet
  let coupes = [Reperes.Coupe(debut: 0, repere: 1), Reperes.Coupe(debut: une.trajet.count, repere: 2)]
  let passages = [une.passage(1), deux.passage(2)]
  let lu2 = lire(2, passages, m2, Reperes.chemin(trajet, coupes, repere: 2))
  let lectures = [1: seul.lecture, 2: lu2.lecture]
  let quart: Float = .pi / 2
  let ailleurs = SIMD3<Float>(6, 0.1, 1)
  let cas: [(String, Float, SIMD3<Float>, Bool)] = [
    ("Apple ne déplace rien", 0, SIMD3(0, 0, 0), true),
    ("Apple pose la seconde à côté, d'équerre", quart, ailleurs, true),
    ("et change ses identifiants", quart, ailleurs, false),
  ]
  for (nom, a, t, garde) in cas {
    func poser(_ s: Reperes.Surface) -> Reperes.Surface { deplacer(s, a, t, id: garde ? s.id : s.id + "-neuf") }
    let murs = une.murs + deux.murs.map(poser)
    let baies = une.baies + deux.baies.map(poser)
    let idB = baies[1].id
    // L'ANCIEN CHEMIN : le dernier maillage, contre toutes les baies du plan.
    let vieux = RoomScanMaillage.profilsAuDessus(
      sommets: RoomScanMaillage.sommetsDuMonde(m2),
      baies: baies.map { RoomScanMaillage.Baie(id: $0.id, transform: $0.boite.transform, largeur: $0.largeur, hauteur: $0.hauteur) },
      trajet: trajet)
    let faux = avance(vieux, "A-f")
    verifier("[\(nom)] l'ancien chemin inventait un coffre à la première pièce", pres(faux, 14), "\(faux ?? -1) cm")
    let vieuxPlafond = plafond(lu2.lecture.volume, SIMD3(0, 0, 0))
    verifier("[\(nom)] et lui donnait le plafond de la seconde", pres(vieuxPlafond, 220, 4), "\(vieuxPlafond) cm")

    let l = Reperes.livrer(passages: passages, lectures: lectures, murs: murs, baies: baies)
    verifier("[\(nom)] la première pièce : lue, sans coffre", pres(avance(l.dessus, "A-f"), 0), "\(avance(l.dessus, "A-f") ?? -1) cm")
    let centreB = Reperes.Pose(c: cos(a), s: sin(a), t: t).placer(SIMD3(0, 0, 0.5))
    if garde {
      verifier("[\(nom)] la seconde : son coffre de 14 cm", pres(avance(l.dessus, idB), 14), "\(avance(l.dessus, idB) ?? -1) cm")
      verifier("[\(nom)] et son encadrement", l.tableaux[idB] != nil && l.tableaux["A-f"] != nil)
    } else {
      verifier("[\(nom)] la seconde : pas sûr, donc rien, et c'est compté", l.dessus[idB] == nil && l.tableaux[idB] == nil && l.sansPlace == 1)
      verifier("[\(nom)] son plafond non plus", plafond(l.volume, centreB) == 0)
    }
    if a == 0 {
      verifier("[\(nom)] deux pièces l'une sur l'autre : aucun plafond plutôt qu'un faux", plafond(l.volume, SIMD3(0, 0, 0)) == 0)
    }
    if a != 0 {
      verifier("[\(nom)] la première garde son plafond", pres(plafond(l.volume, SIMD3(0, 0, 0)), 250, 4), "\(plafond(l.volume, SIMD3(0, 0, 0))) cm")
    }
    if a != 0, garde {
      verifier("[\(nom)] la seconde a le sien, à sa place", pres(plafond(l.volume, centreB), 220, 4), "\(plafond(l.volume, centreB)) cm")
      let c = Reperes.placerLeChemin(trajet, coupes, l.poses)
      let k = une.trajet.count
      let q = Reperes.Pose(c: cos(a), s: sin(a), t: t).placer(SIMD3(deux.trajet[0], 0, deux.trajet[1]))
      verifier("[\(nom)] le chemin suit, même longueur, la première part intacte",
               c.count == trajet.count && Array(c.prefix(k)) == une.trajet && abs(c[k] - q.x) < 0.01 && abs(c[k + 1] - q.z) < 0.01)
    }
  }

  lesCouleursEtLeNord(une, deux)

  // Une pause, la même session : les deux pièces dans le même monde.
  let voisine = SIMD3<Float>(4.2, 0, 0)
  let deplacee = Reperes.Passage(repere: 1, murs: deux.murs.map { deplacer($0, 0, voisine) },
                                 baies: deux.baies.map { deplacer($0, 0, voisine) }, meubles: [])
  let m2la = m2.map { ARMeshAnchor(transform: repere(0, voisine), geometry: $0.geometry) }
  let t2: [Float] = deux.trajet.enumerated().map { $0.offset % 2 == 0 ? $0.element + voisine.x : $0.element }
  let pause = lire(1, [une.passage(1), deplacee], m1 + m2la, une.trajet + t2)
  verifier("après une pause : les deux passages lus d'un même maillage",
           pause.decales == 0 && pres(avance(pause.lecture.dessus, "A-f"), 0) && pres(avance(pause.lecture.dessus, "B-f"), 14),
           "recouvre \(pause.recouvre) %")

  // Le premier vrai iPhone n'a rendu aucun maillage : la profondeur seule doit rester lue.
  let seule = Reperes.lire(repere: 1, passages: [une.passage(1), deplacee], sommets: [], surface: [],
                           profondeur: RoomScanMaillage.surfaceDuMonde(m1 + m2la).points, volume: nil, trajet: une.trajet + t2)
  verifier("après une pause, sans maillage : la profondeur garde les deux passages",
           seule.bons.count == 2 && seule.decales == 0, "recouvre \(seule.recouvre) %")

  // Un appel, et ARKit repart d'ailleurs : le maillage ne tombe plus sur la première.
  let saut = lire(1, [une.passage(1), deplacee], m2la, une.trajet + t2)
  verifier("après un appel, l'origine a sauté : la première n'est pas lue, et c'est compté",
           saut.decales == 1 && saut.lecture.dessus["A-f"] == nil && pres(avance(saut.lecture.dessus, "B-f"), 14))
}

/// Le parquet de la première, le carrelage de la seconde, et le nord de chacune.
func lesCouleursEtLeNord(_ une: Chambre, _ deux: Chambre) {
  let cote: Float = 0.4
  let (bois, gres) = (SIMD3<Float>(0.5, 0.3, 0.1), SIMD3<Float>(0.7, 0.7, 0.7))
  func cases(_ k: Chambre, _ couleur: SIMD3<Float>) -> [Int64: [SIMD3<Float>]] {
    var out: [Int64: [SIMD3<Float>]] = [:]
    for i in -20...20 { for j in -20...20 {
      let (x, z) = ((Float(i) + 0.5) * cote, (Float(j) + 0.5) * cote)
      if abs(x) < k.l / 2, z > -k.recul, z < k.p - k.recul { out[Reperes.cle(i, j)] = Array(repeating: couleur, count: 6) }
    } }
    return out
  }
  func la(_ sol: [Int64: [SIMD3<Float>]], _ q: SIMD3<Float>) -> SIMD3<Float>? {
    sol[Reperes.cle(Int((q.x / cote).rounded(.down)), Int((q.z / cote).rounded(.down)))]?.first
  }
  /// Le téléphone fait un tour ; la boussole dit son cap, à deux degrés près. `nord` : celui de l'axe −Z du scan.
  func caps(_ nord: Double) -> Reperes.Cap {
    var c = Reperes.Cap()
    for k in 0..<24 {
      let a = Double(k) * 15 * .pi / 180
      c.ajouter(boussole: nord + Double(k) * 15 + Double(bruit(2)), fx: sin(a), fz: -cos(a))
    }
    return c
  }
  func ecart(_ a: Double?, _ b: Double) -> Double { a.map { abs(($0 - b + 540).truncatingRemainder(dividingBy: 360) - 180) } ?? 999 }

  let tous = [1: cases(une, bois), 2: cases(deux, gres)]
  let seul = Reperes.placer([une.passage(1)], dans: une.murs)
  verifier("un seul scan : ses cases de sol telles quelles", Reperes.sol(tous, places: seul, cote: cote) == tous[1]!)
  verifier("et son nord", ecart(Reperes.nord([1: caps(40)], places: seul), 40) < 2)

  // La seconde, posée à côté et tournée d'un quart de tour : l'axe −Z du plan reste celui de la première.
  let (a, t) = (Float.pi / 2, SIMD3<Float>(6, 0.1, 1))
  let pose = Reperes.Pose(c: cos(a), s: sin(a), t: t)
  let murs = une.murs + deux.murs.map { deplacer($0, a, t) }
  let places = Reperes.placer([une.passage(1), deux.passage(2)], dans: murs)
  let sol = Reperes.sol(tous, places: places, cote: cote)
  let (chezA, chezB) = (SIMD3<Float>(0, 0, 0.5), pose.placer(SIMD3(0, 0, 0.5)))
  verifier("l'ancien chemin donnait à la première le sol de la seconde", la(tous[2]!, chezA) == gres && la(tous[2]!, chezB) == nil)
  verifier("chaque pièce a son sol, à sa place", la(sol, chezA) == bois && la(sol, chezB) == gres)
  verifier("autant de cases qu'on en a vu, à un dixième près",
           abs(sol.count - tous[1]!.count - tous[2]!.count) * 10 <= tous[1]!.count + tous[2]!.count, "\(sol.count)")
  // Le plan est à 40° ; le monde de la seconde, tourné de 90°, se lit à 130.
  let deuxCaps = [1: caps(40), 2: caps(130)]
  let vieux = ecart(Reperes.nord([2: deuxCaps[2]!], places: [Reperes.Place(repere: 2, pose: Reperes.Pose(), bas: SIMD2(0, 0), haut: SIMD2(1, 1))]), 40)
  verifier("l'ancien nord, celui de la dernière pièce, se trompait d'un quart de tour", abs(vieux - 90) < 3, "\(Int(vieux.rounded()))°")
  let neuf = ecart(Reperes.nord(deuxCaps, places: places), 40)
  verifier("le nord des deux s'accorde au plan", neuf < 2, "\(Int(neuf.rounded()))° d'écart")
  verifier("la seconde seule suffit", ecart(Reperes.nord([2: deuxCaps[2]!], places: places), 40) < 2)

  // Apple ne déplace rien : les deux pièces se superposent.
  let empilees = Reperes.sol(tous, places: Reperes.placer([une.passage(1), deux.passage(2)], dans: une.murs + deux.murs), cote: cote)
  verifier("deux pièces l'une sur l'autre : pas de couleur plutôt qu'une fausse", la(empilees, chezA) == nil)
  verifier("sans place connue : ni sol, ni nord", Reperes.sol(tous, places: [], cote: cote).isEmpty && Reperes.nord(deuxCaps, places: []) == nil)
}

/*
  QUAND L'IPHONE REFUSE DE RÉUNIR : quels passages se superposent ? Mille
  enchaînements inventés, avec le glissement d'ARKit après une pause, et le
  saut qu'il fait après un appel.
  La même pièce posée à côté d'elle-même ne croise rien : seuls des murs communs
  la trahissent.
*/
func lesPassagesGardes() {
  var k: UInt64 = 7
  func u(_ a: Float, _ b: Float) -> Float {
    k = k &* 6364136223846793005 &+ 1442695040888963407
    return a + (b - a) * Float(k >> 40) / Float(1 << 24)
  }
  /// Un passage dans une pièce `l` sur `p` posée en `x` : les murs nommés (le dernier, en partie), puis un déplacement.
  func releve(_ trait: Int, x: Float, l: Float, p: Float, _ murs: String = "nseo", part: Float = 1, repere: Int = 1,
              glisse: Float = 0, tour: Float = 0) -> Reperes.Releve {
    let sens = u(0, 6.28)
    let t = SIMD3<Float>(cos(sens) * glisse, 0, sin(sens) * glisse)
    let pans: [Character: (Float, Float, Float, Float)] = ["n": (x + l / 2, 0, 0, l), "s": (x + l / 2, p, 0, l), "o": (x, p / 2, .pi / 2, p), "e": (x + l, p / 2, .pi / 2, p)]
    let s = murs.map { m -> Reperes.Surface in
      let (cx, cz, a, largeur) = pans[m]!
      let lg = m == murs.last! ? largeur * part : largeur
      return deplacer(Reperes.Surface(id: "\(trait)\(m)", boite: LectureDuRelief.Boite(
        transform: pivot(a, SIMD3(cx, 1.25, cz)), dimensions: SIMD3(lg, 2.5, 0))), tour, t)
    }
    let pose: (Float, Float) -> SIMD2<Float> = { px, pz in
      SIMD2(cos(tour) * px - sin(tour) * pz + t.x, sin(tour) * px + cos(tour) * pz + t.z)
    }
    return Reperes.Releve(repere: repere, trait: trait, murs: s, sols: [[pose(x, 0), pose(x + l, 0), pose(x + l, p), pose(x, p)]])
  }
  /// Une cloison d'un mètre et demi au milieu de la pièce, vue par ce passage.
  func avecCloison(_ r: Reperes.Releve, _ x: Float, _ z: Float) -> Reperes.Releve {
    let c = Reperes.Surface(id: "\(r.trait)c", boite: LectureDuRelief.Boite(transform: pivot(.pi / 2, SIMD3(x, 1.25, z)), dimensions: SIMD3(1.5, 2.5, 0)))
    return Reperes.Releve(repere: r.repere, trait: r.trait, murs: r.murs + [c], sols: r.sols)
  }
  var cloisons = 0
  var (coupes, voisines, tordues, biais, sauts, prouvees) = (0, 0, 0, 0, 0, 0)
  for _ in 0..<300 {
    let (l, p) = (u(3.5, 6), u(3, 5))
    let (v, q) = (u(2.8, 4), p * u(0.75, 1))
    let (g, r) = (u(0, 0.2), u(-0.02, 0.02))
    // Une pause : la pièce coupée puis finie ; la pièce d'à côté.
    if Reperes.ensemble([releve(1, x: 0, l: l, p: p, "on", part: 0.5), releve(1, x: 0, l: l, p: p, "nse", glisse: g, tour: r)]) == [0, 1] { coupes += 1 }
    if Reperes.ensemble([releve(1, x: 0, l: l, p: p), releve(1, x: l + u(0.07, 0.2), l: v, p: q, glisse: g, tour: r)]) == [0, 1] { voisines += 1 }
    if Reperes.ensemble([avecCloison(releve(1, x: 0, l: l, p: p), l / 2, p / 2), avecCloison(releve(1, x: 0, l: l, p: p, "ne", glisse: g), l / 2 + g / 2, p / 2 + g / 2)]) == [0, 1] { cloisons += 1 }
    // Le même repère, mais ARKit a sauté au milieu de la pièce : deux plans l'un sur l'autre.
    if Reperes.ensemble([releve(1, x: 0, l: l, p: p), releve(1, x: 0, l: l, p: p, "nse", glisse: u(1, 2), tour: u(0.3, 1.2))]) != [0] { tordues += 1 }
    // La pièce d'à côté, de biais : leur cloison se verrait deux fois.
    if Reperes.ensemble([releve(1, x: 0, l: l, p: p), releve(1, x: l + u(0.07, 0.2), l: v, p: q, glisse: u(0, 0.5), tour: u(0.08, 0.14))]).count != 1 { biais += 1 }
    // Après un appel, posée plus loin : rien ne se croise, et pourtant c'est la même pièce.
    if Reperes.ensemble([releve(1, x: 0, l: l, p: p), releve(2, x: 0, l: l, p: p, "nse", glisse: u(8, 10), tour: u(0, 6))]) != [0] { sauts += 1 }
    // Après un appel, même bien posée à ce qu'il semble : le plus complet, seul.
    if Reperes.ensemble([releve(1, x: 0, l: l, p: p), releve(2, x: l + 0.1, l: v, p: q, glisse: u(0, 0.1))]).count == 1 { prouvees += 1 }
  }
  verifier("passages : après une pause, la pièce finie et la pièce d'à côté se gardent toutes", coupes == 300 && voisines >= 270, "\(coupes) et \(voisines) sur 300")
  verifier("passages : une cloison au milieu de la pièce, revue, n'est pas en travers", cloisons >= 297, "\(cloisons) sur 300")
  verifier("passages : l'un en travers de l'autre, jamais les deux", tordues == 0, "\(tordues) sur 300")
  verifier("passages : la pièce d'à côté posée de biais ne se garde pas", biais == 0, "\(biais) sur 300")
  verifier("passages : après un appel, le plus complet, seul", sauts == 0 && prouvees == 300, "\(sauts), \(prouvees) sur 300")
  // Deux grandes pièces de part et d'autre d'un petit couloir : il passe en dernier, et c'est lui qui les relie.
  let couloir = [releve(1, x: 0, l: 5, p: 4), releve(1, x: 5.1, l: 1.2, p: 3.5), releve(1, x: 6.4, l: 4.5, p: 4)]
  verifier("passages : le couloir relie les deux chambres", Reperes.ensemble(couloir) == [0, 1, 2], "\(Reperes.ensemble(couloir))")
  let a = releve(1, x: 0, l: 4, p: 3)
  let ailleurs = [releve(1, x: 0, l: 5, p: 4, repere: 2), a, releve(1, x: 4.1, l: 3, p: 3)]
  verifier("passages : jamais deux repères bout à bout, et le monde où l'on a vu le plus de murs", Reperes.ensemble(ailleurs) == [1, 2], "\(Reperes.ensemble(ailleurs))")
  verifier("passages : la même pièce vue trois fois ne vaut pas une grande pièce",
           Reperes.ensemble([a, a, a, releve(1, x: 0, l: 6, p: 5, repere: 2)]) == [3], "\(Reperes.ensemble([a, a, a, releve(1, x: 0, l: 6, p: 5, repere: 2)]))")
  verifier("passages : aucun, ou un seul", Reperes.ensemble([]).isEmpty && Reperes.ensemble([a]) == [0])

  // MARK: Ce qu'on dit de ce qui est écarté

  var (neuves, memes, longees, bouts, moities) = (0, 0, 0, 0, 0)
  for _ in 0..<300 {
    let (l, p, v) = (u(3.5, 6), u(3, 5), u(2.2, 4))
    let un = releve(1, x: 0, l: l, p: p)
    let (dl, dp) = (u(-0.04, 0.04), u(-0.04, 0.04))
    // La pièce suivante, d'une autre taille ; la même, revue ; la voisine déjà au plan, sous une façade d'un seul tenant.
    let autre = releve(2, x: 9, l: l + (u(0, 1) < 0.5 ? -1 : 1) * u(0.3, 1), p: p - u(0.3, 1), glisse: u(0, 3), tour: u(-3, 3))
    if Reperes.absence([autre], [un], rates: 0) == .piece { neuves += 1 }
    if Reperes.absence([releve(2, x: 2, l: l + dl, p: p + dp, tour: u(-3, 3))], [un], rates: 0) == .peutEtre { memes += 1 }
    let deux = Reperes.Releve(repere: 1, trait: 1, murs: releve(1, x: 0, l: l + v, p: p).murs + releve(1, x: l, l: v, p: p, "o").murs, sols: [])
    if Reperes.absence([releve(2, x: 3, l: v + dl, p: p + dp, tour: u(-3, 3))], [deux], rates: 0) == .piece { longees += 1 }
    // Un bout de la pièce suivante ; la fin de celle-ci, quand le plan n'en a que le début.
    if Reperes.absence([releve(2, x: 9, l: l + 0.5, p: p - 0.5, "no", part: u(0.3, 0.8))], [un], rates: 0) == .piece { bouts += 1 }
    if Reperes.absence([releve(2, x: 0, l: l, p: p)], [releve(1, x: 0, l: l, p: p, "no")], rates: 0) != .partie { moities += 1 }
  }
  verifier("écarté : la pièce suivante se dit « une pièce », la même pièce revue « peut-être »", neuves >= 240 && memes == 300, "\(neuves) et \(memes) sur 300")
  verifier("écarté : jamais « une pièce » pour une pièce déjà au plan, ni pour un bout", longees == 0 && bouts == 0, "\(longees) et \(bouts) sur 300")
  verifier("écarté : le plan n'est pas fermé, c'est une partie qui manque", moities == 0, "\(moities) sur 300")
  verifier("écarté : ce que l'iPhone n'a pas assemblé, on n'en sait rien",
           Reperes.absence([], [a], rates: 1) == .partie && Reperes.absence([releve(2, x: 9, l: 6, p: 5)], [a], rates: 1) == .partie)

  // MARK: Réunis par l'iPhone après un appel

  verifier("réunion : on ne relit que ce qu'une interruption a coupé",
           Reperes.interrompu([(1, 0), (1, 1)]) && !Reperes.interrompu([(1, 3), (1, 3)]) && !Reperes.interrompu([(1, 0), (2, 1)]) && !Reperes.interrompu([]))
  /// Repart de zéro là où l'on se tient : ce point devient l'ancienne origine, cap quelconque.
  func repart(_ r: Reperes.Releve, _ ici: SIMD2<Float>, _ la: SIMD2<Float>, _ tour: Float) -> Reperes.Releve {
    let f: (SIMD2<Float>) -> SIMD2<Float> = { q in
      let d = q - ici
      return SIMD2(cos(tour) * d.x - sin(tour) * d.y + la.x, sin(tour) * d.x + cos(tour) * d.y + la.y)
    }
    let o = f(SIMD2(0, 0))
    return Reperes.Releve(repere: 1, trait: 2, murs: r.murs.map { deplacer($0, tour, SIMD3(o.x, 0, o.y)) }, sols: r.sols.map { $0.map(f) })
  }
  var (justes, auBout, zero, equerre, penche) = (0, 0, 0, 0, 0)
  for _ in 0..<300 {
    let (l, p, v) = (u(3.5, 6), u(3, 5), u(2.8, 4))
    let un = releve(1, x: 0, l: l, p: p)
    if Reperes.defaut([un, releve(2, x: l + u(0.07, 0.3), l: v, p: p * u(0.75, 1), glisse: u(0, 0.3), tour: u(-0.02, 0.02))]) == nil { justes += 1 }
    if Reperes.defaut([un, releve(2, x: l + u(0.9, 1.6), l: v, p: p, glisse: u(0, 0.2), tour: u(-0.02, 0.02))]) == nil { auBout += 1 }
    let (ici, la) = (SIMD2(u(0.5, l - 0.5), u(0.5, p - 0.5)), SIMD2(u(0.5, l - 0.5), u(0.5, p - 0.5)))
    if Reperes.defaut([un, repart(releve(1, x: 0, l: l, p: p), ici, la, u(-3.1, 3.1))]) == nil { zero += 1 }
    let porte = SIMD2(l + u(0.4, v - 0.3), u(0.3, p * 0.75 - 0.3))
    if Reperes.defaut([un, repart(releve(1, x: l + 0.1, l: v, p: p * 0.75), porte, la, Float(Int(u(0, 3.99))) * .pi / 2 + u(-0.03, 0.03))]) == nil { equerre += 1 }
    if Reperes.defaut([un, releve(2, x: l + 0.1, l: v, p: p * 0.8, glisse: u(0, 0.1), tour: u(0.08, 0.14))]) == nil { penche += 1 }
  }
  verifier("réunion : bien posée, elle se garde, même au bout d'un couloir non scanné", justes == 300 && auBout == 300, "\(justes) et \(auBout) sur 300")
  verifier("réunion : ARKit reparti de zéro, la pièce en travers ne passe pas", zero <= 3 && equerre <= 3, "\(zero) et \(equerre) sur 300")
  verifier("réunion : la cloison vue deux fois, de travers, ne passe pas", penche == 0, "\(penche) sur 300")
  let dessus = releve(2, x: 0.5, l: 4, p: 3)
  let etage = Reperes.Releve(repere: 1, trait: 2, murs: dessus.murs.map { deplacer($0, 0.4, SIMD3(0, 2.7, 0)) }, sols: dessus.sols)
  verifier("réunion : l'étage au-dessus ne croise rien", Reperes.defaut([a, etage]) == nil && Reperes.defaut([]) == nil)

  // MARK: Les ouvertures

  /// Une baie sur un des murs de la pièce : son milieu, à `t` mètres du coin.
  func baie(_ c: Character, _ t: Float, _ largeur: Float, l: Float, p: Float) -> Reperes.Surface {
    let (x, z, r): (Float, Float, Float) = c == "n" ? (t, 0, 0) : c == "s" ? (t, p, 0) : c == "o" ? (0, t, .pi / 2) : (l, t, .pi / 2)
    return Reperes.Surface(id: "b", boite: LectureDuRelief.Boite(transform: pivot(r, SIMD3(x, 1, z)), dimensions: SIMD3(largeur, 2, 0)))
  }
  func meublee(_ b: [Reperes.Surface], l: Float, p: Float, _ tour: Float = 0, _ t: SIMD3<Float> = .zero) -> Reperes.Releve {
    var r = releve(1, x: 0, l: l, p: p)
    r.baies = b
    r = Reperes.Releve(repere: 1, trait: 2, murs: r.murs.map { deplacer($0, tour, t) }, sols: r.sols, baies: r.baies.map { deplacer($0, tour, t) })
    return r
  }
  var (pareilles, envers, jumelles) = (0, 0, 0)
  for _ in 0..<300 {
    let (l, p) = (u(3, 5.5), u(2.6, 4.5))
    let b = [baie("n", u(0.7, l - 0.7), 0.83, l: l, p: p), baie("e", u(1, p - 1), 1.4, l: l, p: p)]
    let x = meublee(b, l: l, p: p)
    let bien = Reperes.ouvertures(x, meublee(b, l: l, p: p, u(-0.02, 0.02), SIMD3(u(-0.1, 0.1), 0, u(-0.1, 0.1))))
    if bien.contraires == 0 && bien.memes == 4 { pareilles += 1 }
    if Reperes.ouvertures(x, meublee(b, l: l, p: p, .pi, SIMD3(l, 0, p))).contraires > 0 { envers += 1 }
    let autre = [baie("n", u(0.7, l - 0.7), 0.83, l: l, p: p), baie("s", u(1, l - 1), 1.4, l: l, p: p)]
    if Reperes.ouvertures(x, meublee(autre, l: l, p: p)).contraires > 0 { jumelles += 1 }
  }
  verifier("ouvertures : la même pièce dit la même chose", pareilles >= 297, "\(pareilles) sur 300")
  verifier("ouvertures : la pièce à l'envers et la chambre jumelle se contredisent", envers == 300 && jumelles == 300, "\(envers) et \(jumelles) sur 300")
  let note = Reperes.accord(a, releve(2, x: 4.1, l: 3, p: 3))
  verifier("accord : des nombres, et la coupure", note["coupe"] as? Bool == true && (note["commun"] as? Double ?? 0) > 2.5 && note["travers"] as? Int == 0, "\(note)")

  // MARK: La pièce suivante dans le monde de la première

  /// Un regard tous les dixièmes ; rend ce qui est décidé, et quand.
  func raccorder(_ e: [(FilDuRetour.Etat, Double)], _ place: (Double) -> Float = { Float($0) * 0.3 }) -> (Raccord.Ordre, Double) {
    var x = Raccord()
    for k in 0..<200 {
      let t = Double(k) / 10
      let s = e.last { $0.1 <= t }!.0
      let o = x.battre(s, place: s == .absent ? nil : SIMD3(place(t), 0, 0), t: t)
      if o != .attendre { return (o, t) }
    }
    return (.attendre, 20)
  }
  func verdict(_ r: (Raccord.Ordre, Double), _ o: Raccord.Ordre, _ t: Double) -> Bool { r.0 == o && abs(r.1 - t) < 0.15 }
  let reconnu = raccorder([(.absent, 0), (.relocalise, 0.6), (.normal, 2)]) { $0 < 2 ? 0 : 7 }
  verifier("raccord : reconnu, on scanne aussitôt, l'origine revenue dans l'ancien monde", verdict(reconnu, .lancer, 2.3), "\(reconnu)")
  let autrePiece = raccorder([(.absent, 0), (.relocalise, 0.6)])
  verifier("raccord : dans une autre pièce, cinq secondes et le scan d'avant", verdict(autrePiece, .renoncer, 5.6), "\(autrePiece)")
  let (sombre, sansImage) = (raccorder([(.absent, 0), (.limite, 0.5)]), raccorder([(.absent, 0)]))
  verifier("raccord : dans le noir ou sans image, pareil", verdict(sombre, .renoncer, 5.5) && verdict(sansImage, .renoncer, 4), "\(sombre) \(sansImage)")
  let (deZero, jamaisCherche) = (raccorder([(.relocalise, 0), (.demarre, 2), (.normal, 3)]), raccorder([(.demarre, 0), (.normal, 1)]))
  verifier("raccord : reparti de zéro, ou normal sans s'être cherché, ce n'est pas l'ancien monde",
           verdict(deZero, .renoncer, 2) && jamaisCherche.0 == .renoncer, "\(deZero) \(jamaisCherche)")
  let hesite = raccorder([(.relocalise, 0), (.normal, 1), (.limite, 1.2), (.normal, 1.6)])
  verifier("raccord : un suivi qui vacille attend d'être tranquille", verdict(hesite, .lancer, 1.9), "\(hesite)")
  verifier("raccord : le même monde, et jamais après une coupure",
           Raccord.memeMonde([(1, 0, 1), (2, 1, 1)]) && !Raccord.memeMonde([(1, 0, 1), (2, 0, 2)]) && !Raccord.memeMonde([(1, 0, 1), (1, 1, 1), (2, 1, 1)]))
  verifier("lots : une pause ne fait pas deux scans", Reperes.lots([(4, ["a"]), (4, ["b"]), (7, ["c"])]) == [["a", "b"], ["c"]])
  let (cote, autreCote) = (meublee([baie("e", 1.5, 0.83, l: 4, p: 3)], l: 4, p: 3), meublee([baie("o", 1.56, 0.85, l: 3, p: 3)], l: 3, p: 3, 0, SIMD3(4.08, 0, 0)))
  let commune = Reperes.porteCommune(cote, autreCote)
  verifier("porte commune : la dérive le long du mur, et l'épaisseur lue", commune?.long == 6 && commune?.epaisseur == 8, "\(String(describing: commune))")
  verifier("porte commune : aucune, rien à dire", Reperes.porteCommune(cote, a) == nil)

  // MARK: L'origine qui bouge

  /**
   Une main qui balaie, et l'origine qui saute ou non pendant que RoomPlan
   prend la caméra : le monde tourne de `a` autour du téléphone, et glisse de
   `pas`. Rend ce que le guet en a compris.
   */
  func guetter(_ pas: Float, _ a: Float, trou: Double, vif: Bool, pendant: Double = 8) -> SuiteDuMonde {
    var (p, v) = (SIMD3<Float>(u(-2, 2), 1.4, u(-2, 2)), SIMD3<Float>(0, 0, 0))
    var (cap, tourne, pente) = (u(-3.1, 3.1), Float(0), u(-0.9, 0.3))
    let (saute, sens) = (u(0.05, 1.5), u(-3.1, 3.1))
    var (ici, depuis): (SIMD3<Float>, Bool) = (p, false)
    func image(_ t: Double) -> Regard {
      // Droit dans sa main, penché de `pente`, tourné de `cap` ; puis le même, dans le monde qui a bougé.
      let c = cap + (depuis ? a : 0)
      let (cc, sc, cp, sp) = (cos(c), sin(c), cos(pente), sin(pente))
      var q = p
      if depuis {
        let d = p - ici
        q = SIMD3(ici.x + cos(a) * d.x + sin(a) * d.z + pas * cos(sens), p.y, ici.z - sin(a) * d.x + cos(a) * d.z + pas * sin(sens))
      }
      return Regard(simd_float4x4(columns: (
        SIMD4(cc, 0, -sc, 0), SIMD4(sc * sp, cp, cc * sp, 0), SIMD4(sc * cp, -sp, cc * cp, 0), SIMD4(q.x, q.y, q.z, 1))), t: t)
    }
    var suite = SuiteDuMonde(image(100))
    let dt: Float = 1.0 / 60
    for k in 1...Int(pendant * 60) {
      let t = Double(k) / 60
      // Devant la porte on vise, puis on marche et on tourne le poignet.
      let f: Float = vif && t > trou + 0.35 ? 1 : 0.15
      v += SIMD3(u(-8, 8), u(-4, 4), u(-8, 8)) * (f * dt)
      let vite = simd_length(v)
      if vite > 1.5 * f { v = v * (1.5 * f / vite) }
      let w: Float = f == 1 ? 4 : 0.12
      tourne = max(-w, min(w, tourne + u(-40, 40) * w / 4 * dt))
      p += v * dt
      cap += tourne * dt
      pente = max(-1.3, min(0.6, pente + u(-1, 1) * f * dt))
      if !depuis, t >= Double(saute), pas != 0 || a != 0 { (ici, depuis) = (p, true) }
      // Les images manquent tant que RoomPlan s'installe ; ensuite, une sur deux.
      if t > trou, k % 2 == 0 { suite.lire(.normal, image(100 + t)) }
    }
    return suite
  }
  var (alarmes, doutes, rates, limites) = ([Int](repeating: 0, count: 2), 0, [0, 0, 0], 0)
  for k in 0..<400 {
    let trou = Double(u(0, 0.9))
    for vif in [false, true] {
      let s = guetter(0, 0, trou: trou, vif: vif)
      if s.raison != nil { alarmes[vif ? 1 : 0] += 1 }
      if !vif, s.doute { doutes += 1 }
    }
    // Ce que la relecture et le plan ne reprendraient pas à coup sûr : à côté, ou à prouver.
    for (i, (pas, a)) in [(u(0, 0.5), u(-3.1, 3.1)), (u(0, 0.5), u(-0.35, 0.35)), (u(0, 3), u(-3.1, 3.1))].enumerated() {
      guard pas > 0.3 || abs(a) > 0.14 else { continue }
      let s = guetter(pas, a, trou: trou, vif: k % 2 == 0)
      if s.raison == nil, !s.doute { rates[i] += 1 }
    }
    if guetter(0.05, 0.02, trou: trou, vif: false).raison != nil { limites += 1 }
  }
  verifier("origine : la main la plus vive ne passe pas pour un saut", alarmes == [0, 0] && doutes <= 40, "\(alarmes) et \(doutes) doutes sur 400")
  verifier("origine : un saut, ou un cap qui tourne, se voit toujours", rates == [0, 0, 0], "\(rates) sur 400")
  verifier("origine : ARKit se corrige de cinq centimètres, ce n'est pas un saut", limites <= 8, "\(limites) sur 400")

  /// Une main qui marche à `v` mètres par seconde, `trou` secondes sans image au bout de six, et l'origine qui saute ou non dedans.
  func marcher(_ v: Float, trou: Double, saute: Float = 0) -> SuiteDuMonde {
    func la(_ t: Double, _ x: Float) -> Regard { Regard(pivot(0.3, SIMD3(x, 1.4, 2)), t: t) }
    var s = SuiteDuMonde(la(0, 0))
    for k in 1...300 {
      let t = Double(k) / 30
      if t > 6.001, t < 5.999 + trou { continue }
      s.lire(.normal, la(t, v * Float(t) + (t > 6.001 ? saute : 0)))
    }
    return s
  }
  let (posee, marche, cache, franc, long) = (marcher(0.1, trou: 0.5), marcher(1, trou: 0.5), marcher(-0.6, trou: 0.5, saute: 0.35), marcher(1, trou: 0, saute: 0.6), marcher(0, trou: 3.5))
  verifier("origine : main posée, une demi-seconde perdue ne change rien", posee.raison == nil && !posee.doute, "\(posee.enNombres())")
  verifier("origine : en marchant, elle ne condamne plus la pièce, elle demande une preuve", marche.raison == nil && marche.doute, "\(marche.enNombres())")
  let court = marcher(1, trou: 0.2)
  verifier("origine : en marchant, deux dixièmes de seconde perdus ne changent rien", court.raison == nil && !court.doute, "\(court.enNombres())")
  verifier("origine : un saut caché par le geste d'en face se soupçonne", cache.doute, "\(cache.enNombres())")
  verifier("origine : un saut entre deux images qui se suivent reste un saut", franc.raison == .saut && long.raison == .trou, "\(franc.enNombres()) \(long.enNombres())")
  verifier("origine : chaque trou a sa date et sa durée", marche.faits.first.map { $0.quoi == .trou && abs($0.a - 6.5) < 0.1 && $0.vaut == 5 } ?? false, "\(marche.faits)")
  verifier("origine : et de combien la place a changé pendant ce trou", (cache.faits.first { $0.quoi == .trou }?.cm ?? 0) >= 30 && (posee.faits.first { $0.quoi == .trou }?.cm ?? 99) <= 6, "\(cache.faits) \(posee.faits)")
  /// L'origine perdue à trois secondes (un saut, ou ARKit qui se cherche une seconde), puis une demi-seconde sans image à sept.
  func apresLeVerdict(_ seCherche: Bool) -> SuiteDuMonde {
    var s = SuiteDuMonde(Regard(pivot(0.3, SIMD3(0, 1.4, 2)), t: 0))
    for k in 1...300 {
      let t = Double(k) / 30
      if t > 7.001, t < 7.499 { continue }
      let cherche = seCherche && t > 3 && t < 4
      s.lire(cherche ? .relocalise : .normal, Regard(pivot(0.3, SIMD3(0.1 * Float(t) + (t > 3 ? 0.6 : 0), 1.4, 2)), t: t))
    }
    return s
  }
  for (seCherche, raison, faits) in [(false, SuiteDuMonde.Raison.saut, [SuiteDuMonde.Fait.saut, .trou]), (true, .zero, [.trou])] {
    let s = apresLeVerdict(seCherche)
    let bon = s.raison == raison && !s.doute && s.trou < 0.1 && s.duree > 9.9 && s.faits.map { $0.quoi } == faits
    verifier("origine : perdue (\(raison.rawValue)), la suite du scan reste datée, et le verdict ne change plus",
             bon && abs((s.faits.last?.a ?? 0) - 7.5) < 0.06 && (s.faits.last?.cm ?? 99) <= 6, "\(s.enNombres())")
  }
  verifier("relance : on attend que la main se pose", !marcher(1, trou: 0).tranquille && marcher(0.1, trou: 0).tranquille)
  func suivre(_ e: [(FilDuRetour.Etat, Double)]) -> SuiteDuMonde.Raison? {
    func la(_ t: Double) -> Regard { Regard(pivot(0.3, SIMD3(1, 1.4, 2)), t: t) }
    var s = SuiteDuMonde(la(0))
    for (etat, t) in e { s.lire(etat, etat == .absent ? nil : la(t)) }
    return s.raison
  }
  verifier("origine : ARKit repart de zéro, se cherche, ou n'a plus d'image : on n'en répond pas",
           suivre([(.normal, 0.1), (.demarre, 0.2), (.normal, 0.3)]) == .zero && suivre([(.relocalise, 0.1)]) == .zero
             && suivre([(.absent, 0.5), (.normal, 3.2)]) == .trou && suivre([(.absent, 0.1), (.limite, 0.5), (.normal, 0.6)]) == nil)

  // MARK: L'étage, le demi-niveau, les marches

  func monter(_ r: Reperes.Releve, _ y: Float, haut: Float = 2.5) -> Reperes.Releve {
    Reperes.Releve(repere: r.repere, trait: r.trait, murs: r.murs.map {
      let c = $0.boite.transform.columns
      return Reperes.Surface(id: $0.id, boite: LectureDuRelief.Boite(
        transform: simd_float4x4(columns: (c.0, c.1, c.2, SIMD4(c.3.x, y + haut / 2, c.3.z, 1))), dimensions: SIMD3($0.largeur, haut, 0)))
    }, sols: r.sols)
  }
  var (etages, marches, demis, mezzanines) = (0, 0, 0, 0)
  for _ in 0..<300 {
    let (l, p) = (u(3.5, 6), u(3, 5))
    let bas = releve(1, x: 0, l: l, p: p)
    let (surLui, voisine) = (releve(2, x: u(0, 0.5), l: l * u(0.5, 1), p: p * u(0.5, 1)), releve(2, x: l + 0.1, l: 3, p: p))
    let signe: Float = u(0, 1) < 0.5 ? 1 : -1
    if Reperes.autreEtage([monter(surLui, signe * u(2.1, 3.5), haut: u(2.1, 3))], [bas]), Reperes.autreEtage([monter(voisine, signe * u(2.1, 3.5))], [bas]) { etages += 1 }
    if Reperes.autreEtage([monter(voisine, signe * u(0, 0.6), haut: u(2, 3.6))], [bas]) { marches += 1 }
    if Reperes.autreEtage([monter(voisine, signe * u(1.1, 1.75), haut: u(2, 3.6))], [bas]) { demis += 1 }
    if Reperes.autreEtage([monter(surLui, signe * u(1.25, 1.85))], [bas]) { mezzanines += 1 }
  }
  verifier("étage : la pièce d'un autre étage ne se réunit pas", etages == 300, "\(etages) sur 300")
  verifier("étage : trois marches, un demi-niveau, un haut plafond restent réunis", marches == 0 && demis == 0, "\(marches) et \(demis) sur 300")
  verifier("étage : un demi-niveau au-dessus d'une pièce déjà là ne s'y écrase pas", mezzanines == 300, "\(mezzanines) sur 300")
  // Le séjour a laissé voir, en haut des marches, un bout de mur de l'étage.
  let avecBout = Reperes.Releve(repere: 1, trait: 1, murs: a.murs + monter(releve(1, x: 0, l: 1.5, p: 1, "n"), 2.7).murs, sols: a.sols)
  verifier("étage : un bout de mur vu en haut des marches ne fait pas un étage",
           Reperes.autreEtage([monter(releve(2, x: 0.2, l: 3.5, p: 2.8), 2.7)], [avecBout]))
  verifier("étage : rien à comparer, rien à dire", !Reperes.autreEtage([], [a]) && !Reperes.autreEtage([a], []))

  // MARK: La dérive d'ARKit, entre deux scans de même origine

  var (derives, tordus) = (0, 0)
  for _ in 0..<300 {
    let (l, p, v) = (u(3.5, 6), u(3, 5), u(2.8, 4))
    let un = releve(1, x: 0, l: l, p: p)
    let cote: (Float) -> Reperes.Releve = { t in releve(2, x: l + 0.12, l: v, p: p * 0.8, glisse: u(0, 0.08), tour: t) }
    if Reperes.defaut([un, cote(u(0.065, 0.09))], memeOrigine: true) == nil { derives += 1 }
    if Reperes.defaut([un, cote(u(0.11, 0.2))], memeOrigine: true) == nil { tordus += 1 }
  }
  verifier("réunion : même origine, quatre ou cinq degrés sont de la dérive", derives >= 270, "\(derives) sur 300")
  verifier("réunion : même origine, au-delà de six degrés rien ne passe", tordus == 0, "\(tordus) sur 300")

  // MARK: Le retour d'ARKit

  func fil(_ e: [(FilDuRetour.Etat, Double)], _ place: (Double) -> Float = { Float($0) * 0.3 }) -> (f: FilDuRetour, fin: Double) {
    var f = FilDuRetour(cause: "fond", absence: 12)
    for k in 0..<400 {
      let t = Double(k) / 10
      let s = e.last { $0.1 <= t }!.0
      if f.lire(s, place: s == .absent ? nil : SIMD3(place(t), 0, 0), t: t) { return (f, t) }
    }
    return (f, 40)
  }
  let (oui, quand) = fil([(.absent, 0), (.relocalise, 0.4), (.normal, 2.4)])
  let (non, _) = fil([(.relocalise, 0), (.demarre, 4), (.normal, 5)]) { $0 < 4 ? 3 : 0 }
  let (jamais, fin) = fil([(.relocalise, 0)])
  verifier("retour : retrouvé, ou reparti de zéro, et de combien l'origine a bougé",
           oui.retrouve && abs(quand - 5.4) < 0.15 && oui.saut < 0.1 && !non.retrouve && non.saut == 3 && !jamais.retrouve && abs(fin - 20) < 0.15,
           "\(oui.etats) \(quand) ; \(non.etats) \(non.saut) ; \(fin)")
}
