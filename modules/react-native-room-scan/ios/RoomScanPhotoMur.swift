import Foundation
import ARKit
import CoreImage
import RoomPlan
import UIKit

/**
 CHAQUE MUR, PHOTOGRAPHIÉ DE FACE ET REDRESSÉ — pendant le scan, sans un geste.

 Relevé du patron : « trouve encore des améliorations natives, en essayant
 d'améliorer le scan en premier temps et ce qu'il détecte ; on ne veut pas
 surcharger l'app d'éléments, mais la rendre très qualitative ».

 L'établi savait déjà poser une photo DERRIÈRE l'élévation d'un mur — l'avant
 et l'après du chantier, la gaine qui sort, la boîte existante. Mais il
 fallait la prendre à la main, puis la caler au doigt : « une photo prise à
 main levée, de biais, ne mesure rien ; une photo mal redressée est pire
 qu'une photo brute ». C'était vrai d'une photo prise APRÈS le scan.

 PENDANT le scan, on sait tout ce qu'il faut pour la redresser juste : la
 pose exacte de la caméra (ARKit) et les quatre coins exacts du mur
 (RoomPlan). Le photographe regarde deux fois par seconde, pour chaque mur
 relevé, si l'image du moment le montre MIEUX que la meilleure gardée : assez
 de face, assez près, en entier ou presque, et qu'aucune cloison ne s'interpose.
 Si oui, il projette les quatre coins du mur dans l'image et la redresse
 (`CIPerspectiveCorrection`) au rapport exact du mur. À la fin, chaque mur a
 sa photo de face, à l'échelle, que le plan pose derrière son élévation — au
 centimètre, sans calage.

 Il ne fait que LIRE `currentFrame`, comme le releveur de couleurs : la
 capture de RoomPlan n'est pas perturbée. Et il ne travaille que quand l'œil a
 bougé, et ne redresse qu'une image par battement, celle qui améliore le plus.
 */
@available(iOS 16.0, *)
final class PhotographeDesMurs {

  static let shared = PhotographeDesMurs()

  /*
    EN ARRIÈRE-PLAN, ET LE DIT. Sans qualité de service, la file passait
    devant le travail que RoomPlan range en `.utility` : la photo d'un mur
    ne doit jamais retarder le relevé lui-même.
  */
  private let queue = DispatchQueue(label: "com.roomscan.photomur", qos: .utility)
  private var timer: DispatchSourceTimer?
  /**
   LE TÉLÉPHONE CHAUFFE DÉJÀ : LA PHOTO PASSE APRÈS.

   Redresser une image, c'est la carte graphique puis l'encodeur JPEG, à
   côté de RoomPlan qui les tient déjà. Quand le système dit « sérieux », on
   ne regarde plus qu'un battement sur trois ; « critique », plus du tout —
   un mur sans photo vaut mieux qu'un scan que le système bride ou coupe.
   */
  private var battement = 0
  private weak var session: ARSession?
  private var room: CapturedRoom?
  private var dernierePose: (position: SIMD3<Float>, visee: SIMD3<Float>)?
  /*
    UN CONTEXTE DISCRET. Le redressement tourne pendant le scan, à côté de
    RoomPlan qui tient la carte graphique : basse priorité, et sans garder en
    mémoire les étapes intermédiaires d'images qu'on ne refera pas.
  */
  private let contexte = CIContext(options: [.cacheIntermediates: false, .priorityRequestLow: true])

  private struct Meilleure {
    var score: Float
    var jpeg: Data
    /// De quel côté du mur on se tenait : +1 du côté de son axe z, −1 de l'autre.
    var cote: Int
    var at: Date
    /// Le mur tel qu'il était à la prise : son milieu, son axe, sa longueur.
    /// RoomPlan renumérote ou fusionne des murs à l'assemblage : sans eux,
    /// la photo d'un mur renuméroté se perdait.
    var milieu: SIMD3<Float>
    var axe: SIMD3<Float>
    var longueur: Float
    /// Le même, vu de face, avec sa hauteur d'alors : il peut grandir ensuite.
    var pan: PanDeMur
    /// Ce qu'elle montre du mur, sa lumière, son filé (voir `RoomScanVue.swift`).
    var vu: PartDuMur?
    var lumiere: Double?
    var file: Double?
    /// Le numéro du scan : ce milieu et cet axe sont dans SON repère.
    var repere: Int
  }
  private var repere = 0
  private var meilleures: [UUID: Meilleure] = [:]
  /// Combien de temps on garde l'image d'ARKit, et combien dure le travail sur la copie.
  private var prises = 0
  private var tenuePire: CFTimeInterval = 0
  private var travailPire: CFTimeInterval = 0

