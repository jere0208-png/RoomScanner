import Foundation
import RoomPlan
import AVFoundation
import React

@objc(RoomScanModule)
class RoomScanModule: NSObject {

  @objc static func requiresMainQueueSetup() -> Bool { false }

  @objc func cameraStatus(_ resolve: RCTPromiseResolveBlock,
                          reject: RCTPromiseRejectBlock) {
    #if targetEnvironment(simulator)
    if EssaiDuScan.actif { return resolve("granted") }
    #endif
    switch AVCaptureDevice.authorizationStatus(for: .video) {
    case .authorized: resolve("granted")
    case .notDetermined: resolve("undetermined")
    default: resolve("denied")
    }
  }

  @objc func requestCamera(_ resolve: @escaping RCTPromiseResolveBlock,
                           reject: @escaping RCTPromiseRejectBlock) {
    AVCaptureDevice.requestAccess(for: .video) { granted in
      resolve(granted)
    }
  }

  /// Torche pendant le scan (fonctionne pendant une session ARKit).
  @objc func setTorch(_ on: Bool,
                      resolve: RCTPromiseResolveBlock,
                      reject: RCTPromiseRejectBlock) {
    guard let device = AVCaptureDevice.default(for: .video), device.hasTorch else {
      resolve(false)
      return
    }
    // La torche allumée d'elle-même (il faisait sombre) qu'on éteint à la
    // main ne se rallume plus seule : voir `allumerLaTorche`.
    if #available(iOS 16.0, *) { RoomScanManager.shared.torcheManuelle(on) }
    do {
      try device.lockForConfiguration()
      device.torchMode = on ? .on : .off
      device.unlockForConfiguration()
      resolve(true)
    } catch {
      resolve(false)
    }
  }

  @objc func isSupported(_ resolve: RCTPromiseResolveBlock,
                         reject: RCTPromiseRejectBlock) {
    #if targetEnvironment(simulator)
    if EssaiDuScan.actif { return resolve(true) }
    #endif
    if #available(iOS 16.0, *) {
      resolve(RoomCaptureSession.isSupported)   // false sans LiDAR
    } else {
      resolve(false)
    }
  }

  @objc func startRoomScan(_ resolve: RCTPromiseResolveBlock,
                           reject: RCTPromiseRejectBlock) {
    #if targetEnvironment(simulator)
    if EssaiDuScan.actif {
      EssaiDuScan.shared.demarrer(neuf: true)
      return resolve(nil)
    }
    #endif
    guard #available(iOS 16.0, *), RoomCaptureSession.isSupported else {
      reject("UNSUPPORTED", "RoomPlan nécessite un appareil LiDAR sous iOS 16+", nil)
      return
    }
    RoomScanManager.shared.start()
    resolve(nil)
  }

  /**
   UN PASSAGE DE PLUS, qui S'AJOUTE au logement déjà relevé.

   Un appartement ne se scanne pas toujours d'un trait : on relève le
   séjour, on ferme une porte, on relève la chambre. Chaque passage
   écrasait le précédent — il fallait recoller les pièces à la main.
   `StructureBuilder` (iOS 17) les aligne ; ici on lui garde la matière.
   */
  @objc func startAdditionalScan(_ resolve: @escaping RCTPromiseResolveBlock,
                                 reject: @escaping RCTPromiseRejectBlock) {
    guard #available(iOS 17.0, *), RoomCaptureSession.isSupported else {
      reject(
        "UNSUPPORTED",
        "La réunion de plusieurs relevés demande iOS 17 et un appareil LiDAR",
        nil,
      )
      return
    }
    // Rend vrai s'il faudra d'abord se reconnaître : l'écran s'ouvre sur ce qu'il faut viser.
    DispatchQueue.main.async {
      RoomScanManager.shared.start(fresh: true, additif: true)
      resolve(RoomScanManager.shared.raccordVoulu)
    }
  }

  @objc func stopRoomScan(_ resolve: @escaping RCTPromiseResolveBlock,
                          reject: @escaping RCTPromiseRejectBlock) {
    #if targetEnvironment(simulator)
    if EssaiDuScan.actif {
      EssaiDuScan.shared.arreter("terminer")
      return reject("ESSAI", "Scan d’essai terminé", nil)
    }
    #endif
    guard #available(iOS 16.0, *) else {
      reject("UNSUPPORTED", "iOS 16 requis", nil)
      return
    }
    RoomScanManager.shared.stop(resolve: resolve, reject: reject)
  }

  @objc func pauseRoomScan() {
    #if targetEnvironment(simulator)
    if EssaiDuScan.actif { return EssaiDuScan.shared.arreter("pause") }
    #endif
    if #available(iOS 16.0, *) { RoomScanManager.shared.pause() }
  }

  /// La croix « Abandonner » : la session s'éteint pour de bon (voir `abandonner`).
  @objc func abandonRoomScan() {
    #if targetEnvironment(simulator)
    if EssaiDuScan.actif { return EssaiDuScan.shared.arreter("abandon") }
    #endif
    if #available(iOS 16.0, *) { RoomScanManager.shared.abandonner() }
  }

  /// On refait le dernier scan : il se met de côté (voir `mettreDeCote`).
  @objc func mettreDeCoteLeScan(_ jeton: NSNumber) {
    if #available(iOS 16.0, *) { RoomScanManager.shared.mettreDeCote(jeton.intValue) }
  }

  /// Le relevé d'avant revient, avec ses passages.
  @objc func reprendreDeCote(_ jeton: NSNumber) {
    if #available(iOS 16.0, *) { RoomScanManager.shared.reprendreDeCote(jeton.intValue) }
  }

  /// Plus rien ne mène aux autres : ils s'oublient.
  @objc func garderDeCote(_ jetons: [NSNumber]) {
    if #available(iOS 16.0, *) { RoomScanManager.shared.garderDeCote(jetons.map { $0.intValue }) }
  }

  /// Le relevé d'un scan coupé net ; `null` s'il n'y en a pas (voir `CopieDeSecours`).
  @objc func prendreLeSecours(_ resolve: @escaping RCTPromiseResolveBlock,
                              reject: @escaping RCTPromiseRejectBlock) {
    guard #available(iOS 16.0, *) else {
      resolve(nil)
      return
    }
    DispatchQueue.main.async { RoomScanManager.shared.secours.prendre { resolve($0) } }
  }

  /// Le plan est sur le disque : sa copie ne sert plus.
  @objc func effacerLeSecours() {
    if #available(iOS 16.0, *) {
      DispatchQueue.main.async { RoomScanManager.shared.secours.oublier() }
    }
  }

  /// Le disque n'a pas voulu du plan : la copie se relira comme la première fois.
  @objc func garderLeSecours() {
    if #available(iOS 16.0, *) {
      DispatchQueue.main.async { RoomScanManager.shared.secours.garder() }
    }
  }

  /// Coffres sûrs, ou ce qui manque pour en juger : l'habillage du scan les montre (voir `LectureEnDirect`).
  @objc func montrerEnDirect(_ lectures: NSArray) {
    if #available(iOS 16.0, *) {
      RoomScanManager.shared.montrerEnDirect(lectures.compactMap { $0 as? [String: Any] })
    }
  }

  @objc func resumeRoomScan() {
    #if targetEnvironment(simulator)
    if EssaiDuScan.actif { return EssaiDuScan.shared.demarrer(neuf: false) }
    #endif
    if #available(iOS 16.0, *) { RoomScanManager.shared.resume() }
  }
}
