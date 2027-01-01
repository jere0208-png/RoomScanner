import Foundation
import simd

/**
 LES QUATRE COINS — un seul endroit à voir à la fois, et seulement s'il manque.

 Ce qui coûte cher à rater se cache en hauteur : le dessus des fenêtres (un
 coffre de volet), les angles (une gaine), puis le plafond, qui donne la
 hauteur. L'habillage les entoure de quatre coins, qui se remplissent de ce que
 le LiDAR a VRAIMENT lu (`MemoireDeProfondeur`) : jamais une minuterie.

 Aucune phrase, aucune question. On regarde, c'est lu, ils partent ; on ne
 regarde pas, ils partent aussi, et ne reviennent pas au même endroit. Ce qui ne
 se lit pas (une vitre, derrière un meuble) ne se demande pas ; un miroir ne se
 reconnaît pas d'avance, mais rien n'y progresse, et l'on n'insiste pas.

 Sans UIKit ni RoomPlan, exprès : déroulé sur Linux par `tools/essais-swift`.
 */
struct EndroitDuScan {
  /// L'ordre où l'on demande : un mur absent fausse le plan, un angle le précise, le plafond en dernier. Un trou du contour n'a que sa lueur : il n'y a rien à encadrer.
  enum Rang: Int { case dessus = 0, trou, angle, plafond }

  /// Un rectangle dans le monde, découpé en carreaux d'une douzaine de centimètres.
  struct Pan {
    let o: SIMD3<Float>
    let u: SIMD3<Float>
    let v: SIMD3<Float>
    /// Vers la pièce, de longueur un.
    var n: SIMD3<Float>
    let nu: Int
    let nv: Int
    /// Carreaux qu'aucun regard ne lira : une vitre, un meuble devant.
    var perdus = Set<Int>()

    init(o: SIMD3<Float>, u: SIMD3<Float>, v: SIMD3<Float>, n: SIMD3<Float>) {
      (self.o, self.u, self.v, self.n) = (o, u, v, n)
      nu = max(1, Int((simd_length(u) / EndroitDuScan.CARREAU).rounded()))
      nv = max(1, Int((simd_length(v) / EndroitDuScan.CARREAU).rounded()))
    }

    var centre: SIMD3<Float> { o + (u + v) / 2 }
    func milieu(_ i: Int, _ j: Int) -> SIMD3<Float> {
      o + u * ((Float(i) + 0.5) / Float(nu)) + v * ((Float(j) + 0.5) / Float(nv))
    }

    /// Le carreau devant lequel tombe ce point ; `nil` à côté, ou trop loin du plan.
    func carreau(_ p: SIMD3<Float>, epaisseur: ClosedRange<Float>) -> Int? {
      let d = p - o
      guard epaisseur.contains(simd_dot(d, n)) else { return nil }
      let (a, b) = (simd_dot(d, u) / simd_dot(u, u), simd_dot(d, v) / simd_dot(v, v))
      guard a >= 0, a < 1, b >= 0, b < 1 else { return nil }
      return Int(b * Float(nv)) * nu + Int(a * Float(nu))
    }
  }

  static let CARREAU: Float = 0.13
  /// Un coffre avance de vingt-cinq à cinquante centimètres : ce qu'on lit devant le mur compte aussi.
  static func epaisseur(_ r: Rang) -> ClosedRange<Float> { r == .dessus ? -0.12...0.55 : r == .angle ? -0.12...0.30 : -0.15...0.35 }

  let cle: String
  let rang: Rang
  /// Un pan à plat, ou deux pour un angle : le premier porte les coins de gauche, le dernier ceux de droite.
  var pans: [Pan]

  var centre: SIMD3<Float> { pans.reduce(SIMD3<Float>(0, 0, 0)) { $0 + $1.centre } / Float(pans.count) }

  /// La part de l'endroit qui est à l'image.
  func part(_ oeil: OeilDuScan) -> Float {
    var (vus, n) = (0, 0)
    for p in pans {
      for (a, b) in [(Float(0.1), Float(0.1)), (0.9, 0.1), (0.5, 0.5), (0.1, 0.9), (0.9, 0.9)] {
        n += 1
        if let q = oeil.point(p.o + p.u * a + p.v * b), oeil.dedans(q) { vus += 1 }
      }
    }
    return Float(vus) / Float(n)
  }

