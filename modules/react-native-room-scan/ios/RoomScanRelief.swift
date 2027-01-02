import ARKit
import Foundation
import UIKit
import os
import simd

/**
 LE RELIEF DEMANDÉ À L'IPHONE, ET CE QU'IL COÛTE.

 Relevé du patron : « je trouve que le lidar manque de fluidité, ne voit pas
 les retours placo, coffres de volets roulants, alors qu'un lidar est censé
 voir ça ». On lisait le maillage d'ARKit à la fin du scan, mais rien ne
 l'avait demandé : on prenait ce que RoomPlan voulait bien laisser.

 Dès iOS 17, une fois RoomPlan parti, on reprend SA configuration, telle
 quelle, on y ajoute le maillage, et on la relance sans rien réinitialiser.
 On ne lui fournit pas de session à nous : deux développeurs rapportent
 qu'avec une session fournie la profondeur disparaît (forum Apple 763400 et
 808834), et la couleur des murs en dépend.

 Le gardien regarde une fois par seconde, décide selon `RegleDuRelief`, et
 COMPTE. Ses nombres partent avec le relevé : le scan suivant répond, au lieu
 qu'on suppose. Tout vit sur le fil principal.
 */
@available(iOS 16.0, *)
final class GardienDuRelief {

  let compteur = CompteurDImages()
  /// L'origine guettée d'une pièce de plus : on ne relance ARKit que main posée, et on le lui dit.
  weak var origineGuettee: GuetDuMonde?

  private var regle = RegleDuRelief()
  private weak var session: ARSession?
  private weak var vue: UIView?
  private var minuterie: Timer?
  /// Au début du scan, on regarde plus souvent : un scan de dix secondes doit répondre.
  private var guet: Timer?
  private var fil = ChronologieDuRelief()
  private var departA: CFTimeInterval = 0
  private static let GUET: TimeInterval = 20
  /// La session dont NOUS avons allumé le maillage.
  private weak var allumeeParNous: ARSession?
  /// La dernière configuration de RoomPlan sans notre ajout : la sortie de secours.
  private var origine: ARWorldTrackingConfiguration?
  /// Le maillage relevé avant qu'on l'éteigne (l'iPhone chauffait).
  private var gardees: [ARMeshAnchor] = []

  // Ce qu'on compte, tout au long du relevé.
  private var secondes = 0
  private var premiereAncre: Int?
  private var ancresMax = 0
  /// Notre maillage a tourné, au moins un moment.
  private var allume = false
  private var plans: Int?
  private var classe = false
  private var profondeurVue = 0
  private var profondeurLue = 0
  private var secondesLimitees = 0
  private var chaleurPire = 0
  private var secondesChaud = 0
  private var memoireMin: Int?
  private var filme = false
  private var econome = false
  /// L'heure de la dernière image vue : la même deux fois, la caméra est coupée.
  private var derniereHeure: TimeInterval?

  /// En pause : on ne surveille que la chaleur et la mémoire, toutes les cinq secondes.
  private var enPause = false
  private static let PAS_EN_PAUSE = 5
  private var secondesEnPause = 0
  private var chaleurEnPause = 0
  /// Retiré pendant la pause, et le suivi n'a pas lâché depuis : la même
  /// origine, donc le maillage d'avant vaut encore à la reprise.
  private var maillageTient = false
  /// L'app était tombée au scan d'avant, tant de fois de suite.
  private var plantages = 0

  /// Levé tant que notre maillage tourne ; encore là au scan suivant, l'app est tombée.
  private static let CLE_EN_COURS = "echoplan.relief.enCours"
  /// Combien de fois de suite l'app est tombée ainsi (voir `renonceApresPlantage`).
  private static let CLE_PLANTAGES = "echoplan.relief.plantages"

  // MARK: - Cycle de vie

