/*
  LA PIÈCE S'ALLUME — la vraie règle de l'app (`RoomScanHabillageRegle.swift`),
  avec une pièce, une caméra et un RoomPlan inventés : il pose, retire, renomme.
*/
import Foundation
import simd

private typealias P = SIMD3<Float>

/// L'iPhone tenu droit : 393 × 852, 60 degrés de haut en bas. Le lacet tourne vers la gauche.
private func oeil(_ x: Float, _ z: Float, lacet: Float = 0, tangage: Float = 0, y: Float = 1.5) -> OeilDuScan {
  let (cl, sl, ct, st) = (cos(lacet), sin(lacet), cos(tangage), sin(tangage))
  let droite = P(cl, 0, -sl)
  let avant = P(-sl * ct, st, -cl * ct)
  let arriere = P(0, 0, 0) - avant
  let haut = P(arriere.y * droite.z - arriere.z * droite.y, arriere.z * droite.x - arriere.x * droite.z,
               arriere.x * droite.y - arriere.y * droite.x)
  let pose = simd_float4x4(columns: (SIMD4(droite, 0), SIMD4(haut, 0), SIMD4(arriere, 0), SIMD4(x, y, z, 1)))
  let f: Float = 1 / tan(.pi / 6)
  let (n, l): (Float, Float) = (0.01, 100)
  let projection = simd_float4x4(columns: (
    SIMD4(f * 852 / 393, 0, 0, 0), SIMD4(0, f, 0, 0), SIMD4(0, 0, (l + n) / (n - l), -1), SIMD4(0, 0, 2 * l * n / (n - l), 0)))
  return OeilDuScan(projection: projection, vue: pose.inverse, position: P(x, y, z), largeur: 393, hauteur: 852)
}

/// Une surface à plat ; `tour` : l'angle de son axe au sol.
private func forme(_ id: String, _ g: FormeDuScan.Genre, _ c: P, _ taille: P, tour: Float = 0, nom: String? = nil) -> FormeDuScan {
  let pose = simd_float4x4(columns: (
    SIMD4(cos(tour), 0, -sin(tour), 0), SIMD4(0, 1, 0, 0), SIMD4(sin(tour), 0, cos(tour), 0), SIMD4(c, 1)))
  return FormeDuScan(id: id, genre: g, nom: nom, pose: pose, taille: taille)
}

/// Quatre mètres sur cinq, une fenêtre en face, une porte à droite, un canapé et un lit.
private func piece(_ suffixe: String = "") -> [FormeDuScan] {
  let d = Float.pi / 2
  return [
    forme("nord" + suffixe, .mur, P(0, 1.25, -2.5), P(4, 2.5, 0)),
    forme("est" + suffixe, .mur, P(2, 1.25, 0), P(5, 2.5, 0), tour: d),
    forme("sud" + suffixe, .mur, P(0, 1.25, 2.5), P(4, 2.5, 0), tour: 2 * d),
    forme("ouest" + suffixe, .mur, P(-2, 1.25, 0), P(5, 2.5, 0), tour: -d),
    forme("fenetre" + suffixe, .fenetre, P(0, 1.5, -2.5), P(1.4, 1.2, 0)),
    forme("porte" + suffixe, .porte, P(2, 1, 1), P(0.8, 2, 0), tour: d),
    forme("canape" + suffixe, .meuble, P(-1.5, 0.4, 0), P(2, 0.8, 0.9), tour: -d, nom: "Canapé"),
    forme("lit" + suffixe, .meuble, P(0, 0.3, 1.6), P(1.4, 0.6, 1.8), nom: "Lit"),
  ]
}

private func pres(_ a: SIMD2<Float>, _ b: SIMD2<Float>, _ t: Float = 0.5) -> Bool { simd_length(a - b) < t }

func lHabillage() {
  laProjection()
  lesFormes()
  lAllumage()
  leRetrait()
  lesEndroits()
  leLecteur()
}

private func laProjection() {
  let o = oeil(0, 0)
  let milieu = o.point(P(0, 1.5, -2)) ?? .zero
  let droite = o.point(P(0.3, 1.5, -2)) ?? .zero
  let haut = o.point(P(0, 1.8, -2)) ?? .zero
  verifier("habillage : le point visé tombe au milieu, la droite à droite, le haut en haut",
           pres(milieu, SIMD2(196.5, 426)) && droite.x > 230 && haut.y < 330, "\(milieu) \(droite) \(haut)")
  verifier("habillage : derrière l'objectif, aucun point", o.point(P(0, 1.5, 1)) == nil)

  // Le mur de cinq mètres, l'œil au milieu : un bout est dans le dos.
  let (a, b) = (P(2, 2.5, -2.5), P(2, 2.5, 2.5))
  let o2 = oeil(0, 0, lacet: -0.9)
  var ecart: Float = 0
  if let t = o2.trait(a, b) {
    // Chaque point visible de l'arête est sur le trait rendu.
    for k in 0...100 {
      guard let q = o2.point(a + (b - a) * (Float(k) / 100)), o2.dedans(q) else { continue }
      let d = t.b - t.a
      let u = max(0, min(1, ((q - t.a) * d).sum() / (d * d).sum()))
      ecart = max(ecart, simd_length(q - (t.a + d * u)))
    }
  } else { ecart = 999 }
  verifier("habillage : l'arête qui passe dans le dos se coupe, et reste sur le mur", ecart < 0.5, "\(ecart) points")

  // Mille regards : ce qui est rendu tient toujours au bord de l'écran, et la face colle aux points.
  var h = SystemRandomNumberGenerator()
  var (loin, decolle, retournes, coupes): (Int, Int, Int, Int) = (0, 0, 0, 0)
  for _ in 0..<1000 {
    let o = oeil(.random(in: -1.8...1.8, using: &h), .random(in: -2.3...2.3, using: &h),
                 lacet: .random(in: -3.14...3.14, using: &h), tangage: .random(in: -0.8...0.6, using: &h))
    for f in piece() {
      let d = f.dessin(vuDe: o.position)
      for (p, q) in d.aretes {
        guard let t = o.trait(p, q) else { continue }
        for s in [t.a, t.b] where s.x < -41 || s.y < -41 || s.x > 434 || s.y > 893 || !s.x.isFinite || !s.y.isFinite { loin += 1 }
      }
      for face in d.faces {
        guard let plan = o.plan(face) else { continue }
        let coins = [SIMD2<Float>(0, 0), SIMD2(1, 0), SIMD2(0, 1), SIMD2(1, 1)]
        if coins.contains(where: { (plan.o + plan.x * $0.x + plan.y * $0.y).z <= 0 }) { retournes += 1 }
        let entiere = coins.allSatisfy { o.point(face.o + face.u * $0.x + face.v * $0.y) != nil }
        if entiere {
          for c in coins {
            let vrai = o.point(face.o + face.u * c.x + face.v * c.y)!
            if simd_length(vrai - plan.place(c.x, c.y)) > max(1, simd_length(vrai) / 500) { decolle += 1 }
          }
        } else { coupes += 1 }
      }
    }
  }
  verifier("habillage : mille regards, aucun trait ne part au loin", loin == 0, "\(loin)")
  verifier("habillage : la face colle à son mur, et ne se retourne jamais", decolle == 0 && retournes == 0 && coupes > 300,
           "\(decolle) décollées, \(retournes) retournées, \(coupes) coupées")
}