  /**
   CE QUI RESTE À LIRE EST-IL COUPÉ PAR LE BORD ? Rend le milieu de ce qui dépasse,
   pour qu'une lueur légère dise de quel côté glisser : deux coins sur quatre ne le
   disaient pas. Rien si tout est là, si ce qui dépasse est déjà lu, ou s'il
   dépasse des deux côtés à la fois.
   */
  func manque(_ oeil: OeilDuScan, lu: LuDeLEndroit) -> SIMD3<Float>? {
    var (n, dehors) = (Float(0), Float(0))
    var somme = SIMD3<Float>(0, 0, 0)
    for (l, pan) in pans.enumerated() {
      for i in 0..<pan.nu where lu.teinte(l, i) == 0 {
        // Une vitre, un meuble devant : personne n'ira la lire, on n'y envoie pas.
        if (0..<pan.nv).allSatisfy({ pan.perdus.contains($0 * pan.nu + i) }) { continue }
        for b in [Float(0.1), 0.5, 0.9] {
          let p = pan.o + pan.u * ((Float(i) + 0.5) / Float(pan.nu)) + pan.v * b
          n += 1
          if let q = oeil.point(p), oeil.dedans(q) { continue }
          dehors += 1
          somme += p
        }
      }
    }
    guard dehors > 0, dehors * 3 > n else { return nil }
    let m = somme / dehors
    if let q = oeil.point(m), oeil.dedans(q) { return nil }
    return m
  }

  /// Le même endroit, même si RoomPlan a bougé ou renommé son mur.
  func meme(_ autre: EndroitDuScan) -> Bool {
    rang == autre.rang && simd_distance(centre, autre.centre) < (rang == .plafond ? 2 : rang == .trou ? 1.5 : 0.6)
  }

  /// Les huit traits des quatre coins : un coin, et vers où partent ses deux bras. `ecart` les pousse au large.
  func bras(ecart: Float) -> [(SIMD3<Float>, SIMD3<Float>)] {
    guard let g = pans.first, let d = pans.last else { return [] }
    func unite(_ v: SIMD3<Float>) -> SIMD3<Float> { v / max(1e-4, simd_length(v)) }
    let (ug, ud, v) = (unite(g.u), unite(d.u), unite(g.v))
    let largeur = pans.reduce(Float(0)) { $0 + simd_length($1.u) }
    let (lu, lv) = (min(0.35, largeur * 0.24), min(0.35, simd_length(g.v) * 0.34))
    let coins: [(SIMD3<Float>, SIMD3<Float>, SIMD3<Float>)] = [
      (g.o, ug, v), (g.o + g.v, ug, v * -1), (d.o + d.u, ud * -1, v), (d.o + d.u + d.v, ud * -1, v * -1),
    ]
    return coins.flatMap { c, a, b -> [(SIMD3<Float>, SIMD3<Float>)] in
      let p = c - (a + b) * ecart
      return [(p, p + a * lu), (p, p + b * lv)]
    }
  }
}

/// Ce que le LiDAR a lu d'un endroit : le tout, et colonne par colonne, là où cela se remplit.
struct LuDeLEndroit: Equatable {
  var tout: Float
  /// Une suite par pan.
  var colonnes: [[Float]]

  /// Bleue si elle est lue, pâle sinon : des teintes entre les deux dessinaient des bandes au plafond.
  func teinte(_ pan: Int, _ colonne: Int) -> Float {
    pan < colonnes.count && colonne < colonnes[pan].count && colonnes[pan][colonne] >= GuideDesEndroits.PRESQUE ? 1 : 0
  }
}

extension MemoireDeProfondeur {
  /// Une seule traversée de la mémoire pour tous les endroits demandés : quelques millièmes de seconde, sur une file de fond.
  func lus(_ endroits: [EndroitDuScan]) -> [LuDeLEndroit] {
    var vus = endroits.map { $0.pans.map { [Bool](repeating: false, count: $0.nu * $0.nv) } }
    let boules = endroits.map { e in e.pans.map { (c: $0.centre, r: simd_length($0.u + $0.v) / 2 + 0.6) } }
    guard !endroits.isEmpty else { return [] }
    parcourir({ c in boules.contains { $0.contains { simd_distance($0.c, c) < $0.r } } }) { p in
      for (k, e) in endroits.enumerated() {
        // Au plafond, seulement ce qui regarde vers le bas ; ailleurs, seulement ce qui est debout, ou un dessous de coffre.
        if e.rang == .plafond, p.azimut != nil { continue }
        for (l, pan) in e.pans.enumerated() {
          if let i = pan.carreau(p.p, epaisseur: EndroitDuScan.epaisseur(e.rang)) { vus[k][l][i] = true }
        }
      }
    }
    return zip(endroits, vus).map { e, v in
      var (n, bons) = (0, 0)
      let colonnes = zip(e.pans, v).map { pan, carreaux in
        (0..<pan.nu).map { i -> Float in
          var (a, b) = (0, 0)
          for j in 0..<pan.nv where !pan.perdus.contains(j * pan.nu + i) {
            a += 1
            if carreaux[j * pan.nu + i] { b += 1 }
          }
          n += a
          bons += b
          return a > 0 ? Float(b) / Float(a) : 0
        }
      }
      return LuDeLEndroit(tout: n > 0 ? Float(bons) / Float(n) : 1, colonnes: colonnes)
    }
  }
}

// MARK: - Quels endroits, dans cette pièce

enum EndroitsDeLaPiece {
  /// Ce qu'on lit en se tournant, sans avoir à marcher (`MemoireDeProfondeur.PORTEE` : trois mètres et demi).
  static let LOIN: Float = 3.3
  static let PERDU: Float = 0.4