  init() {
    /*
      TUÉE EN ARRIÈRE-PLAN N'EST PAS PLANTÉE. Un appel, puis iOS ferme l'app
      pour reprendre sa mémoire : le témoin restait levé, et le scan suivant
      renonçait au relief sans raison.
    */
    let centre = NotificationCenter.default
    centre.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { _ in
      UserDefaults.standard.set(false, forKey: Self.CLE_EN_COURS)
    }
    centre.addObserver(forName: UIApplication.willEnterForegroundNotification, object: nil, queue: .main) { [weak self] _ in
      guard let self = self, self.minuterie != nil, !self.enPause, self.regle.parNous else { return }
      UserDefaults.standard.set(true, forKey: Self.CLE_EN_COURS)
    }
  }

  /// Un relevé neuf (ou une pièce de plus) : les comptes repartent.
  func nouveauReleve() {
    arreter()
    regle = RegleDuRelief(refus: Self.refus())
    fil = ChronologieDuRelief()
    departA = 0
    compteur.remettreAZero()
    gardees = []
    origine = nil
    secondes = 0
    premiereAncre = nil
    ancresMax = 0
    allume = false
    plans = nil
    classe = false
    profondeurVue = 0
    profondeurLue = 0
    secondesLimitees = 0
    chaleurPire = 0
    secondesChaud = 0
    memoireMin = nil
    filme = false
    econome = false
    secondesEnPause = 0
    chaleurEnPause = 0
    maillageTient = false
    plantages = 0
  }

  private static func refus() -> String? {
    guard #available(iOS 17.0, *) else { return "ios" }
    return niveau() == nil ? "appareil" : nil
  }

  /// Classé si l'appareil sait le faire : le sol et le plafond en sortent.
  private static func niveau() -> ARConfiguration.SceneReconstruction? {
    if ARWorldTrackingConfiguration.supportsSceneReconstruction(.meshWithClassification) {
      return .meshWithClassification
    }
    return ARWorldTrackingConfiguration.supportsSceneReconstruction(.mesh) ? .mesh : nil
  }

  /// RoomPlan vient de démarrer (`didStartWith`), au départ comme à la reprise.
  func demarrer(session: ARSession, vue: UIView?) {
    arreter()
    self.session = session
    self.vue = vue
    derniereHeure = nil
    // Le maillage d'avant une pause ne se mélange pas à celui d'après — sauf
    // si c'est nous qui l'avons éteint en pause, sans que l'origine bouge.
    if !maillageTient { gardees = [] }
    maillageTient = false
    regle.commencer(notre: session === allumeeParNous)
    fil.partir()
    departA = CACurrentMediaTime()
    if UserDefaults.standard.bool(forKey: Self.CLE_EN_COURS) {
      UserDefaults.standard.set(false, forKey: Self.CLE_EN_COURS)
      let deSuite = UserDefaults.standard.integer(forKey: Self.CLE_PLANTAGES) + 1
      UserDefaults.standard.set(deSuite, forKey: Self.CLE_PLANTAGES)
      plantages = deSuite
      let v = ProcessInfo.processInfo.operatingSystemVersion
      if RegleDuRelief.renonceApresPlantage(deSuite: deSuite, ios: v.majorVersion, v.minorVersion) {
        regle.renoncer("plantage")
      }
    }
    compteur.demarrer(session: session)
    let t = Timer(timeInterval: 1, repeats: true) { [weak self] _ in self?.battre() }
    t.tolerance = 0.1
    RunLoop.main.add(t, forMode: .common)
    minuterie = t
    let g = Timer(timeInterval: 0.2, repeats: true) { [weak self] g in
      guard let self = self, CACurrentMediaTime() - self.departA < Self.GUET else {
        g.invalidate()
        return
      }
      self.guetter()
    }
    g.tolerance = 0.05
    RunLoop.main.add(g, forMode: .common)
    guet = g
    battre()
  }

  private var dixiemes: Int { Int(((CACurrentMediaTime() - departA) * 10).rounded()) }

