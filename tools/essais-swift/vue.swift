/*
  CE QUE LA PHOTO MONTRE DU MUR — le vrai `RoomScanVue.swift` de l'app, avec une
  caméra inventée (1920 × 1440, celle d'un iPhone tenu droit : l'image est couchée).
*/
import Foundation

/// Les coins d'un mur de `L` × `H`, vu à `d` mètres, l'œil décalé de `x` et `y`, la tête tournée de `lacet`.
private func vuDe(_ d: Double, L: Double = 3, H: Double = 2.5, x: Double = 0, y: Double = 0,
                  lacet: Double = 0, tangage: Double = 0) -> CoinsDuMur {
  func p(_ a: Double, _ b: Double) -> CGPoint {
    let (X, Y, Z) = (a - x, b - y, d)
    let x1 = X * cos(lacet) - Z * sin(lacet), z1 = X * sin(lacet) + Z * cos(lacet)
    let y2 = Y * cos(tangage) - z1 * sin(tangage), z2 = Y * sin(tangage) + z1 * cos(tangage)
    // Tenu droit, le long côté de l'image est vertical : ici déjà redressé, 1440 × 1920.
    return CGPoint(x: 720 + 1450 * x1 / z2, y: 960 - 1450 * y2 / z2)
  }
  return CoinsDuMur(hautGauche: p(-L / 2, H / 2), hautDroite: p(L / 2, H / 2), basGauche: p(-L / 2, -H / 2), basDroite: p(L / 2, -H / 2))
}

