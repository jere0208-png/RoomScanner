import Foundation
import simd

/**
 LE HAUT DE CHAQUE BAIE ET LE DEVANT DE CHAQUE MUR, relus à la fin du scan dans
 la mémoire de profondeur (`MemoireDeProfondeur`).

 Une baie que RoomPlan annonce au dernier moment, ou qu'il déplace, a tout ce
 qu'on a vu d'elle depuis la première image. Et on dit SI ON L'A REGARDÉE : dans
 le champ, assez près, assez lentement, en rejouant chaque regard du scan. « Pas
 regardé » n'est pas « rien ». Aucune limite au nombre de baies, et rien à faire
 pour elles pendant le scan.

 Le natif ne juge pas : le JavaScript tranche (`geometry/hautDeBaie`,
 `geometry/retours`), et ne garde pas les points. Sans ARKit, exprès.
 */
extension MemoireDeProfondeur {

  /// Ce qu'on prend autour d'une baie : à côté, sous son haut, au-dessus, devant.
  static let COTE: Float = 0.75
  static let SOUS: Float = 0.60
  static let SUR: Float = 0.76
  static let DEVANT: Float = 0.60
  static let DERRIERE: Float = 0.20
  static let POINTS_RENDUS = 5000
  static let SOMMETS_RENDUS = 2000

  /// Une surface à plat : son axe, sa normale, sa moitié.
  private struct Cadre {
    let centre: SIMD3<Float>
    let ex: SIMD3<Float>
    let nz: SIMD3<Float>
    let demi: Float
    let haut: Float
    let bas: Float

    init?(_ b: LectureDuRelief.Boite) {
      let c = b.transform.columns.3
      var e = SIMD3<Float>(b.transform.columns.0.x, 0, b.transform.columns.0.z)
      guard simd_length(e) > 1e-4, b.dimensions.x > 0.3, b.dimensions.y > 0.2,
            c.x.isFinite, c.y.isFinite, c.z.isFinite else { return nil }
      e = simd_normalize(e)
      centre = SIMD3<Float>(c.x, c.y, c.z)
      ex = e
      nz = SIMD3<Float>(-e.z, 0, e.x)
      demi = b.dimensions.x / 2
      haut = c.y + b.dimensions.y / 2
      bas = c.y - b.dimensions.y / 2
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
  }

  struct Regard {
    var champ = 0
    var pres = 0
    var lent = 0
    /// D'où on l'a regardée : plus d'un côté du mur, moins de l'autre.
    var cote = 0
  }

  /**
   A-T-ON REGARDÉ AU-DESSUS DE CETTE BAIE ? Trois points sur cinq, à dix-sept
   centimètres au-dessus d'elle, dans le champ d'un regard.
   */
  private func regard(_ z: Cadre) -> Regard {
    var r = Regard()
    let vise = (0..<5).map { z.point(z.demi * (Float($0) * 0.4 - 0.8), 0.17) }
    for o in regards {
      let loin = simd_distance(o.position, vise[2])
      guard loin < 8 else { continue }
      var dedans = 0
      for p in vise {
        if let q = o.projeter(p), q.x > 0.02, q.x < 0.98, q.y > 0.02, q.y < 0.98 { dedans += 1 }
      }
      guard dedans >= 3 else { continue }
      r.champ += 1
      guard loin <= Self.PORTEE else { continue }
      r.pres += 1
      r.cote += z.place(o.position).z > 0 ? 1 : -1
      if o.vitesse <= Self.TROP_VITE { r.lent += 1 }
    }
    return r
  }

