import Foundation
import simd

/**
 LA MÉMOIRE DE CE QUE LE LIDAR A VU, une seule, dès la première image.

 Il y en avait deux. Le nuage général prenait un pixel de profondeur sur
 trente-six et s'arrêtait à 250 000 grains : les dernières pièces d'un logement
 n'y entraient plus. Les abords des baies, serrés, ne commençaient qu'une fois
 la fenêtre annoncée par RoomPlan : le haut du mur balayé avant était perdu.

 Ici, un pixel sur quatre, partout, sans rien attendre de RoomPlan. Des cases
 de cinq centimètres, cinq points chacune au plus, où chaque point vu a la même
 chance de rester. On y note aussi où regarde la surface, si l'iPhone en était
 sûr, et si on l'a vue de DEUX ENDROITS. Le sol et les dessus de meubles
 n'entrent pas : ils prendraient la moitié de la place et n'apprennent rien.

 Mémoire : 34 octets la case, 17,8 Mo au plus, 1 Mo au départ ; elle double en
 grandissant. Au-delà de 360 000 cases, plus rien n'entre, et c'est compté.

 Les points restent dans le repère de la session. Sans ARKit, exprès : déroulé
 et chronométré sur Linux par `tools/essais-swift`.
 */
struct MemoireDeProfondeur {

  static let CASE: Float = 0.05
  static let PAR_CASE = 5
  static let PLACES_MIN = 1 << 15
  static let PLACES_MAX = 1 << 19
  /// Au-delà, la profondeur ne tient plus ses promesses.
  static let PORTEE: Float = 3.5
  /// Un quart de tour à la seconde : l'image et sa pose ne vont plus ensemble.
  static let TROP_VITE: Float = 1.57
  /// Deux regards sont de deux endroits quand un demi-mètre les sépare.
  static let AILLEURS: Float = 0.5
  /// Une vingtaine de minutes de scan ; après, un regard sur deux s'efface.
  static let REGARDS_MAX = 6000

  /// La caméra d'une image, réduite à ce qui place un point dedans. Tout est compté en pixels de profondeur.
  struct Oeil {
    let position: SIMD3<Float>
    let inverse: simd_float4x4
    let fx: Float
    let fy: Float
    let cx: Float
    let cy: Float
    let largeur: Float
    let hauteur: Float
    /// Radians par seconde à l'instant de l'image (`Allure`).
    let vitesse: Float

    /// Où tombe un point dans l'image, de 0 à 1 ; `nil` derrière l'objectif.
    func projeter(_ p: SIMD3<Float>) -> SIMD2<Float>? {
      let q = inverse * SIMD4<Float>(p.x, p.y, p.z, 1)
      guard -q.z > 0.15 else { return nil }
      return SIMD2<Float>((fx * q.x / -q.z + cx) / largeur, (fy * -q.y / -q.z + cy) / hauteur)
    }
  }

  /// Un point rendu : sa place, l'azimut où regarde la surface (`nil` : couchée), et ce qu'il vaut.
  struct Point {
    let p: SIMD3<Float>
    let azimut: Float?
    /// L'iPhone n'en était qu'à moitié sûr, et n'a rien eu de mieux ici.
    let moyen: Bool
    let deuxEndroits: Bool
  }

  /// Pixels lisibles par confiance : haute, moyenne, basse. Le premier vrai relevé dira où l'on en est.
  private(set) var confiances = SIMD3<Int>(0, 0, 0)
  private(set) var prises = 0
  /// Images jetées, prises en tournant trop vite.
  private(set) var rapides = 0
  /// Points refusés faute de place.
  private(set) var refus = 0
  private(set) var compte = 0
  private(set) var regards: [Oeil] = []

  private var cles: [UInt64] = []
  /// Bits 0 à 11 : combien de points vus. 14 : moyen. 15 : de deux endroits.
  private var etats: [UInt16] = []
  private var premiers: [SIMD2<Int16>] = []
  private var octets: [UInt8] = []
  private var graine: UInt32 = 2_463_534_242

  private static let MOYEN: UInt16 = 1 << 14
  private static let DEUX: UInt16 = 1 << 15
  private static let COMBIEN: UInt16 = 0x0FFF
  /// Un tour d'azimut en 250 pas ; au-delà, une surface couchée.
  private static let TOUR: Float = 250
  private static let COUCHE: UInt8 = 255

  var places: Int { cles.count }
  var octetsPris: Int { cles.count * (8 + 2 + 4 + Self.PAR_CASE * 4) + regards.count * MemoryLayout<Oeil>.stride }

  mutating func vider() { self = MemoireDeProfondeur() }

  // MARK: - Verser une image