  /// Un coup d'œil, sans aucun ordre : ce que la session montre, et quand.
  private func guetter() {
    guard let session = session else { return }
    var coup = autoreleasepool { () -> ChronologieDuRelief.Coup in
      guard let frame = session.currentFrame else { return ChronologieDuRelief.Coup() }
      var c = ChronologieDuRelief.Coup(image: true)
      if case .normal = frame.camera.trackingState { c.normal = true }
      c.profondeur = frame.sceneDepth != nil || frame.smoothedSceneDepth != nil
      for a in frame.anchors {
        if a is ARMeshAnchor { c.maillage += 1 } else if a is ARPlaneAnchor { c.plans += 1 }
      }
      return c
    }
    if let config = session.configuration {
      let monde = config as? ARWorldTrackingConfiguration
      coup.relief = monde.map { !$0.sceneReconstruction.isEmpty }
      var reglages: (relief: Int, profondeur: Bool, carte: Bool)?
      if let m = monde {
        let profondeur = m.frameSemantics.contains(.sceneDepth) || m.frameSemantics.contains(.smoothedSceneDepth)
        reglages = (relief: Int(m.sceneReconstruction.rawValue), profondeur: profondeur, carte: m.initialWorldMap != nil)
      }
      fil.lire(sorte: String(describing: type(of: config)), reglages: reglages)
    }
    fil.regarder(coup, a: dixiemes)
  }

  /// La pause garde ARKit chaud : on veille. `chaque` : à chaque regard (le bandeau de chaleur).
  func veiller(chaque: @escaping () -> Void) {
    arreter()
    enPause = true
    derniereHeure = nil
    let t = Timer(timeInterval: TimeInterval(Self.PAS_EN_PAUSE), repeats: true) { [weak self] _ in
      self?.regarderEnPause()
      chaque()
    }
    t.tolerance = 1
    RunLoop.main.add(t, forMode: .common)
    minuterie = t
  }

  private func regarderEnPause() {
    guard let session = session else { return }
    let chaleur = Self.rang(ProcessInfo.processInfo.thermalState)
    secondesEnPause += Self.PAS_EN_PAUSE
    chaleurEnPause = max(chaleurEnPause, chaleur)
    let lu = autoreleasepool { () -> (suivi: RegleDuRelief.Suivi, heure: TimeInterval)? in
      session.currentFrame.map { (Self.suivi($0.camera.trackingState), $0.timestamp) }
    }
    /*
      JAMAIS D'ORDRE À UNE SESSION ARRÊTÉE : la relancer rallumerait la caméra.
      Il faut l'avoir vue avancer d'un regard à l'autre.
    */
    let vivante = lu != nil && derniereHeure != nil && lu?.heure != derniereHeure
    derniereHeure = lu?.heure
    if lu?.suivi == .demarre || lu?.suivi == .relocalise { maillageTient = false }
    let config = session.configuration as? ARWorldTrackingConfiguration
    let libre = Int(os_proc_available_memory() / 1_048_576)
    let ordre = regle.veiller(RegleDuRelief.Vu(
      lisible: config != nil && vivante, relief: config.map { !$0.sceneReconstruction.isEmpty } ?? false,
      profondeur: nil, suivi: lu?.suivi ?? .demarre, chaleur: chaleur, cameraLente: false,
      memoire: libre > 0 ? libre : nil))
    guard ordre == .retirer, let config = config else { return }
    eteindre(session, config)
    maillageTient = true
  }

  /// Le maillage déjà relevé se garde ; la configuration d'avant nous revient.
  private func eteindre(_ session: ARSession, _ config: ARWorldTrackingConfiguration) {
    gardees = RoomScanMaillage.ancresDe(session)
    allumeeParNous = nil
    UserDefaults.standard.set(false, forKey: Self.CLE_EN_COURS)
    guard let avant = origine?.copy() as? ARWorldTrackingConfiguration
            ?? config.copy() as? ARWorldTrackingConfiguration else { return }
    // Allumé par RoomPlan avant nous, on lui rend le sien ; sinon, rien.
    if !regle.insiste { avant.sceneReconstruction = [] }
    relancer(session, avant, .retrait)
    fil.retirer()
  }

