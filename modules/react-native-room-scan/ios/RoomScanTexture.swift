import Foundation
import ARKit
import CoreVideo
import QuartzCore
import RoomPlan
import simd

/**
 Incidence minimale pour retenir un échantillon (cosinus de l'angle de vue).

 À 0,25, on acceptait jusqu'à 75 degrés de biais : un mur vu presque par la
 tranche, où un demi-degré d'erreur de pose déplace le point visé de vingt
 centimètres — assez pour lire le sol, le canapé, ou le mur d'à côté. À
 0,5, on ne retient que ce qu'on regarde à moins de soixante degrés.
 */
private let kMinIncidence: Float = 0.5

/**
 Relevé des couleurs de la pièce pendant le scan.

 RoomPlan ne rend que de la géométrie : le modèle exporté est uniformément
 blanc. On échantillonne donc en parallèle les images de la caméra ARKit et
 on projette les surfaces détectées dedans, ce qui donne pour chaque mur une
 petite grille de couleurs (une « texture » très basse résolution), une
 couleur moyenne par meuble, et une carte de couleurs du sol.

 Tout est fait en lecture seule sur la session ARKit de RoomPlan : on lit
 `currentFrame` à cadence réduite, sans jamais devenir son delegate — la
 capture RoomPlan n'est donc pas perturbée.
 */
@available(iOS 16.0, *)
final class RoomColorSampler {

  static let shared = RoomColorSampler()

  /// Résolution de la grille relevée sur un mur (le long × en hauteur).
  private static let wallCols = 6
  private static let wallRows = 4
  /// Côté d'une case du sol, en mètres.
  private static let floorCell: Float = 0.4
  /**
   Cadence de lecture des images (Hz).

   Trois fois par seconde, un mur traversé en marchant ne recevait que
   quelques relevés par case — trop peu pour que la médiane fasse son
   office. Cinq, c'est encore imperceptible sur la capture RoomPlan (on ne
   fait que LIRE `currentFrame`) et ça double presque la matière.
   */
  private static let rate = 5.0

  /**
   ON NE LIT L'IMAGE QUE SI L'ŒIL A BOUGÉ.

   Téléphone immobile — on lit la consigne, on regarde le compteur —, cinq
   lectures par seconde donnaient cinq fois la même image, pour la même
   médiane. Deux centimètres ou un degré : en deçà, rien de neuf à relever,
   et l'on n'a même pas verrouillé le tampon de la caméra (`PoseLue`).
   */
  private var dernierePose = PoseLue()

  // MARK: - Accumulateurs

  /// Combien d'échantillons on garde par case, et le minimum pour trancher.
  private static let maxSamples = 24
  private static let minSamples = 4

  /**
   LE MÊME LOT RENOUVELÉ POUR LES MURS, LES MEUBLES ET LE SOL.

   Le sol gardait ses vingt-quatre PREMIERS relevés par case : ceux de
   l'entrée, de loin et de biais, et plus rien des vues prises ensuite au
   milieu de la pièce. Une fois le lot plein, une vue nouvelle sur quatre
   remplace un relevé au hasard — en place, sans recopier le lot.
   */
  private static func garder<C>(_ c: C, dans lot: inout [C]) {
    if lot.count < maxSamples {
      lot.append(c)
    } else if Int.random(in: 0..<4) == 0 {
      lot[Int.random(in: 0..<lot.count)] = c
    }
  }

  /**
   L'ACCUMULATEUR GARDE LES ÉCHANTILLONS, il ne les moyenne plus.

   Une moyenne se laisse tirer par n'importe quoi : un seul relevé pris sur
   le canapé qui masque le bas du mur, et la case entière vire au bleu
   nuit. Une médiane, non — il faudrait que la MOITIÉ des relevés soient
   faux pour la tromper, et si la moitié d'une case est cachée par un
   meuble, c'est qu'on n'aurait pas dû la relever du tout.

   C'est le même raisonnement que pour la tache de neuf pixels, appliqué
   cette fois à la durée : on scanne une pièce en marchant, chaque case
   est vue sous des angles et des éclairages différents, et parmi ces vues
   il y en a toujours quelques-unes qui ne montrent pas le mur.
   */
  private struct Accum {
    /// La couleur, et en quatrième (`w`) de combien le point est devant le plan
    /// (voir `PeintureDuMur`) : la place était perdue, elle ne coûte rien.
    var samples: [[SIMD4<Float>]]
    /// Repères géométriques : servent à rattacher un relevé à la surface
    /// finale quand RoomPlan a renuméroté ses identifiants au post-traitement.
    var center = SIMD3<Float>(repeating: 0)
    var axis = SIMD3<Float>(repeating: 0)

    init(cells: Int) {
      samples = Array(repeating: [], count: cells)
    }

    mutating func add(_ i: Int, _ c: SIMD4<Float>) {
      /*
        VINGT-QUATRE RELEVÉS PAR CASE, RENOUVELÉS. On gardait les vingt-quatre
        PREMIERS : la couleur d'un meuble était celle des deux premières vues,
        souvent lointaines et de biais. Une fois le lot plein, une vue
        nouvelle sur quatre remplace un relevé au hasard : le lot suit le
        scan, et la mémoire ne monte plus.
      */
      RoomColorSampler.garder(c, dans: &samples[i])
    }

    /// La médiane d'un lot, canal par canal.
    static func median(_ lot: [SIMD3<Float>]) -> SIMD3<Float>? {
      guard !lot.isEmpty else { return nil }
      let r = lot.map { $0.x }.sorted()
      let g = lot.map { $0.y }.sorted()
      let b = lot.map { $0.z }.sorted()
      let k = lot.count / 2
      return SIMD3(r[k], g[k], b[k])
    }

    static func median(_ lot: [SIMD4<Float>]) -> SIMD3<Float>? {
      let couleurs: [SIMD3<Float>] = lot.map { SIMD3<Float>($0.x, $0.y, $0.z) }
      return median(couleurs)
    }

    /// De combien une case est devant le plan, en médiane ; `nil` : pas assez vue.
    func ecart(_ i: Int) -> Float? {
      guard samples[i].count >= RoomColorSampler.minSamples else { return nil }
      return samples[i].map { $0.w }.sorted()[samples[i].count / 2]
    }