private func lesFormes() {
  let boite = forme("b", .meuble, P(0, 0.5, -2), P(1, 1, 0.6))
  let d = boite.dessin(vuDe: P(1.5, 1.8, 0))
  verifier("habillage : un meuble montre trois faces et neuf arêtes", d.faces.count == 3 && d.aretes.count == 9, "\(d.faces.count) \(d.aretes.count)")
  let face = boite.dessin(vuDe: P(0, 0.5, 0))
  verifier("habillage : de face, une face et quatre arêtes", face.faces.count == 1 && face.aretes.count == 4)
  let coffre = forme("c", .coffre, P(0, 2.3, -2.3), P(1.6, 0.3, 0.25))
  verifier("habillage : un coffre montre son dessous", coffre.dessin(vuDe: P(0, 1.5, 0)).faces.count == 2)
  let mur = piece()[0]
  var moitie = mur
  moitie.pose.columns.3.x = 1
  moitie.taille.x = 2
  verifier("habillage : la moitié d'un mur déjà vu est ce mur ; celui d'en face, non",
           mur.memePlace(moitie) && !mur.memePlace(piece()[2]) && !mur.memePlace(piece()[1]))
}

private func lAllumage() {
  // Un tour sur soi en vingt secondes, deux lectures par seconde, RoomPlan qui découvre ce qu'on regarde.
  func tour(_ a: inout AllumageDuScan, depart: Double, suffixe: String = "", phrase: (Double) -> Bool = { _ in false })
    -> (vus: [String], vagues: [(t: Double, v: AllumageDuScan.Vague)], etiquettes: Int, absents: Int) {
    var trouves = Set<String>()
    var allumes: [String] = []
    var vagues: [(t: Double, v: AllumageDuScan.Vague)] = []
    var (deux, absents) = (0, 0)
    for k in 0..<48 {
      let t = depart + Double(k) * 0.5
      let o = oeil(0, 0, lacet: Float(k) * .pi / 20, tangage: -0.15)
      for f in piece(suffixe) where f.part(o) >= 0.2 { trouves.insert(f.id) }
      let connus = piece(suffixe).filter { trouves.contains($0.id) }
      if let v = a.lire(connus, oeil: o, phrase: phrase(t), t: t) {
        vagues.append((t, v))
        allumes += v.ids
        absents += v.ids.filter { id in !piece(suffixe).contains { $0.id == id && $0.part(o) >= 0.11 } }.count
      }
      for i in 0..<30 where a.eclats(t + Double(i) / 60, calme: false).filter({ $0.forme.nom != nil && a.etiquette(t)?.id == $0.forme.id }).count > 1 { deux += 1 }
    }
    return (allumes, vagues, deux, absents)
  }
  var a = AllumageDuScan()
  let r = tour(&a, depart: 0)
  verifier("habillage : la pièce entière s'allume, chaque chose une fois, et sous les yeux",
           r.vus.count == 8 && Set(r.vus).count == 8 && r.absents == 0, "\(r.vus), \(r.absents) hors de l'image")
  let ecarts = zip(r.vagues.filter { $0.v.vibre }, r.vagues.filter { $0.v.vibre }.dropFirst()).map { $1.t - $0.t }
  verifier("habillage : ce qui arrive ensemble ne vibre qu'une fois, jamais en rafale",
           !ecarts.isEmpty && ecarts.allSatisfy { $0 >= 1 }, "\(r.vagues.count) vagues, écarts \(ecarts)")
  var ensemble = AllumageDuScan()
  let deuxla = [piece()[0], piece()[4]]
  _ = ensemble.lire(deuxla, oeil: oeil(0, 1), phrase: false, t: 0)
  let v2 = ensemble.lire(deuxla, oeil: oeil(0, 1), phrase: false, t: 0.5)
  verifier("habillage : le mur et sa fenêtre, trouvés ensemble, une vague et une vibration ; la fenêtre d'abord",
           v2?.ids == ["fenetre", "nord"] && v2?.vibre == true && ensemble.vibrations == 1 && v2?.mots == "Fenêtre", "\(String(describing: v2))")
  verifier("habillage : les deux noms sont dits, un à la fois",
           Set(r.vagues.compactMap { $0.v.nom }) == ["Canapé", "Lit"] && r.etiquettes == 0)

  // Après une pause, RoomPlan renomme tout ; la pièce est la même.
  let r2 = tour(&a, depart: 60, suffixe: "-2")
  verifier("habillage : renommée, la pièce ne se rallume pas", r2.vus.isEmpty, "\(r2.vus)")

  // Un mur aperçu une fois, retiré à la lecture suivante.
  var b = AllumageDuScan()
  let o = oeil(0, 0)
  let premiere = b.lire([piece()[0]], oeil: o, phrase: false, t: 0)
  _ = b.lire([], oeil: o, phrase: false, t: 0.5)
  _ = b.lire([], oeil: o, phrase: false, t: 1)
  _ = b.lire([], oeil: o, phrase: false, t: 1.5)
  verifier("habillage : un aperçu sans suite ne s'allume jamais", premiere == nil && b.total == 0 && !b.actif(1))

  // Dans le dos : il attend, puis passe pour vu.
  var c = AllumageDuScan()
  let dos = [piece()[2]]
  let muet = (0..<30).allSatisfy { c.lire(dos, oeil: o, phrase: false, t: Double($0) * 0.5) == nil }
  let apres = (30..<34).allSatisfy { c.lire(dos, oeil: oeil(0, 0, lacet: .pi), phrase: false, t: Double($0) * 0.5) == nil }
  verifier("habillage : rien ne s'allume dans le dos, ni bien plus tard", muet && apres)

  // Apple parle : pas d'étiquette. La lumière, elle, ne dit rien, elle passe.
  var d = AllumageDuScan()
  let face = oeil(1, 0, lacet: .pi / 2, tangage: -0.3)
  let deux = [piece()[3], piece()[6]]
  var noms: [String?] = []
  for k in 0..<10 { if let v = d.lire(deux, oeil: face, phrase: k < 8, t: Double(k) * 0.5) { noms.append(v.nom) } }
  verifier("habillage : aucun nom pendant une phrase d'Apple, le nom juste après", noms == [nil, "Canapé"], "\(noms)")

  // Ce qui est dans une cuisine et un séjour porte son nom ; une chaise, non.
  func nomme(_ c: String, _ h: Float = 0.8, eau: Bool = false) -> String? { FormeDuScan.nomDuMeuble(c, hauteur: h, eau: eau) }
  let dits = [nomme("bed"), nomme("television"), nomme("table", 0.45), nomme("table", 0.75), nomme("refrigerator"), nomme("washerDryer"),
              nomme("dishwasher"), nomme("stove"), nomme("oven"), nomme("storage"), nomme("toilet"), nomme("sink"), nomme("sink", eau: true), nomme("chair")]
  verifier("habillage : chaque meuble porte le nom qu'il aura au plan",
           dits == ["Lit", "Télévision", "Table basse", "Table", "Réfrigérateur", "Lave-linge", "Lave-vaisselle", "Plaque de cuisson", "Four", "Rangement", "WC", "Évier", "Lavabo", nil], "\(dits)")

  // Trois meubles nommés d'un coup : on n'attend pas son tour jusqu'à ce que l'utilisateur soit parti.
  var f = AllumageDuScan()
  let trio = [forme("a", .meuble, P(-1, 0.5, -2), P(0.6, 0.9, 0.6), nom: "Four"), forme("b", .meuble, P(0, 0.5, -2), P(0.6, 0.9, 0.6), nom: "Table"),
              forme("c", .meuble, P(1, 0.5, -2), P(0.6, 0.9, 0.6), nom: "Canapé")]
  var quand: [String: Double] = [:]
  for k in 0..<24 {
    let t = Double(k) * 0.5
    if let v = f.lire(trio, oeil: oeil(0, 2.5, tangage: -0.2), phrase: false, t: t) { for i in v.ids { quand[i] = t } }
  }
  verifier("habillage : trois meubles d'un coup, tous allumés en six secondes, deux nommés", quand.count == 3 && quand.values.allSatisfy { $0 <= 6 } && f.etiquettes == 2, "\(quand) \(f.etiquettes)")

  // Une lueur, de sa naissance à sa fin.
  var e = AllumageDuScan()
  _ = e.lire([piece()[0]], oeil: o, phrase: false, t: 0)
  _ = e.lire([piece()[0]], oeil: o, phrase: false, t: 0.5)
  func brille(_ t: Double, calme: Bool = false) -> AllumageDuScan.Eclat? { e.eclats(t, calme: calme).first }
  let fin = 0.5 + AllumageDuScan.MONTEE + AllumageDuScan.TENUE + AllumageDuScan.RETOUR
  var saut: Float = 0
  var avant: Float = 0
  for i in 0...180 {
    let f = brille(0.5 + Double(i) / 60)?.force ?? 0
    saut = max(saut, abs(f - avant))
    avant = f
  }
  verifier("habillage : bleu plein, puis blanc, puis rien",
           (brille(1.0)?.force ?? 0) > 0.99 && brille(1.0)?.blanc == 0 && (brille(fin - 0.35)?.blanc ?? 0) == 1
             && brille(fin) == nil && !e.actif(fin) && e.actif(fin - 0.01))
  verifier("habillage : sans à-coup d'une image à l'autre", saut < 0.13, "\(saut)")
  verifier("habillage : « Réduire les animations », le trait ne court pas",
           brille(0.51, calme: true)?.trace == 1 && (brille(0.51)?.trace ?? 1) < 0.1)

  // L'étiquette reste entre les boutons et la maquette, même quand l'objet sort de l'image.
  let place = PlaceDeLEtiquette(largeur: 393, haut: 170, bas: 600)
  let coin = place.centre(ancre: SIMD2(-300, 20), pastille: 180)
  let bien = place.centre(ancre: SIMD2(200, 400), pastille: 180)
  verifier("habillage : l'étiquette ne sort pas, et ne couvre pas les boutons",
           coin == SIMD2(106, 170) && bien == SIMD2(200, 338)
             && !place.fil(ancre: SIMD2(-300, 20), centre: coin, pastille: 180) && place.fil(ancre: SIMD2(200, 400), centre: bien, pastille: 180))

  // La maquette d'Apple, à sa taille maximale : ni la pastille, ni son fil, où que soit ce qu'elle nomme.
  var dessous: [String] = []
  for (l, h, mh, mb) in [(Float(375), Float(812), Float(50), Float(34)), (390, 844, 47, 34), (393, 852, 59, 34), (402, 874, 62, 34), (430, 932, 59, 34)] {
    let ou = PlaceDeLEtiquette(largeur: l, hauteur: h, margeHaut: mh, margeBas: mb)
    let m = PlaceDeLEtiquette.MAQUETTE
    let (gauche, droite, sommet) = (l / 2 - m.x / 2, l / 2 + m.x / 2, h - mb - m.y)
    for x in stride(from: Float(-200), through: l + 200, by: 23) {
      for y in stride(from: Float(-200), through: h + 200, by: 19) {
        for p in [Float(110), 220] {
          let a = SIMD2<Float>(x, y)
          let c = ou.centre(ancre: a, pastille: p)
          if c.y + 19 > sommet { dessous.append("pastille \(l) \(a)") }
          if ou.fil(ancre: a, centre: c, pastille: p), x + 4.5 > gauche, x - 4.5 < droite, y + 4.5 > sommet { dessous.append("fil \(l) \(a)") }
        }
      }
    }
  }
  verifier("habillage : ni l'étiquette ni son fil ne passent sur la maquette d'Apple", dessous.isEmpty, "\(dessous.count) fois, \(dessous.prefix(2))")

  // Le canapé est derrière nous, et sa pastille l'a suivi hors de l'image.
  var seul = AllumageDuScan()
  let canape = [piece()[6]]
  for k in 0..<5 { _ = seul.lire(canape, oeil: oeil(0, 0, lacet: .pi / 2, tangage: -0.5), phrase: false, t: Double(k) * 0.5) }
  let nommee = seul.etiquette(2.5)
  verifier("habillage : le nom s'efface dès que ce qu'il nomme n'est plus dans l'image",
           nommee?.visible(oeil(0, 0, lacet: .pi / 2, tangage: -0.5)) == true
             && nommee?.visible(oeil(0, 0, lacet: 0)) == false && nommee?.visible(oeil(0, 0, lacet: -.pi / 2)) == false, "\(nommee?.nom ?? "aucun nom")")

  // Un logement de soixante murs et cent meubles, lu deux fois par seconde pendant dix minutes.
  var g = AllumageDuScan()
  var grand: [FormeDuScan] = []
  for k in 0..<20 { grand += piece("-\(k)").map { f in var f = f; f.pose.columns.3.x += Float(k) * 5; return f } }
  let t0 = Date()
  for k in 0..<1200 { _ = g.lire(grand, oeil: oeil(Float(k % 100), 0, lacet: Float(k)), phrase: false, t: Double(k) * 0.5) }
  let ms = Date().timeIntervalSince(t0) * 1000 / 1200
  verifier("habillage : un grand logement se lit en moins de deux millièmes de seconde (Linux)", ms < 2, "\(ms) ms")
}

