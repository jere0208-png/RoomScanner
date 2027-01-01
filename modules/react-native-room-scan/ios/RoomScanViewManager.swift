import Foundation
import RoomPlan
import React

@objc(RoomScanViewManager)
class RoomScanViewManager: RCTViewManager {

  override static func requiresMainQueueSetup() -> Bool { true }

  override func view() -> UIView! {
    #if targetEnvironment(simulator)
    // Un scan inventé, pour voir sans iPhone (voir `EssaiDuScan`).
    if EssaiDuScan.actif { return EssaiDuScan.shared.faireLaVue() }
    #endif
    if #available(iOS 16.0, *), RoomCaptureSession.isSupported {
      return RoomScanManager.shared.makeContainer()
    }
    // Fallback sur appareil non supporté : vue noire, le JS affiche le message.
    let fallback = UIView()
    fallback.backgroundColor = .black
    return fallback
  }
}
