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
    /// Morceaux de maillage dans l'image du moment.
    var ancres: Int = 0
    /// Une pièce de plus, l'origine guettée et la main qui bouge : relancer cacherait un saut (voir `SuiteDuMonde.tranquille`).
    var occupe: Bool = false
  }

  /// Relancer une configuration n'est pas gratuit : trois fois par RELEVÉ au plus.
  static let RELANCES_MAX = 3
  /// Le suivi doit être revenu quinze secondes après notre relance.
  static let SUIVI_MAX = 15
  /// Cinq secondes d'images sans profondeur : elle ne viendra pas toute seule.
  static let SANS_PROFONDEUR_MAX = 5
  /// Sous trois cents mégaoctets, iOS finit par fermer l'app, et le relevé avec.
  static let MEMOIRE_MIN = 300
  /// Suivi bon, maillage annoncé, et rien depuis trois secondes : on ne l'aura pas ainsi.
  static let MUET_MAX = 3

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
  /// RoomPlan le disait allumé sans rien rendre : on l'a demandé quand même.
  private(set) var insiste = false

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
  private var muet = 0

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
    muet = 0
  }

  /**
   L'APP S'EST FERMÉE PENDANT UN SCAN : EST-CE NOUS ? Rien ne le dit. Ailleurs,
   un seul plantage suffit à finir le scan suivant sans relief. Mais sous iOS
   27.0 à 27.2, des développeurs rapportent que RoomPlan ferme l'app tout seul,
   en alignant les meubles : renoncer du premier coup coûterait les coffres à
   chaque panne d'Apple. Il en faut là deux de suite, sans qu'un scan avec
   relief se soit arrêté normalement entre les deux.
   */
  static func renonceApresPlantage(deSuite: Int, ios majeure: Int, _ mineure: Int) -> Bool {
    let toleres = majeure == 27 && mineure <= 2 ? 1 : 0
    return deSuite > toleres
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
      guard parNous else {
        /*
          CELUI QUE ROOMPLAN ALLUME EST À LUI, tant qu'il rend quelque chose.
          Un développeur rapporte que sa configuration reconstruit pour elle
          seule, sans rendre d'ancres : la croire allumée, c'était attendre
          pour rien tout le scan. On le demande alors à notre compte, une fois.
        */
        muet = vu.ancres == 0 && vu.suivi == .normal ? muet + 1 : 0
        if muet >= Self.MUET_MAX, !insiste, !retireDuPassage, renonce == nil, vu.chaleur < 2,
           memoireBasse == 0, relances < Self.RELANCES_MAX, !vu.occupe {
          insiste = true
          relancer()
          parNous = true
          return .allumer
        }
        return profondeur(vu)
      }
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
    /*
      PAS AVANT LA PREMIÈRE IMAGE. RoomPlan finit de monter sa session après
      avoir dit qu'il est parti : une relance tombée avant peut être perdue. Et
      l'image d'avant notre geste dit si la profondeur venait sans lui.
    */
    guard vu.profondeur != nil else {
      pourquoi = "image"
      return .rien
    }
    // Le maillage peut attendre ; la place de la pièce, non.
    if vu.occupe {
      pourquoi = "raccord"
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

  /// Le maillage part en plein guet, et la profondeur manque : une seule relance pour les deux.
  mutating func profondeurAussi() { profondeurDemandee = true }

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
    guard sansProfondeur >= Self.SANS_PROFONDEUR_MAX, !profondeurDemandee, vu.chaleur < 2, !vu.occupe,
          relances < Self.RELANCES_MAX else { return .rien }
    profondeurDemandee = true
    relancer()
    return .demanderLaProfondeur
  }
}

/**
 CE QUI S'EST PASSÉ, DANS L'ORDRE, ET LE MOT EXACT.

 Premier vrai iPhone : douze secondes de scan, « reliefs non lus », et rien
 pour dire pourquoi. Jamais demandé, refusé, repris par RoomPlan, vu puis
 perdu, ou scan trop court : tout donnait la même phrase. Les temps sont en
 dixièmes de seconde depuis le départ de RoomPlan ; la première fois compte.
 */
struct ChronologieDuRelief {

  /// Un coup d'œil à la session, cinq fois par seconde au début du scan.
  struct Coup {
    /// Sa configuration : `nil`, elle n'est pas lisible.
    var relief: Bool?
    var image = false
    var normal = false
    var profondeur = false
    var maillage = 0
    var plans = 0
  }

  /// Moins longtemps que cela, demandé et suivi bon : on ne peut rien conclure (à confirmer).
  static let ASSEZ = 50

