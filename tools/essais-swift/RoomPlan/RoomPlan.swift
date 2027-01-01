// Le strict nécessaire de RoomPlan pour dérouler, sur Linux, ce que l'app dit
// d'une pièce pendant le scan. Ne part jamais dans l'app.
import Foundation
import simd

public struct CapturedRoom {
  public enum Confidence { case low, medium, high }
  public struct Surface {
    public let identifier: UUID
    public let dimensions: SIMD3<Float>
    public let transform: simd_float4x4
    public let confidence: Confidence
    public init(_ id: UUID, _ d: SIMD3<Float>, _ t: simd_float4x4, _ c: Confidence) {
      identifier = id; dimensions = d; transform = t; confidence = c
    }
  }
  public struct Object {
    public enum Category {
      case storage, refrigerator, stove, bed, sink, washerDryer, toilet, bathtub, oven, dishwasher, table, sofa, chair,
           fireplace, television, stairs
    }
    public let identifier: UUID
    public let dimensions: SIMD3<Float>
    public let transform: simd_float4x4
    public let confidence: Confidence
    public let category: Category
    public init(_ id: UUID, _ d: SIMD3<Float>, _ t: simd_float4x4, _ c: Confidence, _ k: Category) {
      identifier = id; dimensions = d; transform = t; confidence = c; category = k
    }
  }
  public var walls: [Surface] = []
  public var doors: [Surface] = []
  public var windows: [Surface] = []
  public var openings: [Surface] = []
  public var objects: [Object] = []
  public init() {}
}
