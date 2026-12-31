// De vrais doigts sur la vraie app : pincer sans tourner, toucher une porte.
import XCTest

final class Gestes: XCTestCase {
  let dossier = "/tmp/gestes"
  let app = XCUIApplication(bundleIdentifier: ProcessInfo.processInfo.environment["APP_ID"] ?? "")
  var mode = "plan"
  override func setUp() { continueAfterFailure = true; try? FileManager.default.createDirectory(atPath: dossier, withIntermediateDirectories: true) }
  func photo(_ nom: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(dossier)/\(mode)-\(nom).png")) }
  func voir(_ mot: String) -> XCUIElement { app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@ OR identifier == %@", mot, mot)).firstMatch }
  @discardableResult func toucher(_ mot: String, _ attente: Double = 4) -> Bool {
    let e = voir(mot); guard e.waitForExistence(timeout: attente) else { return false }
    e.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap(); sleep(2); return true
  }
  func taper(_ x: CGFloat, _ y: CGFloat) { app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: x, dy: y)).tap(); sleep(2) }
  func dire(_ ok: Bool, _ mot: String) { print("VERDICT \(ok ? "ok  " : "RATÉ") \(mode) \(mot)") }
  func ouvrir(elec: Bool) {
    mode = elec ? "elec" : "plan"; app.launch(); sleep(8)
    toucher("Découvrir sans compte", 20); toucher("Mesurer et aménager", 6); toucher("Compris", 2)
    if elec { toucher("Mon compte", 8); for _ in 0..<4 where !voir("interrupteur-electricite").isHittable { app.swipeUp() }; toucher("interrupteur-electricite"); taper(40, 87); sleep(1) }
    toucher("Voir un exemple", 8); toucher("Voir l’exemple", 2); _ = voir("Options du plan").waitForExistence(timeout: 20); toucher("Compris", 2); sleep(4); photo("0-ouvert")
  }
  /// Deux doigts, tenus une seconde et demie puis levés.
  func pincer(_ nom: String, _ ecart: CGFloat, _ fois: CGFloat, degres: CGFloat) {
    let fini = expectation(description: nom)
    deuxDoigts(CGPoint(x: 201, y: 420), ecart, .pi / 2, fois, degres * .pi / 180, 1.5) { e in if let e { print("DOIGTS REFUSÉS : \(e)") }; fini.fulfill() }
    wait(for: [fini], timeout: 20); sleep(2); photo(nom)
  }
  let fermer = "Fermer la sélection"
  func parcours() {
    // Les portes de la chambre et de la salle d'eau, là où l'iPhone les dessine à l'ouverture (402 × 874).
    for (nom, x, y) in [("chambre", 239.0, 417.0), ("salle-d-eau", 239.0, 490.0)] {
      taper(x, y); photo("porte-\(nom)"); let la = voir(fermer).exists; dire(la, "toucher la porte \(nom) ouvre sa fiche")
      if la {
        if nom == "chambre" { taper(282, 805); let sens = voir("Sens d’ouverture"); dire(sens.exists && sens.isHittable, "« Sens » est à portée"); if sens.exists && sens.isHittable { sens.tap(); sleep(1) }; photo("porte-\(nom)-retouche") }
        if voir(fermer).exists { voir(fermer).tap() }; usleep(900_000); photo("porte-\(nom)-fermee")
        // Le message ne reste que cinq secondes : lui d'abord.
        if nom == "chambre" { let a = app.descendants(matching: .any).matching(NSPredicate(format: "label == %@", "Annuler")).firstMatch; dire(a.exists && !voir("Terminer").exists && voir("Plan modifié").exists, "« Plan modifié. Annuler », en lecture"); if a.exists { a.tap(); sleep(1); photo("porte-\(nom)-annulee") } }
        dire(!voir("Terminer").exists && voir("Édition").exists, "fiche fermée : la lecture")
      } else { print(app.debugDescription.prefix(6000)) }
      sleep(6)
    }
    if mode == "elec" { taper(247, 513); photo("interrupteur"); dire(!voir(fermer).exists, "l’interrupteur ouvre sa fiche, pas la porte"); taper(201, 90); sleep(1); photo("interrupteur-referme") }
  }
  func pincements() {
    pincer("p1-vrille-8", 90, 2, degres: 8); pincer("p2-retour-moins-8", 180, 0.5, degres: -8)
    dire(!voir("Terminer").exists, "pincer n’ouvre rien"); pincer("p3-tourne-40", 120, 1.3, degres: 40)
  }
  func testPlan() { ouvrir(elec: false); parcours(); pincements() }
  func testElec() { ouvrir(elec: true); parcours(); pincements() }
}
