// Glissée dans l'app de l'iPhone simulé, à l'essai seulement : elle écrit chaque couche au-dessus et au-dedans des mots, et en change une chose à la fois.
#import <UIKit/UIKit.h>
#import <QuartzCore/QuartzCore.h>
static NSMutableArray<UIView *> *trouver(UIView *v, NSString *id, NSMutableArray *l) { if ([v.accessibilityIdentifier isEqual:id]) [l addObject:v]; for (UIView *s in v.subviews) trouver(s, id, l); return l; }
static NSString *dit(CALayer *l) {
  CATransform3D t = l.transform; NSMutableString *s = [NSMutableString stringWithFormat:@"%@ b=%.0fx%.0f p=%.1f,%.1f", NSStringFromClass([(id)l.delegate ?: l class]), l.bounds.size.width, l.bounds.size.height, l.position.x, l.position.y];
  if (!CATransform3DIsIdentity(t)) [s appendFormat:@" T[%.4f %.5f %.5f %.4f | %.2f %.2f %.3f | 3d %.5f %.5f %.5f %.4f]", t.m11, t.m12, t.m21, t.m22, t.m41, t.m42, t.m43, t.m13, t.m31, t.m34, t.m33];
  float o = l.presentationLayer ? l.presentationLayer.opacity : l.opacity; if (o != 1) [s appendFormat:@" OPACITE=%.5f", o];
  if (l.shouldRasterize) [s appendFormat:@" IMAGE×%.1f", l.rasterizationScale]; if (l.masksToBounds) [s appendString:@" COUPE"]; if (l.cornerRadius) [s appendFormat:@" rond=%.0f", l.cornerRadius];
  if (l.mask) [s appendString:@" MASQUE"]; if (l.allowsEdgeAntialiasing) [s appendString:@" bords"]; if (l.allowsGroupOpacity) [s appendString:@" groupe"]; if (l.filters.count) [s appendFormat:@" FILTRES=%@", l.filters]; if (l.compositingFilter) [s appendFormat:@" MELANGE=%@", l.compositingFilter];
  if (l.contents) [s appendFormat:@" contenu×%.2f %@", l.contentsScale, l.minificationFilter]; if (!l.doubleSided) [s appendString:@" UNEFACE"]; if (l.shadowOpacity) [s appendString:@" OMBRE"]; if (l.zPosition) [s appendFormat:@" z=%.1f", l.zPosition];
  if (l.animationKeys.count) [s appendFormat:@" anim=%@", [l.animationKeys componentsJoinedByString:@","]]; if (l.hidden) [s appendString:@" CACHE"]; return s; }
static void decrire(CALayer *l, int n, int max, NSMutableString *s) { [s appendFormat:@"%*s%@\n", n * 2, "", dit(l)]; if (n < max) for (CALayer *c in l.sublayers) decrire(c, n + 1, max, s); }
static NSArray<UIView *> *mots(void) { NSMutableArray *l = [NSMutableArray new]; for (UIScene *sc in UIApplication.sharedApplication.connectedScenes) if ([sc isKindOfClass:UIWindowScene.class]) for (UIWindow *w in ((UIWindowScene *)sc).windows) trouver(w, @"mots-du-plan", l); return l; }
static void releve(void) { static int n = 0; NSMutableString *s = [NSMutableString new];
  for (UIView *m in mots()) { [s appendString:@"== AU-DESSUS (de la fenêtre aux mots)\n"]; NSMutableArray *h = [NSMutableArray new]; for (CALayer *l = m.layer; l; l = l.superlayer) [h insertObject:dit(l) atIndex:0]; [s appendString:[h componentsJoinedByString:@"\n"]]; [s appendString:@"\n== DEDANS\n"]; for (CALayer *c in m.layer.sublayers) decrire(c, 0, 4, s); }
  NSString *v = NSProcessInfo.processInfo.environment[@"VARIANTE"] ?: @"x"; [s writeToFile:[NSString stringWithFormat:@"/tmp/flou/couches-%@-%d-%d.txt", v, getpid(), n++] atomically:YES encoding:NSUTF8StringEncoding error:nil]; }
static void tous(CALayer *l, void (^f)(CALayer *)) { f(l); for (CALayer *c in l.sublayers) tous(c, f); }
static void plat(CALayer *l) { CATransform3D t = l.transform; t.m33 = 1; l.transform = t; }
// 1 : la profondeur du milieu retirée ; 2 : celle du dehors aussi ; 3 : les deux échelles à 1.
static void essai(int k) { for (UIView *m in mots()) for (CALayer *d in m.layer.sublayers) { CALayer *mi = d.sublayers.firstObject; if (!mi) continue;
  if (k == 1) plat(mi); if (k == 2) plat(d);
  if (k == 3) { CGFloat e = mi.transform.m11; if (e > 0.98 || e <= 0) continue; mi.transform = CATransform3DIdentity; CATransform3D t = d.transform; t.m11 *= e; t.m12 *= e; t.m21 *= e; t.m22 *= e; d.transform = t; } } }
