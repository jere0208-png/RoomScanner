/*
  LES RÈGLES DU RELIEF, DÉROULÉES SANS IPHONE — le vrai Swift de l'app
  (`RoomScanReliefRegle.swift`, `RoomScanLecture.swift`, `RoomScanAbords.swift`, `RoomScanMemoire.swift`,
  `RoomScanReperes.swift`, `RoomScanSecours.swift`,
  `RoomScanMaillage.swift`, `RoomScanPeinture.swift`), pas une copie.
  Lancé par le travail « SDK Apple (scan) », sur Linux.
*/
import Foundation
import simd

var rates = 0
func verifier(_ quoi: String, _ ok: Bool, _ detail: String = "") {
  if !ok { rates += 1 }
  print("\(ok ? "OK  " : "RATÉ") \(quoi)\(detail.isEmpty ? "" : " — \(detail)")")
}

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
var h = Hasard(e: 20261230)
func tire(_ p: Double) -> Bool { Double.random(in: 0..<1, using: &h) < p }

// ---------------------------------------------------------------- la règle

/// Une session d'ARKit simulée, avec un RoomPlan plus ou moins accommodant.
func enchainements(_ n: Int) {
  var interdits: [String: Int] = [:]
  var allumes = 0
  var calmes = 0
  var calmesAllumes = 0
  func faute(_ s: String) { interdits[s, default: 0] += 1 }
  for _ in 0..<n {
    let refus: String? = tire(0.1) ? "ios" : nil
    let roomPlanAllume = tire(0.15)
    let avare = tire(0.3)            // il se dit allumé, et ne rend aucune ancre
    let ecrase = tire(0.15)          // RoomPlan reprend sa configuration
    let sansProfondeur = tire(0.15)  // la profondeur ne vient pas toute seule
    let agite = tire(0.5)            // chaleur, suivi perdu, caméra lente
    var regle = RegleDuRelief(refus: refus)
    var notre = false
    var relief = false
    var panne = false
    var relances = 0
    for _ in 0..<Int.random(in: 1...4, using: &h) {
      regle.commencer(notre: notre)
      // RoomPlan relance la session : notre ajout y est encore, ou non.
      let garde = notre && tire(0.5)
      relief = roomPlanAllume || garde
      if !garde { notre = false }
      if tire(0.03) { regle.renoncer("plantage") }
      var profondeur = !sansProfondeur
      var basses = 0
      var retire = false
      var chaud = 0
      var rienVu = 0
      let duree = Int.random(in: 1...60, using: &h)
      for s in 1...duree {
        if agite, tire(0.05) { chaud = Int.random(in: 0...3, using: &h) }
        let lente = agite && tire(0.02)
        let memoire = agite && tire(0.05) ? 120 : 1500
        basses = memoire < RegleDuRelief.MEMOIRE_MIN ? basses + 1 : 0
        let suivi: RegleDuRelief.Suivi = s < 3 ? .demarre
          : (agite && tire(0.3) ? [.demarre, .limite, .relocalise].randomElement(using: &h)! : .normal)
        if ecrase, relief, !roomPlanAllume, tire(0.2) { relief = false }
        let lisible = s > 1 || tire(0.7)
        if relief, !notre { rienVu += 1 }
        let avant = regle.renonce
        let ordre = regle.battre(RegleDuRelief.Vu(
          lisible: lisible, relief: relief && lisible, profondeur: s < 2 ? nil : profondeur,
          suivi: suivi, chaleur: chaud, cameraLente: lente, memoire: memoire, ancres: relief && !avare ? 4 : 0))
        if refus != nil, ordre != .rien { faute("ordre malgré un refus") }
        if !lisible, ordre != .rien { faute("ordre sans configuration") }
        switch ordre {
        case .rien: break
        case .allumer:
          if chaud >= 2 { faute("allumé à chaud") }
          if basses > 0 { faute("allumé sans mémoire") }
          if avant != nil { faute("allumé après renoncement") }
          if roomPlanAllume, !avare { faute("rallumé par-dessus RoomPlan, qui rendait") }
          if roomPlanAllume, rienVu < RegleDuRelief.MUET_MAX { faute("rallumé trop tôt par-dessus RoomPlan") }
          if s < 2 { faute("demandé avant la première image") }
          rienVu = 0
          if retire { faute("clignote dans le passage") }
          relances += 1
          relief = true
          notre = true
          allumes += 1
        case .demanderLaProfondeur:
          if profondeur { faute("profondeur demandée alors qu'elle est là") }
          relances += 1
          profondeur = true
        case .retirer:
          if roomPlanAllume, !regle.insiste { faute("éteint le maillage de RoomPlan") }
          if retire { faute("retiré deux fois") }
          retire = true
          relief = roomPlanAllume
          notre = false
        }
        if relances > RegleDuRelief.RELANCES_MAX { faute("trop de relances dans le relevé") }
        if basses >= 2, lisible, relief, regle.parNous { faute("gardé sans mémoire") }
        if relief == false, lisible, ordre != .allumer, regle.pourquoi == nil, refus == nil {
          faute("éteint sans raison dite")
        }
      }
      if refus == nil, !agite, !ecrase, regle.renonce == nil, duree > 2 {
        calmes += 1
        if relief { calmesAllumes += 1 }
      }
      if tire(0.1) {
        // La session tombe, la même se reprend.
        if regle.parNous {
          regle.renoncer("panne")
          panne = true
        }
      }
    }
    if panne, regle.renonce == nil { faute("panne oubliée") }
  }
  verifier("\(n) enchaînements, aucun ordre interdit", interdits.isEmpty, "\(interdits)")
  verifier("sans incident, le relief finit allumé", calmesAllumes >= calmes * 98 / 100, "\(calmesAllumes) sur \(calmes)")
  verifier("et il a bien été allumé", allumes > n / 2, "\(allumes) fois")
}
enchainements(30_000)

