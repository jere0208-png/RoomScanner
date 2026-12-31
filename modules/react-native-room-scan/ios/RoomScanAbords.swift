import Foundation
import simd

/**
 LE HAUT DE CHAQUE BAIE, REGARDÉ POUR DE BON.

 Le premier vrai iPhone n'a rendu aucun maillage, et le nuage général
 (`NuageDeProfondeur`) n'en tient pas lieu : il prend un pixel de profondeur
 sur trente-six et jette ce qu'il n'a vu qu'une fois. Deux secondes devant une
 fenêtre n'y laissent presque rien, et « rien vu » passait pour « rien ».

 Ici, autour des baies que RoomPlan annonce, un pixel sur quatre, et on NOTE SI
 L'ON A REGARDÉ : dans le champ, assez près, assez lentement. « Pas regardé »
 n'est pas « rien ».

 Les points restent dans le repère de la session : RoomPlan déplace et renomme
 ses baies jusqu'à la fin, un point mesuré, lui, ne bouge pas. Le JavaScript
 tranche (`geometry/hautDeBaie`), et ne les garde pas.

 Sans ARKit, exprès : déroulé sur Linux par `tools/essais-swift`.
 */
struct AbordsDesBaies {

  /// Ce qu'on prend autour d'une baie : à côté, sous son haut, au-dessus, devant.
  static let COTE: Float = 0.75
  static let SOUS: Float = 0.60
  static let SUR: Float = 0.76
  static let DEVANT: Float = 0.60
  static let DERRIERE: Float = 0.20
  /// Des cases de cinq centimètres, cinq points chacune : deux mille au mètre carré, partout pareil.
  static let CASE: Float = 0.05
  static let PAR_CASE = 5
  static let BAIES_MAX = 32
  /// Au-delà, la profondeur ne tient plus ses promesses.
  static let PORTEE: Float = 3.5
  /// Un quart de tour à la seconde : l'image et sa pose ne vont plus ensemble.
  static let TROP_VITE: Float = 1.57
  static let POINTS_RENDUS = 5000
  static let SOMMETS_RENDUS = 2000

  /// La caméra d'une image, réduite à ce qui place un point dedans.
  struct Oeil {
    let position: SIMD3<Float>
    let inverse: simd_float4x4
    let fx: Float
    let fy: Float
    let cx: Float
    let cy: Float
    let largeur: Float
    let hauteur: Float
    /// Radians par seconde depuis l'image d'avant.
    let vitesse: Float
  }

  /// Une part de l'image, de 0 à 1.
  struct Cadre {
    var x0: Float
    var y0: Float
    var x1: Float
    var y1: Float
  }

  struct Regard {
    var champ = 0
    var pres = 0
    var lent = 0
    /// Pixels regardés, et ceux dont l'iPhone n'était pas sûr.
    var lus = 0
    var faibles = 0
    /// D'où on l'a regardée : plus d'un côté du mur, moins de l'autre.
    var cote = 0
  }

  private struct Zone {
    let id: String
    let centre: SIMD3<Float>
    let ex: SIMD3<Float>
    let nz: SIMD3<Float>
    let demi: Float
    let haut: Float
    let cols: Int
    let rangs: Int
    var cases: [[SIMD3<Float>]]
    var vus: [UInt32]
    var regard = Regard()

    init?(_ id: String, _ b: LectureDuRelief.Boite) {
      let c = b.transform.columns.3
      var e = SIMD3<Float>(b.transform.columns.0.x, 0, b.transform.columns.0.z)
      guard simd_length(e) > 1e-4, b.dimensions.x > 0.3, b.dimensions.x < 8, b.dimensions.y > 0.2,
            c.x.isFinite, c.y.isFinite, c.z.isFinite else { return nil }
      e = simd_normalize(e)
      self.id = id
      centre = SIMD3<Float>(c.x, c.y, c.z)
      ex = e
      nz = SIMD3<Float>(-e.z, 0, e.x)
      demi = b.dimensions.x / 2
      haut = c.y + b.dimensions.y / 2
      cols = Int((2 * (demi + AbordsDesBaies.COTE) / AbordsDesBaies.CASE).rounded(.up))
      rangs = Int(((AbordsDesBaies.SOUS + AbordsDesBaies.SUR) / AbordsDesBaies.CASE).rounded(.up))
      cases = [[SIMD3<Float>]](repeating: [], count: cols * rangs)
      vus = [UInt32](repeating: 0, count: cols * rangs)
    }

