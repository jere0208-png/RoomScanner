import Foundation
import simd

/**
 LA PIÈCE S'ALLUME — tout ce qui se DÉCIDE, sans une ligne de dessin.

 Choix du patron (« fais le B ») : l'image du scan reste nue, et ce que
 l'iPhone reconnaît s'allume une fois, à sa place. Où, quand, quoi, dans quel
 ordre, et où cela tombe à l'écran : ici. Le dessin (`HabillageDuScan`) ne fait
 que poser.

 RoomPlan ne tourne pas sur l'iPhone simulé : sans UIKit ni RoomPlan, exprès,
 tout se déroule avec des scans inventés (`tools/essais-swift/habillage.swift`).
 */

// MARK: - Où cela tombe à l'écran

/// L'œil d'une image, ramené à ce qui place un point du monde sur l'écran.
struct OeilDuScan {
  /// Projection × vue, pour l'écran tenu comme il l'est.
  let m: simd_float4x4
  let position: SIMD3<Float>
  let largeur: Float
  let hauteur: Float

  /// Plus près que dix centimètres de l'objectif, la perspective part à l'infini.
  static let PRES: Float = 0.10

  /// Une matrice abîmée donnerait des places qui n'en sont pas, et Core Animation arrête l'app sur une place qui n'est pas un nombre.
  var juste: Bool { m.finie && (position * 0).sum() == 0 && largeur > 0 && hauteur > 0 }

  init(projection: simd_float4x4, vue: simd_float4x4, position: SIMD3<Float>, largeur: Float, hauteur: Float) {
    m = simd_float4x4(columns: (
      projection * vue.columns.0, projection * vue.columns.1,
      projection * vue.columns.2, projection * vue.columns.3))
    self.position = position
    self.largeur = largeur
    self.hauteur = hauteur
  }

  /// Un point (`w` 1) ou une direction (`w` 0), en largeurs d'écran non divisées : x, y, profondeur.
  private func brut(_ p: SIMD3<Float>, _ w: Float) -> SIMD3<Float> {
    let c = m * SIMD4<Float>(p.x, p.y, p.z, w)
    return SIMD3<Float>((c.x + c.w) * largeur / 2, (c.w - c.y) * hauteur / 2, c.w)
  }

  /// En points d'écran ; `nil` derrière l'objectif.
  func point(_ p: SIMD3<Float>) -> SIMD2<Float>? {
    let c = brut(p, 1)
    guard c.z > Self.PRES else { return nil }
    return SIMD2<Float>(c.x / c.z, c.y / c.z)
  }

  /// Où l'on vise, dans le monde, de longueur un.
  var avant: SIMD3<Float> {
    // La profondeur d'un point est la quatrième ligne de la matrice.
    simd_normalize(SIMD3<Float>(m.columns.0.w, m.columns.1.w, m.columns.2.w))
  }

  /// De quel côté tourner pour trouver ce point, même dans le dos ; en points d'écran, depuis le milieu.
  func direction(_ p: SIMD3<Float>) -> SIMD2<Float> {
    let c = m * SIMD4<Float>(p.x, p.y, p.z, 1)
    // Derrière, on se tourne ; on ne passe pas la tête à l'envers.
    let debout: Float = c.w > 0 ? 1 : 0.25
    return SIMD2<Float>(c.x * largeur / 2, -c.y * hauteur / 2 * debout)
  }

  func dedans(_ q: SIMD2<Float>, marge: Float = 0) -> Bool {
    q.x >= marge && q.y >= marge && q.x <= largeur - marge && q.y <= hauteur - marge
  }

