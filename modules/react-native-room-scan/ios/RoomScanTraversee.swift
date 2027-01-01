import Foundation
import RoomPlan
import simd

/**
 CE QU'ON VOIT PAR LA PORTE NE COMPTE PAS — pendant le scan.

 Relevé du patron : « si on est dans une pièce, ça ne scanne pas la pièce au
 fond derrière la porte ; il faut traverser l'ouvrant ». Le tri du relevé
 lui-même se fait à la fin, en JavaScript (`geometry/traversee.ts`) ; ce
 fichier en est la version de poche, pour les compteurs du scan : le mur du
 fond de la chambre, aperçu par la porte, ne fait pas « +1 », et ses bouts
 libres ne font pas croire qu'un mur manque.

 Même règle : un élément compte si un point du chemin de la caméra le voit en
 ligne droite sans traverser de mur. Les murs sont allongés de huit
 centimètres aux deux bouts, pour qu'un regard ne passe pas par l'interstice
 d'un coin.
 */
enum VuDuTrajet {
  struct Trait {
    let a: SIMD2<Float>
    let b: SIMD2<Float>
  }

  /// Le mur au sol, allongé de `allonge` à chaque bout.
  static func trait(_ s: CapturedRoom.Surface, allonge: Float) -> Trait {
    let t = s.transform
    let c = SIMD2<Float>(t.columns.3.x, t.columns.3.z)
    var u = SIMD2<Float>(t.columns.0.x, t.columns.0.z)
    let l: Float = simd_length(u)
    u = l > 1e-6 ? u / l : SIMD2<Float>(1, 0)
    let demi: Float = s.dimensions.x / 2 + allonge
    let d: SIMD2<Float> = u * demi
    return Trait(a: c - d, b: c + d)
  }

  private static func orient(_ p: SIMD2<Float>, _ q: SIMD2<Float>, _ r: SIMD2<Float>) -> Float {
    let a: Float = (q.x - p.x) * (r.y - p.y)
    let b: Float = (q.y - p.y) * (r.x - p.x)
    return a - b
  }

  /// Le segment [p, q] coupe-t-il franchement le trait ?
  private static func coupe(_ p: SIMD2<Float>, _ q: SIMD2<Float>, _ t: Trait) -> Bool {
    let d1 = orient(t.a, t.b, p)
    let d2 = orient(t.a, t.b, q)
    guard (d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0) else { return false }
    let d3 = orient(p, q, t.a)
    let d4 = orient(p, q, t.b)
    return (d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0)
  }

  /// Un point est-il vu d'un point du chemin sans traverser de mur (hormis `sauf`) ?
  static func vu(_ cible: SIMD2<Float>, chemin: [SIMD2<Float>], murs: [Trait], sauf: Set<Int>) -> Bool {
    for p in chemin {
      let v: SIMD2<Float> = cible - p
      let L: Float = simd_length(v)
      if L < 0.05 { return true }
      let k: Float = max(0, (L - 0.04) / L)
      let fin: SIMD2<Float> = p + v * k
      var libre = true
      // Le croisement d'abord : quatre produits, contre une recherche dans un
      // ensemble, et presque aucun mur ne coupe le regard.
      for (i, m) in murs.enumerated() {
        if coupe(p, fin, m), !sauf.contains(i) {
          libre = false
          break
        }
      }
      if libre { return true }
    }
    return false
  }

  /// Un trou du contour : ses deux bords, et de combien d'endroits on l'a vu.
  private struct Trou {
    let a: SIMD2<Float>
    let b: SIMD2<Float>
    var voix: Int
  }

  private static let rayonsDuTour = 120
  private static let allongeDuTour: Float = 0.15
  private static let trouMini: Float = 0.5
  private static let voixMini = 2

