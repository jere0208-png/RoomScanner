import Foundation

/**
 QUAND ALLUMER LE RELIEF, QUAND Y RENONCER — la règle, sans ARKit.

 RoomPlan rend des murs plans ; le relief (coffre, retour, gaine) n'est que
 dans le maillage d'ARKit, que personne n'allumait. On le demande donc
 nous-mêmes, et l'on y renonce dès qu'il gêne : le scan d'avant est toujours
 préférable à un scan qui rame.

 Cette règle ne connaît ni la caméra ni la session : elle reçoit ce qu'on
 voit une fois par seconde et rend un ordre. C'est ce qui permet de la
 dérouler des dizaines de milliers de fois sur un Mac, sans iPhone (voir
 `tools/essais-swift`), au lieu de la croire juste.
 */
struct RegleDuRelief {

  enum Suivi { case normal, demarre, limite, relocalise }

  /// Ce qu'on demande à la session.
  enum Ordre { case rien, allumer, demanderLaProfondeur, retirer }

  /// Ce qu'on voit d'elle, une fois par seconde.
  struct Vu {
    /// Sa configuration est lisible (RoomPlan l'a démarrée).
    var lisible: Bool
    /// Son maillage est demandé, par RoomPlan ou par nous.
    var relief: Bool
    /// L'image du moment porte une carte de profondeur (`nil` : pas d'image).
    var profondeur: Bool?
    var suivi: Suivi
    /// `ProcessInfo.ThermalState` : 0 frais, 1 tiède, 2 chaud, 3 brûlant.
    var chaleur: Int
    /// La caméra livre trop peu d'images depuis trois mesures.
    var cameraLente: Bool
    /// La mémoire que le système nous laisse encore (Mo) ; `nil` : inconnue.
    var memoire: Int? = nil
  }

  /// Relancer une configuration n'est pas gratuit : trois fois par RELEVÉ au plus.
  static let RELANCES_MAX = 3
  /// Le suivi doit être revenu quinze secondes après notre relance.
  static let SUIVI_MAX = 15
  /// Cinq secondes d'images sans profondeur : elle ne viendra pas toute seule.
  static let SANS_PROFONDEUR_MAX = 5
  /// Sous trois cents mégaoctets, iOS finit par fermer l'app, et le relevé avec.
  static let MEMOIRE_MIN = 300

  /// Pourquoi le relief est éteint, en un mot ; `nil` tant qu'il est allumé.
  private(set) var pourquoi: String?
  /// Renoncé pour tout le relevé (suivi, images, mémoire, panne, plantage).
  private(set) var renonce: String?
  /// Le maillage tourne parce que NOUS l'avons demandé.
  private(set) var parNous = false
  /// Il tournait déjà quand on l'a regardé pour la première fois.
  private(set) var parRoomPlan = false
  private(set) var relances = 0
  private(set) var profondeurDemandee = false

  /// Refusé d'avance : `ios` (avant iOS 17) ou `appareil` (sans maillage).
  private var refus: String?
  private var regardee = false
  private var relancesDuPassage = 0
  private var retireDuPassage = false
  private var secondes = 0
  private var relanceA: Int?
  private var normalDepuisLaRelance = false
  private var sansProfondeur = 0
  /// Une seule lecture basse peut être un à-coup : il en faut deux de suite.
  private var memoireBasse = 0

  init(refus: String? = nil) {
    self.refus = refus
    pourquoi = refus
  }

  /**
   Un passage commence : le premier, une reprise après pause. `notre` : le
   maillage de cette session a déjà été allumé par nous (une reprise, ou
   « Recommencer » sur la même vue) ; le trouver là ne prouve rien de RoomPlan.
   */
  mutating func commencer(notre: Bool) {
    parNous = notre
    relancesDuPassage = 0
    retireDuPassage = false
    secondes = 0
    relanceA = nil
    normalDepuisLaRelance = false
    sansProfondeur = 0
  }

  /// La session est tombée, ou l'app a quitté : ce relevé finit sans relief.
  mutating func renoncer(_ raison: String) {
    renonce = raison
    pourquoi = raison
  }