  /// Pause, « Terminer », abandon, panne : plus personne ne touche à la session.
  func arreter() {
    guard minuterie != nil else { return }
    minuterie?.invalidate()
    minuterie = nil
    guet?.invalidate()
    guet = nil
    // Notre maillage a tourné, et l'app est toujours là : le compte repart.
    if regle.parNous, !enPause { UserDefaults.standard.removeObject(forKey: Self.CLE_PLANTAGES) }
    enPause = false
    compteur.arreter()
    UserDefaults.standard.set(false, forKey: Self.CLE_EN_COURS)
  }

  /// Le relevé est rendu, ou jeté : le maillage gardé pèse des dizaines de mégaoctets.
  func relacher() {
    arreter()
    gardees = []
    origine = nil
    session = nil
    vue = nil
  }

  /// La session est tombée pendant que notre maillage tournait : la reprise
  /// se fait comme avant.
  func sessionTombee() {
    if regle.parNous { regle.renoncer("panne") }
    arreter()
  }

  /// « Terminer » : ce que la session montre encore, juste avant l'arrêt.
  func finir(_ session: ARSession, ancres: Int) {
    let image = autoreleasepool { session.currentFrame != nil }
    // En pause, l'horloge du passage est arrêtée depuis longtemps.
    fil.finir(maillage: ancres, image: image, a: minuterie != nil && !enPause ? dixiemes : nil)
  }

  /// Les ancres du moment, et celles qu'on avait gardées en éteignant.
  func completer(_ ancres: [ARMeshAnchor]) -> [ARMeshAnchor] {
    guard !gardees.isEmpty else { return ancres }
    let presentes = Set(ancres.map { $0.identifier })
    return ancres + gardees.filter { !presentes.contains($0.identifier) }
  }

  // MARK: - Une fois par seconde

  private func battre() {
    guard let session = session else {
      arreter()
      return
    }
    secondes += 1
    // Avant tout ordre : on veut l'état que RoomPlan a laissé.
    guetter()
    let chaleur = Self.rang(ProcessInfo.processInfo.thermalState)
    chaleurPire = max(chaleurPire, chaleur)
    if chaleur >= 2 { secondesChaud += 1 }
    let libre = Int(os_proc_available_memory() / 1_048_576)
    if libre > 0 { memoireMin = min(memoireMin ?? libre, libre) }
    if vue?.window?.screen.isCaptured == true { filme = true }
    if ProcessInfo.processInfo.isLowPowerModeEnabled { econome = true }

    // La prise repart aussitôt : on n'en garde que trois réponses.
    let lu = autoreleasepool { () -> (suivi: ARCamera.TrackingState, ancres: Int, profondeur: Bool, heure: TimeInterval)? in
      guard let frame = session.currentFrame else { return nil }
      let ancres = frame.anchors.reduce(0) { $1 is ARMeshAnchor ? $0 + 1 : $0 }
      return (frame.camera.trackingState, ancres, frame.sceneDepth != nil || frame.smoothedSceneDepth != nil,
              frame.timestamp)
    }
    /*
      UN APPEL VIDÉO PREND LA CAMÉRA, OU L'ÉCRAN DU SCAN EST PARTI : la même
      image d'une seconde à l'autre. On ne relance rien sur une session
      coupée, et l'on n'en tire aucune conclusion.
    */
    let figee = lu != nil && lu?.heure == derniereHeure
    derniereHeure = lu?.heure
    let visible = vue?.window != nil
    if let lu = lu, !figee {
      if lu.ancres > 0, premiereAncre == nil { premiereAncre = secondes }
      ancresMax = max(ancresMax, lu.ancres)
      profondeurLue += 1
      if lu.profondeur { profondeurVue += 1 }
      if case .normal = lu.suivi {} else { secondesLimitees += 1 }
    }

    let config = session.configuration as? ARWorldTrackingConfiguration
    let relief: Bool = config.map { !$0.sceneReconstruction.isEmpty } ?? false
    if let config = config {
      // La valeur VRAIMENT en cours : Apple aplatit le maillage là où un plan est reconnu.
      plans = Int(config.planeDetection.rawValue)
      if relief { classe = config.sceneReconstruction.contains(.meshWithClassification) }
      if !relief { origine = config.copy() as? ARWorldTrackingConfiguration }
    }
    let ordre = regle.battre(RegleDuRelief.Vu(
      lisible: config != nil && !figee && visible, relief: relief, profondeur: lu?.profondeur,
      suivi: Self.suivi(lu?.suivi), chaleur: chaleur, cameraLente: compteur.cameraLente,
      memoire: libre > 0 ? libre : nil, ancres: lu?.ancres ?? 0, occupe: !(origineGuettee?.tranquille ?? true)))
    guard let config = config else { return }
    switch ordre {
    case .rien:
      break
    case .allumer:
      guard let niveau = Self.niveau(),
            let voulue = config.copy() as? ARWorldTrackingConfiguration else { return }
      voulue.sceneReconstruction = niveau
      if origineGuettee?.actif == true, lu?.profondeur == false,
         ARWorldTrackingConfiguration.supportsFrameSemantics(.sceneDepth) {
        voulue.frameSemantics.insert(.sceneDepth)
        regle.profondeurAussi()
      }
      UserDefaults.standard.set(true, forKey: Self.CLE_EN_COURS)
      allumeeParNous = session
      allume = true
      // Aucune option : ni le suivi ni les ancres ne repartent de zéro.
      if relief { origine = config.copy() as? ARWorldTrackingConfiguration }
      relancer(session, voulue, .relief)
      let relue = session.configuration as? ARWorldTrackingConfiguration
      fil.demander(a: dixiemes, tenu: relue.map { !$0.sceneReconstruction.isEmpty } ?? false)
    case .demanderLaProfondeur:
      guard ARWorldTrackingConfiguration.supportsFrameSemantics(.sceneDepth),
            let voulue = config.copy() as? ARWorldTrackingConfiguration else { return }
      voulue.frameSemantics.insert(.sceneDepth)
      relancer(session, voulue, .profondeur)
    case .retirer:
      eteindre(session, config)
    }
  }