  /**
   UNE IMAGE DE PROFONDEUR. Une arête se reconnaît à sa marche : la profondeur
   y flotte entre deux faces. Mais le dessous d'un coffre, vu de deux mètres,
   fuit de trois centimètres par pixel : une pente régulière est une surface.
   `confiance` : un octet par pixel, 0 à 2 ; `phase` décale la grille d'une
   image à l'autre, pour ne pas relire toujours les mêmes pixels.
   */
  mutating func verser(
    profondeur: UnsafeRawPointer, ligne: Int, confiance: UnsafeRawPointer, ligneConfiance: Int,
    oeil: Oeil, pose: simd_float4x4
  ) {
    noter(oeil)
    guard oeil.vitesse <= Self.TROP_VITE else {
      rapides += 1
      return
    }
    prises += 1
    let (large, haut) = (Int(oeil.largeur), Int(oeil.hauteur))
    guard large > 8, haut > 8 else { return }
    let (ax, ay, az) = (pose.columns.0, pose.columns.1, pose.columns.2)
    let o = oeil.position
    let ici = SIMD2<Int16>(Self.demiDecimetre(o.x), Self.demiDecimetre(o.z))
    let (di, dj) = (prises & 1, (prises >> 1) & 1)
    var vues = SIMD3<Int>(0, 0, 0)
    for j in stride(from: 3 + dj, to: haut - 3, by: 2) {
      let l = profondeur.advanced(by: j * ligne).assumingMemoryBound(to: Float32.self)
      let dessus = profondeur.advanced(by: (j - 2) * ligne).assumingMemoryBound(to: Float32.self)
      let dessous = profondeur.advanced(by: (j + 2) * ligne).assumingMemoryBound(to: Float32.self)
      let sure = confiance.advanced(by: j * ligneConfiance).assumingMemoryBound(to: UInt8.self)
      let y = (oeil.cy - Float(j) - 0.5) / oeil.fy
      let pasY = 2 / oeil.fy
      for i in stride(from: 3 + di, to: large - 3, by: 2) {
        let z = l[i]
        guard z > 0.3, z < Self.PORTEE else { continue }
        let c = sure[i]
        vues[c >= 2 ? 0 : c == 1 ? 1 : 2] += 1
        guard c >= 1 else { continue }
        let (g, d, h, b) = (l[i - 2], l[i + 2], dessus[i], dessous[i])
        guard abs(d + g - 2 * z) < 0.015 * z, abs(b + h - 2 * z) < 0.015 * z,
              abs(d - z) < 0.08 * z, abs(b - z) < 0.08 * z else { continue }
        // Repère ARKit : +X à droite, +Y en haut, −Z devant l'objectif.
        let x = (Float(i) + 0.5 - oeil.cx) / oeil.fx
        let pasX = 2 / oeil.fx
        let aCote = SIMD3<Float>((x + pasX) * d - (x - pasX) * g, y * (d - g), g - d)
        let enHaut = SIMD3<Float>(x * (h - b), (y + pasY) * h - (y - pasY) * b, b - h)
        let n = SIMD3<Float>(aCote.y * enHaut.z - aCote.z * enHaut.y,
                             aCote.z * enHaut.x - aCote.x * enHaut.z,
                             aCote.x * enHaut.y - aCote.y * enHaut.x)
        let ny = ax.y * n.x + ay.y * n.y + az.y * n.z
        let couche = ny * ny > 0.5 * simd_dot(n, n)
        // Un sol, une table : rien de ce qu'on cherche.
        if couche, ny > 0 { continue }
        var code = Self.COUCHE
        if !couche {
          let tour = atan2(ax.z * n.x + ay.z * n.y + az.z * n.z, ax.x * n.x + ay.x * n.y + az.x * n.z) / (2 * .pi)
          code = UInt8(max(0, min(249, (tour < 0 ? tour + 1 : tour) * Self.TOUR)))
        }
        let (px, py) = (x * z, y * z)
        ajouter(SIMD3<Float>(ax.x * px + ay.x * py - az.x * z + o.x,
                             ax.y * px + ay.y * py - az.y * z + o.y,
                             ax.z * px + ay.z * py - az.z * z + o.z),
                code: code, moyen: c < 2, ici: ici)
      }
    }
    confiances = confiances &+ vues
  }

  private mutating func noter(_ o: Oeil) {
    regards.append(o)
    guard regards.count > Self.REGARDS_MAX else { return }
    regards = stride(from: 0, to: regards.count, by: 2).map { regards[$0] }
  }

  private static func demiDecimetre(_ v: Float) -> Int16 { Int16(max(-32_000, min(32_000, (v * 20).rounded()))) }

  private static func melanger(_ cle: UInt64) -> UInt64 {
    var k = cle &* 0x9E37_79B9_7F4A_7C15
    k ^= k >> 32
    return k
  }

