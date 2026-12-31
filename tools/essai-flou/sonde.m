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
static void essai(int k) { for (UIView *m in mots()) {
  if (k == 1) { tous(m.layer, ^(CALayer *l) { l.allowsEdgeAntialiasing = NO; }); for (CALayer *l = m.layer; l; l = l.superlayer) l.allowsEdgeAntialiasing = NO; }
  if (k == 2) { tous(m.layer, ^(CALayer *l) { l.opacity = 1; l.allowsGroupOpacity = NO; }); for (CALayer *l = m.layer; l; l = l.superlayer) l.allowsGroupOpacity = NO; }
  if (k == 3) for (CALayer *l = m.layer; l; l = l.superlayer) { l.masksToBounds = NO; l.cornerRadius = 0; l.mask = nil; }
  // Les deux échelles qui se compensent, mises à 1 toutes les deux : même place, même taille.
  if (k == 4) for (CALayer *d in m.layer.sublayers) { CALayer *mi = d.sublayers.firstObject; if (!mi) continue; CGFloat e = mi.transform.m11; if (e > 0.98 || e <= 0) continue; mi.transform = CATransform3DIdentity; CATransform3D t = d.transform; t.m11 *= e; t.m12 *= e; t.m21 *= e; t.m22 *= e; d.transform = t; } } }
static void recu(CFNotificationCenterRef c, void *o, CFNotificationName nom, const void *ob, CFDictionaryRef i) { NSString *n = (__bridge NSString *)nom; if ([n hasPrefix:@"flou.essai."]) essai([n substringFromIndex:11].intValue); else releve(); }
__attribute__((constructor)) static void naitre(void) { NSArray *l = @[@"flou.releve", @"flou.essai.1", @"flou.essai.2", @"flou.essai.3", @"flou.essai.4"]; for (NSString *n in l) CFNotificationCenterAddObserver(CFNotificationCenterGetDarwinNotifyCenter(), NULL, recu, (__bridge CFStringRef)n, NULL, CFNotificationSuspensionBehaviorDeliverImmediately); }