  /**
   UNE ARÊTE, COUPÉE À CE QUI SE VOIT. Un mur de cinq mètres passe derrière
   l'iPhone : son bout, projeté tel quel, reviendrait de l'autre côté de
   l'écran. On le coupe devant l'objectif, puis au bord de l'image (`marge`
   au-delà, pour que le bout reste hors de vue).
   */
  func trait(_ a: SIMD3<Float>, _ b: SIMD3<Float>, marge: Float = 40) -> (a: SIMD2<Float>, b: SIMD2<Float>)? {
    var (p, q) = (brut(a, 1), brut(b, 1))
    if p.z <= Self.PRES, q.z <= Self.PRES { return nil }
    if p.z <= Self.PRES { p = p + (q - p) * ((Self.PRES - p.z) / (q.z - p.z)) }
    if q.z <= Self.PRES { q = q + (p - q) * ((Self.PRES - q.z) / (p.z - q.z)) }
    let s = SIMD2<Float>(p.x / p.z, p.y / p.z)
    let d = SIMD2<Float>(q.x / q.z, q.y / q.z) - s
    var (t0, t1): (Float, Float) = (0, 1)
    for (pas, reste) in [(-d.x, s.x + marge), (d.x, largeur + marge - s.x),
                         (-d.y, s.y + marge), (d.y, hauteur + marge - s.y)] {
      if pas == 0 {
        if reste < 0 { return nil }
      } else if pas < 0 {
        t0 = max(t0, reste / pas)
      } else {
        t1 = min(t1, reste / pas)
      }
    }
    guard t0 < t1 else { return nil }
    return (s + d * t0, s + d * t1)
  }

  /**
   UNE FACE, telle qu'un calque se déforme : trois colonnes (x, y, w) qui
   envoient le carré de zéro à un sur l'écran. Rien n'est redessiné : c'est la
   carte graphique qui place le même carré. Ce qui passe derrière l'objectif
   est retiré d'un bord ou de l'autre, celui qui en garde le plus.
   */
  struct Plan {
    let x: SIMD3<Float>
    let y: SIMD3<Float>
    let o: SIMD3<Float>

    func place(_ u: Float, _ v: Float) -> SIMD2<Float> {
      let c = o + x * u + y * v
      return SIMD2<Float>(c.x / c.z, c.y / c.z)
    }
  }

  func plan(_ f: FormeDuScan.Face) -> Plan? {
    let (o, x, y) = (brut(f.o, 1), brut(f.u, 0), brut(f.v, 0))
    /// La part de zéro à un où tout le travers reste devant.
    func garde(_ pente: Float, _ travers: Float) -> (Float, Float) {
      let pire = o.z + min(0, travers) - Self.PRES
      if pente == 0 { return pire > 0 ? (0, 1) : (0, 0) }
      let c = -pire / pente
      return pente > 0 ? (max(0, min(1, c)), 1) : (0, max(0, min(1, c)))
    }
    let (gu, gv) = (garde(x.z, y.z), garde(y.z, x.z))
    let parU = gu.1 - gu.0 >= gv.1 - gv.0
    let (a, b) = parU ? gu : gv
    guard b - a > 0.001 else { return nil }
    let p = parU ? Plan(x: x * (b - a), y: y, o: o + x * a) : Plan(x: x, y: y * (b - a), o: o + y * a)
    // Divisé par sa profondeur au milieu : des nombres proches de un.
    let milieu = p.o.z + (p.x.z + p.y.z) / 2
    guard milieu > 0 else { return nil }
    return Plan(x: p.x / milieu, y: p.y / milieu, o: p.o / milieu)
  }
}

// MARK: - Ce qui s'allume

private extension simd_float4x4 {
  /// Zéro fois un infini, ou fois ce qui n'est pas un nombre, n'est pas zéro.
  var finie: Bool { ((columns.0 + columns.1 + columns.2 + columns.3) * 0).sum() == 0 }
}

/// Un élément que l'iPhone a reconnu : une surface à plat, ou une boîte.
struct FormeDuScan {
  enum Genre: String { case mur, porte, fenetre, ouverture, placard, meuble, coffre }
  struct Face {
    let o: SIMD3<Float>
    let u: SIMD3<Float>
    let v: SIMD3<Float>
  }