  /**
   CE QU'ON A DE CETTE BAIE, TELLE QUE ROOMPLAN LA LIVRE : ses points en
   millimètres dans son repère (le long du mur, depuis son haut, vers la
   pièce), à la suite, et ce qu'on a regardé. La pièce est du côté d'où on l'a
   regardée : un scan court fait sur place n'a presque pas de chemin. À défaut,
   le chemin ; à défaut des deux, rien.
   */
  func auHaut(_ b: LectureDuRelief.Boite, sommets: [SIMD3<Float>], trajet: [Float]) -> [String: Any]? {
    guard let z = Cadre(b) else { return nil }
    let r = regard(z)
    let vuDe: Float? = r.cote == 0 ? nil : (r.cote > 0 ? 1 : -1)
    guard let cote = vuDe ?? LectureDuRelief.coteDeLaPiece(centre: z.centre, normale: z.nz, trajet: trajet) else { return nil }
    func pris(_ p: SIMD3<Float>, _ jeu: Float = 0) -> SIMD3<Float>? {
      var q = z.place(p)
      q.z *= cote
      return abs(q.x) < z.demi + Self.COTE + jeu && q.y > -Self.SOUS - jeu && q.y < Self.SUR + jeu
        && q.z > -Self.DERRIERE - jeu && q.z < Self.DEVANT + jeu ? q : nil
    }
    var surs: [SIMD3<Float>] = []
    var moyens: [SIMD3<Float>] = []
    // Où chacun regarde : sans ça, un relevé réel ne se rejoue qu'à peu près (01/01/2027).
    var (sens, sensMoyens) = ([UInt8](), [UInt8]())
    let face = atan2(z.nz.z * cote, z.nz.x * cote)
    parcourir({ pris($0, 0.05) != nil }) { x in
      guard let q = pris(x.p) else { return }
      let s = Self.sens(x.azimut, face: face)
      if x.moyen { moyens.append(q); sensMoyens.append(s) } else { surs.append(q); sens.append(s) }
    }
    return [
      "profondeur": Self.enMillimetres(surs, au: Self.POINTS_RENDUS),
      "moyens": Self.enMillimetres(moyens, au: Self.POINTS_RENDUS),
      "sens": Self.enOctets(sens, au: Self.POINTS_RENDUS),
      "sensMoyens": Self.enOctets(sensMoyens, au: Self.POINTS_RENDUS),
      "maillage": Self.enMillimetres(sommets.compactMap { pris($0) }, au: Self.SOMMETS_RENDUS),
      "regard": ["champ": r.champ, "pres": r.pres, "lent": r.lent, "lus": surs.count, "faibles": moyens.count],
    ]
  }

