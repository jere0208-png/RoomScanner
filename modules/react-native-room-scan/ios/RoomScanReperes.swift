import Foundation
import simd

/**
 CHAQUE SCAN A SON MONDE. « Scanner une autre pièce » ouvre une session neuve :
 son origine est là où l'on se tenait en l'ouvrant. Apple le dit (WWDC23,
 10192) : « Each scan has a different coordinate system ».

 On comparait pourtant le maillage de la DERNIÈRE pièce aux fenêtres et aux
 plafonds de TOUTES. Deux chambres balayées en partant face à la fenêtre se
 superposent alors : le coffre de la seconde se posait sur la première.

 Ici, un maillage ne se lit qu'avec les murs et les baies du passage qui l'a
 vu, dans SON repère. Ce qui en sort (des écarts à la baie) n'a plus de
 repère, et suit la baie dans le plan livré. Le plafond et le chemin, eux, s'y
 déplacent. Quand on ne sait pas où un passage est posé, on ne lit rien, et le
 compte le dit.

 Sans ARKit, exprès : déroulé sur Linux par `tools/essais-swift`.
 */
enum Reperes {

  struct Surface {
    let id: String
    let boite: LectureDuRelief.Boite

    var centre: SIMD3<Float> {
      let c = boite.transform.columns.3
      return SIMD3<Float>(c.x, c.y, c.z)
    }
    /// La direction de sa largeur, à plat ; `nil` si elle n'en a pas.
    var axe: SIMD2<Float>? {
      let a = SIMD2<Float>(boite.transform.columns.0.x, boite.transform.columns.0.z)
      let l = (a.x * a.x + a.y * a.y).squareRoot()
      return l > 1e-4 ? a / l : nil
    }
    var largeur: Float { boite.dimensions.x }
    var hauteur: Float { boite.dimensions.y }
  }

  /// Un passage assemblé, tel que la session numéro `repere` l'a vu.
  struct Passage {
    let repere: Int
    let murs: [Surface]
    let baies: [Surface]
    let meubles: [LectureDuRelief.Boite]
  }

  /// Ce qu'on a lu du maillage d'une session : gardé pour les livraisons suivantes.
  struct Lecture {
    var dessus: [String: [String: Any]] = [:]
    var tableaux: [String: [String: Any]] = [:]
    /// Les points au haut de chaque baie, et si on l'a regardée (voir `RoomScanAbords.swift`).
    var abords: [String: [String: Any]] = [:]
    /// Ce qui se tient devant chaque mur : de quoi y lire un retour de placo.
    var devants: [String: [String: Any]] = [:]
    /// Le dessus des murs arrêtés trop bas, par identifiant de mur.
    var dessusDesMurs: [String: [String: Any]] = [:]
    /// La carte du plafond, dans le repère de la session (voir `RoomScanMaillage.volume`).
    var volume: [String: Any]?
  }

  // MARK: - Où un passage est posé dans le plan livré

  /// Une rotation autour de la verticale, puis un déplacement.
  struct Pose {
    var c: Float = 1
    var s: Float = 0
    var t = SIMD3<Float>(0, 0, 0)

    var estIdentite: Bool { abs(s) < 1e-4 && c > 0 && simd_length(t) < 1e-3 }
    func placer(_ p: SIMD3<Float>) -> SIMD3<Float> {
      SIMD3<Float>(c * p.x - s * p.z, p.y, s * p.x + c * p.z) + t
    }
    func reprendre(_ q: SIMD3<Float>) -> SIMD3<Float> {
      let p = q - t
      return SIMD3<Float>(c * p.x + s * p.z, p.y, c * p.z - s * p.x)
    }
    func tourner(_ a: SIMD2<Float>) -> SIMD2<Float> { SIMD2<Float>(c * a.x - s * a.y, s * a.x + c * a.y) }
  }

  /// La part (en longueur) des murs du passage qu'on retrouve au plan, posés ainsi.
  private static func accord(_ pose: Pose, _ murs: [Surface], _ livres: [Surface]) -> Float {
    var total: Float = 0
    var retrouves: Float = 0
    for m in murs {
      guard let brut = m.axe else { continue }
      total += m.largeur
      let axe = pose.tourner(brut)
      let c = pose.placer(m.centre)
      if livres.contains(where: { longe($0, centre: c, axe: axe, largeur: m.largeur, ecart: 0.15, part: 0.7) }) {
        retrouves += m.largeur
      }
    }
    return total > 0 ? retrouves / total : 0
  }

  /// Une surface de même direction, à `ecart` près sur le côté, qui en recouvre `part`.
  private static func longe(
    _ s: Surface, centre c: SIMD3<Float>, axe: SIMD2<Float>, largeur: Float, ecart: Float, part: Float
  ) -> Bool {
    guard let a = s.axe, abs(a.x * axe.x + a.y * axe.y) > 0.985 else { return false }
    let dx = c.x - s.centre.x
    let dz = c.z - s.centre.z
    guard abs(dz * a.x - dx * a.y) <= ecart else { return false }
    let u = dx * a.x + dz * a.y
    let commun = min(u + largeur / 2, s.largeur / 2) - max(u - largeur / 2, -s.largeur / 2)
    return commun >= part * min(largeur, s.largeur)
  }

