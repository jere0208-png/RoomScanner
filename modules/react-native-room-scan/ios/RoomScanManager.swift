import Foundation
import ARKit
import AVFoundation
import RoomPlan
import SceneKit
import simd
import React

/// Quelques secondes de calcul de plus quand l'app quitte le premier plan —
/// le temps que la pause d'un appel finisse d'assembler son passage.
private final class Sursis {
  private var id: UIBackgroundTaskIdentifier = .invalid

  init() {
    id = UIApplication.shared.beginBackgroundTask(withName: "assemblage du scan") { [weak self] in
      self?.finir()
    }
  }

  func finir() {
    guard id != .invalid else { return }
    UIApplication.shared.endBackgroundTask(id)
    id = .invalid
  }
}

/// Un passage assemblé, et le numéro de la session qui l'a vu (voir `Reperes`).
@available(iOS 16.0, *)
struct PieceRelevee {
  let piece: CapturedRoom
  let repere: Int
  /// Le trait dont il est (voir `RoomScanManager.trait`).
  var trait = 0
}

/// Les données d'un passage pas encore assemblé, avec le même numéro.
@available(iOS 16.0, *)
struct PassageBrut {
  let donnees: CapturedRoomData
  let repere: Int
  let trait: Int
}

/// Détient la session RoomPlan. La vue (RoomScanViewManager) et le module
/// bridge (RoomScanModule) parlent tous deux à ce singleton.
@available(iOS 16.0, *)
final class RoomScanManager: NSObject, RoomCaptureViewDelegate, RoomCaptureSessionDelegate {

  static let shared = RoomScanManager()

  private(set) var captureView: RoomCaptureView?
  /// L'écran de scan affiché, qui survit à la vue qu'on lui a donnée.
  private weak var conteneur: UIView?
  private let configuration = RoomCaptureSession.Configuration()
  private var stopResolver: RCTPromiseResolveBlock?
  private var stopRejecter: RCTPromiseRejectBlock?
  private var lastLiveEmit = Date.distantPast
  /// Les cinq nombres du dernier aperçu envoyé : on ne renvoie pas le même.
  private var dernierApercu: [Int] = []
  /// Le mur douteux qu'on désigne : il TIENT tant qu'il reste douteux.
  private var cibleDouteuse: UUID?
  /**
   L'ANALYSE DU DIRECT, HORS DU FIL PRINCIPAL — relevé « performance du
   scan ». Deux fois par seconde, on cherchait ce que le chemin voit de la
   pièce (`VuDuTrajet` : chaque mur, trois points, cent cinquante regards,
   chaque autre mur — des centaines de milliers de croisements dans un grand
   logement), le mur douteux le plus proche et le trou du contour, SUR LE FIL
   PRINCIPAL : celui-là même qui anime la vue de RoomPlan à soixante images
   par seconde, et qui sautait une image à chaque fois. Le calcul part sur
   une file de fond ; seul le résultat revient au fil principal.
   */
  private let fileDuDirect = DispatchQueue(label: "fr.echoplan.scan.direct", qos: .utility)
  /// Une analyse tourne déjà : la suivante attend la prochaine demi-seconde.
  private var analyseEnCours = false
  /**
   LA CHALEUR ET LA BATTERIE, DITES PENDANT LE SCAN — agent testeur SCAN :
   elles n'étaient lues qu'à la fin (`energieDuScan`). On les relit au plus
   toutes les dix secondes, et l'on ne prévient le JavaScript que si l'état
   change (voir `surveillerLEnergie`).
   */
  private var derniereVerifEnergie = Date.distantPast
  private var dernierEtatEnergie = ""
  /**
   CE QUE LE SCAN COÛTE — relevé au départ, rendu à la fin.

   Relevé du patron : « la recherche scan consomme beaucoup de batterie ».
   Sans chiffre, on ne saura jamais si l'on a gagné quelque chose : iOS donne
   le niveau à 1 % près, c'est assez pour comparer un scan à l'autre.
   */
  private var debutDuScan: Date?
  private var batterieAuDepart: Float = -1
  /// Le maillage LiDAR relevé à l'arrêt (voir `RoomScanMaillage`) — bâti
  /// sur une file de fond, sous verrou ; la livraison attend qu'il soit prêt.
  private var maillageReleve: [String: Any]?
  /// Ses sommets, dans le monde : on y lit le relief au-dessus des baies
  /// (voir `RoomScanMaillage.profilsAuDessus`).
  private var sommetsReleves: [SIMD3<Float>] = []
  /// La surface du maillage, en points, et la finesse de ses triangles : pour
  /// la comparer à la profondeur (voir `LectureDuRelief`).
  private var surfaceRelevee: (points: [SIMD3<Float>], aretes: [Int]) = ([], [])
  /// Demande le relief à ARKit, y renonce s'il gêne, et compte (voir `GardienDuRelief`).
  private let gardien = GardienDuRelief()
  /**
   LE NUMÉRO DU MONDE EN COURS : un de plus à chaque relevé commencé et à
   chaque vue neuve, puisque chacune a sa session, donc son origine. Le
   maillage, la profondeur et le chemin ne se comparent qu'aux murs du même
   numéro (voir `Reperes`).
   */
  private var repereEnCours = 0
  /**
   LE SCAN D'UN SEUL TRAIT. Une pause garde ARKit allumé ; l'app mise de côté,
   ou une session qui tombe, l'interrompt, et il repart d'où il croit être, sous
   le même numéro de repère. On note donc de quel trait est chaque passage, pris
   à son DÉPART : ses données peuvent arriver après la coupure.
   */
  private var trait = 0
  private var traitDuPassage = 0
  /// Celui du passage qu'on vient d'arrêter : une reprise rapide peut démarrer avant ses données.
  private var traitArrete: Int?
  /// Ce qu'on a lu du maillage de chaque session. Sous `verrouMaillage`.
  private var lectures: [Int: Reperes.Lecture] = [:]
  /// Où le chemin de la caméra change de session.
  private var coupesDuTrajet: [Reperes.Coupe] = []
  /// Le chemin déjà livré : celui d'un passage abandonné ne reste pas derrière.
  private var trajetLivre = 0
  /// Où il en était avant la dernière livraison : refaire repart de là.
  private var trajetAvant = 0
  /// L'heure de « Terminer », pour dire combien de temps le plan s'est fait attendre.
  private var terminerA: CFTimeInterval?
  private let verrouMaillage = NSLock()
  private let maillageFini = DispatchGroup()
  /**
   LE MAILLAGE D'UN AUTRE SCAN NE PART PAS AVEC CELUI-CI. Chaque arrêt a son
   numéro ; un maillage bâti pour un arrêt précédent (ou jamais bâti, sans
   session) ne se livre pas : il pointerait vers un fichier déjà effacé.
   */
  private var generationMaillage = 0
  /// La session est arrêtée par une PAUSE : « Terminer » livre ce qui est assemblé.
  private var enPause = false
  /**
   LA SESSION EST TOMBÉE EN PANNE (`didEndWith` avec une erreur). Arrêter une
   session déjà close ne rappelle personne : « Terminer » attendait alors un
   assemblage qui ne viendrait jamais, et l'écran tournait sans fin. Tant
   que ce drapeau est levé, `stop` répond tout de suite. Une nouvelle
   session (`start`) le baisse.
   */
  private var sessionEnPanne = false
  /// Le relevé a été abandonné : RoomPlan n'assemble rien (voir `abandonner`).
  private var abandonne = false
  /**
   LE NUMÉRO DU RELEVÉ EN COURS — un de plus à chaque relevé commencé
   (`start` sans reprise). Un assemblage lancé pour un relevé qu'on a QUITTÉ
   peut finir après coup (l'écran d'attente offre de quitter au bout d'une
   minute et demie) : il ne doit ni glisser son passage dans le relevé
   suivant, ni lui livrer son résultat. Chaque tâche d'assemblage retient
   le numéro de son relevé et se tait s'il a changé.
   */
  private var generationReleve = 0
  /// La session a été arrêtée, ses données brutes ne sont pas encore arrivées.
  private var finAttendue = false
  private var numeroDeFin = 0
  /// L'arrêt en cours est une pause : la vue n'a rien à assembler ni à montrer.
  private var arretPourPause = false
  /// Les assemblages en route : on ne livre que lorsqu'il n'en reste aucun.
  private var assemblagesEnCours = 0
  /// La livraison (seconde chance, réunion des passages) tourne déjà.
  private var livraisonEnCours = false
  /**
   LES PASSAGES QUE L'IPHONE N'A PAS SU ASSEMBLER, gardés bruts. Un appel, une
   mise en veille : l'assemblage lancé par la pause tombe alors que l'app est
   en arrière-plan, et le passage disparaissait sans un mot. Ses données
   restent ; on réessaie à « Terminer ».
   */
  private var brutsEnAttente: [PassageBrut] = []
  /// Le tout dernier passage n'a pas pu s'assembler (la vue peut le sauver).
  private var dernierPassageRate = false
  /// La vue assemble aussi le dernier passage, de son côté : le filet.
  private var vueAttendue = false
  private var pieceDeLaVue: CapturedRoom?
  /// Un passage sans aucun mur : il ne se réunit à rien, il ferait refuser la réunion.
  private var pieceVide: CapturedRoom?
  /// Les murs vus depuis le début de ce passage : de quoi savoir s'il y a à garder.
  private var mursVus = 0
  /// Ce que la session a dit en tombant en panne.
  private var erreurDeFin: String?
  /// Quelques secondes de plus quand l'app passe en arrière-plan (voir `Sursis`).
  private var sursis: Sursis?
  /// La dernière consigne de RoomPlan envoyée au JS : on ne la redit pas.
  private var derniereInstruction = ""
  // startRoomScan() est appelé côté JS AVANT que la vue AR soit montée :
  // on mémorise la demande et on lance la session à la création de la vue.
  private var pendingStart = false

  /**
   LES RELEVÉS DÉJÀ FAITS, en attente de fusion.

   Un logement ne se scanne pas toujours d'un trait : on relève le séjour,
   on ferme une porte, on relève la chambre. Jusqu'ici chaque scan écrasait
   le précédent — il fallait recoller les pièces à la main, mur par mur.

   `StructureBuilder` (iOS 17) sait aligner plusieurs PIÈCES en une
   structure unique : c'est lui qui fait le travail, à condition qu'on garde
   chaque passage. On empile donc les pièces déjà construites — pas les
   données brutes, qu'il faudrait reconstruire à chaque fois.
   */
  private var releves: [PieceRelevee] = []
  /**
   Combien de ces passages sont déjà au plan (livrés). Un passage ajouté puis
   abandonné, ou raté puis recommencé, ne reste pas dans la pile : il
   revenait se coller au passage suivant.
   */
  private var passagesLivres = 0
  /// Combien il y en avait avant la dernière livraison : refaire repart de là.
  private var livresAvant = 0
  /// Un relevé qu'on refait, avec de quoi raccorder la pièce suivante.
  private struct ReleveDeCote {
    let releves: [PieceRelevee]
    let livresAvant: Int
    let trajet: [Float]
    let coupes: [Reperes.Coupe]
    let trajetAvant: Int
    let lectures: [Int: Reperes.Lecture]
    let carte: CarteDuMonde?
  }
  /// Les relevés qui attendent qu'on choisisse, sous le numéro que leur donne le JavaScript.
  private var deCote: [Int: ReleveDeCote] = [:]
  /**
   LE CHEMIN DE LA CAMÉRA, au sol, tous les quinze centimètres :
   `[x0, z0, x1, z1…]`. Ce qu'aucun de ses points ne voit sans traverser un
   mur — la pièce aperçue par la porte — ne compte pas : voir `VuDuTrajet`
   et `geometry/traversee.ts`. Un passage ajouté le prolonge ; un relevé neuf
   repart de zéro.
   */
  private var trajet: [Float] = []

  /// Si l'app tombe en plein scan, la dernière pièce vue reste (voir `CopieDeSecours`).
  let secours = CopieDeSecours()
  /// Le passage en cours, tel que RoomPlan le montre ; `nil` dès qu'il s'arrête.
  private var pieceVue: PieceRelevee?

  /*
    LA TORCHE S'ALLUME TOUTE SEULE QUAND IL FAIT SOMBRE — relevé du patron :
    « lorsque lors d'un scan il n'y a pas assez de lumière, active
    automatiquement le flash ». Deux signaux : RoomPlan qui le demande lui-même
    (« plus de lumière »), et la lumière qu'ARKit mesure à chaque image,
    restée trop faible une seconde et demie. Une fois. Et si on l'éteint à
    la main, elle ne se rallume plus d'elle-même de tout le scan : c'est un
    choix, pas un oubli.
  */
  private var torcheAuto = false
  private var torcheRefusee = false
  private var sombreDepuis: Date?

  override init() {
    super.init()
    // De retour au premier plan : un passage qui attendait se réessaie (voir `livrerSiPret`).
    NotificationCenter.default.addObserver(
      self, selector: #selector(retourAuPremierPlan),
      name: UIApplication.didBecomeActiveNotification, object: nil)
    NotificationCenter.default.addObserver(
      self, selector: #selector(miseDeCote),
      name: UIApplication.didEnterBackgroundNotification, object: nil)
    NotificationCenter.default.addObserver(
      self, selector: #selector(memoireBasse),
      name: UIApplication.didReceiveMemoryWarningNotification, object: nil)
  }

  @objc private func miseDeCote() {
    trait &+= 1
    finirLeGuet()
    arreterLaSonde()
    quitteA = captureView == nil ? nil : CACurrentMediaTime()
  }

  @objc private func retourAuPremierPlan() {
    if let a = quitteA { sonder("fond", absence: CACurrentMediaTime() - a) }
    quitteA = nil
    livrerSiPret()
  }