private func leRetrait() {
  var bon = RetraitDeLHabillage()
  let garde = (0..<600).allSatisfy { !bon.seconde(images: $0 % 20 == 0 ? 12 : 58, dessine: $0 % 3 == 0, cameraLente: false) }
  verifier("habillage : une seconde lente de temps en temps ne le retire pas", garde && bon.pourquoi == nil)
  let n = bon.enNombres()
  verifier("habillage : la cadence se compte avec et sans lui",
           n["secondesAvec"] as? Int == 200 && n["secondesSans"] as? Int == 400 && n["imagesAvec"] as? Int == 58 && n["retire"] == nil, "\(n)")
  var lent = RetraitDeLHabillage()
  var quand = -1
  var fois = 0
  for k in 0..<60 where lent.seconde(images: k < 10 ? 60 : 17, dessine: true, cameraLente: false) {
    quand = k
    fois += 1
  }
  verifier("habillage : trois secondes lentes le retirent, une fois, pour de bon",
           quand == 12 && fois == 1 && lent.enNombres()["retire"] as? String == "ecran" && lent.enNombres()["retireA"] as? Int == 13, "\(quand)")
  var camera = RetraitDeLHabillage()
  verifier("habillage : la caméra qui ralentit le retire aussitôt",
           camera.seconde(images: 60, dessine: true, cameraLente: true) && camera.pourquoi == "camera")

  // Il ne dessine que par moments : deux secondes toutes les cinq. `avec` et `sans` : ce que l'écran tient.
  func retire(avec: Int, sans: Int, _ chaleur: (Int) -> Int = { _ in 0 }) -> (String?, Int?) {
    var r = RetraitDeLHabillage()
    for k in 0..<60 { _ = r.seconde(images: k % 5 < 3 ? sans : avec, dessine: k % 5 >= 3, cameraLente: false, chaleur: chaleur(k)) }
    return (r.pourquoi, r.a)
  }
  let (tombe, garde1, garde2) = (retire(avec: 34, sans: 60), retire(avec: 52, sans: 60), retire(avec: 28, sans: 30))
  verifier("habillage : soixante images qui tombent à trente-quatre avec lui, il se retire ; cinquante-deux, ou un écran lent sans lui aussi, il reste",
           tombe.0 == "couche" && (tombe.1 ?? 99) <= 15 && garde1.0 == nil && garde2.0 == nil, "\(tombe) \(garde1) \(garde2)")
  let chaud = retire(avec: 60, sans: 60) { $0 >= 20 ? 2 : 1 }
  let tiede = retire(avec: 60, sans: 60) { _ in 1 }
  verifier("habillage : l'iPhone chaud le retire aussitôt ; tiède, non", chaud.0 == "chaleur" && chaud.1 == 21 && tiede.0 == nil, "\(chaud) \(tiede)")

  // L'app s'arrête net.
  var f = FiletDeLHabillage()
  let premier = f.partir(version: "12")
  f.dessine()
  // … arrêt net, relance :
  let apres = f.partir(version: "12")
  f.arret()
  let redonne = f.partir(version: "12")
  f.dessine()
  let deuxieme = f.partir(version: "12")
  let troisieme = f.partir(version: "12")
  let neuve = f.partir(version: "13")
  verifier("habillage : après un arrêt net, le relevé suivant part sans lui ; après deux, tous, jusqu'à la prochaine version",
           premier && !apres && redonne && !deuxieme && !troisieme && neuve, "\(premier) \(apres) \(redonne) \(deuxieme) \(troisieme) \(neuve)")
  var g = FiletDeLHabillage()
  _ = g.partir(version: "12")
  g.dessine()
  _ = g.partir(version: "12")
  _ = g.partir(version: "12")
  g.dessine()
  g.reussi()
  _ = g.partir(version: "12")
  g.dessine()
  _ = g.partir(version: "12")
  verifier("habillage : un relevé mené au bout efface l'arrêt d'avant", g.partir(version: "12"), "\(g)")

  // Des nombres qui n'en sont pas.
  var folle = piece()[0]
  folle.pose.columns.3.x = .nan
  var plate = piece()[0]
  plate.taille.y = .infinity
  let casse = oeil(0, 0, lacet: .nan)
  verifier("habillage : une forme ou une caméra abîmée ne se dessine pas",
           !folle.juste && !plate.juste && !casse.juste && piece().allSatisfy { $0.juste } && oeil(0, 0).juste)
}