  let id: String
  let genre: Genre
  /**
   LES MÊMES NOMS QU'AU PLAN (`geometry/furniture`). `eau` : une baignoire ou un
   WC dans la pièce, et l'évier est un lavabo. Une chaise ne se crie pas : il y en a six.
   */
  static func nomDuMeuble(_ categorie: String, hauteur: Float, eau: Bool) -> String? {
    switch categorie {
    case "bed": return "Lit"
    case "sofa": return "Canapé"
    case "bathtub": return "Baignoire"
    case "fireplace": return "Cheminée"
    case "stairs": return "Escalier"
    case "television": return "Télévision"
    case "table": return hauteur <= 0.55 ? "Table basse" : "Table"
    case "refrigerator": return "Réfrigérateur"
    case "washerDryer": return "Lave-linge"
    case "dishwasher": return "Lave-vaisselle"
    case "stove": return "Plaque de cuisson"
    case "oven": return "Four"
    case "storage": return "Rangement"
    case "toilet": return "WC"
    case "sink": return eau ? "Lavabo" : "Évier"
    default: return nil
    }
  }

  /// Voir `OeilDuScan.juste`.
  var juste: Bool { pose.finie && (taille * 0).sum() == 0 }
  /// Seulement ce qui vaut la peine d'être dit. Un mur, une porte : jamais, le compteur les dit déjà.
  var nom: String?
  var pose: simd_float4x4
  var taille: SIMD3<Float>

  var centre: SIMD3<Float> { SIMD3<Float>(pose.columns.3.x, pose.columns.3.y, pose.columns.3.z) }
  func axe(_ k: Int) -> SIMD3<Float> {
    let c = k == 0 ? pose.columns.0 : k == 1 ? pose.columns.1 : pose.columns.2
    return SIMD3<Float>(c.x, c.y, c.z)
  }
  var enVolume: Bool { genre == .meuble || genre == .coffre }

  /// Les faces tournées vers l'œil, et les arêtes qui les bordent, chacune une fois.
  func dessin(vuDe oeil: SIMD3<Float>) -> (faces: [Face], aretes: [(SIMD3<Float>, SIMD3<Float>)]) {
    let (c, ex, ey, ez) = (centre, axe(0) * taille.x, axe(1) * taille.y, axe(2) * taille.z)
    guard enVolume else {
      let o = c - (ex + ey) / 2
      return ([Face(o: o, u: ex, v: ey)], [(o, o + ex), (o + ex, o + ex + ey), (o + ex + ey, o + ey), (o + ey, o)])
    }
    let bouts = [ex, ey, ez]
    var faces: [Face] = []
    var tournee = [[Bool]](repeating: [false, false], count: 3)
    for k in 0..<3 {
      for (s, signe) in [Float(-1), 1].enumerated() {
        let n = bouts[k] * signe
        guard simd_dot(oeil - (c + n / 2), n) > 0 else { continue }
        tournee[k][s] = true
        // Le dessous d'un meuble ne s'habille pas ; celui d'un coffre, si.
        if k == 1, signe < 0, genre == .meuble { continue }
        let (u, v) = (bouts[(k + 1) % 3], bouts[(k + 2) % 3])
        faces.append(Face(o: c + n / 2 - (u + v) / 2, u: u, v: v))
      }
    }
    var aretes: [(SIMD3<Float>, SIMD3<Float>)] = []
    for k in 0..<3 {
      let (i, j) = ((k + 1) % 3, (k + 2) % 3)
      for a in 0..<2 {
        for b in 0..<2 where tournee[i][a] || tournee[j][b] {
          let m = c + bouts[i] * (Float(a) - 0.5) + bouts[j] * (Float(b) - 0.5)
          aretes.append((m - bouts[k] / 2, m + bouts[k] / 2))
        }
      }
    }
    return (faces, aretes)
  }

  /// Quelle part de sa face est à l'image, de 0 à 1.
  func part(_ oeil: OeilDuScan) -> Float {
    var vus = 0
    for i in 0..<5 {
      for j in 0..<5 {
        let p = centre + axe(0) * taille.x * (Float(i) - 2) / 4 + axe(1) * taille.y * (Float(j) - 2) / 4
        if let q = oeil.point(p), oeil.dedans(q) { vus += 1 }
      }
    }
    return Float(vus) / 25
  }

