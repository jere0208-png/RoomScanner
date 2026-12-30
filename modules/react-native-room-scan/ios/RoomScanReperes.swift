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
   un appel) : un scan d'un trait est forcément dans son repère.
   */
  static func lire(
    repere: Int, passages: [Passage], sommets: [SIMD3<Float>], surface: [SIMD3<Float>],
    volume: [String: Any]?, trajet: [Float]
  ) -> (lecture: Lecture, bons: [Passage], decales: Int, recouvre: Int) {
    let siens = passages.filter { $0.repere == repere }
    let parts = siens.map { couverture(surface, $0.murs) }
    let bons = zip(siens, parts).filter { siens.count == 1 || $0.1 >= COUVERTURE_MIN }.map { $0.0 }
    var lecture = Lecture()
    let baies = bons.flatMap { $0.baies }.map {
      RoomScanMaillage.Baie(id: $0.id, transform: $0.boite.transform, largeur: $0.largeur, hauteur: $0.hauteur)
    }
    lecture.dessus = RoomScanMaillage.profilsAuDessus(sommets: sommets, baies: baies, trajet: trajet)
    lecture.tableaux = RoomScanMaillage.profilsDesTableaux(sommets: sommets, baies: baies, trajet: trajet)
    lecture.volume = bons.isEmpty ? nil : volume
    return (lecture, bons, siens.count - bons.count, Int(((parts.min() ?? 0) * 100).rounded()))
  }

  // MARK: - Livrer, dans le repère du plan

  struct Livraison {
    var dessus: [String: [String: Any]] = [:]
    var tableaux: [String: [String: Any]] = [:]
    var volume: [String: Any]?
    var poses: [Int: Pose] = [:]
    /// Les passages dont on ne sait pas où ils sont posés : rien n'en est lu au plan.
    var sansPlace = 0
  }

  static func livrer(
    passages: [Passage], lectures: [Int: Lecture], murs: [Surface], baies: [Surface]
  ) -> Livraison {
    var out = Livraison()
    let poses = passages.map { pose($0.murs, dans: murs) }
    for (p, q) in zip(passages, poses) {
      if let q = q { out.poses[p.repere] = out.poses[p.repere] ?? q } else { out.sansPlace += 1 }
    }
    let connues = Set(passages.flatMap { $0.baies.map { $0.id } })
    for b in baies {
      var meilleur = -1
      var meilleurT = -1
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
            h.count == cols * rows, !p.murs.isEmpty else { continue }
      var bas = SIMD2<Float>(repeating: .greatestFiniteMagnitude)
      var haut = -bas
      for m in p.murs {
        guard let a = m.axe else { continue }
        for s in [-m.largeur / 2, m.largeur / 2] {
          let e = SIMD2<Float>(m.centre.x + a.x * s, m.centre.z + a.y * s)
          bas = SIMD2<Float>(min(bas.x, e.x), min(bas.y, e.y))
          haut = SIMD2<Float>(max(haut.x, e.x), max(haut.y, e.y))
        }
      }
      guard bas.x < haut.x, bas.y < haut.y else { continue }
      cartes.append(Carte(pose: q, sol: sol, pas: pas, minX: x, minZ: z, cols: cols, rows: rows, h: h,
                          bas: bas - 0.1, haut: haut + 0.1))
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
}