// MARK: - Les quatre coins

/// La profondeur que verrait le LiDAR dans la pièce de quatre mètres sur cinq : murs, sol, plafond, coffre ; la vitre ne rend rien.
private func distance(_ o: P, _ d: P, coffre: Bool) -> Float? {
  var t = Float.infinity
  for (k, bas, haut) in [(0, Float(-2), Float(2)), (1, 0, 2.5), (2, -2.5, 2.5)] {
    if d[k] > 1e-6 { t = min(t, (haut - o[k]) / d[k]) }
    if d[k] < -1e-6 { t = min(t, (bas - o[k]) / d[k]) }
  }
  if coffre {
    var (de, a) = (Float(0), Float.infinity)
    for (k, bas, haut) in [(0, Float(-0.85), Float(0.85)), (1, 2.15, 2.5), (2, -2.5, -2.2)] {
      let (p, q) = ((bas - o[k]) / d[k], (haut - o[k]) / d[k])
      (de, a) = (max(de, min(p, q)), min(a, max(p, q)))
    }
    if de <= a, de > 0 { t = min(t, de) }
  }
  let p = o + d * t
  if p.z < -2.49, abs(p.x) < 0.7, p.y > 0.9, p.y < 2.1 { return nil }
  return t
}

/// Une image du LiDAR, tenue droite, versée dans la vraie mémoire.
private func verser(_ m: inout MemoireDeProfondeur, _ x: Float, _ z: Float, lacet: Float, tangage: Float, coffre: Bool = false) {
  let (L, H) = (192, 256)
  let (cl, sl, ct, st) = (cos(lacet), sin(lacet), cos(tangage), sin(tangage))
  let pose = simd_float4x4(columns: (SIMD4(cl, 0, -sl, 0), SIMD4(sl * st, ct, cl * st, 0), SIMD4(sl * ct, -st, cl * ct, 0), SIMD4(x, 1.5, z, 1)))
  var carte = [Float32](repeating: 0, count: L * H)
  for j in 0..<H { for i in 0..<L {
    let d = pose * SIMD4<Float>((Float(i) + 0.5 - 96) / 222, -(Float(j) + 0.5 - 128) / 222, -1, 0)
    if let t = distance(P(x, 1.5, z), P(d.x, d.y, d.z), coffre: coffre) { carte[j * L + i] = t }
  } }
  let sure = [UInt8](repeating: 2, count: L * H)
  let o = MemoireDeProfondeur.Oeil(position: P(x, 1.5, z), inverse: pose.inverse, fx: 222, fy: 222, cx: 96, cy: 128,
                                   largeur: Float(L), hauteur: Float(H), vitesse: 0.3)
  carte.withUnsafeBytes { c in sure.withUnsafeBytes { s in
    m.verser(profondeur: c.baseAddress!, ligne: L * 4, confiance: s.baseAddress!, ligneConfiance: L, oeil: o, pose: pose)
  } }
}

