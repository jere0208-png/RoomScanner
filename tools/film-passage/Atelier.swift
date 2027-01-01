import React
import UIKit
import UIKit.UIGestureRecognizerSubclass

/**
 * L'ATELIER DU FILM, côté natif — voir `atelier.js`. Glissé par `atelier.py` dans
 * une copie de construction, jamais dans l'app livrée. Il écrit au journal ce que
 * le doigt a fait et quand le fil de l'interface s'est arrêté.
 */
@objc(AtelierDuFilm)
final class AtelierDuFilm: NSObject {
  @objc static func requiresMainQueueSetup() -> Bool { false }
  private static let file = DispatchQueue(label: "atelier.film")
  private static var veille: Veille?
  private static let compter: Void = Compilations.noter()

  @objc func noter(_ quoi: String, a t: NSNumber) {
    _ = Self.compter
    JournalDuPassage.partage.noter(quoi, a: t.doubleValue)
    DispatchQueue.main.async { if Self.veille == nil { Self.veille = Veille() } }
  }

  /// Rappelle le JavaScript dix millisecondes plus tard, sans passer par le fil de l'interface.
  @objc func tour(_ suite: @escaping RCTResponseSenderBlock) {
    Self.file.asyncAfter(deadline: .now() + 0.01) { suite([]) }
  }

  /// Où est chaque bouton : le doigt lit le journal, sans interroger l'app (ce qui la figerait).
  @objc func cibles() {
    DispatchQueue.main.async {
      guard let f = Veille.fenetreVive() else { return }
      JournalDuPassage.partage.noter("cibles")
      Self.chercher(f, dans: f)
      JournalDuPassage.partage.noter("cibles finies")
    }
  }

  private static func chercher(_ v: UIView, dans f: UIWindow) {
    if v.isHidden || v.alpha < 0.01 || v.accessibilityElementsHidden { return }
    if let mot = v.accessibilityLabel, !mot.isEmpty, mot.count < 160, !v.bounds.isEmpty {
      let c = v.convert(CGPoint(x: v.bounds.midX, y: v.bounds.midY), to: f)
      if f.bounds.contains(c) {
        JournalDuPassage.partage.noter(String(format: "cible %.0f %.0f ", c.x, c.y) + mot.replacingOccurrences(of: "\n", with: " "))
      }
    }
    for e in v.subviews { chercher(e, dans: f) }
  }
}

private final class Veille: NSObject {
  private var avant = CACurrentMediaTime()
  private weak var fenetre: UIWindow?

  override init() {
    super.init()
    CADisplayLink(target: self, selector: #selector(battre)).add(to: .main, forMode: .common)
    Self.peser(0)
  }

  /// La mémoire de l'app, celle qu'iOS lui compte : chaque nouveau sommet, en mégaoctets.
  private static func peser(_ sommet: Int) {
    var i = task_vm_info_data_t()
    var n = mach_msg_type_number_t(MemoryLayout<task_vm_info_data_t>.size / MemoryLayout<integer_t>.size)
    let lu = withUnsafeMutablePointer(to: &i) {
      $0.withMemoryRebound(to: integer_t.self, capacity: Int(n)) { task_info(mach_task_self_, task_flavor_t(TASK_VM_INFO), $0, &n) }
    }
    let ici = lu == KERN_SUCCESS ? Int(i.phys_footprint >> 20) : 0
    if ici > sommet { JournalDuPassage.partage.noter("memoire \(ici)") }
    DispatchQueue.global(qos: .utility).asyncAfter(deadline: .now() + 0.05) { peser(max(sommet, ici)) }
  }

  static func fenetreVive() -> UIWindow? {
    let toutes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap { $0.windows }
    return toutes.first { $0.isKeyWindow } ?? toutes.first
  }

  @objc private func battre() {
    let t = CACurrentMediaTime()
    if t - avant > 0.05 { JournalDuPassage.partage.noter("principal \(Int((t - avant) * 1000))") }
    avant = t
    if fenetre == nil, let f = Self.fenetreVive() {
      fenetre = f
      f.addGestureRecognizer(Doigt())
    }
  }
}

/// Voit passer les doigts, n'en prend aucun.
private final class Doigt: UIGestureRecognizer {
  init() {
    super.init(target: nil, action: nil)
    cancelsTouchesInView = false
    delaysTouchesEnded = false
  }
  override func canPrevent(_ autre: UIGestureRecognizer) -> Bool { false }
  override func canBePrevented(by autre: UIGestureRecognizer) -> Bool { false }
  /// L'heure du doigt, pas celle où l'app l'a lu.
  private func noter(_ quoi: String, _ doigts: Set<UITouch>) {
    guard let d = doigts.first else { return }
    let t = Date().timeIntervalSince1970 - (ProcessInfo.processInfo.systemUptime - d.timestamp)
    let p = d.location(in: nil)
    JournalDuPassage.partage.noter(String(format: "doigt %@ %.0f %.0f", quoi, p.x, p.y), a: t)
  }
  override func touchesBegan(_ d: Set<UITouch>, with e: UIEvent) { noter("pose", d) }
  override func touchesEnded(_ d: Set<UITouch>, with e: UIEvent) { finir(d, e) }
  override func touchesCancelled(_ d: Set<UITouch>, with e: UIEvent) { finir(d, e) }
  /// Un geste qui ne conclut jamais retient tous les autres : l'app ne recevait plus aucun doigt.
  private func finir(_ d: Set<UITouch>, _ e: UIEvent) {
    noter("leve", d)
    let reste = e.allTouches?.contains { $0.phase != .ended && $0.phase != .cancelled } ?? false
    if !reste { state = .failed }
  }
}