func lesPhotosDeMur() {
  let (l, h) = (1440.0, 1920.0)
  func note(_ c: CoinsDuMur) -> Double { VueDuMur.note(c, largeur: l, hauteur: h) }
  func vu(_ c: CoinsDuMur) -> PartDuMur? { VueDuMur.vu(c, largeur: l, hauteur: h) }

  let entier = vuDe(3.4)
  verifier("photo : le mur entier se dit entier", vu(entier) == .entier && note(entier) == 1)
  // Un peu trop bas : les vingt derniers centimètres du haut manquent, comme un coffre.
  let sansHaut = vuDe(1.9, L: 1.4, tangage: -0.12)
  // L'ancienne grille, l'intérieur du mur seulement : quinze points sur quinze.
  let ancienne = (0..<15).filter {
    let p = sansHaut.place((Double($0 % 5) + 0.5) / 5, (Double($0 / 5) + 0.5) / 3)
    return p.x >= 0 && p.x <= 1440 && p.y >= 0 && p.y <= 1920
  }.count
  let v = vu(sansHaut)
  verifier("photo : le haut du mur manque, l'ancienne note disait parfait, la neuve non",
           ancienne == 15 && note(sansHaut) <= 0.7 && (v?.y0 ?? 0) > 0.03, "\(ancienne) sur 15, \(note(sansHaut)), \(String(describing: v))")
  verifier("photo : la vue entière la remplace", note(vuDe(3.0, L: 1.4)) == 1)

  // De biais : chaque coin du rectangle annoncé est vraiment dans l'image.
  var menteurs = 0
  var petits = 0
  for k in 0..<400 {
    let c = vuDe(1.2 + Double(k % 7) * 0.5, L: 1.5 + Double(k % 5), x: Double(k % 9) * 0.3 - 1.2, y: Double(k % 4) * 0.2 - 0.3,
                 lacet: Double(k % 11) * 0.12 - 0.6, tangage: Double(k % 6) * 0.1 - 0.25)
    guard let v = vu(c) else { continue }
    for i in 0...10 { for j in 0...10 {
      let p = c.place(v.x0 + (v.x1 - v.x0) * Double(i) / 10, v.y0 + (v.y1 - v.y0) * Double(j) / 10)
      if p.x < -0.01 || p.x > 1440.01 || p.y < -0.01 || p.y > 1920.01 { menteurs += 1 }
    } }
    if note(c) > 0.95, v.aire < 0.85 { petits += 1 }
  }
  verifier("photo : la part annoncée est toujours dans l'image", menteurs == 0 && petits == 0, "\(menteurs) points dehors, \(petits) trop petites")

  // Le filé : 20° par seconde, pose au 1/60, à trois mètres.
  let tour = 20.0 * .pi / 180
  let f = VueDuMur.file(entier, vuDe(3.4, lacet: tour / 30), ecart: 1.0 / 30, pose: 1.0 / 60, vu: .entier)
  let attendu = tour / 60 * 3.4 / 3 * 1280
  verifier("photo : le filé d'une main qui tourne", abs((f ?? 0) - attendu) < attendu * 0.35, "\(f ?? -1) pixels, au centre \(attendu)")
  verifier("photo : immobile, aucun filé", (VueDuMur.file(entier, entier, ecart: 0.03, pose: 0.016, vu: .entier) ?? 9) < 0.001)
  /*
    LA MAIN S'ARRÊTE UN INSTANT, souvent : toutes les sept dixièmes, sur un
    dixième. On la prend là, et non au hasard du battement ; et si elle ne
    s'arrête jamais, on prend quand même, à temps pour le battement suivant.
  */
  func file(_ t: Double) -> Double { t.truncatingRemainder(dividingBy: 0.7) < 0.1 ? 1 : 14 }
  var (nettes, essais) = (0, 0)
  for k in 0..<40 {
    var g = GuetDuCalme()
    var t = Double(k) * 0.5 + 0.13
    var tours = 0
    while !g.prendre(tours == 0 ? nil : file(t)) { tours += 1; t += GuetDuCalme.PAS }
    essais += 1
    if file(t) <= VueDuMur.FILE_NET { nettes += 1 }
  }
  let hasard = (0..<40).filter { file(Double($0) * 0.5 + 0.13) <= VueDuMur.FILE_NET }.count
  verifier("photo : prise quand la main s'arrête, trois fois plus souvent nette qu'au hasard", nettes >= hasard * 3 && nettes * 2 > essais, "\(nettes) contre \(hasard) sur \(essais)")
  var jamais = GuetDuCalme()
  var fois = 1
  while !jamais.prendre(14), fois < 100 { fois += 1 }
  verifier("photo : la main ne s'arrête jamais, on prend avant le battement suivant", fois > 1 && Double(fois) * GuetDuCalme.PAS < 0.5, "\(fois)")
  verifier("photo : la même image ne mesure rien", VueDuMur.file(entier, entier, ecart: 0, pose: 0.016, vu: .entier) == nil)
  verifier("photo : filée, elle vaut moins ; non mesurée, on ne la punit pas",
           VueDuMur.nettete(12) == 0.25 && VueDuMur.nettete(nil) == 1 && VueDuMur.nettete(2) == 1)

  // Un mur photographié à 1,50 m de haut, qui en fait 2,50 à la fin, et 4 m au lieu de 3.
  let petit = PanDeMur(milieu: SIMD3(1.5, 0.75, 0), droite: SIMD2(1, 0), longueur: 3, hauteur: 1.5)
  let grand = PanDeMur(milieu: SIMD3(2, 1.25, 0), droite: SIMD2(1, 0), longueur: 4, hauteur: 2.5)
  let c = petit.cadre(dans: grand)
  verifier("photo : le mur a grandi, elle garde sa place en bas à gauche",
           c.map { abs($0.x0) < 1e-6 && abs($0.x1 - 0.75) < 1e-6 && abs($0.y0 - 0.4) < 1e-6 && abs($0.y1 - 1) < 1e-6 } == true, "\(String(describing: c))")
  verifier("photo : et le haut n'y est pas",
           c.map { abs(PartDuMur.entier.dans($0).y0 - 0.4) < 1e-6 } == true)
  let envers = PanDeMur(milieu: SIMD3(2, 1.25, 0), droite: SIMD2(-1, 0), longueur: 4, hauteur: 2.5)
  let miroir = PanDeMur(milieu: SIMD3(1.5, 0.75, 0), droite: SIMD2(-1, 0), longueur: 3, hauteur: 1.5).cadre(dans: envers)
  verifier("photo : vue de l'autre côté, elle passe à droite", miroir.map { abs($0.x0 - 0.25) < 1e-6 && abs($0.x1 - 1) < 1e-6 } == true)
}