  static func trouver(_ formes: [FormeDuScan], oeil: SIMD3<Float>) -> [EndroitDuScan] {
    let murs = formes.filter { $0.genre == .mur }
    let baies = formes.filter { !$0.enVolume && $0.genre != .mur }
    let meubles = formes.filter { $0.enVolume }
    var out = dessus(murs, baies, oeil) + angles(murs, oeil) + trous(formes, oeil: oeil)
    if let p = plafond(murs, oeil) { out.append(p) }
    return out.compactMap { e in
      var e = e
      let c = e.centre
      guard simd_distance(c, oeil) <= LOIN, !cache(c, oeil, murs) else { return nil }
      if e.rang != .plafond {
        // De trop biais, le LiDAR n'y lit rien.
        guard e.pans.allSatisfy({ simd_dot(simd_normalize(oeil - $0.centre), $0.n) > 0.2 }) else { return nil }
      }
      var (tous, perdus) = (0, 0)
      for k in e.pans.indices {
        let p = e.pans[k]
        for j in 0..<p.nv {
          for i in 0..<p.nu {
            tous += 1
            let q = p.milieu(i, j)
            if baies.contains(where: { devantLaBaie(q, $0) }) || meubles.contains(where: { derriere(q, p.n, $0) }) {
              e.pans[k].perdus.insert(j * p.nu + i)
              perdus += 1
            }
          }
        }
      }
      return Float(perdus) > PERDU * Float(tous) ? nil : e
    }
  }

  private static func haut(_ f: FormeDuScan) -> Float { f.centre.y + f.taille.y / 2 }
  private static func plat(_ v: SIMD3<Float>) -> SIMD3<Float> { SIMD3<Float>(v.x, 0, v.z) }

  /// Une porte-fenêtre ou une baie ; une porte de chambre fait 93 centimètres au plus.
  static let GRANDE_BAIE: Float = 1.2

  /**
   De la baie au plafond, un peu plus large qu'elle : un coffre déborde. La nuit,
   RoomPlan rend une grande baie en porte. Et sous une retombée, le mur s'arrête
   à elle : le plafond est celui des autres murs.
   */
  private static func dessus(_ murs: [FormeDuScan], _ baies: [FormeDuScan], _ oeil: SIMD3<Float>) -> [EndroitDuScan] {
    let hauts = murs.filter { simd_distance(plat($0.centre), plat(oeil)) < 5 }.map(haut).sorted()
    return baies.compactMap { b in
      guard b.genre == .fenetre || (b.genre == .porte && b.taille.x >= GRANDE_BAIE), let mur = murs.first(where: { porte($0, b) }) else { return nil }
      let sommet = hauts.count >= 3 ? max(haut(mur), hauts[hauts.count / 2]) : haut(mur)
      let h = min(0.76, sommet - haut(b))
      guard h >= 0.12 else { return nil }
      let n = versLOeil(b, oeil)
      // De la gauche vers la droite, vu de la pièce.
      let ex = SIMD3<Float>(n.z, 0, -n.x)
      let l = b.taille.x + 0.3
      let o = SIMD3<Float>(b.centre.x, haut(b), b.centre.z) - ex * (l / 2)
      return EndroitDuScan(cle: "dessus-" + b.id, rang: .dessus, pans: [.init(o: o, u: ex * l, v: SIMD3(0, h, 0), n: n)])
    }
  }

  /// Le haut de l'angle, quarante-cinq centimètres de chaque côté : là que passe une gaine.
  private static func angles(_ murs: [FormeDuScan], _ oeil: SIMD3<Float>) -> [EndroitDuScan] {
    var out: [EndroitDuScan] = []
    for i in murs.indices {
      for j in murs.indices where j > i {
        let (a, b) = (murs[i], murs[j])
        guard abs(simd_dot(simd_normalize(plat(a.axe(0))), simd_normalize(plat(b.axe(0))))) < 0.8,
              let (p, da) = bout(a, vers: b), let (_, db) = bout(b, vers: a) else { continue }
        let sommet = min(haut(a), haut(b)) - 0.04
        let pied = SIMD3<Float>(p.x, sommet - 1.3, p.z)
        let v = SIMD3<Float>(0, 1.3, 0)
        let l = min(0.45, min(a.taille.x, b.taille.x) / 2)
        let (na, nb) = (versLOeil(a, oeil), versLOeil(b, oeil))
        // Un angle rentrant : les deux murs s'ouvrent vers l'œil. Un angle sortant se voit bien assez.
        guard simd_dot(da, nb) > 0, simd_dot(db, na) > 0 else { continue }
        // À gauche, vu de l'œil, celui des deux qui y est.
        let droite = SIMD3<Float>(oeil.z - p.z, 0, p.x - oeil.x)
        let (g, ng, d, nd) = simd_dot(da, droite) < simd_dot(db, droite) ? (da, na, db, nb) : (db, nb, da, na)
        out.append(EndroitDuScan(cle: "angle-" + min(a.id, b.id) + max(a.id, b.id), rang: .angle, pans: [
          .init(o: pied + g * l, u: g * -l, v: v, n: ng), .init(o: pied, u: d * l, v: v, n: nd),
        ]))
      }
    }
    return out
  }