  /**
   EST-CE LE MÊME, SOUS UN AUTRE NOM ? RoomPlan coupe un mur en deux, en réunit
   deux autres, et rend chaque fois un numéro neuf ; après une pause, tous le
   sont. On reconnaît la place : dans le même plan, l'un sur l'autre.
   */
  func memePlace(_ autre: FormeDuScan) -> Bool {
    guard genre == autre.genre else { return false }
    let d = autre.centre - centre
    if enVolume {
      return simd_length(d) < max(0.35, min(max(taille.x, taille.z), max(autre.taille.x, autre.taille.z)) / 2)
    }
    guard abs(simd_dot(axe(0), autre.axe(0))) > 0.95, abs(simd_dot(d, axe(2))) < 0.3 else { return false }
    let commun = (taille.x + autre.taille.x) / 2 - abs(simd_dot(d, axe(0)))
    return commun > 0.5 * min(taille.x, autre.taille.x)
  }
}

// MARK: - Quand

/**
 CHAQUE CHOSE S'ALLUME UNE FOIS, QUAND ON LA REGARDE.

 - Rien au premier aperçu : RoomPlan pose et retire. Il faut deux lectures de
   suite, et davantage pour ce qu'on va nommer, qu'on ne retire pas.
 - Hors de l'image, elle attend un peu qu'on y revienne ; puis elle passe
   pour vue. Allumer un mur dans le dos de quelqu'un ne sert à rien.
 - Ce qui arrive ensemble s'allume ensemble : UNE vague, UNE vibration.
 - Une seule étiquette à la fois, et aucune pendant une phrase d'Apple.
 */
struct AllumageDuScan {
  static let TENIR = 0.45
  static let TENIR_NOMME = 1.6
  /// Ce que notre lecteur trouve, et non RoomPlan : trois secondes, jamais annoncé puis retiré (carnet du scan).
  static let TENIR_COFFRE = 3.0
  /// Un aperçu manqué n'efface pas un candidat.
  static let OUBLI = 1.3
  static let ATTENTE = 8.0
  /// Attendre son tour d'étiquette : le temps d'une seule. Au-delà on n'est plus devant, et mieux vaut s'allumer sans nom que pas du tout.
  static let SON_TOUR = 5.2
  /**
   Ce qu'il faut en voir pour l'allumer. Un mur de cinq mètres, à deux mètres
   cinquante, ne montre jamais qu'un sixième de lui-même : à une part fixe, il ne
   s'allumait pas du tout. Soixante centimètres de lui suffisent.
   */
  static func assezVu(_ f: FormeDuScan) -> Float { min(0.2, 0.6 / max(0.1, f.taille.x)) }
  static let PAR_VAGUE = 6
  static let CASCADE = 0.07
  static let MONTEE = 0.22
  static let TENUE = 0.75
  static let TENUE_NOMMEE = 2.3
  static let RETOUR = 0.8
  static let GLISSE = 0.4
  /// Un téléphone qui vibre à tout propos, on lui coupe le vibreur.
  static let ENTRE_VIBRATIONS = 1.0

  struct Vague {
    let ids: [String]
    let vibre: Bool
    let nom: String?
    /// Pour VoiceOver : ce qui s'est allumé, chaque mot une fois. Les murs se taisent.
    let mots: String?
  }

  /// Un élément en train de briller, à cet instant.
  struct Eclat {
    let forme: FormeDuScan
    /// De rien à plein.
    let force: Float
    /// Le trait bleu redevient le trait blanc d'Apple.
    let blanc: Float
    /// Le trait part du milieu de chaque arête et court jusqu'aux coins.
    let trace: Float
  }

  struct Etiquette {
    let id: String
    let nom: String
    let ancre: SIMD3<Float>
    let force: Float
    let forme: FormeDuScan

    /// Une pastille qui nomme ce qu'on ne voit plus nomme autre chose : vu dans le
    /// film du scan, « Placard » restait une seconde devant un mur nu.
    func visible(_ oeil: OeilDuScan) -> Bool {
      forme.part(oeil) > 0 || (oeil.point(ancre).map { oeil.dedans($0) } ?? false)
    }
  }