    /// La couleur DOMINANTE de la surface : la médiane de tout ce qu'on a vu.
    var overall: SIMD3<Float>? {
      Accum.median(samples.flatMap { $0 })
    }

    /**
     La couleur d'une case — seulement si on l'a assez vue.

     Sous quatre relevés, on ne tranche pas : la case reprend la couleur
     dominante de la surface. C'est ce qui fait qu'un mur uni sort UNI,
     au lieu du damier qu'on obtenait en donnant à chaque case le peu
     qu'elle avait vu.
     */
    func cell(_ i: Int) -> SIMD3<Float>? {
      guard samples[i].count >= RoomColorSampler.minSamples else { return nil }
      return Accum.median(samples[i])
    }
  }

  /*
    EN ARRIÈRE-PLAN, ET LE DIT. Sans qualité de service, la file prenait la
    priorité par défaut — au-dessus du travail que RoomPlan lui-même range
    en `.utility`. Le relevé des couleurs ne doit jamais passer devant lui.
  */
  private let queue = DispatchQueue(label: "com.roomscan.color", qos: .utility)
  private var timer: DispatchSourceTimer?
  /**
   LE TÉLÉPHONE CHAUFFE DÉJÀ : ON LUI LAISSE DE L'AIR.

   RoomPlan fait tourner caméra, LiDAR et réseau de neurones à plein ; nos
   lectures s'y ajoutent. Quand le système dit « sérieux », on ne lit plus
   qu'un battement sur deux ; « critique », plus du tout — mieux vaut des
   couleurs moins nourries qu'un scan que le système bride ou interrompt.
   */
  private var battement = 0
  /**
   LA PROFONDEUR DES MURS, ACCUMULÉE — la matière de rechange du relief (voir
   `MemoireDeProfondeur`). Prise ici, dans l'image que ce releveur tient déjà :
   un lecteur de plus sur la session coûterait une image de plus à ARKit.
   */
  private var memoire = MemoireDeProfondeur()
  /// La session qui l'a rempli : une autre a une autre origine, il repart de zéro.
  private weak var sessionDuNuage: ARSession?
  private weak var session: ARSession?
  private var room: CapturedRoom?
  private var walls: [UUID: Accum] = [:]
  private var objects: [UUID: Accum] = [:]
  /// Sol : grille monde à pas fixe, la pièce peut grandir en cours de scan.
  /**
   Le sol, case par case — et lui aussi garde ses échantillons.

   Une case de sol est vue depuis le couloir, depuis la porte, depuis le
   milieu de la pièce : entre-temps, un pied de table ou une chaise passe
   dans le champ. La médiane écarte ces vues-là ; la moyenne les mélangeait
   au parquet.
   */
  private var floorTiles: [Int64: [SIMD3<Float>]] = [:]
  /// Le dessus des meubles bas, case par case : c'est là qu'une plaque de cuisson se voit.
  private var dessus = MemoireDesDessus()
  private var images = 0

  /**
   LES COULEURS DES PIÈCES DÉJÀ LIVRÉES, chacune dans le repère de son scan.
   « Scanner une autre pièce » les effaçait, et la couleur d'un mur se
   retrouvait par sa place dans un AUTRE monde : la première chambre prenait
   les teintes de la seconde (voir `Reperes`).
   */
  private struct Releve {
    var walls: [UUID: Accum] = [:]
    var objects: [UUID: Accum] = [:]
    var sol: [Int64: [SIMD3<Float>]] = [:]
    var dessus = MemoireDesDessus()
  }
  private var anciens: [Int: Releve] = [:]
  private var repere = 0

  private var tous: [Int: Releve] {
    guard !(walls.isEmpty && objects.isEmpty && floorTiles.isEmpty) else { return anciens }
    return anciens.merging([repere: Releve(walls: walls, objects: objects, sol: floorTiles, dessus: dessus)]) { _, b in b }
  }

  // MARK: - Cycle de vie

  /// Démarre la lecture périodique sur la session ARKit de RoomPlan.
  func attach(to session: ARSession, repere: Int) {
    queue.async {
      self.session = session
      if self.repere != repere {
        self.anciens = self.tous
        self.repartir(self.anciens.removeValue(forKey: repere) ?? Releve())
        self.repere = repere
      }
      if self.sessionDuNuage !== session {
        self.memoire.vider()
        self.sessionDuNuage = session
      }
      guard self.timer == nil else { return }
      let t = DispatchSource.makeTimerSource(queue: self.queue)
      // Une marge de 12 % de la période : le système peut caler nos réveils
      // sur les siens au lieu de rallumer un cœur exprès pour nous.
      let periode: Double = 1.0 / Self.rate
      let marge = DispatchTimeInterval.milliseconds(Int(periode * 120))
      t.schedule(deadline: .now() + 0.5, repeating: periode, leeway: marge)
      t.setEventHandler { [weak self] in self?.tick() }
      t.resume()
      self.timer = t
    }
  }

  func detach() {
    queue.async {
      self.timer?.cancel()
      self.timer = nil
      self.session = nil
    }
  }

  /// Le relevé est jeté : sa profondeur aussi.
  func oublierLaProfondeur() {
    queue.async {
      self.memoire.vider()
    }
  }

  /// Un nouveau scan repart de zéro ; une pièce de plus garde les pièces livrées.
  func reset(garder: Set<Int>) {
    queue.async {
      self.anciens = self.tous.filter { garder.contains($0.key) }
      self.repartir(Releve())
      self.repere = -1
      self.memoire.vider()
    }
  }

  private func repartir(_ r: Releve) {
    walls = r.walls
    objects = r.objects
    floorTiles = r.sol
    dessus = r.dessus
    room = nil
    dernierePose = PoseLue()
  }

  /// Dernier état connu de la pièce (émis par RoomPlan en temps réel).
  func update(room: CapturedRoom) {
    queue.async { self.room = room }
  }

  // MARK: - Échantillonnage

