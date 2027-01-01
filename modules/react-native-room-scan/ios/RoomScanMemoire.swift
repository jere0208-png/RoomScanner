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
  /// À plat, de l'œil au point. Au-delà, un pixel couvre plus d'un centimètre de mur, vu presque sans lever les yeux :
  /// ce qui bave au bord des choses y invente des dessous.
  static let LOIN: Float = 2.4
  /// Un quart de tour à la seconde : l'image et sa pose ne vont plus ensemble.
  static let TROP_VITE: Float = 1.57
  /// Deux regards sont de deux endroits quand un demi-mètre les sépare.
  static let AILLEURS: Float = 0.5
  /// Une vingtaine de minutes de scan ; après, un regard sur deux s'efface.
  static let REGARDS_MAX = 6000
  /// En dessous, la bave mesurée ne veut rien dire. Un coin de pièce, un flanc vu de biais font une rampe de trois pixels
  /// et plus, quel que soit le flou : ce ne sont pas des arêtes franches.
  static let ARETES_MIN = 80
  static let RAMPE = 30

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
    /// On ne l'a jamais vu que de loin.
    let loin: Bool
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
  /// De combien chaque image se déplace avant d'entrer ; `recale` : faux, rien ne bouge (les essais comparent).
  private(set) var recalage = Recalage()
  var recale = true
  /// Les arêtes franches, rangées par ce qu'elles bavent : un dixième de pixel par rang. Les sûres, puis les moyennes ; et combien de douteuses.
  private var aretes = [[Int]](repeating: [Int](repeating: 0, count: 60), count: 2)
  private var douteuses = 0

  /// Une arête du logement, et ce qu'elle bave : toutes ne bavent peut-être pas pareil, et une seule ne doit pas répondre des autres.
  private struct Arete {
    let debout: Bool
    var place: SIMD3<Float>
    var n = 0
    var rangs = [UInt16](repeating: 0, count: MemoireDeProfondeur.RAMPE)
  }
  private static let ARETES_GARDEES = 48
  private var unesAUnes: [Arete] = []

  private var cles: [UInt64] = []
  /// Bits 0 à 11 : combien de points vus. 13 : de loin seulement. 14 : moyen. 15 : de deux endroits.
  private var etats: [UInt16] = []
  private var premiers: [SIMD2<Int16>] = []
  private var octets: [UInt8] = []
  private var graine: UInt32 = 2_463_534_242

  private static let DE_LOIN: UInt16 = 1 << 13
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
    mesurerLesAretes(Profondeur(z: profondeur, ligne: ligne, confiance: confiance, ligneConfiance: ligneConfiance), large, haut, oeil, pose)
    let (ax, ay, az) = (pose.columns.0, pose.columns.1, pose.columns.2)
    let o = oeil.position
    let ici = SIMD2<Int16>(Self.demiDecimetre(o.x), Self.demiDecimetre(o.z))
    let (di, dj) = (prises & 1, (prises >> 1) & 1)
    var vues = SIMD3<Int>(0, 0, 0)
    var neufs: [(p: SIMD3<Float>, code: UInt8, moyen: Bool, loin: Bool)] = []
    neufs.reserveCapacity(large * haut / 4)
    var temoins: [Recalage.Temoin] = []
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
        let carre = simd_dot(n, n)
        let couche = ny * ny > 0.5 * carre
        // Un sol, une table : rien de ce qu'on cherche.
        if couche, ny > 0 { continue }
        var code = Self.COUCHE
        if !couche {
          let tour = atan2(ax.z * n.x + ay.z * n.y + az.z * n.z, ax.x * n.x + ay.x * n.y + az.x * n.z) / (2 * .pi)
          code = UInt8(max(0, min(249, (tour < 0 ? tour + 1 : tour) * Self.TOUR)))
        }
        let (px, py) = (x * z, y * z)
        let vers = SIMD3<Float>(ax.x * px + ay.x * py - az.x * z,
                                ax.y * px + ay.y * py - az.y * z,
                                ax.z * px + ay.z * py - az.z * z)
        neufs.append((o + vers, code, c < 2, vers.x * vers.x + vers.z * vers.z > Self.LOIN * Self.LOIN))
        // Une surface penchée ne sert pas de repère : la mémoire n'en garde pas la pente.
        guard recale, c >= 2, ny * ny < 0.04 * carre || ny * ny > 0.9 * carre else { continue }
        if couche {
          temoins.append(Recalage.Temoin(p: o + vers, n: SIMD3<Float>(0, -1, 0)))
        } else {
          let (nx, nz) = (ax.x * n.x + ay.x * n.y + az.x * n.z, ax.z * n.x + ay.z * n.y + az.z * n.z)
          let long = (nx * nx + nz * nz).squareRoot()
          temoins.append(Recalage.Temoin(p: o + vers, n: SIMD3<Float>(nx / long, 0, nz / long)))
        }
      }
    }
    confiances = confiances &+ vues
    if recale {
      var suite = recalage
      suite.suivre(temoins, memoireVide: compte == 0) { ecart($0, $1) }
      recalage = suite
    }
    var suite = recalage
    for x in neufs {
      let p = x.p + suite.correction
      if suite.doute {
        let vers = Self.AZIMUTS[x.code == Self.COUCHE ? 0 : Int(x.code)]
        guard suite.admettre(p, x.code == Self.COUCHE ? SIMD3<Float>(0, -1, 0) : SIMD3<Float>(vers.x, 0, vers.y), ecart: { ecart($0, $1) }) else { continue }
      }
      ajouter(p, code: x.code, moyen: x.moyen, loin: x.loin, ici: ici)
    }
    recalage = suite
  }

  /// Où regarde chaque azimut gardé.
  private static let AZIMUTS: [SIMD2<Float>] = (0..<250).map { SIMD2<Float>(cos((Float($0) + 0.5) / TOUR * 2 * .pi), sin((Float($0) + 0.5) / TOUR * 2 * .pi)) }

  /// À quelle distance de `q`, le long de `n`, la mémoire tient une surface qui regarde du même côté ; la plus proche, à dix centimètres au plus.
  private func ecart(_ q: SIMD3<Float>, _ n: SIMD3<Float>) -> Float? {
    guard !cles.isEmpty else { return nil }
    var mieux: Float?
    for k in -2...2 {
      let c = ((q + n * (Float(k) * Self.CASE)) / Self.CASE).rounded(.down)
      let cle = Self.cleDe(c)
      var i = Int(truncatingIfNeeded: Self.melanger(cle)) & (cles.count - 1)
      while cles[i] != 0, cles[i] != cle { i = (i + 1) & (cles.count - 1) }
      guard cles[i] == cle, etats[i] & Self.MOYEN == 0 else { continue }
      var (somme, m) = (Float(0), 0)
      for p in 0..<min(Self.PAR_CASE, Int(etats[i] & Self.COMBIEN)) {
        let a = (i * Self.PAR_CASE + p) * 4
        let code = octets[a + 3]
        if code == Self.COUCHE {
          guard n.y < -0.5 else { continue }
        } else {
          guard n.y > -0.5, Self.AZIMUTS[Int(code)].x * n.x + Self.AZIMUTS[Int(code)].y * n.z > 0.9 else { continue }
        }
        let la = (c + (SIMD3<Float>(Float(octets[a]), Float(octets[a + 1]), Float(octets[a + 2])) + 0.5) / 256) * Self.CASE
        somme += simd_dot(la - q, n)
        m += 1
      }
      guard m >= 2 else { continue }
      let s = somme / Float(m)
      if abs(s) < abs(mieux ?? .infinity) { mieux = s }
    }
    return mieux
  }

  private static func cleDe(_ c: SIMD3<Float>) -> UInt64 {
    func rang(_ v: Float) -> UInt64 { UInt64(Int64(v) + 1_000_000) }
    return (rang(c.x) << 42) | (rang(c.y) << 21) | rang(c.z)
  }

  /// Une image de profondeur, lue pixel par pixel.
  private struct Profondeur {
    let z: UnsafeRawPointer
    let ligne: Int
    let confiance: UnsafeRawPointer
    let ligneConfiance: Int
    /// L'inverse de la distance : c'est là qu'un flou est un flou. Zéro : rien.
    func q(_ i: Int, _ j: Int) -> Float {
      let v = z.load(fromByteOffset: j * ligne + i * 4, as: Float32.self)
      return v > 0.3 && v < 6 ? 1 / v : 0
    }
    func sure(_ i: Int, _ j: Int) -> UInt8 { confiance.load(fromByteOffset: j * ligneConfiance + i, as: UInt8.self) }
  }

  /**
   DE COMBIEN L'IPHONE BAVE AU BORD DES CHOSES. Sa profondeur est devinée entre
   des points de laser : au bord d'une cantonnière, il relie son bas au mur
   derrière elle, et cette surface inventée ressemble au dessous d'un coffre.
   À un pixel de bave elle se reconnaît ; à deux, non. Autant le mesurer.

   Une marche de quinze centimètres au moins entre deux plats : ce qui sépare
   16 % et 84 % de sa hauteur fait deux écarts types. Une arête en biais paraît
   plus large le long d'une ligne : on la redresse. Une arête vaut son pixel le
   moins sûr ; un douteux n'entre pas dans la mémoire, il ne trompe personne.
   La même mesure, pour les bancs, est dans `tools/epreuves/camera.ts`.
   */
  private mutating func mesurerLesAretes(_ p: Profondeur, _ large: Int, _ haut: Int, _ oeil: Oeil, _ pose: simd_float4x4) {
    for debout in [false, true] {
      // L'arête suit l'autre côté de l'image ; le téléphone droit, ce côté-là n'est pas toujours debout dans la pièce.
      let enPiece = debout ? pose.columns.0 : pose.columns.1
      let monte = abs(enPiece.y) > 0.7
      let (n, lignes) = debout ? (haut, large) : (large, haut)
      func q(_ i: Int, _ j: Int) -> Float { debout ? p.q(j, i) : p.q(i, j) }
      for j in stride(from: 4 + prises % 12, to: lignes - 2, by: 12) {
        for i in 13..<(n - 14) {
          let (g, d) = (q(i - 9, j), q(i + 10, j))
          guard g > 0, d > 0, max(g, d) > 1 / Self.PORTEE, abs(1 / g - 1 / d) > 0.15 else { continue }
          let (marche, milieu) = (d - g, (d + g) / 2)
          let (a, b) = (q(i, j), q(i + 1, j))
          guard a > 0, b > 0, (a - milieu) * (b - milieu) <= 0, (b - a) * marche > 0,
                abs(q(i - 12, j) - g) < 0.1 * abs(marche), abs(q(i + 13, j) - d) < 0.1 * abs(marche),
                // Une vitre fait douter l'iPhone : ce qui la borde ne dit rien de ses arêtes.
                [i - 12, i - 9, i + 10, i + 13].allSatisfy({ (debout ? p.sure(j, $0) : p.sure($0, j)) > 0 }) else { continue }
          // De combien de pas le profil met à rejoindre chaque plat.
          func jusqua(_ sens: Int, _ cible: Float) -> Float? {
            var (k, avant) = (sens < 0 ? i + 1 : i, sens < 0 ? b : a)
            for _ in 0..<10 {
              let ici = q(k + sens, j)
              guard ici > 0 else { return nil }
              if (ici - cible) * Float(sens) * (marche > 0 ? 1 : -1) >= 0 {
                return Float(k) + Float(sens) * (ici == avant ? 1 : (cible - avant) / (ici - avant))
              }
              (k, avant) = (k + sens, ici)
            }
            return nil
          }
          guard let de = jusqua(-1, g + 0.16 * marche), let a84 = jusqua(1, g + 0.84 * marche) else { continue }
          let (long, travers) = (q(i + 2, j) - q(i - 1, j), (q(i, j + 2) - q(i, j - 2)) * 0.75)
          let pixels = Int(de.rounded())...max(Int(de.rounded()), Int(a84.rounded()))
          let bave = (a84 - de) / 2 * abs(long) / max(1e-6, (long * long + travers * travers).squareRoot())
          switch pixels.map({ debout ? p.sure(j, $0) : p.sure($0, j) }).min() ?? 0 {
          case 0: douteuses += 1
          case 1: aretes[1][max(0, min(59, Int(bave * 10)))] += 1
          default:
            aretes[0][max(0, min(59, Int(bave * 10)))] += 1
            let (x, y) = debout ? (Float(j), Float(i)) : (Float(i), Float(j))
            let z = 1 / max(g, d)
            let v = pose * SIMD4<Float>((x + 0.5 - oeil.cx) / oeil.fx * z, (oeil.cy - y - 0.5) / oeil.fy * z, -z, 1)
            noterArete(monte, SIMD3<Float>(v.x, v.y, v.z), bave)
          }
        }
      }
    }
  }

  /// Debout, la même arête est au même endroit du sol ; couchée, à la même hauteur et pas loin.
  private mutating func noterArete(_ debout: Bool, _ p: SIMD3<Float>, _ bave: Float) {
    let rang = max(0, Int(bave * 10))
    guard rang < Self.RAMPE, p.x.isFinite, p.y.isFinite, p.z.isFinite else { return }
    var k = unesAUnes.firstIndex { a in
      let (dx, dz) = (a.place.x - p.x, a.place.z - p.z)
      let d = (dx * dx + dz * dz).squareRoot()
      return a.debout == debout && (debout ? d < 0.15 : d < 0.8 && abs(a.place.y - p.y) < 0.08)
    }
    if k == nil {
      // Plus de place : la moins vue s'en va, si elle n'a presque rien dit.
      if unesAUnes.count >= Self.ARETES_GARDEES {
        guard let moins = unesAUnes.indices.min(by: { unesAUnes[$0].n < unesAUnes[$1].n }), unesAUnes[moins].n < 4 else { return }
        unesAUnes.remove(at: moins)
      }
      unesAUnes.append(Arete(debout: debout, place: p))
      k = unesAUnes.count - 1
    }
    guard let ici = k else { return }
    unesAUnes[ici].n += 1
    unesAUnes[ici].place += (p - unesAUnes[ici].place) / Float(min(unesAUnes[ici].n, 50))
    unesAUnes[ici].rangs[rang] &+= 1
  }

  /**
   Les arêtes les plus vues, une à une, pour le diagnostic : debout (1) ou couchée
   (0), sa place dans la pièce (cm), combien de mesures, et la largeur que
   dépassent 85 %, 50 % et 15 % d'entre elles (dixièmes de pixel).
   */
  var aretesVues: [[Int]] {
    unesAUnes.filter { $0.n >= 8 }.sorted { $0.n > $1.n }.prefix(24).map { a in
      func part(_ q: Float) -> Int {
        var (k, vus) = (0, Int(a.rangs[0]))
        while Float(vus) < q * Float(a.n), k + 1 < Self.RAMPE {
          k += 1
          vus += Int(a.rangs[k])
        }
        return k
      }
      return [a.debout ? 1 : 0, Int((a.place.x * 100).rounded()), Int((a.place.y * 100).rounded()), Int((a.place.z * 100).rounded()), a.n, part(0.15), part(0.5), part(0.85)]
    }
  }

  /// Ce que bave une arête sûre, en pixels (écart type) ; `nil` quand on en a trop peu vu, ou qu'elles ne s'accordent pas.
  /// Le côté d'un meuble vu de biais élargit ses bords, rien ne les resserre : on lit le bas du premier tas, pas son milieu.
  var bave: Float? { Self.premierTas(aretes[0]) }

  private static func premierTas(_ rangs: [Int]) -> Float? {
    let n = rangs[..<RAMPE].reduce(0, +)
    guard n >= ARETES_MIN else { return nil }
    var (k, vus) = (0, rangs[0])
    while Float(vus) < 0.15 * Float(n) {
      k += 1
      vus += rangs[k]
    }
    let autour = rangs[max(0, k - 1)...min(RAMPE - 1, k + 4)].reduce(0, +)
    return Float(autour) >= max(0.6 * Float(ARETES_MIN), 0.3 * Float(n)) ? (Float(k) + 0.5) / 10 : nil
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

  private mutating func ajouter(_ p: SIMD3<Float>, code: UInt8, moyen: Bool, loin: Bool, ici: SIMD2<Int16>) {
    guard p.x.isFinite, p.y.isFinite, p.z.isFinite, abs(p.x) < 1000, abs(p.y) < 1000, abs(p.z) < 1000 else { return }
    let c = (p / Self.CASE).rounded(.down)
    let reste = (p / Self.CASE - c) * 256
    let cle = Self.cleDe(c)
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
      etat = (moyen ? Self.MOYEN : 0) | (loin ? Self.DE_LOIN : 0)
    } else if etat & Self.MOYEN != 0, !moyen {
      // Un point sûr chasse les points moyens : il n'en reste rien.
      premiers[i] = ici
      etat = loin ? Self.DE_LOIN : 0
    } else if etat & Self.MOYEN == 0, moyen {
      return
    } else if etat & Self.DE_LOIN != 0, !loin {
      // Vu de près, il chasse ce qu'on avait vu de loin ; d'où on l'a vu, lui, compte encore.
      etat &= Self.DEUX | Self.MOYEN
    } else if etat & Self.DE_LOIN == 0, loin {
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
                     moyen: etat & Self.MOYEN != 0, loin: etat & Self.DE_LOIN != 0, deuxEndroits: etat & Self.DEUX != 0))
      }
    }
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
    var sortie: [String: Any] = [
      "cases": compte, "refus": refus, "prises": prises, "rapides": rapides, "octets": octetsPris,
      "confiance": [confiances.x, confiances.y, confiances.z].map { Int((Double($0) * 100 / Double(n)).rounded()) },
      "aretes": [aretes[0].reduce(0, +), aretes[1].reduce(0, +), douteuses],
      "recalage": recalage.bilan(),
    ]
    if let b = bave { sortie["bave"] = (Double(b) * 100).rounded() / 100 }
    if let b = Self.premierTas(aretes[1]) { sortie["baveMoyens"] = (Double(b) * 100).rounded() / 100 }
    // Les largeurs, par trois dixièmes de pixel : de quoi relire la mesure d'un vrai scan.
    sortie["largeurs"] = stride(from: 0, to: 60, by: 3).map { aretes[0][$0..<($0 + 3)].reduce(0, +) }
    sortie["aretesVues"] = aretesVues
    return sortie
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