  private(set) var temps: [String: Int] = [:]
  private(set) var departs = 0
  /// Relances reprises par RoomPlan : demandé, puis disparu.
  private(set) var pertes = 0
  private(set) var maillageMax = 0
  private(set) var maillageFin: Int?
  private(set) var imageFin = false
  private(set) var dernier = 0
  private var demande = false
  private var pris = false
  /// Le maillage était en cours au dernier coup d'œil.
  private var enCours = false
  /// Depuis quand il est demandé ET suivi : c'est le temps qu'on lui a laissé.
  private var depuis: Int?
  /// Pendant une pause et la reprise, l'horloge ne repart pas de zéro.
  private var decalage = 0

  /// Ce que RoomPlan avait réglé AVANT notre geste : maillage, profondeur, carte du monde.
  private(set) var avant: (relief: Int, profondeur: Bool, carte: Bool)?
  private(set) var sorte: String?

  private mutating func noter(_ quoi: String, _ t: Int) {
    if temps[quoi] == nil { temps[quoi] = t }
  }

  mutating func partir() {
    departs += 1
    decalage = departs > 1 ? dernier + 1 : 0
    demande = false
    pris = false
    enCours = false
    depuis = nil
    maillageFin = nil
  }

  /// La première configuration lue : son vrai nom si ce n'est pas celle du suivi du monde.
  mutating func lire(sorte: String, reglages: (relief: Int, profondeur: Bool, carte: Bool)?) {
    if self.sorte == nil { self.sorte = sorte }
    if avant == nil { avant = reglages }
  }

  mutating func regarder(_ c: Coup, a t0: Int) {
    let t = t0 + decalage
    dernier = max(dernier, t)
    if c.image { noter("image", t) }
    if c.normal { noter("suivi", t) }
    if c.profondeur { noter(temps["demande"] == nil ? "profondeurAvant" : "profondeurApres", t) }
    if c.plans > 0 { noter("plan", t) }
    if c.maillage > 0 { noter("ancre", t) }
    maillageMax = max(maillageMax, c.maillage)
    guard let relief = c.relief else { return }
    noter("configuration", t)
    if demande, relief, !pris {
      pris = true
      noter("prise", t)
    }
    if demande, pris, !relief {
      // Il y était, nous ne l'avons pas ôté : RoomPlan a remis la sienne.
      noter("repris", t)
      pertes += 1
      demande = false
    }
    enCours = relief
    if relief, c.normal { depuis = depuis ?? t }
    if !relief { depuis = nil }
  }

  /// Notre demande part ; `tenu` : relue aussitôt, la configuration l'a bien.
  mutating func demander(a t0: Int, tenu: Bool) {
    noter("demande", t0 + decalage)
    if tenu { noter("prise", t0 + decalage) }
    demande = true
    pris = tenu
    enCours = tenu
    depuis = nil
  }

  /// Nous l'avons ôté nous-mêmes : sa disparition n'est pas une reprise.
  mutating func retirer() {
    demande = false
    enCours = false
    depuis = nil
  }

  /// Au moment de « Terminer », avant l'arrêt.
  mutating func finir(maillage: Int, image: Bool, a t0: Int?) {
    maillageFin = maillage
    imageFin = image
    if let t0 = t0 { dernier = max(dernier, t0 + decalage) }
  }

  /**
   UN MOT, TOUJOURS. `pourquoi` est celui de la règle (chaleur, mémoire…) ;
   `nil` si elle tient le maillage pour allumé.
   */
  func raison(pourquoi: String?, parNous: Bool) -> String {
    if (maillageFin ?? 0) > 0 { return "lu" }
    if departs == 0 { return "depart" }
    if maillageMax > 0 { return imageFin ? "perdu" : "fin" }
    if let p = pourquoi {
      // « Repris à chaque fois » suppose qu'il ait été pris au moins une fois.
      if p == "ecrase", temps["prise"] == nil { return "refuse" }
      return p
    }
    if temps["configuration"] == nil { return "configuration" }
    if !enCours {
      if temps["repris"] != nil { return "repris" }
      if demande { return "refuse" }
      return "attente"
    }
    if temps["suivi"] == nil { return "sansSuivi" }
    guard let d = depuis, dernier - d >= Self.ASSEZ else { return "court" }
    return parNous ? "muet" : "muetRoomPlan"
  }

  func enNombres(pourquoi: String?, parNous: Bool) -> [String: Any] {
    var out: [String: Any] = [
      "raison": raison(pourquoi: pourquoi, parNous: parNous),
      "departs": departs, "pertes": pertes, "duree": dernier, "temps": temps,
      "ancresFin": maillageFin ?? 0, "imageFin": imageFin,
    ]
    if let d = depuis { out["laisse"] = max(0, dernier - d) }
    if let s = sorte { out["sorte"] = s }
    if let a = avant { out["avant"] = ["relief": a.relief, "profondeur": a.profondeur, "carte": a.carte] }
    return out
  }
}
