#if targetEnvironment(simulator)
import Foundation
import QuartzCore
import UIKit
import simd

/**
 LE SCAN QU'ON PEUT REGARDER SANS IPHONE — sur le simulateur seulement, et
 seulement lancé avec `-essai-habillage YES`. Rien de ceci n'entre dans l'app.

 RoomPlan n'y tourne pas : une pièce peinte à plat, une caméra qui fait le tour
 d'une main qui tremble, et un RoomPlan inventé qui trouve ce qu'on regarde. Le
 vrai écran de scan est par-dessus, avec ses boutons, et c'est le vrai
 `HabillageDuScan` qui dessine. Chaque seconde, sa cadence va au journal.
 */
final class EssaiDuScan: NSObject {
  static let shared = EssaiDuScan()
  static var actif: Bool { UserDefaults.standard.bool(forKey: "essai-habillage") }

  private struct Chose {
    let forme: FormeDuScan
    let couleur: UIColor
  }

  private let habillage = HabillageDuScan()
  private var vue: UIView?
  private var lien: CADisplayLink?
  private var temps: Double = 0
  private var avant: CFTimeInterval = 0
  private var regards: [String: Double] = [:]
  private var carreaux = Set<String>()
  private var lecture: Double = 0
  private var seconde: CFTimeInterval = 0
  private var images = 0
  private var peints: [CALayer] = []
  private var blancs: [CALayer] = []
  private let traits = TraitsLumineux()
  private var dernier: OeilDuScan?
  private var maquette = CALayer()
  private var couverte = 0
  private let lent = UserDefaults.standard.bool(forKey: "essai-lent")
  private let chaud = UserDefaults.standard.bool(forKey: "essai-chaud")
  /// Le mur de gauche n'est vu qu'à moitié, et l'on s'en va : la lueur doit y ramener. Revenu devant, il se complète à la quarantième seconde, et le placard avec lui : une façade sans mur n'existe pas.
  private let troue = UserDefaults.standard.bool(forKey: "essai-trou")
  private var suites = 0
  private var nomNote = ""

  /// La maquette d'Apple, à sa plus grande taille : trois plans gris, à sa place.
  private static func dessinerLaMaquette() -> CALayer {
    let tout = CALayer()
    let (l, h) = (CGFloat(PlaceDeLEtiquette.MAQUETTE.x), CGFloat(PlaceDeLEtiquette.MAQUETTE.y))
    tout.bounds = CGRect(x: 0, y: 0, width: l, height: h)
    func plan(_ pts: [(CGFloat, CGFloat)], _ gris: CGFloat) {
      let c = CAShapeLayer()
      let p = CGMutablePath()
      p.addLines(between: pts.map { CGPoint(x: $0.0 * l, y: $0.1 * h) })
      p.closeSubpath()
      c.path = p
      c.fillColor = UIColor(white: gris, alpha: 1).cgColor
      tout.addSublayer(c)
    }
    plan([(0, 0.63), (0.45, 0.35), (1, 0.62), (0.55, 1)], 0.96)
    plan([(0, 0.63), (0, 0.28), (0.45, 0), (0.45, 0.35)], 0.66)
    plan([(0.45, 0.35), (0.45, 0), (1, 0.27), (1, 0.62)], 0.78)
    return tout
  }

  // MARK: - Ce que le module et la vue lui demandent

  func faireLaVue() -> UIView {
    let v = UIView(frame: .zero)
    v.backgroundColor = UIColor(white: 0.55, alpha: 1)
    v.clipsToBounds = true
    vue = v
    peints = []
    blancs = []
    habillage.oeil = { [weak self] _ in self?.dernier }
    habillage.memoire = { [weak self] e, rendre in self?.relire(e, rendre) }
    habillage.quandIlChange = { [weak self] actif in
      RoomScanEvents.shared?.emit(name: "onHabillage", body: ["actif": actif])
      if let self = self, !actif { self.noter(String(format: "retire %.1f %@", self.temps, self.habillage.retire ?? "coupe")) }
    }
    maquette = Self.dessinerLaMaquette()
    v.layer.addSublayer(maquette)
    habillage.poser(dans: v)
    return v
  }