  static let TROU: ClosedRange<Float> = 0.5...3.5

  /**
   LE MUR QUI MANQUE : deux bouts de mur que rien ne rejoint, chacun le plus
   proche de l'autre. Ni sous une porte, ni sous un passage que RoomPlan a déjà
   nommés. De `trou`, on ne garde que le milieu, à hauteur d'yeux : où regarder.
   */
  static func trous(_ formes: [FormeDuScan], oeil: SIMD3<Float>) -> [EndroitDuScan] {
    let murs = formes.filter { $0.genre == .mur }
    let baies = formes.filter { !$0.enVolume && $0.genre != .mur }
    func bouts(_ m: FormeDuScan) -> [SIMD3<Float>] {
      [Float(-0.5), 0.5].map { plat(m.centre + m.axe(0) * (m.taille.x * $0)) }
    }
    func distance(_ p: SIMD3<Float>, _ m: FormeDuScan) -> Float {
      let b = bouts(m)
      let ab = b[1] - b[0]
      let k = max(0, min(1, simd_dot(p - b[0], ab) / max(1e-6, simd_dot(ab, ab))))
      return simd_distance(p, b[0] + ab * k)
    }
    var libres: [(mur: Int, p: SIMD3<Float>)] = []
    for i in murs.indices {
      for p in bouts(murs[i]) where !murs.indices.contains(where: { $0 != i && distance(p, murs[$0]) < 0.3 }) { libres.append((i, p)) }
    }
    func voisin(_ i: Int) -> Int? {
      libres.indices.filter { libres[$0].mur != libres[i].mur }
        .min { simd_distance(libres[$0].p, libres[i].p) < simd_distance(libres[$1].p, libres[i].p) }
    }
    var out: [EndroitDuScan] = []
    for i in libres.indices {
      guard let j = voisin(i), j > i, voisin(j) == i else { continue }
      let (a, b) = (libres[i], libres[j])
      let d = simd_distance(a.p, b.p)
      let m = (a.p + b.p) / 2
      guard TROU.contains(d), !baies.contains(where: { simd_distance(plat($0.centre), m) < 0.6 }) else { continue }
      let (ma, mb) = (murs[a.mur], murs[b.mur])
      let sol = min(ma.centre.y - ma.taille.y / 2, mb.centre.y - mb.taille.y / 2)
      let e = (b.p - a.p) / d
      var n = SIMD3<Float>(-e.z, 0, e.x)
      if simd_dot(plat(oeil) - m, n) < 0 { n = n * -1 }
      let u = SIMD3<Float>(n.z, 0, -n.x) * min(1.2, d)
      out.append(EndroitDuScan(cle: "trou-" + min(ma.id, mb.id) + max(ma.id, mb.id), rang: .trou, pans: [
        .init(o: SIMD3(m.x, sol + 0.7, m.z) - u / 2, u: u, v: SIMD3(0, 1.2, 0), n: n),
      ]))
    }
    return out
  }

  /// Un mur qui n'a pris que dix centimètres s'affine ; celui-là est venu fermer.
  static let GRANDI: Float = 0.3
  /// À un coin, le mur venu passe à côté du milieu du trou.
  static let PRES_DU_TROU: Float = 1.2

  /// Le mur venu fermer ce trou : neuf depuis qu'on l'a montré, ou allongé. Une porte l'a peut-être fermé : alors aucun.
  static func celuiQuiManquait(_ formes: [FormeDuScan], avant: [FormeDuScan], trou: SIMD3<Float>) -> FormeDuScan? {
    func distance(_ m: FormeDuScan) -> Float {
      let d = plat(trou - m.centre)
      let k = max(-m.taille.x / 2, min(m.taille.x / 2, simd_dot(d, plat(m.axe(0)))))
      return simd_distance(d, plat(m.axe(0)) * k)
    }
    return formes.filter { f in
      f.genre == .mur && distance(f) < PRES_DU_TROU
        && !avant.contains { ($0.id == f.id || $0.memePlace(f)) && $0.taille.x > f.taille.x - GRANDI }
    }.min { distance($0) < distance($1) }
  }

  /// Un carré au milieu de la pièce : assez pour une hauteur sous plafond.
  private static func plafond(_ murs: [FormeDuScan], _ oeil: SIMD3<Float>) -> EndroitDuScan? {
    let ici = murs.filter { simd_distance(plat($0.centre), plat(oeil)) < 5 && !cache($0.centre, oeil, murs) }
    guard ici.count >= 3, let long = ici.max(by: { $0.taille.x < $1.taille.x }) else { return nil }
    let poids = ici.reduce(Float(0)) { $0 + $1.taille.x }
    var c = ici.reduce(SIMD3<Float>(0, 0, 0)) { $0 + $1.centre * ($1.taille.x / poids) }
    let hauts = ici.map(haut).sorted()
    c.y = hauts[hauts.count / 2]
    let ex = simd_normalize(plat(long.axe(0)))
    let ez = SIMD3<Float>(-ex.z, 0, ex.x)
    let cote: Float = 1.4
    return EndroitDuScan(cle: "plafond", rang: .plafond, pans: [
      .init(o: c - (ex + ez) * (cote / 2), u: ex * cote, v: ez * cote, n: SIMD3(0, -1, 0)),
    ])
  }

