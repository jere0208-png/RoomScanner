import Foundation
import simd

/**
 LAQUELLE DES DEUX MATIÈRES VOIT LE RELIEF ?

 Deux lectures du LiDAR existent : le MAILLAGE d'ARKit, et la PROFONDEUR de
 chaque image. Apple écrit que le maillage est APLATI là où ARKit reconnaît un
 plan ; un coffre de dix centimètres peut donc y disparaître avant nous. On
 accumule la profondeur pendant le scan et, à la fin, on compare les deux sur
 les mêmes carreaux de mur.

 Il n'en sort QUE DES NOMBRES : ni place, ni forme, ni mur. Rien n'est posé
 sur le plan d'après cette comparaison ; elle dit sur quoi bâtir la suite.

 Sans ARKit, exprès : l'essai se déroule sur un Mac (`tools/essais-swift`).
 */
struct NuageDeProfondeur {
  /// Des grains de deux centimètres, chacun à la moyenne de ce qu'on y a vu.
  static let grain: Float = 0.02
  /// Au-delà, on ne prend plus de grain neuf : une dizaine de mégaoctets.
  static let PLAFOND = 250_000

  private var grains: [Int64: SIMD4<Float>] = [:]
  private(set) var prises = 0

  var compte: Int { grains.count }

  mutating func vider() {
    grains.removeAll()
    prises = 0
  }

  mutating func compterUnePrise() { prises += 1 }

  mutating func ajouter(_ p: SIMD3<Float>) {
    guard p.x.isFinite, p.y.isFinite, p.z.isFinite,
          abs(p.x) < 200, abs(p.y) < 200, abs(p.z) < 200 else { return }
    func rang(_ v: Float) -> Int64 { Int64((v / Self.grain).rounded(.down)) + 1_000_000 }
    let cle = (rang(p.x) << 42) | (rang(p.y) << 21) | rang(p.z)
    if let deja = grains[cle] {
      if deja.w < 60 { grains[cle] = deja + SIMD4<Float>(p.x, p.y, p.z, 1) }
    } else if grains.count < Self.PLAFOND {
      grains[cle] = SIMD4<Float>(p.x, p.y, p.z, 1)
    }
  }

  /// Un grain vu une seule fois est un accident : il ne sort pas.
  func points() -> [SIMD3<Float>] {
    var out = [SIMD3<Float>]()
    out.reserveCapacity(grains.count)
    for g in grains.values where g.w >= 2 {
      out.append(SIMD3<Float>(g.x, g.y, g.z) / g.w)
    }
    return out
  }
}

enum LectureDuRelief {

  /// Un mur, une baie, un meuble : son repère et ses dimensions.
  struct Boite {
    let transform: simd_float4x4
    let dimensions: SIMD3<Float>
  }

  /// Des carreaux de dix centimètres.
  static let pas: Float = 0.10
  /// Ce qu'on cherche : de six à trente-cinq centimètres devant le mur. Arrêté
  /// à vingt, un coffre qui avance de vingt et un comptait pour rien.
  static let RELIEF_MIN: Float = 0.06
  static let RELIEF_MAX: Float = 0.35
  static let PORTEE: Float = 0.45
  /// La fenêtre cadrée trop haut mange le bas du coffre : on regarde dès trente
  /// centimètres sous son haut.
  static let SOUS_LE_HAUT: Float = 0.30
  static let SUR_LE_HAUT: Float = 0.60
  /// Près d'un bout, le mur d'à côté passe pour du relief ; près du sol, la plinthe.
  static let MARGE_BOUT: Float = 0.15
  static let MARGE_SOL: Float = 0.15
  static let MARGE_PLAFOND: Float = 0.10
  /// Deux : à 350 points au mètre carré, en exiger trois laissait la moitié du mur « non vue ».
  static let POINTS_MIN = 2

  /// Un mur lu dans une matière : le relief de chaque carreau, ou rien.
  private struct Grille {
    var ecarts: [Float?]
    var decalage: Float
  }

