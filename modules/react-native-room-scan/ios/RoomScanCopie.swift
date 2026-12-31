import Foundation
import Accelerate
import CoreImage
import CoreImage.CIFilterBuiltins
import CoreVideo
import ImageIO

/**
 LA PHOTO D'UN MUR TRAVAILLE SUR SA COPIE.

 ARKit ne possède qu'une poignée de tampons d'image et les recycle. On gardait
 le sien pendant tout le redressement et l'encodage : carte graphique en basse
 priorité, puis JPEG, à côté de RoomPlan. Un tampon retenu, c'est une image de
 moins pour le suivi.

 On ne copie donc que le rectangle où se tient le mur, réduit à la finesse de
 la photo finale, et l'image repart aussitôt. Le redressement travaille
 ensuite sur la copie, aussi longtemps qu'il veut.

 Sans ARKit ni RoomPlan, exprès : l'essai se déroule sur un Mac
 (`tools/essais-swift/copie`), l'ancien chemin à côté du neuf.
 */
enum CopieReduite {

  /// Le rectangle à copier (pixels pairs : la couleur est à demi-finesse) et sa taille d'arrivée.
  struct Cadre: Equatable {
    var x: Int, y: Int, largeur: Int, hauteur: Int
    var versLargeur: Int, versHauteur: Int
  }

  /// `nil` : le mur n'est pas dans l'image.
  static func cadre(_ coins: CoinsDuMur, largeur L: Int, hauteur H: Int, finesse: Int) -> Cadre? {
    let xs = coins.tous.map { $0.x }
    let ys = coins.tous.map { $0.y }
    guard (xs + ys).allSatisfy({ $0.isFinite && abs($0) < 1e6 }), let x0 = xs.min(), let x1 = xs.max(),
          let y0 = ys.min(), let y1 = ys.max() else { return nil }
    // Quatre pixels autour : le bord du mur se lit entre deux pixels.
    let gauche = max(0, Int(x0) - 4) & ~1
    let haut = max(0, Int(y0) - 4) & ~1
    let droite = min(L & ~1, (Int(x1) + 6) & ~1)
    let bas = min(H & ~1, (Int(y1) + 6) & ~1)
    guard droite - gauche >= 16, bas - haut >= 16 else { return nil }
    let r = min(1, Double(finesse) / Double(droite - gauche))
    return Cadre(
      x: gauche, y: haut, largeur: droite - gauche, hauteur: bas - haut,
      versLargeur: max(2, Int(Double(droite - gauche) * r) & ~1),
      versHauteur: max(2, Int(Double(bas - haut) * r) & ~1))
  }