do {
  var r = RegleDuRelief()
  r.commencer(notre: false)
  func vu(_ relief: Bool, _ s: RegleDuRelief.Suivi, chaleur: Int = 0, lente: Bool = false) -> RegleDuRelief.Vu {
    RegleDuRelief.Vu(lisible: true, relief: relief, profondeur: true, suivi: s, chaleur: chaleur, cameraLente: lente)
  }
  verifier("allumé à la première seconde", r.battre(vu(false, .demarre)) == .allumer)
  var retireA = 0
  for s in 1...30 where retireA == 0 { if r.battre(vu(true, .demarre)) == .retirer { retireA = s } }
  verifier("le suivi ne revient pas : retiré à 15 s", retireA == RegleDuRelief.SUIVI_MAX, "\(retireA) s")
  verifier("et dit pourquoi", r.pourquoi == "suivi" && r.renonce == "suivi")

  var m = RegleDuRelief()
  m.commencer(notre: false)
  _ = m.battre(vu(false, .demarre))
  _ = m.battre(vu(true, .normal))
  var touche = false
  for _ in 0..<60 { if m.battre(vu(true, .limite)) != .rien { touche = true } }
  verifier("une minute devant un mur blanc ne l'éteint pas", !touche)
  verifier("l'iPhone chauffe : retiré", m.battre(vu(true, .normal, chaleur: 2)) == .retirer)
  m.commencer(notre: false)
  verifier("refroidi, le passage suivant le rallume", m.battre(vu(false, .normal)) == .allumer)

  // Une pièce de plus, la main qui bouge : ni maillage ni profondeur avant qu'elle se pose ; éteindre, toujours.
  var p = RegleDuRelief()
  p.commencer(notre: false)
  func mouvant(_ relief: Bool, _ profondeur: Bool, _ occupe: Bool, chaleur: Int = 0) -> RegleDuRelief.Vu {
    var v = vu(relief, .normal, chaleur: chaleur)
    (v.profondeur, v.ancres, v.occupe) = (profondeur, 3, occupe)
    return v
  }
  var tot = false
  for _ in 0..<20 where p.battre(mouvant(false, false, true)) != .rien { tot = true }
  verifier("raccord : la main bouge, on ne relance pas", !tot && p.pourquoi == "raccord" && p.relances == 0)
  verifier("raccord : elle se pose, on allume", p.battre(mouvant(false, false, false)) == .allumer)
  for _ in 0..<20 where p.battre(mouvant(true, false, true)) != .rien { tot = true }
  verifier("raccord : la profondeur attend aussi", !tot && p.battre(mouvant(true, false, false)) == .demanderLaProfondeur)
  verifier("raccord : trop chaud, on éteint sans attendre", p.battre(mouvant(true, true, true, chaleur: 2)) == .retirer)
}

