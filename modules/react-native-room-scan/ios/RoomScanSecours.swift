import Foundation

/**
 LA COPIE DE SECOURS DU SCAN — des développeurs rapportent que RoomPlan ferme
 l'app en plein relevé (iOS 27.0 à 27.2). Pendant un scan, l'app ne tenait que
 des comptes : un premier relevé coupé ne laissait rien.

 La dernière pièce vue se recopie donc toutes les dix secondes, dans UN SEUL
 fichier remplacé d'un coup : il est entier ou il n'est pas. Rien ici ne
 connaît RoomPlan ni ARKit, ce qui permet de le dérouler sans iPhone (voir
 `tools/essais-swift/secours.swift`).

 Tout s'appelle du fil principal ; tout ce qui touche au disque part sur une
 seule file, dans l'ordre : une écriture en retard ne ressuscite pas une copie
 effacée.
 */
final class CopieDeSecours {

  static let PAS: TimeInterval = 10
  /// En dessous, il n'y a rien à reprendre.
  static let MURS_MIN = 3

  private let file = DispatchQueue(label: "fr.echoplan.scan.secours", qos: .utility)
  private let dossier: URL
  private var fichier: URL { dossier.appendingPathComponent("releve.json") }
  /// La même, déjà rendue une fois.
  private var lue: URL { dossier.appendingPathComponent("releve-lu.json") }
  /// Un scan est en cours : on écrit, et personne ne reprend son propre relevé.
  private var ouverte = false
  private var derniere = Date.distantPast

  init(dossier: URL? = nil) {
    self.dossier = dossier
      ?? FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("secours", isDirectory: true)
  }

  /// Un relevé neuf efface la copie d'avant ; une reprise après pause la garde.
  func ouvrir(neuf: Bool) {
    ouverte = true
    derniere = .distantPast
    if neuf { effacer() }
  }

  /// Dix secondes sont passées, et il y a de quoi reprendre.
  func due(murs: Int, a maintenant: Date = Date()) -> Bool {
    ouverte && murs >= Self.MURS_MIN && maintenant.timeIntervalSince(derniere) >= Self.PAS
  }

  /// `contenu` se calcule sur la file de fond, lui aussi.
  func ecrire(a maintenant: Date = Date(), _ contenu: @escaping () -> [String: Any]?) {
    guard ouverte else { return }
    derniere = maintenant
    let dossier = self.dossier, fichier = self.fichier
    file.async {
      // Un nombre fou ferait lever `data(withJSONObject:)`, et rien ne rattrape cela en Swift.
      guard var objet = contenu() else { return }
      objet["at"] = (maintenant.timeIntervalSince1970 * 1000).rounded()
      guard JSONSerialization.isValidJSONObject(objet),
            let donnees = try? JSONSerialization.data(withJSONObject: objet) else { return }
      Self.preparer(dossier)
      // Disque plein : la copie d'avant reste, le scan n'en sait rien.
      try? donnees.write(to: fichier, options: .atomic)
    }
  }

  /// Le scan est fini, plus rien ne s'écrit. La copie attend que le plan soit sur le disque.
  func fermer() { ouverte = false }

  /// Le plan est sur le disque. Un autre scan déjà commencé garde la sienne.
  func oublier() {
    if !ouverte { effacer() }
  }

  func effacer() {
    let fichiers = [fichier, lue]
    file.async { for f in fichiers { try? FileManager.default.removeItem(at: f) } }
  }

  /// Le disque n'a pas voulu du plan qu'on en a tiré : elle se relira comme la
  /// première fois. `moveItem` n'écrase pas une copie plus neuve.
  func garder() {
    let fichier = self.fichier, lue = self.lue
    file.async { try? FileManager.default.moveItem(at: lue, to: fichier) }
  }

  /**
   REND LA COPIE, DEUX FOIS AU PLUS. L'app peut se fermer avant que le relevé
   soit écrit : la copie reste donc, sous un autre nom. Si c'est de la relire
   qui fait tomber l'app, la deuxième lecture l'efface avant de la rendre.
   */
  func prendre(_ rendre: @escaping (String?) -> Void) {
    guard !ouverte else {
      rendre(nil)
      return
    }
    let fichier = self.fichier, lue = self.lue
    file.async {
      let neuve = FileManager.default.fileExists(atPath: fichier.path)
      let donnees = try? Data(contentsOf: neuve ? fichier : lue)
      if donnees != nil {
        try? FileManager.default.removeItem(at: lue)
        if neuve { try? FileManager.default.moveItem(at: fichier, to: lue) }
      }
      rendre(donnees.flatMap { String(data: $0, encoding: .utf8) })
    }
  }

  /// Attend que la file soit vide : pour les essais seulement.
  func vider() { file.sync {} }

  /// Hors de la sauvegarde iCloud : ce n'est qu'un filet de quelques minutes.
  private static func preparer(_ dossier: URL) {
    guard !FileManager.default.fileExists(atPath: dossier.path) else { return }
    try? FileManager.default.createDirectory(at: dossier, withIntermediateDirectories: true)
    #if os(iOS)
    var hors = URLResourceValues()
    hors.isExcludedFromBackup = true
    var url = dossier
    try? url.setResourceValues(hors)
    #endif
  }
}