  /// La copie, et les coins du mur dans la copie. Rien n'y retient l'image d'origine.
  static func copier(_ image: CVPixelBuffer, coins: CoinsDuMur, finesse: Int) -> (image: CVPixelBuffer, coins: CoinsDuMur)? {
    let format = CVPixelBufferGetPixelFormatType(image)
    guard format == kCVPixelFormatType_420YpCbCr8BiPlanarFullRange
            || format == kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange,
          let c = cadre(coins, largeur: CVPixelBufferGetWidth(image), hauteur: CVPixelBufferGetHeight(image), finesse: finesse)
    else { return nil }
    var sortie: CVPixelBuffer?
    let options = [kCVPixelBufferIOSurfacePropertiesKey as String: [String: Any]()] as CFDictionary
    guard CVPixelBufferCreate(nil, c.versLargeur, c.versHauteur, format, options, &sortie) == kCVReturnSuccess,
          let copie = sortie else { return nil }
    guard CVPixelBufferLockBaseAddress(image, .readOnly) == kCVReturnSuccess else { return nil }
    defer { CVPixelBufferUnlockBaseAddress(image, .readOnly) }
    guard CVPixelBufferLockBaseAddress(copie, []) == kCVReturnSuccess else { return nil }
    defer { CVPixelBufferUnlockBaseAddress(copie, []) }
    for plan in 0..<2 {
      // Le plan des couleurs : moitié moins de lignes, deux octets par point.
      let d = plan + 1
      guard let de = CVPixelBufferGetBaseAddressOfPlane(image, plan),
            let vers = CVPixelBufferGetBaseAddressOfPlane(copie, plan) else { return nil }
      let ligne = CVPixelBufferGetBytesPerRowOfPlane(image, plan)
      var a = vImage_Buffer(
        data: de.advanced(by: c.y / d * ligne + c.x), height: vImagePixelCount(c.hauteur / d),
        width: vImagePixelCount(c.largeur / d), rowBytes: ligne)
      var b = vImage_Buffer(
        data: vers, height: vImagePixelCount(c.versHauteur / d), width: vImagePixelCount(c.versLargeur / d),
        rowBytes: CVPixelBufferGetBytesPerRowOfPlane(copie, plan))
      let fait = plan == 0
        ? vImageScale_Planar8(&a, &b, nil, vImage_Flags(kvImageNoFlags))
        : vImageScale_CbCr8(&a, &b, nil, vImage_Flags(kvImageNoFlags))
      guard fait == kvImageNoError else { return nil }
    }
    // Comment ses couleurs se lisent : sans quoi la photo changerait de teinte.
    for cle in [kCVImageBufferYCbCrMatrixKey, kCVImageBufferColorPrimariesKey, kCVImageBufferTransferFunctionKey] {
      if let v = CVBufferCopyAttachment(image, cle, nil) { CVBufferSetAttachment(copie, cle, v, .shouldPropagate) }
    }
    let kx = CGFloat(c.versLargeur) / CGFloat(c.largeur)
    let ky = CGFloat(c.versHauteur) / CGFloat(c.hauteur)
    return (copie, coins.deplaces { CGPoint(x: ($0.x - CGFloat(c.x)) * kx, y: ($0.y - CGFloat(c.y)) * ky) })
  }
}

/// Ce que la photo vaut, une fois prise : sa lumière, et sa place si le mur a grandi.
enum PhotoDuMur {

  /**
   LA LUMIÈRE DU MUR, de 0 (noir) à 1 : la moyenne de l'image, sur le mur seul.
   Quatre cents points lus dans la copie, à côté du redressement ce n'est rien.
   */
  static func lumiere(_ image: CVPixelBuffer, coins: CoinsDuMur) -> Double? {
    let format = CVPixelBufferGetPixelFormatType(image)
    let etroit = format == kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange
    guard etroit || format == kCVPixelFormatType_420YpCbCr8BiPlanarFullRange,
          CVPixelBufferLockBaseAddress(image, .readOnly) == kCVReturnSuccess else { return nil }
    defer { CVPixelBufferUnlockBaseAddress(image, .readOnly) }
    guard let base = CVPixelBufferGetBaseAddressOfPlane(image, 0) else { return nil }
    let ligne = CVPixelBufferGetBytesPerRowOfPlane(image, 0)
    let L = CVPixelBufferGetWidth(image)
    let H = CVPixelBufferGetHeight(image)
    let y = base.assumingMemoryBound(to: UInt8.self)
    var somme = 0.0
    var n = 0.0
    for j in 0..<20 {
      for i in 0..<20 {
        let p = coins.place((Double(i) + 0.5) / 20, (Double(j) + 0.5) / 20)
        guard p.x >= 0, p.y >= 0, p.x < CGFloat(L), p.y < CGFloat(H) else { continue }
        somme += Double(y[Int(p.y) * ligne + Int(p.x)])
        n += 1
      }
    }
    guard n > 0 else { return nil }
    let moyenne = somme / n
    return min(1, max(0, etroit ? (moyenne - 16) / 219 : moyenne / 255))
  }