  static func comparer(
    maillage: [SIMD3<Float>], profondeur: [SIMD3<Float>],
    murs: [Boite], baies: [Boite], meubles: [Boite], trajet: [Float]
  ) -> [String: Any] {
    var total = 0
    var lus = 0
    var nonOrientes = 0
    var accord = 0
    var compteM = Compte()
    var compteP = Compte()
    let inversesMeubles = meubles.map { (inverse: $0.transform.inverse, demi: $0.dimensions / 2 + 0.1) }
    func dansUnMeuble(_ p: SIMD3<Float>) -> Bool {
      for m in inversesMeubles {
        let l = m.inverse * SIMD4<Float>(p.x, p.y, p.z, 1)
        if abs(l.x) <= m.demi.x, abs(l.y) <= m.demi.y, abs(l.z) <= m.demi.z { return true }
      }
      return false
    }

    for mur in murs {
      let t = mur.transform
      let c = SIMD3<Float>(t.columns.3.x, t.columns.3.y, t.columns.3.z)
      var ex = SIMD3<Float>(t.columns.0.x, 0, t.columns.0.z)
      guard simd_length(ex) > 1e-4, mur.dimensions.x > 0.5, mur.dimensions.y > 0.5 else { continue }
      ex = simd_normalize(ex)
      var nz = SIMD3<Float>(-ex.z, 0, ex.x)
      guard let cote = coteDeLaPiece(centre: c, normale: nz, trajet: trajet) else {
        nonOrientes += 1
        continue
      }
      nz *= cote
      lus += 1
      let demi = mur.dimensions.x / 2
      let haut = mur.dimensions.y / 2
      let cols = max(1, Int((mur.dimensions.x / pas).rounded(.up)))
      let rangs = max(1, Int((mur.dimensions.y / pas).rounded(.up)))

      // Les carreaux qui comptent : ni bout, ni sol, ni plafond, ni baie.
      var garde = [Bool](repeating: false, count: cols * rangs)
      var dessus = [Bool](repeating: false, count: cols * rangs)
      let trous: [(u: Float, v: Float, l: Float, h: Float)] = baies.compactMap { b in
        let d = SIMD3<Float>(b.transform.columns.3.x, b.transform.columns.3.y, b.transform.columns.3.z) - c
        guard abs(simd_dot(d, nz)) < 0.4 else { return nil }
        return (simd_dot(d, ex), d.y, b.dimensions.x / 2, b.dimensions.y / 2)
      }
      for r in 0..<rangs {
        let v = -haut + (Float(r) + 0.5) * pas
        guard v > -haut + MARGE_SOL, v < haut - MARGE_PLAFOND else { continue }
        for k in 0..<cols {
          let u = -demi + (Float(k) + 0.5) * pas
          guard abs(u) < demi - MARGE_BOUT else { continue }
          var libre = true
          for b in trous {
            let duHaut = v - (b.v + b.h)
            if abs(u - b.u) < b.l + 0.05, v > b.v - b.h - 0.05, duHaut < -SOUS_LE_HAUT { libre = false }
            if abs(u - b.u) < b.l, duHaut >= -SOUS_LE_HAUT, duHaut < SUR_LE_HAUT { dessus[r * cols + k] = true }
          }
          if libre { garde[r * cols + k] = true }
        }
      }
      total += garde.reduce(0) { $1 ? $0 + 1 : $0 }

      func grille(_ points: [SIMD3<Float>]) -> Grille {
        var lots = [[Float]](repeating: [], count: cols * rangs)
        // Un demi-million de points suffit : « Terminer » ne s'allonge pas.
        for i in stride(from: 0, to: points.count, by: max(1, points.count / 500_000)) {
          let p = points[i]
          let dy = p.y - c.y
          guard abs(dy) < haut else { continue }
          let dx = p.x - c.x
          let dz = p.z - c.z
          let w = dx * nz.x + dz * nz.z
          guard w > -0.10, w < PORTEE else { continue }
          let u = dx * ex.x + dz * ex.z
          guard abs(u) < demi else { continue }
          let k = min(cols - 1, Int((u + demi) / pas))
          let r = min(rangs - 1, Int((dy + haut) / pas))
          guard garde[r * cols + k], !dansUnMeuble(p) else { continue }
          lots[r * cols + k].append(w)
        }
        var ecarts: [Float?] = lots.map { $0.count >= POINTS_MIN ? mediane($0) : nil }
        // Le mur de RoomPlan n'est pas exactement là où la matière le voit.
        let plats = ecarts.compactMap { $0 }.filter { abs($0) < RELIEF_MIN }
        let decalage: Float = plats.count >= 10 ? mediane(plats) : 0
        ecarts = ecarts.map { $0.map { $0 - decalage } }
        return Grille(ecarts: ecarts, decalage: decalage)
      }

      let gm = grille(maillage)
      let gp = grille(profondeur)
      let rm = compteM.noter(gm.ecarts, gm.decalage, dessus: dessus, cols: cols, rangs: rangs)
      let rp = compteP.noter(gp.ecarts, gp.decalage, dessus: dessus, cols: cols, rangs: rangs)
      for i in 0..<rm.count where rm[i] && rp[i] { accord += 1 }
    }
    return [
      "murs": lus,
      "mursNonOrientes": nonOrientes,
      "carreaux": total,
      "accord": accord,
      "maillage": compteM.enNombres(points: maillage.count),
      "profondeur": compteP.enNombres(points: profondeur.count),
      "baies": baies.prefix(BAIES_MAX).map { b -> [String: Any] in
        [
          "maillage": avancees(maillage, b, trajet: trajet),
          "profondeur": avancees(profondeur, b, trajet: trajet),
        ]
      },
    ]
  }

