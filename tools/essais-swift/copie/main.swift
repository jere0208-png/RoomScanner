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
/*
  D'OÙ VIENT CHAQUE POINT — une image où le gris dit la place (de gauche à
  droite, puis de haut en bas), et l'homographie exacte pour juge : les deux
  chemins se mesurent à la géométrie, pas seulement l'un à l'autre.
*/
func degrade(_ enLargeur: Bool) -> CVPixelBuffer {
  let p = image()
  CVPixelBufferLockBaseAddress(p, [])
  let y = CVPixelBufferGetBaseAddressOfPlane(p, 0)!.assumingMemoryBound(to: UInt8.self)
  let ly = CVPixelBufferGetBytesPerRowOfPlane(p, 0)
  for j in 0..<H { for i in 0..<L { y[j * ly + i] = UInt8(enLargeur ? i * 255 / (L - 1) : j * 255 / (H - 1)) } }
  let c = CVPixelBufferGetBaseAddressOfPlane(p, 1)!.assumingMemoryBound(to: UInt8.self)
  memset(c, 128, CVPixelBufferGetBytesPerRowOfPlane(p, 1) * H / 2)
  CVPixelBufferUnlockBaseAddress(p, [])
  return p
}
/// Le point de l'image sous la place (a, b) du mur, de 0 à 1 depuis son coin haut gauche.
func sousLeMur(_ c: CoinsDuMur, _ a: Double, _ b: Double) -> CGPoint {
  let (p0, p1, p2, p3) = (c.hautGauche, c.hautDroite, c.basDroite, c.basGauche)
  let (dx1, dx2, dx3) = (p1.x - p2.x, p3.x - p2.x, p0.x - p1.x + p2.x - p3.x)
  let (dy1, dy2, dy3) = (p1.y - p2.y, p3.y - p2.y, p0.y - p1.y + p2.y - p3.y)
  let d = dx1 * dy2 - dx2 * dy1
  let g = (dx3 * dy2 - dx2 * dy3) / d
  let h = (dx1 * dy3 - dx3 * dy1) / d
  let w = g * a + h * b + 1
  return CGPoint(x: ((p1.x - p0.x + g * p1.x) * a + (p3.x - p0.x + h * p3.x) * b + p0.x) / w,
                 y: ((p1.y - p0.y + g * p1.y) * a + (p3.y - p0.y + h * p3.y) * b + p0.y) / w)
}
let (enLargeur, enHauteur) = (degrade(true), degrade(false))
for (nom, c, rapport) in cas {
  var dit = ""
  for (chemin, reduit) in [("image entière", false), ("copie", true)] {
    var pire = 0.0
    var ou = ""
    for (source, horizontal) in [(enLargeur, true), (enHauteur, false)] {
      let k = reduit ? CopieReduite.copier(source, coins: c, finesse: 1280)! : (image: source, coins: c)
      let p = points(Redressement.jpeg(k.image, coins: k.coins, rapport: rapport, largeur: 1280, contexte: contexte)!)
      for a in stride(from: 0.05, to: 1, by: 0.1) { for b in stride(from: 0.05, to: 1, by: 0.1) {
        let v = sousLeMur(c, a, b)
        guard v.x > 30, v.x < Double(L) - 30, v.y > 30, v.y < Double(H) - 30 else { continue }
        let gris = Double(p.p[(Int(b * Double(p.h)) * p.l + Int(a * Double(p.l))) * 4])
        let lu = gris / 255 * Double((horizontal ? L : H) - 1)
        let e = abs(lu - (horizontal ? v.x : v.y))
        if e > pire { pire = e; ou = String(format: "%@ en (%.2f, %.2f) : lu %.0f, vrai %.0f", horizontal ? "x" : "y", a, b, lu, horizontal ? v.x : v.y) }
      } }
    }
    dit += "\(chemin) \(String(format: "%.0f", pire)) px (\(ou)) ; "
    // Un cran de gris vaut 7,5 pixels : deux crans, et le JPEG.
    if reduit { verifier("\(nom) : chaque point vient du bon endroit", pire < 20, dit) }
  }
}
/// Une image d'un seul gris.
func uni(_ gris: UInt8) -> CVPixelBuffer {
  let p = image()
  CVPixelBufferLockBaseAddress(p, [])
  memset(CVPixelBufferGetBaseAddressOfPlane(p, 0)!, Int32(gris), CVPixelBufferGetBytesPerRowOfPlane(p, 0) * H)
  memset(CVPixelBufferGetBaseAddressOfPlane(p, 1)!, 128, CVPixelBufferGetBytesPerRowOfPlane(p, 1) * H / 2)
  CVPixelBufferUnlockBaseAddress(p, [])
  return p
}
let clartes = [0, 51, 255].map { PhotoDuMur.lumiere(uni($0), coins: cas[0].1) ?? -1 }
verifier("la lumière : noir, sombre, blanc", abs(clartes[0]) < 0.01 && abs(clartes[1] - 0.2) < 0.01 && abs(clartes[2] - 1) < 0.01, "\(clartes)")

// Une photo noire, prise quand le mur était plus petit : elle se remet en bas à gauche, le reste en gris.
let noire = Redressement.jpeg(uni(0), coins: cas[1].1, rapport: 0.5, largeur: 1280, contexte: contexte)!
let remise = points(PhotoDuMur.remettre(noire, a: PartDuMur(x0: 0, x1: 0.75, y0: 0.4, y1: 1), rapport: 0.625, contexte: contexte)!)
func gris(_ a: Double, _ b: Double) -> Int { Int(remise.p[(Int(b * Double(remise.h)) * remise.l + Int(a * Double(remise.l))) * 4]) }
verifier("un mur qui a grandi : sa photo garde sa place, sans s'étirer",
         remise.l == 1280 && remise.h == 800 && gris(0.1, 0.9) < 30 && gris(0.7, 0.45) < 30 && gris(0.8, 0.9) > 180 && gris(0.1, 0.35) > 180,
         "\(remise.l) × \(remise.h) : \(gris(0.1, 0.9)), \(gris(0.7, 0.45)), \(gris(0.8, 0.9)), \(gris(0.1, 0.35))")
verifier("un mur hors de l'image ne se copie pas",
         CopieReduite.copier(source, coins: coins([(2000, 0), (2400, 0), (2000, 900), (2400, 900)]), finesse: 1280) == nil, "")
print(String(format: "Sur ce Mac : image retenue %.1f ms avant, %.1f ms après", pireAvant * 1000, pireCopie * 1000))
print(rates == 0 ? "COPIE JUSTE" : "\(rates) RATÉS")
exit(rates == 0 ? 0 : 1)