  private func tick() {
    battement &+= 1
    switch ProcessInfo.processInfo.thermalState {
    case .critical:
      return
    case .serious:
      if battement % 2 != 0 { return }
    default:
      break
    }
    guard let session = session, let ici = Self.pose(session) else { return }
    guard dernierePose.neuve(ici.position, ici.allure.visee) else { return }
    queue.asyncAfter(deadline: .now() + Allure.ECART) { [weak self] in self?.regarder(ici.allure) }
  }

  /// Le second coup d'œil : l'image, et la vitesse où elle a été prise.
  private func regarder(_ avant: Allure) {
    guard let session = session, let prise = Self.lire(session) else { return }
    guard case .normal = prise.camera.trackingState else { return }
    /*
      SANS PROFONDEUR, RIEN À RELEVER — et rien à verrouiller. Chaque
      échantillon serait refusé faute de profondeur : on s'arrête avant de
      toucher au tampon de la caméra, et sans compter cette pose comme vue.
    */
    guard let profondeur = prise.profondeur else { return }
    let m = prise.camera.transform
    let position = SIMD3<Float>(m.columns.3.x, m.columns.3.y, m.columns.3.z)
    let visee = SIMD3<Float>(m.columns.2.x, m.columns.2.y, m.columns.2.z)
    guard let vitesse = avant.vitesse(Allure(quand: prise.quand, visee: visee)) else { return }
    guard dernierePose.neuve(position, visee) else { return }
    guard let img = FrameImage(camera: prise.camera, image: prise.image, donnees: profondeur) else { return }
    dernierePose.lue(position, visee, vitesse: vitesse)
    defer { img.release() }

    // La profondeur n'attend pas RoomPlan : le haut du mur balayé avant qu'il n'annonce la fenêtre compte.
    img.verser(dans: &memoire, vitesse: vitesse)
    guard let room = room else { return }
    for wall in room.walls {
      sampleSurface(wall, img: img)
    }
    sampleFloor(room, img: img)
    for object in room.objects {
      sampleObject(object, img: img)
      // Une image sur deux suffit : ces cases se remplissent vite.
      if images % 2 == 0 { sampleTop(object, img: img) }
    }
    images &+= 1
  }

  /*
    LA CAMÉRA, L'IMAGE ET LA PROFONDEUR — PAS LA PRISE ENTIÈRE. Comme pour
    les photos des murs (`PhotographeDesMurs.lire`) : une `ARFrame` retient
    aussi ses ancres, ses points et son estimation de lumière, et la garder
    pendant tout le relevé d'une pièce (des milliers d'échantillons) privait
    ARKit d'une prise qu'il recycle. On n'en garde que les trois tampons
    utiles ; la prise elle-même est rendue en sortant d'ici, même si ARKit
    l'avait mise en libération différée.
  */
  private static func lire(
    _ session: ARSession
  ) -> (camera: ARCamera, image: CVPixelBuffer, profondeur: ARDepthData?, quand: TimeInterval)? {
    autoreleasepool { () -> (camera: ARCamera, image: CVPixelBuffer, profondeur: ARDepthData?, quand: TimeInterval)? in
      guard let frame = session.currentFrame else { return nil }
      return (frame.camera, frame.capturedImage, frame.sceneDepth ?? frame.smoothedSceneDepth, frame.timestamp)
    }
  }

  /// Où est l'œil, où il vise, et quand — sans retenir aucun tampon de l'image.
  private static func pose(_ session: ARSession) -> (position: SIMD3<Float>, allure: Allure)? {
    autoreleasepool { () -> (position: SIMD3<Float>, allure: Allure)? in
      guard let frame = session.currentFrame else { return nil }
      let m = frame.camera.transform
      return (
        SIMD3<Float>(m.columns.3.x, m.columns.3.y, m.columns.3.z),
        Allure(quand: frame.timestamp, visee: SIMD3<Float>(m.columns.2.x, m.columns.2.y, m.columns.2.z))
      )
    }
  }

  /// Un mur : grille régulière sur sa face, cases indexées ligne par ligne
  /// (ligne 0 = haut, colonne 0 = extrémité « A » du segment).
  private func sampleSurface(_ s: CapturedRoom.Surface, img: FrameImage) {
    let cols = Self.wallCols
    let rows = Self.wallRows
    /*
      SORTI DU DICTIONNAIRE LE TEMPS DU RELEVÉ. Copié, le lot avait deux
      propriétaires — le dictionnaire et nous — et le premier ajout recopiait
      ses vingt-quatre cases à chaque passage. Retiré puis remis, il n'en a
      qu'un : on écrit en place.
    */
    var acc = walls.removeValue(forKey: s.identifier) ?? Accum(cells: cols * rows)
    let w = s.dimensions.x
    let h = s.dimensions.y
    let m = s.transform
    acc.center = SIMD3(m.columns.3.x, m.columns.3.y, m.columns.3.z)
    acc.axis = normalize(SIMD3(m.columns.0.x, m.columns.0.y, m.columns.0.z))
    let normal = normalize(SIMD3(m.columns.2.x, m.columns.2.y, m.columns.2.z))

    for row in 0..<rows {
      for col in 0..<cols {
        let u = (Float(col) + 0.5) / Float(cols) * w - w / 2
        let v = h / 2 - (Float(row) + 0.5) / Float(rows) * h
        let world4 = m * SIMD4<Float>(u, v, 0, 1)
        let world = SIMD3(world4.x, world4.y, world4.z)
        if let c = img.color(at: world, normal: normal) {
          acc.add(row * cols + col, c)
        }
      }
    }
    walls[s.identifier] = acc
  }