// À chaque image de l'écran : où est chaque mot, sa taille, ce qui a bougé depuis l'image d'avant.
static FILE *journal; static CFTimeInterval avant, actif; static BOOL doigts; static NSMutableData *hier; static NSUInteger marque;
typedef struct { double x, y, l, o; } Mot;
@interface Montre : NSObject @end
@implementation Montre
- (void)bat:(CADisplayLink *)lien { CFTimeInterval t = CACurrentMediaTime(), dt = avant ? t - avant : 0; avant = t; if (!journal || t > actif + 1.6) { hier = nil; return; }
  NSMutableData *a = [NSMutableData new]; NSUInteger h = 0; static __weak UIView *couche; if (!couche.window) couche = mots().firstObject; UIView *m = couche; if (!m) return;
  for (UIView *d in m.subviews) { UIView *v = d; double o = 1; while (v.subviews.count && ![NSStringFromClass(v.class) hasPrefix:@"RNSVG"]) { o *= v.layer.opacity; v = v.subviews.firstObject; }
    CATransform3D k = d.layer.transform; h = h * 31 + (NSUInteger)(k.m11 * 1e4) + (NSUInteger)(k.m41 * 1e2) * 7 + (NSUInteger)(k.m42 * 1e2) * 13 + (NSUInteger)(__bridge void *)v / 16;
    CGPoint c = [v convertPoint:CGPointMake(v.bounds.size.width / 2, v.bounds.size.height / 2) toView:nil], u = [v convertPoint:CGPointMake(v.bounds.size.width / 2 + 1, v.bounds.size.height / 2) toView:nil];
    Mot x = { c.x, c.y, hypot(u.x - c.x, u.y - c.y) * v.bounds.size.width, o }; [a appendBytes:&x length:sizeof x]; }
  int n = (int)(a.length / sizeof(Mot)), p = (int)(hier.length / sizeof(Mot)); const Mot *A = a.bytes, *P = hier.bytes; double saut = 0, taille = 1, op = 1;
  for (int i = 0; i < n; i++) { op = fmin(op, A[i].o); double b = 1e9, r = 1; for (int j = 0; j < p; j++) { double q = hypot(A[i].x - P[j].x, A[i].y - P[j].y); if (q < b) { b = q; r = P[j].l ? A[i].l / P[j].l : 1; } } if (p && A[i].o > 0.5) { saut = fmax(saut, b); taille = fmax(taille, fmax(r, 1 / r)); } }
  fprintf(journal, "%.4f %.1f %s n=%d saut=%.2f taille=%.3f opacite=%.2f%s\n", t, dt * 1000, doigts ? "DOIGTS" : "leve", n, saut, taille, op, h != marque ? " REACT" : ""); marque = h; hier = a; }
@end
#import <objc/runtime.h>
static void (*envoyer)(id, SEL, UIEvent *);
static void sendEvent(UIApplication *a, SEL s, UIEvent *e) { envoyer(a, s, e); if (e.type != UIEventTypeTouches) return; BOOL la = NO; for (UITouch *t in e.allTouches) la |= t.phase != UITouchPhaseEnded && t.phase != UITouchPhaseCancelled;
  if (doigts && !la && journal) { fprintf(journal, "%.4f LEVER\n", CACurrentMediaTime()); fflush(journal); } doigts = la; actif = CACurrentMediaTime(); }
static void recu(CFNotificationCenterRef c, void *o, CFNotificationName nom, const void *ob, CFDictionaryRef i) { NSString *n = (__bridge NSString *)nom; if ([n hasPrefix:@"flou.essai."]) essai([n substringFromIndex:11].intValue); else releve(); }
__attribute__((constructor)) static void naitre(void) { NSArray *l = @[@"flou.releve", @"flou.essai.1", @"flou.essai.2", @"flou.essai.3"];
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC), dispatch_get_main_queue(), ^{ NSDictionary *e = NSProcessInfo.processInfo.environment; journal = fopen([NSString stringWithFormat:@"/tmp/flou/images-%@-%@.txt", e[@"VARIANTE"], e[@"PARCOURS"]].UTF8String, "w");
    static Montre *m; m = [Montre new]; Method q = class_getInstanceMethod(UIApplication.class, @selector(sendEvent:)); envoyer = (void *)method_setImplementation(q, (IMP)sendEvent);
    [[CADisplayLink displayLinkWithTarget:m selector:@selector(bat:)] addToRunLoop:NSRunLoop.mainRunLoop forMode:NSRunLoopCommonModes]; });
  for (NSString *n in l) CFNotificationCenterAddObserver(CFNotificationCenterGetDarwinNotifyCenter(), NULL, recu, (__bridge CFStringRef)n, NULL, CFNotificationSuspensionBehaviorDeliverImmediately); }
