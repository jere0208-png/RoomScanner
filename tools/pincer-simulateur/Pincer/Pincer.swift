// LE NOM D'UNE PIÈCE, APRÈS UN VRAI ZOOM. Le patron, sur son iPhone (31/12/2026) :
// « en zoomant, sur un nom de pièces, celui-ci devient illisible ». Le navigateur
// de nos bancs redessine le mot et ne pouvait pas le voir ; aucun parcours de
// l'iPhone simulé ne pinçait. Celui-ci pince sur « Chambre », prend le nom sous
// les doigts et au repos, et refuse des lettres floues.
import XCTest

final class Pincer: XCTestCase {
  let env = ProcessInfo.processInfo.environment
  /// L'écart le plus fort entre deux points voisins de l'écran. Net : 125 à 208. Flou, comme chez le patron : 25 à 63.
  let nettete = 90

  func testLeNomResteNet() {
    continueAfterFailure = true
    let app = XCUIApplication(bundleIdentifier: env["APP_ID"] ?? ""); app.activate(); sleep(2)
    let e = app.frame.size, chambre = CGPoint(x: e.width * 0.735, y: e.height * 0.372)
    for (n, fois) in [("1", 2.0), ("2", 2.25), ("3", 1.6)] { pincer("18-zoom-\(n)", chambre, 60, fois) }
    pincer("18-zoom-4-tourne", chambre, 200, 0.5, tour: 0.4)
  }

  func pincer(_ nom: String, _ m: CGPoint, _ ecart: CGFloat, _ fois: CGFloat, tour: CGFloat = 0) {
    let fini = expectation(description: nom)
    deuxDoigts(m, ecart, .pi / 2, fois, tour, 2.5) { e in if let e { XCTFail("le pincement est refusé : \(e)") }; fini.fulfill() }
    usleep(1_500_000); juger("\(nom)-doigts", m)
    wait(for: [fini], timeout: 20); sleep(2); juger("\(nom)-repos", m)
  }

  func juger(_ nom: String, _ m: CGPoint) {
    let image = XCUIScreen.main.screenshot().image
    try? image.pngData()?.write(to: URL(fileURLWithPath: "\(env["DOSSIER"] ?? "/tmp")/\(env["THEME"] ?? "clair")-\(nom).png"))
    let k = image.scale, cadre = CGRect(x: (m.x - 45) * k, y: (m.y - 22) * k, width: 90 * k, height: 44 * k).integral
    guard let c = image.cgImage?.cropping(to: cadre) else { return XCTFail("\(nom) : pas d'image") }
    let l = c.width, h = c.height; var p = [UInt8](repeating: 0, count: l * h)
    CGContext(data: &p, width: l, height: h, bitsPerComponent: 8, bytesPerRow: l, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: 0)?.draw(c, in: CGRect(x: 0, y: 0, width: l, height: h))
    var pire = 0
    for y in 0..<h { for x in 1..<l { pire = max(pire, abs(Int(p[y * l + x]) - Int(p[y * l + x - 1]))) } }
    print("NETTETÉ \(nom) : \(pire)")
    XCTAssertGreaterThan(pire, nettete, "\(nom) : le nom de la pièce est flou, ou n'est plus là")
  }
}