  /// Le sol : grille monde à pas fixe. iOS 17 donne les surfaces de sol ;
  /// avant, on retombe sur le plan passant par la base des murs.
  private func sampleFloor(_ room: CapturedRoom, img: FrameImage) {
    let up = SIMD3<Float>(0, 1, 0)
    var planes: [(y: Float, minX: Float, maxX: Float, minZ: Float, maxZ: Float)] = []

    if #available(iOS 17.0, *), !room.floors.isEmpty {
      for f in room.floors {
        let m = f.transform
        let c = SIMD3(m.columns.3.x, m.columns.3.y, m.columns.3.z)
        // Le sol est orienté librement : on couvre un carré englobant plutôt
        // que de tourner la grille. Les cases hors pièce sont écartées par la
        // profondeur, ou tombent sur le bas d'un mur — sans conséquence.
        let half = max(f.dimensions.x, f.dimensions.y) / 2
        planes.append((c.y, c.x - half, c.x + half, c.z - half, c.z + half))
      }
    } else if !room.walls.isEmpty {
      var y = Float.greatestFiniteMagnitude
      var minX = Float.greatestFiniteMagnitude, maxX = -Float.greatestFiniteMagnitude
      var minZ = Float.greatestFiniteMagnitude, maxZ = -Float.greatestFiniteMagnitude
      for wall in room.walls {
        let m = wall.transform
        let c = SIMD3(m.columns.3.x, m.columns.3.y, m.columns.3.z)
        y = min(y, c.y - wall.dimensions.y / 2)
        let axis = SIMD3(m.columns.0.x, m.columns.0.y, m.columns.0.z)
        let half = wall.dimensions.x / 2
        for sign in [Float(-1), 1] {
          minX = min(minX, c.x + axis.x * half * sign)
          maxX = max(maxX, c.x + axis.x * half * sign)
          minZ = min(minZ, c.z + axis.z * half * sign)
          maxZ = max(maxZ, c.z + axis.z * half * sign)
        }
      }
      planes.append((y, minX, maxX, minZ, maxZ))
    }

