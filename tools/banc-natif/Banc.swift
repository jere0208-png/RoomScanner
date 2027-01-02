// LE BANC NATIF : la vraie vue `RoomScanVisite`, nourrie des tableaux que l'app lui envoie, photographiée et mesurée.
import Metal
import SceneKit
import UIKit

struct Vue: Decodable { let nom: String; let camera: [Double]?; let orbite: [Double]?; let geste: String? }
struct Scene: Decodable { let fichier: String; let nom: String?; let taille: [Double]?; let sansFoyers: Bool?; let soir: Bool?; let ouverte: Bool?; let mesurer: Bool?; let vues: [Vue] }

@main
final class Delegue: UIResponder, UIApplicationDelegate {
  var window: UIWindow?
  func application(_ a: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    let f = UIWindow(frame: CGRect(x: 0, y: 0, width: 390, height: 844))
    f.rootViewController = UIViewController(); f.makeKeyAndVisible(); window = f
    Task { @MainActor in await Banc.passer(f); exit(0) }
    return true
  }
}

@MainActor enum Banc {
  static let ou = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
  static func dire(_ s: String) { print(s); fflush(stdout) }
  static func dormir(_ s: Double) async { try? await Task.sleep(nanoseconds: UInt64(s * 1e9)) }

  static func passer(_ f: UIWindow) async {
    let bundle = Bundle.main.bundleURL
    let liste = try! JSONDecoder().decode([Scene].self, from: Data(contentsOf: bundle.appendingPathComponent("vues.json")))
    CompteurPoser(MTLCreateSystemDefaultDevice()!)
    let photos = !CommandLine.arguments.contains("-sans-photos")
    for s in liste {
      guard let d = try? Data(contentsOf: bundle.appendingPathComponent("scenes/\(s.fichier).json")),
        let j = try? JSONSerialization.jsonObject(with: d) as? [String: Any] else { dire("absente \(s.fichier)"); continue }
      let nom = s.nom ?? s.fichier; let taille = s.taille ?? [390, 844]
      let v = RoomScanVisite(frame: CGRect(x: 0, y: 0, width: taille[0], height: taille[1]))
      v.cle = "banc-\(nom)"
      let n = { (k: String) -> [NSNumber] in j[k] as? [NSNumber] ?? [] }
      v.fond = j["fond"] as? String ?? "#FFFFFF"
      if let o = s.vues[0].orbite { v.orbite = o.map { NSNumber(value: $0) } }
      if let c = s.vues[0].camera { v.camera = c.map { NSNumber(value: $0) } }
      v.facadesOuvertes = s.ouverte ?? false
      v.maillage = n("maillage"); v.orientes = n("orientes"); v.ecorche = n("ecorche"); v.legers = n("legers")
      v.aretes = n("aretes"); v.sols = n("sols"); v.meubles = n("meubles"); v.baies = n("baies")
      v.foyers = s.sansFoyers == true ? [] : n("foyers"); v.jardin = j["jardin"] as? Bool ?? false
      if v.responds(to: Selector(("setEmprises:"))) { v.setValue(n("emprises"), forKey: "emprises") }
      if s.soir == true, v.responds(to: Selector(("setSoir:"))) { v.setValue(true, forKey: "soir") }
      let t0 = CACurrentMediaTime(); var prete = false
      v.onPremiereImage = { _ in prete = true }
      f.rootViewController!.view.addSubview(v)
      while !prete && CACurrentMediaTime() - t0 < 90 { await dormir(0.05) }
      dire(String(format: "PRETE %@ %.0f ms %@", s.fichier, (CACurrentMediaTime() - t0) * 1000, prete ? "" : "JAMAIS"))
      await dormir(1.2)
      let m = Mirror(reflecting: v)
      let vue = m.descendant("vue") as! SCNView; let scene = m.descendant("scene") as! SCNScene
      for p in s.vues {
        if let o = p.orbite { v.poserOrbite(o.map { NSNumber(value: $0) }) }
        if let c = p.camera { v.poserCamera(c.map { NSNumber(value: $0) }) }
        if let g = p.geste, let d = try? Data(contentsOf: bundle.appendingPathComponent("scenes/tenu.json")),
          let t = try? JSONSerialization.jsonObject(with: d) as? [String: Any], let pl = t["places"] as? [[NSNumber]] {
          let flux = (t["flux"] as! [NSNumber]).map { $0.floatValue }; let ou = pl.map { $0.map { $0.floatValue } }
          if g == "tenir" { v.tenir("essai", flux: flux, place: ou[0]) }
          if g == "bouger" { v.bouger("essai", place: ou[1]) }
          if g == "estomper" { v.estomper(["essai"], opacite: 0.35, duree: 0.2) }
          if g == "effacer" { v.estomper(["essai"], opacite: 0, duree: 0.2) }
          if g == "revenir" { v.estomper(["essai"], opacite: 1, duree: 0.2) }
          if g == "lacher" { v.lacher("essai") }
          await dormir(0.8)
        }
        await dormir(0.7)
        if photos { try? vue.snapshot().pngData()?.write(to: ou.appendingPathComponent("\(nom)-\(p.nom).png")) }
        if s.mesurer != false { mesurer("\(nom)-\(p.nom)", vue, scene, taille) }
      }
      v.removeFromSuperview(); await dormir(0.3)
    }
    dire("FINI")
  }