  /// Deux regards par seconde : un mur se photographie en passant devant.
  private static let rate = 2.0
  /// Ce qu'une photo doit gagner pour remplacer la précédente.
  private static let GAIN_MIN: Float = 0.05
  /// La largeur de la photo redressée, en pixels.
  private static let LARGEUR = CGFloat(VueDuMur.LARGEUR)
  /// Prises trop filées pour valoir mieux que la précédente : pas même redressées.
  private var filees = 0
  /// La durée de pose de chaque essai (ms) : la nuit ou la main ? Le filé seul ne le disait pas.
  private var poses: [Double] = []
  /// Le mur qu'on guette, et la caméra du regard d'avant (voir `GuetDuCalme`).
  private var guet: (mur: CapturedRoom.Surface, cote: Int, calme: GuetDuCalme, avant: (camera: ARCamera, heure: TimeInterval)?)?
  /// Prises à l'instant calme, et non en fin d'attente.
  private var calmes = 0

  func attach(to session: ARSession, repere: Int) {
    queue.async {
      self.session = session
      self.repere = repere
      guard self.timer == nil else { return }
      let t = DispatchSource.makeTimerSource(queue: self.queue)
      // Une marge de 12 % de la période : le système peut caler nos réveils
      // sur les siens au lieu de rallumer un cœur exprès pour nous.
      let periode: Double = 1.0 / Self.rate
      let marge = DispatchTimeInterval.milliseconds(Int(periode * 120))
      t.schedule(deadline: .now() + 1.0, repeating: periode, leeway: marge)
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
      self.guet = nil
    }
  }

  /// Un relevé tout neuf repart sans photo.
  func reset() {
    queue.async {
      self.meilleures.removeAll()
      self.prises = 0
      self.filees = 0
      self.poses = []
      self.calmes = 0
      self.guet = nil
      self.tenuePire = 0
      self.travailPire = 0
      self.room = nil
      self.dernierePose = nil
    }
  }

  func update(room: CapturedRoom) {
    queue.async { self.room = room }
  }

  // MARK: - Regarder

  private func tick() {
    guard guet == nil else { return }
    battement &+= 1
    switch ProcessInfo.processInfo.thermalState {
    case .critical:
      return
    case .serious:
      if battement % 3 != 0 { return }
    default:
      break
    }
    // D'abord la caméra seule : on note chaque mur sans retenir une image.
    guard let session = session, let room = room,
          let cam = autoreleasepool(invoking: { session.currentFrame?.camera }) else { return }
    guard case .normal = cam.trackingState else { return }
    let (oeil, visee) = Self.regard(cam)
    // L'œil n'a pas bougé : rien de neuf à voir.
    if let p = dernierePose,
       simd_distance(p.position, oeil) < 0.05,
       simd_dot(p.visee, visee) > 0.9994 {
      return
    }
    dernierePose = (oeil, visee)
    var choix: (mur: CapturedRoom.Surface, cote: Int, gain: Float)?
    for mur in room.walls {
      guard let note = noter(mur, parmi: room.walls, camera: cam, oeil: oeil, visee: visee, taille: cam.imageResolution)
      else { continue }
      let gain = note.0 - dejaNote(mur)
      guard gain > Self.GAIN_MIN else { continue }
      if choix == nil || gain > choix!.gain { choix = (mur, note.1, gain) }
    }
    guard let c = choix else { return }
    // L'iPhone chauffe : un seul regard, comme avant.
    if ProcessInfo.processInfo.thermalState == .serious {
      photographier(c.mur)
    } else {
      guet = (c.mur, c.cote, GuetDuCalme(), nil)
      guetter()
    }
  }

