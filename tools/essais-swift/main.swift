/*
  LES RÈGLES DU RELIEF, DÉROULÉES SANS IPHONE — le vrai Swift de l'app
  (`RoomScanReliefRegle.swift`, `RoomScanLecture.swift`), pas une copie.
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
    let ecrase = tire(0.15)          // RoomPlan reprend sa configuration
    let sansProfondeur = tire(0.15)  // la profondeur ne vient pas toute seule
    let agite = tire(0.5)            // chaleur, suivi perdu, caméra lente
    var regle = RegleDuRelief(refus: refus)
    var notre = false
    var relief = false
    var panne = false
    for _ in 0..<Int.random(in: 1...4, using: &h) {
      regle.commencer(notre: notre)
      // RoomPlan relance la session : notre ajout y est encore, ou non.
      let garde = notre && tire(0.5)
      relief = roomPlanAllume || garde
      if !garde { notre = false }
      if tire(0.03) { regle.renoncer("plantage") }
      var profondeur = !sansProfondeur
      var relances = 0
      var retire = false
      var chaud = 0
      for s in 1...Int.random(in: 1...60, using: &h) {
        if agite, tire(0.05) { chaud = Int.random(in: 0...3, using: &h) }
        let lente = agite && tire(0.02)
        let suivi: RegleDuRelief.Suivi = s < 3 ? .demarre
          : (agite && tire(0.3) ? [.demarre, .limite, .relocalise].randomElement(using: &h)! : .normal)
        if ecrase, relief, !roomPlanAllume, tire(0.2) { relief = false }
        let lisible = s > 1 || tire(0.7)
        let avant = regle.renonce
        let ordre = regle.battre(RegleDuRelief.Vu(
          lisible: lisible, relief: relief && lisible, profondeur: s < 2 ? nil : profondeur,
          suivi: suivi, chaleur: chaud, cameraLente: lente))
        if refus != nil, ordre != .rien { faute("ordre malgré un refus") }
        if !lisible, ordre != .rien { faute("ordre sans configuration") }
        switch ordre {
        case .rien: break
        case .allumer:
          if chaud >= 2 { faute("allumé à chaud") }
          if avant != nil { faute("allumé après renoncement") }
          if roomPlanAllume { faute("rallumé par-dessus RoomPlan") }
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
          if roomPlanAllume { faute("éteint le maillage de RoomPlan") }
          if retire { faute("retiré deux fois") }
          retire = true
          relief = false
          notre = false
        }
        if relances > RegleDuRelief.RELANCES_MAX { faute("trop de relances") }
        if relief == false, lisible, ordre != .allumer, regle.pourquoi == nil, refus == nil {
          faute("éteint sans raison dite")
        }
      }
      if refus == nil, !agite, !ecrase, regle.renonce == nil {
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
/// Un coffre de 14 cm, haut de 25, juste au-dessus de la fenêtre.
let coffre = { (u: Float, v: Float) -> Float in abs(u - 0.5) < 0.6 && v > 0.55 && v < 0.80 ? 0.14 : 0 }
let plat = { (_: Float, _: Float) -> Float in 0 }

do {
  let d = compter(balayer(0.01, plat), balayer(0.01, coffre))
  print(d)
  verifier("maillage aplati, profondeur qui voit : la différence se lit",
           n(d, "maillage", "relief") == 0 && n(d, "profondeur", "dessusDesBaies") >= 10)
  verifier("un mur est lu", n(d, "murs") == 1 && n(d, "carreaux") > 400)
  verifier("le bruit d'un mur plat reste sous 1 cm", (1...10).contains(n(d, "maillage", "bruit")))
}
do {
  let d = compter(balayer(0.01, coffre), balayer(0.01, coffre))
  verifier("les deux voient : elles s'accordent", n(d, "accord") >= 10, "\(n(d, "accord"))")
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
  var nuage = NuageDeProfondeur()
  for _ in 0..<5 { nuage.ajouter(SIMD3(1.234, 0.5, -2.001)) }
  nuage.ajouter(SIMD3(3, 1, 1))
  nuage.ajouter(SIMD3(.nan, 1, 1))
  let p = nuage.points()
  verifier("un grain vu une fois ne sort pas", p.count == 1 && simd_distance(p[0], SIMD3(1.234, 0.5, -2.001)) < 0.001)
  for i in 0..<300_000 { nuage.ajouter(SIMD3(Float(i % 1000) * 0.03, Float(i / 1000) * 0.03, 0)) }
  verifier("la mémoire est bornée", nuage.compte <= NuageDeProfondeur.PLAFOND, "\(nuage.compte)")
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

print(rates == 0 ? "TOUT EST JUSTE" : "\(rates) RATÉS")
exit(rates == 0 ? 0 : 1)