    let cell = Self.floorCell
    /*
      SEULEMENT LE SOL À PORTÉE. Au-delà de cinq mètres, une case est refusée
      de toute façon (voir `color`) ; un grand logement en faisait pourtant
      parcourir des milliers, cinq fois par seconde.
    */
    let portee: Float = 5
    for brut in planes {
      let p = (
        y: brut.y,
        minX: max(brut.minX, img.camPos.x - portee), maxX: min(brut.maxX, img.camPos.x + portee),
        minZ: max(brut.minZ, img.camPos.z - portee), maxZ: min(brut.maxZ, img.camPos.z + portee))
      guard p.minX < p.maxX, p.minZ < p.maxZ else { continue }
      // Garde-fou : une détection aberrante ne doit pas lancer un balayage
      // de plusieurs milliers de cases par image.
      guard brut.maxX - brut.minX < 40, brut.maxZ - brut.minZ < 40 else { continue }
      var i = Int(floor(p.minX / cell))
      let iMax = Int(floor(p.maxX / cell))
      while i <= iMax {
        var j = Int(floor(p.minZ / cell))
        let jMax = Int(floor(p.maxZ / cell))
        while j <= jMax {
          let world = SIMD3<Float>(
            (Float(i) + 0.5) * cell, p.y, (Float(j) + 0.5) * cell)
          if let c = img.color(at: world, normal: up) {
            let key = (Int64(i) << 32) | Int64(UInt32(bitPattern: Int32(j)))
            // En place, un seul accès : le lot suit le scan sans être recopié.
            Self.garder(SIMD3<Float>(c.x, c.y, c.z), dans: &floorTiles[key, default: []])
          }
          j += 1
        }
        i += 1
      }
    }
  }

  /**
   UN MEUBLE : SON DESSUS ET SES CÔTÉS, chacun sa couleur — case 0 le dessus,
   case 1 les flancs. Le plateau d'une table n'a pas la couleur de son
   piètement, le dessus d'un buffet pas celle de ses façades : une seule
   médiane pour tout le meuble les mélangeait.
   */
  private func sampleObject(_ o: CapturedRoom.Object, img: FrameImage) {
    // Retiré puis remis, comme pour un mur : le lot s'écrit en place.
    var acc = objects.removeValue(forKey: o.identifier) ?? Accum(cells: 2)
    let m = o.transform
    acc.center = SIMD3(m.columns.3.x, m.columns.3.y, m.columns.3.z)
    let d = o.dimensions
    // Dessus + quatre flancs, 2 × 2 points chacun.
    let faces: [(SIMD3<Float>, SIMD3<Float>, SIMD3<Float>)] = [
      (SIMD3(0, d.y / 2, 0), SIMD3(d.x / 2, 0, 0), SIMD3(0, 0, d.z / 2)),
      (SIMD3(0, 0, d.z / 2), SIMD3(d.x / 2, 0, 0), SIMD3(0, d.y / 2, 0)),
      (SIMD3(0, 0, -d.z / 2), SIMD3(d.x / 2, 0, 0), SIMD3(0, d.y / 2, 0)),
      (SIMD3(d.x / 2, 0, 0), SIMD3(0, 0, d.z / 2), SIMD3(0, d.y / 2, 0)),
      (SIMD3(-d.x / 2, 0, 0), SIMD3(0, 0, d.z / 2), SIMD3(0, d.y / 2, 0)),
    ]
    for (k, (center, ax1, ax2)) in faces.enumerated() {
      let nLocal = cross(ax1, ax2)
      guard length(nLocal) > 1e-5 else { continue }
      let n4 = m * SIMD4<Float>(nLocal.x, nLocal.y, nLocal.z, 0)
      let normal = normalize(SIMD3(n4.x, n4.y, n4.z))
      for su in [Float(-0.45), 0.45] {
        for sv in [Float(-0.45), 0.45] {
          let local = center + ax1 * su + ax2 * sv
          let w4 = m * SIMD4<Float>(local.x, local.y, local.z, 1)
          if let c = img.color(at: SIMD3(w4.x, w4.y, w4.z), normal: normal) {
            acc.add(k == 0 ? 0 : 1, c)
          }
        }
      }
    }
    objects[o.identifier] = acc
  }

  /// Un rangement à hauteur de plan de travail : son dessus, case par case (voir `MemoireDesDessus`).
  private func sampleTop(_ o: CapturedRoom.Object, img: FrameImage) {
    guard case .storage = o.category, MemoireDesDessus.HAUTEURS.contains(o.dimensions.y) else { return }
    let m = o.transform.columns.3
    let y = m.y + o.dimensions.y / 2
    // Trop loin, ou vu du dessous : pas la peine de parcourir ses cases.
    let (dx, dz) = (m.x - img.camPos.x, m.z - img.camPos.z)
    guard img.camPos.y > y + 0.15, dx * dx + dz * dz < 9 else { return }
    for c in MemoireDesDessus.sous(LectureDuRelief.Boite(transform: o.transform, dimensions: o.dimensions)) where !dessus.pleine(c.cle) {
      guard let lu = img.dessus(at: SIMD3<Float>(c.x, y, c.z)) else { continue }
      dessus.noter(c.cle, clarte: lu.clarte, vue: lu.vue)
    }
  }

  // MARK: - Résultat

  /// Le dessus d'un meuble bas, case par case : du passage qui l'a le mieux vu.
  func plateau(for o: CapturedRoom.Object, places: [Reperes.Place]) -> [String: Any]? {
    guard case .storage = o.category, MemoireDesDessus.HAUTEURS.contains(o.dimensions.y) else { return nil }
    let boite = LectureDuRelief.Boite(transform: o.transform, dimensions: o.dimensions)
    return queue.sync { () -> [String: Any]? in
      let releves = tous
      let lus = places.compactMap { releves[$0.repere]?.dessus.plateau(boite, pose: $0.pose) }
      func vues(_ p: [String: Any]) -> Int { (p["clarte"] as? [Int] ?? []).filter { $0 >= 0 }.count }
      return lus.max { vues($0) < vues($1) }
    }
  }

  /// Ce qu'on a déjà lu de ces endroits (voir `EndroitDuScan`), sur notre file ; la réponse arrive sur le fil principal.
  func lire(_ endroits: [EndroitDuScan], _ rendre: @escaping ([LuDeLEndroit]) -> Void) {
    queue.async {
      let lus = self.memoire.lus(endroits)
      DispatchQueue.main.async { rendre(lus) }
    }
  }

  /// La profondeur accumulée, rendue une fois : sa mémoire repart avec elle.
  func rendreLaProfondeur() -> (points: [SIMD3<Float>], memoire: MemoireDeProfondeur) {
    queue.sync { () -> (points: [SIMD3<Float>], memoire: MemoireDeProfondeur) in
      let rendu = (points: memoire.points(), memoire: memoire)
      memoire.vider()
      return rendu
    }
  }

  /// Couleur et texture d'une surface finale, prêtes pour le pont JS.
  /// `baies` : les portes et fenêtres du plan livré, dont l'emprise ne dit rien du mur.
  func payload(for s: CapturedRoom.Surface, places: [Reperes.Place], baies: [CapturedRoom.Surface]) -> [String: Any] {
    queue.sync { () -> [String: Any] in
      guard let acc = match(s, places) else { return [:] }
      guard let mean = acc.overall else { return [:] }
      var out: [String: Any] = ["color": Self.hex(mean)]
      let cols = Self.wallCols
      let rows = Self.wallRows
      if acc.samples.count == cols * rows {
        // Les cases jamais vues reprennent la moyenne : pas de trou noir.
        let texels = (0..<(cols * rows)).map { Self.hex(acc.cell($0) ?? mean) }
        // Et chacune dit ce qu'elle vaut : jamais vue, le mur, une baie, ou devant le mur.
        func boite(_ x: CapturedRoom.Surface) -> LectureDuRelief.Boite {
          LectureDuRelief.Boite(transform: x.transform, dimensions: x.dimensions)
        }
        let cases = PeintureDuMur.cases(
          ecarts: (0..<(cols * rows)).map { acc.ecart($0) }, colonnes: cols, lignes: rows, sur: boite(s), baies: baies.map(boite))
        out["texture"] = ["cols": cols, "rows": rows, "texels": texels, "cases": cases]
      }
      return out
    }
  }

  /// Le dessus et les côtés d'un meuble, chacun sa couleur, quand on les a assez vus.
  func couleurs(for o: CapturedRoom.Object) -> [String: String] {
    queue.sync { () -> [String: String] in
      guard let acc = tous.values.lazy.compactMap({ $0.objects[o.identifier] }).first,
            acc.samples.count >= 2 else { return [:] }
      var out: [String: String] = [:]
      if let dessus = acc.cell(0) { out["dessus"] = Self.hex(dessus) }
      if let cotes = acc.cell(1) { out["cotes"] = Self.hex(cotes) }
      return out
    }
  }

  func color(for o: CapturedRoom.Object, places: [Reperes.Place]) -> String? {
    queue.sync { () -> String? in
      let tous = self.tous
      if let mean = tous.values.lazy.compactMap({ $0.objects[o.identifier]?.overall }).first { return Self.hex(mean) }
      // Même renumérotation qu'au post-traitement des murs : on rattache le
      // relevé au meuble le plus proche, à défaut d'identifiant commun.
      let m = o.transform
      let center = SIMD3(m.columns.3.x, m.columns.3.y, m.columns.3.z)
      var best: (SIMD3<Float>, Float)?
      for p in places {
        for acc in (tous[p.repere]?.objects ?? [:]).values {
          let d = distance(p.pose.placer(acc.center), center)
          guard d < 0.4, d < best?.1 ?? .infinity, let mean = acc.overall else { continue }
          best = (mean, d)
        }
      }
      return best.map { Self.hex($0.0) }
    }
  }

  /**
   Carte de couleurs du sol, recadrée sur les cases réellement relevées.

   La carte couvre tout le scan : le rendu ne peint que les cases tombant
   dans le contour d'une pièce, la découpe se fait donc côté JS.
   */
  func floorPayload(places: [Reperes.Place]) -> [String: Any]? {
    queue.sync { () -> [String: Any]? in
      let cell = Self.floorCell
      let floorTiles = Reperes.sol(tous.mapValues { $0.sol }, places: places, cote: cell)
      guard !floorTiles.isEmpty else { return nil }
      var i0 = Int.max, i1 = Int.min, j0 = Int.max, j1 = Int.min
      var total = SIMD3<Float>(repeating: 0)
      var n = 0
      for (key, value) in floorTiles {
        let i = Int(key >> 32)
        let j = Int(Int32(bitPattern: UInt32(truncatingIfNeeded: key)))
        i0 = min(i0, i); i1 = max(i1, i)
        j0 = min(j0, j); j1 = max(j1, j)
        for c in value {
          total += c
          n += 1
        }
      }
      guard n > 0, i0 <= i1, j0 <= j1 else { return nil }
      let mean = total / Float(n)
      let cols = i1 - i0 + 1
      let rows = j1 - j0 + 1
      // Au-delà, la grille pèse plus qu'elle n'apporte au rendu.
      guard cols <= 64, rows <= 64 else { return ["color": Self.hex(mean)] }

      var texels: [String] = []
      texels.reserveCapacity(cols * rows)
      for j in j0...j1 {
        for i in i0...i1 {
          let key = Reperes.cle(i, j)
          // Sous quatre relevés, la case reste vide : chaque pièce prend la
          // couleur de SES cases (voir `solDeLaPiece`), et la moyenne du
          // logement y aurait voté à la place du carrelage de la cuisine.
          if let lot = floorTiles[key], lot.count >= Self.minSamples,
             let med = Accum.median(lot) {
            texels.append(Self.hex(med))
          } else {
            texels.append("")
          }
        }
      }
      return [
        "color": Self.hex(mean),
        "texture": [
          "cols": cols,
          "rows": rows,
          "texels": texels,
          "minX": Float(i0) * cell,
          "maxX": Float(i1 + 1) * cell,
          "minZ": Float(j0) * cell,
          "maxZ": Float(j1 + 1) * cell,
        ],
      ]
    }
  }

  /// Couleur moyenne de tous les murs : sert à teinter le modèle USDZ.
  func averageWallColor() -> SIMD3<Float>? {
    queue.sync { () -> SIMD3<Float>? in
      var s = SIMD3<Float>(repeating: 0)
      var n = 0
      for r in tous.values {
        for acc in r.walls.values {
          if let m = acc.overall { s += m; n += 1 }
        }
      }
      return n > 0 ? s / Float(n) : nil
    }
  }

  func averageFloorColor() -> SIMD3<Float>? {
    queue.sync { () -> SIMD3<Float>? in
      var s = SIMD3<Float>(repeating: 0)
      var n = 0
      for r in tous.values { for lot in r.sol.values { for c in lot { s += c; n += 1 } } }
      return n > 0 ? s / Float(n) : nil
    }
  }

  /// Rattache une surface finale à son relevé : par identifiant, sinon par
  /// position et orientation (RoomPlan fusionne des murs au post-traitement).
  private func match(_ s: CapturedRoom.Surface, _ places: [Reperes.Place]) -> Accum? {
    let tous = self.tous
    if let direct = tous.values.lazy.compactMap({ $0.walls[s.identifier] }).first { return direct }
    let m = s.transform
    let center = SIMD3(m.columns.3.x, m.columns.3.y, m.columns.3.z)
    let axis = normalize(SIMD3(m.columns.0.x, m.columns.0.y, m.columns.0.z))
    var best: (Accum, Float)?
    // Chaque relevé, amené au plan depuis le repère de SON scan.
    for p in places {
      for acc in (tous[p.repere]?.walls ?? [:]).values {
        let d = distance(p.pose.placer(acc.center), center)
        let a = p.pose.tourner(SIMD2(acc.axis.x, acc.axis.z))
        guard d < 0.7, d < best?.1 ?? .infinity, abs(a.x * axis.x + a.y * axis.z) > 0.94,
              acc.overall != nil else { continue }
        best = (acc, d)
      }
    }
    return best?.0
  }

  /**
   Lumière linéaire → `#RRGGBB`.

   Les couleurs s'accumulent en LINÉAIRE et se rendent en sRGB. Moyenner
   des valeurs déjà encodées en gamma — ce qu'on faisait — tire tout vers
   le gris : deux relevés d'un même mur, l'un à l'ombre l'autre au jour,
   donnaient une teinte plus terne que les deux. C'est la même raison qui
   fait qu'on ne mixe pas des sons en décibels.
   */
  static func hex(_ c: SIMD3<Float>) -> String {
    func srgb(_ v: Float) -> Int {
      let l = max(0, min(1, v))
      let e = l <= 0.0031308 ? l * 12.92 : 1.055 * pow(l, 1 / 2.4) - 0.055
      return Int((e * 255).rounded())
    }
    return String(format: "#%02X%02X%02X", srgb(c.x), srgb(c.y), srgb(c.z))
  }
}