  /**
   CE QUI SE TIENT DEVANT UN MUR, de quarante centimètres derrière lui à
   quatre-vingt-huit devant, sur sa longueur et sa hauteur. Rangé en cases de
   2 cm le long, 10 de haut, 1 de profondeur ; chacune en quatre octets, petit
   bout devant :
   bits 0–9 le long (depuis le bout `−x`), 10–14 la hauteur (depuis le pied),
   15–21 la profondeur, 22–23 où regarde la surface (0 : la pièce, 1 : l'autre
   côté, 2 : `+x`, 3 : `−x`), 24–26 combien de points (sept au plus),
   27 un seul endroit, 28 moyen. En base 64 : un tableau de nombres prendrait
   dix fois plus de place à passer.
   `cote` : où est la pièce, à gauche (1) ou à droite (−1) de son axe `+x` tourné vers `+z`.
   `baies` et `meubles` : ce que RoomPlan met devant lui, de `u` à `u` (mm).
   */
  func devant(
    _ mur: LectureDuRelief.Boite, baies: [LectureDuRelief.Boite], meubles: [LectureDuRelief.Boite], trajet: [Float]
  ) -> [String: Any]? {
    guard let z = Cadre(mur), z.haut - z.bas > 1.2 else { return nil }
    let r = regard(z)
    let vuDe: Float? = r.cote == 0 ? nil : (r.cote > 0 ? 1 : -1)
    guard let cote = LectureDuRelief.coteDeLaPiece(centre: z.centre, normale: z.nz, trajet: trajet) ?? vuDe else { return nil }
    let (arriere, avant): (Float, Float) = (0.40, 0.88)
    let long = min(2 * z.demi, 20.4)
    let face = atan2(z.nz.z * cote, z.nz.x * cote)
    var cases: [UInt32: UInt8] = [:]
    parcourir({ p in
      let q = z.place(p)
      return abs(q.x) < z.demi + 0.05 && q.z * cote > -arriere - 0.05 && q.z * cote < avant + 0.05
        && p.y > z.bas - 0.05 && p.y < z.haut + 0.1
    }) { x in
      // Une surface couchée n'est pas du mur : un plafond, un dessous.
      guard let azimut = x.azimut else { return }
      let q = z.place(x.p)
      let (u, v, w) = (q.x + z.demi, x.p.y - z.bas, q.z * cote)
      guard u >= 0, u < long, v >= 0, v < 3.2, w >= -arriere, w < avant else { return }
      let a = azimut - face
      let (c, s) = (cos(a), sin(a))
      // `ex` tourné d'un quart de tour donne `nz` : du côté compté à l'envers, `+x` change de main.
      let quoi: UInt32 = abs(c) >= 0.7071 ? (c > 0 ? 0 : 1) : (s * cote < 0 ? 2 : 3)
      var cle = UInt32(u / 0.02) | (UInt32(v / 0.1) << 10) | (UInt32((w + arriere) / 0.01) << 15) | (quoi << 22)
      if !x.deuxEndroits { cle |= 1 << 27 }
      if x.moyen { cle |= 1 << 28 }
      cases[cle, default: 0] = min(7, cases[cle, default: 0] + 1)
    }
    var octets = Data(capacity: cases.count * 4)
    for (cle, n) in cases {
      let k = cle | (UInt32(n) << 24)
      for d in [UInt32(0), 8, 16, 24] { octets.append(UInt8((k >> d) & 0xFF)) }
    }
    func etendue(_ b: LectureDuRelief.Boite, _ jeu: Float) -> [Int]? {
      let t = b.transform
      let c = z.place(SIMD3<Float>(t.columns.3.x, t.columns.3.y, t.columns.3.z))
      func demi(_ e: SIMD3<Float>) -> Float {
        abs(t.columns.0.x * e.x + t.columns.0.z * e.z) * b.dimensions.x / 2 + abs(t.columns.2.x * e.x + t.columns.2.z * e.z) * b.dimensions.z / 2
      }
      let (du, dw) = (demi(z.ex), demi(z.nz))
      guard abs(c.z) - dw < jeu, c.x + du > -z.demi, c.x - du < z.demi else { return nil }
      return [Int(((c.x - du + z.demi) * 1000).rounded()), Int(((c.x + du + z.demi) * 1000).rounded())]
    }
    return [
      "cote": cote > 0 ? 1 : -1, "longueur": Double(2 * z.demi), "hauteur": Double(z.haut - z.bas), "cases": octets.base64EncodedString(),
      "baies": baies.compactMap { etendue($0, 0.4) }, "meubles": meubles.compactMap { etendue($0, 0.4) },
    ]
  }

  /// Jusqu'où l'on regarde au-dessus d'un mur, sous son haut, et devant lui.
  static let AU_DESSUS: Float = 0.90
  static let SOUS_LE_HAUT: Float = 0.75
  static let DEVANT_LE_HAUT: Float = 1.20
  static let POINTS_DU_HAUT = 5000
  /// Un mur monté jusqu'au plafond n'est rendu que si une surface couchée pend devant lui, sur soixante centimètres.
  static let COLONNES_DU_DESSOUS = 6
  /// Un mur arrêté plus bas que le plus haut de son passage, d'autant (m) ; et pas un garde-corps.
  static let TROP_BAS: Float = 0.06
  static let MUR_MIN: Float = 1.60
  static let MURS_RELUS = 12

