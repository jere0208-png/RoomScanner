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
    wait(for: [fini], timeout: 20); if tenir > 1 { photo("\(v)-\(nom)-2-lache") }; usleep(1_600_000)
    if tenir > 1 { photo("\(v)-\(nom)-3-repos"); dire("flou.releve") }
  }
  /// Le nom « Chambre », au milieu des doigts : ×2, puis ×4,5, puis le maximum, puis on recule, puis on tourne.
  func testNom() {
    app.launchEnvironment["PARCOURS"] = "nom"; ouvrir(elec: false); let c = CGPoint(x: 295, y: 325); photo("\(v)-a-ouvert")
    pincer("b-x2", c, 60, 2); pincer("c-x45", c, 60, 2.25); pincer("d-max", c, 60, 1.6)
    if v == "avant" { for i in 1...3 { dire("flou.essai.\(i)"); sleep(1); photo("\(v)-d-max-4-essai\(i)") } }
    pincer("e-recul", c, 200, 0.45); pincer("f-tourne", c, 80, 1.4, tour: 0.5)
  }
  /// Trente pièces : six allers et retours, sans photo, pour le coût du lâcher.
  func testTrente() {
    app.launchEnvironment["PARCOURS"] = "trente"; app.launchArguments += ["-trente", "1"]; ouvrir(elec: false); let c = CGPoint(x: 201, y: 437); photo("\(v)-t-ouvert")
    for _ in 0..<6 { pincer("t", c, 80, 2.2, tenir: 0.2); pincer("t", c, 176, 1 / 2.2, tenir: 0.2) }
    pincer("t-x22", c, 80, 2.2)
  }
}
