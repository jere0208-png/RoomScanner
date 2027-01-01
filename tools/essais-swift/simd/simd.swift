// Le strict nécessaire de `simd` pour dérouler nos essais sur Linux, où le
// cadre d'Apple n'existe pas. Ne part jamais dans l'app.
import Foundation

public func simd_dot(_ a: SIMD3<Float>, _ b: SIMD3<Float>) -> Float { (a * b).sum() }
public func simd_length(_ a: SIMD3<Float>) -> Float { simd_dot(a, a).squareRoot() }
public func simd_distance(_ a: SIMD3<Float>, _ b: SIMD3<Float>) -> Float { simd_length(a - b) }
public func simd_normalize(_ a: SIMD3<Float>) -> SIMD3<Float> { a / simd_length(a) }

public func simd_dot(_ a: SIMD2<Float>, _ b: SIMD2<Float>) -> Float { (a * b).sum() }
public func simd_length(_ a: SIMD2<Float>) -> Float { simd_dot(a, a).squareRoot() }
public func simd_distance(_ a: SIMD2<Float>, _ b: SIMD2<Float>) -> Float { simd_length(a - b) }
public func simd_normalize(_ a: SIMD2<Float>) -> SIMD2<Float> { a / simd_length(a) }

public struct simd_float4x4 {
  public var columns: (SIMD4<Float>, SIMD4<Float>, SIMD4<Float>, SIMD4<Float>)
  public init(columns: (SIMD4<Float>, SIMD4<Float>, SIMD4<Float>, SIMD4<Float>)) { self.columns = columns }

  public static func * (m: simd_float4x4, v: SIMD4<Float>) -> SIMD4<Float> {
    m.columns.0 * v.x + m.columns.1 * v.y + m.columns.2 * v.z + m.columns.3 * v.w
  }

  /// Un déplacement rigide (rotation puis translation) : le seul cas employé ici.
  public var inverse: simd_float4x4 {
    let (a, b, c, d) = columns
    func p(_ u: SIMD4<Float>) -> Float { u.x * d.x + u.y * d.y + u.z * d.z }
    return simd_float4x4(columns: (
      SIMD4(a.x, b.x, c.x, 0), SIMD4(a.y, b.y, c.y, 0), SIMD4(a.z, b.z, c.z, 0),
      SIMD4(-p(a), -p(b), -p(c), 1)))
  }
}
