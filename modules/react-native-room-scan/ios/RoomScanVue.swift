import Foundation

/**
 CE QUE LA PHOTO D'UN MUR MONTRE VRAIMENT — la règle, sans ARKit ni image.

 À la fin du scan, l'app encadre une fenêtre sur la photo de son mur et
 demande ce qu'il y a au-dessus. Il faut donc savoir si ce haut de mur est
 bien DANS la photo, s'il se voit, et si l'image est nette. Déroulé sur Linux
 (`tools/essais-swift/vue.swift`).
 */
struct CoinsDuMur {
  /// Dans l'image, en pixels, depuis son coin haut gauche ; ils peuvent en sortir.
  var hautGauche: CGPoint
  var hautDroite: CGPoint
  var basGauche: CGPoint
  var basDroite: CGPoint

  var tous: [CGPoint] { [hautGauche, hautDroite, basGauche, basDroite] }
  func deplaces(_ f: (CGPoint) -> CGPoint) -> CoinsDuMur {
    CoinsDuMur(hautGauche: f(hautGauche), hautDroite: f(hautDroite), basGauche: f(basGauche), basDroite: f(basDroite))
  }

  /// Où tombe le point (a, b) du mur, de 0 à 1 depuis son coin haut gauche.
  func place(_ a: Double, _ b: Double) -> CGPoint {
    let (p0, p1, p2, p3) = (hautGauche, hautDroite, basDroite, basGauche)
    let dx1 = Double(p1.x - p2.x), dx2 = Double(p3.x - p2.x), dx3 = Double(p0.x - p1.x + p2.x - p3.x)
    let dy1 = Double(p1.y - p2.y), dy2 = Double(p3.y - p2.y), dy3 = Double(p0.y - p1.y + p2.y - p3.y)
    let d = dx1 * dy2 - dx2 * dy1
    guard abs(d) > 1e-9 else { return CGPoint(x: Double.nan, y: Double.nan) }
    let g = (dx3 * dy2 - dx2 * dy3) / d
    let h = (dx1 * dy3 - dx3 * dy1) / d
    let w = g * a + h * b + 1
    let ax = Double(p1.x) - Double(p0.x) + g * Double(p1.x)
    let bx = Double(p3.x) - Double(p0.x) + h * Double(p3.x)
    let ay = Double(p1.y) - Double(p0.y) + g * Double(p1.y)
    let by = Double(p3.y) - Double(p0.y) + h * Double(p3.y)
    return CGPoint(x: (ax * a + bx * b + Double(p0.x)) / w, y: (ay * a + by * b + Double(p0.y)) / w)
  }
}

/// Une part du mur, de 0 à 1, depuis le coin haut gauche de sa photo.
struct PartDuMur: Equatable {
  var x0: Double, x1: Double, y0: Double, y1: Double
  static let entier = PartDuMur(x0: 0, x1: 1, y0: 0, y1: 1)
  var aire: Double { max(0, x1 - x0) * max(0, y1 - y0) }

  func commune(_ p: PartDuMur) -> PartDuMur {
    PartDuMur(x0: max(x0, p.x0), x1: min(x1, p.x1), y0: max(y0, p.y0), y1: min(y1, p.y1))
  }
  /// La même part, dite dans un mur où celui-ci n'occupe que `cadre`.
  func dans(_ cadre: PartDuMur) -> PartDuMur {
    let l = cadre.x1 - cadre.x0, h = cadre.y1 - cadre.y0
    return PartDuMur(x0: cadre.x0 + x0 * l, x1: cadre.x0 + x1 * l, y0: cadre.y0 + y0 * h, y1: cadre.y0 + y1 * h)
      .commune(.entier)
  }
}

/// Un mur tel qu'il était à la prise, vu de face : `droite`, celle de qui le regarde.
struct PanDeMur {
  var milieu: SIMD3<Float>
  var droite: SIMD2<Float>
  var longueur: Float
  var hauteur: Float

  /**
   LE MUR A GRANDI DEPUIS. RoomPlan le découvre peu à peu : photographié à
   1,50 m de haut, il en fait 2,50 à la fin. Rend la place de l'ancien dans
   le neuf ; elle peut en sortir.
   */
  func cadre(dans neuf: PanDeMur) -> PartDuMur? {
    guard longueur > 0.1, hauteur > 0.1, neuf.longueur > 0.1, neuf.hauteur > 0.1 else { return nil }
    let e = milieu - neuf.milieu
    let u = Double(e.x * neuf.droite.x + e.z * neuf.droite.y)
    let (l, h, L, H) = (Double(longueur), Double(hauteur), Double(neuf.longueur), Double(neuf.hauteur))
    // La hauteur se compte depuis le haut, comme sur la photo.
    let v = Double(neuf.milieu.y - milieu.y)
    return PartDuMur(x0: (u - l / 2) / L + 0.5, x1: (u + l / 2) / L + 0.5, y0: (v - h / 2) / H + 0.5, y1: (v + h / 2) / H + 0.5)
  }
}

enum VueDuMur {