  /**
   LE MUR QUI MANQUE, VU DE L'INTÉRIEUR.

   `trouDuContour` cherche deux bouts de mur LIBRES à moins de 3,50 m : un
   grand pan oublié lui échappait, et une cloison qui touche le bout du mur
   suffisait à le faire taire. Ici, depuis quelques points du chemin, on
   regarde tout autour : là où aucun mur n'arrête le regard, le contour est
   ouvert. Le trou va du bout du dernier mur touché au bout du suivant, et ne
   compte que s'il est vu de deux endroits.

   Un point d'où presque la moitié du tour est vide ne juge pas : il est
   dehors, ou le relevé commence à peine.
   */
  static func trouVuDuChemin(_ surfaces: [CapturedRoom.Surface], chemin brut: [Float]) -> Float {
    guard surfaces.count >= 3 else { return 0 }
    var points: [SIMD2<Float>] = []
    var cases = Set<SIMD2<Int32>>()
    var i = 0
    while i + 1 < brut.count {
      let p = SIMD2<Float>(brut[i], brut[i + 1])
      i += 2
      let c = SIMD2<Int32>(Int32((p.x / 0.75).rounded(.down)), Int32((p.y / 0.75).rounded(.down)))
      if cases.insert(c).inserted { points.append(p) }
    }
    if points.count > 40 {
      let tous: [SIMD2<Float>] = points
      points = (0..<40).map { tous[$0 * tous.count / 40] }
    }
    let murs: [Trait] = surfaces.map { trait($0, allonge: 0) }
    let longs: [Trait] = surfaces.map { trait($0, allonge: allongeDuTour) }
    let n: Int = rayonsDuTour
    let regards: [SIMD2<Float>] = (0..<n).map { k in
      let angle: Float = 2 * Float.pi * Float(k) / Float(n)
      return SIMD2<Float>(cos(angle), sin(angle))
    }
    var trous: [Trou] = []
    for o in points {
      let touches: [Int] = regards.map { premierMur(depuis: o, vers: $0, murs: longs) }
      let vide: Int = touches.filter { $0 < 0 }.count
      if vide == 0 || vide * 20 > n * 9 { continue }
      for k in 0..<n where touches[k] >= 0 && touches[(k + 1) % n] < 0 {
        var j: Int = (k + 1) % n
        while touches[j] < 0 { j = (j + 1) % n }
        let a: SIMD2<Float> = bord(murs[touches[k]], vuDe: o, vers: regards[k], sens: 1)
        let b: SIMD2<Float> = bord(murs[touches[j]], vuDe: o, vers: regards[j], sens: -1)
        if simd_distance(a, b) < trouMini { continue }
        let connu: Int? = trous.firstIndex {
          simd_distance($0.a, a) < 0.3 && simd_distance($0.b, b) < 0.3
        }
        if let connu = connu {
          trous[connu].voix += 1
        } else {
          trous.append(Trou(a: a, b: b, voix: 1))
        }
      }
    }
    var voix = 0
    var taille: Float = 0
    for t in trous where t.voix >= voixMini {
      let d: Float = simd_distance(t.a, t.b)
      if t.voix > voix || (t.voix == voix && d > taille) {
        voix = t.voix
        taille = d
      }
    }
    return taille
  }

  /// Le premier mur que rencontre le regard, ou -1.
  private static func premierMur(depuis o: SIMD2<Float>, vers d: SIMD2<Float>, murs: [Trait]) -> Int {
    var pres: Float = .greatestFiniteMagnitude
    var lequel = -1
    for (i, m) in murs.enumerated() {
      let e: SIMD2<Float> = m.b - m.a
      let den: Float = d.x * e.y - d.y * e.x
      if abs(den) < 1e-6 { continue }
      let w: SIMD2<Float> = m.a - o
      let t: Float = (w.x * e.y - w.y * e.x) / den
      let s: Float = (w.x * d.y - w.y * d.x) / den
      if t > 0, s >= 0, s <= 1, t < pres {
        pres = t
        lequel = i
      }
    }
    return lequel
  }

  /// Le bout du mur du côté du vide, en tournant dans le sens donné.
  private static func bord(_ m: Trait, vuDe o: SIMD2<Float>, vers d: SIMD2<Float>, sens: Float) -> SIMD2<Float> {
    let ra: SIMD2<Float> = m.a - o
    let rb: SIMD2<Float> = m.b - o
    let ca: Float = sens * (d.x * ra.y - d.y * ra.x)
    let cb: Float = sens * (d.x * rb.y - d.y * rb.x)
    return ca > cb ? m.a : m.b
  }