  /// La seconde qui suit se compte à part : c'est le prix de notre geste.
  private func relancer(_ session: ARSession, _ config: ARWorldTrackingConfiguration, _ pourquoi: SuiteDuMonde.Fait) {
    compteur.noterRelance()
    origineGuettee?.noter(pourquoi)
    // La carte de la pièce d'avant a déjà servi : ARKit se chercherait de nouveau, en plein scan.
    config.initialWorldMap = nil
    session.run(config)
  }

  private static func suivi(_ etat: ARCamera.TrackingState?) -> RegleDuRelief.Suivi {
    switch etat {
    case .normal?: return .normal
    case .limited(.relocalizing)?: return .relocalise
    case .limited(.initializing)?, .notAvailable?, nil: return .demarre
    default: return .limite
    }
  }

  static func rang(_ etat: ProcessInfo.ThermalState) -> Int {
    switch etat {
    case .nominal: return 0
    case .fair: return 1
    case .serious: return 2
    case .critical: return 3
    @unknown default: return 0
    }
  }

  // MARK: - Ce qu'on en dit

  /// Des nombres et des mots, jamais de géométrie.
  func mesures() -> [String: Any] {
    var relief: [String: Any] = [
      "par": regle.parRoomPlan ? "roomplan" : (allume ? "echoplan" : "personne"),
      "classe": classe,
      "relances": regle.relances,
      "ancresMax": ancresMax,
      "profondeur": profondeurLue > 0 ? Int((Double(profondeurVue) / Double(profondeurLue) * 100).rounded()) : 0,
      "profondeurDemandee": regle.profondeurDemandee,
    ]
    if let r = regle.pourquoi { relief["eteint"] = r }
    relief["fil"] = fil.enNombres(pourquoi: regle.pourquoi, parNous: regle.parNous)
    if let p = plans { relief["plans"] = p }
    if let a = premiereAncre { relief["premiereAncre"] = a }
    if plantages > 0 { relief["plantages"] = plantages }
    var out: [String: Any] = [
      "secondes": secondes,
      "relief": relief,
      "images": compteur.enNombres(),
      "suiviLimite": secondesLimitees,
      "chaleurPire": chaleurPire,
      "secondesChaud": secondesChaud,
      "ecranFilme": filme,
      "economie": econome,
    ]
    if secondesEnPause > 0 { out["pause"] = ["secondes": secondesEnPause, "chaleurPire": chaleurEnPause] }
    if let m = memoireMin { out["memoireLibreMin"] = m }
    return out
  }
}