  private struct Candidat {
    var forme: FormeDuScan
    let depuis: Double
    var vu: Double
    var lectures: Int
  }
  private struct Allume {
    var forme: FormeDuScan
    /// D'où elle vient, quand sa mesure s'affine : elle glisse vers la neuve, sans saut ni clignotement.
    var de: FormeDuScan
    var change: Double
    mutating func affiner(_ f: FormeDuScan, _ t: Double) {
      guard f.centre != forme.centre || f.taille != forme.taille else { return }
      de = ici(t)
      forme = f
      change = t
    }
    func ici(_ t: Double) -> FormeDuScan {
      let k = AllumageDuScan.doux((t - change) / GLISSE)
      guard k < 1 else { return forme }
      var f = forme
      f.taille = de.taille + (forme.taille - de.taille) * k
      f.pose.columns.3 = de.pose.columns.3 + (forme.pose.columns.3 - de.pose.columns.3) * k
      return f
    }
    let a: Double
    let nom: String?
    var fin: Double { a + MONTEE + (nom == nil ? TENUE : TENUE_NOMMEE) + RETOUR }
  }

  private var candidats: [String: Candidat] = [:]
  private var connus: [String: FormeDuScan] = [:]
  private var allumes: [Allume] = []
  /// Les murs qui ont brillé, et quand.
  private var murs: [(forme: FormeDuScan, t: Double)] = []
  /// Le mur que la lueur faisait chercher, tant qu'on ne l'a pas eu sous les yeux.
  private var cherche: (mur: FormeDuScan, depuis: Double, venu: Double)?
  private var nommes = Set<String>()
  private var derniereVibration = -Double.infinity
  private(set) var vagues = 0
  private(set) var vibrations = 0
  private(set) var total = 0
  private(set) var etiquettes = 0
  /// Ce qu'on a dit, dans l'ordre : le diagnostic ne savait pas lequel.
  private(set) var noms: [String] = []

  /// L'horloge du dessin s'arrête quand plus rien ne brille.
  func actif(_ t: Double) -> Bool { allumes.contains { t < $0.fin } }

  /// Tout s'éteint (pause, « Terminer ») ; ce qui a brillé ne rebrillera pas.
  mutating func eteindre() {
    allumes = []
    candidats = [:]
    cherche = nil
  }

  /**
   LE MUR QU'ON CHERCHAIT EST VENU, et on l'a tourné chercher : il répond, en
   bleu, comme tout ce que l'iPhone reconnaît. Un mur vu à moitié avait déjà
   brillé ; complété, il ne disait plus rien, et l'on restait devant un mur nu.
   Une seule fois : s'il a brillé depuis qu'on le cherche (`depuis`), c'est fait.
   */
  mutating func venir(_ mur: FormeDuScan, depuis: Double, t: Double) { cherche = (mur, depuis, t) }

  private mutating func leMurVenu(_ formes: [FormeDuScan], oeil: OeilDuScan, deja: [String], t: Double) -> FormeDuScan? {
    guard let c = cherche else { return nil }
    let mur = formes.first { $0.genre == .mur && $0.id == c.mur.id } ?? formes.first { c.mur.memePlace($0) }
    if t - c.venu > Self.ATTENTE || murs.contains(where: { $0.t >= c.depuis && ($0.forme.id == c.mur.id || $0.forme.memePlace(c.mur)) })
      || mur.map({ deja.contains($0.id) }) ?? false {
      cherche = nil
      return nil
    }
    guard let m = mur, m.part(oeil) >= Self.assezVu(m) else { return nil }
    cherche = nil
    return m
  }

