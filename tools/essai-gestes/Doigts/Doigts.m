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

void deuxAppuis(CGPoint a, CGPoint b, double apres, void (^fini)(NSString *)) {
  id e = [[NSClassFromString(@"XCSynthesizedEventRecord") alloc] initWithName:@"deux appuis" interfaceOrientation:1];
  // Un seul tracé, levé puis reposé : du second d'une paire, le simulateur ne livrait rien.
  id p = [[NSClassFromString(@"XCPointerEventPath") alloc] initForTouchAtPoint:a offset:0];
  [p liftUpAtOffset:0.06]; [p moveToPoint:b atOffset:apres - 0.01]; [p pressDownAtOffset:apres]; [p liftUpAtOffset:apres + 0.06]; [e addPointerEventPath:p];
  [[XCUIDevice.sharedDevice eventSynthesizer] synthesizeEvent:e completion:^(BOOL ok, NSError *x) { fini(ok ? nil : (x.description ?: @"refusé")); }];
}
