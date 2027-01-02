#import "Compteur.h"
#import <objc/runtime.h>
static long D, T; static void *derniere; static int profond; static NSMutableArray *passes;
static void noter(id soi, NSUInteger type, NSUInteger n, NSUInteger fois) {
  long t = type == MTLPrimitiveTypeTriangle ? (long)(n / 3 * fois) : type == MTLPrimitiveTypeTriangleStrip ? (long)((n - 2) * fois) : 0;
  @synchronized(passes) {
    D++; T += t;
    if ((__bridge void *)soi != derniere) { derniere = (__bridge void *)soi; [passes addObject:[@[@0, @0] mutableCopy]]; }
    NSMutableArray *p = passes.lastObject; p[0] = @([p[0] longValue] + 1); p[1] = @([p[1] longValue] + t);
  }
}
void CompteurRemettre(void) { @synchronized(passes) { D = T = 0; derniere = NULL; [passes removeAllObjects]; } }
NSString *CompteurLire(long *d, long *t) { @synchronized(passes) { *d = D; *t = T; NSMutableArray *l = [NSMutableArray new]; for (NSArray *p in passes) [l addObject:[NSString stringWithFormat:@"%@/%@", p[0], p[1]]]; return [l componentsJoinedByString:@" "]; } }
#define POSER(nom, bloc) { SEL s = @selector(nom); Method m = class_getInstanceMethod(c, s); if (m) { IMP avant = method_getImplementation(m); id b = bloc; class_replaceMethod(c, s, imp_implementationWithBlock(b), method_getTypeEncoding(m)); } }
#define AUTOUR(appel, n, fois) if (profond == 0) noter(soi, type, n, fois); profond++; appel; profond--;
void CompteurPoser(id<MTLDevice> d) {
  passes = [NSMutableArray new];
  MTLTextureDescriptor *td = [MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatBGRA8Unorm width:4 height:4 mipmapped:NO]; td.usage = MTLTextureUsageRenderTarget; td.storageMode = MTLStorageModePrivate;
  MTLRenderPassDescriptor *r = [MTLRenderPassDescriptor renderPassDescriptor]; r.colorAttachments[0].texture = [d newTextureWithDescriptor:td];
  id<MTLCommandBuffer> cb = [[d newCommandQueue] commandBuffer]; id<MTLRenderCommandEncoder> e = [cb renderCommandEncoderWithDescriptor:r]; Class c = object_getClass(e); [e endEncoding];
  NSLog(@"encodeur %@", NSStringFromClass(c));
  POSER(drawIndexedPrimitives:indexCount:indexType:indexBuffer:indexBufferOffset:, (^(id soi, MTLPrimitiveType type, NSUInteger n, MTLIndexType it, id<MTLBuffer> ib, NSUInteger o) { AUTOUR(((void (*)(id, SEL, MTLPrimitiveType, NSUInteger, MTLIndexType, id, NSUInteger))avant)(soi, s, type, n, it, ib, o), n, 1) }));
  POSER(drawIndexedPrimitives:indexCount:indexType:indexBuffer:indexBufferOffset:instanceCount:, (^(id soi, MTLPrimitiveType type, NSUInteger n, MTLIndexType it, id<MTLBuffer> ib, NSUInteger o, NSUInteger f) { AUTOUR(((void (*)(id, SEL, MTLPrimitiveType, NSUInteger, MTLIndexType, id, NSUInteger, NSUInteger))avant)(soi, s, type, n, it, ib, o, f), n, f) }));
  POSER(drawIndexedPrimitives:indexCount:indexType:indexBuffer:indexBufferOffset:instanceCount:baseVertex:baseInstance:, (^(id soi, MTLPrimitiveType type, NSUInteger n, MTLIndexType it, id<MTLBuffer> ib, NSUInteger o, NSUInteger f, NSInteger bv, NSUInteger bi) { AUTOUR(((void (*)(id, SEL, MTLPrimitiveType, NSUInteger, MTLIndexType, id, NSUInteger, NSUInteger, NSInteger, NSUInteger))avant)(soi, s, type, n, it, ib, o, f, bv, bi), n, f) }));
  POSER(drawPrimitives:vertexStart:vertexCount:, (^(id soi, MTLPrimitiveType type, NSUInteger d0, NSUInteger n) { AUTOUR(((void (*)(id, SEL, MTLPrimitiveType, NSUInteger, NSUInteger))avant)(soi, s, type, d0, n), n, 1) }));
  POSER(drawPrimitives:vertexStart:vertexCount:instanceCount:, (^(id soi, MTLPrimitiveType type, NSUInteger d0, NSUInteger n, NSUInteger f) { AUTOUR(((void (*)(id, SEL, MTLPrimitiveType, NSUInteger, NSUInteger, NSUInteger))avant)(soi, s, type, d0, n, f), n, f) }));
  POSER(drawPrimitives:vertexStart:vertexCount:instanceCount:baseInstance:, (^(id soi, MTLPrimitiveType type, NSUInteger d0, NSUInteger n, NSUInteger f, NSUInteger bi) { AUTOUR(((void (*)(id, SEL, MTLPrimitiveType, NSUInteger, NSUInteger, NSUInteger, NSUInteger))avant)(soi, s, type, d0, n, f, bi), n, f) }));
}