  func demarrer(neuf: Bool) {
    DispatchQueue.main.async {
      if neuf {
        self.temps = 0
        self.regards = [:]
        self.carreaux = []
        self.habillage.nouveauReleve()
      }
      self.noter(neuf ? "depart" : "reprise")
      self.lien?.invalidate()
      self.avant = 0
      self.seconde = 0
      let l = CADisplayLink(target: self, selector: #selector(self.battre(_:)))
      l.preferredFrameRateRange = CAFrameRateRange(minimum: 30, maximum: 60, preferred: 60)
      l.add(to: .main, forMode: .common)
      self.lien = l
    }
  }

  func arreter(_ pourquoi: String) {
    DispatchQueue.main.async {
      self.noter(pourquoi)
      self.lien?.invalidate()
      self.lien = nil
      self.habillage.eteindre()
      self.noter("mesures \(self.habillage.mesures().sorted { $0.key < $1.key }.map { "\($0.key)=\($0.value)" }.joined(separator: " "))")
    }
  }

  private func noter(_ mots: String) {
    let ligne = String(format: "%.3f %@\n", Date().timeIntervalSince1970, mots)
    let ou = FileManager.default.temporaryDirectory.appendingPathComponent("habillage.log")
    if let f = try? FileHandle(forWritingTo: ou) {
      f.seekToEndOfFile()
      f.write(Data(ligne.utf8))
      try? f.close()
    } else {
      try? Data(ligne.utf8).write(to: ou)
    }
  }

  // MARK: - La pièce, et la main

  private static func chose(_ id: String, _ g: FormeDuScan.Genre, _ c: SIMD3<Float>, _ t: SIMD3<Float>, _ tour: Float,
                            _ blanc: CGFloat, nom: String? = nil, teinte: UIColor? = nil) -> Chose {
    let pose = simd_float4x4(columns: (
      SIMD4<Float>(cos(tour), 0, -sin(tour), 0), SIMD4<Float>(0, 1, 0, 0),
      SIMD4<Float>(sin(tour), 0, cos(tour), 0), SIMD4<Float>(c.x, c.y, c.z, 1)))
    return Chose(forme: FormeDuScan(id: id, genre: g, nom: nom, pose: pose, taille: t),
                 couleur: teinte ?? UIColor(white: blanc, alpha: 1))
  }

  private let choses: [Chose] = {
    let d = Float.pi / 2
    let bois = UIColor(red: 0.43, green: 0.30, blue: 0.20, alpha: 1)
    let toutes: [Chose] = [
      EssaiDuScan.chose("nord", .mur, SIMD3(0, 1.25, -2.6), SIMD3(4.4, 2.5, 0), 0, 0.66),
      EssaiDuScan.chose("est", .mur, SIMD3(2.2, 1.25, 0), SIMD3(5.2, 2.5, 0), -d, 0.60),
      EssaiDuScan.chose("sud", .mur, SIMD3(0, 1.25, 2.6), SIMD3(4.4, 2.5, 0), 2 * d, 0.63),
      EssaiDuScan.chose("ouest", .mur, SIMD3(-2.2, 1.25, 0), SIMD3(5.2, 2.5, 0), d, 0.58),
      EssaiDuScan.chose("fenetre", .fenetre, SIMD3(-0.2, 1.45, -2.59), SIMD3(1.6, 1.25, 0), 0, 0.9, teinte: UIColor(red: 0.70, green: 0.80, blue: 0.88, alpha: 1)),
      EssaiDuScan.chose("porte", .porte, SIMD3(2.19, 1.02, 1.3), SIMD3(0.83, 2.04, 0), -d, 0.78),
      EssaiDuScan.chose("placard", .placard, SIMD3(-2.19, 1.2, 1.2), SIMD3(1.9, 2.4, 0), d, 0.82, nom: "Placard"),
      EssaiDuScan.chose("bibliotheque", .meuble, SIMD3(1.95, 0.95, -0.9), SIMD3(1.2, 1.9, 0.4), -d, 0, teinte: bois),
      EssaiDuScan.chose("canape", .meuble, SIMD3(-0.3, 0.4, 2.05), SIMD3(2.1, 0.8, 0.9), 2 * d, 0, nom: "Canapé",
            teinte: UIColor(red: 0.36, green: 0.42, blue: 0.50, alpha: 1)),
      EssaiDuScan.chose("table", .meuble, SIMD3(-1.2, 0.36, -1.0), SIMD3(1.2, 0.72, 0.8), 0.2, 0, teinte: bois),
    ]
    // `-essai-nu YES` : rien contre le mur de gauche, lui seul peut dire qu'il est venu.
    return UserDefaults.standard.bool(forKey: "essai-nu") ? toutes.filter { $0.forme.genre != .placard } : toutes
  }()

  /// Où l'on regarde : instant, place au sol, lacet (vers la gauche), tangage.
  private static let chemin: [(t: Double, x: Float, z: Float, lacet: Float, tangage: Float)] = [
    // On vise trop bas, on relève, on balaie le dessus de la fenêtre ; puis le tour, et le plafond.
    (0, 0.3, 0.6, 0, -0.35), (8, 0.2, 0.4, 0.05, -0.33), (9.5, 0.2, 0.4, 0.36, 0.24), (13, 0.1, 0.4, -0.36, 0.26),
    (16, -0.4, 0.5, -0.9, -0.05), (19, -0.7, 0.2, -1.57, -0.1), (22, -0.7, -0.2, -2.3, 0.1), (25, 0, -0.9, -3.2, -0.1),
    (28, 0.7, -0.6, -4.2, 0.1), (31, 0.8, 0.3, -4.9, 0), (34, 0.4, 0.9, -5.9, 0.1), (37, 0.3, 1.0, -5.99, 0.72),
    (40, 0.2, 1.05, -5.85, 0.78), (44, 0.2, 1.05, -6.0, 0.74),
  ]
  /// Le même tour ; mais on a quitté le mur de gauche trop tôt, et l'on y revient.
  private static let retour: [(t: Double, x: Float, z: Float, lacet: Float, tangage: Float)] =
    chemin.filter { $0.t <= 34 } + [(36.5, 0.4, 0.9, -5.9, 0.05), (39, 0.3, 0.7, -4.56, 0), (43, 0.3, 0.7, -4.6, 0), (47, 0.2, 1.05, -6.0, 0.74)]

  private func oeil(_ t: Double, _ taille: CGSize) -> OeilDuScan {
    let c = troue ? Self.retour : Self.chemin
    let k = max(0, (c.firstIndex { $0.t > t } ?? c.count) - 1)
    let (a, b) = (c[k], c[min(k + 1, c.count - 1)])
    let u = b.t > a.t ? AllumageDuScan.doux((t - a.t) / (b.t - a.t)) : 0
    func entre(_ p: Float, _ q: Float) -> Float { p + (q - p) * u }
    // Une main : quelques millimètres, quelques millièmes de radian.
    let f = Float(t)
    let lacet = entre(a.lacet, b.lacet) + 0.006 * sin(f * 7.3) + 0.004 * sin(f * 13.1)
    let tangage = entre(a.tangage, b.tangage) + 0.005 * sin(f * 6.1) + 0.003 * sin(f * 17)
    let o = SIMD3<Float>(entre(a.x, b.x) + 0.004 * sin(f * 5), 1.5 + 0.006 * sin(f * 8), entre(a.z, b.z))
    let (cl, sl, ct, st) = (cos(lacet), sin(lacet), cos(tangage), sin(tangage))
    // Droite, haut, arrière : la caméra d'ARKit ; et l'inverse d'une rotation est sa transposée.
    let r = SIMD3<Float>(cl, 0, -sl)
    let h = SIMD3<Float>(sl * st, ct, cl * st)
    let z = SIMD3<Float>(sl * ct, -st, cl * ct)
    let vue = simd_float4x4(columns: (
      SIMD4<Float>(r.x, h.x, z.x, 0), SIMD4<Float>(r.y, h.y, z.y, 0), SIMD4<Float>(r.z, h.z, z.z, 0),
      SIMD4<Float>(-simd_dot(r, o), -simd_dot(h, o), -simd_dot(z, o), 1)))
    let (l, H) = (Float(taille.width), Float(taille.height))
    let g: Float = 1 / tan(0.56)
    let projection = simd_float4x4(columns: (
      SIMD4<Float>(g * H / l, 0, 0, 0), SIMD4<Float>(0, g, 0, 0), SIMD4<Float>(0, 0, -1, -1), SIMD4<Float>(0, 0, -0.02, 0)))
    return OeilDuScan(projection: projection, vue: vue, position: o, largeur: l, hauteur: H)
  }

  // MARK: - Image par image

  @objc private func battre(_ l: CADisplayLink) {
    guard let vue = vue, vue.bounds.width > 0 else { return }
    let t = l.timestamp
    if avant > 0 { temps += min(0.1, t - avant) }
    avant = t
    // `-essai-lent YES` : comme si dessiner coûtait dix-huit millièmes de plus par image, sur un iPhone qui peine.
    if lent, temps > 12, habillage.dessine { usleep(18_000) }
    let o = oeil(temps, vue.bounds.size)
    dernier = o
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    peindre(o, dans: vue)
    maquette.position = CGPoint(x: vue.bounds.midX, y: vue.bounds.height - (vue.window?.safeAreaInsets.bottom ?? 0) - maquette.bounds.height / 2)
    CATransaction.commit()
    if habillage.cadreDeLEtiquette?.intersects(maquette.frame) == true {
      couverte += 1
      if couverte == 1 { noter("maquette couverte") }
    }

    images += 1
    if seconde == 0 { seconde = t }
    if t - seconde >= 1 {
      noter(String(format: "seconde %.1f %d", temps, images))
      habillage.seconde(images: images, cameraLente: false, chaleur: chaud && temps > 22 ? 2 : 0)
      images = 0
      seconde = t
    }
    if temps - lecture >= 0.5 || temps < lecture {
      lecture = temps
      lire(o)
    }
  }

  /// RoomPlan, en plus simple : il connaît ce qu'on a regardé une demi-seconde, un mur d'abord à moitié.
  private func lire(_ o: OeilDuScan) {
    for c in choses where c.forme.part(o) > 0.25 { regards[c.forme.id, default: 0] += 0.5 }
    let connus: [FormeDuScan] = choses.compactMap { c in
      guard let vu = regards[c.forme.id], vu >= 0.5 else { return nil }
      var f = c.forme
      if troue, temps < 40, f.genre == .placard { return nil }
      if f.genre == .mur, vu < 1.5 { f.taille.x *= 0.7 }
      if troue, temps < 40, f.id == "ouest" {
        f.taille.x = 2.6
        f.pose.columns.3.z = -1.3
      }
      return f
    }
    func combien(_ g: FormeDuScan.Genre) -> Int { connus.filter { $0.genre == g }.count }
    RoomScanEvents.shared?.emit(name: "onScanUpdate", body: [
      "wallCount": combien(.mur), "objectCount": combien(.meuble), "doorCount": combien(.porte),
      "windowCount": combien(.fenetre), "mursDouteux": 0, "trouContour": 0,
    ])
    /*
      LE COFFRE : la réponse que le vrai lecteur donnera, sous sa vraie forme.
      Inventée ici ; elle s'affine de deux centimètres, comme elle le fera.
    */
    let dessus = carreaux.filter { $0.hasPrefix("dessus") }.count
    // Bien avant que les coins se ferment : ensuite plus rien ne se lit, et à une vingtaine le coffre ne venait qu'un film sur deux.
    if dessus >= 12 {
      let avance: Float = temps > 14 ? 0.24 : 0.22
      habillage.recevoir([["cle": "coffre-nord", "quoi": "coffre", "etat": "sur", "volume": [
        "centre": [-0.2, 2.31, -2.6 + avance / 2], "axe": [1, 0], "largeur": 1.8, "hauteur": 0.38, "avance": avance,
      ] as [String: Any]]])
    }
    let deja = habillage.mesures()["elements"] as? Int ?? 0
    habillage.lire(connus, monde: 1, phrase: false, ferme: combien(.mur) == 4 && !(troue && temps < 40), ailleurs: false)
    let ici = habillage.mesures()["elements"] as? Int ?? 0
    if ici > deja { noter(String(format: "allume %.1f %d", temps, ici - deja)) }
    if let s = habillage.mesures()["suites"] as? [[String: Any]], s.count != suites {
      suites = s.count
      if let d = s.last { noter("endroit \(d["quoi"] ?? "") \(d["fin"] ?? "") \(d["duree"] ?? "") \(d["lu"] ?? "")") }
    }
    if let n = habillage.nomDit, n != nomNote {
      nomNote = n
      noter("nom \(n)")
    }
  }

  /// Une mémoire de profondeur inventée : seul le milieu de l'image est lu, pour qu'on voie les coins se remplir.
  private func relire(_ endroits: [EndroitDuScan], _ rendre: @escaping ([LuDeLEndroit]) -> Void) {
    rendre(endroits.map { e in
      var (n, bons) = (0, 0)
      let colonnes = e.pans.enumerated().map { l, p in
        (0..<p.nu).map { i -> Float in
          var lus = 0
          for j in 0..<p.nv {
            let cle = "\(e.cle) \(l) \(i) \(j)"
            if let o = dernier, let q = o.point(p.milieu(i, j)), abs(q.x - o.largeur / 2) < 80, abs(q.y - o.hauteur / 2) < 150 { carreaux.insert(cle) }
            if carreaux.contains(cle) { lus += 1 }
          }
          n += p.nv
          bons += lus
          return Float(lus) / Float(p.nv)
        }
      }
      return LuDeLEndroit(tout: Float(bons) / Float(max(1, n)), colonnes: colonnes)
    })
  }

  /// Des aplats, du plus loin au plus près ; et les traits blancs d'Apple sur ce qui est connu.
  private func peindre(_ o: OeilDuScan, dans vue: UIView) {
    var (n, m) = (0, 0)
    func aplat(_ f: FormeDuScan.Face, _ couleur: UIColor) {
      guard let p = o.plan(f) else { return }
      if n == peints.count {
        let c = CALayer()
        c.anchorPoint = .zero
        c.bounds = CGRect(x: 0, y: 0, width: 100, height: 100)
        vue.layer.insertSublayer(c, at: UInt32(n))
        peints.append(c)
      }
      peints[n].isHidden = false
      peints[n].backgroundColor = couleur.cgColor
      peints[n].transform = HabillageDuScan.deformation(p)
      n += 1
    }
    /// En carreaux : la coupe d'un grand aplat derrière l'objectif laisserait un trou.
    func carreaux(_ f: FormeDuScan.Face, _ i: Int, _ j: Int, _ couleur: UIColor) {
      for a in 0..<i {
        for b in 0..<j {
          let (u, v) = (f.u / Float(i), f.v / Float(j))
          aplat(FormeDuScan.Face(o: f.o + u * Float(a) + v * Float(b), u: u, v: v), couleur)
        }
      }
    }
    carreaux(FormeDuScan.Face(o: SIMD3(-2.2, 0, -2.6), u: SIMD3(4.4, 0, 0), v: SIMD3(0, 0, 5.2)), 5, 6, UIColor(red: 0.55, green: 0.42, blue: 0.30, alpha: 1))
    carreaux(FormeDuScan.Face(o: SIMD3(-2.2, 2.5, -2.6), u: SIMD3(4.4, 0, 0), v: SIMD3(0, 0, 5.2)), 5, 6, UIColor(white: 0.76, alpha: 1))
    let plates = choses.filter { !$0.forme.enVolume }
    for c in plates {
      for f in c.forme.dessin(vuDe: o.position).faces { carreaux(f, c.forme.genre == .mur ? 6 : 1, c.forme.genre == .mur ? 3 : 1, c.couleur) }
    }
    let boites = choses.filter { $0.forme.enVolume }.sorted { simd_distance($0.forme.centre, o.position) > simd_distance($1.forme.centre, o.position) }
    for c in boites {
      for (k, f) in c.forme.dessin(vuDe: o.position).faces.enumerated() {
        var (r, g, b): (CGFloat, CGFloat, CGFloat) = (0, 0, 0)
        c.couleur.getRed(&r, green: &g, blue: &b, alpha: nil)
        let e: CGFloat = [1, 1.25, 0.8][k % 3]
        aplat(f, UIColor(red: r * e, green: g * e, blue: b * e, alpha: 1))
      }
    }
    for c in choses where (regards[c.forme.id] ?? 0) >= 0.5 {
      for (a, b) in c.forme.dessin(vuDe: o.position).aretes {
        guard let s = o.trait(a, b) else { continue }
        if m == blancs.count {
          let t = traits.calque(.blanc)
          vue.layer.insertSublayer(t, below: habillage.vue.layer)
          blancs.append(t)
        }
        blancs[m].opacity = 0.8
        TraitsLumineux.tendre(blancs[m], s.a, s.b)
        m += 1
      }
    }
    for k in n..<max(n, peints.count) { peints[k].isHidden = true }
    for k in m..<max(m, blancs.count) { blancs[k].opacity = 0 }
  }
}
#endif