  // MARK: - Le retour d'ARKit, pour le diagnostic (voir `FilDuRetour`)

  private var quitteA: CFTimeInterval?
  private var retours: [FilDuRetour] = []
  private var sonde: Timer?
  /// Comment les passages se sont réunis, pour le diagnostic.
  private var reunion: [String: Any]?

  /// Dix regards par seconde sur l'état du suivi, vingt secondes au plus. On ne fait que lire.
  private func sonder(_ cause: String, absence: Double) {
    arreterLaSonde()
    guard retours.count < 8, captureView != nil else { return }
    retours.append(FilDuRetour(cause: cause, absence: absence))
    let depart = CACurrentMediaTime()
    let t = Timer(timeInterval: 0.1, repeats: true) { [weak self] minuterie in
      guard let self = self, let session = self.captureView?.captureSession.arSession, let rang = self.retours.indices.last else {
        minuterie.invalidate()
        return
      }
      let vu = GuetDuMonde.regard(session)
      if self.retours[rang].lire(vu.etat, place: vu.regard?.place, t: CACurrentMediaTime() - depart) { self.arreterLaSonde() }
    }
    RunLoop.main.add(t, forMode: .common)
    sonde = t
  }

  // MARK: - La pièce suivante, dans le monde de la première (voir `Raccord`)

  /// Ce qu'ARKit sait du lieu, et le monde où il l'a appris. En mémoire, jamais sur le disque : des points de chez quelqu'un.
  private struct CarteDuMonde {
    let carte: ARWorldMap
    let monde: Int
  }
  /// Le monde de chaque session, par son numéro de repère ; absente : le sien propre.
  private var mondes: [Int: Int] = [:]
  private let guet = GuetDuMonde()
  /// Celle du dernier scan livré, et celle du scan qu'on termine.
  private var carte: CarteDuMonde?
  private var cartePrise: CarteDuMonde?
  private(set) var raccordVoulu = false
  private var raccord: Raccord?
  private var minuterieDuRaccord: Timer?
  /// Mis en pause avant que RoomPlan soit parti : il n'y a rien à assembler.
  private var rienCommence = false
  /// Ce qu'il en a été, pour le diagnostic : des mots et des nombres.
  private var raccordDit: [String: Any] = [:]

  /**
   LA CARTE SE PREND EN TERMINANT, avant l'arrêt : sans image, ARKit n'en a
   plus. Ses ancres (plans, maillage) n'en font pas partie : elles passeraient
   pour celles de la pièce suivante.
   */
  private func prendreLaCarte() {
    cartePrise = nil
    guard #available(iOS 17.0, *), let session = captureView?.captureSession.arSession else { return }
    demanderLaCarte(session, monde: mondes[repereEnCours] ?? repereEnCours, generation: generationReleve, encore: true)
  }