do {
  // Quatre pauses dont RoomPlan ne garde rien : trois relances, puis plus.
  var r = RegleDuRelief()
  var n = 0
  for _ in 0..<4 {
    r.commencer(notre: false)
    if r.battre(RegleDuRelief.Vu(lisible: true, relief: false, profondeur: true, suivi: .normal, chaleur: 0, cameraLente: false)) == .allumer { n += 1 }
  }
  verifier("trois relances pour tout le relevé, et la raison", n == 3 && r.pourquoi == "relances", "\(n), \(r.pourquoi ?? "-")")

  // Un appel de deux minutes juste après la relance : le suivi n'y est pour rien.
  var a = RegleDuRelief()
  a.commencer(notre: false)
  _ = a.battre(RegleDuRelief.Vu(lisible: true, relief: false, profondeur: false, suivi: .demarre, chaleur: 0, cameraLente: false))
  var ordres = 0
  for _ in 0..<120 where a.battre(RegleDuRelief.Vu(lisible: false, relief: true, profondeur: true, suivi: .demarre, chaleur: 0, cameraLente: false)) != .rien { ordres += 1 }
  let retour = a.battre(RegleDuRelief.Vu(lisible: true, relief: true, profondeur: true, suivi: .demarre, chaleur: 0, cameraLente: false))
  verifier("un appel ne donne aucun ordre, et n'éteint rien au retour", ordres == 0 && retour == .rien)
}

do {
  // La pause : dix minutes sur une table, l'iPhone chauffe à la troisième.
  func vu(_ relief: Bool, chaleur: Int = 0, lisible: Bool = true, memoire: Int = 1500, suivi: RegleDuRelief.Suivi = .limite) -> RegleDuRelief.Vu {
    RegleDuRelief.Vu(lisible: lisible, relief: relief, profondeur: true, suivi: suivi, chaleur: chaleur, cameraLente: false, memoire: memoire)
  }
  func enScan() -> RegleDuRelief {
    var r = RegleDuRelief()
    r.commencer(notre: false)
    _ = r.battre(vu(false, suivi: .normal))
    _ = r.battre(vu(true, suivi: .normal))
    return r
  }
  var p = enScan()
  var tot = 0
  for _ in 0..<36 where p.veiller(vu(true, suivi: .demarre)) != .rien { tot += 1 }
  verifier("en pause au frais, on ne touche à rien, même suivi perdu", tot == 0 && p.parNous)
  verifier("une session arrêtée ne reçoit pas d'ordre, même brûlante", p.veiller(vu(true, chaleur: 3, lisible: false)) == .rien)
  verifier("l'iPhone chauffe en pause : retiré", p.veiller(vu(true, chaleur: 2)) == .retirer && p.pourquoi == "chaleur")
  var allume = 0
  for _ in 0..<60 where p.veiller(vu(false)) != .rien { allume += 1 }
  verifier("refroidi, rien ne s'allume pendant la pause", allume == 0)
  p.commencer(notre: false)
  verifier("et la reprise le rallume", p.battre(vu(false, suivi: .normal)) == .allumer)
  var m = enScan()
  let un = m.veiller(vu(true, memoire: 120))
  verifier("la mémoire manque en pause : retiré au deuxième regard", un == .rien && m.veiller(vu(true, memoire: 120)) == .retirer)
  var r = RegleDuRelief()
  r.commencer(notre: false)
  _ = r.battre(vu(true, suivi: .normal))
  verifier("le maillage de RoomPlan reste à lui, en pause aussi", r.veiller(vu(true, chaleur: 3)) == .rien)
}

