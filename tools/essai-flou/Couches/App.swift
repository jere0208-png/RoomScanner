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
func t3(_ k: CGFloat) -> CATransform3D { CATransform3DMakeScale(k, k, k) }
func plat(_ k: CGFloat) -> CATransform3D { CATransform3DMakeScale(k, k, 1) }
/// plan, dehors, milieu.
func trois(_ a: CATransform3D, _ b: CATransform3D, _ c: CATransform3D) -> (Pile) -> Void { { $0.plan.layer.transform = a; $0.dehors.layer.transform = b; $0.milieu.layer.transform = c } }
let un = CATransform3DIdentity
let CAS: [(String, (Pile) -> Void)] = [
  ("0 dehors plat, milieu plat", trois(un, plat(Z), plat(1 / Z))),
  ("1 dehors 3D, milieu 3D (l'app)", trois(un, t3(Z), t3(1 / Z))),
  ("2 dehors 3D, milieu plat", trois(un, t3(Z), plat(1 / Z))),
  ("3 dehors plat, milieu 3D", trois(un, plat(Z), t3(1 / Z))),
  ("4 geste : plan 3D, milieu 3D", trois(t3(Z), un, t3(1 / Z))),
  ("5 geste : plan 3D, milieu plat", trois(t3(Z), un, plat(1 / Z))),
  ("6 geste : plan plat, milieu 3D", trois(plat(Z), un, t3(1 / Z))),
  ("7 geste : plan plat, milieu plat", trois(plat(Z), un, plat(1 / Z))),
  ("8 un peu 3D : ×1.05", trois(un, t3(1.05), t3(1 / 1.05))),
  ("9 milieu seul 3D ×.5", trois(un, plat(2), t3(0.5))),
  ("10 tout à 1", trois(un, un, un)),
  ("11 plan 3D ×1.5, mot non réduit", trois(t3(1.5), un, un)),
  ("12 plan plat ×1.5, idem", trois(plat(1.5), un, un)),
]
@main final class App: UIResponder, UIApplicationDelegate {
  var window: UIWindow?
  func application(_ a: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    let w = UIWindow(frame: UIScreen.main.bounds); let vc = UIViewController(); w.rootViewController = vc; w.backgroundColor = .white; vc.view.backgroundColor = .white
    let l = w.bounds.width / 2, h: CGFloat = 96
    for (i, (nom, poser)) in CAS.enumerated() {
      let x = CGFloat(i % 2) * l, y = 62 + CGFloat(i / 2) * h
      let t = UILabel(frame: CGRect(x: x + 4, y: y, width: l - 8, height: 12)); t.text = nom; t.font = .systemFont(ofSize: 9); t.textColor = .systemBlue; vc.view.addSubview(t)
      let p = Pile(), c = CGRect(x: 0, y: 0, width: 80, height: 34)
      p.plan.frame = CGRect(x: x, y: y + 13, width: l, height: 76); p.mots.frame = p.plan.bounds
      p.dehors.bounds = c; p.dehors.center = CGPoint(x: l / 2, y: 38); p.milieu.frame = c; p.dedans.frame = c
      p.dedans.addSubview(p.papier); p.milieu.addSubview(p.dedans); p.dehors.addSubview(p.milieu); p.mots.addSubview(p.dehors); p.plan.addSubview(p.mots); vc.view.addSubview(p.plan)
      p.dehors.transform = CGAffineTransform(scaleX: Z, y: Z); p.milieu.transform = CGAffineTransform(scaleX: 1 / Z, y: 1 / Z)
      poser(p)
    }
    w.makeKeyAndVisible(); window = w; return true
  }
}