/// Un scan : où l'on regarde à chaque instant ; ce que le guide montre, et ce que la mémoire en a.
private struct Suivi {
  var montres: [String] = []
  var lus = 0
  var pire: Float = 0
  var deborde = false
  var g = GuideDesEndroits()
  var memoire = MemoireDeProfondeur()

  mutating func jouer(_ de: Double, _ a: Double, _ formes: [FormeDuScan], occupe: Bool = false, ailleurs: Bool = false,
                      ferme: Bool = true, coffre: Bool = false, _ regard: (Double) -> (x: Float, z: Float, lacet: Float, tangage: Float)) {
    for k in 0..<Int((a - de) * 5) {
      let t = de + Double(k) / 5
      let r = regard(t)
      verser(&memoire, r.x, r.z, lacet: r.lacet, tangage: r.tangage, coffre: coffre)
      guard k % 3 == 0 else { continue }
      let o = oeil(r.x, r.z, lacet: r.lacet, tangage: r.tangage)
      let demandes = g.lire(formes, oeil: o, occupe: occupe, ailleurs: ailleurs, ferme: ferme, t: t)
      for (e, l) in zip(demandes, memoire.lus(demandes)) where g.recevoir(e.cle, l, t: t) { lus += 1 }
      if let d = g.dessin(t + 0.4, calme: false), d.force > 0 {
        if montres.last != d.endroit.cle { montres.append(d.endroit.cle) }
        // Jamais plus plein que ce que la mémoire a.
        let vrai = memoire.lus([d.endroit])[0]
        if !d.fini, zip(d.lu.colonnes, vrai.colonnes).contains(where: { zip($0, $1).contains { $0 > $1 + 0.35 } }) { deborde = true }
      }
    }
  }
}

