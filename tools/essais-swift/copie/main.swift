/*
  LA COPIE D'UN MUR VAUT L'IMAGE ENTIÈRE — sur un Mac, le vrai
  `RoomScanCopie.swift` de l'app : la même photo redressée depuis l'image
  d'ARKit (l'ancien chemin) et depuis la copie réduite. Image inventée.
*/
import CoreImage
import CoreVideo
import Foundation
import ImageIO

var rates = 0
func verifier(_ quoi: String, _ ok: Bool, _ detail: String = "") {
  if !ok { rates += 1 }
  print("\(ok ? "OK  " : "RATÉ") \(quoi) — \(detail)")
}
let (L, H) = (1920, 1440)

/// Un damier doux, de la couleur, un dégradé : de quoi voir un décalage ou une teinte.
func image() -> CVPixelBuffer {
  var b: CVPixelBuffer?
  CVPixelBufferCreate(nil, L, H, kCVPixelFormatType_420YpCbCr8BiPlanarFullRange,
                      [kCVPixelBufferIOSurfacePropertiesKey as String: [String: Any]()] as CFDictionary, &b)
  let p = b!
  CVPixelBufferLockBaseAddress(p, [])
  let y = CVPixelBufferGetBaseAddressOfPlane(p, 0)!.assumingMemoryBound(to: UInt8.self)
  let ly = CVPixelBufferGetBytesPerRowOfPlane(p, 0)
  for j in 0..<H { for i in 0..<L { y[j * ly + i] = UInt8(((i / 40 + j / 40) % 2 == 0 ? 70 : 150) + i * 60 / L) } }
  let c = CVPixelBufferGetBaseAddressOfPlane(p, 1)!.assumingMemoryBound(to: UInt8.self)
  let lc = CVPixelBufferGetBytesPerRowOfPlane(p, 1)
  for j in 0..<(H / 2) { for i in 0..<(L / 2) {
    c[j * lc + 2 * i] = UInt8(90 + i * 80 / (L / 2))
    c[j * lc + 2 * i + 1] = UInt8(170 - j * 80 / (H / 2))
  } }
  CVPixelBufferUnlockBaseAddress(p, [])
  CVBufferSetAttachment(p, kCVImageBufferYCbCrMatrixKey, kCVImageBufferYCbCrMatrix_ITU_R_601_4, .shouldPropagate)
  return p
}
func points(_ d: Data) -> (l: Int, h: Int, p: [UInt8]) {
  let i = CGImageSourceCreateImageAtIndex(CGImageSourceCreateWithData(d as CFData, nil)!, 0, nil)!
  var p = [UInt8](repeating: 0, count: i.width * i.height * 4)
  let x = CGContext(data: &p, width: i.width, height: i.height, bitsPerComponent: 8, bytesPerRow: i.width * 4,
                    space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
  x.draw(i, in: CGRect(x: 0, y: 0, width: i.width, height: i.height))
  return (i.width, i.height, p)
}
func coins(_ v: [(Double, Double)]) -> CoinsDuMur {
  let p = v.map { CGPoint(x: $0.0, y: $0.1) }
  return CoinsDuMur(hautGauche: p[0], hautDroite: p[1], basGauche: p[2], basDroite: p[3])
}
let contexte = CIContext(options: [.cacheIntermediates: false, .priorityRequestLow: true])
let source = image()
let cas: [(String, CoinsDuMur, CGFloat)] = [
  ("un mur au milieu, de biais", coins([(420, 300), (1500, 380), (400, 1180), (1510, 1060)]), 0.7),
  ("un mur qui emplit l'image", coins([(30, 40), (1890, 20), (20, 1400), (1900, 1420)]), 0.7),
  ("un mur qui dépasse des deux côtés", coins([(-400, 200), (2300, 260), (-420, 1240), (2320, 1200)]), 0.45),
  ("un pan étroit et haut", coins([(800, 60), (1180, 70), (790, 1400), (1190, 1390)]), 2.5),
]
var pireCopie = 0.0
var pireAvant = 0.0
for (nom, c, rapport) in cas {
  _ = Redressement.jpeg(source, coins: c, rapport: rapport, largeur: 1280, contexte: contexte)
  let t0 = Date()
  let avant = points(Redressement.jpeg(source, coins: c, rapport: rapport, largeur: 1280, contexte: contexte)!)
  let t1 = Date()
  let copie = CopieReduite.copier(source, coins: c, finesse: 1280)!
  let t2 = Date()
  let apres = points(Redressement.jpeg(copie.image, coins: copie.coins, rapport: rapport, largeur: 1280, contexte: contexte)!)
  pireAvant = max(pireAvant, t1.timeIntervalSince(t0))
  pireCopie = max(pireCopie, t2.timeIntervalSince(t1))
  var somme = 0.0
  var n = 0.0
  if avant.p.count == apres.p.count {
    for i in stride(from: 0, to: avant.p.count, by: 4) { for k in 0..<3 {
      somme += abs(Double(avant.p[i + k]) - Double(apres.p[i + k]))
      n += 1
    } }
  }
  let ecart = n > 0 ? somme / n : 999
  // Le même mur, copié deux pixels à côté : ce que l'essai doit savoir voir.
  let deplace = points(Redressement.jpeg(
    copie.image, coins: copie.coins.deplaces { CGPoint(x: $0.x + 8, y: $0.y) }, rapport: rapport, largeur: 1280, contexte: contexte)!)
  var faux = 0.0
  for i in stride(from: 0, to: min(avant.p.count, deplace.p.count), by: 4) { for k in 0..<3 { faux += abs(Double(avant.p[i + k]) - Double(deplace.p[i + k])) } }
  verifier("\(nom) : la même photo", avant.l == apres.l && avant.h == apres.h && ecart < 3 && faux / max(1, n) > ecart * 1.5,
           "écart moyen \(String(format: "%.2f", ecart)) sur 255 (décalée de 8 pixels : \(String(format: "%.2f", faux / max(1, n)))), copie \(CVPixelBufferGetWidth(copie.image)) × \(CVPixelBufferGetHeight(copie.image))")
}
verifier("un mur hors de l'image ne se copie pas",
         CopieReduite.copier(source, coins: coins([(2000, 0), (2400, 0), (2000, 900), (2400, 900)]), finesse: 1280) == nil, "")
print(String(format: "Sur ce Mac : image retenue %.1f ms avant, %.1f ms après", pireAvant * 1000, pireCopie * 1000))
print(rates == 0 ? "COPIE JUSTE" : "\(rates) RATÉS")
exit(rates == 0 ? 0 : 1)
