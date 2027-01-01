import UIKit
public typealias RCTDirectEventBlock = ([AnyHashable: Any]?) -> Void
public typealias RCTBubblingEventBlock = ([AnyHashable: Any]?) -> Void
public typealias RCTResponseSenderBlock = ([Any]?) -> Void
public typealias RCTPromiseResolveBlock = (Any?) -> Void
public typealias RCTPromiseRejectBlock = (String?, String?, Error?) -> Void
open class RCTViewManager: NSObject {
  open func view() -> UIView! { nil }
  open class func requiresMainQueueSetup() -> Bool { true }
}