    /// Le long du mur depuis l'axe, depuis le haut, devant le mur (d'un côté fixe).
    func place(_ p: SIMD3<Float>) -> SIMD3<Float> {
      let d = p - centre
      return SIMD3<Float>(simd_dot(d, ex), p.y - haut, simd_dot(d, nz))
    }

    func point(_ u: Float, _ v: Float) -> SIMD3<Float> {
      let q = centre + ex * u
      return SIMD3<Float>(q.x, haut + v, q.z)
    }

    /// `true` : le point est du voisinage, retenu ou non.
    mutating func ajouter(_ p: SIMD3<Float>, tirage: UInt32) -> Bool {
      let q = place(p)
      guard abs(q.x) < demi + AbordsDesBaies.COTE, q.y > -AbordsDesBaies.SOUS, q.y < AbordsDesBaies.SUR,
            abs(q.z) < AbordsDesBaies.DEVANT else { return false }
      let k = min(cols - 1, Int((q.x + demi + AbordsDesBaies.COTE) / AbordsDesBaies.CASE))
      let r = min(rangs - 1, Int((q.y + AbordsDesBaies.SOUS) / AbordsDesBaies.CASE))
      let i = r * cols + k
      vus[i] &+= 1
      if cases[i].count < AbordsDesBaies.PAR_CASE {
        cases[i].append(p)
      } else {
        // Chaque point vu a la même chance de rester : la case garde ses proportions.
        let j = Int(tirage % max(1, vus[i]))
        if j < AbordsDesBaies.PAR_CASE { cases[i][j] = p }
      }
      return true
    }
  }

  private var zones: [Zone] = []
  private var graine: UInt32 = 2_463_534_242

  var compte: Int { zones.count }

  mutating func vider() { zones.removeAll() }

  private mutating func tirer() -> UInt32 {
    graine ^= graine << 13
    graine ^= graine >> 17
    graine ^= graine << 5
    return graine
  }

  /**
   LES BAIES DU MOMENT. RoomPlan les affine sans cesse : tant que le haut et
   l'axe bougent de moins de dix centimètres, la zone reste ; au-delà elle se
   refait autour des mêmes points. Une baie disparue garde les siens.
   */
  mutating func suivre(_ baies: [(id: String, boite: LectureDuRelief.Boite)]) {
    for b in baies {
      guard let neuve = Zone(b.id, b.boite) else { continue }
      guard let i = zones.firstIndex(where: { $0.id == b.id }) else {
        if zones.count < Self.BAIES_MAX { zones.append(neuve) }
        continue
      }
      let z = zones[i]
      let d = z.place(neuve.point(0, 0))
      if abs(d.x) < 0.1, abs(d.y) < 0.1, abs(d.z) < 0.1, abs(z.demi - neuve.demi) < 0.1,
         abs(simd_dot(z.ex, neuve.ex)) > 0.99 { continue }
      var refaite = neuve
      refaite.regard = z.regard
      if simd_dot(z.nz, neuve.nz) < 0 { refaite.regard.cote = -z.regard.cote }
      for lot in z.cases {
        for p in lot { _ = refaite.ajouter(p, tirage: tirer()) }
      }
      zones[i] = refaite
    }
  }

