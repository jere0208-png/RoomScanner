#import "Doigts.h"
@interface NSObject (Doigts)
- (id)initForTouchAtPoint:(CGPoint)p offset:(double)t;
- (void)moveToPoint:(CGPoint)p atOffset:(double)t;
- (void)liftUpAtOffset:(double)t;
- (void)pressDownAtOffset:(double)t;
- (id)initWithName:(NSString *)n interfaceOrientation:(long long)o;
- (void)addPointerEventPath:(id)p;
- (id)eventSynthesizer;
- (void)synthesizeEvent:(id)e completion:(void (^)(BOOL, NSError *))c;
@end
void deuxDoigts(CGPoint m, CGFloat ecart, CGFloat angle, CGFloat fois, CGFloat tour, double tenir, void (^fini)(NSString *)) {
  id e = [[NSClassFromString(@"XCSynthesizedEventRecord") alloc] initWithName:@"pincer" interfaceOrientation:1];
  for (int cote = -1; cote <= 1; cote += 2) {
    CGPoint (^ou)(double) = ^(double q) { double r = ecart / 2 * (1 + (fois - 1) * q), a = angle + tour * q; return CGPointMake(m.x + cote * r * cos(a), m.y + cote * r * sin(a)); };
    id p = [[NSClassFromString(@"XCPointerEventPath") alloc] initForTouchAtPoint:ou(0) offset:0];
    for (int i = 1; i <= 42; i++) { double q = i / 42.0; [p moveToPoint:ou(q * q * (3 - 2 * q)) atOffset:0.05 + i / 60.0]; }
    [p liftUpAtOffset:0.75 + tenir]; [e addPointerEventPath:p];
  }
  [[XCUIDevice.sharedDevice eventSynthesizer] synthesizeEvent:e completion:^(BOOL ok, NSError *x) { fini(ok ? nil : (x.description ?: @"refusé")); }];
}

static id appui(CGPoint p) {
  id e = [[NSClassFromString(@"XCSynthesizedEventRecord") alloc] initWithName:@"appui" interfaceOrientation:1];
  id t = [[NSClassFromString(@"XCPointerEventPath") alloc] initForTouchAtPoint:p offset:0]; [t liftUpAtOffset:0.05]; [e addPointerEventPath:t]; return e;
}
// Deux événements, le second demandé `apres` secondes après le premier, sans rien chercher entre les deux :
// dans un seul événement, le second appui n'arrivait jamais à l'app.
void deuxAppuis(CGPoint a, CGPoint b, double apres, void (^fini)(NSString *)) {
  id s = [XCUIDevice.sharedDevice eventSynthesizer]; NSDate *t0 = NSDate.date;
  [s synthesizeEvent:appui(a) completion:^(BOOL ok, NSError *x) { NSLog(@"APPUI 1 rendu à %.3f %@", -t0.timeIntervalSinceNow, x); }];
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(apres * NSEC_PER_SEC)), dispatch_get_global_queue(QOS_CLASS_USER_INTERACTIVE, 0), ^{
    NSLog(@"APPUI 2 demandé à %.3f", -t0.timeIntervalSinceNow);
    [s synthesizeEvent:appui(b) completion:^(BOOL ok, NSError *x) { NSLog(@"APPUI 2 rendu à %.3f %@", -t0.timeIntervalSinceNow, x); fini(ok ? nil : (x.description ?: @"refusé")); }];
  });
}