  private mutating func ajouter(_ p: SIMD3<Float>, code: UInt8, moyen: Bool, ici: SIMD2<Int16>) {
    guard p.x.isFinite, p.y.isFinite, p.z.isFinite, abs(p.x) < 1000, abs(p.y) < 1000, abs(p.z) < 1000 else { return }
    let c = (p / Self.CASE).rounded(.down)
    let reste = (p / Self.CASE - c) * 256
    func rang(_ v: Float) -> UInt64 { UInt64(Int64(v) + 1_000_000) }
    let cle = (rang(c.x) << 42) | (rang(c.y) << 21) | rang(c.z)
    if compte * 10 >= cles.count * 7 { agrandir() }
    let masque = cles.count - 1
    var i = Int(truncatingIfNeeded: Self.melanger(cle)) & masque
    while cles[i] != 0, cles[i] != cle { i = (i + 1) & masque }
    var etat = etats[i]
    if cles[i] == 0 {
      guard compte * 10 < cles.count * 7 else { refus += 1; return }
      cles[i] = cle
      compte += 1
      premiers[i] = ici
      etat = moyen ? Self.MOYEN : 0
    } else if etat & Self.MOYEN != 0, !moyen {
      // Un point sûr chasse les points moyens : il n'en reste rien.
      premiers[i] = ici
      etat = 0
    } else if etat & Self.MOYEN == 0, moyen {
      return
    }
    let loin = SIMD2<Int32>(truncatingIfNeeded: ici) &- SIMD2<Int32>(truncatingIfNeeded: premiers[i])
    if Float(loin.x &* loin.x &+ loin.y &* loin.y) >= Self.AILLEURS * Self.AILLEURS * 400 { etat |= Self.DEUX }
    let n = etat & Self.COMBIEN
    var place = Int(n)
    if place >= Self.PAR_CASE {
      graine ^= graine << 13
      graine ^= graine >> 17
      graine ^= graine << 5
      place = Int(graine % (UInt32(n) + 1))
    }
    if n < Self.COMBIEN { etat += 1 }
    etats[i] = etat
    guard place < Self.PAR_CASE else { return }
    let k = (i * Self.PAR_CASE + place) * 4
    octets[k] = UInt8(max(0, min(255, reste.x)))
    octets[k + 1] = UInt8(max(0, min(255, reste.y)))
    octets[k + 2] = UInt8(max(0, min(255, reste.z)))
    octets[k + 3] = code
  }

  /// Deux fois plus de places. Une dizaine de millisecondes, quatre fois par logement, sur une file de fond.
  private mutating func agrandir() {
    let neuf = cles.isEmpty ? Self.PLACES_MIN : cles.count * 2
    guard neuf <= Self.PLACES_MAX else { return }
    let (c0, e0, p0, o0) = (cles, etats, premiers, octets)
    let lot = Self.PAR_CASE * 4
    cles = [UInt64](repeating: 0, count: neuf)
    etats = [UInt16](repeating: 0, count: neuf)
    premiers = [SIMD2<Int16>](repeating: SIMD2<Int16>(0, 0), count: neuf)
    octets = [UInt8](repeating: 0, count: neuf * lot)
    for a in 0..<c0.count where c0[a] != 0 {
      var i = Int(truncatingIfNeeded: Self.melanger(c0[a])) & (neuf - 1)
      while cles[i] != 0 { i = (i + 1) & (neuf - 1) }
      cles[i] = c0[a]
      etats[i] = e0[a]
      premiers[i] = p0[a]
      for k in 0..<lot { octets[i * lot + k] = o0[a * lot + k] }
    }
  }

  // MARK: - Relire

  private static func coin(_ cle: UInt64) -> SIMD3<Float> {
    func v(_ d: UInt64) -> Float { Float(Int64((cle >> d) & 0x1F_FFFF) - 1_000_000) * CASE }
    return SIMD3<Float>(v(42), v(21), v(0))
  }

  /// Les points des cases dont le centre plaît à `pris`.
  func parcourir(_ pris: (SIMD3<Float>) -> Bool, _ rendre: (Point) -> Void) {
    for i in 0..<cles.count where cles[i] != 0 {
      let c = Self.coin(cles[i])
      guard pris(c + Self.CASE / 2) else { continue }
      let etat = etats[i]
      for k in 0..<min(Self.PAR_CASE, Int(etat & Self.COMBIEN)) {
        let a = (i * Self.PAR_CASE + k) * 4
        let q = SIMD3<Float>(Float(octets[a]), Float(octets[a + 1]), Float(octets[a + 2])) + 0.5
        let code = octets[a + 3]
        rendre(Point(p: c + q * (Self.CASE / 256),
                     azimut: code == Self.COUCHE ? nil : (Float(code) + 0.5) / Self.TOUR * 2 * .pi,
                     moyen: etat & Self.MOYEN != 0, deuxEndroits: etat & Self.DEUX != 0))
      }
    }
  }