  /// D'un regard à l'autre, la file est rendue : « Terminer » n'attend jamais un guet.
  private func guetter() {
    guard var g = guet, let session = session, let a = camera(session), case .normal = a.camera.trackingState else {
      guet = nil
      return
    }
    var file: Double?
    if let b = g.avant {
      let taille = a.camera.imageResolution
      let avant = coins(g.mur, cote: g.cote, camera: b.camera, taille: taille)
      if let vu = VueDuMur.vu(avant, largeur: Double(taille.width), hauteur: Double(taille.height)) {
        file = VueDuMur.file(avant, coins(g.mur, cote: g.cote, camera: a.camera, taille: taille),
                             ecart: a.heure - b.heure, pose: a.camera.exposureDuration, vu: vu)
      }
    }
    if g.calme.prendre(file) {
      guet = nil
      if let f = file, f <= VueDuMur.FILE_NET { calmes += 1 }
      photographier(g.mur)
      return
    }
    g.avant = a
    guet = g
    queue.asyncAfter(deadline: .now() + GuetDuCalme.PAS) { [weak self] in self?.guetter() }
  }

  private func camera(_ session: ARSession) -> (camera: ARCamera, heure: TimeInterval)? {
    autoreleasepool { session.currentFrame.map { ($0.camera, $0.timestamp) } }
  }

  private func photographier(_ mur: CapturedRoom.Surface) {
    guard let session = session, let room = room, let vue = prendre(mur, parmi: room.walls, dans: session) else { return }
    let vu = VueDuMur.vu(vue.dansLImage, largeur: Double(vue.taille.width), hauteur: Double(vue.taille.height))
    let file = filer(mur, vue, vu: vu, dans: session)
    if poses.count < 600 { poses.append(vue.pose * 1000) }
    let score = vue.score * Float(VueDuMur.nettete(file))
    // La main bougeait : la prochaine sera plus nette, on n'use pas la carte graphique.
    guard score - dejaNote(mur) > Self.GAIN_MIN else {
      filees += 1
      return
    }
    let debut = CACurrentMediaTime()
    guard let jpeg = Redressement.jpeg(
      vue.image, coins: vue.coins, rapport: CGFloat(mur.dimensions.y / mur.dimensions.x),
      largeur: Self.LARGEUR, contexte: contexte) else { return }
    prises += 1
    travailPire = max(travailPire, CACurrentMediaTime() - debut)
    let lumiere = PhotoDuMur.lumiere(vue.image, coins: vue.coins)
    let t = mur.transform
    meilleures[mur.identifier] = Meilleure(
      score: score, jpeg: jpeg, cote: vue.cote, at: Date(),
      milieu: SIMD3<Float>(t.columns.3.x, t.columns.3.y, t.columns.3.z),
      axe: SIMD3<Float>(t.columns.0.x, t.columns.0.y, t.columns.0.z),
      longueur: mur.dimensions.x, pan: Self.pan(mur, cote: vue.cote), vu: vu, lumiere: lumiere, file: file,
      repere: repere)
  }

  /// La note de la photo gardée ; prise quand le mur était plus petit, elle vaut moins.
  private func dejaNote(_ mur: CapturedRoom.Surface) -> Float {
    guard let m = meilleures[mur.identifier] else { return 0 }
    guard m.repere == repere, let cadre = m.pan.cadre(dans: Self.pan(mur, cote: m.cote)) else { return m.score }
    let part = Float(cadre.commune(.entier).aire)
    return m.score * part * part
  }

  /**
   LE FILÉ SE MESURE SUR L'IMAGE D'APRÈS. Une caméra ne dit pas sa vitesse :
   on relit sa place un instant plus tard, sans rien retenir.
   */
  private func filer(_ mur: CapturedRoom.Surface, _ vue: Vue, vu: PartDuMur?, dans session: ARSession) -> Double? {
    guard let vu = vu else { return nil }
    var apres = camera(session)
    if (apres?.heure ?? 0) - vue.heure < 0.02 {
      // Deux images de caméra : la file est à nous seuls, personne n'attend.
      Thread.sleep(forTimeInterval: 0.035)
      apres = camera(session)
    }
    guard let a = apres else { return nil }
    return VueDuMur.file(
      vue.dansLImage, coins(mur, cote: vue.cote, camera: a.camera, taille: vue.taille),
      ecart: a.heure - vue.heure, pose: vue.pose, vu: vu)
  }

  private static func pan(_ mur: CapturedRoom.Surface, cote: Int) -> PanDeMur {
    let t = mur.transform
    // La droite de qui regarde le mur, la normale tournée vers lui (comme `coins`).
    let n = SIMD2<Float>(t.columns.2.x, t.columns.2.z) * Float(cote)
    let l = max(1e-4, (n.x * n.x + n.y * n.y).squareRoot())
    return PanDeMur(
      milieu: SIMD3<Float>(t.columns.3.x, t.columns.3.y, t.columns.3.z), droite: SIMD2<Float>(n.y / l, -n.x / l),
      longueur: mur.dimensions.x, hauteur: mur.dimensions.y)
  }