private func lesEndroits() {
  let demi = LuDeLEndroit(tout: 0.5, colonnes: [[0, 0.2, 0.4, 0.5, 0.7, 0.9, 1]])
  let teintes = (0..<8).map { demi.teinte(0, $0) }
  verifier("endroits : une colonne est lue ou ne l'est pas, jamais entre les deux, et jamais avant de l'être",
           teintes == [0, 0, 0, 0, 1, 1, 1, 0] && demi.teinte(1, 0) == 0, "\(teintes)")
  let tout = piece().filter { !$0.enVolume }
  let trouves = EndroitsDeLaPiece.trouver(tout, oeil: P(0, 1.5, 0))
  let dessus = trouves.first { $0.rang == .dessus }
  verifier("endroits : au-dessus de la fenêtre, jusqu'au plafond, plus large qu'elle",
           dessus.map { abs($0.pans[0].o.y - 2.1) < 0.01 && abs($0.pans[0].v.y - 0.4) < 0.01 && abs(simd_length($0.pans[0].u) - 1.7) < 0.01 } ?? false)
  verifier("endroits : quatre angles et un plafond", trouves.filter { $0.rang == .angle }.count == 4 && trouves.filter { $0.rang == .plafond }.count == 1,
           "\(trouves.map { $0.cle })")
  // Vu de l'œil, les coins de gauche sont à gauche : sinon le cadre se croise.
  var croises = 0
  for e in trouves where e.rang != .plafond {
    let d = e.centre
    let o = oeil(0, 0, lacet: atan2(-d.x, -d.z), tangage: 0.3)
    let b = e.bras(ecart: 0)
    if let g = o.point(b[0].0), let dr = o.point(b[4].0), let h = o.point(b[2].0) { if g.x >= dr.x || h.y >= g.y { croises += 1 } } else { croises += 1 }
  }
  verifier("endroits : le cadre ne se croise jamais", croises == 0, "\(croises)")
  // Une armoire dans l'angle, une vitre jusqu'au plafond : rien à demander.
  let armoire = forme("armoire", .meuble, P(-1.6, 1.2, -2.1), P(0.8, 2.4, 0.8))
  let avec = EndroitsDeLaPiece.trouver(tout + [armoire], oeil: P(0, 1.5, 0))
  var baie = tout
  baie[4] = forme("baie", .fenetre, P(0, 1.25, -2.5), P(1.4, 2.45, 0))
  let vitre = EndroitsDeLaPiece.trouver(baie, oeil: P(0, 1.5, 0))
  verifier("endroits : ni derrière un meuble, ni sur une vitre",
           avec.filter { $0.rang == .angle }.count == 3 && !vitre.contains { $0.rang == .dessus }, "\(avec.map { $0.cle })")
  let loin = tout.map { f -> FormeDuScan in var f = f; f.pose.columns.3.x += 6; return f }
  verifier("endroits : rien de la pièce d'à côté", !EndroitsDeLaPiece.trouver(tout + loin, oeil: P(0, 1.5, 0)).contains { $0.centre.x > 2.5 })

  // La mémoire, seule : le mur vu à mi-hauteur laisse le dessus non lu ; on lève l'iPhone, il l'est, coffre ou non.
  for coffre in [false, true] {
    var m = MemoireDeProfondeur()
    for k in 0..<10 { verser(&m, Float(k) * 0.03, 0.3, lacet: 0, tangage: -0.45, coffre: coffre) }
    let avant = m.lus([dessus!])[0].tout
    for k in 0..<6 { verser(&m, Float(k) * 0.05, 0.3, lacet: 0.3, tangage: 0.25, coffre: coffre) }
    let moitie = m.lus([dessus!])[0]
    for k in 0..<10 { verser(&m, Float(k) * 0.05, 0.3, lacet: 0.15 - Float(k) * 0.05, tangage: 0.25, coffre: coffre) }
    let apres = m.lus([dessus!])[0].tout
    verifier("endroits : le dessus \(coffre ? "avec son coffre " : "")se remplit de ce qu'on a lu, et du bon côté",
             avant < 0.2 && apres > 0.8 && moitie.colonnes[0].first! >= moitie.colonnes[0].last!, "\(avant), \(moitie), \(apres)")
  }

  // On vise trop bas dix secondes, on relève : les coins viennent, se remplissent, partent.
  var a = Suivi()
  a.jouer(0, 7, tout) { _ in (0, 0.3, 0, -0.45) }
  let avant = a.montres
  a.jouer(7, 9, tout) { _ in (0, 0.3, 0, -0.45) }
  a.jouer(9, 13, tout) { t in (0, 0.3, 0.35 - Float(t - 9) * 0.18, 0.25) }
  verifier("endroits : le dessus de la fenêtre d'abord, lu en le regardant",
           a.montres.first == "dessus-fenetre" && a.lus >= 1 && !a.deborde, "\(avant) \(a.montres), \(a.lus) lus")
  // Puis un tour, tête haute, et le plafond en dernier.
  a.jouer(13, 40, tout) { t in (0, 0.2, Float(t - 13) * 0.35, 0.3) }
  a.jouer(40, 70, tout) { t in (0.3, 1, 0.3 + 0.1 * Float(sin(t)), 0.85) }
  verifier("endroits : le plafond, en dernier", a.montres.last == "plafond" && Set(a.montres).count == a.montres.count, "\(a.montres), \(a.lus) lus")

  // On ne le regarde pas : il s'en va, et ne revient pas.
  var b = Suivi()
  let seule = [tout[0], tout[4]]
  b.jouer(0, 60, seule, ferme: false) { _ in (0, 0.3, 0, -0.45) }
  verifier("endroits : ignoré, il s'en va seul et ne revient pas", b.montres == ["dessus-fenetre"] && b.lus == 0 && !b.g.actif(60), "\(b.montres)")

  // Apple parle, ou le bandeau envoie ailleurs : rien.
  var c = Suivi()
  c.jouer(0, 20, seule, occupe: true, ferme: false) { _ in (0, 0.3, 0, -0.45) }
  c.jouer(20, 30, seule, ailleurs: true, ferme: false) { _ in (0, 0.3, 0, -0.45) }
  verifier("endroits : rien pendant une phrase, rien de côté quand le bandeau guide déjà", c.montres.isEmpty, "\(c.montres)")
  var d = Suivi()
  d.jouer(0, 20, tout, ferme: false) { t in (0, 0.3, Float(t) * 0.35, 0.25) }
  verifier("endroits : pas de plafond tant que le contour est ouvert", !d.montres.contains("plafond"), "\(d.montres)")

  // Une minute, et le contour reste ouvert : il le restera. Le plafond se demande quand même.
  d.jouer(20, 200, tout, ferme: false) { t in (0, 0.3, Float(t) * 0.35, 0.25) }
  verifier("endroits : après une minute, le plafond même si le contour reste ouvert", d.montres.contains("plafond"), "\(d.montres)")
  verifier("endroits : chacun dit ce qu'il est devenu",
           d.g.suites.count >= d.g.montres - 1 && d.g.suites.filter { $0.fin == "lu" }.count == d.g.reussis && d.g.suites.allSatisfy { $0.duree >= 0 && $0.duree < 40 }, "\(d.g.suites)")

  /*
    LA BAIE QUE ROOMPLAN PREND POUR UNE PORTE, sous une retombée : son mur
    s'arrête au bas du coffre, et le plafond est plus haut. Vu sur un vrai relevé.
  */
  var basse = piece().filter { !$0.enVolume && $0.genre != .porte && $0.genre != .fenetre }
  basse[0] = forme("nord", .mur, P(0, 1.1, -2.5), P(4, 2.2, 0))
  let baieP = forme("baie", .porte, P(0, 1.05, -2.5), P(1.6, 2.1, 0))
  let etroite = forme("etroite", .porte, P(0, 1.05, -2.5), P(0.83, 2.1, 0))
  let surBaie = EndroitsDeLaPiece.trouver(basse + [baieP], oeil: P(0, 1.5, 0)).first { $0.rang == .dessus }
  verifier("endroits : au-dessus d'une grande baie rendue en porte, jusqu'au plafond et non au haut de son mur ; pas d'une porte de chambre",
           surBaie.map { abs($0.pans[0].o.y - 2.1) < 0.01 && abs($0.pans[0].v.y - 0.4) < 0.01 } ?? false
             && !EndroitsDeLaPiece.trouver(basse + [etroite], oeil: P(0, 1.5, 0)).contains { $0.rang == .dessus }, "\(String(describing: surBaie?.pans[0].v))")

  // LE TROU DU CONTOUR : le mur est manque. Une lueur, une fois ; il se ferme, c'est lu ; il reste ouvert, on n'insiste pas.
  let sansEst = piece().filter { !$0.enVolume && $0.genre == .mur && $0.id != "est" }
  let court = forme("est", .mur, P(2, 1.25, -1.4), P(2.2, 2.5, 0), tour: .pi / 2)
  let troue = sansEst + [court]
  let trou = EndroitsDeLaPiece.trous(troue, oeil: P(0, 1.5, 0))
  verifier("endroits : le trou du contour, au milieu de ce qui manque",
           trou.count == 1 && abs((trou.first?.centre.x ?? 0) - 2) < 0.05 && abs((trou.first?.centre.z ?? 0) - 1.1) < 0.1, "\(trou.map { $0.centre })")
  let passage = forme("passage", .ouverture, P(2, 1.05, 1.1), P(2, 2.1, 0), tour: .pi / 2)
  let haute = forme("haute", .meuble, P(1.5, 1.2, 1.1), P(0.9, 2.4, 2.4))
  let isole = forme("isole", .mur, P(0, 1.25, 0.6), P(1, 2.5, 0))
  verifier("endroits : ni contour fermé, ni passage reconnu, ni mur seul ne font un trou, et rien derrière une armoire",
           trou.count == 1 && EndroitsDeLaPiece.trous(tout, oeil: P(0, 1.5, 0)).isEmpty && EndroitsDeLaPiece.trous(troue + [passage], oeil: P(0, 1.5, 0)).isEmpty
             && EndroitsDeLaPiece.trous(tout + [isole], oeil: P(0, 1.5, 0)).isEmpty && !EndroitsDeLaPiece.trouver(troue + [haute], oeil: P(0, 1.5, 0)).contains { $0.rang == .trou })
  var f = Suivi()
  f.jouer(0, 200, troue, ferme: false) { t in (0, 0.3, 0, -0.45) }
  let trousMontres = f.montres.filter { $0.hasPrefix("trou") }
  verifier("endroits : un passage laissé ouvert se montre une fois, puis plus rien",
           trousMontres.count == 1 && f.g.suites.filter { $0.rang == .trou }.map { $0.fin } == ["dehors"], "\(f.montres) \(f.g.suites)")
  // Il ignore deux angles le temps que RoomPlan pose ses murs : le mur absent n'attend ni les suivants, ni le long silence.
  let quandTrou = f.g.suites.first { $0.rang == .trou }?.a ?? 999
  verifier("endroits : on ignore tout, et le mur qui manque se dit dans la demi-minute",
           quandTrou <= 30, "\(quandTrou) s ; \(f.g.suites.map { "\($0.rang) \($0.a)" })")
  // Vu dans le film : on marche, et le trou redevenait neuf à chaque pas de trop ; un mur arrive, et son angle passait devant le trou qu'il laisse.
  var w = Suivi()
  w.jouer(0, 60, troue, ferme: false) { t in Int(t) % 5 == 4 ? (-1.6, -1.6, 0, -0.45) : (0, 0.3, 0, -0.45) }
  let enMarchant = w.g.suites.first { $0.rang == .trou }?.a ?? 999
  verifier("endroits : on marche dans la pièce, et le mur qui manque se dit dans la demi-minute",
           enMarchant <= 30, "\(enMarchant) s ; \(w.g.suites.map { "\($0.rang) \($0.a)" })")
  var q = Suivi()
  q.jouer(0, 30, troue.filter { $0.id == "nord" }, ferme: false) { _ in (0, 0.3, 0, -0.45) }
  q.jouer(30, 60, troue, ferme: false) { _ in (0, 0.3, 0, -0.45) }
  verifier("endroits : un mur arrive tard, et le trou passe avant son angle",
           q.g.suites.first?.rang == .trou, "\(q.g.suites.map { "\($0.rang) \($0.a)" })")
  var h = Suivi()
  var ferme = false
  for k in 0..<100 where !ferme {
    h.jouer(Double(k), Double(k + 1), troue, ferme: false) { _ in (0, 0.3, 0, -0.45) }
    ferme = h.montres.last?.hasPrefix("trou") ?? false
  }
  let quandT = h.g.suites.count
  h.jouer(100, 104, tout) { _ in (0, 0.3, -.pi / 2, 0) }
  verifier("endroits : le mur arrive, le trou est lu", ferme && h.g.suites.count > quandT && h.g.suites[quandT].rang == .trou && h.g.suites[quandT].fin == "lu", "\(h.g.suites)")

  /*
    LE MUR QUI FERME LE TROU RÉPOND. Il avait brillé à moitié au début ; on l'a
    cherché, il est venu, et rien ne le disait : un mur nu restait muet.
  */
  let venu = h.g.prendreLeVenu()
  verifier("endroits : le guide dit quel mur est venu fermer, une fois", venu?.mur.id == "est" && h.g.prendreLeVenu() == nil, "\(String(describing: venu?.mur.id))")
  let neufEnCoin = forme("neuf", .mur, P(2, 1.25, 0.9), P(3, 2.5, 0), tour: .pi / 2)
  let centreDuTrou = trou.first?.centre ?? P(0, 0, 0)
  verifier("endroits : un mur neuf aussi ; une porte qui ferme, non",
           EndroitsDeLaPiece.celuiQuiManquait(troue + [neufEnCoin], avant: troue, trou: centreDuTrou)?.id == "neuf"
             && EndroitsDeLaPiece.celuiQuiManquait(troue + [passage], avant: troue, trou: centreDuTrou) == nil)
  let entier = tout.first { $0.id == "est" }!
  let (versEst, versNord, versSaMoitie) = (oeil(0, 0.3, lacet: -.pi / 2), oeil(0, 0.3), oeil(0, 0.3, lacet: 0.7 - .pi / 2))
  var aBrille = true
  /// La moitié du mur brille, puis on s'en va ; il revient entier à la trentième seconde. Ce qui brille ensuite, et quand.
  func apresLeTrou(_ vu: (Double) -> OeilDuScan, moitieA: Double = 0) -> [(Double, [String])] {
    var a = AllumageDuScan()
    var out: [(Double, [String])] = []
    for k in 0..<90 {
      let t = Double(k) / 2
      let o = t >= moitieA && t < moitieA + 4 ? versSaMoitie : t < 30 ? versNord : vu(t)
      let la = t < moitieA ? sansEst : sansEst + [t < 30 ? court : entier]
      if let v = a.lire(la, oeil: o, phrase: false, t: t) { out.append((t, v.ids)) }
      if t == 30 { a.venir(entier, depuis: 22, t: t) }
    }
    aBrille = aBrille && out.contains { $0.0 < moitieA + 4 && $0.1.contains("est") }
    return out.filter { $0.0 >= 20 }
  }
  let devant = apresLeTrou { _ in versEst }
  verifier("habillage : le mur qu'on cherchait brille à l'arrivée, une seule fois",
           devant.count == 1 && devant.first?.1 == ["est"] && (devant.first?.0 ?? 99) <= 31, "\(devant)")
  let plusTard = apresLeTrou { $0 < 34 ? versNord : versEst }
  verifier("habillage : il attend qu'on soit devant", plusTard.count == 1 && plusTard.first?.1 == ["est"] && (plusTard.first?.0 ?? 0) >= 34, "\(plusTard)")
  verifier("habillage : on n'y va pas, il se tait", apresLeTrou { _ in versNord }.isEmpty)
  let deuxFois = apresLeTrou({ _ in versEst }, moitieA: 23)
  verifier("habillage : il a déjà brillé pendant qu'on le cherchait, il ne recommence pas", deuxFois.count == 1 && (deuxFois.first?.0 ?? 99) < 28, "\(deuxFois)")
  verifier("habillage : et sa moitié avait bien brillé, chaque fois", aBrille)

  // Vu dans le film : on lit la lueur, on hésite, on se tourne ; elle s'éteignait à mi-chemin, et rien ne disait qu'on avait bien fait.
  func sortDuTrou(_ tourne: Bool) -> [GuideDesEndroits.Suite] {
    var d = Suivi()
    var la = 0.0
    for k in 0..<120 where la == 0 {
      d.jouer(Double(k) / 2, Double(k + 1) / 2, troue, ferme: false) { _ in (0, 0.3, 0, -0.45) }
      if d.montres.last?.hasPrefix("trou") ?? false { la = Double(k + 1) / 2 }
    }
    let avant = d.g.suites.count
    let vers: (Double) -> Float = { t in tourne ? -.pi / 2 * Float(max(0, min(1, (t - la - 4) / 2.5))) : 0 }
    d.jouer(la, la + 8, troue, ferme: false) { t in (0, 0.3, vers(t), 0) }
    d.jouer(la + 8, la + 11, tourne ? tout : troue, ferme: tourne) { t in (0, 0.3, vers(t), 0) }
    return Array(d.g.suites.dropFirst(avant))
  }
  let (y, n) = (sortDuTrou(true), sortDuTrou(false))
  verifier("endroits : on se tourne vers le mur qui manque, et la lueur attend qu'on y soit", y.first?.rang == .trou && y.first?.fin == "lu", "\(y)")
  verifier("endroits : on ne se tourne pas, elle n'insiste pas", n.first?.fin == "dehors" && (n.first?.duree ?? 99) < 6.5, "\(n)")

  // La lueur : en haut quand c'est au-dessus, à droite quand c'est à droite, et dans le dos, sur un côté.
  let bas = oeil(0, 0.3, tangage: -0.5)
  let l1 = LueurDuBord(vers: dessus!.centre, oeil: bas, haut: 210, bas: 580)
  let l2 = LueurDuBord(vers: P(2, 1.5, 0), oeil: oeil(0, 0), haut: 210, bas: 580)
  let l3 = LueurDuBord(vers: P(-0.5, 2.3, 2.4), oeil: oeil(0, 0), haut: 210, bas: 580)
  verifier("endroits : la lueur vient du bon côté",
           l1.bord.y < 1 && abs(l1.bord.x - 196) < 30 && abs(l1.chevron.y - 210) < 1 && l1.angle < -1.3 && l2.bord.x > 392 && abs(l2.angle) < 0.1
             && l3.bord.x < 1, "\(l1) \(l2) \(l3)")

  // Coupé par le bord : du côté de ce qui reste à lire, et seulement s'il en reste.
  let e = dessus!
  let nu = e.pans[0].nu
  let (rien, tous) = ([Float](repeating: 0, count: nu), [Float](repeating: 1, count: nu))
  let adroite = oeil(-0.9, -0.6, tangage: 0.5)
  let adroiteP = oeil(0.9, -0.6, tangage: 0.5)
  func cote(_ o: OeilDuScan, _ l: [Float]) -> Float? {
    e.manque(o, lu: LuDeLEndroit(tout: 0, colonnes: [l])).map { LueurDuBord(vers: $0, oeil: o, haut: 210, bas: 580).bord.x }
  }
  let coupes = [cote(adroite, rien), cote(adroiteP, rien), cote(oeil(0, 2, tangage: 0.15), rien), cote(adroite, tous),
                cote(adroite, (0..<nu).map { $0 < nu / 3 ? 0 : 1 }), cote(oeil(0, -1.6, tangage: 0.6), rien)]
  verifier("endroits : coupé par le bord, une lueur du côté qui manque ; rien si tout est là, déjà lu, ou coupé des deux côtés",
           e.part(adroite) >= 0.25 && (coupes[0] ?? 0) > 392 && (coupes[1] ?? 9) < 1 && coupes[2...].allSatisfy { $0 == nil }, "\(e.part(adroite)) \(coupes)")

  // Ce que coûte une relecture, mémoire pleine d'un logement.
  var g = MemoireDeProfondeur()
  for k in 0..<600 { verser(&g, Float(k % 30) * 0.1 - 1.5, Float(k / 30) * 0.2 - 2, lacet: Float(k) * 0.7, tangage: Float(k % 5) * 0.2 - 0.4) }
  // La plus rapide de vingt : une machine partagée s'arrête parfois au milieu d'une autre.
  let ms = (0..<20).map { _ -> Double in
    let t0 = Date()
    _ = g.lus(Array(trouves.prefix(3)))
    return Date().timeIntervalSince(t0) * 1000
  }.min()!
  verifier("endroits : une relecture coûte moins d'un vingtième de l'attente entre deux lectures (Linux)", ms < 25, "\(ms) ms, \(g.compte) cases")
}