  private static func versLOeil(_ f: FormeDuScan, _ oeil: SIMD3<Float>) -> SIMD3<Float> {
    let n = simd_normalize(plat(f.axe(2)))
    return simd_dot(oeil - f.centre, n) >= 0 ? n : n * -1
  }

  private static func porte(_ mur: FormeDuScan, _ b: FormeDuScan) -> Bool {
    let d = b.centre - mur.centre
    return abs(simd_dot(d, mur.axe(2))) < 0.25 && abs(simd_dot(d, mur.axe(0))) < mur.taille.x / 2 + 0.05
      && abs(simd_dot(mur.axe(0), b.axe(0))) > 0.95
  }

  /// Le bout de ce mur qui touche l'autre, et la direction qui s'en éloigne.
  private static func bout(_ a: FormeDuScan, vers b: FormeDuScan) -> (SIMD3<Float>, SIMD3<Float>)? {
    let ea = simd_normalize(plat(a.axe(0)))
    let eb = simd_normalize(plat(b.axe(0)))
    for s in [Float(-1), 1] {
      let p = plat(a.centre + ea * (s * a.taille.x / 2))
      for r in [Float(-1), 1] where simd_distance(p, plat(b.centre + eb * (r * b.taille.x / 2))) < 0.2 {
        return (p, ea * -s)
      }
    }
    return nil
  }

  /// Un mur coupe-t-il le regard avant l'endroit ?
  private static func cache(_ c: SIMD3<Float>, _ oeil: SIMD3<Float>, _ murs: [FormeDuScan]) -> Bool {
    let r = plat(c - oeil)
    let l = simd_length(r)
    guard l > 0.4 else { return false }
    // Trente centimètres avant : le mur qui porte l'endroit ne le cache pas.
    let fin = plat(oeil) + r * ((l - 0.3) / l)
    return murs.contains { m in
      let (o, n, e) = (plat(m.centre), plat(m.axe(2)), plat(m.axe(0)))
      let (a, b) = (simd_dot(plat(oeil) - o, n), simd_dot(fin - o, n))
      guard (a > 0) != (b > 0) else { return false }
      let q = plat(oeil) + (fin - plat(oeil)) * (a / (a - b))
      return abs(simd_dot(q - o, e)) < m.taille.x / 2
    }
  }

  private static func devantLaBaie(_ p: SIMD3<Float>, _ b: FormeDuScan) -> Bool {
    let d = p - b.centre
    return abs(simd_dot(d, b.axe(2))) < 0.2 && abs(simd_dot(d, b.axe(0))) < b.taille.x / 2 && abs(d.y) < b.taille.y / 2
  }

  /// Le meuble est-il entre ce point du mur et la pièce, à moins d'un mètre ?
  private static func derriere(_ p: SIMD3<Float>, _ n: SIMD3<Float>, _ m: FormeDuScan) -> Bool {
    for k in 0...5 {
      let d = p + n * (0.05 + Float(k) * 0.19) - m.centre
      if abs(simd_dot(d, m.axe(0))) < m.taille.x / 2, abs(simd_dot(d, m.axe(1))) < m.taille.y / 2,
         abs(simd_dot(d, m.axe(2))) < m.taille.z / 2 { return true }
    }
    return false
  }
}

// MARK: - Lequel, et combien de temps

struct GuideDesEndroits {
  /// Le scan se lance d'abord : rien les premières secondes.
  static let DEPART = 6.0
  /// Un mur grandit encore : son angle n'est pas où l'on croit.
  static let STABLE = 2.5
  static let BOUGE: Float = 0.08
  /// Assez lu pour ne pas le demander ; assez lu pour s'en aller.
  static let DEJA: Float = 0.5
  static let LU: Float = 0.8
  static let PRESQUE: Float = 0.6
  static let SANS_PROGRES = 5.0
  static let HORS_IMAGE = 5.0
  /// Ce qu'il faut s'en rapprocher pour dire qu'on y va : plus que ce que tremble une main.
  static let ON_Y_VA: Float = 0.15
  static let AU_PLUS = 15.0
  /// Passé une minute, un contour encore ouvert le restera sans doute : le plafond se demande quand même.
  static let SANS_CONTOUR = 60.0
  /// Au début, tout contour est troué : on laisse à RoomPlan le temps de poser ses murs, et au trou celui de ne plus bouger.
  static let TROU_APRES = 20.0
  static let TROU_STABLE = 5.0
  static let REPOS = 1.5
  static let REPOS_REFUS = 4.0
  /// Deux refus de suite : on ne veut pas être guidé. Le mur qui manque se dit quand même, une fois.
  static let REPOS_LONG = 30.0
  static let ENTREE = 0.3
  static let SORTIE = 0.45

