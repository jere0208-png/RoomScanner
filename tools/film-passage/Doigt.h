/*
  LE DOIGT D'ESSAI — des gestes posés par le synthétiseur d'événements de XCTest,
  sans attendre que l'écran se calme. Partagé par `Passage.m` et `film-scan/Scan.m`.
*/
#import <XCTest/XCTest.h>

@interface NSObject (Doigt)
- (id)initForTouchAtPoint:(CGPoint)p offset:(double)t;
- (void)moveToPoint:(CGPoint)p atOffset:(double)t;
- (void)liftUpAtOffset:(double)t;
- (id)initWithName:(NSString *)n interfaceOrientation:(long long)o;
- (void)addPointerEventPath:(id)c;
- (id)eventSynthesizer;
- (BOOL)synthesizeEvent:(id)e completion:(void (^)(BOOL, NSError *))fin;
@end

static void dire(NSString *quoi) {
  // `filmer.sh` relit ces lignes : l'heure de chaque appui sert à découper le film.
  printf("DOIGT %.3f %s\n", NSDate.date.timeIntervalSince1970, quoi.UTF8String);
  fflush(stdout);
}

static void attendre(double s) { [NSThread sleepForTimeInterval:s]; }

/** Un ou plusieurs doigts, chacun une suite de points répartis sur la durée. */
static void jouer(NSArray<NSArray<NSValue *> *> *doigts, double duree) {
  id geste = [[NSClassFromString(@"XCSynthesizedEventRecord") alloc] initWithName:@"doigt" interfaceOrientation:1];
  for (NSArray<NSValue *> *pts in doigts) {
    id c = [[NSClassFromString(@"XCPointerEventPath") alloc] initForTouchAtPoint:pts[0].CGPointValue offset:0];
    for (NSUInteger i = 1; i < pts.count; i++)
      [c moveToPoint:pts[i].CGPointValue atOffset:duree * i / (pts.count - 1)];
    [c liftUpAtOffset:duree + 0.02];
    [geste addPointerEventPath:c];
  }
  __block BOOL fini = NO;
  [[(id)XCUIDevice.sharedDevice eventSynthesizer] synthesizeEvent:geste completion:^(BOOL ok, NSError *e) {
    if (!ok) dire([NSString stringWithFormat:@"geste refusé : %@", e]);
    fini = YES;
  }];
  NSDate *butee = [NSDate dateWithTimeIntervalSinceNow:duree + 8];
  while (!fini && butee.timeIntervalSinceNow > 0)
    [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.005]];
}

static void toucher(CGPoint p) { jouer(@[ @[ [NSValue valueWithCGPoint:p] ] ], 0.04); }

static NSArray<NSValue *> *ligne(CGPoint a, CGPoint b, int n) {
  NSMutableArray *l = [NSMutableArray array];
  for (int i = 0; i <= n; i++) {
    CGFloat t = (CGFloat)i / n;
    [l addObject:[NSValue valueWithCGPoint:CGPointMake(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)]];
  }
  return l;
}
