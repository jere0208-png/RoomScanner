// Le strict nécessaire pour compiler `RoomScanVisite.swift` sans React Native.
import UIKit
public typealias RCTDirectEventBlock = ([AnyHashable: Any]?) -> Void
public typealias RCTResponseSenderBlock = ([Any]?) -> Void
open class RCTViewManager: NSObject {
  open class func requiresMainQueueSetup() -> Bool { false }
  open func view() -> UIView! { nil }
}
