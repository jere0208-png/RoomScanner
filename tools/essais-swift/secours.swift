/*
  LA COPIE DE SECOURS DU SCAN, sur un vrai disque : elle s'écrit toutes les dix
  secondes, d'un coup, se lit deux fois au plus, et rien de ce qu'on y met ne peut
  faire tomber l'app.
*/
import Foundation

func laCopieDeSecours() {
  let dossier = FileManager.default.temporaryDirectory
    .appendingPathComponent("secours-\(UUID().uuidString)", isDirectory: true)
  defer { try? FileManager.default.removeItem(at: dossier) }
  let fichier = dossier.appendingPathComponent("releve.json")
  func present() -> Bool { FileManager.default.fileExists(atPath: fichier.path) }
  /// Ce qu'un lancement neuf y trouve.
  func relire(_ c: CopieDeSecours) -> [String: Any]? {
    var lu: String?
    c.prendre { lu = $0 }
    c.vider()
    guard let d = lu?.data(using: .utf8) else { return nil }
    return try? JSONSerialization.jsonObject(with: d) as? [String: Any]
  }
  let murs: (Int) -> [String: Any] = { n in
    ["surfaces": (0..<n).map { ["id": "m\($0)", "transform": [Float](repeating: 0.1, count: 16)] as [String: Any] }]
  }
  let depart = Date(timeIntervalSince1970: 1_800_000_000)

  let scan = CopieDeSecours(dossier: dossier)
  scan.ecrire(a: depart) { murs(4) }
  scan.vider()
  verifier("sans scan, rien ne s'écrit", !present())
  scan.ouvrir(neuf: true)
  verifier("deux murs ne se recopient pas", !scan.due(murs: 2, a: depart))
  verifier("la première pièce vue se recopie sans attendre", scan.due(murs: 3, a: depart))
  scan.ecrire(a: depart) { murs(4) }
  verifier("puis toutes les dix secondes",
           !scan.due(murs: 4, a: depart.addingTimeInterval(9)) && scan.due(murs: 4, a: depart.addingTimeInterval(10)))
  scan.ecrire(a: depart.addingTimeInterval(10)) { murs(5) }
  scan.ecrire { ["surfaces": [Float.nan]] }
  scan.ecrire { nil }
  scan.vider()
  verifier("un seul fichier", (try? FileManager.default.contentsOfDirectory(atPath: dossier.path).count) == 1)
  verifier("pendant le scan, personne ne la reprend", relire(scan) == nil && present())

  // L'app tombe : un autre lancement, une autre instance.
  let relance = CopieDeSecours(dossier: dossier)
  let lu = relire(relance)
  verifier("à la relance, la dernière vue revient, un nombre fou écarté",
           (lu?["surfaces"] as? [Any])?.count == 5 && (lu?["at"] as? Double) == 1_800_000_010_000)
  verifier("l'app fermée avant de l'avoir écrite : elle revient, une fois",
           relire(CopieDeSecours(dossier: dossier)) != nil && relire(relance) == nil && !present())

  // Disque plein : le plan n'a pas pu s'écrire, autant de lancements qu'il faut.
  scan.ouvrir(neuf: true)
  scan.ecrire { murs(4) }
  scan.fermer()
  scan.vider()
  var rendues = 0
  for _ in 0..<5 {
    let c = CopieDeSecours(dossier: dossier)
    if relire(c) != nil { rendues += 1 }
    c.garder()
    c.vider()
  }
  verifier("disque plein, elle revient à chaque lancement", rendues == 5)
  _ = relire(relance)
  relance.oublier()
  verifier("le plan enfin écrit, il n'en reste rien",
           relire(relance) == nil && (try? FileManager.default.contentsOfDirectory(atPath: dossier.path).isEmpty) == true)

  // La fin normale : le plan est sur le disque, puis la copie s'efface.
  scan.ouvrir(neuf: true)
  scan.ecrire { murs(4) }
  scan.oublier()
  scan.vider()
  verifier("le plan d'avant n'efface pas le scan commencé depuis", present())
  scan.fermer()
  scan.ecrire { murs(6) }
  scan.oublier()
  scan.vider()
  verifier("la fin normale l'efface, et rien ne la réécrit", !present())

  scan.ouvrir(neuf: true)
  scan.ecrire { murs(4) }
  scan.ouvrir(neuf: false)
  scan.vider()
  verifier("une reprise après pause la garde", present())
  scan.ouvrir(neuf: true)
  scan.vider()
  verifier("un scan neuf l'efface", !present())

  // Une copie abîmée se rend telle quelle : c'est le JavaScript qui l'écarte.
  try? Data([0xFF, 0xFE, 0x00]).write(to: fichier)
  verifier("illisible, elle s'en va sans bruit",
           (0..<3).allSatisfy { _ in relire(CopieDeSecours(dossier: dossier)) == nil }
             && (try? FileManager.default.contentsOfDirectory(atPath: dossier.path).isEmpty) == true)

  // Ce qu'elle coûte : un logement de quatre-vingts surfaces et quarante meubles.
  let gros = murs(120)
  scan.ouvrir(neuf: true)
  let t = Date()
  for _ in 0..<20 { scan.ecrire { gros } }
  let file = Date().timeIntervalSince(t) * 1000
  scan.vider()
  let ms = Date().timeIntervalSince(t) * 1000 / 20
  let octets = (try? Data(contentsOf: fichier).count) ?? 0
  verifier("un grand logement s'écrit en moins de 50 ms, hors du fil principal (Linux)",
           ms < 50 && file < ms * 20, String(format: "%.1f ms, %d ko", ms, octets / 1000))

  // Et la règle du relief après un plantage.
  func renonce(_ n: Int, _ a: Int, _ b: Int) -> Bool { RegleDuRelief.renonceApresPlantage(deSuite: n, ios: a, b) }
  verifier("iOS 27.0 à 27.2 : un plantage garde le relief, deux de suite le coupent",
           (0...2).allSatisfy { !renonce(1, 27, $0) && renonce(2, 27, $0) && renonce(3, 27, $0) })
  verifier("ailleurs, un seul suffit, comme avant",
           renonce(1, 26, 2) && renonce(1, 27, 3) && renonce(1, 28, 0) && renonce(1, 17, 0))
}
