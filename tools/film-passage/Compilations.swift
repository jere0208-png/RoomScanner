import Foundation
import Metal
import ObjectiveC
import QuartzCore

/**
 CHAQUE PROGRAMME QUE LA CARTE GRAPHIQUE FAIT COMPILER, au journal : son temps, sa
 source, ses réglages. Sur les copies d'essai seulement (voir `atelier.py`).
 */
enum Compilations {
  private typealias Source = @convention(c) (AnyObject, Selector, NSString, MTLCompileOptions?, AnyObject?, UnsafeMutableRawPointer?) -> Unmanaged<AnyObject>?
  private typealias BlocSource = @convention(block) (AnyObject, NSString, MTLCompileOptions?, AnyObject?, UnsafeMutableRawPointer?) -> Unmanaged<AnyObject>?
  private typealias Etat = @convention(c) (AnyObject, Selector, MTLRenderPipelineDescriptor, UnsafeMutableRawPointer?) -> Unmanaged<AnyObject>?
  private typealias BlocEtat = @convention(block) (AnyObject, MTLRenderPipelineDescriptor, UnsafeMutableRawPointer?) -> Unmanaged<AnyObject>?

  static func noter() {
    guard let puce = MTLCreateSystemDefaultDevice(), let classe: AnyClass = object_getClass(puce) else { return }
    autres(classe)
    let s = NSSelectorFromString("newLibraryWithSource:options:compilerTask:error:")
    if let m = class_getInstanceMethod(classe, s) {
      let avant = unsafeBitCast(method_getImplementation(m), to: Source.self)
      let bloc: BlocSource = { ici, source, options, tache, erreur in
        let t = CACurrentMediaTime()
        let r = avant(ici, s, source, options, tache, erreur)
        let ms = Int((CACurrentMediaTime() - t) * 1000)
        let reglages = (options?.preprocessorMacros ?? [:]).map { "\($0.key)=\($0.value)" }.sorted().joined(separator: ";")
        JournalDuPassage.partage.noter("programme \(ms) \(source.length) \(empreinte(source)) \(reglages.replacingOccurrences(of: "\n", with: " ")) PAR \(appelants())")
        return r
      }
      method_setImplementation(m, imp_implementationWithBlock(bloc))
    } else {
      JournalDuPassage.partage.noter("programme introuvable")
    }
    let e = NSSelectorFromString("newRenderPipelineStateWithDescriptor:error:")
    if let m = class_getInstanceMethod(classe, e) {
      let avant = unsafeBitCast(method_getImplementation(m), to: Etat.self)
      let bloc: BlocEtat = { ici, d, erreur in
        let t = CACurrentMediaTime()
        let r = avant(ici, e, d, erreur)
        let ms = Int((CACurrentMediaTime() - t) * 1000)
        let c = d.colorAttachments[0]
        JournalDuPassage.partage.noter(
          "etat-gpu \(ms) \(d.vertexFunction?.name ?? "-") \(d.fragmentFunction?.name ?? "-") x\(d.rasterSampleCount) c\(c?.pixelFormat.rawValue ?? 0) m\(c?.isBlendingEnabled ?? false) \(d.label ?? "") PAR \(appelants())")
        return r
      }
      method_setImplementation(m, imp_implementationWithBlock(bloc))
    }
  }

  /// Qui, dans SceneKit, demande ce programme.
  private static func appelants() -> String {
    Thread.callStackSymbols.filter { $0.contains("SceneKit") }.prefix(7).map { l in
      let m = l.split(separator: " ", omittingEmptySubsequences: true)
      return m.count > 3 ? String(m[3].prefix(44)) : "?"
    }.joined(separator: "<") + (Thread.isMainThread ? " PRINCIPAL" : "")
  }

  private typealias EtatMiroir = @convention(c) (AnyObject, Selector, MTLRenderPipelineDescriptor, UInt, UnsafeMutableRawPointer?, UnsafeMutableRawPointer?) -> Unmanaged<AnyObject>?
  private typealias BlocEtatMiroir = @convention(block) (AnyObject, MTLRenderPipelineDescriptor, UInt, UnsafeMutableRawPointer?, UnsafeMutableRawPointer?) -> Unmanaged<AnyObject>?
  private typealias SourceSimple = @convention(c) (AnyObject, Selector, NSString, MTLCompileOptions?, UnsafeMutableRawPointer?) -> Unmanaged<AnyObject>?
  private typealias BlocSourceSimple = @convention(block) (AnyObject, NSString, MTLCompileOptions?, UnsafeMutableRawPointer?) -> Unmanaged<AnyObject>?

  private static func autres(_ classe: AnyClass) {
    var c: AnyClass? = classe
    var noms: [String] = []
    while let k = c {
      var n: UInt32 = 0
      if let l = class_copyMethodList(k, &n) {
        for i in 0..<Int(n) {
          let nom = NSStringFromSelector(method_getName(l[i]))
          if nom.hasPrefix("newLibraryWith") || nom.hasPrefix("newRenderPipelineStateWithD") { noms.append(nom) }
        }
        free(l)
      }
      c = class_getSuperclass(k)
    }
    JournalDuPassage.partage.noter("methodes " + noms.joined(separator: " "))
    let e = NSSelectorFromString("newRenderPipelineStateWithDescriptor:options:reflection:error:")
    if let m = class_getInstanceMethod(classe, e) {
      let avant = unsafeBitCast(method_getImplementation(m), to: EtatMiroir.self)
      let bloc: BlocEtatMiroir = { ici, d, o, miroir, erreur in
        let t = CACurrentMediaTime()
        let r = avant(ici, e, d, o, miroir, erreur)
        let c = d.colorAttachments[0]
        JournalDuPassage.partage.noter(
          "etat-miroir \(Int((CACurrentMediaTime() - t) * 1000)) \(d.vertexFunction?.name ?? "-") \(d.fragmentFunction?.name ?? "-") x\(d.rasterSampleCount) c\(c?.pixelFormat.rawValue ?? 0) m\(c?.isBlendingEnabled ?? false) \(d.label ?? "") PAR \(appelants())")
        return r
      }
      method_setImplementation(m, imp_implementationWithBlock(bloc))
    }
    let s = NSSelectorFromString("newLibraryWithSource:options:error:")
    if let m = class_getInstanceMethod(classe, s) {
      let avant = unsafeBitCast(method_getImplementation(m), to: SourceSimple.self)
      let bloc: BlocSourceSimple = { ici, source, options, erreur in
        let t = CACurrentMediaTime()
        let r = avant(ici, s, source, options, erreur)
        let reglages = (options?.preprocessorMacros ?? [:]).map { "\($0.key)=\($0.value)" }.sorted().joined(separator: ";")
        JournalDuPassage.partage.noter("source \(Int((CACurrentMediaTime() - t) * 1000)) \(source.length) \(empreinte(source)) \(reglages.replacingOccurrences(of: "\n", with: " ")) PAR \(appelants())")
        return r
      }
      method_setImplementation(m, imp_implementationWithBlock(bloc))
    }
  }

  private static func empreinte(_ s: NSString) -> String {
    var h: UInt64 = 14_695_981_039_346_656_037
    for o in (s as String).utf8 { h = (h ^ UInt64(o)) &* 1_099_511_628_211 }
    return String(h, radix: 16)
  }
}