do {
  // LE SCAN DE DOUZE SECONDES : chaque panne possible donne SON mot, dès dix secondes.
  typealias Fil = ChronologieDuRelief
  /// `prend` : la session garde la demande. `reprise` : RoomPlan l'écrase à ce dixième-là.
  func scan(_ duree: Int = 100, depart: Bool = true, lisible: Bool = true, image: Bool = true, suivi: Int = 20,
            prend: Bool = true, reprise: (Int) -> Bool = { _ in false }, ancre: Int? = nil, perdueA: Int = .max,
            roomPlan: Bool = false, chaud: Bool = false, refus: String? = nil, fin: Bool = true) -> (String, Fil) {
    var regle = RegleDuRelief(refus: refus)
    var fil = Fil()
    var relief = roomPlan
    if depart {
      regle.commencer(notre: false)
      fil.partir()
    }
    for t in stride(from: 0, through: depart ? duree : -1, by: 2) {
      let la = image && t >= 4
      let n = relief && la && t >= (ancre ?? .max) && t < perdueA ? 5 : 0
      if reprise(t) { relief = false }
      if lisible { fil.lire(sorte: "ARWorldTrackingConfiguration", reglages: (relief: roomPlan ? 1 : 0, profondeur: true, carte: false)) }
      fil.regarder(Fil.Coup(relief: lisible ? relief : nil, image: la, normal: la && t >= suivi,
                            profondeur: la, maillage: n, plans: la && t > 30 ? 1 : 0), a: t)
      guard t % 10 == 0 else { continue }
      let ordre = regle.battre(RegleDuRelief.Vu(
        lisible: lisible, relief: relief, profondeur: la ? true : nil, suivi: la && t >= suivi ? .normal : .demarre,
        chaleur: chaud ? 2 : 0, cameraLente: false, memoire: 1500, ancres: n))
      if ordre == .allumer {
        relief = prend || roomPlan
        fil.demander(a: t, tenu: relief)
      }
    }
    let aLaFin = relief && duree >= (ancre ?? .max) && duree < perdueA && fin ? 5 : 0
    fil.finir(maillage: aLaFin, image: fin && image, a: depart ? duree : nil)
    return (fil.raison(pourquoi: regle.pourquoi, parNous: regle.parNous), fil)
  }
  let cas: [(String, String, String)] = [
    ("le maillage vient", "lu", scan(ancre: 35).0),
    ("RoomPlan ne dit jamais qu'il part", "depart", scan(depart: false).0),
    ("iOS 16", "ios", scan(refus: "ios").0),
    ("configuration illisible", "inconnue", scan(lisible: false).0),
    ("aucune image", "image", scan(image: false).0),
    ("déjà chaud", "chaleur", scan(chaud: true).0),
    ("ARKit n'applique jamais la demande", "refuse", scan(prend: false).0),
    ("RoomPlan la reprend à chaque fois", "ecrase", scan(reprise: { $0 % 10 == 6 }).0),
    ("RoomPlan la reprend au dernier moment", "repris", scan(98, reprise: { $0 == 96 }).0),
    ("le suivi ne vient pas", "sansSuivi", scan(suivi: 900).0),
    ("scan de cinq secondes", "court", scan(50).0),
    ("demandé, gardé, suivi bon, et rien", "muet", scan().0),
    ("vu, puis disparu", "perdu", scan(ancre: 35, perdueA: 80).0),
    ("plus d'image à la fin", "fin", scan(ancre: 35, fin: false).0),
    ("RoomPlan le dit allumé et le rend", "lu", scan(ancre: 35, roomPlan: true).0),
  ]
  for (quoi, attendu, eu) in cas { verifier("dix secondes, \(quoi) : « \(attendu) »", eu == attendu, eu) }
  verifier("chaque panne a un mot à elle", Set(cas.map { $0.1 }).count == cas.count - 1)
  let (motRP, filRP) = scan(120, roomPlan: true)
  verifier("RoomPlan le dit allumé et ne rend rien : on le demande quand même, en douze secondes",
           filRP.temps["demande"] != nil && motRP == "muet", "\(motRP), \(filRP.temps)")
  let f = scan(ancre: 35).1
  verifier("la profondeur venait avant notre geste, et cela se lit",
           f.temps["profondeurAvant"] != nil && (f.temps["demande"] ?? 0) > (f.temps["image"] ?? 99), "\(f.temps)")
  verifier("les reprises de RoomPlan sont comptées", scan(reprise: { $0 == 16 || $0 == 26 }).1.pertes == 2)
}

// --------------------------------------------------------------- la lecture