  /// La largeur de la photo redressée, en pixels.
  static let LARGEUR = 1280.0
  /// Au-delà, le filé se voit ; la note baisse, une vue plus nette la remplacera.
  static let FILE_NET = 3.0

  private static func visible(_ c: CoinsDuMur, _ a: Double, _ b: Double, _ L: Double, _ H: Double) -> Bool {
    let p = c.place(a, b)
    return Double(p.x) >= 0 && Double(p.x) <= L && Double(p.y) >= 0 && Double(p.y) <= H
  }

  /**
   LA PART DU MUR DANS L'IMAGE, BORDS COMPRIS, le haut comptant double.

   On ne regardait que l'intérieur du mur : une vue sans ses quarante
   centimètres du haut avait la note parfaite, et rien ne la remplaçait. Or
   c'est là que sont les coffres.
   */
  static func note(_ c: CoinsDuMur, largeur L: Double, hauteur H: Double) -> Double {
    var vus = 0.0
    var total = 0.0
    for b in [0.01, 0.25, 0.5, 0.75, 0.99] {
      let poids = b < 0.1 ? 2.0 : 1.0
      for a in [0.01, 0.25, 0.5, 0.75, 0.99] {
        total += poids
        if visible(c, a, b, L, H) { vus += poids }
      }
    }
    return vus / total
  }

  /**
   LE PLUS GRAND RECTANGLE DU MUR ENTIÈREMENT DANS L'IMAGE. Vue de biais, la
   part visible est un trapèze : son encombrement promettrait des coins que la
   photo n'a pas. À un trentième près, jamais au-delà.
   */
  static func vu(_ c: CoinsDuMur, largeur L: Double, hauteur H: Double) -> PartDuMur? {
    let n = 30
    var hauteurs = [Int](repeating: 0, count: n + 1)
    var meilleur: PartDuMur?
    for j in 0...n {
      for i in 0...n {
        hauteurs[i] = visible(c, Double(i) / Double(n), Double(j) / Double(n), L, H) ? hauteurs[i] + 1 : 0
      }
      // Entre quels points de cette ligne, et jusqu'où au-dessus ?
      for g in 0...n where hauteurs[g] > 1 {
        var haut = hauteurs[g]
        for d in g...n {
          haut = min(haut, hauteurs[d])
          if haut < 2 { break }
          let p = PartDuMur(x0: Double(g) / Double(n), x1: Double(d) / Double(n),
                            y0: Double(j - haut + 1) / Double(n), y1: Double(j) / Double(n))
          if p.aire > (meilleur?.aire ?? 0) { meilleur = p }
        }
      }
    }
    return meilleur
  }

  /**
   LE FILÉ, EN PIXELS DE LA PHOTO : de combien le mur a glissé pendant la pose.
   `apres` : les mêmes coins, `ecart` secondes plus tard.
   */
  static func file(_ avant: CoinsDuMur, _ apres: CoinsDuMur, ecart: Double, pose: Double, vu: PartDuMur) -> Double? {
    guard ecart > 0.004, ecart < 0.3, pose > 0, pose < 1 else { return nil }
    var pire = 0.0
    for b in [vu.y0, (vu.y0 + vu.y1) / 2, vu.y1] {
      let gauche = avant.place(vu.x0, b), droite = avant.place(vu.x1, b)
      let large = Double(hypot(droite.x - gauche.x, droite.y - gauche.y))
      guard large > 1, vu.x1 > vu.x0 else { return nil }
      let echelle = LARGEUR * (vu.x1 - vu.x0) / large
      for a in [vu.x0, (vu.x0 + vu.x1) / 2, vu.x1] {
        let p = avant.place(a, b), q = apres.place(a, b)
        pire = max(pire, Double(hypot(q.x - p.x, q.y - p.y)) / ecart * pose * echelle)
      }
    }
    return pire.isFinite ? pire : nil
  }

  /// Une vue filée vaut moins ; sans mesure, on ne la punit pas.
  static func nettete(_ file: Double?) -> Double {
    guard let f = file, f > FILE_NET else { return 1 }
    return FILE_NET / f
  }
}

/**
 LA PHOTO ATTEND QUE LA MAIN S'ARRÊTE. Premier vrai relevé, de nuit : 57 vues
 filées pour 17 gardées. On tirait au battement, deux fois par seconde, au
 hasard du geste ; or une main qui balaie un mur s'arrête à chaque bout. On
 regarde donc la caméra seule (aucune image retenue) toutes les quarante
 millisecondes, et l'on prend au premier instant calme. S'il ne vient pas, on
 prend quand même avant le battement suivant : filée, elle vaut mieux que rien.
 */
struct GuetDuCalme {
  static let PAS = 0.04
  static let REGARDS = 9
  private var regards = 0

  /// `file` : ce que l'image glisserait pendant la pose, en ce moment ; `nil` au premier regard, qui n'a pas d'avant.
  mutating func prendre(_ file: Double?) -> Bool {
    regards += 1
    return regards >= Self.REGARDS || (file.map { $0 <= VueDuMur.FILE_NET } ?? false)
  }
}