// MARK: - Lecture d'une image caméra

/**
 Une image ARKit prête à être interrogée en coordonnées monde.

 La projection passe par la pose et les intrinsèques de la caméra, donc
 directement dans le repère de `capturedImage` (paysage) : aucune histoire
 d'orientation d'interface à gérer. La carte de profondeur LiDAR est
 requise — sans elle, l'image n'est pas ouverte : elle sert à écarter les
 points cachés par un obstacle.
 */
@available(iOS 16.0, *)
private struct FrameImage {
  let buffer: CVPixelBuffer
  let depth: CVPixelBuffer
  /// La confiance LiDAR de la même prise, quand ARKit la donne.
  let confidence: CVPixelBuffer?
  let width: Int
  let height: Int
  let camPos: SIMD3<Float>
  let camInv: simd_float4x4
  let pose: simd_float4x4
  let fx: Float, fy: Float, cx: Float, cy: Float
  let fullRange: Bool
  /*
    LES ADRESSES, LUES UNE FOIS. Chaque échantillon demandait à Core Video
    l'adresse et le pas de chaque plan, puis la taille de la profondeur :
    une quarantaine d'appels par case, des milliers de cases par passage.
    Les tampons restent verrouillés tant que l'image sert : ces valeurs ne
    bougent pas, on les garde.
  */
  let yBase: UnsafeMutableRawPointer
  let yLigne: Int
  let cBase: UnsafeMutableRawPointer
  let cLigne: Int
  let dBase: UnsafeMutableRawPointer
  let dLigne: Int
  let dWidth: Int
  let dHeight: Int
  let confBase: UnsafeMutableRawPointer?
  let confLigne: Int