func bruit(_ e: Float) -> Float {
  let u = Float.random(in: 0.0001..<1, using: &h)
  let v = Float.random(in: 0..<1, using: &h)
  return (-2 * log(u)).squareRoot() * cos(2 * .pi * v) * e
}
/// Un repère tourné de `a` autour de la verticale, comme un vrai logement.
func repere(_ a: Float, _ c: SIMD3<Float>) -> simd_float4x4 {
  simd_float4x4(columns: (SIMD4(cos(a), 0, sin(a), 0), SIMD4(0, 1, 0, 0), SIMD4(-sin(a), 0, cos(a), 0), SIMD4(c.x, c.y, c.z, 1)))
}
let angle: Float = 0.6
let murT = repere(angle, SIMD3(3, 1.25, -2))
let mur = LectureDuRelief.Boite(transform: murT, dimensions: SIMD3(4, 2.5, 0))
func monde(_ t: simd_float4x4, _ u: Float, _ v: Float, _ w: Float) -> SIMD3<Float> {
  let p = t * SIMD4(u, v, w, 1)
  return SIMD3(p.x, p.y, p.z)
}
let baieT: simd_float4x4 = {
  let c = monde(murT, 0.5, -0.1, 0)
  return repere(angle, c)
}()
let baie = LectureDuRelief.Boite(transform: baieT, dimensions: SIMD3(1.2, 1.3, 0))
/// La caméra passe devant, du côté +w.
let chemin: [Float] = (0..<20).flatMap { k -> [Float] in
  let p = monde(murT, Float(k) * 0.15 - 1.5, 0, 1.8)
  return [p.x, p.z]
}
/// 350 points au mètre carré, un cinquième de trous, bruit d'un centimètre.
func balayer(_ sigma: Float, _ relief: (Float, Float) -> Float) -> [SIMD3<Float>] {
  var out: [SIMD3<Float>] = []
  for _ in 0..<Int(4 * 2.5 * 350) {
    let u = Float.random(in: -2..<2, using: &h)
    let v = Float.random(in: -1.25..<1.25, using: &h)
    if (Int((u + 5) / 0.3) * 7 + Int((v + 5) / 0.3) * 3) % 5 == 0 { continue }
    out.append(monde(murT, u, v, relief(u, v) + bruit(sigma)))
  }
  return out
}
func compter(_ m: [SIMD3<Float>], _ p: [SIMD3<Float>], meubles: [LectureDuRelief.Boite] = [], trajet: [Float] = chemin) -> [String: Any] {
  LectureDuRelief.comparer(maillage: m, profondeur: p, murs: [mur], baies: [baie], meubles: meubles, trajet: trajet)
}
func n(_ d: [String: Any], _ a: String, _ b: String? = nil) -> Int {
  guard let b = b else { return d[a] as? Int ?? -1 }
  return (d[a] as? [String: Any])?[b] as? Int ?? -1
}
/// Les avancées d'une matière au haut de la baie, en millimètres ; -999 : pas vu.
func avancees(_ d: [String: Any], _ matiere: String) -> [Int] {
  ((d["baies"] as? [[String: Any]])?.first?[matiere] as? [Any] ?? []).map { $0 as? Int ?? -999 }
}
/// Un coffre de 14 cm, haut de 25, juste au-dessus de la fenêtre.
let coffre = { (u: Float, v: Float) -> Float in abs(u - 0.5) < 0.6 && v > 0.55 && v < 0.80 ? 0.14 : 0 }
let plat = { (_: Float, _: Float) -> Float in 0 }