  private static func regard(_ cam: ARCamera) -> (oeil: SIMD3<Float>, visee: SIMD3<Float>) {
    let m = cam.transform
    return (SIMD3<Float>(m.columns.3.x, m.columns.3.y, m.columns.3.z),
            -SIMD3<Float>(m.columns.2.x, m.columns.2.y, m.columns.2.z))
  }

  /*
    L'IMAGE NE SORT PAS D'ICI. On la gardait pendant la note de tous les
    murs, le redressement et l'encodage, et ARKit manquait d'un tampon tout ce
    temps. Le temps d'une copie, et elle repart : le mur est renoté avec la
    caméra de CETTE image, l'œil a pu bouger entre les deux.
  */
  private struct Vue {
    /// La copie, et les coins du mur dedans.
    var image: CVPixelBuffer
    var coins: CoinsDuMur
    var score: Float
    var cote: Int
    /// Les coins dans l'image d'ARKit, sa taille, son heure, sa durée de pose.
    var dansLImage: CoinsDuMur
    var taille: CGSize
    var heure: TimeInterval
    var pose: TimeInterval
  }

  private func prendre(
    _ mur: CapturedRoom.Surface, parmi murs: [CapturedRoom.Surface], dans session: ARSession
  ) -> Vue? {
    autoreleasepool { () -> Vue? in
      let debut = CACurrentMediaTime()
      defer { tenuePire = max(tenuePire, CACurrentMediaTime() - debut) }
      guard let frame = session.currentFrame, case .normal = frame.camera.trackingState else { return nil }
      let cam = frame.camera
      let taille = cam.imageResolution
      let (oeil, visee) = Self.regard(cam)
      guard let (score, cote) = noter(mur, parmi: murs, camera: cam, oeil: oeil, visee: visee, taille: taille),
            score - dejaNote(mur) > Self.GAIN_MIN else { return nil }
      let ici = coins(mur, cote: cote, camera: cam, taille: taille)
      guard let copie = CopieReduite.copier(frame.capturedImage, coins: ici, finesse: Int(Self.LARGEUR)) else { return nil }
      return Vue(image: copie.image, coins: copie.coins, score: score, cote: cote,
                 dansLImage: ici, taille: taille, heure: frame.timestamp, pose: cam.exposureDuration)
    }
  }

  /**
   LA NOTE D'UNE VUE : la part du mur dans l'image (au carré : une vue
   entière vaut bien plus que deux moitiés ; le haut du mur, où sont les
   coffres, compte double), à quel point on le voit de face,
   et la finesse (pixels par mètre). `nil` quand la vue ne vaut rien : de
   biais, trop loin, trop près, coupée, ou masquée par une autre cloison.
   */
  private func noter(
    _ mur: CapturedRoom.Surface, parmi murs: [CapturedRoom.Surface], camera cam: ARCamera,
    oeil: SIMD3<Float>, visee: SIMD3<Float>, taille: CGSize
  ) -> (Float, Int)? {
    let t = mur.transform
    let L = mur.dimensions.x
    let H = mur.dimensions.y
    guard L > 0.4, H > 0.8 else { return nil }
    let c = SIMD3<Float>(t.columns.3.x, t.columns.3.y, t.columns.3.z)
    let u = simd_normalize(SIMD3<Float>(t.columns.0.x, t.columns.0.y, t.columns.0.z))
    let v = simd_normalize(SIMD3<Float>(t.columns.1.x, t.columns.1.y, t.columns.1.z))
    let n0 = simd_normalize(SIMD3<Float>(t.columns.2.x, t.columns.2.y, t.columns.2.z))
    let cote: Int = simd_dot(n0, oeil - c) >= 0 ? 1 : -1
    let n = n0 * Float(cote)
    let distance = simd_dot(n, oeil - c)
    guard distance > 0.6, distance < 5.5 else { return nil }
    let face = simd_dot(-n, visee)
    guard face > 0.6 else { return nil }
    // Les quatre coins devant l'objectif : sans quoi la projection ment.
    for (a, b) in [(-1, -1), (1, -1), (1, 1), (-1, 1)] as [(Float, Float)] {
      let coin = c + u * (a * L / 2) + v * (b * H / 2)
      if simd_dot(coin - oeil, visee) < 0.15 { return nil }
    }
    var dedans = 0
    for i in 0..<5 {
      for j in 0..<3 {
        let a = (Float(i) + 0.5) / 5 * L - L / 2
        let b = (Float(j) + 0.5) / 3 * H - H / 2
        let q = cam.projectPoint(c + u * a + v * b, orientation: .landscapeRight, viewportSize: taille)
        if q.x >= 0, q.x <= taille.width, q.y >= 0, q.y <= taille.height { dedans += 1 }
      }
    }
    let part = Float(dedans) / 15
    guard part >= 0.6 else { return nil }
    // Une cloison entre l'œil et le mur : ce qu'on photographierait, c'est elle.
    var masques = 0
    for k in [-0.3, 0, 0.3] as [Float] {
      if masque(c + u * (k * L), depuis: oeil, sauf: mur, parmi: murs) { masques += 1 }
    }
    guard masques < 2 else { return nil }
    let focale = cam.intrinsics.columns.0.x
    let finesse = min(1, focale / distance / 450)
    // `part` dit si la vue vaut la peine ; la note, elle, regarde jusqu'aux bords.
    let entier = Float(VueDuMur.note(
      coins(mur, cote: cote, camera: cam, taille: taille), largeur: Double(taille.width), hauteur: Double(taille.height)))
    return (entier * entier * face * finesse, cote)
  }

