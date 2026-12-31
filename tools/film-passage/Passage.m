/*
  LE DOIGT DU FILM — il ouvre l'appartement d'exemple et passe du plan à la
  maquette, comme on le ferait en main. Lancé par `filmer.sh`, sur un iPhone
  simulé, jamais dans l'app.

  Pourquoi pas Maestro : il ne pince pas, et entre deux appuis il attend que
  l'écran se calme. Or ce qu'on veut voir, c'est justement un appui PENDANT le
  passage. Les gestes partent donc par le synthétiseur d'événements de XCTest,
  sans attente, comme le font WebDriverAgent et Maestro eux-mêmes.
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

@interface Passage : XCTestCase
@end

@implementation Passage {
  XCUIApplication *_app;
  CGPoint _p2, _p3;
  CGSize _ecran;
}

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

- (XCUIElement *)trouver:(NSString *)motif {
  return [[_app descendantsMatchingType:XCUIElementTypeAny]
             matchingPredicate:[NSPredicate predicateWithFormat:@"label MATCHES %@", motif]].firstMatch;
}

/** Connexion, film, question : tout ce qui sépare un premier lancement de l'exemple. */
- (void)ouvrirLExemple {
  self.continueAfterFailure = NO;
  _app = [[XCUIApplication alloc] initWithBundleIdentifier:NSProcessInfo.processInfo.environment[@"APP_ID"]];
  NSArray *etapes = @[ @"Découvrir sans compte", @"Passer le film", @"Mesurer et aménager", @"Allow", @"Compris",
                       @"Voir un exemple.*", @"Voir l’exemple" ];
  NSDate *butee = [NSDate dateWithTimeIntervalSinceNow:240];
  while (butee.timeIntervalSinceNow > 0) {
    XCUIElement *b = _app.buttons[@"3D"].firstMatch;
    if (b.exists) {
      CGRect r = b.frame, d = _app.buttons[@"2D"].firstMatch.frame;
      _p3 = CGPointMake(CGRectGetMidX(r), CGRectGetMidY(r));
      _p2 = CGPointMake(CGRectGetMidX(d), CGRectGetMidY(d));
      _ecran = _app.windows.firstMatch.frame.size;
      dire([NSString stringWithFormat:@"plan ouvert, 3D en %.0f,%.0f, 2D en %.0f,%.0f", _p3.x, _p3.y, _p2.x, _p2.y]);
      return;
    }
    for (NSString *m in etapes) {
      XCUIElement *e = [self trouver:m];
      if (!e.exists) continue;
      CGRect r = e.frame;
      if (CGRectIsEmpty(r)) continue;
      dire([@"étape : " stringByAppendingString:m]);
      toucher(CGPointMake(CGRectGetMidX(r), CGRectGetMidY(r)));
      attendre(0.8);
      break;
    }
    attendre(0.2);
  }
  XCTFail(@"Le plan d'exemple ne s'est pas ouvert : %@", _app.debugDescription);
}

- (void)vers3D { dire(@"appui 3D"); toucher(_p3); }
- (void)vers2D { dire(@"appui 2D"); toucher(_p2); }

/** Au repos, trois allers et retours. */
- (void)testRepos {
  [self ouvrirLExemple];
  attendre(8);
  for (int k = 0; k < 3; k++) {
    [self vers3D];
    attendre(3);
    [self vers2D];
    attendre(3);
  }
}

/** Tout de suite : la maquette n'a pas eu le temps de se préparer. */
- (void)testFroid {
  [self ouvrirLExemple];
  [self vers3D];
  attendre(8);
  [self vers2D];
  attendre(3);
}

/** Le plan agrandi et déplacé avant de passer en 3D. */
- (void)testZoom {
  [self ouvrirLExemple];
  attendre(8);
  CGPoint c = CGPointMake(_ecran.width / 2, _ecran.height * 0.42);
  dire(@"pincement");
  jouer(@[ ligne(CGPointMake(c.x - 40, c.y - 30), CGPointMake(c.x - 110, c.y - 95), 20),
           ligne(CGPointMake(c.x + 40, c.y + 30), CGPointMake(c.x + 110, c.y + 95), 20) ], 0.6);
  attendre(2.5);
  for (int k = 0; k < 2; k++) {
    [self vers3D];
    attendre(3);
    [self vers2D];
    attendre(3);
  }
}

/** La maquette tournée et inclinée avant de revenir au plan. */
- (void)testTournee {
  [self ouvrirLExemple];
  attendre(8);
  [self vers3D];
  attendre(3);
  for (int k = 0; k < 2; k++) {
    CGPoint a = CGPointMake(_ecran.width * 0.35, _ecran.height * 0.55);
    dire(@"rotation");
    jouer(@[ ligne(a, CGPointMake(a.x + 120, a.y - 130), 24) ], 0.6);
    attendre(1.5);
    [self vers2D];
    attendre(3);
    [self vers3D];
    attendre(3);
  }
}

/** Le doigt change d'avis pendant le passage, dans les deux sens. */
- (void)testContrordre {
  [self ouvrirLExemple];
  attendre(8);
  const double delais[] = { 0.15, 0.3, 0.5 };
  for (int k = 0; k < 3; k++) {
    [self vers3D];
    attendre(delais[k]);
    [self vers2D];
    attendre(3);
    // Le contrordre perdu laisse la maquette ouverte : on repart du plan.
    [self vers2D];
    attendre(3);
    [self vers3D];
    attendre(3);
    [self vers2D];
    attendre(delais[k]);
    [self vers3D];
    attendre(3);
    [self vers2D];
    attendre(3);
  }
}
@end