  /// Quelque chose se tient-il là, à une case près ?
  func occupe(_ p: SIMD3<Float>) -> Bool {
    guard !cles.isEmpty, p.x.isFinite, p.y.isFinite, p.z.isFinite, abs(p.x) < 1000, abs(p.y) < 1000, abs(p.z) < 1000 else { return false }
    let c = (p / Self.CASE).rounded(.down)
    let masque = cles.count - 1
    for dx in -1...1 { for dy in -1...1 { for dz in -1...1 {
      let (x, y, z) = (Int64(c.x) + Int64(dx), Int64(c.y) + Int64(dy), Int64(c.z) + Int64(dz))
      let cle = (UInt64(x + 1_000_000) << 42) | (UInt64(y + 1_000_000) << 21) | UInt64(z + 1_000_000)
      var i = Int(truncatingIfNeeded: Self.melanger(cle)) & masque
      while cles[i] != 0, cles[i] != cle { i = (i + 1) & masque }
      if cles[i] == cle { return true }
    } } }
    return false
  }

  /// Le nuage général : deux points sûrs par case. Une case vue une seule fois est un accident.
  func points() -> [SIMD3<Float>] {
    var out: [SIMD3<Float>] = []
    out.reserveCapacity(compte * 2)
    for i in 0..<cles.count where cles[i] != 0 {
      let etat = etats[i]
      guard etat & Self.MOYEN == 0, etat & Self.COMBIEN >= 2 else { continue }
      let c = Self.coin(cles[i])
      for k in 0..<2 {
        let a = (i * Self.PAR_CASE + k) * 4
        out.append(c + (SIMD3<Float>(Float(octets[a]), Float(octets[a + 1]), Float(octets[a + 2])) + 0.5) * (Self.CASE / 256))
      }
    }
    return out
  }

  /// Ce que la mémoire a coûté et vu, pour le diagnostic : des nombres.
  func bilan() -> [String: Any] {
    let n = max(1, confiances.x + confiances.y + confiances.z)
    return [
      "cases": compte, "refus": refus, "prises": prises, "rapides": rapides, "octets": octetsPris,
      "confiance": [confiances.x, confiances.y, confiances.z].map { Int((Double($0) * 100 / Double(n)).rounded()) },
    ]
  }
}

/**
 À QUELLE VITESSE L'ŒIL TOURNE, À L'INSTANT DE L'IMAGE.

 Mesurée d'une lecture à l'autre, à 0,2 seconde, c'était une moyenne : on se
 mettait à tourner juste après une lecture calme, et l'image prise en plein
 virage passait pour lente (une image gardée sur quatre, dans les gestes vifs).
 Deux coups d'œil à la pose, à 40 millièmes de seconde, le disent sans moyenne ;
 l'heure est celle de l'image, pas celle où l'on y pense.
 */
struct Allure {
  static let ECART = 0.04
  let quand: Double
  let visee: SIMD3<Float>

  /// Radians par seconde jusqu'à cette autre image ; `nil` si c'est la même, ou trop loin pour le dire.
  func vitesse(_ apres: Allure) -> Float? {
    let dt = apres.quand - quand
    guard dt > 0.005, dt < 0.3 else { return nil }
    return 2 * asin(min(1, simd_distance(visee, apres.visee) / 2)) / Float(dt)
  }
}

/**
 L'ŒIL A-T-IL BOUGÉ DEPUIS LA DERNIÈRE IMAGE GARDÉE ? Deux centimètres ou un degré.

 Une image prise en tournant trop vite est jetée : elle ne compte pas comme lue.
 Sans quoi, on se tournait d'un coup vers un mur, on s'arrêtait dessus, et l'image
 nette d'après était sautée, « déjà lue » : ce mur restait sans profondeur.
 */
struct PoseLue {
  private static let DEPLACEMENT: Float = 0.02
  private static let ROTATION_COS: Float = 0.99985  // cos(1°)
  private var derniere: (position: SIMD3<Float>, visee: SIMD3<Float>)?

  func neuve(_ position: SIMD3<Float>, _ visee: SIMD3<Float>) -> Bool {
    guard let p = derniere else { return true }
    return simd_distance(p.position, position) >= Self.DEPLACEMENT || simd_dot(p.visee, visee) <= Self.ROTATION_COS
  }

  mutating func lue(_ position: SIMD3<Float>, _ visee: SIMD3<Float>, vitesse: Float) {
    if vitesse <= MemoireDeProfondeur.TROP_VITE { derniere = (position, visee) }
  }
}