  /**
   UNE LECTURE DE PLUS, deux par seconde au plus : ce que le relevé garde à cet
   instant, déjà sans ce qu'on n'a vu que par une porte. `phrase` : Apple parle.
   */
  mutating func lire(_ formes: [FormeDuScan], oeil: OeilDuScan?, phrase: Bool, t: Double) -> Vague? {
    allumes.removeAll { t >= $0.fin }
    for f in formes {
      if let k = allumes.firstIndex(where: { $0.forme.id == f.id }) { allumes[k].affiner(f, t) }
      if let c = connus[f.id], c.genre == f.genre {
        connus[f.id] = f
        candidats[f.id] = nil
        continue
      }
      if connus.values.contains(where: { $0.memePlace(f) }) {
        connus[f.id] = f
        candidats[f.id] = nil
        continue
      }
      if var c = candidats[f.id], c.forme.genre == f.genre, c.forme.nom == f.nom {
        c.forme = f
        c.vu = t
        c.lectures += 1
        candidats[f.id] = c
      } else {
        candidats[f.id] = Candidat(forme: f, depuis: t, vu: t, lectures: 1)
      }
    }
    candidats = candidats.filter { t - $0.value.vu < Self.OUBLI }
    guard let oeil = oeil else { return nil }

    var prets: [(forme: FormeDuScan, nom: String?, part: Float)] = []
    var nomPris = allumes.contains { $0.nom != nil }
    // Dans l'ordre où on les a trouvés ; à égalité, toujours le même.
    let file = candidats.values.sorted { ($0.depuis, $0.forme.id) < ($1.depuis, $1.forme.id) }
    for c in file where c.lectures >= 2 && c.vu == t {
      let age = t - c.depuis
      let aDire = c.forme.nom.flatMap { nommes.contains($0) ? nil : $0 }
      guard age >= (c.forme.genre == .coffre ? Self.TENIR_COFFRE : aDire == nil ? Self.TENIR : Self.TENIR_NOMME) else { continue }
      let part = c.forme.part(oeil)
      if part < Self.assezVu(c.forme) {
        // On ne la regarde plus : elle est connue, sans fête.
        if age > Self.ATTENTE { retenir(c.forme) }
        continue
      }
      if let nom = aDire {
        // L'étiquette d'avant, ou la phrase d'Apple, d'abord ; au bout du compte, sans nom.
        if nomPris || phrase {
          guard age > (phrase ? Self.ATTENTE : Self.SON_TOUR) else { continue }
          prets.append((c.forme, nil, part))
        } else {
          nomPris = true
          prets.append((c.forme, nom, part))
        }
      } else {
        prets.append((c.forme, nil, part))
      }
    }
    if let m = leMurVenu(formes, oeil: oeil, deja: prets.map { $0.forme.id }, t: t) { prets.append((m, nil, 1)) }
    guard !prets.isEmpty else { return nil }
    // Ce qui porte un nom, puis les baies et les meubles, puis les murs.
    func rang(_ p: (forme: FormeDuScan, nom: String?, part: Float)) -> Int { p.nom != nil ? 0 : p.forme.genre == .mur ? 2 : 1 }
    let vague = prets.enumerated().sorted { (rang($0.element), $0.offset) < (rang($1.element), $1.offset) }
      .prefix(Self.PAR_VAGUE).map { $0.element }
    for (k, p) in vague.enumerated() {
      retenir(p.forme)
      if p.forme.genre == .mur { murs.append((p.forme, t)) }
      allumes.append(Allume(forme: p.forme, de: p.forme, change: t, a: t + Double(k) * Self.CASCADE, nom: p.nom))
      if let n = p.nom {
        nommes.insert(n)
        noms.append(n)
        etiquettes += 1
      }
    }
    vagues += 1
    total += vague.count
    return Vague(ids: vague.map { $0.forme.id }, vibre: vibrer(t), nom: vague.first?.nom, mots: Self.mots(vague.map { ($0.forme.genre, $0.nom) }))
  }

  static func mots(_ v: [(FormeDuScan.Genre, String?)]) -> String? {
    var out: [String] = []
    for (genre, nom) in v {
      let mot: String?
      switch genre {
      case .porte: mot = "Porte"
      case .fenetre: mot = "Fenêtre"
      case .ouverture: mot = "Ouverture"
      default: mot = nom
      }
      if let m = mot, !out.contains(m) { out.append(m) }
    }
    return out.isEmpty ? nil : out.joined(separator: ", ")
  }

  /// Une vibration est-elle permise ? Les endroits lus passent par la même porte.
  mutating func vibrer(_ t: Double) -> Bool {
    guard t - derniereVibration >= Self.ENTRE_VIBRATIONS else { return false }
    derniereVibration = t
    vibrations += 1
    return true
  }

  private mutating func retenir(_ f: FormeDuScan) {
    connus[f.id] = f
    candidats[f.id] = nil
  }

