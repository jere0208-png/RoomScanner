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