  struct Dessin {
    let endroit: EndroitDuScan
    let lu: LuDeLEndroit
    let force: Float
    /// Les coins se resserrent en arrivant, d'un rien ; en centimètres du monde.
    let ecart: Float
    /// Vient d'être lu en entier : il s'en va plein.
    let fini: Bool
  }

  private struct Montre {
    var endroit: EndroitDuScan
    let a: Double
    var progresA: Double
    var dehorsDepuis: Double?
    /// Le plus près que le regard en soit venu, en radians.
    var auPlusPres: Float?
    var fin: Double?
    var bien = false
    /// Un trou : depuis quand il n'y est plus.
    var bouche: Double?
    /// Un trou : les murs qu'on avait quand on l'a montré. Celui qui manquait sera neuf, ou plus long.
    var murs: [FormeDuScan] = []
  }

  private var debut: Double?
  private var montre: Montre?
  private var libreA = 0.0
  /// Le long silence ne vaut pas pour un trou.
  private var libreTrou = 0.0
  private var refus = 0
  private var faits: [EndroitDuScan] = []
  /// Un trou montré et resté ouvert : un passage, sans doute. On ne reparle plus d'aucun.
  private var passage = false
  private var stables: [String: (c: SIMD3<Float>, t: Double)] = [:]
  private var lus: [String: LuDeLEndroit] = [:]
  private var avant: Double?
  private(set) var montres = 0
  private(set) var reussis = 0
  /// Le mur que la lueur faisait chercher vient d'arriver, et depuis quand on le cherchait. À prendre une fois.
  private var venu: (mur: FormeDuScan, depuis: Double)?
  mutating func prendreLeVenu() -> (mur: FormeDuScan, depuis: Double)? {
    defer { venu = nil }
    return venu
  }

  /// Ce que chaque endroit est devenu : sans cela, « deux sur trois » ne disait ni lequel, ni pourquoi.
  struct Suite: Equatable {
    let rang: EndroitDuScan.Rang
    /// Depuis le début du relevé, puis le temps passé à l'écran.
    let a: Double
    let duree: Double
    let lu: Float
    let fin: String
  }
  private(set) var suites: [Suite] = []

  private mutating func noter(_ m: Montre, _ t: Double, _ fin: String) {
    guard suites.count < 20 else { return }
    suites.append(Suite(rang: m.endroit.rang, a: m.a - (debut ?? m.a), duree: t - m.a, lu: lus[m.endroit.cle]?.tout ?? 0, fin: fin))
  }

  func actif(_ t: Double) -> Bool { montre.map { $0.fin.map { t < $0 + Self.SORTIE } ?? true } ?? false }

  mutating func eteindre() {
    // Une pause n'est pas un refus : l'endroit pourra revenir.
    if let m = montre, m.fin == nil { noter(m, avant ?? m.a, "coupe") }
    montre = nil
    avant = nil
  }