  static let BAIES_MAX = 24
  static let TRANCHE: Float = 0.05

  /**
   CE QUI AVANCE AU HAUT D'UNE BAIE, tranche de cinq centimètres par tranche,
   de trente sous son haut à soixante au-dessus : l'avancée médiane en
   millimètres devant le mur d'à côté, `null` si l'on n'y a rien vu. C'est le
   nombre qui se compare à la cote prise au mètre, dans chaque matière. Vide :
   on ne sait pas de quel côté est la pièce.
   */
  static func avancees(_ points: [SIMD3<Float>], _ b: Boite, trajet: [Float]) -> [Any] {
    let t = b.transform
    let c = SIMD3<Float>(t.columns.3.x, t.columns.3.y, t.columns.3.z)
    var ex = SIMD3<Float>(t.columns.0.x, 0, t.columns.0.z)
    guard simd_length(ex) > 1e-4, b.dimensions.x > 0.3 else { return [] }
    ex = simd_normalize(ex)
    var nz = SIMD3<Float>(-ex.z, 0, ex.x)
    guard let cote = coteDeLaPiece(centre: c, normale: nz, trajet: trajet) else { return [] }
    nz *= cote
    let demi = b.dimensions.x / 2
    let haut = c.y + b.dimensions.y / 2
    let n = Int(((SOUS_LE_HAUT + SUR_LE_HAUT) / TRANCHE).rounded())
    var lots = [[Float]](repeating: [], count: n)
    var mur: [Float] = []
    for i in stride(from: 0, to: points.count, by: max(1, points.count / 500_000)) {
      let p = points[i]
      let v = p.y - haut + SOUS_LE_HAUT
      guard v >= 0, v < SOUS_LE_HAUT + SUR_LE_HAUT else { continue }
      let dx = p.x - c.x
      let dz = p.z - c.z
      let w = dx * nz.x + dz * nz.z
      guard abs(w) < 0.6 else { continue }
      let u = abs(dx * ex.x + dz * ex.z)
      if u <= demi - 0.1 {
        lots[min(n - 1, Int(v / TRANCHE))].append(w)
      } else if u > demi + 0.15, u < demi + 0.6, abs(w) < RELIEF_MIN {
        mur.append(w)
      }
    }
    let nu: Float = mur.count >= 10 ? mediane(mur) : 0
    return lots.map { lot -> Any in
      guard lot.count >= 3 else { return NSNull() }
      return Int(((mediane(lot) - nu) * 1000).rounded())
    }
  }

