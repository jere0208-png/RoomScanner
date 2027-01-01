// De vrais doigts sur la vraie app : pousser le plan, puis « Recadrer ».
import XCTest

final class Gestes: XCTestCase {
  let dossier = "/tmp/gestes/" + (ProcessInfo.processInfo.environment["CODE"] ?? "")
  let app = XCUIApplication(bundleIdentifier: ProcessInfo.processInfo.environment["APP_ID"] ?? "")
  override func setUp() { continueAfterFailure = true; try? FileManager.default.createDirectory(atPath: dossier, withIntermediateDirectories: true) }
  @discardableResult func photo(_ nom: String) -> UIImage { let i = XCUIScreen.main.screenshot().image; try? i.pngData()?.write(to: URL(fileURLWithPath: "\(dossier)/\(nom).png")); return i }
  func voir(_ mot: String) -> XCUIElement { app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@ OR identifier == %@", mot, mot)).firstMatch }
  @discardableResult func toucher(_ mot: String, _ attente: Double = 4, _ apres: UInt32 = 2) -> Bool {
    let e = voir(mot); guard e.waitForExistence(timeout: attente) else { return false }
    e.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap(); sleep(apres); return true
  }
  func dire(_ ok: Bool, _ mot: String) { print("VERDICT \(ProcessInfo.processInfo.environment["CODE"] ?? "") \(ok ? "ok  " : "RATÉ") \(mot)") }
  /// Le plan n'est pas ouvert : on s'arrête là, on ne touche rien à l'aveugle.
  func ouvrir() throws {
    app.launch(); sleep(8)
    toucher("Essayer sans compte", 20); toucher("Mesurer et meubler", 6); toucher("Compris", 2)
    toucher("Voir un exemple", 8); toucher("Voir l’exemple", 2)
    let la = voir("Options du plan").waitForExistence(timeout: 20); dire(la, "le plan est ouvert")
    if !la { photo("x-perdu"); print(app.debugDescription.prefix(5000)); throw XCTSkip("perdu") }
    toucher("Compris", 2); sleep(7)
  }
  func glisser(_ dx: CGFloat, _ dy: CGFloat) {
    let o = app.coordinate(withNormalizedOffset: .zero), de = o.withOffset(CGVector(dx: 201, dy: 420))
    de.press(forDuration: 0.02, thenDragTo: o.withOffset(CGVector(dx: 201 + dx, dy: 420 + dy))); sleep(1)
  }
  func pincer(_ ecart: CGFloat, _ fois: CGFloat, degres: CGFloat = 0) {
    let fini = expectation(description: "pincer")
    deuxDoigts(CGPoint(x: 201, y: 420), ecart, .pi / 2, fois, degres * .pi / 180, 0.2) { e in if let e { print("DOIGTS REFUSÉS : \(e)") }; fini.fulfill() }
    wait(for: [fini], timeout: 20); sleep(1)
  }
  /// La part des points de la place du plan (sous l'en-tête, au-dessus des pastilles) qui ont franchement changé.
  func change(_ a: UIImage, _ b: UIImage) -> Double {
    func gris(_ i: UIImage) -> [UInt8] {
      let k = i.scale; guard let c = i.cgImage?.cropping(to: CGRect(x: 0, y: 130 * k, width: 402 * k, height: 570 * k)) else { return [] }
      var p = [UInt8](repeating: 0, count: c.width * c.height)
      CGContext(data: &p, width: c.width, height: c.height, bitsPerComponent: 8, bytesPerRow: c.width, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: 0)?.draw(c, in: CGRect(x: 0, y: 0, width: c.width, height: c.height))
      return p
    }
    let (p, q) = (gris(a), gris(b)); guard p.count == q.count, !p.isEmpty else { return 1 }
    var n = 0; for i in 0..<p.count where abs(Int(p[i]) - Int(q[i])) > 60 { n += 1 }
    return Double(n) / Double(p.count) * 100
  }
  func recadrer(_ nom: String, _ ouvert: UIImage) {
    let pousse = photo("\(nom)-a-pousse"); dire(change(ouvert, pousse) > 1, "\(nom) : le plan a bougé (\(String(format: "%.2f", change(ouvert, pousse))) %)")
    dire(toucher("Recadrer", 4, 1), "\(nom) : la pastille est là")
    let la = photo("\(nom)-b-recadre"), d = change(ouvert, la)
    dire(d < 0.3, "\(nom) : le plan entier est revenu (\(String(format: "%.2f", d)) % des points diffèrent)")
    dire(!voir("Recadrer").exists, "\(nom) : la pastille est partie")
  }
  func testPlan() throws {
    try ouvrir(); let ouvert = photo("0-ouvert")
    glisser(10, 190); recadrer("1-glisse", ouvert)
    pincer(90, 1.9); recadrer("2-pince", ouvert)
    pincer(120, 1.3, degres: 40); recadrer("3-tourne", ouvert)
    glisser(-60, -120); pincer(200, 0.6, degres: -35); glisser(30, 60); recadrer("4-tout", ouvert)
    // Le double appui : le second tombe sur le plan, la pastille étant partie.
    pincer(90, 1.6, degres: 30)
    let r = voir("Recadrer"); if r.waitForExistence(timeout: 4) { r.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).doubleTap(); sleep(2) }
    let deux = change(ouvert, photo("4b-double")); dire(deux < 0.3, "double appui : le plan entier est revenu (\(String(format: "%.2f", deux)) %)")
    // Le doigt touche aussitôt : le plan ne doit ni sauter ni rester en deux.
    glisser(10, 190); toucher("Recadrer", 4, 0); glisser(0, 80); photo("5-repris-a"); recadrer("5-repris", ouvert)
    toucher("3D", 4, 3); photo("6-3d"); toucher("2D", 4, 3); let d = change(ouvert, photo("6-retour-3d")); dire(d < 0.3, "retour de la 3D : le plan est là (\(String(format: "%.2f", d)) %)")
  }
  func testFilm() throws { try ouvrir(); pincer(90, 1.7, degres: 30); glisser(30, 110); sleep(2); toucher("Recadrer", 4, 2) }
  /// La fenêtre de la chambre : sans volet, roulant, battants. Le battant est-il dessiné plein ?
  func testVolets() throws {
    try ouvrir(); let o = app.coordinate(withNormalizedOffset: .zero)
    // D'abord agrandi : la fiche s'ouvre-t-elle encore sous le doigt ?
    pincerEn(CGPoint(x: 298, y: 301), 2.2); photo("v0-zoom")
    for (nom, x, y) in [("fenêtre-301", 298.0, 301.0), ("fenêtre-301-bis", 298.0, 301.0), ("fenêtre", 298.0, 306.0), ("lit", 320.0, 500.0), ("porte", 170.0, 560.0)] {
      o.withOffset(CGVector(dx: x, dy: y)).tap(); sleep(2); let f = voir("Fermer la sélection"); dire(f.exists, "agrandi, toucher \(nom) ouvre sa fiche"); photo("z-\(nom)"); if f.exists { f.tap(); sleep(2) }
    }
    toucher("Recadrer", 4, 2)
    o.withOffset(CGVector(dx: 298, dy: 301)).tap(); sleep(2); photo("v1-fiche")
    for (i, mot) in ["roulant", "battants", "sans", "roulant-encore", "battants-encore"].enumerated() {
      let b = app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH 'Volets de la fen'")).allElementsBoundByIndex.filter { $0.isHittable && $0.frame.height < 120 }
      dire(!b.isEmpty, "le bouton du volet est là (\(mot)) : \(b.map { $0.label })"); if b.isEmpty { print(app.debugDescription.prefix(9000)); photo("v-perdu"); return }
      b.last!.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap(); sleep(5); photo("v\(i + 2)-\(mot)")
    }
  }
  func pincerEn(_ c: CGPoint, _ fois: CGFloat) { let fini = expectation(description: "pincer"); deuxDoigts(c, 70, .pi / 2, fois, 0, 0.3) { _ in fini.fulfill() }; wait(for: [fini], timeout: 20); sleep(2) }
  /// « 3D » pendant le retour : les deux places relevées d'avance, pour enchaîner sans chercher.
  func testFilm3D() throws {
    try ouvrir(); let ouvert = photo("t0-ouvert"); glisser(10, 190)
    let r = voir("Recadrer"), t = voir("3D"); guard r.waitForExistence(timeout: 4), t.exists else { dire(false, "pas de pastille"); return }
    let b = CGPoint(x: t.frame.midX, y: t.frame.midY), a = CGPoint(x: r.frame.midX, y: r.frame.midY)
    // D'abord l'outil seul : un appui dans le vide, puis « 3D ». Ensuite « Recadrer », puis « 3D ».
    for (i, (p, apres)) in [(CGPoint(x: 201, y: 620), 0.18), (a, 0.1), (a, 0.3), (a, 0.18)].enumerated() {
      if i > 0 { glisser(10, 190); _ = voir("Recadrer").waitForExistence(timeout: 4) }
      let fini = expectation(description: "deux appuis \(i)")
      deuxAppuis(p, b, apres) { e in if let e { print("DOIGTS REFUSÉS : \(e)") }; fini.fulfill() }
      wait(for: [fini], timeout: 20); sleep(3)
      dire(!voir("Mesurer").exists, "\(i == 0 ? "vide" : "Recadrer") puis 3D à \(apres) s : la maquette est ouverte"); photo("t1-3d-\(i)")
      toucher("2D", 4, 3); if voir("Recadrer").exists && i == 0 { toucher("Recadrer", 2, 2) }
    }
    let d = change(ouvert, photo("t2-retour")); dire(d < 0.3, "« 3D » pendant le retour, puis 2D : le plan est à sa place (\(String(format: "%.2f", d)) %)")
    dire(!voir("Recadrer").exists, "et la pastille est partie")
  }