// Son tirage à elle : une épreuve de plus à la règle ne change pas ces nuages.
h = Hasard(e: 20261231)
do {
  let d = compter(balayer(0.01, plat), balayer(0.01, coffre))
  print(d)
  verifier("maillage aplati, profondeur qui voit : la différence se lit",
           n(d, "maillage", "relief") == 0 && n(d, "profondeur", "dessusDesBaies") >= 10)
  verifier("un mur est lu", n(d, "murs") == 1 && n(d, "carreaux") > 400)
  verifier("le bruit d'un mur plat reste sous 1 cm", (1...10).contains(n(d, "maillage", "bruit")))
}
do {
  // Quatre passages : un seul laissait des carreaux vides au hasard, et l'accord avec.
  let quatre = { (0..<4).flatMap { _ in balayer(0.01, coffre) } }
  let d = compter(quatre(), quatre())
  let moins = min(n(d, "maillage", "relief"), n(d, "profondeur", "relief"))
  verifier("les deux voient : elles s'accordent", moins >= 15 && n(d, "accord") * 10 >= moins * 9,
           "\(n(d, "accord")) sur \(moins)")
}
do {
  // La cote prise au mètre se retrouve, de 6 à 28 cm, même la fenêtre cadrée 20 cm trop haut.
  var pire: Float = 0
  var muets = 0
  var perdus = 0
  for cm in [6, 8, 10, 14, 18, 20, 21, 25, 28] {
    let s = Float(cm) / 100
    let p = balayer(0.01) { u, v in abs(u - 0.5) < 0.65 && v > 0.55 && v < 0.80 ? s : 0 }
    let d = compter(p, p)
    if cm >= 8, n(d, "maillage", "dessusDesBaies") < 8 { muets += 1 }
    let a = avancees(d, "profondeur")
    // Le haut de la baie est à la tranche 6 : le coffre remplit 6 à 10.
    if a.count == 18 { for k in 7...9 where a[k] != -999 { pire = max(pire, abs(Float(a[k]) / 1000 - s)) } } else { perdus += 1 }
    let haute = LectureDuRelief.Boite(transform: repere(angle, monde(murT, 0.5, 0, 0)), dimensions: SIMD3(1.2, 1.5, 0))
    let h = LectureDuRelief.comparer(maillage: p, profondeur: p, murs: [mur], baies: [haute], meubles: [], trajet: chemin)
    let b = avancees(h, "maillage").filter { $0 > Int(s * 1000) - 30 && $0 < Int(s * 1000) + 30 }
    if b.count < 3 || (cm >= 8 && n(h, "maillage", "dessusDesBaies") < 8) { perdus += 1 }
  }
  verifier("coffres de 8 à 28 cm : aucun ne compte zéro", muets == 0, "\(muets) muets")
  verifier("leur avancée se lit à 2 cm près", pire < 0.02, "pire \(pire)")
  verifier("fenêtre cadrée 20 cm trop haut : l'avancée se lit encore", perdus == 0, "\(perdus) perdus")
}
do {
  var inventes = 0
  for _ in 0..<100 {
    // Dérive : tout le mur glisse de 4 cm, sans relief.
    let d = compter(balayer(0.012, plat), balayer(0.012) { _, _ in 0.04 })
    if n(d, "maillage", "relief") > 0 || n(d, "profondeur", "relief") > 0 { inventes += 1 }
  }
  verifier("100 murs nus, avec bruit et dérive : aucun relief", inventes == 0, "\(inventes)")
}
do {
  // Une commode que RoomPlan connaît, à 15 cm du mur, n'est pas un relief.
  let meuble = LectureDuRelief.Boite(transform: repere(angle, monde(murT, -1.2, -0.75, 0.1)), dimensions: SIMD3(0.9, 1, 0.2))
  let d = compter(balayer(0.01) { u, v in abs(u + 1.2) < 0.45 && v < -0.25 ? 0.15 : 0 }, [], meubles: [meuble])
  verifier("un meuble connu ne compte pas", n(d, "maillage", "relief") == 0)
  verifier("sans profondeur, rien n'est vu", n(d, "profondeur", "vus") == 0)
}
do {
  let d = compter(balayer(0.01, coffre), balayer(0.01, coffre), trajet: [])
  verifier("sans chemin, on ne devine pas le côté", n(d, "murs") == 0 && n(d, "mursNonOrientes") == 1)
}
do {
  var pts: [SIMD3<Float>] = []
  LectureDuRelief.remplir(SIMD3(0, 0, 0), SIMD3(1, 0, 0), SIMD3(0, 1, 0), dans: &pts)
  let dedans = pts.allSatisfy { $0.x >= 0 && $0.y >= 0 && $0.x + $0.y <= 1.0001 }
  verifier("un grand triangle se remplit, sans déborder", pts.count > 600 && dedans, "\(pts.count) points")
}
do {
  // Vingt murs, un million et demi de points : le temps ajouté à « Terminer ».
  let gros = (0..<1_500_000).map { _ in monde(murT, Float.random(in: -8..<8, using: &h), Float.random(in: -1.2..<1.2, using: &h), Float.random(in: -4..<0.3, using: &h)) }
  let t = Date()
  _ = LectureDuRelief.comparer(maillage: gros, profondeur: Array(gros.prefix(250_000)),
                               murs: Array(repeating: mur, count: 20), baies: [baie], meubles: [], trajet: chemin)
  let ms = Date().timeIntervalSince(t) * 1000
  verifier("le pire logement se compare en moins d'une seconde (Linux)", ms < 1000, "\(Int(ms)) ms")
}

lesReperes()
lesPassagesGardes()
lesAbords()
laPoseLue()
lAllure()
leDessusDUnMur()
lesPhotosDeMur()
laCopieDeSecours()
lHabillage()
laPeintureDuMur()
lesDessus()

print(rates == 0 ? "TOUT EST JUSTE" : "\(rates) RATÉS")
exit(rates == 0 ? 0 : 1)
