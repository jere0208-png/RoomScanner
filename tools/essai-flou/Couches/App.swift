// LES MÊMES COUCHES QUE LE PLAN, UNE CAUSE À LA FOIS : dehors (agrandi), milieu (réduit d'autant), dedans, papier dessiné au crayon.
import UIKit

final class Papier: UIView {
  override init(frame: CGRect) { super.init(frame: frame); isOpaque = false; contentMode = .redraw }
  required init?(coder: NSCoder) { fatalError() }
  override func draw(_ rect: CGRect) {
    let c = NSMutableParagraphStyle(); c.alignment = .center
    ("Chambre" as NSString).draw(in: CGRect(x: 0, y: 0, width: bounds.width, height: 18), withAttributes: [.font: UIFont.systemFont(ofSize: 14, weight: .bold), .paragraphStyle: c])
    ("11,84 m²" as NSString).draw(in: CGRect(x: 0, y: 17, width: bounds.width, height: 16), withAttributes: [.font: UIFont.systemFont(ofSize: 12, weight: .semibold), .foregroundColor: UIColor.darkGray, .paragraphStyle: c])
  }
}
struct Pile { let plan = UIView(), mots = UIView(), dehors = UIView(), milieu = UIView(), dedans = UIView(), papier = Papier(frame: CGRect(x: 0, y: 0, width: 80, height: 34)) }
let Z: CGFloat = 4
func tourne(_ v: UIView, _ a: CGFloat) { v.transform = v.transform.rotated(by: a) }
let CAS: [(String, (Pile) -> Void)] = [
  ("0 rien", { _ in }),
  ("1 opacité .99 dedans", { $0.dedans.alpha = 0.99 }),
  ("2 opacité .99 milieu", { $0.milieu.alpha = 0.99 }),
  ("3 opacité .99 dehors", { $0.dehors.alpha = 0.99 }),
  ("4 .99 mots", { $0.mots.alpha = 0.99 }),
  ("5 plan tourné", { tourne($0.plan, 0.01) }),
  ("6 plan tourné, mot droit", { tourne($0.plan, 0.01); tourne($0.dehors, -0.01) }),
  ("7 dehors tourné", { tourne($0.dehors, 0.01) }),
  ("8 dehors tourné+bords", { tourne($0.dehors, 0.01); $0.dehors.layer.allowsEdgeAntialiasing = true }),
  ("9 dedans tourné", { tourne($0.dedans, 0.01) }),
  ("10 dehors tourné, .99 dedans", { tourne($0.dehors, 0.01); $0.dedans.alpha = 0.99 }),
  ("11 dehors tourné, .99 milieu", { tourne($0.dehors, 0.01); $0.milieu.alpha = 0.99 }),
  ("12 plan tourné, .99 milieu", { tourne($0.plan, 0.01); $0.milieu.alpha = 0.99 }),
  ("13 coupe milieu", { $0.milieu.clipsToBounds = true }),
  ("14 coupe milieu, tourné", { $0.milieu.clipsToBounds = true; tourne($0.dehors, 0.01) }),
  ("15 coupe dedans, tourné", { $0.dedans.clipsToBounds = true; tourne($0.dehors, 0.01) }),
  ("16 image milieu ×1", { $0.milieu.layer.shouldRasterize = true }),
  ("17 image dedans ×1", { $0.dedans.layer.shouldRasterize = true }),
  ("18 image dehors ×1", { $0.dehors.layer.shouldRasterize = true }),
  ("19 image milieu ×3", { $0.milieu.layer.shouldRasterize = true; $0.milieu.layer.rasterizationScale = 3 }),
  ("20 perspective milieu", { var t = $0.milieu.layer.transform; t.m34 = -1e-5; $0.milieu.layer.transform = t }),
  ("21 z dedans", { $0.dedans.layer.transform = CATransform3DMakeTranslation(0, 0, 0.01) }),
  ("22 filtre dedans", { $0.dedans.layer.compositingFilter = "multiplyBlendMode" }),
  ("23 .5→1 rejoué", { p in p.dedans.alpha = 0; UIView.animate(withDuration: 0.4) { p.dedans.alpha = 1 } }),
  ("24 .999 dedans", { $0.dedans.alpha = 0.999 }),
  ("25 mots coupés ronds, tournés", { $0.plan.clipsToBounds = true; $0.plan.layer.cornerRadius = 8; tourne($0.plan, 0.01) }),
]
@main final class App: UIResponder, UIApplicationDelegate {
  var window: UIWindow?
  func application(_ a: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    let w = UIWindow(frame: UIScreen.main.bounds); let vc = UIViewController(); w.rootViewController = vc; w.backgroundColor = .white; vc.view.backgroundColor = .white
    let l = w.bounds.width / 2, h: CGFloat = 56
    for (i, (nom, poser)) in CAS.enumerated() {
      let x = CGFloat(i % 2) * l, y = 62 + CGFloat(i / 2) * h
      let t = UILabel(frame: CGRect(x: x + 4, y: y, width: l - 8, height: 12)); t.text = nom; t.font = .systemFont(ofSize: 9); t.textColor = .systemBlue; vc.view.addSubview(t)
      let p = Pile(), c = CGRect(x: 0, y: 0, width: 80, height: 34)
      p.plan.frame = CGRect(x: x, y: y + 13, width: l, height: 40); p.mots.frame = p.plan.bounds
      p.dehors.bounds = c; p.dehors.center = CGPoint(x: l / 2, y: 20); p.milieu.frame = c; p.dedans.frame = c
      p.dedans.addSubview(p.papier); p.milieu.addSubview(p.dedans); p.dehors.addSubview(p.milieu); p.mots.addSubview(p.dehors); p.plan.addSubview(p.mots); vc.view.addSubview(p.plan)
      p.dehors.transform = CGAffineTransform(scaleX: Z, y: Z); p.milieu.transform = CGAffineTransform(scaleX: 1 / Z, y: 1 / Z)
      poser(p)
    }
    w.makeKeyAndVisible(); window = w; return true
  }
}
