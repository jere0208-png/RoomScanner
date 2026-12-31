/*
  LE DOIGT DU FILM DU SCAN — il ouvre le scan d'essai (`-essai-habillage YES`)
  et appuie sur ses vrais boutons pendant que la pièce s'allume. Sur un iPhone
  simulé, jamais dans l'app. Lancé par `filmer.sh`.
*/
#import "Doigt.h"

@interface Scan : XCTestCase
@end

@implementation Scan {
  XCUIApplication *_app;
}

- (CGPoint)ou:(NSString *)nom {
  XCUIElement *e = _app.buttons[nom].firstMatch;
  NSDate *butee = [NSDate dateWithTimeIntervalSinceNow:12];
  while (!e.exists && butee.timeIntervalSinceNow > 0) attendre(0.1);
  XCTAssertTrue(e.exists, @"introuvable : %@", nom);
  CGRect r = e.frame;
  return CGPointMake(CGRectGetMidX(r), CGRectGetMidY(r));
}

- (void)appuyer:(NSString *)nom {
  CGPoint p = [self ou:nom];
  dire([@"appui " stringByAppendingString:nom]);
  toucher(p);
}

/** Connexion, film, question, puis « Scanner ». */
- (void)ouvrirLeScan {
  self.continueAfterFailure = NO;
  _app = [[XCUIApplication alloc] initWithBundleIdentifier:NSProcessInfo.processInfo.environment[@"APP_ID"]];
  NSArray *etapes = @[ @"Essayer sans compte", @"Passer le film", @"Mesurer et meubler", @"Allow", @"Compris", @"Commencer le scan" ];
  NSDate *butee = [NSDate dateWithTimeIntervalSinceNow:240];
  while (butee.timeIntervalSinceNow > 0) {
    if (_app.buttons[@"Mettre en pause"].firstMatch.exists) {
      dire(@"scan ouvert");
      return;
    }
    for (NSString *m in etapes) {
      XCUIElement *e = [[_app descendantsMatchingType:XCUIElementTypeAny]
          matchingPredicate:[NSPredicate predicateWithFormat:@"label MATCHES %@", m]].firstMatch;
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
  XCTFail(@"Le scan ne s'est pas ouvert : %@", _app.debugDescription);
}

/** Tout le tour, sans rien toucher. */
- (void)testTour {
  [self ouvrirLeScan];
  attendre(46);
}

/** Les boutons pendant que tout s'allume : pause, reprise, torche, « Terminer ». */
- (void)testBoutons {
  [self ouvrirLeScan];
  CGPoint terminer = [self ou:@"Terminer"];
  attendre(1.2);
  [self appuyer:@"Mettre en pause"];
  attendre(1.5);
  [self appuyer:@"Reprendre"];
  attendre(4);
  [self appuyer:@"Allumer la torche"];
  attendre(2);
  dire(@"appui Terminer");
  toucher(terminer);
  attendre(3);
}

@end