  /// `calme` : « Réduire les animations ». Rien ne court ni ne grandit ; cela paraît, puis s'efface.
  func eclats(_ t: Double, calme: Bool) -> [Eclat] {
    allumes.compactMap { e in
      let age = t - e.a
      guard age >= 0, t < e.fin else { return nil }
      let entree = Self.doux(age / Self.MONTEE)
      let sortie = Self.doux((age - (e.fin - e.a - Self.RETOUR)) / Self.RETOUR)
      return Eclat(forme: e.ici(t), force: entree * (1 - sortie), blanc: min(1, sortie * 2),
                   trace: calme ? 1 : Self.doux(age / (Self.MONTEE * 1.6)))
    }
  }

  func etiquette(_ t: Double) -> Etiquette? {
    guard let e = allumes.first(where: { $0.nom != nil && t >= $0.a && t < $0.fin }), let nom = e.nom else { return nil }
    let age = t - e.a
    let reste = e.fin - t
    let f = e.ici(t)
    // Le milieu du haut : le fil descend dessus sans couvrir ce qu'il montre.
    let ancre = f.centre + SIMD3<Float>(0, f.enVolume ? f.taille.y / 2 : f.taille.y * 0.4, 0)
    return Etiquette(id: f.id, nom: nom, ancre: ancre,
                     force: Self.doux(age / Self.MONTEE) * Self.doux(reste / 0.3), forme: f)
  }

  static func doux(_ x: Double) -> Float {
    let c = Float(max(0, min(1, x)))
    return c * c * (3 - 2 * c)
  }
}

// MARK: - Où se pose l'étiquette

/// Au-dessus de ce qu'elle nomme, sans toucher ni les boutons, ni la phrase d'Apple, ni sa maquette.
struct PlaceDeLEtiquette {
  let largeur: Float
  /// Le haut et le bas permis au centre de la pastille.
  let haut: Float
  let bas: Float
  static let FIL: Float = 62
  static let BORD: Float = 16

  init(largeur: Float, haut: Float, bas: Float) { (self.largeur, self.haut, self.bas) = (largeur, haut, bas) }

  /// Sous la phrase d'Apple et nos boutons ; au-dessus de sa maquette, de la pause et de « Terminer ».
  init(largeur: Float, hauteur: Float, margeHaut: Float, margeBas: Float) {
    self.init(largeur: largeur, haut: margeHaut + 130, bas: hauteur - margeBas - Self.MAQUETTE.y - 37)
  }

  /**
   LA MAQUETTE D'APPLE, en bas au milieu. Il n'en donne pas la place : mesurée sur
   un vrai relevé (148 points de large, 156 au-dessus de la marge du bas), puis
   agrandie de ce qu'elle prend quand elle tourne. Largeur, et hauteur depuis la marge.
   */
  static let MAQUETTE = SIMD2<Float>(190, 178)

  func centre(ancre: SIMD2<Float>, pastille: Float) -> SIMD2<Float> {
    let demi = pastille / 2 + Self.BORD
    return SIMD2<Float>(max(demi, min(largeur - demi, ancre.x)), max(haut, min(bas, ancre.y - Self.FIL)))
  }

  /// Un fil plus court que la pastille n'est haute ne dit rien ; de côté, il mentirait ; sur la maquette d'Apple, il la barrerait.
  func fil(ancre: SIMD2<Float>, centre: SIMD2<Float>, pastille: Float) -> Bool {
    if ancre.y > bas + 30, abs(ancre.x - largeur / 2) < Self.MAQUETTE.x / 2 + 6 { return false }
    return ancre.y - centre.y > 28 && abs(ancre.x - centre.x) < pastille / 2 - 12
  }
}

// MARK: - Et quand il se retire

/**
 LE SCAN D'ABORD. Le compteur d'images que le relevé tient déjà juge l'habillage :
 trois secondes lentes parmi les quatre dernières, ou la caméra elle-même qui
 ralentit, et il se retire pour tout le relevé. Le scan, lui, continue.

 Les secondes se rangent en deux tas, avec et sans dessin : le premier vrai
 relevé dira ce que l'habillage coûte, et non ce qu'on en suppose.
 */