  mutating func battre(_ vu: Vu) -> Ordre {
    // Un appel, l'écran quitté : ces secondes-là ne comptent pas contre le suivi.
    if vu.lisible || !regardee { secondes += 1 }
    memoireBasse = (vu.memoire ?? Int.max) < Self.MEMOIRE_MIN ? memoireBasse + 1 : 0
    if let r = refus {
      if vu.relief, !regardee { parRoomPlan = true }
      regardee = regardee || vu.lisible
      pourquoi = vu.relief ? nil : r
      return .rien
    }
    guard vu.lisible else {
      // Six secondes sans configuration : on ne sait pas la régler.
      if secondes >= 6, !regardee { pourquoi = "inconnue" }
      return .rien
    }
    if !regardee {
      regardee = true
      parRoomPlan = vu.relief && !parNous
    }
    if vu.suivi == .normal { normalDepuisLaRelance = true }

    if vu.relief {
      pourquoi = nil
      // Celui que RoomPlan allume est à lui : on n'y touche pas.
      guard parNous else { return profondeur(vu) }
      if let r = renonce { return retirer(r) }
      if vu.chaleur >= 2 { return retirer("chaleur") }
      if memoireBasse >= 2 {
        renonce = "memoire"
        return retirer("memoire")
      }
      if vu.cameraLente {
        renonce = "images"
        return retirer("images")
      }
      if let a = relanceA, !normalDepuisLaRelance, secondes - a >= Self.SUIVI_MAX,
         vu.suivi == .demarre {
        renonce = "suivi"
        return retirer("suivi")
      }
      return profondeur(vu)
    }

    if let r = renonce {
      pourquoi = r
      return .rien
    }
    // Retiré plus tôt dans ce passage : on ne fait pas clignoter le capteur.
    if retireDuPassage { return .rien }
    if vu.chaleur >= 2 {
      pourquoi = "chaleur"
      return .rien
    }
    if memoireBasse > 0 {
      pourquoi = "memoire"
      return .rien
    }
    guard relances < Self.RELANCES_MAX else {
      // RoomPlan le reprend à chaque fois, ou trop de pauses : il finit son scan seul.
      pourquoi = relancesDuPassage > 0 ? "ecrase" : "relances"
      return .rien
    }
    relancer()
    parNous = true
    return .allumer
  }

  /**
   EN PAUSE, ON NE FAIT QUE RETIRER. RoomPlan est arrêté mais ARKit reste
   chaud, notre maillage compris : posé sur une table, l'iPhone continuait de
   chauffer sans que personne regarde. Rien ne s'y allume, et le suivi n'y
   compte pas ; la reprise rallumera, si l'iPhone a refroidi.
   */
  mutating func veiller(_ vu: Vu) -> Ordre {
    guard vu.lisible else { return .rien }
    memoireBasse = (vu.memoire ?? Int.max) < Self.MEMOIRE_MIN ? memoireBasse + 1 : 0
    guard vu.relief, parNous else { return .rien }
    if vu.chaleur >= 2 { return retirer("chaleur") }
    if memoireBasse >= 2 {
      renonce = "memoire"
      return retirer("memoire")
    }
    return .rien
  }

  private mutating func relancer() {
    relances += 1
    relancesDuPassage += 1
    relanceA = secondes
    normalDepuisLaRelance = false
    sansProfondeur = 0
  }

  private mutating func retirer(_ raison: String) -> Ordre {
    retireDuPassage = true
    parNous = false
    pourquoi = raison
    return .retirer
  }

  /**
   LA PROFONDEUR, si elle a disparu. La couleur des murs en dépend, et c'est
   la matière de rechange du relief. RoomPlan la donnait encore en
   octobre 2026 ; un développeur rapporte qu'elle peut manquer.
   */
  private mutating func profondeur(_ vu: Vu) -> Ordre {
    guard let la = vu.profondeur else { return .rien }
    if la {
      sansProfondeur = 0
      return .rien
    }
    sansProfondeur += 1
    guard sansProfondeur >= Self.SANS_PROFONDEUR_MAX, !profondeurDemandee, vu.chaleur < 2,
          relances < Self.RELANCES_MAX else { return .rien }
    profondeurDemandee = true
    relancer()
    return .demanderLaProfondeur
  }
}