  init?(camera: ARCamera, image b: CVPixelBuffer, donnees: ARDepthData) {
    let d = donnees.depthMap
    guard CVPixelBufferGetPlaneCount(b) >= 2 else { return nil }
    guard CVPixelBufferLockBaseAddress(b, .readOnly) == kCVReturnSuccess else {
      return nil
    }
    guard CVPixelBufferLockBaseAddress(d, .readOnly) == kCVReturnSuccess else {
      CVPixelBufferUnlockBaseAddress(b, .readOnly)
      return nil
    }
    guard let yb = CVPixelBufferGetBaseAddressOfPlane(b, 0),
          let cb = CVPixelBufferGetBaseAddressOfPlane(b, 1),
          let db = CVPixelBufferGetBaseAddress(d)
    else {
      CVPixelBufferUnlockBaseAddress(b, .readOnly)
      CVPixelBufferUnlockBaseAddress(d, .readOnly)
      return nil
    }
    buffer = b
    width = CVPixelBufferGetWidth(b)
    height = CVPixelBufferGetHeight(b)
    let fmt = CVPixelBufferGetPixelFormatType(b)
    fullRange = fmt == kCVPixelFormatType_420YpCbCr8BiPlanarFullRange
    yBase = yb
    yLigne = CVPixelBufferGetBytesPerRowOfPlane(b, 0)
    cBase = cb
    cLigne = CVPixelBufferGetBytesPerRowOfPlane(b, 1)
    depth = d
    dBase = db
    dLigne = CVPixelBufferGetBytesPerRow(d)
    let dw = CVPixelBufferGetWidth(d)
    let dh = CVPixelBufferGetHeight(d)
    dWidth = dw
    dHeight = dh

    /*
      LA CONFIANCE DU LIDAR, POINT PAR POINT. Sur une arête, une vitre, un
      miroir ou une surface sombre, la profondeur est une extrapolation : elle
      peut tomber à huit centimètres de l'attendu par hasard. ARKit le dit
      dans sa carte de confiance — même grille, un octet par point. Absente
      ou illisible, on fait comme avant : la profondeur seule tranche.
    */
    var conf: CVPixelBuffer?
    var qBase: UnsafeMutableRawPointer?
    var qLigne = 0
    if let q = donnees.confidenceMap,
       CVPixelBufferGetWidth(q) == dw, CVPixelBufferGetHeight(q) == dh,
       CVPixelBufferGetPixelFormatType(q) == kCVPixelFormatType_OneComponent8,
       CVPixelBufferLockBaseAddress(q, .readOnly) == kCVReturnSuccess {
      if let base = CVPixelBufferGetBaseAddress(q) {
        conf = q
        qBase = base
        qLigne = CVPixelBufferGetBytesPerRow(q)
      } else {
        CVPixelBufferUnlockBaseAddress(q, .readOnly)
      }
    }
    confidence = conf
    confBase = qBase
    confLigne = qLigne

    let t = camera.transform
    camPos = SIMD3(t.columns.3.x, t.columns.3.y, t.columns.3.z)
    camInv = t.inverse
    pose = t
    let k = camera.intrinsics
    fx = k.columns.0.x
    fy = k.columns.1.y
    cx = k.columns.2.x
    cy = k.columns.2.y
  }

  func release() {
    CVPixelBufferUnlockBaseAddress(buffer, .readOnly)
    CVPixelBufferUnlockBaseAddress(depth, .readOnly)
    if let q = confidence { CVPixelBufferUnlockBaseAddress(q, .readOnly) }
  }

  /// La profondeur de cette image, versée dans la mémoire du scan. Sans carte de confiance, rien n'est sûr : rien.
  func verser(dans memoire: inout MemoireDeProfondeur, vitesse: Float) {
    guard let qb = confBase else { return }
    let ex = Float(dWidth) / Float(width)
    let ey = Float(dHeight) / Float(height)
    memoire.verser(
      profondeur: UnsafeRawPointer(dBase), ligne: dLigne, confiance: UnsafeRawPointer(qb), ligneConfiance: confLigne,
      oeil: MemoireDeProfondeur.Oeil(
        position: camPos, inverse: camInv, fx: fx * ex, fy: fy * ey, cx: cx * ex, cy: cy * ey,
        largeur: Float(dWidth), hauteur: Float(dHeight), vitesse: vitesse),
      pose: pose)
  }