  /// Où tombe un point dans l'image, de 0 à 1 ; `nil` derrière l'objectif.
  private static func projeter(_ p: SIMD3<Float>, _ o: Oeil) -> SIMD2<Float>? {
    let q = o.inverse * SIMD4<Float>(p.x, p.y, p.z, 1)
    guard -q.z > 0.15 else { return nil }
    return SIMD2<Float>((o.fx * q.x / -q.z + o.cx) / o.largeur, (o.fy * -q.y / -q.z + o.cy) / o.hauteur)
  }

  /**
   LA PART DE L'IMAGE QUI REGARDE LA BAIE `i`, et la note de ce regard. Le haut
   compte pour regardé quand trois points sur cinq, à dix-sept centimètres
   au-dessus de la baie, sont dans le champ. `nil` : rien à y lire.
   */
  mutating func cadrer(_ i: Int, _ o: Oeil) -> Cadre? {
    let z = zones[i]
    var dedans = 0
    for k in 0..<5 {
      let u = z.demi * (Float(k) * 0.4 - 0.8)
      if let q = Self.projeter(z.point(u, 0.17), o), q.x > 0.02, q.x < 0.98, q.y > 0.02, q.y < 0.98 { dedans += 1 }
    }
    let loin = simd_distance(o.position, z.point(0, 0.17)) > Self.PORTEE
    let vite = o.vitesse > Self.TROP_VITE
    if dedans >= 3 {
      zones[i].regard.champ += 1
      if !loin {
        zones[i].regard.pres += 1
        if !vite { zones[i].regard.lent += 1 }
        zones[i].regard.cote += z.place(o.position).z > 0 ? 1 : -1
      }
    }
    guard !vite else { return nil }
    /*
      SA PLACE DANS L'IMAGE, par une grille de points et pas ses seuls coins.
      Un coin derrière l'objectif faisait relire l'image entière, pour chaque
      baie qu'on longe : ici les points devant suffisent, avec leur voisin.
    */
    var c = Cadre(x0: 1, y0: 1, x1: 0, y1: 0)
    var devant = 0
    for a in 0...6 {
      let u = (z.demi + Self.COTE) * (Float(a) / 3 - 1)
      for b in 0...3 {
        let v = -Self.SOUS + (Self.SOUS + Self.SUR) * Float(b) / 3
        for w in [Float(0), 0.3, -0.3] {
          guard let q = Self.projeter(z.point(u, v) + z.nz * w, o) else { continue }
          devant += 1
          c.x0 = min(c.x0, q.x)
          c.y0 = min(c.y0, q.y)
          c.x1 = max(c.x1, q.x)
          c.y1 = max(c.y1, q.y)
        }
      }
    }
    // Un point manque : la zone sort derrière nous, et son bord vrai est plus loin que le dernier vu.
    if devant > 0, devant < 84 {
      let (dx, dy) = ((c.x1 - c.x0) * 0.2 + 0.05, (c.y1 - c.y0) * 0.2 + 0.05)
      c = Cadre(x0: c.x0 - dx, y0: c.y0 - dy, x1: c.x1 + dx, y1: c.y1 + dy)
    }
    c.x0 = max(0, c.x0)
    c.y0 = max(0, c.y0)
    c.x1 = min(1, c.x1)
    c.y1 = min(1, c.y1)
    return devant > 0 && c.x1 > c.x0 && c.y1 > c.y0 ? c : nil
  }

  mutating func ajouter(_ p: SIMD3<Float>, a i: Int) {
    guard p.x.isFinite, p.y.isFinite, p.z.isFinite else { return }
    let t = tirer()
    if zones[i].ajouter(p, tirage: t) { zones[i].regard.lus += 1 }
  }

  /// Un pixel dont l'iPhone doute, à sa place supposée : compté, jamais gardé.
  mutating func douter(_ p: SIMD3<Float>, a i: Int) {
    let q = zones[i].place(p)
    if abs(q.x) < zones[i].demi, q.y > 0, q.y < 0.34, abs(q.z) < Self.DEVANT { zones[i].regard.faibles += 1 }
  }