  /**
   UNE LECTURE DE PLUS. Rend les endroits à relire dans la mémoire de profondeur
   (`recevoir` en attend la réponse) : celui qu'on montre, ou les candidats.

   `occupe` : Apple parle, ou une étiquette est là ; tout attend, et rien ne
   s'use. `ailleurs` : le bandeau envoie déjà d'un côté ; on ne montre que ce qui
   est sous les yeux. `aVoir` : ce qui manque au lecteur de coffres. `ferme` : le contour l'est ; sans cela, pas de plafond.
   */
  mutating func lire(_ formes: [FormeDuScan], aVoir: [EndroitDuScan] = [], oeil: OeilDuScan?, occupe: Bool, ailleurs: Bool,
                     ferme: Bool, t: Double) -> [EndroitDuScan] {
    let pas = avant.map { min(2, t - $0) } ?? 0
    avant = t
    let depart = debut ?? t
    debut = depart
    guard let oeil = oeil else { return [] }
    if let m = montre, let f = m.fin, t >= f + Self.SORTIE { montre = nil }

    /*
      LE LECTEUR SAIT MIEUX QUE NOUS CE QUI LUI MANQUE : son endroit prend la
      place du nôtre. Et au-dessus d'une fenêtre où il tient déjà un coffre, il
      n'y a plus rien à demander.
    */
    let coffres = formes.filter { $0.genre == .coffre }
    let siens = aVoir.filter { e in simd_distance(e.centre, oeil.position) <= EndroitsDeLaPiece.LOIN }.map { e -> EndroitDuScan in
      // Il donne l'axe du mur, pas de quel côté est la pièce : c'est celui d'où l'on regarde.
      var e = e
      for k in e.pans.indices where e.pans[k].n.y == 0 && simd_dot(oeil.position - e.pans[k].centre, e.pans[k].n) < 0 {
        e.pans[k].n = e.pans[k].n * -1
      }
      return e
    }
    let trouves = siens + EndroitsDeLaPiece.trouver(formes.filter { $0.genre != .coffre }, oeil: oeil.position).filter { e in
      !siens.contains { $0.meme(e) }
        && (e.rang != .dessus || !coffres.contains { simd_distance($0.centre, e.centre) < 0.6 })
    }
    var suite: [String: (c: SIMD3<Float>, t: Double)] = [:]
    // Un trou trop loin pour être montré n'en est pas moins stable : à chaque pas de côté, il repartait de zéro.
    let auLoin = EndroitsDeLaPiece.trous(formes, oeil: oeil.position).filter { e in !trouves.contains { $0.cle == e.cle } }
    for e in trouves + auLoin {
      let c = e.centre
      if let s = stables[e.cle], simd_distance(s.c, c) < Self.BOUGE { suite[e.cle] = s } else { suite[e.cle] = (c, t) }
    }
    stables = suite

    if var m = montre {
      if m.fin != nil { return [] }
      if let neuf = trouves.first(where: { $0.cle == m.endroit.cle }) ?? trouves.first(where: { $0.meme(m.endroit) }) { m.endroit = neuf }
      if occupe {
        m.progresA += pas
        m.dehorsDepuis = m.dehorsDepuis.map { $0 + pas }
        montre = m
        return []
      }
      if m.endroit.part(oeil) < 0.4 {
        m.dehorsDepuis = m.dehorsDepuis ?? t
        // On se tourne vers lui : la lueur s'éteignait à mi-chemin, cinq secondes après l'avoir montré.
        let ecart = acos(max(-1, min(1, simd_dot(oeil.avant, simd_normalize(m.endroit.centre - oeil.position)))))
        if ecart < (m.auPlusPres ?? .infinity) - Self.ON_Y_VA {
          m.auPlusPres = ecart
          m.dehorsDepuis = t
        }
        // Hors de l'image, l'absence de progrès n'est pas un refus de lire.
        m.progresA += pas
      } else {
        m.dehorsDepuis = nil
      }
      if m.endroit.rang == .trou {
        // Il n'est lu que si le mur est venu, et pour de bon : un mur clignote parfois.
        let ouvert = EndroitsDeLaPiece.trous(formes, oeil: oeil.position).contains { $0.meme(m.endroit) }
        m.bouche = ouvert ? nil : m.bouche ?? t
        if let b = m.bouche {
          if t - b >= 1 {
            m.fin = t
            m.bien = true
            noter(m, t, "lu")
            clore(m, t)
            venu = EndroitsDeLaPiece.celuiQuiManquait(formes, avant: m.murs, trou: m.endroit.centre).map { ($0, m.a) }
          }
          montre = m
          return []
        }
      }
      let l = lus[m.endroit.cle]?.tout ?? 0
      let trop = t - m.a > Self.AU_PLUS || t - m.progresA > Self.SANS_PROGRES || (m.dehorsDepuis.map { t - $0 > Self.HORS_IMAGE } ?? false)
      if trop || (l >= Self.PRESQUE && t - m.progresA > 1.5) {
        m.fin = t
        m.bien = l >= Self.PRESQUE
        noter(m, t, m.bien ? "lu" : t - m.a > Self.AU_PLUS ? "long" : t - m.progresA > Self.SANS_PROGRES ? "bloque" : "dehors")
        clore(m, t)
      }
      montre = m
      return m.fin == nil && m.endroit.rang != .trou ? [m.endroit] : []
    }

    guard !occupe, t - depart >= Self.DEPART, t >= libreTrou else { return [] }
    func trouBon(_ e: EndroitDuScan) -> Bool {
      e.rang == .trou && !passage && t - depart >= Self.TROU_APRES && !(ailleurs && e.part(oeil) < 0.4) && !faits.contains { $0.meme(e) }
    }
    // Un mur vient d'arriver : son angle est prêt avant le trou qu'il laisse. L'angle l'attend.
    let attendu = trouves.contains(where: trouBon)
    let restent = trouves.filter { e in
      (stables[e.cle].map { t - $0.t >= (e.rang == .trou ? Self.TROU_STABLE : Self.STABLE) } ?? false)
        && (e.rang == .trou ? trouBon(e) : t >= libreA && (e.rang == .dessus || !attendu))
        && (e.rang != .plafond || ferme || t - depart >= Self.SANS_CONTOUR) && !faits.contains { $0.meme(e) }
    }
    // Un seul rang à la fois : le plafond attend que le reste soit lu, ou refusé.
    guard let rang = restent.map({ $0.rang.rawValue }).min() else { return [] }
    let ceuxLa = restent.filter { $0.rang.rawValue == rang }
    var demandes: [EndroitDuScan] = []
    var prets: [(EndroitDuScan, Float)] = []
    for e in ceuxLa {
      // Un trou ne se lit pas dans la mémoire de profondeur : il n'y a rien.
      guard let l = e.rang == .trou ? LuDeLEndroit(tout: 0, colonnes: []) : lus[e.cle] else {
        demandes.append(e)
        continue
      }
      if l.tout >= Self.DEJA {
        // Lu en passant : on n'en parlera pas.
        faits.append(e)
        continue
      }
      let part = e.part(oeil)
      if ailleurs, part < 0.4 { continue }
      // Le plus près du milieu de l'image, d'abord.
      let q = oeil.point(e.centre)
      let loin = q.map { SIMD2<Float>($0.x - oeil.largeur / 2, $0.y - oeil.hauteur / 2) }
      prets.append((e, part >= 0.4 ? (loin.map { ($0 * $0).sum().squareRoot() } ?? 0) : 10_000 - simd_dot(oeil.avant, simd_normalize(e.centre - oeil.position))))
    }
    if demandes.isEmpty, let choisi = prets.min(by: { ($0.1, $0.0.cle) < ($1.1, $1.0.cle) })?.0 {
      montre = Montre(endroit: choisi, a: t, progresA: t, murs: choisi.rang == .trou ? formes.filter { $0.genre == .mur } : [])
      montres += 1
      return choisi.rang == .trou ? [] : [choisi]
    }
    if rang == EndroitDuScan.Rang.trou.rawValue { return [] }
    // Les plus demandés d'abord, trois à la fois ; et l'on relit de temps en temps ceux qui attendent.
    return demandes.isEmpty ? Array(ceuxLa.prefix(3)) : Array(demandes.prefix(3))
  }

