/*
  LE DOIGT DU FILM — il ouvre l'appartement d'exemple et passe du plan à la
  maquette, comme on le ferait en main. Lancé par `filmer.sh`, sur un iPhone
  simulé, jamais dans l'app.

  Pourquoi pas Maestro : il ne pince pas, et entre deux appuis il attend que
  l'écran se calme. Or ce qu'on veut voir, c'est justement un appui PENDANT le
  passage. Les gestes partent donc par le synthétiseur d'événements de XCTest,
  sans attente, comme le font WebDriverAgent et Maestro eux-mêmes.
*/
#import "Doigt.h"

@interface Passage : XCTestCase
@end

@implementation Passage {
  XCUIApplication *_app;
  CGPoint _p2, _p3;
  CGSize _ecran;
}

- (XCUIElement *)trouver:(NSString *)motif {
  return [[_app descendantsMatchingType:XCUIElementTypeAny]
             matchingPredicate:[NSPredicate predicateWithFormat:@"label MATCHES %@", motif]].firstMatch;
}

/** Connexion, film, question : tout ce qui sépare un premier lancement de l'exemple. */
- (void)ouvrirLExemple { [self toucherJusqua:nil]; }

/** Jusqu'au plan ouvert, ou jusqu'à ce que l'app écrive `mot` à son journal. */
- (void)toucherJusqua:(NSString *)mot {
  self.continueAfterFailure = NO;
  _app = [[XCUIApplication alloc] initWithBundleIdentifier:NSProcessInfo.processInfo.environment[@"APP_ID"]];
  NSArray *etapes = @[ @"Essayer sans compte", @"Passer le film", @"Mesurer et meubler", @"Allow", @"Compris",
                       @"Voir un exemple.*", @"Voir l’exemple" ];
  NSDate *butee = [NSDate dateWithTimeIntervalSinceNow:240];
  while (butee.timeIntervalSinceNow > 0) {
    if (mot && [self journal:mot apres:0] != NSNotFound) return;
    XCUIElement *b = mot ? nil : _app.buttons[@"3D"].firstMatch;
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

/*
  LE JOURNAL DE L'APP (voir `atelier.js`), lu sur le disque du Mac : interroger
  l'app par XCTest la figerait, et l'on mesurerait la question, pas la réponse.
*/
- (NSArray<NSString *> *)lignes {
  NSString *t = [NSString stringWithContentsOfFile:NSProcessInfo.processInfo.environment[@"JOURNAL"]
                                          encoding:NSUTF8StringEncoding error:nil];
  return [t componentsSeparatedByString:@"\n"] ?: @[];
}

- (NSUInteger)journal:(NSString *)mot apres:(NSUInteger)debut {
  NSArray<NSString *> *l = [self lignes];
  for (NSUInteger i = debut; i < l.count; i++)
    if ([l[i] containsString:mot]) return i;
  return NSNotFound;
}

- (NSUInteger)attendreLigne:(NSString *)mot apres:(NSUInteger)debut {
  NSDate *butee = [NSDate dateWithTimeIntervalSinceNow:60];
  while (butee.timeIntervalSinceNow > 0) {
    NSUInteger i = [self journal:mot apres:debut];
    if (i != NSNotFound) return i;
    attendre(0.03);
  }
  XCTFail(@"Le journal ne dit jamais « %@ »", mot);
  return 0;
}

/** Touche un bouton, là où l'app le dit au plus tard. */
- (void)toucherLe:(NSString *)bouton apres:(NSUInteger)debut {
  NSDate *butee = [NSDate dateWithTimeIntervalSinceNow:20];
  while (butee.timeIntervalSinceNow > 0) {
    NSArray<NSString *> *l = [self lignes];
    for (NSInteger i = (NSInteger)l.count - 1; i >= (NSInteger)debut; i--) {
      NSArray<NSString *> *m = [l[i] componentsSeparatedByString:@" "];
      if (m.count < 5 || ![m[1] isEqual:@"cible"]) continue;
      if (![[[m subarrayWithRange:NSMakeRange(4, m.count - 4)] componentsJoinedByString:@" "] hasPrefix:bouton]) continue;
      dire([@"appui " stringByAppendingString:bouton]);
      toucher(CGPointMake(m[2].doubleValue, m[3].doubleValue));
      return;
    }
    attendre(0.05);
  }
  XCTFail(@"Pas de bouton « %@ »", bouton);
}

/** Un scan simulé finit ; sa page est lue `lecture` secondes, puis « Continuer ». */
- (NSUInteger)finirUnScan:(double)lecture {
  [self toucherJusqua:@" assemblage"];
  _ecran = _app.windows.firstMatch.frame.size;
  NSUInteger page = [self attendreLigne:@"vu enFin=true" apres:0];
  attendre(lecture);
  [self toucherLe:@"Continuer avec ce plan" apres:page];
  return [self attendreLigne:@"vu enFin=false" apres:page];
}

- (void)pincer {
  CGPoint c = CGPointMake(_ecran.width / 2, _ecran.height * 0.42);
  dire(@"appui zoom");
  jouer(@[ ligne(CGPointMake(c.x - 40, c.y - 30), CGPointMake(c.x - 110, c.y - 95), 40),
           ligne(CGPointMake(c.x + 40, c.y + 30), CGPointMake(c.x + 110, c.y + 95), 40) ], 0.8);
}

/*
  CELUI QUI NE LIT PAS LA PAGE : une seconde, « Continuer », et il touche aussitôt.
  Un seul premier geste par lancement : le deuxième ne serait plus le premier.
*/
- (void)testScan3d { [self premier:@"3D" lecture:1]; }
- (void)testScanvisite { [self premier:@"Visiter" lecture:1]; }
/** Celui qui la lit : trois secondes. */
- (void)testScan3dlu { [self premier:@"3D" lecture:3]; }
- (void)testScanvisitelu { [self premier:@"Visiter" lecture:3]; }

- (void)premier:(NSString *)bouton lecture:(double)lecture {
  NSUInteger i = [self finirUnScan:lecture];
  attendre(0.5);
  [self toucherLe:bouton apres:i];
  attendre(16);
}

- (void)testScanzoom {
  [self finirUnScan:1];
  attendre(0.5);
  [self pincer];
  attendre(5);
}

- (void)testScanfiche {
  NSUInteger i = [self finirUnScan:1];
  // Que les meubles soient à leur place : on touche là où ils sont.
  attendre(1.5);
  // En lecture, le sol ne répond pas (voir `onSelectRoom`) : la première fiche est celle d'un meuble.
  [self toucherLe:@"Meuble" apres:i];
  attendre(4);
}

/** Celui qui regarde son plan : trois secondes sur la page, deux sur le plan. */
- (void)testScanpose {
  NSUInteger i = [self finirUnScan:3];
  attendre(2);
  [self pincer];
  attendre(3);
  [self toucherLe:@"3D" apres:i];
  attendre(4);
  [self toucherLe:@"Visiter" apres:[self attendreLigne:@"vu vue=3d" apres:i]];
  attendre(8);
}

/** Le plan promené sans arrêt pendant que tout se prépare. */
- (void)testScanglisse {
  [self finirUnScan:0.6];
  CGPoint a = CGPointMake(_ecran.width * 0.35, _ecran.height * 0.4);
  for (int k = 0; k < 12; k++) {
    CGPoint b = CGPointMake(a.x + (k % 2 ? -90 : 90), a.y + (k % 2 ? -60 : 60));
    dire(@"appui glisse");
    jouer(@[ ligne(a, b, 40) ], 0.7);
    attendre(0.75);
  }
}

/** L'app relancée, le plan rouvert depuis « Mes plans », et « 3D » aussitôt. */
/** Il referme le plan aussitôt, la maquette se préparant dessous : l'écran ne doit pas se figer. */
- (void)testScanquitte {
  NSUInteger i = [self finirUnScan:1];
  [self attendreLigne:@"accrochee maquette" apres:0];
  attendre(0.3);
  [self toucherLe:@"Retour" apres:i];
  attendre(8);
}

/** « Visiter », filmé : ce qu'on voit pendant que la visite se prépare. */
- (void)testScanvoile { [self premier:@"Visiter" lecture:1]; }

/** « Visiter », puis « Retour au plan » pendant que la visite se prépare. */
- (void)testScanvisiteretour {
  NSUInteger i = [self finirUnScan:1];
  attendre(0.5);
  [self toucherLe:@"Visiter" apres:i];
  i = [self attendreLigne:@"vu explorant=true" apres:i];
  attendre(0.7);
  [self toucherLe:@"Retour au plan" apres:i];
  attendre(8);
}

- (void)testScanrouvre { [self rouvrirPuis:@"3D"]; }
- (void)testScanrouvrevisite { [self rouvrirPuis:@"Visiter"]; }

- (void)rouvrirPuis:(NSString *)bouton {
  [self finirUnScan:1];
  attendre(3);
  [_app terminate];
  _app.launchArguments = @[ @"-journal-passage", @"YES" ];
  [_app launch];
  NSArray *etapes = @[ @"Mes plans.*", @".*(pièces?|m²).*" ];
  for (NSString *m in etapes) {
    XCUIElement *e = [[_app descendantsMatchingType:XCUIElementTypeButton]
                         matchingPredicate:[NSPredicate predicateWithFormat:@"label MATCHES %@", m]].firstMatch;
    XCTAssertTrue([e waitForExistenceWithTimeout:30], @"%@", _app.debugDescription);
    attendre(1);
    CGRect r = e.frame;
    dire([@"appui " stringByAppendingString:m]);
    toucher(CGPointMake(CGRectGetMidX(r), CGRectGetMidY(r)));
  }
  NSUInteger i = [self attendreLigne:@"vu enFin=false" apres:0];
  attendre(1);
  [self toucherLe:bouton apres:i];
  attendre(14);
}

- (void)toucherMot:(NSString *)m puis:(double)s {
  XCUIElement *e = [self trouver:m];
  XCTAssertTrue([e waitForExistenceWithTimeout:30], @"%@", _app.debugDescription);
  CGRect r = e.frame;
  dire([@"appui " stringByAppendingString:m]);
  toucher(CGPointMake(CGRectGetMidX(r), CGRectGetMidY(r)));
  attendre(s);
}

/** Une seconde après le lâcher, la barre de l'objet est-elle revenue à l'écran ? Lu dans la photo, sans interroger l'app : l'interroger la réveille. */
- (void)barreRevenue {
  CGImageRef i = XCUIScreen.mainScreen.screenshot.image.CGImage;
  size_t w = CGImageGetWidth(i), h = CGImageGetHeight(i), n = 0;
  uint8_t *o = calloc(w * h, 4);
  CGColorSpaceRef rvb = CGColorSpaceCreateDeviceRGB();
  CGContextRef c = CGBitmapContextCreate(o, w, h, 8, w * 4, rvb, kCGImageAlphaPremultipliedLast);
  CGContextDrawImage(c, CGRectMake(0, 0, w, h), i);
  for (size_t y = h * 0.9; y < h * 0.97; y++)
    for (size_t x = w * 0.05; x < w * 0.95; x++) n += o[(y * w + x) * 4 + 1] < 90;
  CGContextRelease(c);
  CGColorSpaceRelease(rvb);
  free(o);
  dire([NSString stringWithFormat:@"barre %@ (%zu points sombres)", n > 800 ? @"revenue" : @"ABSENTE", n]);
}

/** Poser une étagère au mur, la promener, l'étirer : le doigt ne doit jamais attendre (voir `geste.py`). */
- (void)testMur {
  [self ouvrirLExemple];
  attendre(6);
  [self toucherMot:@"Meubler.*" puis:2];
  [self toucherMot:@"Fermer.*" puis:2];
  dire(@"appui 3D");
  toucher(_p3);
  attendre(5);
  dire(@"incline");
  jouer(@[ ligne(CGPointMake(330, 600), CGPointMake(330, 470), 24) ], 0.5);
  attendre(2);
  dire(@"appui mur");
  toucher(CGPointMake(156, 352));
  attendre(4);
  [self toucherMot:@"Étagère flottante.*" puis:3];
  for (int k = 0; k < 3; k++) {
    CGRect r = [self trouver:@"Étagère flottante.*"].frame;
    CGPoint a = CGPointMake(CGRectGetMidX(r), CGRectGetMinY(r) + 14);
    dire(@"geste glisse");
    jouer(@[ ligne(a, CGPointMake(a.x + (k % 2 ? -90 : 90), a.y + (k % 2 ? -8 : 8)), 120) ], 2);
    dire(@"fin");
    attendre(1);
    [self barreRevenue];
    attendre(1);
  }
  for (int k = 0; k < 3; k++) {
    CGRect r = [self trouver:@"Bout droit.*"].frame;
    CGPoint a = CGPointMake(CGRectGetMidX(r), CGRectGetMidY(r));
    dire(@"geste tire");
    jouer(@[ ligne(a, CGPointMake(a.x + (k % 2 ? -50 : 50), a.y), 120) ], 2);
    dire(@"fin");
    attendre(1);
    [self barreRevenue];
    attendre(1);
  }
  [self toucherMot:@"Terminer" puis:4];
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
