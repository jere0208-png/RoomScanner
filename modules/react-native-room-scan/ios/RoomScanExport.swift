import Foundation
import UIKit
import React

/// Reçoit un PDF encodé en base64 depuis le JS, l'écrit dans un fichier
/// temporaire et ouvre la feuille de partage iOS (AirDrop, Mail, Fichiers…).
@objc(RoomScanExport)
class RoomScanExport: NSObject {

  @objc static func requiresMainQueueSetup() -> Bool { false }

  /**
   OÙ S'ÉCRIT CE QU'ON PARTAGE — un dossier à part, vidé au lancement
   suivant (`viderLesPartages`, dans AppDelegate). Ces fichiers portent le
   nom et l'adresse d'un client, et rien ne les effaçait. Pas d'effacement
   après l'envoi : Mail ou AirDrop peuvent encore lire le fichier.
   */
  private static func adresseDePartage(_ filename: String) throws -> URL {
    let dossier = FileManager.default.temporaryDirectory
      .appendingPathComponent("partages", isDirectory: true)
    try FileManager.default.createDirectory(at: dossier, withIntermediateDirectories: true)
    return dossier.appendingPathComponent(filename)
  }

  /**
   LE CODE D'UNE ÉCRITURE RATÉE. Le message du système est traduit : sur un
   iPhone français, l'app n'y reconnaissait pas toujours le stockage plein.
   `ENOSPC`, lui, ne change pas de langue. La cause peut être un cran
   dessous (`NSUnderlyingErrorKey`).
   */
  private static func codeDEcriture(_ error: Error) -> String {
    var suivante: NSError? = error as NSError
    while let e = suivante {
      if e.domain == NSCocoaErrorDomain && e.code == NSFileWriteOutOfSpaceError { return "ENOSPC" }
      if e.domain == NSPOSIXErrorDomain && e.code == Int(ENOSPC) { return "ENOSPC" }
      suivante = e.userInfo[NSUnderlyingErrorKey] as? NSError
    }
    return "WRITE_FAILED"
  }

  @objc func sharePDF(_ base64: String,
                      filename: String,
                      resolve: @escaping RCTPromiseResolveBlock,
                      reject: @escaping RCTPromiseRejectBlock) {
    guard let data = Data(base64Encoded: base64) else {
      reject("BAD_DATA", "PDF base64 invalide", nil)
      return
    }
    let url: URL
    do {
      url = try Self.adresseDePartage(filename)
      try data.write(to: url, options: .atomic)
    } catch {
      reject(Self.codeDEcriture(error), error.localizedDescription, error)
      return
    }

    presentShareSheet(url: url, resolve: resolve, reject: reject)
  }

  /// Écrit un texte (OBJ, CSV…) en fichier temporaire et ouvre le partage.
  @objc func shareText(_ content: String,
                       filename: String,
                       resolve: @escaping RCTPromiseResolveBlock,
                       reject: @escaping RCTPromiseRejectBlock) {
    let url: URL
    do {
      url = try Self.adresseDePartage(filename)
      try content.write(to: url, atomically: true, encoding: .utf8)
    } catch {
      reject(Self.codeDEcriture(error), error.localizedDescription, error)
      return
    }
    presentShareSheet(url: url, resolve: resolve, reject: reject)
  }

  /// Retrouve un fichier même si le chemin absolu date d'une ancienne
  /// installation : l'UUID du conteneur change à chaque réinstallation,
  /// mais les Documents sont migrés — on re-résout par le nom de fichier.
  static func resolveFile(_ path: String) -> URL? {
    let clean = path.hasPrefix("file://") ? String(path.dropFirst(7)) : path
    let url = URL(fileURLWithPath: clean)
    if FileManager.default.fileExists(atPath: url.path) { return url }
    let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    let candidate = docs.appendingPathComponent(url.lastPathComponent)
    if FileManager.default.fileExists(atPath: candidate.path) { return candidate }
    // Les photos de repérage vivent dans leur sous-dossier : on les y
    // cherche aussi (voir `RoomScanPhoto.resolvePhoto`).
    return RoomScanPhoto.resolvePhoto(clean)
  }

  /// Partage un fichier local existant (image, .usdz…) via la feuille iOS.
  @objc func shareFile(_ path: String,
                       resolve: @escaping RCTPromiseResolveBlock,
                       reject: @escaping RCTPromiseRejectBlock) {
    guard let url = RoomScanExport.resolveFile(path) else {
      reject("NOT_FOUND", "Fichier introuvable : \(path)", nil)
      return
    }
    presentShareSheet(url: url, resolve: resolve, reject: reject)
  }

  private func presentShareSheet(url: URL,
                                 resolve: @escaping RCTPromiseResolveBlock,
                                 reject: @escaping RCTPromiseRejectBlock) {
    DispatchQueue.main.async {
      guard let root = UIApplication.shared.connectedScenes
        .compactMap({ ($0 as? UIWindowScene)?.keyWindow })
        .first?.rootViewController else {
        reject("NO_VIEW", "Aucune vue pour présenter le partage", nil)
        return
      }
      Self.presentWhenReady(root: root, url: url, tries: 0)
      resolve(true)
    }
  }

  /**
   Présente la feuille de partage, mais pas avant que l'écran soit libre.

   iOS ne présente pas deux contrôleurs à la fois, et une fenêtre en train
   de se fermer reste en place quelques dixièmes de seconde : présenter
   dessus **ne fait rien du tout**, sans la moindre erreur ni exception.
   C'est ce qui rendait « Image », « Modèle 3D » et « Liste du matériel »
   muets au clic — le partage était demandé pendant que la fenêtre de choix
   se refermait. Le PDF, lui, marchait : il passe par un changement d'écran.

   On attend donc que plus rien ne soit en cours de fermeture, par pas de
   100 ms, une seconde au maximum.
   */
  private static func presentWhenReady(root: UIViewController, url: URL, tries: Int) {
    var top = root
    while let presented = top.presentedViewController, !presented.isBeingDismissed {
      top = presented
    }
    if (top.isBeingDismissed || top.presentedViewController != nil), tries < 10 {
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) {
        presentWhenReady(root: root, url: url, tries: tries + 1)
      }
      return
    }
    let sheet = UIActivityViewController(activityItems: [url],
                                         applicationActivities: nil)
    // iPad : la feuille exige un point d'ancrage.
    sheet.popoverPresentationController?.sourceView = top.view
    sheet.popoverPresentationController?.sourceRect = CGRect(
      x: top.view.bounds.midX, y: top.view.bounds.midY, width: 0, height: 0)
    top.present(sheet, animated: true)
  }
}