  /**
   CE QU'ON A DE CETTE BAIE, TELLE QUE ROOMPLAN LA LIVRE : ses points en
   millimètres dans son repère (le long du mur, depuis son haut, vers la
   pièce), à la suite, et ce qu'on a regardé. Le nuage général complète une
   baie que RoomPlan n'a annoncée qu'après coup. La pièce est du côté d'où on
   l'a regardée : un scan court fait sur place n'a presque pas de chemin. À
   défaut, le chemin ; à défaut des deux, rien.
   */
  func rendre(
    _ b: LectureDuRelief.Boite, id: String, nuage: [SIMD3<Float>], sommets: [SIMD3<Float>], trajet: [Float]
  ) -> [String: Any]? {
    guard let z = Zone(id, b) else { return nil }
    var votes = 0
    for s in zones {
      let d = z.place(s.point(0, 0))
      if abs(d.x) < 0.4, abs(d.y) < 0.4, abs(d.z) < 0.4 { votes += simd_dot(s.nz, z.nz) > 0 ? s.regard.cote : -s.regard.cote }
    }
    let vuDe: Float? = votes == 0 ? nil : (votes > 0 ? 1 : -1)
    guard let cote = vuDe ?? LectureDuRelief.coteDeLaPiece(centre: z.centre, normale: z.nz, trajet: trajet) else { return nil }
    func pris(_ p: SIMD3<Float>) -> SIMD3<Float>? {
      var q = z.place(p)
      q.z *= cote
      return abs(q.x) < z.demi + Self.COTE && q.y > -Self.SOUS && q.y < Self.SUR
        && q.z > -Self.DERRIERE && q.z < Self.DEVANT ? q : nil
    }
    var points: [SIMD3<Float>] = []
    var regard = Regard()
    for s in zones {
      let d = z.place(s.point(0, 0))
      guard abs(d.x) < z.demi + s.demi + Self.COTE, abs(d.y) < 1, abs(d.z) < 0.5 else { continue }
      for lot in s.cases {
        for p in lot { if let q = pris(p) { points.append(q) } }
      }
      // Son regard à elle seule : celui de la fenêtre voisine ne compte pas.
      guard s.id == id || (abs(d.x) < 0.4 && abs(d.y) < 0.4) else { continue }
      regard.champ += s.regard.champ
      regard.pres += s.regard.pres
      regard.lent += s.regard.lent
      regard.lus += s.regard.lus
      regard.faibles += s.regard.faibles
    }
    if points.count < 600 { points += nuage.compactMap(pris) }
    // Au-delà de trente-deux, une baie n'a pas été suivie : ce n'est pas « jamais dans l'image ».
    let suivie = zones.contains { $0.id == id }
    let trop = !suivie && regard.champ == 0 && zones.count >= Self.BAIES_MAX
    return [
      "profondeur": Self.enMillimetres(points, au: Self.POINTS_RENDUS),
      "maillage": Self.enMillimetres(sommets.compactMap(pris), au: Self.SOMMETS_RENDUS),
      "regard": ["champ": regard.champ, "pres": regard.pres, "lent": regard.lent,
                 "lus": regard.lus, "faibles": regard.faibles, "trop": trop ? 1 : 0],
    ]
  }

  /// Un point sur tant, quand il y en a trop : les proportions restent.
  private static func enMillimetres(_ p: [SIMD3<Float>], au plus: Int) -> [Int] {
    var out: [Int] = []
    let garde = min(p.count, plus)
    out.reserveCapacity(garde * 3)
    for k in 0..<garde {
      let q = p[k * p.count / garde]
      out.append(Int((q.x * 1000).rounded()))
      out.append(Int((q.y * 1000).rounded()))
      out.append(Int((q.z * 1000).rounded()))
    }
    return out
  }
}
