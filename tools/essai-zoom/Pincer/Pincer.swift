// Un vrai pincement, sur la vraie app : aucun parcours de l'iPhone simulé ne zoomait.
import XCTest

final class Pincer: XCTestCase {
  let dossier = "/tmp/flou"
  override func setUp() { continueAfterFailure = true; try? FileManager.default.createDirectory(atPath: dossier, withIntermediateDirectories: true) }
  func photo(_ nom: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(dossier)/\(nom).png")) }
  func dire(_ mot: String) { CFNotificationCenterPostNotification(CFNotificationCenterGetDarwinNotifyCenter(), CFNotificationName(mot as CFString), nil, nil, true) }
  func testCouches() { let a = XCUIApplication(); a.launch(); sleep(3); photo("couches") }

  let app = XCUIApplication(bundleIdentifier: ProcessInfo.processInfo.environment["APP_ID"] ?? "")
  func voir(_ mot: String) -> XCUIElement { app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@ OR identifier == %@", mot, mot)).firstMatch }
  @discardableResult func toucher(_ mot: String, _ attente: Double = 4) -> Bool {
    let e = voir(mot); guard e.waitForExistence(timeout: attente) else { return false }
    e.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap(); sleep(2); return true
  }
  func ouvrir(elec: Bool) {
    if let s = ProcessInfo.processInfo.environment["SONDE"], !s.isEmpty { app.launchEnvironment["DYLD_INSERT_LIBRARIES"] = s }
    app.launchEnvironment["VARIANTE"] = ProcessInfo.processInfo.environment["VARIANTE"] ?? "avant"
    app.launch(); sleep(8)
    toucher("Découvrir sans compte", 20); toucher("Mesurer et aménager", 6); toucher("Compris", 2)
    if elec { toucher("Mon compte", 8); for _ in 0..<4 where !voir("interrupteur-electricite").isHittable { app.swipeUp() }; toucher("interrupteur-electricite"); photo("elec-compte"); app.coordinate(withNormalizedOffset: CGVector(dx: 0.1, dy: 0.1)).tap(); sleep(3) }
    if !toucher("Voir un exemple", 8) { photo("accueil-perdu") }
    toucher("Voir l’exemple", 2); _ = voir("Options du plan").waitForExistence(timeout: 20); toucher("Compris", 2); sleep(3)
  }
  let v = ProcessInfo.processInfo.environment["VARIANTE"] ?? "avant"
  /// Un pincement tenu : une photo sous les doigts, une au lâcher, une au repos.
  func pincer(_ nom: String, _ m: CGPoint, _ ecart: CGFloat, _ fois: CGFloat, tour: CGFloat = 0, angle: CGFloat = .pi / 2, tenir: Double = 2.5) {
    let fini = expectation(description: nom)
    deuxDoigts(m, ecart, angle, fois, tour, tenir) { e in if let e { print("DOIGTS REFUSÉS : \(e)") }; fini.fulfill() }
    if tenir > 1 { usleep(1_500_000); photo("\(v)-\(nom)-1-tenu"); dire("flou.releve") }
    wait(for: [fini], timeout: 20); if tenir > 1 { photo("\(v)-\(nom)-2-lache") }; usleep(2_600_000)
    if tenir > 1 { photo("\(v)-\(nom)-3-repos"); dire("flou.releve") }
  }
  /// Le tableau fini : ×2, ×4, glissé, revenu.
  func testTableau() {
    app.launchEnvironment["PARCOURS"] = "tableau"; app.launchArguments += ["-tableau", "1"]; ouvrir(elec: false); photo("\(v)-ta-ouvert")
    let c = CGPoint(x: 150, y: 300)
    pincer("tb-x2", c, 60, 3); pincer("tc-x4", c, 50, 5.6); glisser(CGPoint(x: 300, y: 300), CGPoint(x: 100, y: 300)); photo("\(v)-td-glisse"); pincer("te-revenu", c, 300, 0.12)
  }
  func glisser(_ a: CGPoint, _ b: CGPoint) {
    let o = app.coordinate(withNormalizedOffset: .zero); o.withOffset(CGVector(dx: a.x, dy: a.y)).press(forDuration: 0.05, thenDragTo: o.withOffset(CGVector(dx: b.x, dy: b.y))); sleep(3)
  }
  /// Une feuille du dossier, en grand : ×2, ×3, glissée.
  func testDossier() {
    app.launchEnvironment["PARCOURS"] = "dossier"; app.launchArguments += ["-pro", "1"]; ouvrir(elec: false); toucher("Exporter ou imprimer le plan")
    if !toucher("Plan PDF", 4) { app.coordinate(withNormalizedOffset: CGVector(dx: 0.35, dy: 0.82)).tap() }
    _ = voir("Page de garde").waitForExistence(timeout: 45); sleep(15); photo("\(v)-da-ecran")
    if !toucher("Feuille 2", 10) { photo("\(v)-da-perdu") }; sleep(2); photo("\(v)-db-feuille")
    let c = CGPoint(x: 150, y: 400)
    pincer("dc-x2", c, 60, 3); pincer("dd-x3", c, 50, 5.6); glisser(CGPoint(x: 300, y: 400), CGPoint(x: 100, y: 400)); photo("\(v)-de-glisse")
  }
}