// MARK: - Le coffre, dit par son lecteur

private func leLecteur() {
  func sur(_ cle: String = "mur-1", quoi: String = "coffre", avance: Any = 0.22) -> [String: Any] {
    ["cle": cle, "quoi": quoi, "etat": "sur", "volume": [
      "centre": [0, 2.3, -2.39], "axe": [1, 0], "largeur": 1.7, "hauteur": 0.4, "avance": avance] as [String: Any]]
  }
  let lu = LectureEnDirect.lire([sur(), sur("r", quoi: "retour"), ["cle": "x", "quoi": "coffre", "etat": "rien"], sur("faux", avance: Double.nan),
                                 ["cle": "y", "quoi": "coffre", "etat": "sur"], [:]])
  verifier("lecteur : le coffre, et lui seul ; ni retour, ni rien, ni valeur abîmée",
           lu.coffres.map { $0.id } == ["mur-1"] && lu.coffres[0].nom == "Coffre de volet" && lu.aVoir.isEmpty, "\(lu)")

  var garde = LectureEnDirect()
  garde.recevoir([sur(), sur("mur-2")])
  garde.recevoir([sur("mur-2", avance: 0.3)])
  let tous = garde.coffres.map { $0.id }
  garde.recevoir([["cle": "mur-1", "quoi": "coffre", "etat": "rien"]])
  verifier("lecteur : un mur qu'il n'a pas relu garde son coffre, « rien » l'efface",
           tous == ["mur-1", "mur-2"] && garde.coffres.map { $0.id } == ["mur-2"] && garde.coffres[0].taille.z == 0.3, "\(tous)")

  // Il tient trois secondes avant d'être dit ; sa mesure s'affine, il glisse, il ne se rallume pas.
  var a = AllumageDuScan()
  let o = oeil(0, 0.5, tangage: 0.25)
  var quand: Double?
  for k in 0..<20 {
    let t = Double(k) * 0.5
    if let v = a.lire(LectureEnDirect.lire([sur(avance: k < 8 ? 0.22 : 0.25)]).coffres, oeil: o, phrase: false, t: t) {
      verifier("lecteur : le coffre dit son nom, une fois", quand == nil && v.nom == "Coffre de volet" && v.mots == "Coffre de volet")
      quand = t
    }
  }
  verifier("lecteur : pas avant trois secondes", quand == 3, "\(String(describing: quand))")
  var b = AllumageDuScan()
  for k in 0..<7 { _ = b.lire(LectureEnDirect.lire([sur()]).coffres, oeil: o, phrase: false, t: Double(k) * 0.5) }
  _ = b.lire(LectureEnDirect.lire([sur(avance: 0.32)]).coffres, oeil: o, phrase: false, t: 3.6)
  let tailles = (0...30).compactMap { b.eclats(3.6 + Double($0) / 60, calme: false).first?.forme.taille.z }
  let pas = zip(tailles, tailles.dropFirst()).map { $1 - $0 }
  verifier("lecteur : la mesure qui s'affine glisse, sans saut",
           tailles.first == 0.22 && abs((tailles.last ?? 0) - 0.32) < 0.001 && pas.allSatisfy { $0 >= 0 && $0 < 0.01 }, "\(tailles.count)")

  // Ce qui lui manque remplace ce qu'on cherchait seuls ; où il tient un coffre, on ne demande rien.
  let murs = piece().filter { !$0.enVolume }
  let manque = LectureEnDirect.lire([["cle": "mur-1", "quoi": "coffre", "etat": "aVoir", "manque": [
    "centre": [0, 2.3, -2.4], "axe": [1, 0], "largeur": 1.6, "quoi": "dessous"] as [String: Any]]]).aVoir
  func demandes(_ formes: [FormeDuScan], _ siens: [EndroitDuScan]) -> [String] {
    var g = GuideDesEndroits()
    var tous: [String] = []
    for k in 0..<30 { tous = g.lire(formes, aVoir: siens, oeil: o, occupe: false, ailleurs: false, ferme: true, t: Double(k) * 0.5).map { $0.cle } }
    return tous
  }
  let (seuls, avec, tenu) = (demandes(murs, []), demandes(murs, manque), demandes(murs + lu.coffres, []))
  verifier("lecteur : son endroit remplace le nôtre, et un coffre trouvé clôt la question",
           seuls == ["dessus-fenetre"] && avec == ["lecteur-mur-1"] && !tenu.contains { $0.hasPrefix("dessus") }, "\(seuls) \(avec) \(tenu)")
}
