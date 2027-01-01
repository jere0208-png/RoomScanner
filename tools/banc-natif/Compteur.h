#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
/// Compte les vrais ordres de dessin que SceneKit donne à la carte graphique.
void CompteurPoser(id<MTLDevice> d);
void CompteurRemettre(void);
/// « dessins/triangles » par passe, dans l'ordre.
NSString *CompteurLire(long *dessins, long *triangles);