/**
 LES IMAGES, COMPTÉES. À l'écran : combien le fil principal en a manqué, et le
 pire arrêt. À la caméra : une seconde sur cinq, combien ARKit en livre. Et ce
 que NOTRE travail prend au fil principal. Un simple battement d'écran, qui ne
 retient aucune image.
 */
@available(iOS 16.0, *)
final class CompteurDImages: NSObject {

  private var lien: CADisplayLink?
  private weak var session: ARSession?
  private var debut: CFTimeInterval = 0
  private var cible: CFTimeInterval = 0
  private var dernier: CFTimeInterval = 0

  private var affichees = 0
  private var perdues = 0
  private var arrets = 0
  private var pireArret: Double = 0
  private var dansLaSeconde = 0
  private var secondeEnCours = -1
  /// Combien de secondes ont eu 0, 1, 2… 120 images : la médiane s'y lit.
  private var parSeconde = [Int](repeating: 0, count: 121)

  private var rafaleEnCours = -1
  private var premierDeRafale: TimeInterval = 0
  private var dernierDeRafale: TimeInterval = 0
  private var imagesDeRafale = 0
  private var cadences: [Double] = []
  private var lentesDeSuite = 0
  private var attendues = 0

  /// La seconde qui suit chacune de nos relances, à part du reste.
  private var relanceA: CFTimeInterval = 0
  private var affichees1 = 0
  private var perdues1 = 0
  private var pireArret1: Double = 0

  /// Chaque seconde entière, et ses images : l'habillage du scan s'y juge (voir `RetraitDeLHabillage`).
  var aChaqueSeconde: ((Int) -> Void)?

  private var nous: Double = 0
  private var pireNous: Double = 0

  /// Trois mesures de suite sous vingt images par seconde.
  var cameraLente: Bool { lentesDeSuite >= 3 }

  func remettreAZero() {
    affichees = 0
    perdues = 0
    arrets = 0
    pireArret = 0
    parSeconde = [Int](repeating: 0, count: 121)
    cadences = []
    lentesDeSuite = 0
    attendues = 0
    relanceA = 0
    affichees1 = 0
    perdues1 = 0
    pireArret1 = 0
    nous = 0
    pireNous = 0
  }