  /**
   OÙ CE PASSAGE A ÉTÉ POSÉ. Rien ne dit qu'Apple déplace les pièces en les
   réunissant ; rien ne dit le contraire. On essaie « pas bougé », puis le
   déplacement que raconte chaque mur gardant son identifiant, et l'on ne
   croit que celui où six dixièmes des murs se retrouvent. Sinon `nil`.
   */
  static func pose(_ murs: [Surface], dans livres: [Surface]) -> Pose? {
    var meilleure = Pose()
    var score = accord(meilleure, murs, livres)
    let parId = Dictionary(livres.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
    for m in murs {
      guard let l = parId[m.id], let a = m.axe, let b0 = l.axe else { continue }
      for b in [b0, -b0] {
        var p = Pose()
        p.c = a.x * b.x + a.y * b.y
        p.s = a.x * b.y - a.y * b.x
        p.t = l.centre - p.placer(m.centre)
        let n = accord(p, murs, livres)
        // À égalité, « pas bougé » l'emporte.
        if n > score + 0.05 {
          score = n
          meilleure = p
        }
      }
    }
    return score >= 0.6 ? meilleure : nil
  }

  /// Les poses des passages, dans leur ordre ; `nil` : on ne sait pas.
  static func poses(_ passages: [Passage], dans murs: [Surface]) -> [Pose?] {
    passages.map { pose($0.murs, dans: murs) }
  }

  /// Un passage dont on sait où il est au plan, et l'emprise de ses murs dans SON repère.
  struct Place {
    let repere: Int
    let pose: Pose
    let bas: SIMD2<Float>
    let haut: SIMD2<Float>

    /// Le point du plan, ramené chez lui ; `nil` s'il tombe hors de ses murs.
    func chezLui(_ q: SIMD3<Float>) -> SIMD3<Float>? {
      let p = pose.reprendre(q)
      return p.x >= bas.x && p.x <= haut.x && p.z >= bas.y && p.z <= haut.y ? p : nil
    }
  }

  static func placer(_ passages: [Passage], dans murs: [Surface]) -> [Place] {
    zip(passages, poses(passages, dans: murs)).compactMap { p, q in
      guard let q = q, let e = emprise(p.murs) else { return nil }
      return Place(repere: p.repere, pose: q, bas: e.bas, haut: e.haut)
    }
  }

  /// Le rectangle des murs, dix centimètres de plus.
  static func emprise(_ murs: [Surface]) -> (bas: SIMD2<Float>, haut: SIMD2<Float>)? {
    var bas = SIMD2<Float>(repeating: .greatestFiniteMagnitude)
    var haut = -bas
    for m in murs {
      guard let a = m.axe else { continue }
      for s in [-m.largeur / 2, m.largeur / 2] {
        let e = SIMD2<Float>(m.centre.x + a.x * s, m.centre.z + a.y * s)
        bas = SIMD2<Float>(min(bas.x, e.x), min(bas.y, e.y))
        haut = SIMD2<Float>(max(haut.x, e.x), max(haut.y, e.y))
      }
    }
    return bas.x < haut.x && bas.y < haut.y ? (bas - 0.1, haut + 0.1) : nil
  }

  // MARK: - La couleur du sol et le nord

  /**
   LES CASES DE COULEUR DU SOL, DANS LE REPÈRE DU PLAN. On ne gardait que
   celles de la dernière pièce, dans son repère à elle, et tout le logement
   prenait sa couleur. Un seul scan, pas bougé : ses cases partent telles
   quelles. Deux pièces qui réclament la même case : aucune ne l'a.
   */
  static func sol(
    _ cases: [Int: [Int64: [SIMD3<Float>]]], places: [Place], cote: Float
  ) -> [Int64: [SIMD3<Float>]] {
    guard let une = places.first else { return [:] }
    if places.allSatisfy({ $0.repere == une.repere && $0.pose.estIdentite }) { return cases[une.repere] ?? [:] }
    var out: [Int64: [SIMD3<Float>]] = [:]
    var disputees = Set<Int64>()
    var a: [Int64: Int] = [:]
    for p in places {
      guard let siennes = cases[p.repere], !siennes.isEmpty else { continue }
      let coins = [p.bas.x, p.haut.x].flatMap { x in [p.bas.y, p.haut.y].map { p.pose.placer(SIMD3<Float>(x, 0, $0)) } }
      let xs = coins.map { $0.x }
      let zs = coins.map { $0.z }
      guard let x0 = xs.min(), let x1 = xs.max(), let z0 = zs.min(), let z1 = zs.max(),
            x1 - x0 < 60, z1 - z0 < 60, abs(x0) < 1_000, abs(z0) < 1_000 else { continue }
      for i in Int((x0 / cote).rounded(.down))...Int((x1 / cote).rounded(.down)) {
        for j in Int((z0 / cote).rounded(.down))...Int((z1 / cote).rounded(.down)) {
          let q = SIMD3<Float>((Float(i) + 0.5) * cote, 0, (Float(j) + 0.5) * cote)
          guard let l = p.chezLui(q),
                let lot = siennes[cle(Int((l.x / cote).rounded(.down)), Int((l.z / cote).rounded(.down)))] else { continue }
          let k = cle(i, j)
          if let autre = a[k], autre != p.repere { disputees.insert(k) }
          a[k] = p.repere
          out[k] = lot
        }
      }
    }
    for k in disputees { out[k] = nil }
    return out
  }

  static func cle(_ i: Int, _ j: Int) -> Int64 { (Int64(i) << 32) | Int64(UInt32(bitPattern: Int32(j))) }

  /// Les caps relevés pendant une session : une somme de directions.
  struct Cap {
    var x = 0.0
    var y = 0.0
    var n = 0

    /// `boussole` : le cap du téléphone (degrés) ; `fx`, `fz` : sa visée, à plat, dans le monde du scan.
    mutating func ajouter(boussole: Double, fx: Double, fz: Double) {
      // 0° = axe −Z, sens horaire, comme une boussole.
      let ecart = boussole * .pi / 180 - atan2(fx, -fz)
      x += cos(ecart)
      y += sin(ecart)
      n += 1
    }
  }
  /// En dessous, on préfère ne rien affirmer.
  static let CAPS_MIN = 4

  /**
   LE CAP DE L'AXE −Z DU PLAN, en degrés horaires depuis le nord. Chaque scan
   a mesuré celui de SON monde : tourné au plan de `a`, il perd `a`. On rendait
   celui de la dernière pièce pour tout le logement.
   */
  static func nord(_ caps: [Int: Cap], places: [Place]) -> Double? {
    var x = 0.0
    var y = 0.0
    var faits = Set<Int>()
    for p in places where faits.insert(p.repere).inserted {
      guard let c = caps[p.repere], c.n >= CAPS_MIN else { continue }
      let (k, s) = (Double(p.pose.c), Double(p.pose.s))
      x += c.x * k + c.y * s
      y += c.y * k - c.x * s
    }
    guard x * x + y * y > 0.01 else { return nil }
    return (atan2(y, x) * 180 / .pi + 360).truncatingRemainder(dividingBy: 360)
  }

  // MARK: - Lire un maillage avec ses propres murs

  /**
   LE MAILLAGE EST-IL BIEN DANS LE REPÈRE DE CES MURS ? La part des carreaux
   de mur (25 cm) où il passe à moins de douze centimètres. Après un appel,
   ARKit peut repartir d'une autre origine : le maillage d'après ne tombe
   plus sur les murs d'avant.
   */
  static func couverture(_ points: [SIMD3<Float>], _ murs: [Surface]) -> Float {
    let pas: Float = 0.25
    var total = 0
    var couverts = 0
    let saut = max(1, points.count / 150_000)
    for m in murs {
      guard let a = m.axe, m.largeur > 0.5, m.hauteur > 0.5 else { continue }
      let cols = max(1, Int((m.largeur / pas).rounded(.up)))
      let rangs = max(1, Int((m.hauteur / pas).rounded(.up)))
      var vus = [Bool](repeating: false, count: cols * rangs)
      let c = m.centre
      for i in stride(from: 0, to: points.count, by: saut) {
        let p = points[i]
        let dx = p.x - c.x
        let dz = p.z - c.z
        guard abs(dz * a.x - dx * a.y) < 0.12 else { continue }
        let u = dx * a.x + dz * a.y + m.largeur / 2
        let v = p.y - c.y + m.hauteur / 2
        guard u >= 0, u < m.largeur, v >= 0, v < m.hauteur else { continue }
        vus[min(rangs - 1, Int(v / pas)) * cols + min(cols - 1, Int(u / pas))] = true
      }
      total += vus.count
      couverts += vus.reduce(0) { $1 ? $0 + 1 : $0 }
    }
    return total > 0 ? Float(couverts) / Float(total) : 0
  }

  /// Sous un cinquième des murs, ce maillage est celui d'un autre endroit.
  static let COUVERTURE_MIN: Float = 0.2

  /**
   CE QUE LE MAILLAGE D'UNE SESSION DIT DE SES PROPRES PASSAGES. `bons` : ceux
   qu'il recouvre. Le doute ne se pose que s'il y en a plusieurs (une pause,
   un appel) : un scan d'un trait est forcément dans son repère. Sans
   maillage, la profondeur en juge : tout écarter faisait taire les deux.
   `memoire` : la profondeur de la session (voir `MemoireDeProfondeur`).
   */
  static func lire(
    repere: Int, passages: [Passage], sommets: [SIMD3<Float>], surface: [SIMD3<Float>],
    profondeur: [SIMD3<Float>] = [], memoire: MemoireDeProfondeur = MemoireDeProfondeur(),
    volume: [String: Any]?, trajet: [Float]
  ) -> (lecture: Lecture, bons: [Passage], decales: Int, recouvre: Int) {
    let siens = passages.filter { $0.repere == repere }
    let parts = siens.map { couverture(surface.isEmpty ? profondeur : surface, $0.murs) }
    let bons = zip(siens, parts).filter { siens.count == 1 || $0.1 >= COUVERTURE_MIN }.map { $0.0 }
    var lecture = Lecture()
    let baies = bons.flatMap { $0.baies }.map {
      RoomScanMaillage.Baie(id: $0.id, transform: $0.boite.transform, largeur: $0.largeur, hauteur: $0.hauteur)
    }
    lecture.dessus = RoomScanMaillage.profilsAuDessus(sommets: sommets, baies: baies, trajet: trajet)
    lecture.tableaux = RoomScanMaillage.profilsDesTableaux(sommets: sommets, baies: baies, trajet: trajet)
    for b in bons.flatMap({ $0.baies }) {
      if let a = memoire.auHaut(b.boite, sommets: sommets, trajet: trajet) { lecture.abords[b.id] = a }
    }
    let toutes = bons.flatMap { $0.baies }.map { $0.boite }
    let meubles = bons.flatMap { $0.meubles }
    for m in bons.flatMap({ $0.murs }) where lecture.devants[m.id] == nil {
      if let d = memoire.devant(m.boite, baies: toutes, meubles: meubles, trajet: trajet) { lecture.devants[m.id] = d }
    }
    // Les murs arrêtés trop bas, ou menés trop haut, d'abord ; puis les autres, si quelque chose pend devant leur haut.
    let murs = bons.flatMap { $0.murs }
    let malHauts = MemoireDeProfondeur.malHauts(murs)
    let connus = Set(malHauts.map { $0.id })
    for m in malHauts + murs.filter({ !connus.contains($0.id) }) where lecture.dessusDesMurs[m.id] == nil {
      guard lecture.dessusDesMurs.count < MemoireDeProfondeur.MURS_RELUS else { break }
      if let d = memoire.auDessus(m.boite, tropBas: connus.contains(m.id), trajet: trajet) { lecture.dessusDesMurs[m.id] = d }
    }
    lecture.volume = bons.isEmpty ? nil : volume
    return (lecture, bons, siens.count - bons.count, Int(((parts.min() ?? 0) * 100).rounded()))
  }

  // MARK: - Livrer, dans le repère du plan

  struct Livraison {
    var dessus: [String: [String: Any]] = [:]
    var tableaux: [String: [String: Any]] = [:]
    var abords: [String: [String: Any]] = [:]
    /// Le devant de chaque mur, et où ce mur est au plan (absent si on ne le sait pas).
    var devants: [[String: Any]] = []
    /// De même, au-dessus des murs arrêtés trop bas.
    var dessusDesMurs: [[String: Any]] = []
    var volume: [String: Any]?
    var poses: [Int: Pose] = [:]
    /// Les passages dont on ne sait pas où ils sont posés : rien n'en est lu au plan.
    var sansPlace = 0
  }

  static func livrer(
    passages: [Passage], lectures: [Int: Lecture], murs: [Surface], baies: [Surface]
  ) -> Livraison {
    var out = Livraison()
    let poses = poses(passages, dans: murs)
    for (p, q) in zip(passages, poses) {
      if let q = q { out.poses[p.repere] = out.poses[p.repere] ?? q } else { out.sansPlace += 1 }
    }
    var lus = Set<String>()
    for (p, q) in zip(passages, poses) {
      for m in p.murs {
        guard let lecture = lectures[p.repere], lus.insert("\(p.repere) \(m.id)").inserted else { continue }
        func situer(_ d: [String: Any]) -> [String: Any] {
          var ici = d
          ici["id"] = m.id
          if let q = q, let a = m.axe {
            let (c, u) = (q.placer(m.centre), q.tourner(a))
            ici["place"] = [c.x, c.z, u.x, u.y].map { Double($0) }
          }
          return ici
        }
        if let d = lecture.devants[m.id] { out.devants.append(situer(d)) }
        if let d = lecture.dessusDesMurs[m.id] { out.dessusDesMurs.append(situer(d)) }
      }
    }
    let connues = Set(passages.flatMap { $0.baies.map { $0.id } })
    for b in baies {
      var meilleur = -1
      var meilleurT = -1
      var meilleurA = -1
      for (p, q) in zip(passages, poses) {
        guard let lecture = lectures[p.repere] else { continue }
        for sienne in p.baies {
          let memeId = sienne.id == b.id
          // Une baie qui a gardé son identifiant n'emprunte le profil d'aucune autre.
          guard memeId || (!connues.contains(b.id) && q.map({ meme(sienne, b, $0) }) == true) else { continue }
          // L'identifiant d'abord ; sinon, celle que le maillage a le mieux vue.
          let bonus = memeId ? 1_000_000 : 0
          if let profil = lecture.dessus[sienne.id] {
            let poids = bonus + somme(profil["nombres"])
            if poids > meilleur {
              meilleur = poids
              out.dessus[b.id] = profil
            }
          }
          if let a = lecture.abords[sienne.id] {
            let poids = bonus + ((a["profondeur"] as? [Int])?.count ?? 0)
            if poids > meilleurA {
              meilleurA = poids
              out.abords[b.id] = a
            }
          }
          if let profil = lecture.tableaux[sienne.id], let q = q, let a = sienne.axe, let l = b.axe {
            let poids = bonus + somme(profil["nombresGauche"]) + somme(profil["nombresDroite"])
            if poids > meilleurT {
              meilleurT = poids
              let t = q.tourner(a)
              out.tableaux[b.id] = t.x * l.x + t.y * l.y >= 0 ? profil : retourner(profil)
            }
          }
        }
      }
    }
    out.volume = plafonds(passages: passages, poses: poses, lectures: lectures)
    return out
  }

  private static func somme(_ v: Any?) -> Int { (v as? [Int])?.reduce(0, +) ?? 0 }

  private static func meme(_ a: Surface, _ b: Surface, _ pose: Pose) -> Bool {
    guard let axe = a.axe else { return false }
    let c = pose.placer(a.centre)
    guard abs(c.y - b.centre.y) < 0.4 else { return false }
    return longe(b, centre: c, axe: pose.tourner(axe), largeur: a.largeur, ecart: 0.25, part: 0.5)
  }

  /// La baie livrée court dans l'autre sens : sa gauche est la droite du passage.
  private static func retourner(_ p: [String: Any]) -> [String: Any] {
    var out = p
    out["gauche"] = p["droite"]
    out["droite"] = p["gauche"]
    out["nombresGauche"] = p["nombresDroite"]
    out["nombresDroite"] = p["nombresGauche"]
    return out
  }

  /**
   LES CARTES DU PLAFOND, RÉUNIES DANS LE REPÈRE DU PLAN — une par session,
   chacune limitée à l'emprise de ses murs. Une seule session, pas bougée :
   sa carte part telle quelle.
   */
  private static func plafonds(passages: [Passage], poses: [Pose?], lectures: [Int: Lecture]) -> [String: Any]? {
    struct Carte {
      let pose: Pose
      let sol: Float, pas: Float, minX: Float, minZ: Float
      let cols: Int, rows: Int
      let h: [Int]
      var bas: SIMD2<Float>, haut: SIMD2<Float>
    }
    let reperes = Set(passages.map { $0.repere })
    if reperes.count == 1, let r = reperes.first, let v = lectures[r]?.volume,
       poses.contains(where: { $0?.estIdentite == true }) {
      return v
    }
    var cartes: [Carte] = []
    for (p, q) in zip(passages, poses) {
      guard let q = q, let v = lectures[p.repere]?.volume, let sol = v["sol"] as? Float,
            let pas = v["pas"] as? Float, let x = v["minX"] as? Float, let z = v["minZ"] as? Float,
            let cols = v["cols"] as? Int, let rows = v["rows"] as? Int, let h = v["plafond"] as? [Int],
            h.count == cols * rows, let e = emprise(p.murs) else { continue }
      cartes.append(Carte(pose: q, sol: sol, pas: pas, minX: x, minZ: z, cols: cols, rows: rows, h: h,
                          bas: e.bas, haut: e.haut))
    }
    guard let une = cartes.first else { return nil }
    var bas = SIMD2<Float>(repeating: .greatestFiniteMagnitude)
    var haut = -bas
    for k in cartes {
      for x in [k.bas.x, k.haut.x] {
        for z in [k.bas.y, k.haut.y] {
          let p = k.pose.placer(SIMD3<Float>(x, 0, z))
          bas = SIMD2<Float>(min(bas.x, p.x), min(bas.y, p.z))
          haut = SIMD2<Float>(max(haut.x, p.x), max(haut.y, p.z))
        }
      }
    }
    let pas = une.pas
    guard pas > 0, (haut.x - bas.x).isFinite, haut.x - bas.x < 200, haut.y - bas.y < 200 else { return nil }
    let cols = Int(((haut.x - bas.x) / pas).rounded(.up))
    let rows = Int(((haut.y - bas.y) / pas).rounded(.up))
    guard cols > 0, rows > 0, cols * rows <= 60_000 else { return nil }
    var h = [Int](repeating: 0, count: cols * rows)
    for r in 0..<rows {
      for c in 0..<cols {
        let q = SIMD3<Float>(bas.x + (Float(c) + 0.5) * pas, 0, bas.y + (Float(r) + 0.5) * pas)
        for k in cartes {
          let p = k.pose.reprendre(q)
          guard p.x >= k.bas.x, p.x <= k.haut.x, p.z >= k.bas.y, p.z <= k.haut.y else { continue }
          let i = Int(((p.x - k.minX) / k.pas).rounded(.down))
          let j = Int(((p.z - k.minZ) / k.pas).rounded(.down))
          guard i >= 0, i < k.cols, j >= 0, j < k.rows, k.h[j * k.cols + i] > 0 else { continue }
          let v = k.h[j * k.cols + i]
          let deja = h[r * cols + c]
          // Deux pièces l'une sur l'autre, deux hauteurs : on n'en croit aucune.
          if deja == 0 { h[r * cols + c] = v } else if abs(deja - v) > 5 {
            h[r * cols + c] = 0
            break
          }
        }
      }
    }
    return [
      "sol": une.sol + une.pose.t.y, "pas": pas, "minX": bas.x, "minZ": bas.y,
      "cols": cols, "rows": rows, "plafond": h,
    ]
  }

  // MARK: - Le chemin de la caméra

  /// À partir du rang `debut` du chemin, on est dans la session `repere`.
  struct Coupe {
    let debut: Int
    let repere: Int
  }

  /// La part du chemin faite dans cette session.
  static func chemin(_ trajet: [Float], _ coupes: [Coupe], repere: Int) -> [Float] {
    var out: [Float] = []
    for (i, k) in coupes.enumerated() where k.repere == repere {
      let fin = i + 1 < coupes.count ? coupes[i + 1].debut : trajet.count
      if k.debut < fin, fin <= trajet.count { out.append(contentsOf: trajet[k.debut..<fin]) }
    }
    return out
  }

  /**
   LE CHEMIN, DANS LE REPÈRE DU PLAN : c'est lui qui dit quelles pièces on a
   vraiment traversées. Même longueur, même ordre : le JavaScript retient à
   quel rang il en était.
   */
  static func placerLeChemin(_ trajet: [Float], _ coupes: [Coupe], _ poses: [Int: Pose]) -> [Float] {
    var out = trajet
    for (i, k) in coupes.enumerated() {
      guard let pose = poses[k.repere], !pose.estIdentite else { continue }
      let fin = min(trajet.count, i + 1 < coupes.count ? coupes[i + 1].debut : trajet.count)
      var j = k.debut
      while j + 1 < fin {
        let p = pose.placer(SIMD3<Float>(trajet[j], 0, trajet[j + 1]))
        out[j] = p.x
        out[j + 1] = p.z
        j += 2
      }
    }
    return out
  }

  /// Le même mur vu à deux passages ne se compte qu'une fois.
  static func sansDoublons(_ s: [Surface]) -> [LectureDuRelief.Boite] {
    var gardes: [Surface] = []
    for x in s.sorted(by: { $0.largeur > $1.largeur }) {
      guard let a = x.axe else { continue }
      if gardes.contains(where: {
        abs($0.centre.y - x.centre.y) < 0.4 && longe($0, centre: x.centre, axe: a, largeur: x.largeur, ecart: 0.15, part: 0.7)
      }) { continue }
      gardes.append(x)
    }
    return gardes.map { $0.boite }
  }

  // MARK: - Quels passages se gardent, quand l'iPhone refuse de les réunir

  /// Un passage, ses murs, ses sols à plat, et le trait dont il est (voir `RoomScanManager.trait`).
  struct Releve {
    let repere: Int
    let trait: Int
    let murs: [Surface]
    let sols: [[SIMD2<Float>]]
    /// Portes, fenêtres, passages, sans les distinguer : RoomPlan prend la même baie pour l'une ou l'autre selon l'heure.
    var baies: [Surface] = []
  }

  /// Un mur est dans le sol de l'autre passé trente-cinq centimètres de son bord : plus près, c'est une pause qui a glissé.
  private static let BORD: Float = 0.35
  private static let DEDANS: Float = 0.04
  /// Un mur et demi : assez pour dire qu'on se tient au même endroit.
  private static let COMMUN: Float = 1.5

  /**
   LES PASSAGES QUI SE SUPERPOSENT À COUP SÛR, par leur rang. D'un seul repère et
   d'un seul trait, jamais bout à bout : ceux où l'on a vu le plus de murs, le
   même mur vu deux fois ne comptant qu'une.

   ARKit interrompu (un appel, l'app mise de côté) repart d'où il croit être,
   sous le même numéro : la pièce se reposait en travers d'elle-même, ou juste à
   côté, murs en double. D'un trait à l'autre, on ne garde donc rien. Et dans le
   même trait, il faut le prouver : des murs communs, et aucun en travers du sol
   de l'autre. Un mur en double est pire qu'un passage qu'on dit manquant.
   */
  static func ensemble(_ r: [Releve]) -> [Int] {
    func metres(_ m: [Surface]) -> Float { sansDoublons(m).reduce(0) { $0 + $1.dimensions.x } }
    let complets = r.map { metres($0.murs) }
    var choisis: (rangs: [Int], metres: Float) = ([], -1)
    for k in r.indices where !r[..<k].contains(where: { $0.repere == r[k].repere && $0.trait == r[k].trait }) {
      var gardes: [Int] = []
      var restent = r.indices.filter { r[$0].repere == r[k].repere && r[$0].trait == r[k].trait }.sorted { (complets[$0], $1) > (complets[$1], $0) }
      // Le petit couloir relie deux grandes pièces qui ne se touchent pas : chacune se réessaie tant qu'il en entre une.
      while let p = restent.firstIndex(where: { i in
        gardes.allSatisfy { traverse(r[i], r[$0]) <= DEDANS && traverse(r[$0], r[i]) <= DEDANS }
          && (gardes.isEmpty || gardes.contains { commun(r[i].murs, r[$0].murs) >= COMMUN })
      }) { gardes.append(restent.remove(at: p)) }
      let total = metres(gardes.flatMap { r[$0].murs })
      if total > choisis.metres { choisis = (gardes.sorted(), total) }
    }
    return choisis.rangs
  }

  /// Ce qu'on peut dire, sans se tromper, des passages écartés.
  enum Absence: String { case piece, peutEtre, partie }

  /**
   QUE MANQUE-T-IL AU PLAN ? Un passage écarté est parfois la pièce suivante,
   parfois un bout de celle-ci, parfois la même pièce vue une seconde fois : rien
   ne manque alors. « Une pièce » se dit d'un tour de murs fermé qu'aucune
   pièce gardée ne rappelle ; s'il en rappelle une, « peut-être ». `rates` :
   passages que l'iPhone n'a pas su assembler, et dont on ne sait rien.
   */
  static func absence(_ ecartes: [Releve], _ gardes: [Releve], rates: Int) -> Absence {
    let plan = gardes.flatMap { $0.murs }
    guard rates == 0, !ecartes.isEmpty, ferme(plan) else { return .partie }
    if ecartes.contains(where: { rappelle($0.murs, plan) }) { return .peutEtre }
    return ecartes.count == 1 && ferme(ecartes[0].murs) ? .piece : .partie
  }

  /// Un tour complet : chaque bout de mur en touche un autre.
  private static func ferme(_ murs: [Surface]) -> Bool {
    let m = murs.filter { $0.axe != nil }
    return m.count >= 3 && m.indices.allSatisfy { i in
      [Float(-0.5), 0.5].allSatisfy { k in
        let p = SIMD2<Float>(m[i].centre.x, m[i].centre.z) + m[i].axe! * (m[i].largeur * k)
        return m.indices.contains { j in
          guard j != i, let v = m[j].axe else { return false }
          let d = p - SIMD2<Float>(m[j].centre.x, m[j].centre.z)
          let u = max(-m[j].largeur / 2, min(m[j].largeur / 2, (d * v).sum()))
          let r = d - v * u
          return (r * r).sum().squareRoot() < 0.3
        }
      }
    }
  }

  /**
   Ces murs ont-ils les longueurs d'une pièce du plan ? On ne sait plus où il
   étaient : seules les longueurs se comparent, à un mur ou à l'écart entre deux
   murs parallèles, car une façade longe souvent plusieurs pièces.
   */
  private static func rappelle(_ murs: [Surface], _ plan: [Surface]) -> Bool {
    var longueurs = plan.map { $0.largeur }
    for i in plan.indices {
      for j in plan.indices where j > i {
        guard let u = plan[i].axe, let v = plan[j].axe, abs(u.x * v.x + u.y * v.y) > 0.995 else { continue }
        longueurs.append(abs((plan[j].centre.x - plan[i].centre.x) * u.y - (plan[j].centre.z - plan[i].centre.z) * u.x))
      }
    }
    let tout = murs.reduce(Float(0)) { $0 + $1.largeur }
    let connus = murs.filter { m in longueurs.contains { abs($0 - m.largeur) < 0.12 } }.reduce(Float(0)) { $0 + $1.largeur }
    return connus >= 0.4 * tout
  }

  // MARK: - Quand l'iPhone les a réunis, après une interruption

  /// ARKit a-t-il été interrompu entre deux de ces passages ? Le même monde, et pourtant pas le même trait.
  static func interrompu(_ m: [(repere: Int, trait: Int)]) -> Bool {
    m.contains { a in m.contains { $0.repere == a.repere && $0.trait != a.trait } }
  }

  /**
   CE QUI CLOCHE DANS UNE RÉUNION, ou rien. Apple dit que des passages coupés
   par un appel n'ont pas le même monde, et les réunit pourtant : une pièce
   pouvait se poser en travers d'une autre. On cherche le défaut, pas la preuve :
   la chambre au bout d'un couloir non scanné ne touche rien, et elle est juste.

   `memeOrigine` : des scans raccordés, sans coupure. Quelques degrés de travers
   y sont la dérive d'ARKit, et le plan la reprend (`geometry/passagesRecales`).
   Le banc refait cette relecture dans `tools/epreuves/relecture.ts`.
   */
  static func defaut(_ r: [Releve], memeOrigine: Bool = false) -> String? {
    let droit = memeOrigine ? DROIT_MEME_ORIGINE : DROIT
    func etage(_ a: Releve) -> Float { a.murs.reduce(0) { $0 + $1.centre.y } / Float(max(1, a.murs.count)) }
    for i in r.indices {
      for j in r.indices where j > i && abs(etage(r[i]) - etage(r[j])) < 1.2 {
        let (a, b) = (r[i], r[j])
        if traverse(a, b) > DEDANS || traverse(b, a) > DEDANS { return "travers" }
        if deBiais(a.murs, b.murs, droit) { return "biais" }
        if max(recouvre(a, b), recouvre(b, a)) > 0.15, commun(a.murs, b.murs, droit) < COMMUN { return "recouvre" }
      }
    }
    return nil
  }

  /**
   CE SCAN EST-IL D'UN AUTRE ÉTAGE ? « Scanner une autre pièce » au pied de
   l'escalier, puis on monte : la chambre s'écrasait sur le séjour, juste
   dessous. Les marches et le demi-niveau restent réunis, sauf si une pièce est
   au-dessus de l'autre. On compare les sols : un plafond haut ne trompe pas.
   */
  static func autreEtage(_ neufs: [Releve], _ livres: [Releve]) -> Bool {
    /// La part des murs de `a` qui partent à moins de `ecart` de ce sol. Un bout de mur vu en haut des marches n'est pas un étage.
    func pres(_ a: Releve, _ sol: Float, _ ecart: Float) -> Bool {
      let tout = a.murs.reduce(Float(0)) { $0 + $1.largeur }
      return a.murs.reduce(Float(0)) { $0 + (abs(pied($1) - sol) < ecart ? $1.largeur : 0) } >= 0.25 * tout
    }
    return neufs.contains { b in
      let pieds = b.murs.map(pied).sorted()
      guard !pieds.isEmpty else { return false }
      let sol = pieds[pieds.count / 2]
      return livres.contains { a in
        guard !a.murs.isEmpty else { return false }
        return !pres(a, sol, ETAGE) || (!pres(a, sol, DEMI) && max(recouvre(a, b), recouvre(b, a)) > 0.15)
      }
    }
  }
  private static func pied(_ m: Surface) -> Float { m.centre.y - m.hauteur / 2 }
  /// D'un sol au sol du dessus, jamais moins ; un demi-niveau fait un mètre vingt à un mètre soixante-quinze.
  private static let ETAGE: Float = 1.9
  private static let DEMI: Float = 1.2
  /// Droit, à trois degrés et demi ; à six, entre deux scans de même origine.
  private static let DROIT: Float = 0.998
  private static let DROIT_MEME_ORIGINE: Float = 0.9945

  /// La même cloison vue deux fois, de travers : trois à seize degrés, là où deux vrais murs sont d'équerre ou parallèles.
  private static func deBiais(_ a: [Surface], _ b: [Surface], _ droit: Float) -> Bool {
    a.contains { m in
      guard let u = m.axe else { return false }
      return b.contains { n in
        guard let v = n.axe, (0.96...droit).contains(abs(u.x * v.x + u.y * v.y)) else { return false }
        let d = SIMD2<Float>(m.centre.x - n.centre.x, m.centre.z - n.centre.z)
        let k = d.x * v.x + d.y * v.y
        return abs(d.y * v.x - d.x * v.y) < BORD
          && min(k + m.largeur / 2, n.largeur / 2) - max(k - m.largeur / 2, -n.largeur / 2) > 0.5
      }
    }
  }

  /// La part du sol de `b` posée sur celui de `a`.
  private static func recouvre(_ a: Releve, _ b: Releve) -> Float {
    let p = b.sols.flatMap { $0 }
    guard let x0 = p.map({ $0.x }).min(), let x1 = p.map({ $0.x }).max(),
          let z0 = p.map({ $0.y }).min(), let z1 = p.map({ $0.y }).max() else { return 0 }
    var (tout, dessus) = (0, 0)
    for i in 0..<24 {
      for j in 0..<24 {
        let q = SIMD2<Float>(x0 + (x1 - x0) * (Float(i) + 0.5) / 24, z0 + (z1 - z0) * (Float(j) + 0.5) / 24)
        guard b.sols.contains(where: { dedans(q, $0) }) else { continue }
        tout += 1
        if a.sols.contains(where: { dedans(q, $0) }) { dessus += 1 }
      }
    }
    return tout > 0 ? Float(dessus) / Float(tout) : 0
  }

  /**
   LÀ OÙ LES DEUX ONT VU LE MÊME MUR, LEURS OUVERTURES DISENT-ELLES LA MÊME
   CHOSE ? Une pièce vue à l'envers, ou la chambre jumelle, a les mêmes murs à
   la bonne place : seules ses portes la trahissent. Pour l'instant, cela ne fait
   que s'écrire au diagnostic.
   */
  static func ouvertures(_ a: Releve, _ b: Releve) -> (memes: Int, contraires: Int) {
    var (memes, contraires) = (0, 0)
    for (x, y) in [(a, b), (b, a)] {
      for o in x.baies {
        guard let v = o.axe else { continue }
        let c = SIMD2<Float>(o.centre.x, o.centre.z)
        // Au bord de ce que l'autre a vu, il a pu la manquer.
        guard y.murs.contains(where: { m in
          guard longe(c, v, m), let u = m.axe else { return false }
          return abs((c.x - m.centre.x) * u.x + (c.y - m.centre.z) * u.y) < m.largeur / 2 - 0.3
        }) else { continue }
        let vue = y.baies.contains {
          let d = SIMD2<Float>($0.centre.x, $0.centre.z) - c
          return (d * d).sum().squareRoot() < BORD && abs($0.largeur - o.largeur) < 0.25
        }
        if vue { memes += 1 } else { contraires += 1 }
      }
    }
    return (memes, contraires)
  }

  /// Un passage face au précédent, pour le diagnostic : des nombres, jamais un mur.
  static func accord(_ a: Releve, _ b: Releve) -> [String: Any] {
    let o = ouvertures(a, b)
    var out: [String: Any] = [
      "coupe": a.repere != b.repere || a.trait != b.trait,
      "commun": (Double(commun(b.murs, a.murs)) * 10).rounded() / 10,
      "travers": Int((max(traverse(a, b), traverse(b, a)) * 100).rounded()),
      "memes": o.memes, "contraires": o.contraires,
    ]
    if let p = porteCommune(a, b) { out["porte"] = [p.long, p.epaisseur] }
    return out
  }

  /// La part des murs de `a` qui passent au milieu du sol de `b`, sans y longer un de ses murs : une cloison revue n'est pas en travers.
  private static func traverse(_ a: Releve, _ b: Releve) -> Float {
    var (tout, dedans) = (0, 0)
    for m in a.murs {
      guard let axe = m.axe else { continue }
      let n = max(1, Int((m.largeur / 0.1).rounded()))
      for i in 0..<n {
        let p = SIMD2<Float>(m.centre.x, m.centre.z) + axe * (((Float(i) + 0.5) / Float(n) - 0.5) * m.largeur)
        tout += 1
        if b.sols.contains(where: { auMilieu(p, $0) }), !b.murs.contains(where: { longe(p, axe, $0) }) { dedans += 1 }
      }
    }
    return tout > 0 ? Float(dedans) / Float(tout) : 0
  }

  /// Ce point d'un mur d'axe `v` est-il sur ce mur-là, dans le même sens ? Un mur qui le coupe ne compte pas.
  private static func longe(_ p: SIMD2<Float>, _ v: SIMD2<Float>, _ m: Surface) -> Bool {
    guard let u = m.axe, abs(u.x * v.x + u.y * v.y) > 0.98 else { return false }
    let d = p - SIMD2<Float>(m.centre.x, m.centre.z)
    return abs(d.y * u.x - d.x * u.y) < BORD && abs(d.x * u.x + d.y * u.y) < m.largeur / 2 + BORD
  }

  private static func dedans(_ p: SIMD2<Float>, _ sol: [SIMD2<Float>]) -> Bool {
    guard sol.count >= 3 else { return false }
    var oui = false
    for i in sol.indices {
      let (a, b) = (sol[i], sol[(i + 1) % sol.count])
      if (a.y > p.y) != (b.y > p.y), p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x { oui.toggle() }
    }
    return oui
  }

  private static func auMilieu(_ p: SIMD2<Float>, _ sol: [SIMD2<Float>]) -> Bool {
    guard dedans(p, sol) else { return false }
    for i in sol.indices {
      let (a, b) = (sol[i], sol[(i + 1) % sol.count])
      let v = b - a
      let k = max(0, min(1, ((p - a) * v).sum() / max(1e-6, (v * v).sum())))
      let d = p - a - v * k
      if (d * d).sum() < BORD * BORD { return false }
    }
    return true
  }

  /// Combien de mètres des murs de `a` longent un mur de `b`, à trente centimètres et trois degrés : de biais, c'est ARKit qui a tourné, et la cloison se verrait deux fois.
  private static func commun(_ a: [Surface], _ b: [Surface], _ droit: Float = DROIT) -> Float {
    a.reduce(0) { total, m in
      guard let u = m.axe else { return total }
      return total + (b.compactMap { n -> Float? in
        guard let v = n.axe, abs(u.x * v.x + u.y * v.y) > droit else { return nil }
        let d = SIMD2<Float>(m.centre.x - n.centre.x, m.centre.z - n.centre.z)
        guard abs(d.y * v.x - d.x * v.y) <= 0.3 else { return nil }
        let k = d.x * v.x + d.y * v.y
        return max(0, min(k + m.largeur / 2, n.largeur / 2) - max(k - m.largeur / 2, -n.largeur / 2))
      }.max() ?? 0)
    }
  }
}
