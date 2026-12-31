#import <XCTest/XCTest.h>
/// Deux doigts, au point près : écart de départ, agrandissement, rotation, puis on tient avant de lâcher.
void deuxDoigts(CGPoint milieu, CGFloat ecart, CGFloat angle, CGFloat fois, CGFloat tour, double tenir, void (^fini)(NSString *erreur));