struct RetraitDeLHabillage {
  static let LENT = 24
  static let SUR = 4
  static let ASSEZ = 3
  /// Avec lui, l'écran ne tient plus cette part de ce qu'il tient sans lui : trois quarts, soixante images qui passent sous quarante-cinq.
  static let PART: Float = 0.75
  /// « serious » chez Apple : il faut faire moins. Le relevé a besoin de ce qui reste.
  static let CHAUD = 2
  private(set) var pourquoi: String?
  private(set) var a: Int?
  private var allumees: [Bool] = []
  private var dernieres: [Bool] = []
  private var avec = [Int](repeating: 0, count: 121)
  private var sans = [Int](repeating: 0, count: 121)

  /// Le relevé d'avant s'est arrêté net avec lui : celui-ci s'en passe (voir `FiletDeLHabillage`).
  mutating func couper(_ raison: String) {
    guard pourquoi == nil else { return }
    pourquoi = raison
    a = avec.reduce(0, +) + sans.reduce(0, +)
  }

  mutating func seconde(images: Int, dessine: Bool, cameraLente: Bool, chaleur: Int = 0) -> Bool {
    let n = max(0, min(120, images))
    if dessine { avec[n] += 1 } else { sans[n] += 1 }
    guard pourquoi == nil else { return false }
    // Une seconde lente sans rien à l'écran n'est pas de son fait, mais il n'y ajoutera rien.
    dernieres.append(n < Self.LENT)
    if dernieres.count > Self.SUR { dernieres.removeFirst() }
    // Ses secondes à lui, contre ce que l'écran tient sans lui. Trois secondes nues au moins : avant, on ne sait pas.
    if dessine {
      let nues = sans.reduce(0, +)
      allumees.append(nues >= 3 && Float(n) < Self.PART * Float(Self.mediane(sans) ?? 0))
      if allumees.count > Self.SUR { allumees.removeFirst() }
    }
    if cameraLente {
      pourquoi = "camera"
    } else if chaleur >= Self.CHAUD {
      pourquoi = "chaleur"
    } else if dernieres.filter({ $0 }).count >= Self.ASSEZ {
      pourquoi = "ecran"
    } else if allumees.filter({ $0 }).count >= Self.ASSEZ {
      pourquoi = "couche"
    } else {
      return false
    }
    a = avec.reduce(0, +) + sans.reduce(0, +)
    return true
  }

  static func mediane(_ tas: [Int]) -> Int? {
    let n = tas.reduce(0, +)
    guard n > 0 else { return nil }
    var vus = 0
    for (k, c) in tas.enumerated() {
      vus += c
      if vus * 2 >= n { return k }
    }
    return nil
  }

  /// Des nombres, pour le diagnostic.
  func enNombres() -> [String: Any] {
    var out: [String: Any] = ["secondesAvec": avec.reduce(0, +), "secondesSans": sans.reduce(0, +)]
    if let m = Self.mediane(avec) { out["imagesAvec"] = m }
    if let m = Self.mediane(sans) { out["imagesSans"] = m }
    if let p = pourquoi { out["retire"] = p }
    if let a = a { out["retireA"] = a }
    return out
  }
}

/**
 SI L'APP S'ARRÊTE NET pendant qu'il dessine, rien ne peut le rattraper sur le
 moment : le relevé suivant part donc sans lui, avec l'écran d'Apple nu. Un seul
 arrêt peut venir d'ailleurs, on lui redonne ensuite sa chance ; deux sans un
 relevé réussi entre-temps, et cette version de l'app ne l'allume plus.
 */
struct FiletDeLHabillage: Equatable {
  var enCours = false
  var pannes = 0
  var version = ""

  /// Au départ d'un relevé : peut-il s'allumer ?
  mutating func partir(version: String) -> Bool {
    if version != self.version { (pannes, self.version, enCours) = (0, version, false) }
    if enCours {
      pannes += 1
      enCours = false
      return false
    }
    return pannes < 2
  }

  mutating func dessine() { enCours = true }
  /// Arrêté comme prévu : pause, « Terminer », abandon, retrait, app mise de côté.
  mutating func arret() { enCours = false }
  /// Un relevé mené au bout avec lui.
  mutating func reussi() { (enCours, pannes) = (false, 0) }
}