  /**
   LE MUR A GRANDI APRÈS LA PHOTO : elle se remet à sa place dans le mur
   livré, le reste en gris neutre. Étirée, elle décalerait tout ce qu'elle porte.
   */
  static func remettre(_ jpeg: Data, a cadre: PartDuMur, rapport: Double, contexte: CIContext) -> Data? {
    guard let photo = CIImage(data: jpeg), photo.extent.width > 1, photo.extent.height > 1 else { return nil }
    let toile = CGRect(x: 0, y: 0, width: VueDuMur.LARGEUR, height: (VueDuMur.LARGEUR * rapport).rounded())
    let l = (cadre.x1 - cadre.x0) * Double(toile.width)
    let h = (cadre.y1 - cadre.y0) * Double(toile.height)
    guard l > 1, h > 1, l < 40_000, h < 40_000, toile.height > 1, toile.height < 40_000 else { return nil }
    // Core Image compte depuis le bas.
    let mise = photo
      .transformed(by: CGAffineTransform(scaleX: CGFloat(l) / photo.extent.width, y: CGFloat(h) / photo.extent.height))
      .transformed(by: CGAffineTransform(translationX: CGFloat(cadre.x0) * toile.width, y: CGFloat(1 - cadre.y1) * toile.height))
    return Redressement.encoder(mise.composited(over: Redressement.neutre.cropped(to: toile)).cropped(to: toile), contexte)
  }
}

enum Redressement {

  static let neutre = CIImage(color: CIColor(red: 0.86, green: 0.86, blue: 0.85))

  /// Le JPEG directement depuis l'image Core Image : sans passer par une
  /// image bitmap puis une UIImage, deux copies de moins par photo.
  static func encoder(_ image: CIImage, _ contexte: CIContext) -> Data? {
    let espace = CGColorSpace(name: CGColorSpace.sRGB) ?? CGColorSpaceCreateDeviceRGB()
    let qualite = CIImageRepresentationOption(rawValue: kCGImageDestinationLossyCompressionQuality as String)
    return contexte.jpegRepresentation(of: image, colorSpace: espace, options: [qualite: 0.8])
  }

  /**
   LES QUATRE COINS DU MUR, RAMENÉS À UN RECTANGLE à son rapport exact
   (`rapport` : hauteur sur longueur). Ce que l'image ne montrait pas devient
   un gris neutre.
   */
  static func jpeg(
    _ image: CVPixelBuffer, coins: CoinsDuMur, rapport: CGFloat, largeur: CGFloat, contexte: CIContext
  ) -> Data? {
    let H = CGFloat(CVPixelBufferGetHeight(image))
    // Core Image compte depuis le bas.
    let c = coins.deplaces { CGPoint(x: $0.x, y: H - $0.y) }
    /*
      LE MUR ENTIER, MÊME CE QUI SORT DU CADRE. Le filtre rogne son résultat à
      ce que l'image montre ; étiré ensuite à la taille du mur, un pan coupé
      par le bord décalait tout ce qu'il portait (266 pixels à l'essai). On lui
      donne donc un fond neutre aussi grand que le mur.
    */
    let vue = CIImage(cvPixelBuffer: image)
    let xs = c.tous.map { $0.x }
    let ys = c.tous.map { $0.y }
    guard let x0 = xs.min(), let x1 = xs.max(), let y0 = ys.min(), let y1 = ys.max(),
          max(x1 - x0, y1 - y0) < 12 * max(vue.extent.width, H) else { return nil }
    let filtre = CIFilter.perspectiveCorrection()
    filtre.inputImage = vue.composited(over: neutre.cropped(
      to: CGRect(x: x0, y: y0, width: x1 - x0, height: y1 - y0).insetBy(dx: -4, dy: -4).integral.union(vue.extent)))
    filtre.topLeft = c.hautGauche
    filtre.topRight = c.hautDroite
    filtre.bottomLeft = c.basGauche
    filtre.bottomRight = c.basDroite
    guard let redresse = filtre.outputImage else { return nil }
    let e = redresse.extent
    guard e.width > 1, e.height > 1, e.width.isFinite, e.height.isFinite else { return nil }
    let hauteur = (largeur * rapport).rounded()
    let cadre = CGRect(x: 0, y: 0, width: largeur, height: hauteur)
    let mis = redresse
      .transformed(by: CGAffineTransform(translationX: -e.minX, y: -e.minY))
      .transformed(by: CGAffineTransform(scaleX: largeur / e.width, y: hauteur / e.height))
    let fond = neutre.cropped(to: cadre)
    return encoder(mis.composited(over: fond).cropped(to: cadre), contexte)
  }
}