  func demarrer(session: ARSession) {
    arreter()
    self.session = session
    let l = CADisplayLink(target: self, selector: #selector(battre(_:)))
    // Soixante au plus : compter ne doit pas pousser l'écran à cent vingt.
    l.preferredFrameRateRange = CAFrameRateRange(minimum: 30, maximum: 60, preferred: 60)
    l.add(to: .main, forMode: .common)
    lien = l
  }

  func noterRelance() { relanceA = CACurrentMediaTime() }

  func arreter() {
    lien?.invalidate()
    lien = nil
    relanceA = 0
    debut = 0
    dernier = 0
    cible = 0
    secondeEnCours = -1
    dansLaSeconde = 0
    rafaleEnCours = -1
    imagesDeRafale = 0
    lentesDeSuite = 0
  }

  /// Le temps que notre travail a pris au fil principal, en secondes.
  func noterNous(_ duree: Double) {
    nous += duree
    pireNous = max(pireNous, duree)
  }

  @objc private func battre(_ l: CADisplayLink) {
    let t = l.timestamp
    if debut == 0 { debut = t }
    let ecoulees = t - debut
    let ecart = dernier > 0 ? t - dernier : 0
    let periode = max(1.0 / 240, l.targetTimestamp - l.timestamp)
    let retard = cible > 0 ? t - cible : 0
    let premiere = dernier == 0
    dernier = t
    cible = l.targetTimestamp
    if relanceA > 0, t - relanceA < 1 {
      affichees1 += 1
      if retard > periode * 0.5 { perdues1 += max(1, Int((retard / periode).rounded())) }
      // Le tout premier battement n'a pas de précédent : on part de la relance.
      pireArret1 = max(pireArret1, premiere ? t - relanceA : ecart)
      secondeEnCours = -1
      rafaleEnCours = -1
      return
    }
    // La première seconde est celle de RoomPlan qui se monte ; au-delà de
    // deux secondes, l'app était ailleurs (un appel, un verrouillage).
    guard ecoulees > 1, ecart < 2 else {
      secondeEnCours = -1
      rafaleEnCours = -1
      return
    }
    affichees += 1
    if retard > periode * 0.5 { perdues += max(1, Int((retard / periode).rounded())) }
    if ecart > 0.1 { arrets += 1 }
    pireArret = max(pireArret, ecart)

    let seconde = Int(ecoulees)
    if seconde != secondeEnCours {
      if secondeEnCours > 0, seconde == secondeEnCours + 1 {
        parSeconde[min(120, dansLaSeconde)] += 1
        aChaqueSeconde?(dansLaSeconde)
      }
      secondeEnCours = seconde
      dansLaSeconde = 0
    }
    dansLaSeconde += 1
    if seconde % 5 == 0 { lireLaCamera(seconde) } else if rafaleEnCours >= 0 { clore() }
  }

  /// Une seconde sur cinq, l'heure de l'image du moment ; l'image, elle, repart.
  private func lireLaCamera(_ seconde: Int) {
    guard let session = session else { return }
    guard let heure = autoreleasepool(invoking: { session.currentFrame?.timestamp }) else { return }
    if rafaleEnCours != seconde {
      rafaleEnCours = seconde
      premierDeRafale = heure
      dernierDeRafale = heure
      imagesDeRafale = 1
      attendues = session.configuration?.videoFormat.framesPerSecond ?? attendues
      return
    }
    if heure > dernierDeRafale {
      dernierDeRafale = heure
      imagesDeRafale += 1
    }
  }

  private func clore() {
    rafaleEnCours = -1
    let duree = dernierDeRafale - premierDeRafale
    guard imagesDeRafale >= 1 else { return }
    // Une seule image en une seconde : la caméra est figée, c'est zéro.
    let cadence: Double = duree > 0.2 ? Double(imagesDeRafale - 1) / duree : 0
    if cadences.count < 2_000 { cadences.append(cadence) }
    // Figée tout à fait, elle est coupée (un appel) : éteindre le relief n'y ferait rien.
    if imagesDeRafale > 1 { lentesDeSuite = cadence < 20 ? lentesDeSuite + 1 : 0 }
  }

  func enNombres() -> [String: Any] {
    let secondes = parSeconde.reduce(0, +)
    var mediane = 0
    var vues = 0
    for (n, k) in parSeconde.enumerated() {
      vues += k
      if vues * 2 >= secondes {
        mediane = n
        break
      }
    }
    let triees = cadences.sorted()
    return [
      "affichees": affichees,
      "mediane": secondes > 0 ? mediane : 0,
      "perdues": perdues,
      "arrets": arrets,
      "pireArret": Int((pireArret * 1000).rounded()),
      "camera": triees.isEmpty ? 0 : Int(triees[triees.count / 2].rounded()),
      "cameraPire": triees.isEmpty ? 0 : Int(triees[0].rounded()),
      "cameraAttendue": attendues,
      "relance": [
        "affichees": affichees1, "perdues": perdues1, "pireArret": Int((pireArret1 * 1000).rounded()),
      ],
      // Notre part du fil principal : en microsecondes par image, et le pire coup (ms).
      "nousParImage": affichees > 0 ? Int((nous / Double(affichees) * 1_000_000).rounded()) : 0,
      "nousPire": Int((pireNous * 1000).rounded()),
    ]
  }
}