  /// Le segment œil → point traverse-t-il un AUTRE mur ?
  private func masque(
    _ p: SIMD3<Float>, depuis oeil: SIMD3<Float>, sauf lui: CapturedRoom.Surface,
    parmi murs: [CapturedRoom.Surface]
  ) -> Bool {
    for autre in murs where autre.identifier != lui.identifier {
      let t = autre.transform
      let c = SIMD3<Float>(t.columns.3.x, t.columns.3.y, t.columns.3.z)
      let n = simd_normalize(SIMD3<Float>(t.columns.2.x, t.columns.2.y, t.columns.2.z))
      let d0 = simd_dot(n, oeil - c)
      let d1 = simd_dot(n, p - c)
      guard d0 * d1 < 0 else { continue }
      let x = oeil + (p - oeil) * (d0 / (d0 - d1))
      let local = simd_inverse(t) * SIMD4<Float>(x.x, x.y, x.z, 1)
      if abs(local.x) < autre.dimensions.x / 2 - 0.05, abs(local.y) < autre.dimensions.y / 2 {
        return true
      }
    }
    return false
  }

  // MARK: - Redresser

  /**
   LES QUATRE COINS DU MUR, projetés dans l'image par la caméra même qui l'a
   prise. La gauche est celle de qui regarde le mur : c'est celle de
   l'élévation de cette face.
   */
  private func coins(_ mur: CapturedRoom.Surface, cote: Int, camera: ARCamera, taille: CGSize) -> CoinsDuMur {
    let t = mur.transform
    let L = mur.dimensions.x
    let H = mur.dimensions.y
    let c = SIMD3<Float>(t.columns.3.x, t.columns.3.y, t.columns.3.z)
    let u = simd_normalize(SIMD3<Float>(t.columns.0.x, t.columns.0.y, t.columns.0.z))
    let v = simd_normalize(SIMD3<Float>(t.columns.1.x, t.columns.1.y, t.columns.1.z))
    let n = simd_normalize(SIMD3<Float>(t.columns.2.x, t.columns.2.y, t.columns.2.z)) * Float(cote)
    // La droite de qui regarde le mur, la normale tournée vers lui.
    let droite = SIMD3<Float>(n.z, 0, -n.x)
    let x = simd_dot(u, droite) >= 0 ? u : -u
    func dansLImage(_ p: SIMD3<Float>) -> CGPoint {
      camera.projectPoint(p, orientation: .landscapeRight, viewportSize: taille)
    }
    return CoinsDuMur(
      hautGauche: dansLImage(c - x * (L / 2) + v * (H / 2)), hautDroite: dansLImage(c + x * (L / 2) + v * (H / 2)),
      basGauche: dansLImage(c - x * (L / 2) - v * (H / 2)), basDroite: dansLImage(c + x * (L / 2) - v * (H / 2)))
  }

  // MARK: - Livrer