  /// La même image, dessinée soixante fois hors de l'écran : dessins, triangles, temps du processeur et de la carte graphique.
  static func mesurer(_ nom: String, _ vue: SCNView, _ scene: SCNScene, _ taille: [Double]) {
    let d = vue.device!; let r = SCNRenderer(device: d, options: nil)
    r.scene = scene; r.pointOfView = vue.pointOfView
    let (l, h) = (Int(taille[0] * 2), Int(taille[1] * 2))
    let t = { (f: MTLPixelFormat, e: Int) -> MTLTexture in
      let x = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: f, width: l, height: h, mipmapped: false)
      x.usage = .renderTarget; x.storageMode = .private; if e > 1 { x.textureType = .type2DMultisample; x.sampleCount = e }
      return d.makeTexture(descriptor: x)! }
    let pd = MTLRenderPassDescriptor()
    pd.colorAttachments[0].texture = t(.bgra8Unorm_srgb, 4); pd.colorAttachments[0].resolveTexture = t(.bgra8Unorm_srgb, 1)
    pd.colorAttachments[0].loadAction = .clear; pd.colorAttachments[0].storeAction = .multisampleResolve
    pd.depthAttachment.texture = t(.depth32Float, 4); pd.depthAttachment.loadAction = .clear; pd.depthAttachment.clearDepth = 0
    let file = d.makeCommandQueue()!; var cpu: [Double] = [], gpu: [Double] = [], mur: [Double] = []
    var compte = ""; var D = 0, T = 0
    for i in 0..<70 {
      if i == 9 { CompteurRemettre() }
      autoreleasepool {
        let a = CACurrentMediaTime(); let cb = file.makeCommandBuffer()!
        r.render(atTime: Double(i) / 60, viewport: CGRect(x: 0, y: 0, width: l, height: h), commandBuffer: cb, passDescriptor: pd)
        let b = CACurrentMediaTime(); cb.commit(); cb.waitUntilCompleted(); let c = CACurrentMediaTime()
        if i >= 10 { cpu.append((b - a) * 1000); gpu.append((cb.gpuEndTime - cb.gpuStartTime) * 1000); mur.append((c - a) * 1000) }
      }
      if i == 9 { compte = CompteurLire(&D, &T) }
    }
    let med = { (x: [Double]) -> Double in x.sorted()[x.count / 2] }
    dire(String(format: "MESURE %@ dessins %d triangles %d cpu %.2f gpu %.2f image %.2f passes %@", nom, D, T, med(cpu), med(gpu), med(mur), compte))
  }
}

enum RoomScanExport { static func resolveFile(_ s: String) -> URL? { nil } }