  /// Agrandie 2,2 fois : où la fenêtre de la chambre répond-elle, de la façade à la pièce ? Puis le lit et la porte.
  func testFenetre() throws {
    try ouvrir(); let o = app.coordinate(withNormalizedOffset: .zero)
    pincerEn(CGPoint(x: 298, y: 301), 2.2); let f0 = photo("f0-zoom"); var oui: [Int] = [], non: [Int] = []
    for y in Array(stride(from: 288, through: 345, by: 3)) {
      o.withOffset(CGVector(dx: 298, dy: CGFloat(y))).tap(); usleep(1_500_000); let f = voir("Fermer la sélection")
      if f.exists { if oui.isEmpty { photo("f1-fiche") }; oui.append(y); f.tap(); usleep(1_200_000); if oui.count == 1 { let b = photo("f2-fermee"); dire(change(f0, b) < 0.3, "fiche fermée : le plan n'a pas bougé (\(String(format: "%.2f", change(f0, b))) %)") } } else { non.append(y); photo("f3-muet-\(y)") }
    }
    dire(true, "fenêtre, dessinée de 296 à 316 : répond à \(oui), muette à \(non)")
  }
  /// Les motifs du sol : agrandis, tournés, en lecture puis en Édition.
  func testMotifs() throws {
    try ouvrir(); photo("m0-ouvert")
    pincer(90, 2.2); photo("m1-agrandi"); toucher("Recadrer", 4, 2)
    pincer(150, 1.3, degres: 40); photo("m2-tourne-40"); pincer(150, 1.0, degres: 50); photo("m3-tourne-90"); toucher("Recadrer", 4, 2)
    pincer(150, 1.3, degres: 10); photo("m4-tourne-10"); toucher("Recadrer", 4, 2)
    toucher("Édition", 4, 3); photo("m5-edition"); pincer(150, 1.8, degres: 40); photo("m6-edition-tourne"); toucher("Recadrer", 4, 2); toucher("Terminer", 4, 3); photo("m7-relu")
  }

  /// La rotation au doigt, filmée : douze quarts de tour d'affilée, en Édition puis en lecture. Le film dit la fluidité.
  func testTourne() throws {
    try ouvrir(); for i in 0..<6 { pincer(200, 1, degres: i % 2 == 0 ? 60 : -60) }
    toucher("Édition", 4, 3); for i in 0..<6 { pincer(200, 1, degres: i % 2 == 0 ? 60 : -60) }
  }
}