  /// Les murs parallèles qui passent à moins de `ecart` du milieu de `s` : ses porteurs.
  static func porteurs(_ s: Trait, murs: [Trait], ecart: Float) -> Set<Int> {
    let ab: SIMD2<Float> = s.b - s.a
    let l: Float = simd_length(ab)
    guard l > 1e-6 else { return [] }
    let u: SIMD2<Float> = ab / l
    let somme: SIMD2<Float> = s.a + s.b
    let m: SIMD2<Float> = somme * 0.5
    var out = Set<Int>()
    for (i, w) in murs.enumerated() {
      let wv: SIMD2<Float> = w.b - w.a
      let wl: Float = simd_length(wv)
      guard wl > 1e-6 else { continue }
      let v: SIMD2<Float> = wv / wl
      if abs(simd_dot(u, v)) < 0.97 { continue }
      let r: SIMD2<Float> = m - w.a
      let le: Float = simd_dot(r, v)
      let travers: Float = abs(r.x * -v.y + r.y * v.x)
      if travers <= ecart, le >= -0.1, le <= wl + 0.1 { out.insert(i) }
    }
    return out
  }

  /**
   Ce que le chemin voit de la pièce : les murs, ouvertures et meubles qui
   comptent. Sans chemin assez long, tout compte — on ne trie pas à l'aveugle.
   */
  static func filtrer(_ room: CapturedRoom, chemin brut: [Float]) -> (
    murs: [CapturedRoom.Surface], portes: [CapturedRoom.Surface], fenetres: [CapturedRoom.Surface],
    ouvertures: [CapturedRoom.Surface], placards: [CapturedRoom.Surface], objets: [CapturedRoom.Object]
  ) {
    var chemin: [SIMD2<Float>] = []
    var i = 0
    while i + 1 < brut.count {
      chemin.append(SIMD2<Float>(brut[i], brut[i + 1]))
      i += 2
    }
    // Pendant le scan, cent cinquante regards suffisent à juger.
    if chemin.count > 150 {
      let pas = Double(chemin.count) / 150
      chemin = (0..<150).map { chemin[Int(Double($0) * pas)] }
    }
    /*
      LA FAÇADE DE PLACARD NE COMPTE PAS — relevé du patron : « 3 portes »
      pour une chambre qui n'en a qu'une, le dressing coulissant toute
      hauteur compté deux fois. Une « porte » de 2,25 m et plus, collée au
      plafond (12 cm près) et plus large que 1,10 m est une façade (voir
      `facadesDePlacard` côté JS, qui la reclasse au plan).
    */
    let plafond = room.walls.map { $0.transform.columns.3.y + $0.dimensions.y / 2 }.max() ?? .greatestFiniteMagnitude
    func placard(_ s: CapturedRoom.Surface) -> Bool {
      s.dimensions.y >= 2.25 && s.dimensions.x > 1.1
        && plafond - (s.transform.columns.3.y + s.dimensions.y / 2) <= 0.12
    }
    let vraiesPortes = room.doors.filter { !placard($0) }
    let facades = room.doors.filter(placard)
    guard chemin.count >= 3, room.walls.count >= 3 else {
      return (room.walls, vraiesPortes, room.windows, room.openings, facades, room.objects)
    }
    let traits = room.walls.map { trait($0, allonge: 0.08) }
    var murs: [CapturedRoom.Surface] = []
    for (k, w) in room.walls.enumerated() {
      let t = trait(w, allonge: 0)
      var sauf = porteurs(t, murs: traits, ecart: 0.12)
      sauf.insert(k)
      let ab: SIMD2<Float> = t.b - t.a
      for f in [Float(0.15), 0.5, 0.85] {
        let p: SIMD2<Float> = t.a + ab * f
        if vu(p, chemin: chemin, murs: traits, sauf: sauf) {
          murs.append(w)
          break
        }
      }
    }
    // Trop peu de murs gardés : le chemin n'est sans doute pas dans leur repère.
    guard murs.count >= 3 else {
      return (room.walls, vraiesPortes, room.windows, room.openings, facades, room.objects)
    }
    func ouverture(_ s: CapturedRoom.Surface) -> Bool {
      let t = trait(s, allonge: 0)
      let somme: SIMD2<Float> = t.a + t.b
      let m: SIMD2<Float> = somme * 0.5
      return vu(m, chemin: chemin, murs: traits, sauf: porteurs(t, murs: traits, ecart: 0.25))
    }
    let portes = vraiesPortes.filter(ouverture)
    let fenetres = room.windows.filter(ouverture)
    let objets = room.objects.filter { o in
      let c = SIMD2<Float>(o.transform.columns.3.x, o.transform.columns.3.z)
      return vu(c, chemin: chemin, murs: traits, sauf: [])
    }
    return (murs, portes, fenetres, room.openings.filter(ouverture), facades.filter(ouverture), objets)
  }
}
