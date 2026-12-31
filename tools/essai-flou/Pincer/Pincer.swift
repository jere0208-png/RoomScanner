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
  func parcourir(_ n: String) {
    let v = ProcessInfo.processInfo.environment["VARIANTE"] ?? "avant"
    photo("\(v)-\(n)-0-ouvert"); dire("flou.releve")
    app.pinch(withScale: 4.5, velocity: 3); usleep(150_000); photo("\(v)-\(n)-1-lache"); sleep(3); photo("\(v)-\(n)-2-zoom"); dire("flou.releve"); sleep(1)
    app.rotate(0.12, withVelocity: 0.4); sleep(3); photo("\(v)-\(n)-3-tourne"); dire("flou.releve"); sleep(1)
    for i in 1...4 { dire("flou.essai.\(i)"); sleep(1); photo("\(v)-\(n)-4-essai\(i)") }
    dire("flou.releve"); sleep(1)
    app.pinch(withScale: 0.5, velocity: -2); sleep(3); photo("\(v)-\(n)-5-recule")
    app.pinch(withScale: 1.8, velocity: 2); sleep(3); photo("\(v)-\(n)-6-revenu"); dire("flou.releve"); sleep(1)
  }
  func testPlan() { ouvrir(elec: false); parcourir("plan") }
  func testPlanElec() { ouvrir(elec: true); parcourir("elec") }
}