  /// Couleur (0…255 par canal) du point monde, ou nil s'il n'est pas
  /// visible : hors champ, vu de trop biais, ou caché par un obstacle. En
  /// quatrième, de combien le point mesuré est devant la surface, en mètres.
  func color(at world: SIMD3<Float>, normal: SIMD3<Float>) -> SIMD4<Float>? {
    let toCam = camPos - world
    let dist = length(toCam)
    // Au-delà de cinq mètres, un pixel couvre plusieurs centimètres de mur
    // et la moindre erreur de pose fait lire autre chose.
    guard dist > 0.2, dist < 5 else { return nil }
    // Le signe de la normale dépend de la convention RoomPlan : on ne
    // regarde que l'incidence. L'occultation est traitée par la profondeur.
    let incidence = abs(dot(normal, toCam / dist))
    guard incidence > kMinIncidence else { return nil }

    let p = camInv * SIMD4<Float>(world.x, world.y, world.z, 1)
    // Repère ARKit : +X à droite, +Y en haut, −Z devant l'objectif.
    let z = -p.z
    guard z > 0.15 else { return nil }
    let u = fx * (p.x / z) + cx
    let v = fy * (-p.y / z) + cy
    let ix = Int(u.rounded())
    let iy = Int(v.rounded())
    // Marge de bord : les pixels extrêmes sont les plus déformés.
    // La marge couvre la tache lue : deux pixels de part et d'autre.
    guard ix >= 10, iy >= 10, ix < width - 10, iy < height - 10 else { return nil }

    /**
     LA PROFONDEUR EST OBLIGATOIRE, ET ELLE DOIT TOMBER JUSTE.

     Elle était facultative — pas de carte de profondeur, pas de vérification
     — et tolérait vingt-cinq centimètres d'écart. Autant dire qu'un canapé
     devant un mur passait pour le mur : c'est exactement ce qu'on voyait,
     un damier de beiges et de gris sur une cloison peinte en vert uni.

     Désormais : sans profondeur, pas d'échantillon ; et le point doit se
     trouver à huit centimètres près de là où la géométrie l'attend. On
     relève moins de cases — celles qui restent disent la vérité, et une
     case sans relevé reprend la teinte dominante de sa surface.
     */
    let dw = dWidth
    let dh = dHeight
    let dx = min(dw - 1, max(0, Int(u / Float(width) * Float(dw))))
    let dy = min(dh - 1, max(0, Int(v / Float(height) * Float(dh))))
    let row = dBase
      .advanced(by: dy * dLigne)
      .assumingMemoryBound(to: Float32.self)
    let measured = row[dx]
    guard measured > 0.05, abs(measured - z) < 0.08 else { return nil }
    // Au même point de la grille, le LiDAR doit être au moins moyennement sûr.
    if let qb = confBase {
      let niveau = qb.advanced(by: dy * confLigne).assumingMemoryBound(to: UInt8.self)[dx]
      guard Int(niveau) >= ARConfidenceLevel.medium.rawValue else { return nil }
    }

    let ecart = PeintureDuMur.ecart(mesure: measured, attendue: z, distance: incidence * dist)

    /**
     UNE TACHE DE NEUF PIXELS, ET SA MÉDIANE.

     On lisait UN pixel. À main levée, sur une image compressée, ce pixel
     tombe une fois sur trois dans un grain de bruit, un reflet spéculaire
     ou le joint sombre entre deux lés de papier peint — et la case entière
     héritait de cette couleur-là. La médiane d'une petite tache écarte
     ces accidents par construction : il faudrait que la moitié des pixels
     soient faux pour la tromper.
     */
    /*
      NEUF LECTURES DANS UN TAMPON FIXE, SANS TABLEAU. Cette fonction tourne
      des milliers de fois par passage (chaque case de chaque mur, la grille
      du sol) : trois tableaux alloués et un tri par appel pesaient plus que
      la lecture des pixels elle-même. La médiane se prend par un tri par
      insertion de neuf luminances, sur la pile.
    */
    return withUnsafeTemporaryAllocation(of: SIMD3<Float>.self, capacity: 9) { lus in
      withUnsafeTemporaryAllocation(of: Float.self, capacity: 9) { lum in
        var n = 0
        for dy in stride(from: -2, through: 2, by: 2) {
          for dx in stride(from: -2, through: 2, by: 2) {
            let c = yuv(x: ix + dx, y: iy + dy)
            lus[n] = c
            lum[n] = 0.2126 * c.x + 0.7152 * c.y + 0.0722 * c.z
            n += 1
          }
        }
        // Tri par insertion, couleurs et luminances ensemble.
        for i in 1..<n {
          let l = lum[i]
          let c = lus[i]
          var j = i - 1
          while j >= 0 && lum[j] > l {
            lum[j + 1] = lum[j]
            lus[j + 1] = lus[j]
            j -= 1
          }
          lum[j + 1] = l
          lus[j + 1] = c
        }
        return SIMD4<Float>(lineaire(lus[n / 2]), ecart)
      }
    }
  }

  /**
   Un point du DESSUS d'un meuble bas : sa clarté (0…255), et ce que le LiDAR en dit.
   Debout devant un plan de travail, on le voit de biais : jusqu'à soixante-dix degrés,
   un demi-degré d'erreur de pose y fait trois centimètres, moins qu'une case.
   */
  func dessus(at world: SIMD3<Float>) -> (clarte: UInt8, vue: MemoireDesDessus.Vue)? {
    let toCam = camPos - world
    let dist = length(toCam)
    guard dist > 0.2, dist < 3, toCam.y / dist > 0.34 else { return nil }
    let p = camInv * SIMD4<Float>(world.x, world.y, world.z, 1)
    let z = -p.z
    guard z > 0.15 else { return nil }
    let u = fx * (p.x / z) + cx
    let v = fy * (-p.y / z) + cy
    guard u.isFinite, v.isFinite, abs(u) < 100_000, abs(v) < 100_000 else { return nil }
    let ix = Int(u.rounded())
    let iy = Int(v.rounded())
    guard ix >= 10, iy >= 10, ix < width - 10, iy < height - 10 else { return nil }
    let dx = min(dWidth - 1, max(0, Int(u / Float(width) * Float(dWidth))))
    let dy = min(dHeight - 1, max(0, Int(v / Float(height) * Float(dHeight))))
    let mesure = dBase.advanced(by: dy * dLigne).assumingMemoryBound(to: Float32.self)[dx]
    let sure = confBase.map { Int($0.advanced(by: dy * confLigne).assumingMemoryBound(to: UInt8.self)[dx]) } ?? 2
    guard let vue = MemoireDesDessus.juger(mesure: mesure, attendue: z, auDessus: toCam.y, confiance: sure) else { return nil }
    // La médiane de trois points : un reflet n'en prend qu'un. Sans tableau : ceci tourne des centaines de fois par image.
    func clair(_ i: Int, _ j: Int) -> UInt8 { yBase.advanced(by: (iy + j) * yLigne).assumingMemoryBound(to: UInt8.self)[ix + i] }
    let (a, b, c) = (clair(0, 0), clair(-4, 2), clair(4, -2))
    return (max(min(a, b), min(max(a, b), c)), vue)
  }

  /// sRGB 0…255 → lumière linéaire 0…1 : c'est ainsi qu'on moyenne.
  private func lineaire(_ c: SIMD3<Float>) -> SIMD3<Float> {
    func lin(_ v: Float) -> Float {
      let e = max(0, min(1, v / 255))
      return e <= 0.04045 ? e / 12.92 : pow((e + 0.055) / 1.055, 2.4)
    }
    return SIMD3(lin(c.x), lin(c.y), lin(c.z))
  }

  /// Conversion Y'CbCr (BT.601) → RGB 0…255.
  private func yuv(x: Int, y: Int) -> SIMD3<Float> {
    let yRow = yBase
      .advanced(by: y * yLigne)
      .assumingMemoryBound(to: UInt8.self)
    let cRow = cBase
      .advanced(by: (y / 2) * cLigne)
      .assumingMemoryBound(to: UInt8.self)
    var yy = Float(yRow[x])
    let cb = Float(cRow[(x / 2) * 2]) - 128
    let cr = Float(cRow[(x / 2) * 2 + 1]) - 128
    if !fullRange {
      yy = (yy - 16) * (255.0 / 219.0)
    }
    return SIMD3(
      yy + 1.402 * cr,
      yy - 0.344136 * cb - 0.714136 * cr,
      yy + 1.772 * cb)
  }
}
