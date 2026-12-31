// Le strict nécessaire d'ARKit pour lire un maillage fabriqué, sur Linux : le
// vrai `RoomScanMaillage.swift` de l'app s'y déroule. Ne part jamais dans l'app.
import Foundation
import simd

public final class Tampon {
  let p: UnsafeMutableRawPointer
  public init(_ octets: [UInt8]) {
    p = UnsafeMutableRawPointer.allocate(byteCount: max(1, octets.count), alignment: 16)
    octets.withUnsafeBytes { if let b = $0.baseAddress { p.copyMemory(from: b, byteCount: octets.count) } }
  }
  deinit { p.deallocate() }
  public func contents() -> UnsafeMutableRawPointer { p }
}

public final class ARGeometrySource {
  public let buffer: Tampon
  public let count: Int
  public let offset = 0
  public let stride: Int
  public init(_ b: Tampon, count: Int, stride: Int) { buffer = b; self.count = count; self.stride = stride }
}

public final class ARGeometryElement {
  public let buffer: Tampon
  public let count: Int
  public let bytesPerIndex = 4
  public let indexCountPerPrimitive = 3
  public init(_ b: Tampon, count: Int) { buffer = b; self.count = count }
}

public final class ARMeshGeometry {
  public let vertices: ARGeometrySource
  public let faces: ARGeometryElement
  public let classification: ARGeometrySource?
  public init(sommets: [SIMD3<Float>], faces f: [UInt32], classes: [UInt8]) {
    func octets<T>(_ v: [T]) -> [UInt8] { v.withUnsafeBytes { Array($0) } }
    vertices = ARGeometrySource(Tampon(octets(sommets.flatMap { [$0.x, $0.y, $0.z] })), count: sommets.count, stride: 12)
    faces = ARGeometryElement(Tampon(octets(f)), count: f.count / 3)
    classification = ARGeometrySource(Tampon(classes), count: classes.count, stride: 1)
  }
}

public class ARAnchor {
  public let identifier = UUID()
  public let transform: simd_float4x4
  public init(transform: simd_float4x4) { self.transform = transform }
}

public final class ARMeshAnchor: ARAnchor {
  public let geometry: ARMeshGeometry
  public init(transform: simd_float4x4, geometry: ARMeshGeometry) {
    self.geometry = geometry
    super.init(transform: transform)
  }
}

public final class ARFrame { public var anchors: [ARAnchor] = [] }
public final class ARSession { public var currentFrame: ARFrame? }