  /**
   LE HAUT D'UN MUR : un coffre d'un angle à l'autre, ou un haut de mur que
   RoomPlan n'a pas suivi derrière des rideaux. `tropBas` : il l'a arrêté plus
   bas que les autres, ou mené plus haut. Sinon le mur n'est rendu que si quelque chose y pend. Six octets par point, petit bout devant : le long du mur depuis son
   bout `−x`, la hauteur depuis UN MÈTRE SOUS son haut, ce qu'il avance depuis
   cinquante centimètres derrière lui (mm, 12 bits), puis où regarde la surface
   (0 : la pièce, 1 : l'autre côté, 2 : le long, 3 : couchée) et le bit « moyen ».
   Le JavaScript tranche (`geometry/hautDesMurs`).
   */
  func auDessus(_ mur: LectureDuRelief.Boite, tropBas: Bool, trajet: [Float]) -> [String: Any]? {
    guard let z = Cadre(mur), z.haut - z.bas >= Self.MUR_MIN else { return nil }
    let r = regard(z)
    let vuDe: Float? = r.cote == 0 ? nil : (r.cote > 0 ? 1 : -1)
    guard let cote = LectureDuRelief.coteDeLaPiece(centre: z.centre, normale: z.nz, trajet: trajet) ?? vuDe else { return nil }
    let long = min(2 * z.demi, 20)
    let face = atan2(z.nz.z * cote, z.nz.x * cote)
    var lus: [SIMD3<UInt16>] = []
    var colonnes = Set<Int>()
    parcourir({ p in
      let q = z.place(p)
      return abs(q.x) < z.demi + 0.05 && q.y > -Self.SOUS_LE_HAUT - 0.05 && q.y < Self.AU_DESSUS + 0.05
        && q.z * cote > -Self.DERRIERE - 0.05 && q.z * cote < Self.DEVANT_LE_HAUT + 0.05
    }) { x in
      let q = z.place(x.p)
      let (u, v, w) = (q.x + z.demi, q.y, q.z * cote)
      guard u >= 0, u < long, v > -Self.SOUS_LE_HAUT, v < Self.AU_DESSUS, w > -Self.DERRIERE, w < Self.DEVANT_LE_HAUT else { return }
      var quoi: UInt16 = 3
      if let azimut = x.azimut {
        let c = cos(azimut - face)
        quoi = abs(c) >= 0.7071 ? (c > 0 ? 0 : 1) : 2
      } else if v < -0.08, v > -0.65, w > 0.04, w < 0.6 {
        colonnes.insert(Int(u * 10))
      }
      var devant = UInt16(((w + 0.5) * 1000).rounded()) | (quoi << 12)
      if x.moyen { devant |= 1 << 14 }
      if x.loin { devant |= 1 << 15 }
      lus.append(SIMD3<UInt16>(UInt16((u * 1000).rounded()), UInt16(((v + 1) * 1000).rounded()), devant))
    }
    guard tropBas || colonnes.count >= Self.COLONNES_DU_DESSOUS else { return nil }
    let garde = min(lus.count, Self.POINTS_DU_HAUT)
    var octets = Data(capacity: garde * 6)
    for k in 0..<garde {
      let p = lus[k * lus.count / garde]
      for d in [p.x, p.y, p.z] {
        octets.append(UInt8(d & 0xFF))
        octets.append(UInt8(d >> 8))
      }
    }
    var sortie: [String: Any] = ["cote": cote > 0 ? 1 : -1, "longueur": Double(2 * z.demi), "hauteur": Double(z.haut - z.bas), "points": octets.base64EncodedString()]
    if let b = bave { sortie["bave"] = (Double(b) * 100).rounded() / 100 }
    return sortie
  }

  private static func haut(_ m: Reperes.Surface) -> Float { m.boite.transform.columns.3.y + m.boite.dimensions.y / 2 }