  /// Ce que la mémoire en a. Ne recule jamais : un point sûr en chasse un moyen, le carreau reste lu. Vrai si l'endroit vient de l'être en entier.
  mutating func recevoir(_ cle: String, _ l: LuDeLEndroit, t: Double) -> Bool {
    let deja = lus[cle]
    lus[cle] = deja.map { d in d.tout > l.tout ? d : l } ?? l
    guard var m = montre, m.fin == nil, m.endroit.cle == cle else { return false }
    if l.tout > (deja?.tout ?? 0) + 0.02 { m.progresA = t }
    if l.tout >= Self.LU {
      m.fin = t
      m.bien = true
      noter(m, t, "lu")
      clore(m, t)
    }
    montre = m
    return m.bien && m.fin == t
  }

  private mutating func clore(_ m: Montre, _ t: Double) {
    faits.append(m.endroit)
    if m.bien {
      reussis += 1
      refus = 0
      libreA = t + Self.SORTIE + Self.REPOS
      libreTrou = libreA
    } else {
      if m.endroit.rang == .trou { passage = true }
      refus += 1
      libreA = t + (refus >= 2 ? Self.REPOS_LONG : Self.REPOS_REFUS)
      libreTrou = t + Self.REPOS_REFUS
      if refus >= 2 { refus = 0 }
    }
  }

  func dessin(_ t: Double, calme: Bool) -> Dessin? {
    guard let m = montre else { return nil }
    let entree = AllumageDuScan.doux((t - m.a) / Self.ENTREE)
    let sortie = m.fin.map { AllumageDuScan.doux((t - $0) / Self.SORTIE) } ?? 0
    guard sortie < 1 else { return nil }
    let l = lus[m.endroit.cle] ?? LuDeLEndroit(tout: 0, colonnes: m.endroit.pans.map { [Float](repeating: 0, count: $0.nu) })
    return Dessin(endroit: m.endroit, lu: l, force: entree * (1 - sortie), ecart: calme ? 0 : 0.06 * (1 - entree), fini: m.bien && m.fin != nil)
  }
}

// MARK: - De quel côté

/// Hors de l'image : une lueur au bord, et deux chevrons, du côté où tourner.
struct LueurDuBord {
  /// Au bord même de l'écran.
  let bord: SIMD2<Float>
  /// Les chevrons, à l'intérieur, hors des boutons et de la phrase d'Apple.
  let chevron: SIMD2<Float>
  /// Où pointent les chevrons ; zéro : à droite, dans le sens de l'écran.
  let angle: Float

  init(vers p: SIMD3<Float>, oeil: OeilDuScan, haut: Float, bas: Float) {
    let milieu = SIMD2<Float>(oeil.largeur / 2, oeil.hauteur / 2)
    var d = oeil.direction(p)
    let l = max(1e-4, (d * d).sum().squareRoot())
    d = d / l
    func atteint(_ x0: Float, _ y0: Float, _ x1: Float, _ y1: Float) -> SIMD2<Float> {
      var k = Float.infinity
      if d.x > 1e-4 { k = min(k, (x1 - milieu.x) / d.x) }
      if d.x < -1e-4 { k = min(k, (x0 - milieu.x) / d.x) }
      if d.y > 1e-4 { k = min(k, (y1 - milieu.y) / d.y) }
      if d.y < -1e-4 { k = min(k, (y0 - milieu.y) / d.y) }
      return milieu + d * k
    }
    bord = atteint(0, 0, oeil.largeur, oeil.hauteur)
    chevron = atteint(44, haut, oeil.largeur - 44, bas)
    angle = atan2(d.y, d.x)
  }
}