  /// En millisecondes. Avant la copie, l'image d'ARKit restait prise `tenuePire` + `travailPire`.
  func mesures() -> [String: Any] {
    queue.sync {
      [
        "prises": prises, "filees": filees, "calmes": calmes,
        "pose": poses.isEmpty ? 0 : (poses.sorted()[poses.count / 2] * 10).rounded() / 10,
        "tenuePire": Int((tenuePire * 1000).rounded()), "travailPire": Int((travailPire * 1000).rounded()),
        // De quoi régler les seuils : ni mur, ni place, ni image.
        "vues": Array(jugees.prefix(40)),
      ]
    }
  }

  /**
   Les photos gardées, écrites dans les Documents : une par mur, avec le côté
   d'où on la voyait. Le JavaScript les pose derrière l'élévation de la face
   correspondante (`photosDesMurs`).
   */
  func livrer(places: [Reperes.Place], murs: [Reperes.Surface]) -> [[String: Any]] {
    queue.sync { () -> [[String: Any]] in
      /*
        DANS `Documents/photos`, COMME LES AUTRES — relevé « fiabilité » :
        écrites à la racine des Documents, elles échappaient à la garde des
        photos (`RoomScanPhoto.resolvePhoto`) : ni le dossier PDF ne les
        relisait, ni la suppression du plan ne les effaçait, et le disque se
        remplissait d'un passage à l'autre.
      */
      let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("photos", isDirectory: true)
      try? FileManager.default.createDirectory(at: docs, withIntermediateDirectories: true)
      var out: [[String: Any]] = []
      jugees = []
      for (id, m) in meilleures {
        let place = places.first(where: { $0.repere == m.repere })
        var jpeg = m.jpeg
        var vu = m.vu
        // Le mur livré est plus grand que celui de la photo : elle y reprend sa place.
        if let place = place, let mur = murs.first(where: { $0.id == id.uuidString }),
           let cadre = Self.cadre(m.pan, place.pose, mur) {
          vu = m.vu?.dans(cadre)
          let bouge = [cadre.x0, cadre.y0, cadre.x1 - 1, cadre.y1 - 1].contains { abs($0) > 0.02 }
          if bouge, let remise = PhotoDuMur.remettre(
            jpeg, a: cadre, rapport: Double(mur.hauteur / mur.largeur), contexte: contexte) { jpeg = remise }
        }
        var jugee: [String: Any] = [:]
        if let v = vu { jugee["vu"] = ["x0": Self.court(v.x0), "x1": Self.court(v.x1), "y0": Self.court(v.y0), "y1": Self.court(v.y1)] }
        if let l = m.lumiere { jugee["lumiere"] = Self.court(l) }
        if let f = m.file { jugee["file"] = Self.court(f) }
        // Un nom par MUR, pas par livraison : un passage ajouté relivre les
        // photos déjà prises, il les réécrit au lieu d'en semer des copies.
        let url = docs.appendingPathComponent("mur-\(id.uuidString).jpg")
        do {
          try jpeg.write(to: url, options: .atomic)
          var photo: [String: Any] = [
            "wallId": id.uuidString,
            "path": url.path,
            "cote": m.cote,
            "at": m.at.timeIntervalSince1970 * 1000,
          ]
          // Sa place ne vaut qu'au plan ; inconnue, seul l'identifiant la rattache.
          if let p = place {
            let c = p.pose.placer(m.milieu)
            let a = p.pose.tourner(SIMD2(m.axe.x, m.axe.z))
            photo.merge(["cx": c.x, "cz": c.z, "dx": a.x, "dz": a.y, "longueur": m.longueur]) { x, _ in x }
          }
          photo.merge(jugee) { x, _ in x }
          jugees.append(jugee)
          out.append(photo)
        } catch {
          continue
        }
      }
      return out
    }
  }

  private var jugees: [[String: Any]] = []

  private static func court(_ x: Double) -> Double { (x * 100).rounded() / 100 }

  /// Où tombe, dans le mur livré, le mur tel qu'il était à la prise.
  private static func cadre(_ pan: PanDeMur, _ pose: Reperes.Pose, _ mur: Reperes.Surface) -> PartDuMur? {
    guard let axe = mur.axe else { return nil }
    let droite = pose.tourner(pan.droite)
    let memeSens: Bool = axe.x * droite.x + axe.y * droite.y >= 0
    return PanDeMur(milieu: pose.placer(pan.milieu), droite: droite, longueur: pan.longueur, hauteur: pan.hauteur)
      .cadre(dans: PanDeMur(milieu: mur.centre, droite: memeSens ? axe : -axe, longueur: mur.largeur, hauteur: mur.hauteur))
  }
}