  /**
   LES MURS MENÉS TROP HAUT, seuls au-dessus des deux tiers des autres. Relevé du
   patron, le 02/01/2027 : le mur de sa fenêtre dépassait le plafond. Tous les AUTRES passaient alors pour « trop bas » et prenaient les
   places de relecture avant lui.
   */
  static func menesTropHaut(_ murs: [Reperes.Surface]) -> [Reperes.Surface] {
    let droits = murs.filter { $0.boite.dimensions.y >= MUR_MIN }
    return droits.filter { m in
      let plusBas = droits.filter { haut($0) < haut(m) - TROP_BAS }.count
      return plusBas >= 3 && plusBas * 3 >= (droits.count - 1) * 2
    }.sorted { $0.boite.dimensions.x > $1.boite.dimensions.x }
  }

  /// Ceux dont le haut est faux, d'un côté ou de l'autre : lus d'office, et les premiers.
  static func malHauts(_ murs: [Reperes.Surface]) -> [Reperes.Surface] {
    let hauts = menesTropHaut(murs)
    let connus = Set(hauts.map { $0.id })
    return hauts + arretesTropBas(murs).filter { !connus.contains($0.id) }
  }

  /// Les murs à relire : un autre du même passage monte plus haut, sans doubler la hauteur. Les plus longs d'abord.
  static func arretesTropBas(_ murs: [Reperes.Surface]) -> [Reperes.Surface] {
    let hauts = murs.map(haut)
    let bas = murs.filter { m in
      let h = haut(m)
      return m.boite.dimensions.y >= MUR_MIN && hauts.contains { $0 > h + TROP_BAS && $0 < h + AU_DESSUS }
    }
    return bas.sorted { $0.boite.dimensions.x > $1.boite.dimensions.x }
  }

  /**
   LA MÊME CHOSE PENDANT LE SCAN, sur les murs que RoomPlan rend à cet instant,
   dans le repère de la session. En plus : la hauteur de leur haut, et combien
   de regards nets, de près, ont visé chacun de cinq points le long de ce haut.
   Un endroit bien regardé qui n'a rien rendu ne se réclame pas. À appeler hors
   du fil principal, sur une copie de la mémoire, de temps en temps.
   */
  func hautsEnDirect(_ murs: [Reperes.Surface], trajet: [Float]) -> [[String: Any]] {
    let malHauts = Self.malHauts(murs)
    let connus = Set(malHauts.map { $0.id })
    var out: [[String: Any]] = []
    for m in malHauts + murs.filter({ !connus.contains($0.id) }) {
      guard out.count < Self.MURS_RELUS else { break }
      guard let z = Cadre(m.boite), var d = auDessus(m.boite, tropBas: connus.contains(m.id), trajet: trajet) else { continue }
      var nets = [Int](repeating: 0, count: 5)
      for o in regards where o.vitesse <= Self.TROP_VITE {
        for k in 0..<5 {
          let p = z.point(z.demi * (Float(k) * 0.4 - 0.8), 0.17)
          guard simd_distance(o.position, p) <= Self.PORTEE, let q = o.projeter(p), q.x > 0.02, q.x < 0.98, q.y > 0.02, q.y < 0.98 else { continue }
          nets[k] += 1
        }
      }
      d["id"] = m.id
      d["place"] = [z.centre.x, z.centre.z, z.ex.x, z.ex.z].map { Double($0) }
      d["sommet"] = Double(z.haut)
      d["regards"] = nets
      out.append(d)
    }
    return out
  }

  /// Un point sur tant, quand il y en a trop : les proportions restent.
  /// Un tour en 250 pas, depuis la pièce ; 255 : une surface couchée.
  private static func sens(_ azimut: Float?, face: Float) -> UInt8 {
    guard let a = azimut else { return 255 }
    let t = (a - face) / (2 * .pi)
    return UInt8(min(249, max(0, (t - t.rounded(.down)) * 250)))
  }

  /// Un octet par point, choisis comme dans `enMillimetres`.
  private static func enOctets(_ s: [UInt8], au plus: Int) -> String {
    let garde = min(s.count, plus)
    return Data((0..<garde).map { s[$0 * s.count / garde] }).base64EncodedString()
  }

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