  private struct Compte {
    var vus = 0
    var relief = 0
    var dessus = 0
    var bruits: [Float] = []
    var decalages: [Float] = []

    /// Rend les carreaux en relief ; un carreau sans voisin n'en est pas un.
    mutating func noter(_ e: [Float?], _ decalage: Float, dessus auDessus: [Bool], cols: Int, rangs: Int) -> [Bool] {
      var brut = [Bool](repeating: false, count: e.count)
      for i in 0..<e.count {
        guard let v = e[i] else { continue }
        vus += 1
        if v >= RELIEF_MIN, v <= RELIEF_MAX { brut[i] = true }
        if abs(v) < RELIEF_MIN { bruits.append(abs(v)) }
      }
      if e.contains(where: { $0 != nil }) { decalages.append(abs(decalage)) }
      var out = brut
      for r in 0..<rangs {
        for k in 0..<cols where brut[r * cols + k] {
          var voisins = 0
          if k > 0, brut[r * cols + k - 1] { voisins += 1 }
          if k + 1 < cols, brut[r * cols + k + 1] { voisins += 1 }
          if r > 0, brut[(r - 1) * cols + k] { voisins += 1 }
          if r + 1 < rangs, brut[(r + 1) * cols + k] { voisins += 1 }
          if voisins < 2 {
            out[r * cols + k] = false
            continue
          }
          relief += 1
          if auDessus[r * cols + k] { dessus += 1 }
        }
      }
      return out
    }

    func enNombres(points: Int) -> [String: Any] {
      [
        "points": points,
        "vus": vus,
        "relief": relief,
        "dessusDesBaies": dessus,
        // En millimètres : à quel point un mur plat est lu plat, et à sa place.
        "bruit": Int((mediane(bruits) * 1000).rounded()),
        "decalage": Int((mediane(decalages) * 1000).rounded()),
      ]
    }
  }

  /// Le côté du mur où la caméra est passée ; `nil` si l'on ne peut pas le dire.
  static func coteDeLaPiece(centre c: SIMD3<Float>, normale nz: SIMD3<Float>, trajet: [Float]) -> Float? {
    var devant = 0
    var derriere = 0
    var i = 0
    while i + 1 < trajet.count {
      let dx = trajet[i] - c.x
      let dz = trajet[i + 1] - c.z
      if dx * dx + dz * dz < 16 {
        let s = dx * nz.x + dz * nz.z
        if s > 0.1 { devant += 1 } else if s < -0.1 { derriere += 1 }
      }
      i += 2
    }
    guard devant + derriere >= 3, devant != derriere else { return nil }
    return devant > derriere ? 1 : -1
  }

  static func mediane(_ v: [Float]) -> Float {
    guard !v.isEmpty else { return 0 }
    return v.sorted()[v.count / 2]
  }

  /**
   LA SURFACE D'UN TRIANGLE, EN POINTS. Un mur aplati n'a plus que de grands
   triangles : ne lire que leurs sommets le laisserait vide. Un point tous les
   trois centimètres environ ; un petit triangle n'en donne qu'un.
   */
  static func remplir(_ a: SIMD3<Float>, _ b: SIMD3<Float>, _ c: SIMD3<Float>, dans out: inout [SIMD3<Float>]) {
    let cote = max(simd_distance(a, b), simd_distance(b, c), simd_distance(c, a))
    guard cote.isFinite else { return }
    let n = min(40, max(1, Int((cote / 0.03).rounded(.up))))
    if n == 1 {
      out.append((a + b + c) / 3)
      return
    }
    for i in 0..<n {
      for j in 0..<(n - i) {
        let s = (Float(i) + 1 / 3) / Float(n)
        let t = (Float(j) + 1 / 3) / Float(n)
        out.append(a + (b - a) * s + (c - a) * t)
      }
    }
  }
}