  /// Refusée pendant que RoomPlan s'arrête, elle se redemande une fois, ARKit arrêté : Apple montre les deux.
  private func demanderLaCarte(_ session: ARSession, monde: Int, generation: Int, encore: Bool) {
    session.getCurrentWorldMap { [weak self] carte, erreur in
      DispatchQueue.main.async {
        guard let self = self, self.generationReleve == generation else { return }
        guard let carte = carte else {
          if let erreur = erreur { self.raccordDit["refus"] = (erreur as NSError).code }
          if encore {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
              self.demanderLaCarte(session, monde: monde, generation: generation, encore: false)
            }
          }
          return
        }
        self.raccordDit["points"] = carte.rawFeaturePoints.points.count
        carte.anchors = []
        self.cartePrise = CarteDuMonde(carte: carte, monde: monde)
        // Arrivée après le relevé : elle se range tout de suite.
        if self.stopResolver == nil { self.garderLaCarte() }
      }
    }
  }

  /// Un scan livré laisse sa carte au suivant ; sans carte, celle d'avant sert encore.
  private func garderLaCarte() {
    if let prise = cartePrise, releves.contains(where: { (mondes[$0.repere] ?? $0.repere) == prise.monde }) { carte = prise }
    cartePrise = nil
  }

  /// La carte du plan ouvert ; celle d'un monde dont il n'a plus rien ne sert pas.
  private func carteUtile() -> CarteDuMonde? {
    guard #available(iOS 17.0, *), let c = carte,
          releves.prefix(passagesLivres).contains(where: { (mondes[$0.repere] ?? $0.repere) == c.monde }) else { return nil }
    return c
  }

  /// La mémoire manque : on garde le relevé, pas de quoi le raccorder.
  @objc private func memoireBasse() {
    carte = nil
    cartePrise = nil
  }

  /**
   D'ABORD SE RECONNAÎTRE, ENSUITE SCANNER. La session est celle de la vue :
   fournie par nous, elle perdrait la profondeur. RoomPlan ne part qu'une fois
   ARKit revenu dans l'ancien monde ; les releveurs de couleurs et la boussole
   aussi, leurs points seraient d'un monde provisoire. ARKit ne se reconnaît pas
   en cinq secondes : vue neuve, et le scan se fait comme avant.
   */
  private func commencerLeRaccord(_ vue: RoomCaptureView, _ c: CarteDuMonde) {
    let config = ARWorldTrackingConfiguration()
    config.initialWorldMap = c.carte
    vue.captureSession.arSession.run(config)
    raccord = Raccord()
    direQuOnCherche(true)
    let depart = CACurrentMediaTime()
    let t = Timer(timeInterval: 0.1, repeats: true) { [weak self, weak vue] minuterie in
      guard let self = self, let vue = vue, vue === self.captureView, self.raccord != nil else {
        minuterie.invalidate()
        return
      }
      let (etat, regard) = GuetDuMonde.regard(vue.captureSession.arSession)
      switch self.raccord?.battre(etat, place: regard?.place, t: CACurrentMediaTime() - depart) ?? .renoncer {
      case .attendre:
        // Redit tant que ça dure : l'écran peut s'ouvrir après le premier mot.
        self.direQuOnCherche(true)
      case .lancer:
        /*
          LA PHRASE RESTE JUSQU'AUX PREMIÈRES IMAGES DE ROOMPLAN, une seconde à
          peine : effacée plus tôt, la personne se tournait juste quand la
          caméra s'interrompt, et l'on ne savait plus dire qui avait bougé.
        */
        self.finirLeRaccord(.retrouve, dire: false)
        let fini: () -> Void = { [weak self] in self?.direQuOnCherche(false) }
        DispatchQueue.main.asyncAfter(deadline: .now() + 2, execute: fini)
        // RoomPlan peut encore déplacer l'origine en partant : on guette, depuis cet instant-ci.
        if let regard = regard {
          self.mondes[self.repereEnCours] = c.monde
          self.gardien.origineGuettee = self.guet
          self.guet.partir(vue.captureSession.arSession, depuis: regard, installe: fini)
        }
        self.brancherLesReleveurs(vue)
        vue.captureSession.run(configuration: self.configuration)
      case .renoncer:
        self.finirLeRaccord(.delai)
        self.relacherLaVue()
        self.pendingStart = true
        if let boite = self.conteneur, boite.window != nil { self.poserLaVue(dans: boite) }
      }
    }
    RunLoop.main.add(t, forMode: .common)
    minuterieDuRaccord = t
  }

  private func finirLeRaccord(_ issue: Raccord.Issue, dire: Bool = true) {
    minuterieDuRaccord?.invalidate()
    minuterieDuRaccord = nil
    guard let r = raccord else { return }
    raccord = nil
    raccordDit["issue"] = issue.rawValue
    raccordDit["attente"] = (r.duree * 10).rounded() / 10
    if dire { direQuOnCherche(false) }
  }

  /// L'écran dit quoi viser, et se tait dès que c'est fini, quelle qu'en soit l'issue.
  private func direQuOnCherche(_ oui: Bool) {
    RoomScanEvents.shared?.emit(name: "onRaccord", body: ["cherche": oui])
  }

  /// Ce que le guet a vu. L'origine a bougé, ou l'on n'en répond pas : ce scan a son monde à lui, comme avant.
  private func finirLeGuet() {
    guard let vu = guet.arreter() else { return }
    raccordDit["origine"] = vu.enNombres()
    if vu.raison != nil {
      mondes[repereEnCours] = nil
      raccordDit["issue"] = Raccord.Issue.saut.rawValue
    }
  }

  private func brancherLesReleveurs(_ vue: RoomCaptureView) {
    let session = vue.captureSession.arSession
    RoomColorSampler.shared.attach(to: session, repere: repereEnCours)
    RoomScanCompass.shared.attach(to: session, repere: repereEnCours)
    PhotographeDesMurs.shared.attach(to: session, repere: repereEnCours)
  }

  private func arreterLaSonde() {
    sonde?.invalidate()
    sonde = nil
  }

  // RoomCaptureViewDelegate hérite de NSCoding : implémentations requises.
  func encode(with coder: NSCoder) {}
  required init?(coder: NSCoder) { super.init() }

  /**
   LA PIÈCE S'ALLUME, par-dessus la vue d'Apple (voir `HabillageDuScan`). Une
   seule, pour tous les scans. Elle ne reçoit que des copies, et rien ne revient
   d'elle au relevé : allumée ou non, il est le même.
   */
  private lazy var habillage: HabillageDuScan = {
    let h = HabillageDuScan()
    h.oeil = { [weak self] taille in self?.oeilDuScan(taille) }
    h.memoire = { RoomColorSampler.shared.lire($0, $1) }
    h.quandIlChange = { RoomScanEvents.shared?.emit(name: "onHabillage", body: ["actif": $0]) }
    gardien.compteur.aChaqueSeconde = { [weak self, weak h] n in
      h?.seconde(images: n, cameraLente: self?.gardien.compteur.cameraLente ?? false,
                 chaleur: GardienDuRelief.rang(ProcessInfo.processInfo.thermalState))
    }
    return h
  }()

  /// Ce que le lecteur de coffres, en JavaScript, a compris en direct (voir `LectureEnDirect`).
  func montrerEnDirect(_ lectures: [[String: Any]]) {
    DispatchQueue.main.async {
      guard !self.enPause, !self.abandonne, self.stopResolver == nil else { return }
      self.habillage.recevoir(lectures)
    }
  }

  /// La caméra de l'instant, en nombres ; l'image d'ARKit repart en sortant du bloc.
  private func oeilDuScan(_ taille: CGSize) -> OeilDuScan? {
    guard taille.width > 0, taille.height > 0 else { return nil }
    return autoreleasepool { () -> OeilDuScan? in
      guard let camera = captureView?.captureSession.arSession.currentFrame?.camera else { return nil }
      if case .notAvailable = camera.trackingState { return nil }
      let c = camera.transform.columns.3
      // L'app ne se tient que droite, et Apple remplit l'écran : la même coupe que la sienne.
      return OeilDuScan(
        projection: camera.projectionMatrix(for: .portrait, viewportSize: taille, zNear: 0.01, zFar: 50),
        vue: camera.viewMatrix(for: .portrait), position: SIMD3<Float>(c.x, c.y, c.z),
        largeur: Float(taille.width), hauteur: Float(taille.height))
    }
  }

  /// Apple dit quelque chose en ce moment : rien ne se nomme par-dessus.
  private var phraseDApple: Bool { !derniereInstruction.isEmpty && derniereInstruction != "normal" }

  // MARK: - Cycle de vie de la vue

  /**
   La vue montrée à l'écran : le scan de RoomPlan, dans un conteneur que React
   dimensionne.
   */
  func makeContainer() -> UIView {
    let boite = UIView(frame: .zero)
    conteneur = boite
    poserLaVue(dans: boite)
    return boite
  }

  private func poserLaVue(dans boite: UIView) {
    let scan = makeCaptureView()
    scan.frame = boite.bounds
    scan.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    boite.subviews.forEach { $0.removeFromSuperview() }
    boite.addSubview(scan)
    // Retirée avec le reste deux lignes plus haut : elle revient par-dessus.
    habillage.poser(dans: boite)
  }

  func makeCaptureView() -> RoomCaptureView {
    /*
      LA VUE D'UN SCAN PRÉCÉDENT SE TAIT. Elle peut traîner, détachée de
      l'écran, avec un assemblage encore en route (un scan quitté pendant
      qu'il s'assemblait) : ses rappels tardifs parleraient au relevé neuf
      comme si c'étaient les siens.
    */
    captureView?.delegate = nil
    captureView?.captureSession.delegate = nil
    finirLeGuet()
    let view = RoomCaptureView(frame: .zero)
    repereEnCours &+= 1
    view.delegate = self
    view.captureSession.delegate = self
    captureView = view
    let depart = pendingStart
    pendingStart = false
    if depart, raccordVoulu, let c = carteUtile() {
      raccordVoulu = false
      commencerLeRaccord(view, c)
      return view
    }
    // La carte est partie entre-temps (mémoire basse) : l'écran ne fait pas viser la pièce d'avant pour rien.
    if depart { direQuOnCherche(false) }
    // Relevé des couleurs ET du cap : lecture seule sur la session ARKit
    // de RoomPlan, l'un comme l'autre.
    brancherLesReleveurs(view)
    if depart { view.captureSession.run(configuration: configuration) }
    return view
  }

  // MARK: - Commandes du bridge

  /// `fresh` : nouveau scan (les couleurs relevées repartent de zéro).
  /// Une reprise après pause conserve ce qui a déjà été relevé.
  /// `additif` : ce passage S'AJOUTE au logement déjà relevé.
  func start(fresh: Bool = true, additif: Bool = false) {
    /*
      SUR LE FIL PRINCIPAL, TOUJOURS. Le pont appelle depuis un fil de fond ;
      ces listes sont lues et écrites par les rappels de RoomPlan, sur le fil
      principal — deux fils sur le même tableau, c'est un plantage en
      attente. On s'y rend d'abord.
    */
    guard Thread.isMainThread else {
      DispatchQueue.main.async { self.start(fresh: fresh, additif: additif) }
      return
    }
    enPause = false
    sessionEnPanne = false
    abandonne = false
    // Fini de veiller : RoomPlan reprend la session, le gardien repart avec lui.
    gardien.arreter()
    finirLeRaccord(.coupe)
    if !fresh { raccordVoulu = false }
    rienCommence = false
    derniereInstruction = ""
    // Interrompu puis repris, ARKit repart d'où il croit être : ce scan a son monde à lui.
    if !fresh, trait != traitDuPassage { mondes[repereEnCours] = nil }
    traitDuPassage = trait
    // Les murs vus sont ceux de CE passage : gardés d'une reprise à l'autre, un
    // passage vide se faisait passer pour perdu. Sauf si les données du
    // précédent ne sont pas encore arrivées : elles ont besoin du compte.
    if fresh || !finAttendue { mursVus = 0 }
    if fresh {
      /*
        UNE PROMESSE ABANDONNÉE NE S'ACCROCHE PAS AU SCAN SUIVANT. On peut
        quitter un assemblage qui n'aboutit pas (l'écran offre la sortie au
        bout d'une minute et demie) : sa promesse restait posée, et le
        « Terminer » du relevé suivant s'y enchaînait — figé à son tour, ou
        servi avec l'ancien relevé. Personne ne l'attend plus : on l'oublie.
      */
      clearPromise()
      // Ce qui s'assemblait pour le relevé d'avant ne le concerne plus.
      generationReleve &+= 1
      finirLeGuet()
      repereEnCours &+= 1
      oublierLesAssemblages()
      arreterLaSonde()
      retours = []
      reunion = nil
      raccordDit = [:]
      cartePrise = nil
      // Une pièce de plus garde les couleurs et le nord des pièces livrées.
      var garder: Set<Int> = additif ? Set(releves.prefix(passagesLivres).map { $0.repere }) : []
      // Celles du relevé qui attend de côté aussi : il peut revenir.
      for cote in deCote.values { garder.formUnion(cote.releves.map { $0.repere }) }
      RoomColorSampler.shared.reset(garder: garder)
      RoomScanCompass.shared.reset(garder: garder)
      gardien.nouveauReleve()
      habillage.nouveauReleve()
      // Un relevé tout neuf oublie les passages précédents ; un passage
      // ajouté les garde, ce sont eux qu'on va fusionner.
      if additif {
        releves = Array(releves.prefix(passagesLivres))
        trajet = Array(trajet.prefix(trajetLivre))
        coupesDuTrajet.removeAll { $0.debut >= trajetLivre }
        raccordVoulu = carteUtile() != nil
        if !raccordVoulu { raccordDit["issue"] = Raccord.Issue.sansCarte.rawValue }
      } else {
        raccordVoulu = false
        carte = nil
        releves.removeAll()
        passagesLivres = 0
        trajet.removeAll()
        coupesDuTrajet = []
        trajetLivre = 0
        trajetAvant = 0
        verrouMaillage.lock()
        lectures = [:]
        verrouMaillage.unlock()
        torcheAuto = false
        torcheRefusee = false
        sombreDepuis = nil
        // Les photos des murs suivent le relevé : un passage ajouté les garde.
        PhotographeDesMurs.shared.reset()
      }
    }
    arretPourPause = false
    erreurDeFin = nil
    pieceVue = nil
    secours.ouvrir(neuf: fresh)
    tenirEveille(true)
    dernierApercu = []
    analyseEnCours = false
    dernierEtatEnergie = ""
    derniereVerifEnergie = Date.distantPast
    DispatchQueue.main.async {
      UIDevice.current.isBatteryMonitoringEnabled = true
      // Une reprise après pause ne remet pas le compteur à zéro : la mesure
      // couvre tout le relevé, pas son dernier morceau.
      if fresh || self.debutDuScan == nil {
        self.debutDuScan = Date()
        self.batterieAuDepart = UIDevice.current.batteryLevel
      }
      // Une vue d'un scan précédent peut encore traîner, détachée de l'écran :
      // ne relancer la session que sur une vue réellement affichée.
      // Se reconnaître demande une session qui n'a encore rien vu : vue neuve.
      if self.raccordVoulu { self.relacherLaVue() }
      if let view = self.captureView, view.window != nil {
        self.brancherLesReleveurs(view)
        if !fresh { self.sonder("pause", absence: 0) }
        view.captureSession.run(configuration: self.configuration)
      } else {
        self.pendingStart = true
        // « Recommencer » sur le même écran, sa vue déjà rendue (voir
        // `relacherLaVue`) : une vue neuve prend sa place, et démarre.
        if self.captureView == nil, let boite = self.conteneur, boite.window != nil {
          self.poserLaVue(dans: boite)
        }
      }
    }
  }

  /**
   LE PLUS GRAND TROU DU CONTOUR — un mur qui manque, pendant qu'on peut
   encore aller le balayer.

   Proposé comme amélioration du scan : une pièce dont un pan n'a pas été vu
   ressort OUVERTE — le plan doit la refermer à la main, en ligne droite, et
   l'on ne sait plus ce qu'il y avait là (une porte ? un retour ?). Deux bouts
   de mur LIBRES (rien à moins de trente centimètres) qui se font face à moins
   de trois mètres et demi : c'est presque toujours le mur qui manque entre
   eux. En mètres ; zéro quand tout est fermé.
   */
  /**
   Un point de plus au chemin de la caméra, s'il s'est éloigné de quinze
   centimètres du dernier. On ne garde de l'image que sa position : l'image
   elle-même n'est pas retenue (ARKit cale quand on garde ses images).
   */
  private func noterLeTrajet(_ camera: simd_float4x4) {
    let c = camera.columns.3
    let n = trajet.count
    // Une session neuve : le dernier point n'est pas dans le même monde.
    let neuve = coupesDuTrajet.last?.repere != repereEnCours
    if neuve { coupesDuTrajet.append(Reperes.Coupe(debut: n, repere: repereEnCours)) }
    if n >= 2, !neuve {
      let dx: Float = c.x - trajet[n - 2]
      let dz: Float = c.z - trajet[n - 1]
      if dx * dx + dz * dz < 0.0225 { return }
    }
    trajet.append(c.x)
    trajet.append(c.z)
  }

  /// Sous cent cinquante lumens (mille : une pièce bien éclairée), une
  /// seconde et demie durant, l'image se brouille : la torche s'allume.
  private func surveillerLaLumiere(_ lumiere: CGFloat?) {
    guard !torcheAuto, !torcheRefusee, let lumiere = lumiere else { return }
    guard lumiere < 150 else {
      sombreDepuis = nil
      return
    }
    guard let debut = sombreDepuis else {
      sombreDepuis = Date()
      return
    }
    if Date().timeIntervalSince(debut) > 1.5 { allumerLaTorche() }
  }

  private func allumerLaTorche() {
    guard !torcheAuto, !torcheRefusee else { return }
    guard let device = AVCaptureDevice.default(for: .video), device.hasTorch,
          device.torchMode != .on else { return }
    do {
      try device.lockForConfiguration()
      device.torchMode = .on
      device.unlockForConfiguration()
    } catch {
      return
    }
    torcheAuto = true
    RoomScanEvents.shared?.emit(name: "onTorche", body: ["on": true, "auto": true])
  }

  /// Le geste sur la torche : éteinte à la main, elle ne se rallume plus d'elle-même.
  func torcheManuelle(_ on: Bool) {
    DispatchQueue.main.async {
      if !on && self.torcheAuto { self.torcheRefusee = true }
      if !on { self.torcheAuto = false }
    }
  }

  static func trouDuContour(_ murs: [CapturedRoom.Surface]) -> Float {
    let segs: [(SIMD2<Float>, SIMD2<Float>)] = murs.map { m in
      let t = m.transform
      let c = SIMD2<Float>(t.columns.3.x, t.columns.3.z)
      var u = SIMD2<Float>(t.columns.0.x, t.columns.0.z)
      u = simd_length(u) > 1e-5 ? simd_normalize(u) : SIMD2<Float>(1, 0)
      let h = m.dimensions.x / 2
      return (c - u * h, c + u * h)
    }
    func distance(_ p: SIMD2<Float>, _ s: (SIMD2<Float>, SIMD2<Float>)) -> Float {
      let ab = s.1 - s.0
      let l2 = simd_dot(ab, ab)
      let t = l2 > 1e-6 ? max(0, min(1, simd_dot(p - s.0, ab) / l2)) : 0
      return simd_distance(p, s.0 + ab * t)
    }
    var libres: [SIMD2<Float>] = []
    for (i, s) in segs.enumerated() {
      for p in [s.0, s.1] {
        var touche = false
        for (j, o) in segs.enumerated() where j != i && distance(p, o) < 0.3 {
          touche = true
          break
        }
        if !touche { libres.append(p) }
      }
    }
    var pire: Float = 0
    for i in 0..<libres.count {
      for j in (i + 1)..<libres.count {
        let d = simd_distance(libres[i], libres[j])
        if d >= 0.3, d < 3.5 { pire = max(pire, d) }
      }
    }
    return pire
  }

  func pause() {
    guard Thread.isMainThread else {
      DispatchQueue.main.async { self.pause() }
      return
    }
    // ARKit se cherchait encore : on reprendra à neuf, comme avant.
    if raccord != nil {
      finirLeRaccord(.coupe)
      relacherLaVue()
      rienCommence = true
      enPause = true
      laisserDormirPlusTard()
      return
    }
    copierLePassageQuiFinit()
    enPause = true
    arretPourPause = true
    habillage.eteindre()
    gardien.arreter()
    // ARKit reste chaud pendant la pause : la chaleur aussi se surveille.
    gardien.veiller { [weak self] in self?.surveillerLEnergie() }
    RoomColorSampler.shared.detach()
    PhotographeDesMurs.shared.detach()
    // La boussole aussi : en pause, ses capteurs tournaient pour rien. La
    // reprise la rattache (voir `start`).
    RoomScanCompass.shared.detach()
    // Un appel met en pause : l'assemblage a droit à quelques secondes de plus.
    sursis?.finir()
    sursis = Sursis()
    // iOS 17 garde ARKit chaud : la reprise se relocalise au lieu de
    // repartir de zéro.
    fermerLaSession(garderARKit: true)
    laisserDormirPlusTard()
  }

  /// Le téléphone oublié en pause finit par s'endormir : trois minutes.
  private func laisserDormirPlusTard() {
    let generation: Int = generationReleve
    DispatchQueue.main.asyncAfter(deadline: .now() + 180) { [weak self] in
      guard let self = self, self.generationReleve == generation, self.enPause else { return }
      self.tenirEveille(false)
    }
  }

  /**
   LA COPIE DE SECOURS — les passages déjà assemblés de ce relevé, et celui
   qu'on balaie. Ici, on ne prend que des copies ; tout le reste se fait sur la
   file de `secours`.
   */
  private func copierLeReleve() {
    guard let vue = pieceVue, vue.piece.walls.count >= CopieDeSecours.MURS_MIN else { return }
    let pieces: [PieceRelevee] = Array(releves.dropFirst(passagesLivres)) + [vue]
    let chemin: [Float] = trajet
    let coupes: [Reperes.Coupe] = coupesDuTrajet
    secours.ecrire { Self.copieDe(pieces, trajet: chemin, coupes: coupes) }
  }

  /// Pause, « Terminer » ou panne : la dernière vue, sans attendre les dix secondes.
  private func copierLePassageQuiFinit() {
    copierLeReleve()
    pieceVue = nil
  }

  /**
   CE QU'ON RECOPIE A LA FORME DU RELEVÉ RENDU À « TERMINER », sans couleurs,
   photos ni reliefs. Des passages vus dans des mondes différents ne se
   superposent pas : on garde le monde où l'on a relevé le plus de murs. Avant
   iOS 17, une reprise change de monde sans le dire : le passage le plus complet.
   */
  static func copieDe(_ pieces: [PieceRelevee], trajet: [Float], coupes: [Reperes.Coupe]) -> [String: Any]? {
    func metres(_ liste: [PieceRelevee]) -> Float {
      liste.reduce(Float(0)) { t, p in p.piece.walls.reduce(t) { $0 + $1.dimensions.x } }
    }
    var gardees: [PieceRelevee] = laPlusComplete(pieces).map { [$0] } ?? []
    if #available(iOS 17.0, *) {
      let mondes = Dictionary(grouping: pieces, by: { $0.repere })
      gardees = mondes.values.max { metres($0) < metres($1) } ?? []
    }
    guard let repere = gardees.first?.repere else { return nil }
    let salles: [CapturedRoom] = gardees.map { $0.piece }
    let surfaces: [[String: Any]] = surfacesJSON(
      walls: salles.flatMap { $0.walls }, doors: salles.flatMap { $0.doors },
      windows: salles.flatMap { $0.windows }, openings: salles.flatMap { $0.openings })
    return [
      "surfaces": surfaces,
      "objects": objectsJSON(salles.flatMap { $0.objects }),
      "sections": salles.flatMap { sectionsDe($0) },
      "sols": salles.flatMap { solsDe($0) },
      "trajet": Reperes.chemin(trajet, coupes, repere: repere),
    ]
  }

  /**
   ARRÊTER LA SESSION, ET NE PAS ATTENDRE POUR TOUJOURS. RoomPlan rend ses
   données brutes à `didEndWith` ; une session qui n'avait pas vraiment
   démarré peut ne rappeler personne. Une minute — un grand logement prend son
   temps —, puis on fait avec ce qu'on a.
   */
  private func fermerLaSession(garderARKit: Bool) {
    guard let session = captureView?.captureSession else { return }
    finAttendue = true
    traitArrete = traitDuPassage
    numeroDeFin &+= 1
    let fin: Int = numeroDeFin
    if #available(iOS 17.0, *) {
      session.stop(pauseARSession: !garderARKit)
    } else {
      session.stop()
    }
    DispatchQueue.main.asyncAfter(deadline: .now() + 60) { [weak self] in
      guard let self = self, self.numeroDeFin == fin, self.finAttendue else { return }
      self.finAttendue = false
      self.livrerSiPret()
    }
  }

  /// Tout ce qui s'assemblait pour un relevé qu'on quitte ou qu'on recommence.
  private func oublierLesAssemblages() {
    finAttendue = false
    assemblagesEnCours = 0
    livraisonEnCours = false
    brutsEnAttente = []
    dernierPassageRate = false
    vueAttendue = false
    pieceDeLaVue = nil
    pieceVide = nil
    rendreLeSursis()
  }

  private func rendreLeSursis() {
    sursis?.finir()
    sursis = nil
  }

  /**
   L'IPHONE NE S'ENDORT PAS PENDANT QU'ON BALAIE. On ne touche pas l'écran en
   scannant : au bout de trente secondes (le réglage d'usine), il pouvait
   s'éteindre, mettre l'app en arrière-plan et le scan en pause. Rendu à
   l'utilisateur dès que le scan se termine.
   */
  private func tenirEveille(_ oui: Bool) {
    UIApplication.shared.isIdleTimerDisabled = oui
  }

  /**
   LE SCAN FINI REND LA CAMÉRA ET SA MÉMOIRE. « Terminer » depuis une pause
   livrait sans jamais arrêter ARKit, que la pause garde chaud : la caméra et
   le LiDAR tournaient encore sous le plan ouvert. Et la vue du scan, avec
   tout ce qu'ARKit a retenu de la pièce, restait en mémoire jusqu'au scan
   suivant.
   */
  private func relacherLaVue() {
    finirLeGuet()
    arreterLaSonde()
    finirLeRaccord(.coupe)
    gardien.arreter()
    gardien.relacher()
    captureView?.captureSession.arSession.pause()
    captureView?.delegate = nil
    captureView?.captureSession.delegate = nil
    captureView = nil
  }

  /// Un relevé jeté ne garde ni son maillage, ni sa profondeur : des dizaines de mégaoctets.
  private func oublierLeMaillage() {
    verrouMaillage.lock()
    generationMaillage &+= 1
    maillageReleve = nil
    sommetsReleves = []
    surfaceRelevee = ([], [])
    verrouMaillage.unlock()
    gardien.relacher()
    RoomColorSampler.shared.oublierLaProfondeur()
  }

  func resume() {
    start(fresh: false)
  }

  /**
   ON REFAIT LE DERNIER SCAN — appelé juste avant `start`. Les passages du plan
   se mettent de côté, et le dernier livré sort de la pile : la pièce refaite
   se réunissait sinon à la pièce ratée. Ils attendent là qu'on choisisse entre
   l'ancien relevé et le nouveau ; abandonner, ou un scan sans un mur, les
   reprend. C'est le JavaScript qui le demande : lui seul sait ce qu'on a choisi.
   */
  func mettreDeCote(_ jeton: Int) {
    guard Thread.isMainThread else {
      DispatchQueue.main.async { self.mettreDeCote(jeton) }
      return
    }
    verrouMaillage.lock()
    let lues = lectures
    verrouMaillage.unlock()
    deCote[jeton] = ReleveDeCote(
      releves: Array(releves.prefix(passagesLivres)), livresAvant: livresAvant,
      trajet: Array(trajet.prefix(trajetLivre)), coupes: coupesDuTrajet.filter { $0.debut < trajetLivre },
      trajetAvant: trajetAvant, lectures: lues, carte: carte)
    passagesLivres = min(livresAvant, passagesLivres)
    trajetLivre = min(trajetAvant, trajetLivre)
  }

  /// Le plan reprend ces passages : la pièce suivante se raccordera à eux.
  func reprendreDeCote(_ jeton: Int) {
    guard Thread.isMainThread else {
      DispatchQueue.main.async { self.reprendreDeCote(jeton) }
      return
    }
    guard let avant = deCote.removeValue(forKey: jeton) else { return }
    releves = avant.releves
    passagesLivres = avant.releves.count
    carte = avant.carte
    livresAvant = avant.livresAvant
    trajet = avant.trajet
    trajetLivre = avant.trajet.count
    trajetAvant = avant.trajetAvant
    coupesDuTrajet = avant.coupes
    verrouMaillage.lock()
    lectures = avant.lectures
    verrouMaillage.unlock()
  }

  /// Les autres s'oublient : plus aucun « Annuler » ni « Rétablir » n'y mène.
  func garderDeCote(_ jetons: [Int]) {
    guard Thread.isMainThread else {
      DispatchQueue.main.async { self.garderDeCote(jetons) }
      return
    }
    deCote = deCote.filter { jetons.contains($0.key) }
  }

  /*
    « ABANDONNER » ÉTEINT POUR DE BON — relevé « fiabilité » : sous iOS 17,
    la croix passait par `pause`, qui garde la session ARKit chaude pour la
    reprise. L'écran de scan disparu, la caméra et le LiDAR tournaient
    encore (point vert, batterie, chauffe), et RoomPlan assemblait un relevé
    que personne n'attendait. Ici : rien ne s'assemble, la promesse en
    attente est rejetée, et la session ARKit s'arrête.
  */
  func abandonner() {
    guard Thread.isMainThread else {
      DispatchQueue.main.async { self.abandonner() }
      return
    }
    // RoomPlan pas encore parti : sa session ne s'arrête pas, elle se rend.
    if raccord != nil { relacherLaVue() }
    rienCommence = false
    abandonne = true
    enPause = true
    habillage.eteindre()
    pieceVue = nil
    secours.fermer()
    secours.effacer()
    // Ce qui s'assemblait encore pour ce relevé ne sera plus livré.
    generationReleve &+= 1
    stopRejecter?("SCAN_CANCELLED", "Le scan a été abandonné.", nil)
    clearPromise()
    oublierLesAssemblages()
    releves = Array(releves.prefix(passagesLivres))
    tenirEveille(false)
    gardien.arreter()
    RoomColorSampler.shared.detach()
    PhotographeDesMurs.shared.detach()
    RoomScanCompass.shared.detach()
    if #available(iOS 17.0, *) {
      captureView?.captureSession.stop(pauseARSession: true)
    } else {
      captureView?.captureSession.stop()
    }
    // Déjà en pause (session arrêtée, ARKit gardé chaud) : arrêter la
    // session ne rappelle personne, on coupe ARKit directement.
    relacherLaVue()
    oublierLeMaillage()
  }

  func stop(resolve: @escaping RCTPromiseResolveBlock,
            reject: @escaping RCTPromiseRejectBlock) {
    guard Thread.isMainThread else {
      DispatchQueue.main.async { self.stop(resolve: resolve, reject: reject) }
      return
    }
    /*
      UN SECOND « TERMINER » ATTEND LE MÊME RÉSULTAT. Il écrasait la promesse
      du premier, qui ne se réglait jamais ; les deux reçoivent maintenant
      le relevé, et l'assemblage ne repart pas une seconde fois.
    */
    if let r0 = stopResolver, let j0 = stopRejecter {
      stopResolver = { v in
        r0(v)
        resolve(v)
      }
      stopRejecter = { c, m, e in
        j0(c, m, e)
        reject(c, m, e)
      }
      return
    }
    // RoomPlan n'était pas encore parti : un passage sans un mur, comme si l'on terminait aussitôt.
    if raccord != nil || rienCommence {
      abandonner()
      resolve(["modelPath": "", "surfaces": [], "objects": [], "passages": 1, "passagesPerdus": 0] as [String: Any])
      return
    }
    // Sans vue de scan, rien ne s'assemblera : on le dit tout de suite.
    guard captureView != nil else {
      reject("NO_SCAN", "Aucun scan en cours", nil)
      return
    }
    stopResolver = resolve
    stopRejecter = reject
    terminerA = CACurrentMediaTime()
    habillage.eteindre()
    finirLeGuet()
    prendreLaCarte()
    /*
      « TERMINER » SUR UNE SESSION DÉJÀ ARRÊTÉE — en pause, ou tombée en
      panne. L'arrêter une seconde fois ne rappelle personne, et la promesse
      attendait pour toujours. On livre les passages assemblés dès que le
      dernier l'est ; s'il n'y en a aucun, on le dit tout de suite.
    */
    if enPause || sessionEnPanne {
      lancerLeMaillage()
      livrerSiPret()
      return
    }
    // L'assemblage aussi peut faire tomber l'app : la copie est à jour avant lui.
    copierLePassageQuiFinit()
    // La session se fige : continuer à lire `currentFrame` ne ferait que
    // rejouer la dernière image et fausser les moyennes.
    RoomColorSampler.shared.detach()
    PhotographeDesMurs.shared.detach()
    // Le maillage se lit AVANT l'arrêt : une session arrêtée n'a plus
    // d'image courante, donc plus d'ancres.
    lancerLeMaillage()
    // Relancer une configuration après l'arrêt rallumerait la caméra.
    gardien.arreter()
    arretPourPause = false
    // Ces deux-là parlent du passage qui se termine ICI, pas de celui d'avant :
    // un raté d'avant l'appel ne se laisse pas remplacer par la fin du scan.
    dernierPassageRate = false
    pieceDeLaVue = nil
    vueAttendue = true
    // Verrouiller l'iPhone aussitôt après « Terminer » : même sursis qu'un appel.
    sursis?.finir()
    sursis = Sursis()
    let generation: Int = generationReleve
    // Si la vue ne rend rien, une minute, puis on répond sans elle.
    DispatchQueue.main.asyncAfter(deadline: .now() + 60) { [weak self] in
      guard let self = self, self.generationReleve == generation, self.vueAttendue else { return }
      self.vueAttendue = false
      // Déjà livré sans elle : elle rend sa mémoire.
      if self.stopResolver == nil { self.relacherLaVue() }
      self.livrerSiPret()
    }
    // Les données brutes arrivent dans `didEndWith`, qui les assemble.
    fermerLaSession(garderARKit: false)
  }

  /**
   Le maillage LiDAR de CET arrêt, bâti sur une file de fond. Son numéro
   empêche un maillage d'un arrêt précédent d'être livré à sa place.
   */
  private func lancerLeMaillage() {
    verrouMaillage.lock()
    generationMaillage &+= 1
    let generation: Int = generationMaillage
    maillageReleve = nil
    sommetsReleves = []
    surfaceRelevee = ([], [])
    verrouMaillage.unlock()
    guard let session = captureView?.captureSession.arSession else { return }
    // Et celles qu'on avait gardées si l'iPhone a chauffé en route.
    let ancres = gardien.completer(RoomScanMaillage.ancresDe(session))
    gardien.finir(session, ancres: ancres.count)
    maillageFini.enter()
    DispatchQueue.global(qos: .userInitiated).async {
      let maillage = RoomScanMaillage.construire(ancres)
      let sommets = RoomScanMaillage.sommetsDuMonde(ancres)
      /*
        CE QUI SERT AU PLAN SE RANGE D'ABORD. La surface ne sert qu'à mesurer,
        et c'est la plus longue : calculée avant, elle pouvait faire passer
        les trois secondes d'attente, et tout le maillage se perdait avec
        elle, sans un mot.
      */
      self.verrouMaillage.lock()
      if generation == self.generationMaillage {
        self.maillageReleve = maillage
        self.sommetsReleves = sommets
      }
      self.verrouMaillage.unlock()
      let surface = RoomScanMaillage.surfaceDuMonde(ancres)
      self.verrouMaillage.lock()
      if generation == self.generationMaillage { self.surfaceRelevee = surface }
      self.verrouMaillage.unlock()
      self.maillageFini.leave()
    }
  }

  private func clearPromise() { stopResolver = nil; stopRejecter = nil }

  /// Chaleur (sérieuse ou critique) et batterie sous 15 % hors charge, dites
  /// au JavaScript quand l'état change : le bandeau dit de terminer à temps.
  private func surveillerLEnergie() {
    guard Date().timeIntervalSince(derniereVerifEnergie) > 10 else { return }
    derniereVerifEnergie = Date()
    var corps: [String: Any] = [:]
    switch ProcessInfo.processInfo.thermalState {
    case .serious: corps["thermique"] = "chaud"
    case .critical: corps["thermique"] = "brûlant"
    default: break
    }
    let niveau = UIDevice.current.batteryLevel
    let charge = UIDevice.current.batteryState
    // Niveau inconnu (−1, simulateur) : on ne l'invente pas ; en charge, rien à craindre.
    if niveau >= 0, niveau <= 0.15, charge != .charging, charge != .full {
      corps["batterie"] = Int((niveau * 100).rounded())
    }
    let chaleur = corps["thermique"] as? String ?? ""
    let reste = (corps["batterie"] as? Int).map { String($0) } ?? ""
    let etat = chaleur + "|" + reste
    guard etat != dernierEtatEnergie else { return }
    dernierEtatEnergie = etat
    RoomScanEvents.shared?.emit(name: "onEnergie", body: corps)
  }

  /// Durée, batterie consommée (en points de pour cent) et chaleur.
  private func energieDuScan() -> [String: Any] {
    var out: [String: Any] = [
      "secondes": debutDuScan.map { Date().timeIntervalSince($0) } ?? 0,
    ]
    let fin = UIDevice.current.batteryLevel
    // Simulateur, ou niveau inconnu : −1. On ne l'invente pas.
    if batterieAuDepart >= 0, fin >= 0 {
      out["batterie"] = max(0, Double(batterieAuDepart - fin) * 100)
    }
    switch ProcessInfo.processInfo.thermalState {
    case .nominal: out["thermique"] = "frais"
    case .fair: out["thermique"] = "tiède"
    case .serious: out["thermique"] = "chaud"
    case .critical: out["thermique"] = "brûlant"
    @unknown default: break
    }
    return out
  }

  // MARK: - RoomCaptureViewDelegate (résultat final)

  // true = laisser aussi la vue post-traiter les données brutes.
  func captureView(shouldPresent roomDataForProcessing: CapturedRoomData,
                   error: Error?) -> Bool {
    // Une pause, une panne : on assemble nous-mêmes (`didEndWith`). La vue
    // refaisait le même calcul et dessinait un modèle que personne ne regarde.
    if arretPourPause || (error != nil && stopResolver == nil) { return false }
    // Un relevé abandonné ne s'assemble pas (voir `abandonner`).
    return !abandonne
  }

  /**
   LE FILET : la vue a assemblé le dernier passage de son côté. Il ne sert que
   si le nôtre a échoué ; livré entre-temps, il ne reste qu'à rendre la vue.
   */
  func captureView(didPresent processedResult: CapturedRoom, error: Error?) {
    guard Thread.isMainThread else {
      DispatchQueue.main.async { self.captureView(didPresent: processedResult, error: error) }
      return
    }
    guard vueAttendue else { return }
    vueAttendue = false
    guard stopResolver != nil else {
      relacherLaVue()
      return
    }
    if error == nil {
      if dernierPassageRate, !brutsEnAttente.isEmpty {
        let brut = brutsEnAttente.removeLast()
        dernierPassageRate = false
        ranger(processedResult, repere: brut.repere, trait: brut.trait)
      } else {
        pieceDeLaVue = processedResult
      }
    }
    livrerSiPret()
  }

  /// Un passage assemblé rejoint la pile ; sans mur, il n'a rien à y faire.
  private func ranger(_ piece: CapturedRoom, repere: Int, trait: Int) {
    if piece.walls.isEmpty {
      pieceVide = piece
    } else {
      releves.append(PieceRelevee(piece: piece, repere: repere, trait: trait))
    }
  }

  /**
   UN PASSAGE SE TERMINE — pause, « Terminer » ou panne : ses données brutes
   s'assemblent tout de suite, et chacune pour elle-même. Deux arrêts
   rapprochés partageaient une seule place : le second effaçait le premier.
   */
  private func assemblerLePassage(_ donnees: CapturedRoomData) {
    assemblagesEnCours += 1
    let brut = PassageBrut(donnees: donnees, repere: repereEnCours, trait: traitArrete ?? traitDuPassage)
    traitArrete = nil
    let avecDesMurs: Bool = mursVus > 0
    let generation: Int = generationReleve
    let fin: Int = numeroDeFin
    Task { [weak self] in
      let piece: CapturedRoom? = await Self.embellir(brut.donnees)
      await MainActor.run {
        guard let self = self else { return }
        // Un relevé quitté ne glisse pas son passage dans le suivant.
        guard self.generationReleve == generation else { return }
        self.assemblagesEnCours -= 1
        // La vue n'assemble que le tout dernier passage : elle ne remplace que lui.
        let dernier: Bool = fin == self.numeroDeFin
        if dernier { self.dernierPassageRate = false }
        if let piece = piece {
          self.ranger(piece, repere: brut.repere, trait: brut.trait)
        } else if dernier, let vue = self.pieceDeLaVue {
          self.ranger(vue, repere: brut.repere, trait: brut.trait)
        } else if avecDesMurs {
          if dernier {
            self.brutsEnAttente.append(brut)
            self.dernierPassageRate = true
          } else {
            // En tête : `didPresent` retire le dernier de la liste.
            self.brutsEnAttente.insert(brut, at: 0)
          }
        }
        if dernier { self.pieceDeLaVue = nil }
        // Un second arrêt en cours a encore besoin de son sursis.
        if self.assemblagesEnCours == 0, !self.finAttendue { self.rendreLeSursis() }
        self.livrerSiPret()
      }
    }
  }

  /**
   LIVRER, QUAND TOUT EST LÀ. Appelée à chaque étape ; elle ne fait rien tant
   que personne n'attend, qu'un passage s'assemble encore, ou que la vue peut
   encore sauver le dernier.

   Les passages ratés ont droit à une SECONDE CHANCE (l'app est revenue au
   premier plan), puis tout se réunit. Si l'iPhone refuse de réunir, on livre
   les passages QUI SE SUPERPOSENT À COUP SÛR (voir `Reperes.ensemble`) : on ne
   rendait que le plus complet, et la chambre relevée après une pause se perdait. Le
   JavaScript reçoit le nombre de passages qui manquent, et le dit.
   */
  private func livrerSiPret() {
    guard stopResolver != nil, !livraisonEnCours, !finAttendue, assemblagesEnCours == 0 else { return }
    if vueAttendue, dernierPassageRate { return }
    // La seconde chance attend le premier plan (voir `retourAuPremierPlan`) :
    // en arrière-plan, elle échouerait comme la première et le relevé partirait.
    if !brutsEnAttente.isEmpty, UIApplication.shared.applicationState == .background { return }
    livraisonEnCours = true
    let generation: Int = generationReleve
    let assembles: [PieceRelevee] = releves
    let bruts: [PassageBrut] = brutsEnAttente
    let livres: Int = passagesLivres
    let mondes: [Int: Int] = self.mondes
    Task { [weak self] in
      var toutes: [PieceRelevee] = assembles
      var rates = 0
      for brut in bruts {
        if let piece = await Self.embellir(brut.donnees) {
          if !piece.walls.isEmpty { toutes.append(PieceRelevee(piece: piece, repere: brut.repere, trait: brut.trait)) }
        } else {
          rates += 1
        }
      }
      let reunies: [PieceRelevee] = toutes
      let manques: Int = rates
      var bilan: [String: Any]?
      if #available(iOS 17.0, *), reunies.count > 1, reunies.count > livres {
        let plusieurs = Set(reunies.map { $0.repere }).count > 1
        let origines = Set(reunies.map { mondes[$0.repere] ?? $0.repere }).count
        let vus = reunies.map { Self.releve($0.piece, repere: $0.repere, trait: $0.trait) }
        /*
          D'UNE AUTRE ORIGINE, OU D'UN AUTRE ÉTAGE : on ne demande même pas à
          Apple, la pièce se pose à côté. Il a déjà réuni ce qu'il dit
          incompatible, et l'étage s'écrasait sur la pièce du dessous. Un
          premier relevé, même coupé en deux, garde son chemin d'avant.
        */
        let aCote: String? = livres == 0 || !plusieurs ? nil : origines > 1 ? "origines"
          : Reperes.autreEtage(Array(vus.dropFirst(livres)), Array(vus.prefix(livres))) ? "etage" : nil
        let (structure, erreur): (CapturedStructure?, String?) =
          await aCote == nil ? Self.fusionner(reunies.map { $0.piece }) : (nil, nil)
        /*
          APRÈS UN APPEL, L'IPHONE RÉUNIT QUAND MÊME des passages qu'Apple dit
          incompatibles (voir `Reperes.defaut`). On relit ce qu'il rend, et l'on
          se passe de lui s'il a posé une pièce en travers. Un scan sans
          interruption, lui, est rendu tel quel. Deux scans, même raccordés,
          n'ont pas eu le même suivi : on relit aussi.
        */
        let interrompu = Reperes.interrompu(reunies.map { (repere: $0.repere, trait: $0.trait) })
        let memeOrigine = plusieurs
          && Raccord.memeMonde(reunies.map { (repere: $0.repere, trait: $0.trait, monde: mondes[$0.repere] ?? $0.repere) })
        let defaut: String? = interrompu || plusieurs
          ? structure.flatMap { s in
            Reperes.defaut(s.rooms.map { Self.releve($0, repere: 0, trait: 0) }, memeOrigine: memeOrigine)
          } : nil
        var dit: [String: Any] = [
          "interrompu": interrompu, "mondes": origines,
          "reunion": aCote ?? (structure == nil ? "refusee" : defaut ?? "gardee"),
          "passages": zip(vus, vus.dropFirst()).prefix(12).map { Reperes.accord($0, $1) },
        ]
        // Le nom de l'erreur d'Apple, et rien d'autre : `invalidRoomLocation`, c'est l'origine.
        if let erreur = erreur { dit["erreur"] = erreur }
        /*
          APPLE N'EN VEUT PAS, OU LES POSE DE TRAVERS, mais ARKit s'était reconnu :
          leurs murs sont dans le même repère que le plan. On les livre tous, et
          le plan réunit ce qui a été vu deux fois. Un défaut, et rien ne passe.
        */
        let ensemble = livres > 0 && memeOrigine && aCote == nil && (structure == nil || defaut != nil)
          && Reperes.defaut(vus, memeOrigine: true) == nil
        if ensemble { dit["ensemble"] = true }
        let bilanDit = dit
        bilan = dit
        if ensemble, let modele = Self.laPlusComplete(reunies) {
          await MainActor.run {
            guard let self = self, self.generationReleve == generation else { return }
            self.releves = reunies
            self.reunion = bilanDit
            self.livrerLesPassages(
              reunies, modele: modele, perdus: manques, manque: Reperes.Absence.partie.rawValue, passages: reunies.count)
          }
          return
        }
        if let structure = structure, defaut == nil {
          await MainActor.run {
            guard let self = self else { return }
            guard self.generationReleve == generation else { return }
            self.releves = reunies
            self.reunion = bilanDit
            self.livrer(
              walls: structure.walls,
              doors: structure.doors,
              windows: structure.windows,
              openings: structure.openings,
              objets: structure.objects,
              sections: Self.sectionsJSON(structure.sections),
              sols: Self.solsJSON(structure.floors),
              passages: reunies.count,
              perdus: manques,
              reunis: reunies,
              exporter: { url in
                try structure.export(to: url, exportOptions: .parametric)
              },
            )
          }
          return
        }
      }
      let seuls = bilan
      await MainActor.run {
        guard let self = self else { return }
        guard self.generationReleve == generation else { return }
        self.reunion = seuls
        // Ce que ce relevé-ci apporte : les passages déjà au plan ne manquent pas.
        let nouveaux: [PieceRelevee] = Array(reunies.dropFirst(livres))
        let vide = self.pieceVide.map { PieceRelevee(piece: $0, repere: self.repereEnCours) }
        let gardes: [PieceRelevee] = Self.seSuperposent(nouveaux)
        // Un passage annoncé manquant s'oublie : la pièce rescannée se réunissait à lui, et l'iPhone ratait encore.
        self.releves = Array(reunies.prefix(livres)) + gardes
        if let premier = Self.laPlusComplete(gardes) ?? vide {
          self.livrerLesPassages(
            gardes.isEmpty ? [premier] : gardes, modele: premier, perdus: manques + nouveaux.count - gardes.count,
            manque: Self.manque(nouveaux, gardes, rates: manques))
          return
        }
        self.livraisonEnCours = false
        self.brutsEnAttente = []
        // Rien n'a pu s'assembler : la copie reste, elle reviendra au prochain lancement.
        self.secours.fermer()
        self.tenirEveille(false)
        // Une pause garde ARKit chaud : rien à montrer, la caméra s'éteint.
        self.captureView?.captureSession.arSession.pause()
        RoomScanCompass.shared.detach()
        self.oublierLeMaillage()
        self.stopRejecter?(
          "SCAN_FAILED", self.erreurDeFin ?? "La session de scan s’est arrêtée avant la fin.", nil)
        self.clearPromise()
      }
    }
  }

  /// Le passage qui a relevé le plus de mètres de murs.
  static func laPlusComplete(_ pieces: [PieceRelevee]) -> PieceRelevee? {
    func metres(_ p: PieceRelevee) -> Float {
      p.piece.walls.reduce(Float(0)) { $0 + $1.dimensions.x }
    }
    return pieces.max { metres($0) < metres($1) }
  }

  /**
   CE QUI PEUT SE POSER ENSEMBLE SANS QU'APPLE LE RÉUNISSE (voir
   `Reperes.ensemble`). Avant iOS 17, une reprise change de monde sans le dire :
   le passage le plus complet, seul.
   */
  static func seSuperposent(_ pieces: [PieceRelevee]) -> [PieceRelevee] {
    guard #available(iOS 17.0, *) else { return laPlusComplete(pieces).map { [$0] } ?? [] }
    return Reperes.ensemble(pieces.map { releve($0.piece, repere: $0.repere, trait: $0.trait) }).map { pieces[$0] }
  }

  /// Ce que la page de fin peut dire de ce qu'on a écarté (voir `Reperes.absence`).
  private static func manque(_ tous: [PieceRelevee], _ gardes: [PieceRelevee], rates: Int) -> String {
    guard #available(iOS 17.0, *) else { return Reperes.Absence.partie.rawValue }
    let garde = Set(gardes.map { $0.piece.identifier })
    func lus(_ p: [PieceRelevee]) -> [Reperes.Releve] { p.map { releve($0.piece, repere: $0.repere, trait: $0.trait) } }
    return Reperes.absence(lus(tous.filter { !garde.contains($0.piece.identifier) }), lus(gardes), rates: rates).rawValue
  }

  @available(iOS 17.0, *)
  private static func releve(_ piece: CapturedRoom, repere: Int, trait: Int) -> Reperes.Releve {
    func surface(_ s: CapturedRoom.Surface) -> Reperes.Surface {
      Reperes.Surface(id: s.identifier.uuidString, boite: LectureDuRelief.Boite(transform: s.transform, dimensions: s.dimensions))
    }
    return Reperes.Releve(
      repere: repere, trait: trait,
      murs: piece.walls.map(surface),
      sols: piece.floors.map { sol in
        sol.polygonCorners.map { c in
          let w = sol.transform * SIMD4<Float>(c.x, c.y, c.z, 1)
          return SIMD2<Float>(w.x, w.z)
        }
      },
      baies: (piece.doors + piece.windows + piece.openings).map(surface))
  }

  /**
   SANS RÉUNION : les listes des passages gardés, bout à bout ; le plan réunit
   les murs vus deux fois. Le modèle 3D d'Apple, lui, est celui du plus complet.
   `passages` reste à un quand rien n'a été réuni au plan déjà là : le JavaScript
   doit alors poser ceci à côté.
   */
  private func livrerLesPassages(_ releves: [PieceRelevee], modele: PieceRelevee, perdus: Int, manque: String, passages: Int = 1) {
    let salles: [CapturedRoom] = releves.map { $0.piece }
    livrer(
      walls: salles.flatMap { $0.walls },
      doors: salles.flatMap { $0.doors },
      windows: salles.flatMap { $0.windows },
      openings: salles.flatMap { $0.openings },
      objets: salles.flatMap { $0.objects },
      sections: salles.flatMap { Self.sectionsDe($0) },
      sols: salles.flatMap { Self.solsDe($0) },
      passages: passages,
      perdus: perdus,
      manque: manque,
      reunis: releves,
      exporter: { url in try modele.piece.export(to: url, exportOptions: .parametric) },
    )
  }

  /**
   LES SOLS QUE ROOMPLAN A MESURÉS (iOS 17) — le polygone exact de chaque sol,
   dans le monde. Le JavaScript reconstruit le contour des pièces à partir des
   murs ; quand une boucle ne se referme pas, la surface n'est qu'approchée.
   Le sol relevé, lui, a sa vraie forme : c'est la surface qu'on annoncera.
   */
  static func solsDe(_ room: CapturedRoom) -> [[String: Any]] {
    guard #available(iOS 17.0, *) else { return [] }
    return solsJSON(room.floors)
  }

  /*
    LES SOLS D'UN RELEVÉ À PLUSIEURS PASSAGES — revue d'un expert de la
    session : la structure fusionnée (`StructureBuilder`) était livrée sans
    ses sols ; dès le second passage, la surface que RoomPlan avait mesurée
    au sol se perdait. Le même encodage sert aux deux.
  */
  static func solsJSON(_ floors: [CapturedRoom.Surface]) -> [[String: Any]] {
    guard #available(iOS 17.0, *) else { return [] }
    return floors.compactMap { sol -> [String: Any]? in
      let coins = sol.polygonCorners
      guard coins.count >= 3 else { return nil }
      let t = sol.transform
      var plat: [Float] = []
      var y: Float = 0
      for c in coins {
        let w = t * SIMD4<Float>(c.x, c.y, c.z, 1)
        plat.append(w.x)
        plat.append(w.z)
        y += w.y
      }
      return [
        "id": sol.identifier.uuidString,
        "coins": plat,
        "y": y / Float(coins.count),
      ]
    }
  }

  /// Les sections d'une pièce (iOS 17) : son type, et un point dedans.
  static func sectionsDe(_ room: CapturedRoom) -> [[String: Any]] {
    guard #available(iOS 17.0, *) else { return [] }
    return sectionsJSON(room.sections)
  }

  @available(iOS 17.0, *)
  static func sectionsJSON(_ sections: [CapturedRoom.Section]) -> [[String: Any]] {
    sections.map { s in
      [
        "label": String(describing: s.label),
        "x": s.center.x,
        "y": s.center.y,
        "z": s.center.z,
      ]
    }
  }

  /**
   ASSEMBLE LES PASSAGES en un seul modèle.

   Un seul relevé : `RoomBuilder` avec l'embellissement des objets. Plusieurs :
   `StructureBuilder`, qui les aligne — c'est lui qui recolle les pièces.
   `nil` si l'assemblage échoue : l'appelant garde alors le résultat de la
   vue, qui n'a rien perdu. `erreur` : le nom de ce qu'Apple a refusé, même quand
   le second essai passe.
   */
  @available(iOS 17.0, *)
  static func fusionner(_ pieces: [CapturedRoom]) async -> (structure: CapturedStructure?, erreur: String?) {
    var dite: String?
    // Refusée avec l'embellissement des meubles, elle se tente sans.
    for options in [[.beautifyObjects], []] as [StructureBuilder.ConfigurationOptions] {
      let batisseur = StructureBuilder(options: options)
      do {
        return (try await batisseur.capturedStructure(from: pieces), dite)
      } catch {
        dite = String(String(describing: error).prefix(40))
      }
    }
    return (nil, dite)
  }

  /**
   UN SEUL PASSAGE, mais mieux post-traité que par la vue.

   `.beautifyObjects` redresse les meubles détectés : leurs cotes cessent
   d'être « à peu près ». `nil` en cas d'échec — la vue a déjà produit un
   résultat correct, et un dossier livré vaut mieux qu'un dossier parfait
   qui n'arrive pas.
   */
  @available(iOS 16.0, *)
  static func embellir(_ brut: CapturedRoomData) async -> CapturedRoom? {
    for options in [[.beautifyObjects], []] as [RoomBuilder.ConfigurationOptions] {
      if let piece = try? await RoomBuilder(options: options).capturedRoom(from: brut) { return piece }
    }
    return nil
  }

  /**
   Écrit le modèle, sérialise, et résout la promesse du `stop()`.

   Elle prend des LISTES plutôt qu'un `CapturedRoom` : un relevé fusionné
   est une `CapturedStructure`, qui n'est pas convertible en pièce. Les
   deux portent les mêmes types de surfaces et d'objets — c'est tout ce
   dont la sérialisation a besoin —, et chacune sait s'exporter, d'où la
   fermeture.
   */
  private func livrer(
    walls: [CapturedRoom.Surface],
    doors: [CapturedRoom.Surface],
    windows: [CapturedRoom.Surface],
    openings: [CapturedRoom.Surface],
    objets: [CapturedRoom.Object],
    sections: [[String: Any]] = [],
    sols: [[String: Any]] = [],
    passages: Int,
    perdus: Int,
    manque: String = Reperes.Absence.partie.rawValue,
    reunis: [PieceRelevee],
    exporter: @escaping (URL) throws -> Void,
  ) {
    /*
      CE QUI LIT LE RELEVÉ RESTE ICI, SUR LE FIL PRINCIPAL — c'est instantané.
      CE QUI ÉCRIT SUR LE DISQUE PART SUR UNE FILE DE FOND : l'export du
      modèle, sa teinte (relu puis réécrit), les photos des murs, l'attente du
      maillage. Fait ici, tout cela figeait l'écran d'assemblage — la roue
      cessait de tourner au moment exact où l'on attend. La promesse se
      résout de la file de fond : React Native le permet.
    */
    let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    let usdzURL = docs.appendingPathComponent("scan-\(UUID().uuidString).usdz")
    /*
      LES SURFACES ET LES MEUBLES SE SÉRIALISENT SUR LA FILE DE FOND, eux
      aussi : chacun interroge le releveur de couleurs (une attente sur sa
      file par surface), et cela figeait l'écran d'assemblage au moment même
      où l'on regarde la roue tourner. Ici ne restent que les lectures
      instantanées.
    */
    var payload: [String: Any] = [
        "modelPath": usdzURL.path,
        // Le chemin de la caméra : ce qu'on n'a vu que par une porte sera
        // écarté (voir `geometry/traversee.ts`).
        "trajet": trajet,
        // Combien de passages composent ce relevé : le JS s'en sert pour
        // dire « deux pièces réunies » plutôt que de laisser deviner.
        "passages": passages,
        // Et combien l'iPhone n'a pas su reprendre : à dire, jamais à taire.
        "passagesPerdus": perdus,
        // Une pièce, peut-être une pièce, ou une partie : ce qu'on peut en dire sans se tromper.
        "manque": manque,
        /*
          CE QUE ROOMPLAN DIT DE CHAQUE PIÈCE (iOS 17) — cuisine, salle de
          bains, chambre, séjour, salle à manger —, avec un point dedans. Le
          JS ne nommait les pièces que d'après leurs meubles.
        */
        "sections": sections,
        // Le polygone exact de chaque sol (iOS 17), quand RoomPlan l'a mesuré.
        "sols": sols,
      ]
    payload["energie"] = energieDuScan()
    let mesures = gardien.mesures()
    let habille = habillage.mesures()
    arreterLaSonde()
    var reprises: [String: Any] = reunion ?? [:]
    if !retours.isEmpty { reprises["retours"] = retours.map { $0.enNombres() } }
    if !raccordDit.isEmpty { reprises["raccord"] = raccordDit }
    // Ce que chaque scan a vu, pour le remettre sur les autres (voir `geometry/passagesRecales`).
    let lots = Reperes.lots(reunis.map { r in
      var ids: [UUID] = (r.piece.walls + r.piece.doors + r.piece.windows + r.piece.openings).map { $0.identifier }
      ids += r.piece.objects.map { $0.identifier }
      if #available(iOS 17.0, *) { ids += r.piece.floors.map { $0.identifier } }
      return (repere: r.repere, ids: ids.map { $0.uuidString })
    })
    if lots.count > 1 {
      payload["lots"] = lots
      // Apple garde-t-il leurs noms aux murs qu'il réunit ? Sinon, rien ne se remet en place.
      let connus = Set(lots.flatMap { $0 })
      reprises["reconnus"] = walls.isEmpty ? 0 : walls.filter { connus.contains($0.identifier.uuidString) }.count * 100 / walls.count
    }
    /*
      RÉUNIS PAR L'IPHONE, UN MUR AU MOINS A DISPARU : fondu dans un autre, ou
      rebaptisé. Chaque scan part aussi tel qu'il a vu, et le plan vérifie
      qu'aucune pièce ne s'y est perdue (voir `geometry/reunionSure`).
    */
    let rendus = Set(walls.map { $0.identifier })
    let scans: [[CapturedRoom]] = lots.count > 1 && reunis.contains { r in r.piece.walls.contains { !rendus.contains($0.identifier) } }
      ? reunis.reduce(into: [(repere: Int, pieces: [CapturedRoom])]()) { out, r in
        if let i = out.firstIndex(where: { $0.repere == r.repere }) { out[i].pieces.append(r.piece) } else { out.append((r.repere, [r.piece])) }
      }.map { $0.pieces } : []
    let repris = reprises
    habillage.reussi()
    RoomColorSampler.shared.detach()
    RoomScanCompass.shared.detach()
    let resolve = stopResolver
    clearPromise()
    livraisonEnCours = false
    livresAvant = min(passagesLivres, releves.count)
    passagesLivres = releves.count
    trajetAvant = min(trajetLivre, trajet.count)
    trajetLivre = trajet.count
    garderLaCarte()
    brutsEnAttente = []
    pieceVide = nil
    // Le JavaScript l'efface une fois le plan sur le disque (voir `effacerLeSecours`).
    secours.fermer()
    tenirEveille(false)
    // La vue assemble peut-être encore : elle se rendra dans `didPresent`.
    if vueAttendue {
      captureView?.captureSession.arSession.pause()
    } else {
      relacherLaVue()
    }
    let pret = payload
    let generation: Int = generationMaillage
    // Chaque passage avec SES murs, dans SON repère : c'est là qu'on lit le
    // maillage (voir `Reperes`). Le plan livré, lui, peut les avoir déplacés.
    let enSurface = { (s: CapturedRoom.Surface) -> Reperes.Surface in
      Reperes.Surface(
        id: s.identifier.uuidString,
        boite: LectureDuRelief.Boite(transform: s.transform, dimensions: s.dimensions))
    }
    let vus: [Reperes.Passage] = reunis.map { r in
      Reperes.Passage(
        repere: r.repere,
        murs: r.piece.walls.map(enSurface),
        baies: (r.piece.windows + r.piece.doors + r.piece.openings).map(enSurface),
        meubles: r.piece.objects.map {
          LectureDuRelief.Boite(transform: $0.transform, dimensions: $0.dimensions)
        })
    }
    let mursLivres = walls.map(enSurface)
    let baiesLivrees = (windows + doors + openings).map(enSurface)
    let chemin: [Float] = trajet
    let coupes = coupesDuTrajet
    let repere: Int = repereEnCours
    let depart: CFTimeInterval? = terminerA
    terminerA = nil
    let caps = RoomScanCompass.shared.caps
    DispatchQueue.global(qos: .userInitiated).async {
      var sortie = pret
      // Où chaque passage est posé au plan : couleurs, nord et photos s'y rendent.
      let places = Reperes.placer(vus, dans: mursLivres)
      // Le nord du plan : absent si le magnétomètre n'a rien donné de sûr —
      // mieux vaut pas de rose des vents qu'une fausse.
      if let north = Reperes.nord(caps, places: places) { sortie["north"] = north }
      sortie["surfaces"] = Self.surfacesJSON(
        walls: walls, doors: doors, windows: windows, openings: openings,
        couleurs: places,
      )
      if !scans.isEmpty {
        sortie["scans"] = scans.map { s in
          Self.surfacesJSON(
            walls: s.flatMap { $0.walls }, doors: s.flatMap { $0.doors },
            windows: s.flatMap { $0.windows }, openings: s.flatMap { $0.openings }, couleurs: places)
        }
      }
      sortie["objects"] = Self.objectsJSON(objets, couleurs: places)
      if let floor = RoomColorSampler.shared.floorPayload(places: places) {
        sortie["floor"] = floor
      }
      /*
        LE MODÈLE 3D EST UN PLUS, PAS LE RELEVÉ. Un export qui échoue
        jetait tout — murs, meubles, photos, maillage —
        alors que le relevé était complet. Il part maintenant sans modèle.
      */
      do {
        // .parametric = murs/portes propres (pas le maillage brut).
        try exporter(usdzURL)
        // L'USDZ RoomPlan est blanc uniforme : invisible sur le fond blanc
        // de Quick Look. On le teinte, avec les couleurs relevées si on en a.
        Self.tintModel(at: usdzURL)
      } catch {
        sortie["modelPath"] = ""
      }
      // Chaque mur, photographié de face et redressé (voir `PhotographeDesMurs`).
      sortie["photosMurs"] = PhotographeDesMurs.shared.livrer(places: places, murs: mursLivres)
      PhotographeDesMurs.shared.detach()
      // Le maillage se bâtit pendant l'assemblage de RoomPlan, qui dure
      // plusieurs secondes : il est presque toujours prêt. Au pire, on
      // l'attend trois secondes — sans lui, le plan reste entier.
      let aTemps = self.maillageFini.wait(timeout: .now() + 3) == .success
      self.verrouMaillage.lock()
      let maillage = generation == self.generationMaillage ? self.maillageReleve : nil
      let sommets = generation == self.generationMaillage ? self.sommetsReleves : []
      let surface: (points: [SIMD3<Float>], aretes: [Int]) =
        generation == self.generationMaillage ? self.surfaceRelevee : (points: [], aretes: [])
      self.sommetsReleves = []
      self.surfaceRelevee = ([], [])
      // Les autres sessions ont déjà été lues, chacune dans son repère.
      var lues = self.lectures
      self.verrouMaillage.unlock()
      let profondeur = RoomColorSampler.shared.rendreLaProfondeur()
      let lu = Reperes.lire(
        repere: repere, passages: vus, sommets: sommets, surface: surface.points,
        profondeur: profondeur.points, memoire: profondeur.memoire, volume: maillage?["volume"] as? [String: Any],
        trajet: Reperes.chemin(chemin, coupes, repere: repere))
      lues[repere] = lu.lecture
      self.verrouMaillage.lock()
      self.lectures = lues
      self.verrouMaillage.unlock()
      let livraison = Reperes.livrer(
        passages: vus, lectures: lues, murs: mursLivres, baies: baiesLivrees)
      sortie["trajet"] = Reperes.placerLeChemin(chemin, coupes, livraison.poses)
      if var maillage = maillage {
        maillage.removeValue(forKey: "volume")
        if let v = livraison.volume { maillage["volume"] = v }
        sortie["maillage"] = maillage
      }
      /*
        LE COFFRE DE VOLET ROULANT, que RoomPlan lisse dans le plan du mur :
        le relief du maillage au-dessus de chaque baie, que le JS lira.
      */
      let dessus = livraison.dessus
      if !dessus.isEmpty {
        sortie["dessus"] = dessus
      }
      // De quoi trancher « regardé, rien » : lu par le JavaScript, puis jeté.
      if !livraison.abords.isEmpty { sortie["abords"] = livraison.abords }
      if !livraison.devants.isEmpty { sortie["devants"] = livraison.devants }
      if !livraison.dessusDesMurs.isEmpty { sortie["dessusDesMurs"] = livraison.dessusDesMurs }
      /*
        L'ENCADREMENT RÉEL DES BAIES : où le mur plein reprend, de chaque côté
        et sous l'appui (voir `profilsDesTableaux`).
      */
      let tableaux = livraison.tableaux
      if !tableaux.isEmpty {
        sortie["tableaux"] = tableaux
      }
      var comptes = mesures
      // Arrivé trop tard, ou pas de session : à dire, jamais à taire.
      if maillage == nil { comptes["maillageAbsent"] = aTemps ? "session" : "retard" }
      comptes = Self.mesuresCompletes(
        comptes, surface: surface, profondeur: (points: profondeur.points, bilan: profondeur.memoire.bilan()),
        passages: lu.bons, trajet: Reperes.chemin(chemin, coupes, repere: repere),
        places: ["passages": vus.count, "decales": lu.decales, "sansPlace": livraison.sansPlace,
                 "recouvre": lu.recouvre])
      // De « Terminer » au relevé rendu ; le JavaScript y ajoute le plan.
      if let depart = depart {
        comptes["attente"] = Int(((CACurrentMediaTime() - depart) * 1000).rounded())
      }
      comptes["photos"] = PhotographeDesMurs.shared.mesures()
      comptes["habillage"] = habille
      if !repris.isEmpty { comptes["reprises"] = repris }
      sortie["mesures"] = comptes
      resolve?(sortie)
    }
  }

  /**
   CE QUE LE RELEVÉ DIT DE LUI-MÊME : le relief allumé ou non et par qui, les
   images, la chaleur, et laquelle des deux matières voit un relief de six à
   vingt centimètres. Des nombres : aucune géométrie n'en sort.
   */
  private static func mesuresCompletes(
    _ mesures: [String: Any], surface: (points: [SIMD3<Float>], aretes: [Int]),
    profondeur: (points: [SIMD3<Float>], bilan: [String: Any]),
    passages: [Reperes.Passage], trajet: [Float], places: [String: Any]
  ) -> [String: Any] {
    let debut = Date()
    var lecture = LectureDuRelief.comparer(
      maillage: surface.points, profondeur: profondeur.points,
      murs: Reperes.sansDoublons(passages.flatMap { $0.murs }),
      baies: Reperes.sansDoublons(passages.flatMap { $0.baies }),
      meubles: passages.flatMap { $0.meubles }, trajet: trajet)
    lecture.merge(places) { a, _ in a }
    lecture["prises"] = profondeur.bilan["prises"]
    lecture["memoire"] = profondeur.bilan
    if surface.aretes.count == 2 {
      lecture["areteMediane"] = surface.aretes[0]
      lecture["areteGrande"] = surface.aretes[1]
    }
    lecture["calcul"] = Int((Date().timeIntervalSince(debut) * 1000).rounded())
    var out = mesures
    out["lecture"] = lecture
    return out
  }

  // MARK: - RoomCaptureSessionDelegate (temps réel)

  /**
   ROOMPLAN VIENT DE PARTIR, au début ou après une pause : c'est maintenant
   qu'on peut ajouter le relief à SA configuration (avant, il l'écraserait).
   Un départ dont la réponse arrive après « Terminer » ou la croix ne compte
   plus : relancer la session rallumerait la caméra.
   */
  func captureSession(_ session: RoomCaptureSession,
                      didStartWith configuration: RoomCaptureSession.Configuration) {
    guard Thread.isMainThread else {
      DispatchQueue.main.async { self.captureSession(session, didStartWith: configuration) }
      return
    }
    guard !enPause, !abandonne, !sessionEnPanne, stopResolver == nil,
          let vue = captureView, vue.captureSession === session else { return }
    gardien.demarrer(session: session.arSession, vue: vue)
  }

  func captureSession(_ session: RoomCaptureSession, didUpdate room: CapturedRoom) {
    // Tout l'état du relevé vit sur le fil principal : on s'y rend.
    guard Thread.isMainThread else {
      DispatchQueue.main.async { self.captureSession(session, didUpdate: room) }
      return
    }
    // Ce que notre travail prend au fil principal se mesure, lui aussi.
    let debut = CACurrentMediaTime()
    defer { gardien.compteur.noterNous(CACurrentMediaTime() - debut) }
    mursVus = room.walls.count
    // Le releveur de couleurs a besoin de la géométrie la plus fraîche
    // possible : on la lui passe à chaque mise à jour, sans throttle.
    RoomColorSampler.shared.update(room: room)
    PhotographeDesMurs.shared.update(room: room)
    /*
      UNE SEULE LECTURE DE LA CAMÉRA PAR MISE À JOUR, et rendue aussitôt.
      Le trajet, la lumière, puis le mur douteux relisaient chacun
      `currentFrame` : trois prises retenues par mise à jour, rendues
      seulement à la fin du tour de la boucle principale (libération
      différée). On garde ce qui sert — la pose et la lumière —, la prise
      repart en sortant du bloc.
    */
    let lu = autoreleasepool { () -> (camera: simd_float4x4, lumiere: CGFloat?)? in
      guard let frame = session.arSession.currentFrame else { return nil }
      return (frame.camera.transform, frame.lightEstimate?.ambientIntensity)
    }
    if let camera = lu?.camera { noterLeTrajet(camera) }
    surveillerLaLumiere(lu?.lumiere)
    surveillerLEnergie()
    if !enPause, !abandonne, stopResolver == nil {
      pieceVue = PieceRelevee(piece: room, repere: repereEnCours, trait: traitDuPassage)
      if secours.due(murs: room.walls.count) { copierLeReleve() }
    }
    /*
      CINQ NOMBRES, DEUX FOIS PAR SECONDE AU PLUS, ET SEULEMENT S'ILS CHANGENT.

      Les surfaces entières — identifiant, dimensions, confiance, matrice de
      seize nombres chacune — traversaient le pont deux fois par seconde,
      pour que le JavaScript en tire UN compte : les murs que RoomPlan voit
      mal. Le compte se fait ici. Et un aperçu identique au précédent ne part
      pas : réveiller le JavaScript pour lui redire la même chose, c'est de
      la batterie pour rien.
    */
    guard !analyseEnCours, Date().timeIntervalSince(lastLiveEmit) > 0.5 else { return }
    // Le calcul qui suit ne se refait qu'une fois par demi-seconde, même
    // quand l'aperçu ne change pas (il se refaisait à chaque rappel).
    lastLiveEmit = Date()
    analyseEnCours = true
    // Copies : la file de fond travaille sur l'instant présent, pas sur
    // l'état que le fil principal continue de faire vivre.
    // Celui de CETTE session : l'autre pièce est dans un autre monde.
    let chemin = Reperes.chemin(trajet, coupesDuTrajet, repere: repereEnCours)
    let cible = cibleDouteuse
    let camera = lu?.camera
    let generation = generationReleve
    let repere = repereEnCours
    fileDuDirect.async { [weak self] in
      let analyse = RoomScanManager.analyserLeDirect(room, chemin: chemin, cible: cible, camera: camera)
      DispatchQueue.main.async {
        guard let self = self else { return }
        self.analyseEnCours = false
        // Un relevé quitté ou recommencé entre-temps : l'analyse ne le concerne plus.
        guard self.generationReleve == generation, !self.abandonne else { return }
        self.cibleDouteuse = analyse.cible
        if analyse.apercu != self.dernierApercu || analyse.murValide {
          self.dernierApercu = analyse.apercu
          RoomScanEvents.shared?.emit(name: "onScanUpdate", body: analyse.corps)
        }
        // Après les nombres, jamais avant : le dessin ne fait attendre personne.
        guard !self.enPause, self.stopResolver == nil else { return }
        self.habillage.lire(
          analyse.formes, monde: repere, phrase: self.phraseDApple,
          ferme: (analyse.corps["trouContour"] as? Float ?? 1) == 0, ailleurs: analyse.corps["murDouteux"] != nil)
      }
    }
  }

  /**
   CE QUE LE DIRECT DIT DE LA PIÈCE — calcul pur, sans état : il tourne sur
   la file de fond (`fileDuDirect`). `cible` est le mur douteux qu'on
   désignait ; le résultat dit lequel on désigne maintenant.
   */
  static func analyserLeDirect(
    _ room: CapturedRoom, chemin trajet: [Float], cible cibleAvant: UUID?, camera: simd_float4x4?
  ) -> (apercu: [Int], corps: [String: Any], cible: UUID?, murValide: Bool, formes: [FormeDuScan]) {
    /*
      CE QU'ON VOIT PAR LA PORTE NE COMPTE PAS : le mur du fond de la chambre
      aperçue ne fait pas « +1 », et ses bouts libres ne font pas croire
      qu'un mur manque. Il faut entrer (voir `VuDuTrajet`).
    */
    let vus = VuDuTrajet.filtrer(room, chemin: trajet)
    /*
      SEULS LES MURS VRAIMENT MAL VUS — relevé du patron, capture à l'appui :
      « 6 murs mal vus » s'affichait presque en permanence. En direct,
      RoomPlan laisse en confiance MOYENNE tout mur qu'on n'a pas encore vu
      de près ; les compter allumait un voyant qui n'avertissait plus de
      rien. Pendant le scan, on ne guide que vers la confiance BASSE, et
      jamais vers un éclat de moins de 50 cm (un bout près d'une porte, que
      personne ne sait « repasser »).
    */
    let doutes = vus.murs.filter { s in
      guard s.dimensions.x >= 0.5 else { return false }
      if case .low = s.confidence { return true }
      return false
    }
    let douteux = doutes.count
    /*
      LEQUEL, ET TOUJOURS LE MÊME — relevé du patron : « on n'informe pas
      lequel ». Le plus proche, vu du téléphone ; puis on le GARDE tant
      qu'il reste douteux : en tournant sur soi, la cible sautait d'un mur à
      l'autre deux fois par seconde.
    */
    var cibleDouteuse = cibleAvant
    var murValide = false
    if let id = cibleDouteuse, !doutes.contains(where: { $0.identifier == id }) {
      murValide = vus.murs.contains { m in
        guard m.identifier == id else { return false }
        if case .high = m.confidence { return true }
        return false
      }
      cibleDouteuse = nil
    }
    let gardee = doutes.first { $0.identifier == cibleDouteuse }
    let lequel: [String: Any]? = camera.flatMap {
      RoomScanManager.murDouteuxLePlusProche(gardee.map { [$0] } ?? doutes, camera: $0)
    }
    cibleDouteuse = gardee?.identifier ?? (lequel?["ident"] as? UUID)
    // Le plus grand trou du contour, au centimètre (voir `trouDuContour`).
    // Deux bouts libres face à face d'abord ; sinon le regard, depuis le chemin.
    let faceAFace: Float = RoomScanManager.trouDuContour(vus.murs)
    let trou: Float = faceAFace > 0 ? faceAFace : VuDuTrajet.trouVuDuChemin(vus.murs, chemin: trajet)
    let apercu = [
      vus.murs.count, vus.objets.count, vus.portes.count, vus.fenetres.count, douteux,
      Int((trou * 100).rounded()),
      // Le mur nommé change de côté, ou d'un demi-mètre : on le redit.
      (lequel?["code"] as? Int) ?? -1,
      Int((((lequel?["distance"] as? Float) ?? 0) * 2).rounded()),
    ]
    var corps: [String: Any] = [
      "wallCount": vus.murs.count,
      "objectCount": vus.objets.count,
      "doorCount": vus.portes.count,
      "windowCount": vus.fenetres.count,
      "mursDouteux": douteux,
      "trouContour": trou,
    ]
    if let l = lequel { corps["murDouteux"] = l.filter { $0.key != "code" && $0.key != "ident" } }
    // Le mur qu'on désignait vient d'être bien vu : on le fête.
    if murValide { corps["murValide"] = true }
    // Ce qui s'allume est exactement ce qui est compté.
    var formes: [FormeDuScan] = vus.murs.compactMap { forme($0, .mur) }
    formes += vus.portes.compactMap { forme($0, .porte) }
    formes += vus.fenetres.compactMap { forme($0, .fenetre) }
    formes += vus.ouvertures.compactMap { forme($0, .ouverture) }
    formes += vus.placards.compactMap { forme($0, .placard, "Placard") }
    let eau = vus.objets.contains { $0.category == .toilet || $0.category == .bathtub }
    formes += vus.objets.compactMap { forme(meuble: $0, eau: eau) }
    return (apercu, corps, cibleDouteuse, murValide, formes)
  }

  /// Une copie en nombres, pour l'habillage. Ce dont RoomPlan doute encore ne s'allume pas.
  private static func forme(_ s: CapturedRoom.Surface, _ genre: FormeDuScan.Genre, _ nom: String? = nil) -> FormeDuScan? {
    if case .low = s.confidence { return nil }
    guard s.dimensions.x >= 0.3, s.dimensions.y >= 0.3 else { return nil }
    return FormeDuScan(id: s.identifier.uuidString, genre: genre, nom: nom, pose: s.transform, taille: s.dimensions)
  }

  /// `eau` : voir `FormeDuScan.nomDuMeuble`.
  private static func forme(meuble o: CapturedRoom.Object, eau: Bool) -> FormeDuScan? {
    if case .low = o.confidence { return nil }
    let nom = FormeDuScan.nomDuMeuble(String(describing: o.category), hauteur: o.dimensions.y, eau: eau)
    return FormeDuScan(id: o.identifier.uuidString, genre: .meuble, nom: nom, pose: o.transform, taille: o.dimensions)
  }

  /**
   OÙ EST LE MUR DOUTEUX LE PLUS PROCHE, VU DU TÉLÉPHONE — devant, derrière,
   à gauche ou à droite (le cap de la caméra, à plat), sa distance au point
   le plus proche du mur, sa longueur. `code` ne sert qu'à savoir s'il a
   changé.
   */
  static func murDouteuxLePlusProche(
    _ murs: [CapturedRoom.Surface], camera: simd_float4x4
  ) -> [String: Any]? {
    let oeil = SIMD2<Float>(camera.columns.3.x, camera.columns.3.z)
    var avant = SIMD2<Float>(-camera.columns.2.x, -camera.columns.2.z)
    var droite = SIMD2<Float>(camera.columns.0.x, camera.columns.0.z)
    guard simd_length(avant) > 1e-4, simd_length(droite) > 1e-4 else { return nil }
    avant = simd_normalize(avant)
    droite = simd_normalize(droite)
    var mieux: (d: Float, p: SIMD2<Float>, l: Float, id: UUID)? = nil
    for m in murs {
      let t = m.transform
      let c = SIMD2<Float>(t.columns.3.x, t.columns.3.z)
      var u = SIMD2<Float>(t.columns.0.x, t.columns.0.z)
      guard simd_length(u) > 1e-4 else { continue }
      u = simd_normalize(u)
      let demi = m.dimensions.x / 2
      let s = max(-demi, min(demi, simd_dot(oeil - c, u)))
      let p = c + u * s
      let d = simd_length(p - oeil)
      if mieux == nil || d < mieux!.d { mieux = (d: d, p: p, l: m.dimensions.x, id: m.identifier) }
    }
    guard let m = mieux else { return nil }
    let vers = m.p - oeil
    let l = simd_length(vers)
    let dir = l > 1e-4 ? vers / l : avant
    let f = simd_dot(dir, avant)
    let r = simd_dot(dir, droite)
    let cote: String
    let code: Int
    if f > 0.7 { cote = "devant"; code = 0 }
    else if f < -0.7 { cote = "derriere"; code = 1 }
    else if r > 0 { cote = "droite"; code = 2 }
    else { cote = "gauche"; code = 3 }
    // L'angle, à plat : 0 devant, +90 à droite, ±180 derrière — la flèche.
    let angle = atan2(r, f) * 180 / .pi
    return ["cote": cote, "distance": m.d, "longueur": m.l, "code": code, "angle": angle, "ident": m.id]
  }

  func captureSession(_ session: RoomCaptureSession,
                      didProvide instruction: RoomCaptureSession.Instruction) {
    // La même consigne, redite à chaque image, réveillait le JS pour rien.
    let texte: String = String(describing: instruction)
    // RoomPlan réclame de la lumière : on la lui donne.
    if case .turnOnLight = instruction { allumerLaTorche() }
    guard texte != derniereInstruction else { return }
    derniereInstruction = texte
    RoomScanEvents.shared?.emit(name: "onInstruction", body: ["instruction": texte])
  }

  func captureSession(_ session: RoomCaptureSession, didEndWith data: CapturedRoomData,
                      error: Error?) {
    guard Thread.isMainThread else {
      DispatchQueue.main.async { self.captureSession(session, didEndWith: data, error: error) }
      return
    }
    // Abandonné : ni panne à signaler, ni passage à garder.
    if abandonne { return }
    finAttendue = false
    if let error = error {
      copierLePassageQuiFinit()
      sessionEnPanne = true
      trait &+= 1
      habillage.eteindre()
      gardien.sessionTombee()
      erreurDeFin = error.localizedDescription
    }
    /*
      UNE SESSION QUI TOMBE N'EMPORTE PLUS LE RELEVÉ. L'iPhone trop chaud, le
      logement trop grand, le suivi perdu : RoomPlan arrête la session avec
      une erreur, mais il rend quand même ses données brutes. On les jetait,
      et vingt minutes de balayage finissaient sur « Le relevé n'a pas
      abouti ». Elles s'assemblent comme celles d'une pause.
    */
    assemblerLePassage(data)
    guard let error = error else { return }
    // « Terminer » attend déjà : il aura le relevé, ou l'échec, de `livrerSiPret`.
    guard stopResolver == nil else { return }
    if mursVus > 0 || releves.count > passagesLivres
        || !brutsEnAttente.isEmpty || assemblagesEnCours > 1 {
      enPause = true
      arretPourPause = true
      // Trop chaud, souvent : on regarde si ARKit tourne encore derrière.
      gardien.veiller { [weak self] in self?.surveillerLEnergie() }
      RoomColorSampler.shared.detach()
      PhotographeDesMurs.shared.detach()
      RoomScanCompass.shared.detach()
      laisserDormirPlusTard()
      RoomScanEvents.shared?.emit(name: "onScanInterrompu",
                                  body: ["raison": Self.raison(de: error)])
    } else {
      tenirEveille(false)
      RoomScanEvents.shared?.emit(name: "onScanError",
                                  body: ["message": error.localizedDescription])
    }
  }

  /// Pourquoi la session s'est arrêtée, en un mot que le JavaScript traduit.
  static func raison(de error: Error) -> String {
    guard let e = error as? RoomCaptureSession.CaptureError else { return "autre" }
    switch e {
    case .deviceTooHot: return "chaud"
    case .exceedSceneSizeLimit: return "grand"
    case .worldTrackingFailure: return "suivi"
    default: return "autre"
    }
  }

  // MARK: - Sérialisation JSON

  /// `couleurs` (où chaque passage est posé) : seul le résultat final porte les couleurs relevées —
  /// les inclure dans le flux temps réel coûterait cher pour rien.
  static func surfacesJSON(
    walls: [CapturedRoom.Surface],
    doors: [CapturedRoom.Surface],
    windows: [CapturedRoom.Surface],
    openings: [CapturedRoom.Surface],
    couleurs: [Reperes.Place]? = nil,
  ) -> [[String: Any]] {
    let baies = doors + windows + openings
    func encode(_ s: CapturedRoom.Surface, type: String) -> [String: Any] {
      var out: [String: Any] = [
        "id": s.identifier.uuidString,
        "type": type,
        // Pour une surface : x = longueur, y = hauteur (mètres).
        "length": s.dimensions.x,
        "height": s.dimensions.y,
        "confidence": String(describing: s.confidence),
        // `door(isOpen: true)` : c'est ce qui distingue une porte ouverte.
        "category": String(describing: s.category),
        "transform": matrixToArray(s.transform),
      ]
      if let places = couleurs {
        out.merge(RoomColorSampler.shared.payload(for: s, places: places, baies: baies)) { a, _ in a }
      }
      /*
        CE QUE ROOMPLAN SAIT ET QU'ON NE DISAIT PAS (iOS 17) — revue d'un
        expert de la session : le mur qui porte une porte (plus besoin de le
        deviner au plus proche, à 60 cm près), les bords réellement vus (un
        bout non « complété » est un mur tronqué), l'étage.
      */
      if #available(iOS 17.0, *) {
        if let parent = s.parentIdentifier { out["parentId"] = parent.uuidString }
        out["completedEdges"] = s.completedEdges.map { String(describing: $0) }.sorted()
        out["story"] = s.story
      }
      return out
    }
    return walls.map { encode($0, type: "wall") }
         + doors.map { encode($0, type: "door") }
         + windows.map { encode($0, type: "window") }
         + openings.map { encode($0, type: "opening") }
  }

  static func objectsJSON(_ objets: [CapturedRoom.Object],
                          couleurs: [Reperes.Place]? = nil) -> [[String: Any]] {
    objets.map { obj in
      var out: [String: Any] = [
        "id": obj.identifier.uuidString,
        "category": String(describing: obj.category),
        "width": obj.dimensions.x,
        "height": obj.dimensions.y,
        "depth": obj.dimensions.z,
        "confidence": String(describing: obj.confidence),
        "transform": matrixToArray(obj.transform),
      ]
      if let places = couleurs, let color = RoomColorSampler.shared.color(for: obj, places: places) {
        out["color"] = color
      }
      // Le dessus et les côtés, chacun sa couleur (voir `sampleObject`).
      if couleurs != nil {
        let deux = RoomColorSampler.shared.couleurs(for: obj)
        if !deux.isEmpty { out["couleurs"] = deux }
      }
      // Le dessus d'un meuble bas, où se cherche la plaque (voir `MemoireDesDessus`).
      if let places = couleurs, let plateau = RoomColorSampler.shared.plateau(for: obj, places: places) {
        out["plateau"] = plateau
      }
      /*
        CE QUE ROOMPLAN PRÉCISE DU MEUBLE — canapé d'angle, table ronde,
        tabouret, étagère ouverte. Le type et la valeur, en clair :
        « SofaType:lShaped ». C'est ce qui donne au modèle 3D sa forme.
      */
      if #available(iOS 17.0, *) {
        let precisions = obj.attributes.map { a in
          "\(String(describing: type(of: a))):\(String(describing: a))"
        }
        if !precisions.isEmpty { out["attributes"] = precisions }
      }
      return out
    }
  }

  /// Recolore l'USDZ exporté : sans teinte, tout est blanc sur fond blanc
  /// dans Quick Look. Les couleurs relevées pendant le scan sont employées
  /// quand elles existent. Non fatal : en cas d'échec, le modèle reste blanc.
  static func tintModel(at url: URL) {
    do {
      let scene = try SCNScene(url: url, options: nil)
      /*
        LES MOYENNES SONT EN LUMIÈRE LINÉAIRE, de 0 à 1 (voir
        `RoomColorSampler`) : les diviser par 255 rendait des murs et un sol
        presque noirs dans le modèle exporté. On les ramène en sRGB.
      */
      let sampled = { (c: SIMD3<Float>) -> UIColor in
        func srgb(_ v: Float) -> CGFloat {
          let e = max(0, min(1, v))
          return CGFloat(e <= 0.0031308 ? 12.92 * e : 1.055 * pow(e, 1 / 2.4) - 0.055)
        }
        return UIColor(red: srgb(c.x), green: srgb(c.y), blue: srgb(c.z), alpha: 1)
      }
      let wallColor = RoomColorSampler.shared.averageWallColor().map(sampled)
        ?? UIColor(red: 0.86, green: 0.88, blue: 0.92, alpha: 1)
      let objectColor = UIColor(red: 0.62, green: 0.68, blue: 0.78, alpha: 1)
      let floorColor = RoomColorSampler.shared.averageFloorColor().map(sampled)
        ?? UIColor(red: 0.78, green: 0.80, blue: 0.84, alpha: 1)
      scene.rootNode.enumerateHierarchy { node, _ in
        guard let geometry = node.geometry else { return }
        let name = (node.name ?? "").lowercased()
        let isStructure = name.contains("wall") || name.contains("door")
          || name.contains("window") || name.contains("opening")
        let isFloor = name.contains("floor")
        for material in geometry.materials {
          material.diffuse.contents =
            isFloor ? floorColor : (isStructure ? wallColor : objectColor)
          material.roughness.contents = 0.7
        }
      }
      try scene.write(to: url, options: nil, delegate: nil, progressHandler: nil)
    } catch {
      // Modèle laissé tel quel.
    }
  }

  /// 16 floats, colonne-major (même convention que simd/SceneKit).
  static func matrixToArray(_ m: simd_float4x4) -> [Float] {
    [m.columns.0, m.columns.1, m.columns.2, m.columns.3]
      .flatMap { [$0.x, $0.y, $0.z, $0.w] }
  }
}
