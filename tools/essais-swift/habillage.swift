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
private func simd_length(_ a: SIMD2<Float>) -> Float { (a * a).sum().squareRoot() }

func lHabillage() {
  laProjection()
  lesFormes()
  lAllumage()
  leRetrait()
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
        absents += v.ids.filter { id in !piece(suffixe).contains { $0.id == id && $0.part(o) >= 0.2 } }.count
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
           r.vagues.count < 8 && ecarts.allSatisfy { $0 >= 1 }, "\(r.vagues.count) vagues, écarts \(ecarts)")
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
}
