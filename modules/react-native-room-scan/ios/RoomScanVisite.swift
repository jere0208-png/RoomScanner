import Accelerate
import Foundation
import ImageIO
import React
import SceneKit
import UIKit
import simd

/*
  UN NOMBRE SANS VALEUR NE FAIT PLUS TOMBER L'APPLICATION — relevé
  « bug-natif-appstore » : `Int(_:)` s'arrête net sur un NaN, un infini ou un
  flottant plus grand que ce qu'un entier contient. Un seul de ces nombres
  dans les tableaux reçus du JavaScript, et la visite fermait l'app. Ici il
  devient −1, que chaque lecteur écarte déjà (rang d'image, nombre de
  sommets, matière inconnue).
*/
@inline(__always) private func entier<F: BinaryFloatingPoint>(_ f: F) -> Int {
  f > -1e9 && f < 1e9 ? Int(f) : -1
}

/**
 * LA VISITE À LA PREMIÈRE PERSONNE — sur SceneKit, le moteur 3D d'iOS.
 *
 * Relevé du patron : « l'exploration n'est pas du tout fluide lorsqu'on se
 * déplace s'il y a un minimum d'éléments (...) le sol en parquet apparaît
 * mal aussi, selon la vue, il disparaît ». La vue était PEINTE en
 * JavaScript, face par face, à chaque image ; ici la scène est bâtie UNE
 * fois, en triangles, et vit sur la carte graphique. Le JavaScript n'envoie
 * plus que la caméra — six nombres par image — et la profondeur se juge au
 * pixel, par le matériel : rien ne passe plus devant ce qui est devant.
 *
 * CE QU'ELLE REÇOIT (voir `geometry/visite3d.ts`, qui l'écrit) :
 *
 *   `maillage` : [x, y, z] × 3 puis [r, g, b] — douze nombres par triangle,
 *                tout le bâti et le mobilier ;
 *   `sols`     : [matière, sens, r, g, b, n] puis n triangles de neuf
 *                coordonnées, un bloc par sol ;
 *   `camera`   : [x, y, z, lacet, tangage, ouverture verticale en degrés] ;
 *   `fond`     : la couleur derrière les baies, « #RRGGBB ».
 *
 * LE PARQUET EST UNE TEXTURE. Les lames (22 cm sur 1,35 m, abouts décalés
 * d'une demi-lame un rang sur deux) sont dessinées dans une image, répétée
 * à l'échelle réelle sur le sol. Elle ne dépend d'aucun tri et ne disparaît
 * sous aucun angle.
 *
 * LA MAQUETTE AUSSI — relevé du patron : « le modèle 3D d'un plan avec des
 * meubles est très lent ; les autres apps sont fluides, peu importe le
 * nombre de meubles ». La vue 3D du plan passe par cette même vue, en mode
 * ORBITE (voir `geometry/maquette3d.ts`) :
 *
 *   `orientes` : même format que `maillage`, mais leur dos n'est jamais
 *                dessiné — c'est ce qui ouvre la maison de poupée ;
 *   `ecorche`  : les faces extérieures des murs, voilées par la carte
 *                graphique quand elles nous font face (`voile`) ;
 *   `orbite`   : [cible (3), axe vers l'œil (3), haut (3), demi-hauteur
 *                visible en mètres] — une caméra ORTHOGRAPHIQUE, qui tombe
 *                au pixel sur la projection des cotes posées par-dessus ;
 *   `levee`, `solY` : le logement qui monte de son sol, au retour d'un scan.
 *
 * LES VRAIS MEUBLES — relevé du patron : « des modèles réalistes de meubles
 * aux mesures réelles, non pas des cubes codés ». `meubles` porte chaque
 * meuble FABRIQUÉ à ses cotes (voir `geometry/modeles3d.ts`), groupé par
 * matière :
 *
 *   [code, r, g, b, rugosité, métal, nSommets, nIndices]
 *   puis nSommets × (x, y, z, nx, ny, nz, u, v), puis les indices.
 *
 * Les normales sont LISSÉES (une arête arrondie accroche la lumière) et les
 * matières sont PHYSIQUES : le chêne a son fil, le lin sa trame, l'inox son
 * reflet, le verre sa transparence. Le code 9 est l'ombre de contact : un
 * voile doux sous chaque meuble posé au sol.
 */
@objc(RoomScanVisite)
final class RoomScanVisite: UIView, SCNSceneRendererDelegate {
  private let vue = VueTenue(frame: .zero)
  private let scene = SCNScene()
  private let oeil = SCNNode()
  /// Le bâti : remplacé d'un bloc quand la scène change, jamais retouché.
  /// Tout ce que la vue a bâti — lu aussi par l'export en réalité augmentée.
  let bati = SCNNode()
  /// Les trois lumières, gardées : la maquette les règle autrement.
  private let ambiante = SCNLight()
  private let jour = SCNLight()
  private let contre = SCNLight()
  /*
    LE CIEL DE LA MAQUETTE — images de référence du patron (30/12/2026) : ses
    plans 3D sont baignés d'une lumière douce qui s'assombrit dans les angles,
    sous les tables et au pied des murs. Quatre jours faibles, venus de quatre
    côtés, chacun avec son ombre floue : là où un seul arrive, il fait plus sombre.
    Éteints en visite.
  */
  private var ciel: [SCNNode] = []
  private let noeudDuJour = SCNNode()

  /*
    CHAQUE PROPRIÉTÉ NE REBÂTIT QUE SI ELLE A CHANGÉ. La couche de
    compatibilité réaffecte TOUTES les propriétés dès que l'une bouge (le fond,
    le voile) : sans ces gardes, le logement entier se rebâtissait — des
    dizaines de milliers de nombres reconvertis en géométrie — pour une
    couleur de fond. Comparer deux tableaux coûte une fraction de ce prix.
  */
  /*
    LES GRANDS TABLEAUX SE CONVERTISSENT UNE FOIS, À L'ARRIVÉE. Gardés en
    nombres objets, ils pesaient quatre à huit fois leur poids en flottants
    toute la vie de la vue, se comparaient élément par élément à chaque
    réaffectation, et se reconvertissaient à chaque reconstruction. On ne
    garde que les flottants ; la propriété ne sert plus qu'à les recevoir.
  */
  private var fMaillage: [Float] = []
  private var fSols: [Float] = []
  private var fOrientes: [Float] = []
  private var fEcorche: [Float] = []
  private var fLegers: [Float] = []
  private var fMeubles: [Float] = []
  private var fTexturees: [Float] = []
  private var fAretes: [Float] = []
  private var fBaies: [Float] = []
  private var fFoyers: [Float] = []
  private var fEmprises: [Float] = []

  /// Convertit et compare : vrai si les nombres ont changé (ils sont alors gardés).
  private static func recevoir(_ nombres: [NSNumber], dans cible: inout [Float]) -> Bool {
    let ns = nombres as NSArray
    var neufs: [Float] = []
    neufs.reserveCapacity(ns.count)
    for case let x as NSNumber in ns { neufs.append(x.floatValue) }
    if neufs == cible { return false }
    cible = neufs
    return true
  }

  @objc var maillage: [NSNumber] {
    get { [] }
    set { if Self.recevoir(newValue, dans: &fMaillage) { rebatir(.bati) } }
  }

  /*
    LES ARÊTES DU BÂTI — relevé du patron : « ajoute des arêtes légères sur les
    murs et plafonds, plus visibles, et autour des ouvrants sans porte ; on
    doit mieux voir les fins de chaque pan de mur ». Six nombres par segment
    (deux extrémités), calculés par le JavaScript (voir `aretesDuBati`) : les
    fins de mur, les angles, les jonctions avec le plafond et le sol, les
    tableaux des ouvertures. Un trait fin, gris, à peine posé.
  */
  @objc var aretes: [NSNumber] {
    get { [] }
    set { if Self.recevoir(newValue, dans: &fAretes) { rebatir(.bati) } }
  }

  /*
    PAR OÙ LE JOUR ENTRE, en visite (voir `RoomScanJourVisite.swift`) : le nombre de
    baies, puis huit nombres chacune. En maquette, elle a son ciel : rien le jour, et le soir
    des baies éteintes, qui disent où sont les tableaux des fenêtres (`baiesEteintes`).
  */
  @objc var baies: [NSNumber] {
    get { [] }
    set { if Self.recevoir(newValue, dans: &fBaies) { rebatir(.bati) } }
  }

  /*
    LES LUMINAIRES, ALLUMÉS EN ENTRANT — demande du patron (31/12/2026). Douze
    nombres par foyer (voir `lumieres.ts`), ajoutés au jour dans la même image :
    aucune lampe de SceneKit, donc rien de plus à calculer pendant la marche, et
    rien qui s'allume sous les yeux.
  */
  @objc var foyers: [NSNumber] {
    get { [] }
    set { if Self.recevoir(newValue, dans: &fFoyers) { rebatir(.bati) } }
  }

  /// La boîte de chaque meuble, neuf nombres (voir `emprisesDesReflets`) : ce que les miroirs montrent.
  @objc var emprises: [NSNumber] {
    get { [] }
    set { if Self.recevoir(newValue, dans: &fEmprises) { rebatir(.meubles) } }
  }

  /// Le plan a un garde-corps : dehors, la pelouse remplace la terrasse (voir `imageDuJardin`).
  @objc var jardin: Bool = false {
    didSet { if jardin != oldValue { rebatir(.bati) } }
  }

  /*
    LE SOIR (02/01/2027, « le soir ressemble trop au jour »). Le jour tombe à un reste bleuté, les
    lampes éclairent leur zone, dehors il fait nuit. Dans la visite comme dans la maquette : là, le
    soir se cuit aussi, sans lampe de SceneKit ni carte d'ombre, et coûte moins à l'image que le jour.
  */
  @objc var soir: Bool = false {
    didSet { if soir != oldValue { rebatir(.tout) } }
  }
  /// Ce que montre le logement accroché : la lumière change avec lui, jamais avant.
  private var soirAffiche = false

  @objc var sols: [NSNumber] {
    get { [] }
    set { if Self.recevoir(newValue, dans: &fSols) { rebatir(.sols) } }
  }

  @objc var camera: [NSNumber] = [] {
    didSet { if camera != oldValue { placerOeil() } }
  }

  @objc var fond: String = "#DCE8F4" {
    didSet {
      vue.backgroundColor = couleur(fond) ?? .white
      guard fond != oldValue else { return }
      // Le ciel de la visite se refait sur la nouvelle teinte.
      quandLibre("fond") { [weak self] in
        guard let self = self else { return }
        if self.modePose == false { self.scene.background.contents = Self.imageDuCiel(self.couleur(self.fond) ?? .white) }
        self.poserLeDehors()
      }
    }
  }

  /// Le dehors de la visite au jour cuit, une fois dessiné (voir `imageDuDehors`).
  private var leDehors: UIImage?
  private func poserLeDehors() {
    if modePose == false, let d = leDehors { scene.background.contents = d }
  }

  /*
    LA VISITE OU LA MAQUETTE — ce que la vue montre décide du ciel, du jour
    et du liseré. `nil` tant que rien n'est posé ; `true` en maquette.
  */
  private var modePose: Bool?

  /**
   * LA VUE CHANGE DE MODE : visite (à hauteur d'œil) ou maquette (en orbite).
   *
   * EN VISITE, DU SEMI-RÉALISME — relevé du patron : « les meubles font trop
   * dessin animé, on veut que les visiteurs se projettent ; le bleu uni des
   * fenêtres et baies fait trop cartoon ». Le liseré des meubles — un trait
   * de dessin, utile vu de loin sur la maquette — se retire ; derrière les
   * baies, un vrai dehors : un ciel, un horizon voilé, un sol lointain.
   */
  /*
    LE BLANC D'UN MUR RESTE BLANC EN VISITE — relevé du patron : « en visite,
    le plus blanc donne un gris ». Sous la lumière fixe de la pièce, un mur
    vertical ne reçoit que l'ambiance et un peu du jour : il sortait aux deux
    tiers de sa teinte, un blanc pur en gris. Murs et plafonds reçoivent en
    plus un quart de leur propre teinte — la lumière que les murs se renvoient
    entre eux : un blanc reste blanc, une couleur reste elle-même. Les meubles
    et les sols n'en reçoivent rien. La maquette a la sienne (voir
    `CLARTE_MAQUETTE`).
  */
  static let CLARTE_DES_MURS: CGFloat = 0.25
  /*
    LA MAQUETTE A SA CLARTÉ, SUR LES FLANCS SEULEMENT — demande du patron :
    « des murs vraiment blancs » sur le plan 3D aussi. Mesuré sur capture,
    un mur « Blanc cassé » (#FFFCF6) sortait à 220, 219, 217 : un gris. La
    clarté de la visite ne valait pas pour la maquette, et l'y appliquer
    telle quelle aurait rebrûlé l'arase des murs, que la vue de dessus prend
    déjà de face (voir `JOUR_MAQUETTE`). Les faces VERTICALES reçoivent donc
    près d'un quart de leur teinte en plus : un blanc pur ressort au-dessus
    de 245 ; ce qui regarde le ciel n'en reçoit rien. Les angles se lisent
    aux arêtes légères, désormais envoyées par la maquette aussi.
  */
  /// Moitié moins depuis que le ciel de la maquette modèle les murs (30/12/2026) : un mur
  /// au jour ressort toujours au-dessus de 245, un mur à l'ombre se lit comme tel.
  static let CLARTE_MAQUETTE: CGFloat = 0.12
  static let nuanceurClarte = """
    #pragma arguments
    float clarte;
    float clarteFlancs;
    #pragma body
    _output.color.rgb += _surface.diffuse.rgb * clarte;
    float3 normaleMonde = normalize((scn_frame.inverseViewTransform * float4(_surface.normal, 0.0)).xyz);
    _output.color.rgb += _surface.diffuse.rgb * clarteFlancs * (1.0 - abs(normaleMonde.y));
    """
  /// Les matières du bâti, qui reçoivent la clarté des murs.
  private var matieresDuBati: [SCNMaterial] = []
  private var clarteDesMurs: CGFloat { modePose == false ? Self.CLARTE_DES_MURS : 0 }
  private var clarteDesFlancs: CGFloat { modePose == true ? Self.CLARTE_MAQUETTE : 0 }

  private func regleLeMode(maquette: Bool) {
    guard modePose != maquette else { return }
    modePose = maquette
    for m in matieresDuBati {
      m.setValue(NSNumber(value: Float(clarteDesMurs)), forKey: "clarte")
      m.setValue(NSNumber(value: Float(clarteDesFlancs)), forKey: "clarteFlancs")
    }
    /*
      UN LISERÉ LÉGER, FINALEMENT — relevé du patron, après l'avoir vu
      retiré : « les meubles se fondent dans le mur, peut-être qu'un léger
      contour est nécessaire finalement ». En visite, il revient en voile
      plus léger encore qu'en maquette : un souffle au bord d'un meuble
      blanc devant un mur blanc, pas un trait.
    */
    matiereContour.transparency = maquette ? 0.10 : choix.lisere
    scene.background.contents = maquette ? nil : Self.imageDuCiel(couleur(fond) ?? .white)
    poserLeDehors()
    reglerLeJour()
  }

  /*
    LE RENDU DE LA VISITE — relevé du patron : « fais une refonte de la
    visite plus propre et réaliste ». Il règle le liseré des meubles, la
    teinte de matière des meubles et du sol, le veinage du parquet et
    l'ombre de contact. La couleur des murs, elle, vient du JavaScript (la
    palette) ; la lumière est fixe (voir `JOUR_VISITE`).
  */
  struct Rendu {
    /// L'opacité du liseré des meubles, en visite.
    let lisere: CGFloat
    /// La luminance maximale d'un meuble, d'un sol — `nil` : la teinte telle quelle.
    let albedoMeubles: CGFloat?
    let albedoSol: CGFloat?
    let veinage: Bool
    /// L'opacité de l'ombre de contact au pied des meubles.
    let ombre: CGFloat
  }

  /// Le rendu retenu par le patron (« Chaleureux du soir »), sans les lampes.
  static let RENDU = Rendu(lisere: 0.24, albedoMeubles: 0.84, albedoSol: 0.74, veinage: true, ombre: 0.55)

  /// Le rendu de la visite (voir `RENDU`).
  private let choix: Rendu = RoomScanVisite.RENDU

  @objc var orientes: [NSNumber] {
    get { [] }
    set { if Self.recevoir(newValue, dans: &fOrientes) { rebatir(.bati) } }
  }

  @objc var ecorche: [NSNumber] {
    get { [] }
    set { if Self.recevoir(newValue, dans: &fEcorche) { rebatir(.bati) } }
  }

  /// La bande bleue d'un ruban LED : une ligne de lumière, qui ne projette pas d'ombre.
  @objc var legers: [NSNumber] {
    get { [] }
    set { if Self.recevoir(newValue, dans: &fLegers) { rebatir(.bati) } }
  }

  /// Le voile de l'écorché : une matière qui change, pas un logement à rebâtir.
  @objc var voile: Bool = true {
    didSet { if voile != oldValue { quandLibre("matiere du voile") { [weak self] in self?.appliquerVoile() } } }
  }

  /// Une pièce seule (« Décorer ») : ses murs de devant restent ouverts sous tout angle.
  @objc var facadesOuvertes: Bool = false {
    didSet { if facadesOuvertes != oldValue { reglerLeVoile(derniereHauteur) } }
  }
  private var derniereHauteur: Float = 1

  @objc var orbite: [NSNumber] = [] {
    didSet { if orbite != oldValue && !ecritureGroupee { placerOeil() } }
  }

  @objc var levee: NSNumber = 1 {
    didSet { if levee != oldValue && !ecritureGroupee { lever() } }
  }

  @objc var solY: NSNumber = 0 {
    didSet { if solY != oldValue && !ecritureGroupee { lever() } }
  }

  /*
    LA HAUTEUR ET SON PIVOT SE POSENT ENSEMBLE — relevé du patron (31/12/2026) :
    « à la fin d'une transition 2D vers 3D, on voit une coupure rapide ». Posés
    l'un après l'autre, le nouveau pivot partait avec l'ANCIENNE hauteur : le
    logement déplié retombait à plat au sol, puis se relevait.
  */
  private var ecritureGroupee = false
  private func noterLaLevee(_ k: NSNumber, _ y: NSNumber) {
    ecritureGroupee = true
    solY = y
    levee = k
    ecritureGroupee = false
  }

  @objc var meubles: [NSNumber] {
    get { [] }
    set { if Self.recevoir(newValue, dans: &fMeubles) { rebatir(.meubles) } }
  }

  /// Les vraies images du relevé (chemins des orthophotos), dans l'ordre.
  @objc var textures: [NSString] = [] {
    didSet { if textures != oldValue { rebatir(.images) } }
  }

  /// Les faces habillées d'une vraie image : 16 nombres par triangle.
  @objc var texturees: [NSNumber] {
    get { [] }
    set { if Self.recevoir(newValue, dans: &fTexturees) { rebatir(.images) } }
  }

  /*
    LA CLÉ DE LA VUE — pour que la caméra lui parvienne SANS PASSER PAR LES
    PROPRIÉTÉS. Relevé du patron : « la visite est bug encore plus qu'avant
    pour le déplacement ».

    La vue est un composant de l'ancienne architecture, monté par la couche
    de compatibilité de React Native : à CHAQUE propriété changée, elle
    reconvertit et recompare TOUTES les autres — maillage, sols, meubles,
    des dizaines de milliers de nombres — sur le fil principal, celui-là
    même qui dessine. La caméra changeant soixante fois par seconde, la marche
    payait soixante fois par seconde le poids de tout le logement ; et depuis
    que les meubles sont de vrais modèles, ce poids a décuplé.

    La caméra passe donc par `RoomScanVisiteRegie`, qui retrouve la vue par
    cette clé et lui pose ses six nombres, rien d'autre.
  */
  private static let registre = NSMapTable<NSString, RoomScanVisite>.strongToWeakObjects()

  @objc var cle: String = "" {
    didSet {
      if !oldValue.isEmpty { RoomScanVisite.registre.removeObject(forKey: oldValue as NSString) }
      guard !cle.isEmpty else { return }
      RoomScanVisite.registre.setObject(self, forKey: cle as NSString)
      /*
        CE QUI EST ARRIVÉ AVANT LA VUE. La régie peut poser une caméra avant
        que la vue ne soit montée — elles empruntent deux chemins vers le fil
        principal. La valeur attend sa vue, et s'applique au tour suivant,
        APRÈS les propriétés de montage, qui sont plus anciennes qu'elle.
      */
      let cle = self.cle
      DispatchQueue.main.async { [weak self] in
        guard let self, self.cle == cle else { return }
        RoomScanVisite.appliquerEnAttente(cle, a: self)
      }
    }
  }

  static func parCle(_ cle: String) -> RoomScanVisite? {
    registre.object(forKey: cle as NSString)
  }

  /** Ce que la régie a posé pour une clé dont la vue n'était pas encore là. */
  private static var camerasEnAttente: [String: [NSNumber]] = [:]
  private static var orbitesEnAttente: [String: [NSNumber]] = [:]
  private static var leveesEnAttente: [String: (NSNumber, NSNumber)] = [:]

  static func attendre(_ cle: String, camera: [NSNumber]) { camerasEnAttente[cle] = camera }
  static func attendre(_ cle: String, orbite: [NSNumber]) { orbitesEnAttente[cle] = orbite }
  static func attendre(_ cle: String, levee: NSNumber, solY: NSNumber) {
    leveesEnAttente[cle] = (levee, solY)
  }

  /*
    UN OBJET TENU AVANT LA VUE L'ATTEND AUSSI. Un mur touché dans « Décorer » depuis le
    plan, juste après une idée posée : la maquette se monte neuve, et la main arrivait
    avant elle. L'ordre se perdait sans un mot, `meubles` arrivait sans lui, et le
    tableau n'était nulle part (superviseur, 02/01/2027).
  */
  private static var gestesEnAttente: (cle: String, gestes: [(RoomScanVisite) -> Void])?

  /// Tout de suite si la vue est là ; sinon à son arrivée, dans l'ordre. Un seul mur à la fois : une clé neuve chasse l'ancienne.
  static func quandElleEstLa(_ cle: String, _ geste: @escaping (RoomScanVisite) -> Void) {
    if gestesEnAttente?.cle == cle {
      gestesEnAttente?.gestes.append(geste)
    } else if let vue = parCle(cle) {
      geste(vue)
    } else {
      gestesEnAttente = (cle, [geste])
    }
  }

  private static func appliquerEnAttente(_ cle: String, a vue: RoomScanVisite) {
    if let c = camerasEnAttente.removeValue(forKey: cle) { vue.poserCamera(c) }
    if let o = orbitesEnAttente.removeValue(forKey: cle) { vue.poserOrbite(o) }
    if let l = leveesEnAttente.removeValue(forKey: cle) { vue.poserLevee(l.0, solY: l.1) }
    if let g = gestesEnAttente, g.cle == cle {
      gestesEnAttente = nil
      for geste in g.gestes { geste(vue) }
    }
  }

  /*
    UNE VALEUR POSÉE EFFACE CELLE QUI ATTENDAIT. Le montage est long : la valeur
    fraîche peut arriver juste avant qu'il ne rende la main, et l'ancienne, restée en
    attente, la recouvrait au tour suivant. Capture de l'iPhone du 30/12/2026 : la
    maquette arrivait plus petite que le plan, et le noir de ses murs à côté du sien.
  */
  /** La caméra de la visite, posée directement : voir `cle`. */
  func poserCamera(_ valeurs: [NSNumber]) {
    Self.camerasEnAttente.removeValue(forKey: cle)
    camera = valeurs
  }

  /** La caméra de la maquette en orbite, posée directement : voir `cle`. */
  func poserOrbite(_ valeurs: [NSNumber]) {
    Self.orbitesEnAttente.removeValue(forKey: cle)
    // Pendant une course, `orbite` date d'avant elle : égale ou non, on la pose.
    let enCourse = laisserLOeil()
    orbite = valeurs
    if enCourse { placerOeil() }
  }

  /** La levée de la maquette au retour d'un scan, posée directement. */
  func poserLevee(_ k: NSNumber, solY y: NSNumber) {
    Self.leveesEnAttente.removeValue(forKey: cle)
    arreterLaCourse()
    let change = levee != k || solY != y
    noterLaLevee(k, y)
    if change { lever() }
  }

  // ------------------------------------------------------------- lumière

  /*
    LE JOUR DE LA VUE — l'éclairage de base d'une pièce, celui d'avant les
    lampes de la visite (relevé du patron : « rends l'éclairage qu'on avait
    de base d'une pièce »). Une ambiance franche, un jour qui vient d'en haut
    et d'un côté, un contre-jour plus faible de l'autre : fixes, ils ne
    dépendent d'aucune lampe. La maquette garde le sien : vue de dessus,
    l'arase des murs et les sols saturaient avec les réglages de la visite.
  */
  static let JOUR_VISITE: (ambiance: CGFloat, jour: CGFloat, contre: CGFloat) = (620, 420, 200)
  /// Un soleil bas d'un côté, une ambiance retenue : c'est l'écart des deux qui fait le relief.
  static let JOUR_MAQUETTE: (ambiance: CGFloat, jour: CGFloat, contre: CGFloat) = (480, 420, 0)
  /// Chacun des quatre jours du ciel.
  static let CIEL_MAQUETTE: CGFloat = 118

  /// Un jour venu de cet azimut (0 : le bas du plan), à cette hauteur, en degrés.
  private static func direction(azimut: Float, hauteur: Float) -> simd_quatf {
    let tour = simd_quatf(angle: azimut * Float.pi / 180, axis: SIMD3<Float>(0, 1, 0))
    let pente = simd_quatf(angle: -hauteur * Float.pi / 180, axis: SIMD3<Float>(1, 0, 0))
    return tour * pente
  }

  private func reglerLeJour() {
    // Le soir, la maquette est cuite comme la visite : ni soleil, ni ciel, ni leurs cinq cartes d'ombre.
    let maquette = orbite.count >= 10 && !soirAffiche
    let j = maquette ? Self.JOUR_MAQUETTE : Self.JOUR_VISITE
    ambiante.intensity = j.ambiance
    jour.intensity = j.jour
    contre.intensity = j.contre
    ambiante.color = maquette ? UIColor(red: 1, green: 0.98, blue: 0.95, alpha: 1) : .white
    jour.color = maquette ? UIColor(red: 1, green: 0.968, blue: 0.92, alpha: 1) : .white
    // L'ombre portée appartient à la maquette : la visite garde sa lumière égale.
    jour.castsShadow = maquette
    if maquette {
      noeudDuJour.simdOrientation = Self.direction(azimut: -125, hauteur: 55)
    } else {
      noeudDuJour.eulerAngles = SCNVector3(x: -Float.pi / 3.2, y: Float.pi / 5, z: 0)
    }
    for n in ciel { n.isHidden = !maquette }
    for n in gSols.childNodes where n.name == Self.NOEUD_POSE { n.isHidden = !maquette }
    placerLesJours()
    reveiller(0.6)
  }

  /*
    LES JOURS SE CALENT SUR LE LOGEMENT. Laissé à lui-même, SceneKit taille la
    carte d'ombre sur ce que l'œil voit : elle changerait à chaque angle, et les
    bords des ombres trembleraient sous le doigt. Chaque jour cadre la maison
    entière, une fois pour toutes ; seul le bâti qui change le recale.
  */
  private func placerLesJours() {
    guard orbite.count >= 10 else { return }
    // Les murs seuls : l'ombre peinte autour de la maison ne compte pas dans le cadre.
    var bas = SCNVector3(x: Float.infinity, y: Float.infinity, z: Float.infinity)
    var haut = SCNVector3(x: -Float.infinity, y: -Float.infinity, z: -Float.infinity)
    for n in gBati.childNodes {
      let (a, b) = n.boundingBox
      bas = SCNVector3(x: min(bas.x, a.x), y: min(bas.y, a.y), z: min(bas.z, a.z))
      haut = SCNVector3(x: max(haut.x, b.x), y: max(haut.y, b.y), z: max(haut.z, b.z))
    }
    let centre = SCNVector3(x: (bas.x + haut.x) / 2, y: (bas.y + haut.y) / 2, z: (bas.z + haut.z) / 2)
    let dx = haut.x - bas.x, dy = haut.y - bas.y, dz = haut.z - bas.z
    let rayon = sqrtf(dx * dx + dy * dy + dz * dz) / 2
    guard rayon.isFinite, rayon > 0.2, rayon < 200 else { return }
    let recul = rayon + 4
    for noeud in [noeudDuJour] + ciel {
      guard let l = noeud.light else { continue }
      let front = noeud.simdWorldFront
      noeud.position = SCNVector3(
        x: centre.x - front.x * recul, y: centre.y - front.y * recul, z: centre.z - front.z * recul)
      l.automaticallyAdjustsShadowProjection = false
      l.orthographicScale = CGFloat(rayon)
      l.zNear = 0.5
      l.zFar = CGFloat(recul + rayon + 1)
      l.maximumShadowDistance = 1000
    }
  }

  /*
    LA COULEUR D'UN MEUBLE NE DÉPASSE PAS SA TEINTE — relevé du patron : « la
    lumière sur les meubles est toujours trop élevée, tout devient blanc ;
    ils doivent gagner au plus 10 % de leur couleur de base ». Quelle que
    soit la lumière qui l'atteint — jour, environnement —, un meuble
    ne peut plus devenir plus clair que sa teinte relevée majorée de 15 %
    (la marge du jour sur une face bien éclairée), plus sa propre émission
    (l'appareillage). Un tissu beige reste beige en plein jour.
  */
  private static let nuanceurPlafondDesMeubles = """
    #pragma body
    _output.color.rgb = min(_output.color.rgb, _surface.diffuse.rgb * 1.15 + _surface.emission.rgb);
    """

  /*
    CE QUE VOIT UN REFLET (01/01/2027, « un vrai rendu pour se projeter ») : la pièce,
    calculée sur place, sans image ni second rendu. Un sol, des murs et leur plinthe, un
    plafond, une fenêtre à croisée, chacun à sa vraie hauteur : on part du point qui brille,
    on suit le renvoi jusqu'à un mur à 2,60 m, et l'on regarde à quelle hauteur il tombe.
    Le reflet glisse donc quand on marche, comme dans une vraie vitre. `rugueux` le floute ;
    `eclat` dit de combien la fenêtre perce. Le banc web porte les mêmes lignes (`PIECE`,
    tools/essai-web/doublures/rendu-visite.js) : on les change ensemble.
  */
  private static let pieceVue = """
    float3 versOeil = normalize(_surface.view);
    float3 normaleVue = normalize(_surface.normal);
    float3 lieu = (scn_frame.inverseViewTransform * float4(_surface.position, 1.0)).xyz;
    float3 renvoi = normalize((scn_frame.inverseViewTransform * float4(reflect(-versOeil, normaleVue), 0.0)).xyz);
    float plat = max(length(renvoi.xz), 0.05);
    float2 cap = renvoi.xz / plat;
    float haut = lieu.y + renvoi.y * 2.6 / plat;
    float flou = 0.02 + 2.2 * rugueux * rugueux;
    float pan = smoothstep(-0.02 - flou, 0.02 + flou, abs(cap.x) - abs(cap.y));
    float3 piece = mix(float3(0.42, 0.37, 0.32), float3(0.78, 0.76, 0.72) * mix(0.90, 1.0, pan), smoothstep(-flou, flou, haut));
    piece = mix(piece, float3(0.93, 0.92, 0.90), smoothstep(2.5 - flou, 2.5 + flou, haut));
    piece += 0.14 * (1.0 - smoothstep(0.02, 0.10, rugueux)) * smoothstep(-0.01, 0.01, haut) * (1.0 - smoothstep(0.07, 0.09, haut));
    float ecart = abs(dot(cap, float2(-0.82, 0.57))) * 2.6;
    float baie = (1.0 - smoothstep(0.62 - flou, 0.62 + flou, ecart)) * smoothstep(0.95 - flou, 0.95 + flou, haut) * (1.0 - smoothstep(2.1 - flou, 2.1 + flou, haut));
    baie *= mix(smoothstep(0.02, 0.05, ecart), 1.0, clamp(flou * 8.0, 0.0, 1.0));
    piece += baie * eclat;
    """

  /// UN MIROIR DONT ON NE CONNAÎT PAS LA PIÈCE (la maquette, un jour qui n'a pas cuit) : un sol, des murs, un
  /// plafond, et aucune fenêtre, qui n'existerait pas. Dans la visite, il montre la sienne (`montrerSaPiece`).
  private static let nuanceurMiroir = """
    #pragma body
    float rugueux = 0.0;
    float eclat = 0.0;
    \(pieceVue)
    piece *= 0.86 + 0.14 * smoothstep(0.0, 1.9, haut);
    _output.color.rgb = min(float3(1.0), piece * float3(0.90, 0.93, 0.93));
    """

  /*
    L'ÉPAULE DU BLANC. Le plafond de couleur coupait net : deux plis d'une couette, le
    dessus et le chant d'un plateau butaient tous sur le même ton, et la forme se perdait.
    Passé huit dixièmes de la teinte, la clarté monte de moins en moins, sans jamais
    franchir les 15 % voulus par le patron : chaque pan garde son ton.
  */
  private static let epaule = """
    float3 poids = float3(0.30, 0.59, 0.11);
    float part = dot(_output.color.rgb, poids) / max(dot(_surface.diffuse.rgb, poids), 0.001);
    if (part > 0.8) _output.color.rgb *= (0.8 + 0.35 * (1.0 - exp(-(part - 0.8) / 0.35))) / part;
    """

  /*
    CE QUI EST LISSE LUIT : plan de travail, laque, céramique, plaque, porte de four, écran.
    Presque rien de face, davantage de biais, comme un vernis ; un mat (rugosité au-dessus
    de 0,7) n'a rien. Un blanc en prend moitié moins : il ne doit pas éblouir.
  */
  private static let lustre = """
    float rugueux = _surface.roughness;
    float poli = clamp(1.25 - 1.8 * rugueux, 0.0, 1.0);
    if (poli > 0.0) {
      float eclat = 2.4;
      \(pieceVue)
      float vernis = 0.022 + (1.0 - rugueux) * 0.34 * pow(1.0 - clamp(dot(normaleVue, versOeil), 0.0, 1.0), 5.0);
      float clarte = dot(_surface.diffuse.rgb, float3(0.30, 0.59, 0.11));
      _output.color.rgb = mix(_output.color.rgb, piece, vernis * poli * (1.0 - 0.55 * clarte));
    }
    """
  private static let nuanceurLustre = """
    #pragma body
    \(epaule)
    \(lustre)
    """

  /*
    UN COUSSIN A UN DESSUS, UN DEVANT ET UN CÔTÉ. Le canapé se lisait comme un bloc :
    le tissu perd de sa clarté sur ce qui ne regarde pas le ciel, et ses deux flancs ne
    prennent pas le même jour. Au bord des coussins, le poil du tissu accroche un filet de
    clarté : c'est ce qui dit « étoffe » sans la moindre trame. Le plafond des 15 % demeure.
    Un rideau (`voile`, modeles3d : rugosité 1) laisse passer le jour : il ne grise pas.
  */
  private static let nuanceurTissu = """
    #pragma body
    float3 normaleTissu = normalize((scn_frame.inverseViewTransform * float4(_surface.normal, 0.0)).xyz);
    _output.color.rgb *= 0.81 + 0.15 * normaleTissu.y + 0.09 * dot(normaleTissu.xz, float2(0.57, 0.82));
    \(epaule)
    float bord = 1.0 - clamp(dot(normalize(_surface.normal), normalize(_surface.view)), 0.0, 1.0);
    _output.color.rgb += _surface.diffuse.rgb * 0.16 * bord * bord * bord;
    _output.color.rgb = min(_output.color.rgb, _surface.diffuse.rgb * 1.15);
    float voile = step(0.985, _surface.roughness);
    _output.color.rgb = mix(_output.color.rgb, _surface.diffuse.rgb * 1.02, 0.72 * voile);
    """

  /// Une étoffe posée au sol, et la tache de soleil qui la traverse (voir `soleilVuDeDessus`).
  private static let nuanceurTapis = nuanceurTissu.replacingOccurrences(
    of: "#pragma body", with: """
      #pragma arguments
      texture2d<float, access::sample> soleil;
      float4 cadre;
      #pragma body
      """) + """

    float3 lieuTapis = (scn_frame.inverseViewTransform * float4(_surface.position, 1.0)).xyz;
    constexpr sampler lecture(coord::normalized, filter::linear, address::clamp_to_edge);
    float touche = soleil.sample(lecture, (lieuTapis.xz - cadre.xy) * cadre.zw).r * step(0.8, normaleTissu.y);
    _output.color.rgb += _surface.diffuse.rgb * float3(1.0, 0.93, 0.80) * (0.60 * smoothstep(0.25, 0.75, touche));
    """

  /*
    UNE PORTE BLANCHE EST BLANCHE COMME LA PLINTHE. Son jour est déjà dans sa
    teinte (`jourDesSommets`), comme celui des murs ; les lampes fixes, faibles
    sur une face debout, la grisaient une seconde fois. Elles n'y gardent qu'un
    tiers de leur poids : assez pour le relief d'un cadre, sans jamais
    dépasser la teinte. Le lustre vient par-dessus : une laque, une vasque luisent un peu.
  */
  private static let nuanceurMenuiserie = """
    #pragma body
    _output.color.rgb = min(mix(_surface.diffuse.rgb, _output.color.rgb, 0.35), _surface.diffuse.rgb);
    \(lustre)
    """

  /*
    UN MÉTAL MONTRE LA PIÈCE OÙ IL EST. L'environnement à 0,2 ne lui renvoyait qu'un
    gris uni : robinets, hotte et poignées se lisaient comme du plastique. Ce qui dit
    « métal », c'est le contraste : plafond clair, murs, sol sombre, et la tache d'une
    fenêtre. Cette pièce-là tient en quatre lignes de calcul, sur les seuls pixels du
    métal : ni lampe, ni image. Un métal brossé la voit floue, un chrome la voit nette.
    Le jour du sommet reste dans la teinte : dans un coin sombre, le reflet s'éteint.
    Un brossé ne monte pas plus haut que sa teinte et un tiers (voir `RENDU`, modeles3d.ts).
  */
  private static let nuanceurMetal = """
    #pragma body
    float3 versOeil = normalize(_surface.view);
    float3 renvoi = reflect(-versOeil, normalize(_surface.normal));
    renvoi = normalize((scn_frame.inverseViewTransform * float4(renvoi, 0.0)).xyz);
    float flou = mix(0.05, 0.55, _surface.roughness);
    float mur = smoothstep(-0.10 - flou, -0.10 + flou, renvoi.y);
    float plafond = smoothstep(0.55 - flou, 0.55 + flou, renvoi.y);
    float cote = abs(dot(renvoi.xz, float2(0.57, 0.82)));
    float fenetre = smoothstep(0.80 - flou, 0.80 + flou, cote) * smoothstep(-0.85, -0.30, renvoi.y) * (1.0 - plafond);
    float3 piece = mix(mix(float3(0.30, 0.27, 0.24), float3(0.62, 0.61, 0.60), mur), float3(1.0, 0.99, 0.97), plafond);
    piece += fenetre * float3(0.62, 0.64, 0.66);
    float brosse = step(_surface.metalness, 0.5);
    float3 reflete = _surface.diffuse.rgb * piece * mix(1.0, 1.25, brosse);
    _output.color.rgb = mix(_output.color.rgb, reflete, mix(0.90, 0.70, brosse));
    _output.color.rgb = min(_output.color.rgb, mix(float3(1.0), _surface.diffuse.rgb * 1.33, brosse));
    """

  /// Le soir, les reflets peints d'avance baissent avec la pièce, et leur fenêtre s'éteint (`leSoir`, banc web).
  private static func leSoir(_ code: String, _ soir: Bool) -> String {
    guard soir else { return code }
    return code
      .replacingOccurrences(of: "float eclat = 2.4;", with: "float eclat = 0.0;")
      .replacingOccurrences(of: "float vernis = 0.022", with: "piece *= 0.45; float vernis = 0.022")
      .replacingOccurrences(of: "piece += fenetre * float3(0.62, 0.64, 0.66);", with: "piece *= 0.55;")
      .replacingOccurrences(of: "ciel += 1.5 *", with: "ciel *= 0.35; ciel += 0.0 *")
      // Une vitre, la nuit, est noire : le voile clair du jour la rendait grise (banc natif, 02/01/2027).
      .replacingOccurrences(of: "float3 verre = float3(0.80, 0.88, 0.87);", with: "float3 verre = float3(0.06, 0.08, 0.13);")
      .replacingOccurrences(of: "float3 reflet = float3(0.95, 0.96, 0.97);", with: "float3 reflet = float3(0.26, 0.24, 0.22);")
  }

  /// Le parquet et le carrelage, dessinés une fois par matière et par teinte.
  /// UN CACHE QUI REND LA MÉMOIRE — relevé « bug-3d » : le dictionnaire
  /// gardait chaque teinte essayée au nuancier, sans fin. Comme `imagesLues` :
  /// seize mégaoctets d'images au plus, et le système reprend le reste.
  private static let imagesDesSols: NSCache<NSString, UIImage> = {
    let c = NSCache<NSString, UIImage>()
    c.totalCostLimit = 32 << 20
    return c
  }()

  /*
    CHAQUE FAMILLE A SON NŒUD, ET NE SE REBÂTIT QUE SI ELLE CHANGE. Tout
    changement — le voile basculé, les images arrivées, une lampe de plus —
    défaisait le logement entier et le renvoyait à la carte graphique. Les
    murs, les sols, les images et les meubles ont chacun leur nœud ; seul
    celui qui a changé se refait.
  */
  private struct Sale: OptionSet {
    let rawValue: Int
    static let bati = Sale(rawValue: 1)
    static let sols = Sale(rawValue: 2)
    static let images = Sale(rawValue: 4)
    static let meubles = Sale(rawValue: 8)
    static let tout: Sale = [.bati, .sols, .images, .meubles]
  }
  private var sale: Sale = []
  private let gBati = SCNNode()
  private let gSols = SCNNode()
  private let gImages = SCNNode()
  private let gMeubles = SCNNode()
  /// Les objets tenus à part, un nœud chacun (voir `tenir`).
  private let gTenus = SCNNode()
  /// Les façades : leur nœud, leur matière pleine, et la même en voile (voir `appliquerVoile`).
  private var noeudEcorche: SCNNode?
  private var matiereEcorche: SCNMaterial?
  private var matiereVoilee: SCNMaterial?

  /**
   * LE LISERÉ DES MEUBLES — relevé du patron : « les meubles blancs sont trop
   * blancs et se fondent dans le sol blanc sans texture ; donne-leur un
   * aspect différent, comme un léger contour sur leurs formes ».
   *
   * La « coque inversée » des dessins au trait : chaque meuble est redessiné
   * une seconde fois, gonflé le long de ses normales et vu par l'intérieur
   * (seules ses faces arrière se peignent). Là où le meuble se découpe sur le
   * sol ou sur un mur, cette coque dépasse d'un cheveu : un liseré sombre
   * tout autour de la forme, coussins arrondis compris.
   *
   * Son épaisseur se recalcule à chaque mouvement de caméra pour rester
   * d'un point à l'écran, quel que soit le zoom.
   */
  private var epaisseurContour: Float = 0.006
  /*
    UNE SEULE MATIÈRE POUR TOUS LES LISERÉS. Elles étaient toutes identiques,
    une par meuble — et pendant un pincement de la maquette, l'épaisseur se
    réécrivait dans chacune, à chaque image. Une matière, une écriture.
  */
  private lazy var matiereContour: SCNMaterial = Self.fabriquerContour(epaisseur: self.epaisseurContour)

  override init(frame: CGRect) {
    super.init(frame: frame)
    // La vue ne reçoit jamais le doigt : la manette et le regard sont au
    // JavaScript, par-dessus.
    isUserInteractionEnabled = false
    vue.isUserInteractionEnabled = false
    // La scène n'est donnée à dessiner qu'une fois le logement dedans : voir `Phase`.
    vue.backgroundColor = couleur(fond) ?? .white
    vue.antialiasingMode = .multisampling4X
    vue.preferredFramesPerSecond = 60
    /*
      DEUX PIXELS PAR POINT, PAS TROIS. Sur un écran « 3× », la visite
      rendait 2,25 fois plus de pixels qu'à 2× — en plein écran, soixante
      fois par seconde, anticrénelage 4× compris. Dans une scène 3D lissée,
      la différence ne se voit pas ; la carte graphique, la batterie et la
      chaleur, si.
    */
    vue.contentScaleFactor = min(2, UIScreen.main.scale)
    vue.autoenablesDefaultLighting = false
    vue.allowsCameraControl = false
    vue.delegate = self
    addSubview(vue)

    // L'ŒIL. L'ouverture est VERTICALE, comme celle que le JavaScript
    // calcule depuis la largeur de l'écran ; le près est à cinq
    // centimètres, pour qu'un mur frôlé ne se troue pas.
    let cam = SCNCamera()
    cam.zNear = 0.05
    cam.categoryBitMask = ~RoomScanVisite.HORS_DE_L_OEIL
    cam.zFar = 120
    cam.fieldOfView = 60
    cam.projectionDirection = .vertical
    cam.wantsHDR = false
    /*
      PLUS D'OCCLUSION AMBIANTE — relevé du patron : « dans la visite 3D, il
      y a des ombres bizarres au-dessus et en dessous de chaque mur ».
      L'occlusion « en espace écran » assombrit ce qui est proche en
      profondeur à l'écran : le pied et la tête de chaque mur, contre le sol
      et le plafond, en bandes sales qui bougeaient avec la caméra — et elle
      coûtait une passe de rendu à chaque image. Les meubles se lisent déjà
      par leur liseré et leur ombre de contact ; les angles, par la lumière.
    */
    cam.screenSpaceAmbientOcclusionIntensity = 0
    oeil.camera = cam
    scene.rootNode.addChildNode(oeil)

    // LA LUMIÈRE : une ambiance franche, un jour qui vient d'en haut et
    // d'un côté, un contre-jour plus faible de l'autre — assez pour que
    // deux murs d'une même teinte se distinguent à l'angle.
    ambiante.type = .ambient
    ambiante.intensity = RoomScanVisite.JOUR_VISITE.ambiance
    ambiante.color = UIColor.white
    let noeudAmbiant = SCNNode()
    noeudAmbiant.light = ambiante
    scene.rootNode.addChildNode(noeudAmbiant)

    /*
      DES MEUBLES QUI GARDENT LEUR COULEUR — premier diagnostic du patron :
      « lumière trop forte sur les meubles, ça les rend blancs ». Les meubles
      sont en matière PHYSIQUE : en plus de l'ambiance, du jour et du
      contre-jour, ils recevaient un environnement fort (0,7, un ciel blanc
      au-dessus) qui poussait un tissu clair au blanc. L'environnement ne
      sert plus qu'à donner un reflet au chrome (0,2, plus bas).

      PAS DE SECONDE AMBIANCE « POUR LES MEUBLES » — tentée, et retirée :
      SceneKit n'applique pas le masque de catégorie à une lumière AMBIANTE.
      La seconde s'ajoutait donc à la première sur TOUT (≈ 1 060 au lieu de
      640) : la maquette sortait d'un blanc uni, murs, sols et meubles
      confondus avec le fond (relevé du patron, captures à l'appui). Une seule
      ambiance, pour tout.
    */

    jour.type = .directional
    jour.intensity = RoomScanVisite.JOUR_VISITE.jour
    jour.castsShadow = false
    // L'ombre du soleil de la maquette : nette au pied d'un mur, fondue plus loin.
    jour.shadowMode = .forward
    jour.shadowColor = UIColor.black
    jour.shadowMapSize = CGSize(width: 2048, height: 2048)
    jour.shadowSampleCount = 16
    jour.shadowRadius = 4
    jour.shadowBias = 1
    let noeudJour = noeudDuJour
    noeudJour.light = jour
    // Un peu plus de côté qu'à midi : deux murs qui se touchent n'ont plus la
    // même clarté, et la face avant d'un meuble reçoit sa part de jour.
    noeudJour.eulerAngles = SCNVector3(x: -Float.pi / 3.2, y: Float.pi / 5, z: 0)
    scene.rootNode.addChildNode(noeudJour)

    contre.type = .directional
    contre.intensity = RoomScanVisite.JOUR_VISITE.contre
    contre.castsShadow = false
    let noeudContre = SCNNode()
    noeudContre.light = contre
    noeudContre.eulerAngles = SCNVector3(x: -Float.pi / 3.5, y: Float.pi / 5 + Float.pi, z: 0)
    scene.rootNode.addChildNode(noeudContre)

    for k in 0..<4 {
      let l = SCNLight()
      l.type = .directional
      l.intensity = Self.CIEL_MAQUETTE
      l.color = UIColor(red: 1, green: 0.992, blue: 0.97, alpha: 1)
      l.castsShadow = true
      l.shadowMode = .forward
      l.shadowColor = UIColor.black
      l.shadowMapSize = CGSize(width: 1024, height: 1024)
      l.shadowSampleCount = 8
      l.shadowRadius = 9
      l.shadowBias = 1
      let n = SCNNode()
      n.light = l
      n.simdOrientation = Self.direction(azimut: -80 - 90 * Float(k), hauteur: 46)
      n.isHidden = true
      ciel.append(n)
      scene.rootNode.addChildNode(n)
    }

    scene.rootNode.addChildNode(bati)
    for g in [gBati, gSols, gImages, gMeubles, gTenus] { bati.addChildNode(g) }

    // L'ENVIRONNEMENT des matériaux physiques : un ciel clair au-dessus, un
    // sol chaud dessous. Sans lui, un chrome ne reflète rien et paraît noir.
    // Il n'éclaire que les meubles : le bâti reste en Lambert.
    scene.lightingEnvironment.contents = RoomScanVisite.imageDEnvironnement()
    scene.lightingEnvironment.intensity = 0.2

    reglerLaCadence()
    NotificationCenter.default.addObserver(
      self, selector: #selector(laChaleurChange),
      name: ProcessInfo.thermalStateDidChangeNotification, object: nil)
  }

  required init?(coder: NSCoder) { nil }

  /*
    UN TÉLÉPHONE QUI CHAUFFE REND TRENTE IMAGES PAR SECONDE, PAS SOIXANTE : moitié
    moins de travail, la même image. Sinon le système ralentit la puce lui-même, et
    la vue saccade. L'avis arrive de n'importe quel fil : il passe au principal.
  */
  @objc private func laChaleurChange() {
    DispatchQueue.main.async { [weak self] in self?.reglerLaCadence() }
  }

  private func reglerLaCadence() {
    let etat = ProcessInfo.processInfo.thermalState
    let voulue = etat == .serious || etat == .critical ? 30 : 60
    if vue.preferredFramesPerSecond != voulue { vue.preferredFramesPerSecond = voulue }
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    // À l'abri, elle garde sa taille.
    guard vue.superview === self else { return }
    let change = vue.frame.size != bounds.size
    vue.frame = bounds
    if change { reveiller() }
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    journal.noter(window == nil ? "hors fenetre" : "en fenetre")
    if window != nil { reveiller() }
  }

  /*
    LA PREMIÈRE IMAGE SE PRÉPARE À L'ABRI. Bouger ou retirer de l'écran une vue
    que la carte graphique prépare fige tout jusqu'à ce qu'elle ait fini : 6 à 8 s
    mesurées en quittant le plan, sur l'iPhone simulé (31/12/2026). Tant que ça
    dure, la vue 3D vit donc derrière l'écran, invisible, à sa taille : on peut s'en
    aller, elle ne bouge pas. Prête, elle prend sa place, ou s'efface.
  */
  private var abri: UIView?
  /// Celles qui se préparent : l'écran parti, plus personne d'autre ne les tient.
  private static var alAbri: [RoomScanVisite] = []
  private static var quandRienNeSePrepare: [() -> Void] = []

  /// Tout de suite, ou dès que plus aucune vue ne se prépare (fil principal).
  static func quandLaCarteEstLibre(_ faire: @escaping () -> Void) {
    if alAbri.isEmpty { faire() } else { quandRienNeSePrepare.append(faire) }
  }

  private func mettreALAbri(_ ici: UIWindow) {
    let a = UIView(frame: vue.bounds)
    a.alpha = 0.01
    a.clipsToBounds = true
    a.isUserInteractionEnabled = false
    a.accessibilityElementsHidden = true
    ici.insertSubview(a, at: 0)
    a.addSubview(vue)
    abri = a
    Self.alAbri.append(self)
  }

  private func sortirDeLAbri() {
    guard let a = abri else { return }
    abri = nil
    if window == nil { vue.isPlaying = false }
    addSubview(vue)
    vue.frame = bounds
    a.removeFromSuperview()
    Self.alAbri.removeAll { $0 === self }
    guard Self.alAbri.isEmpty else { return }
    let suite = Self.quandRienNeSePrepare
    Self.quandRienNeSePrepare = []
    for faire in suite { faire() }
  }

  /*
    LA PREMIÈRE IMAGE, MÊME SANS GESTE — vu sur les captures du simulateur :
    la maquette restait blanche à l'ouverture de la 3D, et n'apparaissait
    qu'au premier glissement. La scène était posée avant que la vue n'ait sa
    taille et sa fenêtre ; rendue à la demande, elle attendait un
    changement. Une demi-seconde de rendu continu à chaque mise en place, puis
    on rend la main au rendu à la demande.
  */
  /*
    ET CHAQUE CHANGEMENT RÉVEILLE LE RENDU — revue I5 : la demi-seconde ne
    couvrait que la mise en place. Un logement meublé se bâtit en plus de
    temps que ça, et la caméra en trois quarts arrive par la régie après le
    montage : l'un et l'autre tombaient hors de la fenêtre, la vue restait
    sur l'image d'avant (blanche, ou de face) jusqu'au premier glissement.
    Le bâti, la caméra et la levée réveillent donc le rendu à leur tour, et
    le réveil se PROLONGE au lieu d'être coupé par le minuteur du précédent.
  */
  private var finDuReveil = DispatchTime.now()
  private var sommeilPrevu = false

  private func reveiller(_ duree: Double = 0.6) {
    // Sans scène, rien à dessiner ; et l'affichage tourne même hors de l'écran.
    if phase != .vide, !(phase == .prepare && vue.isPlaying) {
      vue.isPlaying = true
      vue.setNeedsDisplay()
    }
    let fin = DispatchTime.now() + duree
    if fin > finDuReveil { finDuReveil = fin }
    guard !sommeilPrevu else { return }
    sommeilPrevu = true
    planifierSommeil()
  }

  private func planifierSommeil() {
    DispatchQueue.main.asyncAfter(deadline: finDuReveil) { [weak self] in
      guard let self = self else { return }
      // Tant que la première image se prépare, on ne touche à rien.
      if self.phase == .prepare { self.finDuReveil = DispatchTime.now() + 0.3 }
      if DispatchTime.now() < self.finDuReveil {
        self.planifierSommeil()
        return
      }
      self.sommeilPrevu = false
      self.vue.isPlaying = false
    }
  }

  /*
    LA PREMIÈRE IMAGE, ANNONCÉE — pour que l'écran retire sa silhouette
    d'attente au moment où la maquette est réellement à l'écran, ni avant
    (un trou blanc), ni après (une attente pour rien).
  */
  @objc var onPremiereImage: RCTDirectEventBlock?
  /*
    PAS L'IMAGE EN COURS — film du 31/12/2026, plan ouvert puis « 3D » aussitôt :
    une image déjà commencée, encore sans la maison, passait pour la première. Le
    plan s'effaçait, la carte graphique découvrait les matières (cinq secondes sur
    le simulateur), et la maison revenait d'un coup. Il faut donc deux images
    COMMENCÉES après l'accrochage : la première a tout préparé, la seconde prouve
    que la suite est prête à bouger.

    Zéro : rien à guetter. Touché sous `verrouDeCourse`, par les deux fils.
  */
  private var imagesAGuetter = 0
  private var imageCommencee = false
  /// Une image a commencé depuis l'accrochage de la maison.
  private var dessinParti = true
  private var premiereAnnoncee = false

  func renderer(_ renderer: SCNSceneRenderer, didRenderScene scene: SCNScene, atTime time: TimeInterval) {
    verrouDeCourse.lock()
    let arrivee = course.flatMap { $0.arrivee ? $0.numero : nil }
    let compte = imageCommencee && imagesAGuetter > 0
    if compte { imagesAGuetter -= 1 }
    imageCommencee = false
    let reste = imagesAGuetter
    verrouDeCourse.unlock()
    journal.noter(String(format: "image %.4f ", bati.presentation.scale.y) + cle)
    if let n = arrivee { DispatchQueue.main.async { [weak self] in self?.finirLaCourse(n) } }
    guard compte else { return }
    DispatchQueue.main.async { [weak self] in
      guard let self = self, !self.premiereAnnoncee else { return }
      guard reste == 0 else {
        self.reveiller(0.2)
        return
      }
      self.premiereAnnoncee = true
      self.liberer()
      self.journal.noter("prete \(self.cle)")
      self.onPremiereImage?([:])
    }
  }

  /*
    PENDANT QUE LA CARTE GRAPHIQUE DÉCOUVRE LES MATIÈRES, ON NE TOUCHE PAS À LA
    SCÈNE. La première image les compile toutes, et SceneKit tient la scène fermée
    tout ce temps ; la moindre écriture du fil de l'interface (une caméra reposée)
    attendait derrière, et l'écran entier avec elle. Mesuré sur l'iPhone simulé, le
    plan sous le doigt pendant que la maquette se préparait dessous : 1 à 12 s
    figées. Ce qui arrive pendant la préparation attend donc la seconde image ; et
    la scène n'est donnée à dessiner qu'une fois le logement dedans, pour qu'il n'y
    ait qu'une préparation.
  */
  private enum Phase { case vide, prepare, libre }
  /// Fil principal seulement, comme `enAttente`.
  private var phase = Phase.vide
  private var enAttente: [(quoi: String, faire: () -> Void)] = []

  /// Tout de suite, sauf pendant la préparation : alors ensuite, et la dernière seulement.
  private func quandLibre(_ quoi: String, _ faire: @escaping () -> Void) {
    guard phase == .prepare else {
      faire()
      return
    }
    enAttente.removeAll { $0.quoi == quoi }
    enAttente.append((quoi, faire))
  }

  private func liberer() {
    phase = .libre
    vue.occupee = false
    let suite = enAttente
    enAttente = []
    for e in suite { e.faire() }
    sortirDeLAbri()
  }

  // ------------------------------------------------------------ couleurs

  /** Une couleur écrite « #RRGGBB ». `none` et l'illisible rendent `nil`. */
  private func couleur(_ texte: String) -> UIColor? {
    guard texte.hasPrefix("#"), texte.count == 7 else { return nil }
    var v: UInt64 = 0
    Scanner(string: String(texte.dropFirst())).scanHexInt64(&v)
    return UIColor(
      red: CGFloat((v & 0xFF0000) >> 16) / 255,
      green: CGFloat((v & 0x00FF00) >> 8) / 255,
      blue: CGFloat(v & 0x0000FF) / 255,
      alpha: 1)
  }

  /** `a` tiré vers `b` d'une fraction `t`. */
  private static func melange(_ a: UIColor, _ b: UIColor, _ t: CGFloat) -> UIColor {
    var r1: CGFloat = 0, g1: CGFloat = 0, b1: CGFloat = 0, a1: CGFloat = 0
    var r2: CGFloat = 0, g2: CGFloat = 0, b2: CGFloat = 0, a2: CGFloat = 0
    a.getRed(&r1, green: &g1, blue: &b1, alpha: &a1)
    b.getRed(&r2, green: &g2, blue: &b2, alpha: &a2)
    let k = max(0, min(1, t))
    return UIColor(
      red: r1 + (r2 - r1) * k,
      green: g1 + (g2 - g1) * k,
      blue: b1 + (b2 - b1) * k,
      alpha: 1)
  }

  // ------------------------------------------------------------- caméra

  private func placerOeil() { quandLibre("oeil") { [weak self] in self?.placerOeilIci() } }

  private func placerOeilIci() {
    if orbite.count >= 10 {
      placerOrbite()
      return
    }
    oeil.camera?.usesOrthographicProjection = false
    regleLeMode(maquette: false)
    regleLeContour(0.003)
    guard camera.count >= 6 else { return }
    let x = camera[0].floatValue
    let y = camera[1].floatValue
    let z = camera[2].floatValue
    let lacet = camera[3].floatValue
    let tangage = camera[4].floatValue
    let ouverture = camera[5].doubleValue
    guard x.isFinite, y.isFinite, z.isFinite, lacet.isFinite, tangage.isFinite,
      ouverture.isFinite, ouverture > 1, ouverture < 179
    else { return }
    // Le même repère que `povBase` côté JavaScript : lacet 0 regarde +z,
    // π/2 regarde +x ; le tangage positif lève les yeux.
    let cp = cosf(tangage)
    let sp = sinf(tangage)
    let avant = SCNVector3(x: sinf(lacet) * cp, y: sp, z: cosf(lacet) * cp)
    SCNTransaction.begin()
    SCNTransaction.animationDuration = 0
    SCNTransaction.disableActions = true
    oeil.position = SCNVector3(x: x, y: y, z: z)
    oeil.look(
      at: SCNVector3(x: x + avant.x, y: y + avant.y, z: z + avant.z),
      up: SCNVector3(x: 0, y: 1, z: 0),
      localFront: SCNVector3(x: 0, y: 0, z: -1))
    oeil.camera?.fieldOfView = CGFloat(ouverture)
    SCNTransaction.commit()
  }

  /**
   * LA CAMÉRA DE LA MAQUETTE — orthographique, comme la projection des cotes
   * posées par-dessus en JavaScript. L'œil se pose sur l'axe, loin, et
   * regarde la cible ; « haut » reste le haut de l'écran. La demi-hauteur
   * visible fait l'échelle : c'est elle qui zoome.
   */
  private func placerOrbite() {
    let o = orbite.map { $0.floatValue }
    guard o.count >= 10, o.allSatisfy({ $0.isFinite }), o[9] > 0.01 else { return }
    SCNTransaction.begin()
    SCNTransaction.animationDuration = 0
    SCNTransaction.disableActions = true
    viser(o)
    /*
      LA LUMIÈRE DE LA MAQUETTE. Vue de dessus, l'arase des murs et les sols
      reçoivent le jour de face : avec les réglages de la visite, ils
      saturaient en blanc, et le sable du sol ne se distinguait plus du blanc
      cassé des murs. On rend au dessus SA couleur, et les flancs gardent
      assez d'écart pour qu'un angle se lise.
    */
    regleLeMode(maquette: true)
    reglerLeVoile(o[4])
    SCNTransaction.commit()
    /*
      UNE IMAGE PAR ANGLE REÇU. « Décorer » fait tourner la pièce vingt fois
      par seconde ; le réveil tenait la carte graphique à soixante, et
      redessinait trois fois la même image. Tant que la première n'est pas
      annoncée, le réveil reste : sans lui, la maquette s'ouvrait blanche.
    */
    if premiereAnnoncee { vue.setNeedsDisplay() } else { reveiller(0.2) }
    regleLeContourPour(o)
  }

  /// Quatre cinquièmes de point d'écran, en mètres, au zoom de cette image.
  private func regleLeContourPour(_ o: [Float]) {
    regleLeContour(o[9] * 2 / Float(max(1, bounds.height)) * 0.8)
  }

  /// L'œil de l'orbite, et lui seul : appelé aussi par le fil du rendu, pendant le passage.
  private func viser(_ o: [Float]) {
    let cible = SCNVector3(x: o[0], y: o[1], z: o[2])
    let vers = SCNVector3(x: o[3], y: o[4], z: o[5])
    let haut = SCNVector3(x: o[6], y: o[7], z: o[8])
    // Assez loin pour que tout le logement soit devant l'œil, quel que soit
    // l'angle ; la profondeur visible suit.
    // Le onzième nombre est le recul de l'œil d'une vraie perspective ; absent
    // ou nul, la vue reste orthographique.
    let perspective = o.count >= 11 && o[10] > 1
    let recul: Float = perspective ? o[10] : 80
    if let cam = oeil.camera {
      cam.usesOrthographicProjection = !perspective
      cam.orthographicScale = Double(o[9])
      if perspective {
        cam.projectionDirection = .vertical
        cam.fieldOfView = CGFloat(2 * atanf(o[9] / recul) * 180 / Float.pi)
      }
      cam.zNear = perspective ? Double(max(0.5, recul * 0.35)) : 1
      cam.zFar = Double(recul * 2)
      // Les creux viennent des ombres du ciel, pas de l'occlusion d'écran (voir `init`).
      cam.screenSpaceAmbientOcclusionIntensity = 0
    }
    oeil.position = SCNVector3(
      x: cible.x + vers.x * recul, y: cible.y + vers.y * recul, z: cible.z + vers.z * recul)
    oeil.look(at: cible, up: haut, localFront: SCNVector3(x: 0, y: 0, z: -1))
  }

  /**
   * LA LEVÉE — le logement monte de son sol, au retour d'un scan. Le sol ne
   * bouge pas : tout ce qui est dessus s'écrase vers lui, puis se relève.
   * C'est exactement ce que fait la projection des cotes par-dessus.
   */
  private func lever() { quandLibre("levee") { [weak self] in self?.leverIci() } }

  private func leverIci() {
    SCNTransaction.begin()
    SCNTransaction.animationDuration = 0
    SCNTransaction.disableActions = true
    hausser(levee.floatValue, pivot: solY.floatValue)
    SCNTransaction.commit()
    reveiller(0.2)
  }

  /// Le logement écrasé vers `pivot` d'une part `k` : lui seul, sur le fil qui appelle.
  private func hausser(_ valeur: Float, pivot: Float) {
    let k = max(0.001, min(1, valeur))
    bati.scale = SCNVector3(x: 1, y: k, z: 1)
    bati.position = SCNVector3(x: 0, y: pivot * (1 - k), z: 0)
  }

  /*
    LE PLAN DEVIENT MAQUETTE, ET LA MAQUETTE REDEVIENT PLAN — demandes du patron
    (30 et 31/12/2026) : le logement se déplie sous le noir du plan, « de manière
    fluide », sans rien qui disparaisse à l'arrivée.

    Une COURSE : le chemin arrive d'un bloc (une levée et une orbite par pose,
    voir `ui/passageMaquette`), et le fil du rendu le parcourt, une pose par image
    dessinée. L'écran a beau se redessiner au même moment, rien ne l'attend. La
    dernière image dessinée, il le dit : personne ne chronomètre à côté.

    `repart` : le doigt a changé d'avis en route. On part de ce qui est à l'écran,
    et l'écart avec le chemin reçu se résorbe en avançant : aucun saut.
  */
  private struct Course {
    let numero: Int
    let duree: Double
    let poses: [Float]
    let kDe: Float
    let kVers: Float
    let pivot: Float
    /// Ce qui sépare l'œil du début du chemin, au départ.
    let ecart: [Float]
    /// Faux dès qu'un doigt tourne la maquette : l'œil est à lui.
    var meneLOeil = true
    var avance: Double = 0
    var derniere: TimeInterval?
    var arrivee = false
    let fini: (Bool) -> Void

    static let TAILLE = 12
    private var rangs: Int { poses.count / Self.TAILLE }

    /// La levée et l'orbite à `t`, de 0 à 1.
    func etat(_ t: Double) -> (k: Float, orbite: [Float]) {
      let f = Float(max(0, min(1, t))) * Float(rangs - 1)
      let i = min(max(0, rangs - 2), Int(f))
      let r = f - Float(i)
      let a = i * Self.TAILLE
      let b = min(rangs - 1, i + 1) * Self.TAILLE
      func entre(_ j: Int) -> Float { poses[a + j] + (poses[b + j] - poses[a + j]) * r }
      let reste = Float(1 - max(0, min(1, t)))
      var o: [Float] = []
      o.reserveCapacity(Self.TAILLE - 1)
      for j in 1..<Self.TAILLE { o.append(entre(j) + ecart[j - 1] * reste * reste) }
      return (kDe + (kVers - kDe) * entre(0), o)
    }
  }

  private let journal = JournalDuPassage.partage

  /// La course est lue et avancée par le fil du rendu, posée par le principal.
  /// JAMAIS SceneKit sous ce verrou : le rendu tient déjà le sien.
  private let verrouDeCourse = NSLock()
  private var course: Course?
  private var numeroDeCourse = 0
  /// Ce qui a été dessiné en dernier par la course : d'où l'on repart.
  private var kDessine: Float?
  private var orbiteDessinee: [Float]?

  func passer(
    poses: [Float], kVers: Float, pivot: Float, duree: Double, repart: Bool, fini: @escaping (Bool) -> Void
  ) {
    let n = Course.TAILLE
    guard poses.count >= n, poses.count % n == 0, poses.allSatisfy({ $0.isFinite }), kVers.isFinite,
      pivot.isFinite, duree.isFinite
    else {
      fini(false)
      return
    }
    journal.noter("passer \(kVers)")
    // Avant de lire où l'on est : la course d'avant ne bouge plus.
    arreterLaCourse()
    verrouDeCourse.lock()
    let ici = (k: kDessine ?? levee.floatValue, orbite: orbiteDessinee ?? orbite.map { $0.floatValue })
    let debut = Array(poses[1..<n])
    let ecart = repart && ici.orbite.count >= n - 1
      ? zip(ici.orbite, debut).map { $0 - $1 } : [Float](repeating: 0, count: n - 1)
    numeroDeCourse += 1
    let numero = numeroDeCourse
    course = Course(
      numero: numero, duree: max(0, duree), poses: poses,
      kDe: repart ? ici.k : 1 - kVers, kVers: kVers, pivot: pivot, ecart: ecart, fini: fini)
    verrouDeCourse.unlock()
    // Le mode (lumières, matières) se règle ici : le rendu ne touche que l'œil et la hauteur.
    regleLeMode(maquette: true)
    reveiller(max(0, duree) + 0.5)
    // Vue sans fenêtre, app en arrière-plan : aucune image ne viendra dire la fin.
    DispatchQueue.main.asyncAfter(deadline: .now() + max(0, duree) + 1.5) { [weak self] in
      self?.finirLaCourse(numero)
    }
  }

  func renderer(_ renderer: SCNSceneRenderer, updateAtTime time: TimeInterval) {
    verrouDeCourse.lock()
    imageCommencee = true
    if !dessinParti {
      dessinParti = true
      journal.noter("depart \(cle)")
    }
    guard var c = course, !c.arrivee else {
      verrouDeCourse.unlock()
      return
    }
    // La première image est le départ. Une image en retard ne saute pas la suite du mouvement.
    if let d = c.derniere, c.duree > 0 { c.avance += min(0.1, max(0, time - d)) / c.duree }
    if c.duree <= 0 { c.avance = 1 }
    c.derniere = time
    c.arrivee = c.avance >= 1
    let etat = c.etat(c.avance)
    course = c
    kDessine = etat.k
    if c.meneLOeil { orbiteDessinee = etat.orbite }
    verrouDeCourse.unlock()

    hausser(etat.k, pivot: c.pivot)
    guard c.meneLOeil else { return }
    viser(etat.orbite)
    // Le voile des façades et le liseré appartiennent au fil principal.
    DispatchQueue.main.async { [weak self] in
      self?.reglerLeVoile(etat.orbite[4])
      self?.regleLeContourPour(etat.orbite)
    }
  }

  /// La dernière image est dessinée (ou ne viendra pas) : l'état final s'écrit, puis on le dit.
  private func finirLaCourse(_ numero: Int) {
    verrouDeCourse.lock()
    guard let c = course, c.numero == numero else {
      verrouDeCourse.unlock()
      return
    }
    course = nil
    kDessine = nil
    orbiteDessinee = nil
    verrouDeCourse.unlock()
    noterLaLevee(NSNumber(value: c.kVers), NSNumber(value: c.pivot))
    if c.meneLOeil {
      ecritureGroupee = true
      orbite = c.etat(1).orbite.map { NSNumber(value: $0) }
      ecritureGroupee = false
    }
    if !c.arrivee {
      lever()
      placerOeil()
      reposerBientot()
    }
    journal.noter("fini \(c.kVers) \(c.arrivee ? "dessinee" : "secours")")
    c.fini(true)
  }

  /// Une pose directe reprend la main : la course s'arrête où elle est.
  private func arreterLaCourse() {
    verrouDeCourse.lock()
    let c = course
    course = nil
    let k = kDessine
    let o = orbiteDessinee
    verrouDeCourse.unlock()
    guard let c = c else { return }
    if let k = k { noterLaLevee(NSNumber(value: k), NSNumber(value: c.pivot)) }
    if c.meneLOeil, let o = o {
      ecritureGroupee = true
      orbite = o.map { NSNumber(value: $0) }
      ecritureGroupee = false
    }
    verrouDeCourse.lock()
    kDessine = nil
    orbiteDessinee = nil
    verrouDeCourse.unlock()
    reposerBientot()
    c.fini(false)
  }

  /// Un doigt tourne la maquette pendant qu'elle se lève : l'œil est à lui, les murs finissent.
  private func laisserLOeil() -> Bool {
    verrouDeCourse.lock()
    let menait = course?.meneLOeil == true
    course?.meneLOeil = false
    orbiteDessinee = nil
    verrouDeCourse.unlock()
    if menait { reposerBientot() }
    return menait
  }

  /// Le rendu a pu poser une dernière image juste après nous : l'état voulu repasse derrière lui.
  private func reposerBientot() {
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) { [weak self] in
      guard let self = self else { return }
      self.verrouDeCourse.lock()
      let hauteurLibre = self.course == nil
      let oeilLibre = self.course?.meneLOeil != true
      self.verrouDeCourse.unlock()
      if hauteurLibre { self.lever() }
      if oeilLibre { self.placerOeil() }
    }
  }

  // --------------------------------------------------------------- bâti

  /*
    UNE RECONSTRUCTION PAR PASSAGE, PAS PAR PROPRIÉTÉ. Au montage, la vue
    reçoit ses tableaux un par un — maillage, sols, orientés, écorché — et
    chacun relançait la construction de tout le bâti. On la reporte au tour
    suivant de la boucle principale : quatre propriétés, une construction.
  */
  private var rebatirPrevu = false

  private func rebatir(_ s: Sale = .tout) {
    sale.formUnion(s)
    guard !rebatirPrevu else { return }
    rebatirPrevu = true
    DispatchQueue.main.async { [weak self] in
      guard let self = self else { return }
      self.rebatirPrevu = false
      self.rebatirMaintenant()
    }
  }

  private static func vider(_ n: SCNNode) {
    for enfant in n.childNodes { enfant.removeFromParentNode() }
  }

  /*
    LE LOGEMENT SE BÂTIT HORS DU FIL DE L'INTERFACE — relevé des testeurs
    (« entrée en visite et pont natif lourds ») : « sur un plan très meublé,
    1,6 million de nombres traversent ensuite le pont vers SceneKit, avec la
    construction de la géométrie sur le fil principal : l'interface gèle
    visiblement ». Les géométries — sommets, normales, coques des liserés,
    images des sols et des murs — se fabriquent désormais sur une file de
    fond ; le fil principal ne fait plus qu'accrocher les nœuds finis, et
    garde l'ancien logement à l'écran pendant que le nouveau se bâtit.

    - CE QUE LA FILE LIT EST COPIÉ AVANT DE PARTIR (`Commande`) : les
      tableaux — des valeurs : une propriété réécrite pendant la
      construction ne touche pas la copie —, les chemins des images et le
      rendu. Les fabriques sont statiques : elles ne peuvent rien lire
      d'autre de la vue.
    - LES DEUX MATIÈRES PARTAGÉES NE PASSENT PAS LA FRONTIÈRE : le liseré
      (réécrit à chaque pincement de la maquette) et le diffuseur éteint
      (une propriété paresseuse, qui ne s'initialise pas sans risque depuis
      deux fils). La file nomme les nœuds qui les portent ; le fil principal
      les leur pose en accrochant.
    - LA FILE NE TIENT JAMAIS LA VUE. Elle ne reçoit qu'une référence
      faible, qu'elle ne lit pas : seul le fil principal la lit, au moment
      d'accrocher. Une vue fermée en pleine construction n'est donc jamais
      libérée depuis la file — UIKit ne le supporte pas.
    - UNE SEULE FILE, EN SÉRIE, POUR TOUTES LES VUES : les caches statiques
      qu'elle touche (`ombres`) ne voient jamais deux fils à la fois.
    - UNE RECONSTRUCTION PLUS RÉCENTE ANNULE LA PRÉCÉDENTE : elle prend un
      numéro neuf ; l'ancienne s'arrête à la famille suivante, ou se jette à
      l'arrivée. Ses familles ne se perdent pas : la nouvelle les reprend
      (`enChantier`), avec les tableaux du moment.
    - LA PREMIÈRE IMAGE ne s'annonce qu'une fois le bâti ACCROCHÉ : avant,
      la silhouette d'attente se retirerait sur une scène vide.
  */
  private static let chantier = DispatchQueue(label: "echoplan.visite.chantier", qos: .userInitiated)

  /// Le numéro de la dernière reconstruction demandée — lu aussi par la file, d'où le verrou.
  private final class Numero {
    private let verrou = NSLock()
    private var valeur = 0

    func suivant() -> Int {
      verrou.lock()
      defer { verrou.unlock() }
      valeur += 1
      return valeur
    }

    func estToujours(_ n: Int) -> Bool {
      verrou.lock()
      defer { verrou.unlock() }
      return valeur == n
    }
  }

  private let numero = Numero()
  /// Les familles parties à la file et pas encore accrochées (fil principal seulement).
  private var enChantier: Sale = []

  /// Ce que la file reçoit : des copies, jamais la vue.
  private struct Commande {
    let numero: Int
    let sale: Sale
    let maillage: [Float]
    let aretes: [Float]
    let orientes: [Float]
    let ecorche: [Float]
    let legers: [Float]
    let sols: [Float]
    let meubles: [Float]
    let texturees: [Float]
    let baies: [Float]
    let foyers: [Float]
    let emprises: [Float]
    let jardin: Bool
    let soir: Bool
    let textures: [String]
    let choix: Rendu
    /// Les objets tenus à part, absents de `meubles`.
    let hors: Set<String>
    /// Le rang du dernier ordre reçu au départ : ce qu'on a pris en main depuis n'est pas à rendre.
    let rang: Int
    /// Encore à plat sous le plan : personne ne la regarde, l'ombre peinte vient avec le reste.
    let endormie: Bool
  }

  /// Les nœuds qui attendent une matière partagée, posée à l'accrochage.
  private static let NOEUD_LISERE = "lisere"
  /// L'ombre peinte autour de la maison — lue aussi par l'export en réalité augmentée, qui l'écarte.
  static let NOEUD_POSE = "ombre-du-logement"
  /// Les doubles sans couleur qui portent l'ombre, murs et meubles (voir `porteurDOmbre`) — écartés aussi de l'export.
  static let NOEUD_OMBRES = "porteur-d-ombre"
  /// Ce que l'œil ne dessine pas et que les cartes d'ombre voient : aucun triangle de plus dans l'image.
  private static let HORS_DE_L_OEIL = 1 << 5

  /// Ce qu'elle rend : des nœuds finis, par famille — `nil`, famille non rebâtie.
  private struct Ouvrage {
    var bati: [SCNNode]?
    var matieresDuBati: [SCNMaterial] = []
    var ecorche: SCNMaterial?
    var voilee: SCNMaterial?
    var noeudEcorche: SCNNode?
    var sols: [SCNNode]?
    var pose: SCNNode?
    var images: [SCNNode]?
    var meubles: [SCNNode]?
    /// Ceux que `meubles` ne contient pas.
    var hors: Set<String> = []
    var rang = 0
    var dehors: UIImage?
    var soir = false
  }

  private func rebatirMaintenant() {
    // Le jour cuit lie murs, sols et meubles : l'un change, l'ombre des trois est à refaire.
    let cuites: Sale = [.bati, .sols, .meubles]
    if !fBaies.isEmpty || soir, !sale.isDisjoint(with: cuites) { sale.formUnion(cuites) }
    // Ce qui est encore sur le chantier repart avec : la commande précédente sera jetée.
    let s = sale.union(enChantier)
    sale = []
    guard !s.isEmpty else { return }
    enChantier = s
    let compteur = numero
    let commande = Commande(
      numero: compteur.suivant(), sale: s,
      maillage: fMaillage, aretes: fAretes, orientes: fOrientes, ecorche: fEcorche, legers: fLegers,
      sols: fSols, meubles: fMeubles, texturees: fTexturees, baies: fBaies, foyers: fFoyers, emprises: fEmprises,
      jardin: jardin, soir: soir,
      textures: textures.map { $0 as String },
      choix: choix, hors: Set(hors.map { $0 as String }), rang: ordreDesPlaces, endormie: levee.floatValue < 0.01)
    journal.noter("commandee \(cle)")
    // Une boîte faible, capturée telle quelle : la file ne la lit jamais (voir plus haut).
    weak var vue = self
    // Le type nommé en toutes lettres : rien, dans ce qui part, ne renvoie à la vue.
    RoomScanVisite.chantier.async {
      // Déjà remplacée avant d'avoir commencé : rien à bâtir.
      guard compteur.estToujours(commande.numero) else { return }
      var ouvrage = RoomScanVisite.construire(commande, numero: compteur)
      if commande.endormie, ouvrage?.sols != nil { ouvrage?.pose = RoomScanVisite.noeudDeLaPose(commande.sols) }
      DispatchQueue.main.async {
        vue?.accrocher(ouvrage, numero: commande.numero)
      }
      // L'ombre peinte autour de la maison suit : la maquette ne l'attend pas.
      guard ouvrage?.sols != nil, !commande.endormie else { return }
      let pose = RoomScanVisite.noeudDeLaPose(commande.sols)
      DispatchQueue.main.async {
        vue?.accrocherLaPose(pose, numero: commande.numero)
      }
    }
  }

  /** La construction, sur la file de fond : rien qu'à partir de la commande. */
  private static func construire(_ c: Commande, numero: Numero) -> Ouvrage? {
    // Un fil sans boucle d'événements : la transaction se ferme à la main.
    SCNTransaction.begin()
    SCNTransaction.disableActions = true
    defer { SCNTransaction.commit() }
    var o = Ouvrage()
    var cuit: JourCuit?
    if !c.baies.isEmpty || c.soir, c.sale.contains(.bati) {
      // La maquette du soir se cuit entière ; la visite n'a que `maillage`.
      cuit = cuireLeJour(
        maillage: c.maillage + c.orientes + c.ecorche + c.legers, sols: c.sols, meubles: c.meubles,
        baies: c.baies, foyers: c.foyers, emprises: c.emprises, soir: c.soir,
        encore: { numero.estToujours(c.numero) })
      guard numero.estToujours(c.numero) else { return nil }
      if cuit != nil {
        if c.soir { o.dehors = c.jardin ? imageDuJardinLeSoir : imageDuDehorsLeSoir }
        else { o.dehors = c.jardin ? imageDuJardin : imageDuDehors }
      }
    }
    /// Le soir, chaque morceau de la maquette lit l'image cuite ; sinon il garde sa matière éclairée.
    let duSoir: JourCuit? = c.soir ? cuit : nil
    o.soir = duSoir != nil
    if c.sale.contains(.bati) {
      var noeuds: [SCNNode] = []
      if let j = cuit {
        noeuds.append(contentsOf: noeudsDuBati(c.maillage, jour: j))
      } else if let g = geometrie(c.maillage, deuxFaces: true) {
        o.matieresDuBati.append(contentsOf: g.materials)
        noeuds.append(SCNNode(geometry: g))
      }
      if let a = noeudDesAretes(c.aretes) {
        // Les angles se lisent à leur ombre : un trait de plume y faisait un dessin.
        if cuit != nil { a.geometry?.firstMaterial?.transparency = 0.08 }
        noeuds.append(a)
      }
      if let j = duSoir {
        var depuis: Int = c.maillage.count / 12
        if let n = noeudDuSoir(c.orientes, depuis: depuis, jour: j, deuxFaces: false) { noeuds.append(n) }
        depuis += c.orientes.count / 12
        if let n = noeudDuSoir(c.ecorche, depuis: depuis, jour: j, deuxFaces: false) {
          n.renderingOrder = 10
          noeuds.append(n)
          o.noeudEcorche = n
          o.ecorche = n.geometry?.firstMaterial
          o.voilee = voileDuSoir(j)
        }
        depuis += c.ecorche.count / 12
        if let n = noeudDuSoir(c.legers, depuis: depuis, jour: j, deuxFaces: true) { noeuds.append(n) }
      }
      if duSoir == nil, let g = geometrie(c.orientes, deuxFaces: false) {
        o.matieresDuBati.append(contentsOf: g.materials)
        noeuds.append(SCNNode(geometry: g))
      }
      if duSoir == nil, let g = geometrie(c.ecorche, deuxFaces: false) {
        o.matieresDuBati.append(contentsOf: g.materials)
        o.ecorche = g.firstMaterial
        let n = SCNNode(geometry: g)
        // Peint après le reste : un voile se pose sur ce qu'il voile.
        n.renderingOrder = 10
        noeuds.append(n)
        o.noeudEcorche = n
        o.voilee = matiereEnVoile(g.firstMaterial)
        if let temoin = temoinDuVoile(c.ecorche, matiere: o.voilee) { noeuds.append(temoin) }
      }
      // La maquette seule : la visite n'a pas d'ombre portée.
      if duSoir == nil, !c.ecorche.isEmpty, let ombre = noeudDesOmbres(c.maillage + c.orientes + c.ecorche) {
        for n in noeuds { n.castsShadow = false }
        noeuds.append(ombre)
      }
      if duSoir == nil, let g = geometrie(c.legers, deuxFaces: true) {
        o.matieresDuBati.append(contentsOf: g.materials)
        let n = SCNNode(geometry: g)
        n.castsShadow = false
        noeuds.append(n)
      }
      o.bati = noeuds
    }
    // Entre deux familles : une commande plus récente rend celle-ci inutile.
    guard numero.estToujours(c.numero) else { return nil }
    if c.sale.contains(.sols) {
      if let j = cuit {
        o.sols = noeudsDesSols(c.sols, choix: c.choix, jour: j)
      } else {
        o.sols = noeudsDesSols(c.sols, choix: c.choix)
      }
    }
    guard numero.estToujours(c.numero) else { return nil }
    if c.sale.contains(.images) {
      o.images = noeudsTextures(c.texturees, textures: c.textures)
    }
    guard numero.estToujours(c.numero) else { return nil }
    if c.sale.contains(.meubles) {
      o.meubles = noeudsDesMeubles(cuit?.meubles ?? c.meubles, ambres: cuit?.ambres ?? [], soleil: cuit?.soleil, choix: c.choix, ombrePortee: c.baies.isEmpty && duSoir == nil, jour: cuit)
      o.hors = c.hors
      o.rang = c.rang
    }
    return o
  }

  /** L'accrochage, sur le fil principal : la seule étape qui touche la scène affichée. */
  private func accrocher(_ ouvrage: Ouvrage?, numero n: Int) {
    quandLibre("logement") { [weak self] in self?.accrocherIci(ouvrage, numero: n) }
  }

  private func accrocherIci(_ ouvrage: Ouvrage?, numero n: Int) {
    // Une reconstruction plus récente est partie : elle contient celle-ci.
    guard let o = ouvrage, numero.estToujours(n) else { return }
    /*
      D'ABORD L'ABRI, LA SCÈNE AU TOUR SUIVANT. Entrer dans la fenêtre attend l'image
      en cours ; la scène donnée avant, le dessin partait parfois entre les deux et
      l'écran attendait toute la compilation (4 passages sur 10, jusqu'à 48 s, piles
      du 01/01/2027). Sans scène, la vue s'installe sans attendre personne.
    */
    if phase == .vide, abri == nil, !(o.bati ?? []).isEmpty, !vue.bounds.isEmpty, let ici = vue.window {
      vue.layoutIfNeeded()
      vue.removeFromSuperview()
      mettreALAbri(ici)
      DispatchQueue.main.async { [weak self] in self?.accrocherIci(ouvrage, numero: n) }
      return
    }
    enChantier = []
    journal.noter("accrochee \(cle)")
    if let d = o.dehors {
      leDehors = d
      poserLeDehors()
    }
    if let noeuds = o.bati {
      if soirAffiche != o.soir {
        soirAffiche = o.soir
        reglerLeJour()
      }
      Self.vider(gBati)
      // La clarté du mode de CET instant : il a pu changer pendant la construction.
      matieresDuBati = o.matieresDuBati
      for m in matieresDuBati {
        m.setValue(NSNumber(value: Float(clarteDesMurs)), forKey: "clarte")
        m.setValue(NSNumber(value: Float(clarteDesFlancs)), forKey: "clarteFlancs")
      }
      matiereEcorche = o.ecorche
      matiereVoilee = o.voilee
      noeudEcorche = o.noeudEcorche
      appliquerVoile()
      for noeud in noeuds { gBati.addChildNode(noeud) }
    }
    if let noeuds = o.sols {
      // L'ombre peinte d'avant reste jusqu'à la nouvelle : une teinte de sol ne la fait pas clignoter.
      for ancien in gSols.childNodes where ancien.name != Self.NOEUD_POSE { ancien.removeFromParentNode() }
      for noeud in noeuds { gSols.addChildNode(noeud) }
      if let pose = o.pose {
        for ancienne in gSols.childNodes where ancienne.name == Self.NOEUD_POSE { ancienne.removeFromParentNode() }
        pose.isHidden = modePose != true || soirAffiche
        gSols.addChildNode(pose)
      }
      solsPoses = n
    }
    if let noeuds = o.images {
      Self.vider(gImages)
      for noeud in noeuds { gImages.addChildNode(noeud) }
    }
    if let noeuds = o.meubles {
      Self.vider(gMeubles)
      for noeud in noeuds {
        // Les matières partagées, posées ici : la file ne les a jamais touchées.
        if noeud.name == Self.NOEUD_LISERE { noeud.geometry?.materials = [matiereContour] }
        gMeubles.addChildNode(noeud)
      }
      rendreLesTenus(hors: o.hors, rang: o.rang)
    }
    placerLesJours()
    if !premiereAnnoncee && !gBati.childNodes.isEmpty {
      verrouDeCourse.lock()
      imagesAGuetter = 2
      // Celle qui est en route a commencé sans la maison.
      imageCommencee = false
      dessinParti = false
      verrouDeCourse.unlock()
    }
    guard phase == .vide else {
      reveiller()
      return
    }
    /*
      LA SCÈNE EN DERNIER, et plus rien ensuite : tout est écrit avant que le dessin
      ne parte, et il ne part qu'ici.
    */
    SCNTransaction.flush()
    phase = gBati.childNodes.isEmpty ? .libre : .prepare
    vue.occupee = phase == .prepare
    vue.scene = scene
    vue.pointOfView = oeil
    reveiller()
    SCNTransaction.flush()
  }

  /// Le numéro de la commande dont les sols sont à l'écran : l'ombre peinte doit être la leur.
  private var solsPoses = 0

  /** L'ombre peinte autour de la maison, un instant après elle (fil principal). */
  private func accrocherLaPose(_ pose: SCNNode?, numero n: Int) {
    quandLibre("ombre peinte") { [weak self] in self?.accrocherLaPoseIci(pose, numero: n) }
  }

  private func accrocherLaPoseIci(_ pose: SCNNode?, numero n: Int) {
    guard solsPoses == n else { return }
    let premiere = !gSols.childNodes.contains { $0.name == Self.NOEUD_POSE }
    for ancienne in gSols.childNodes where ancienne.name == Self.NOEUD_POSE { ancienne.removeFromParentNode() }
    if let pose = pose {
      pose.isHidden = modePose != true || soirAffiche
      gSols.addChildNode(pose)
      // Elle suit la maquette de peu : arrivée sous les yeux, elle paraît en fondu, pas d'un coup.
      if premiere {
        SCNTransaction.begin()
        SCNTransaction.animationDuration = 0
        pose.opacity = 0
        SCNTransaction.commit()
        SCNTransaction.begin()
        SCNTransaction.animationDuration = 0.25
        pose.opacity = 1
        SCNTransaction.commit()
      }
    }
    reveiller(0.4)
  }

  /*
    L'ÉCORCHÉ, CALCULÉ AU PIXEL. Une face extérieure de mur qui nous fait face
    masque la pièce : elle se voile, jusqu'à quinze pour cent, de quoi garder
    la trace du mur. Vue de champ, elle reste pleine. La normale est dans le
    repère de l'œil : sa composante z dit à quel point la face nous regarde —
    le même nombre que le JavaScript appelait « vers ».
  */
  /*
    DES MURS PLEINS, VUS D'EN HAUT — les images de référence du patron : la
    façade reste un mur, et l'on voit les pièces par-dessus. Le voile ne revient
    que si l'on descend près du sol, là où un mur plein cacherait tout.
  */
  private static let nuanceurVoile = """
    #pragma arguments
    float force;
    #pragma transparent
    #pragma body
    float vers = normalize(_surface.normal).z;
    float a = 1.0 - 0.85 * force * smoothstep(0.08, 0.5, vers);
    _output.color = float4(_output.color.rgb * a, a);
    """

  private var forceDuVoile: Float = 0

  /// `hauteur` : le sinus de l'élévation de l'œil. Plein au-dessus de 38°, voilé sous 22°
  /// — sauf façades ouvertes, voilées toujours.
  private func reglerLeVoile(_ hauteur: Float) {
    derniereHauteur = hauteur
    quandLibre("voile") { [weak self] in self?.reglerLeVoileIci() }
  }

  private func reglerLeVoileIci() {
    let hauteur = derniereHauteur
    let t = facadesOuvertes ? 1 : max(0, min(1, (0.616 - hauteur) / (0.616 - 0.375)))
    let force = t * t * (3 - 2 * t)
    guard abs(force - forceDuVoile) > 0.004 || (force == 0) != (forceDuVoile == 0) else { return }
    let bascule = (force == 0) != (forceDuVoile == 0)
    forceDuVoile = force
    if bascule { appliquerVoile() } else {
      matiereVoilee?.setValue(NSNumber(value: force), forKey: "force")
    }
  }

  /*
    LE VOILE CHANGE DE MATIÈRE, IL NE RÉÉCRIT PLUS LE NUANCEUR. Changer
    `shaderModifiers` sous le doigt faisait compiler un nuanceur au moment où la
    vue passait sous 38° : un à-coup en plein geste. Les deux matières existent
    d'entrée ; un témoin d'un millimètre fait préparer la seconde à l'ouverture.
  */
  private static func matiereEnVoile(_ pleine: SCNMaterial?) -> SCNMaterial? {
    guard let m = pleine?.copy() as? SCNMaterial else { return nil }
    m.shaderModifiers = [.fragment: nuanceurVoile]
    m.setValue(NSNumber(value: Float(0)), forKey: "force")
    m.blendMode = .alpha
    m.writesToDepthBuffer = false
    return m
  }

  /*
    L'OMBRE DES MURS NE DÉPEND PLUS DE CE QU'ON VOIT D'EUX — relevé du patron
    (30/12/2026) : « lors de l'inclinaison, l'intérieur perd son ombre […] une
    impression bizarre de coupure nette ». Une façade voilée n'écrit plus la
    profondeur, et SceneKit la retirait aussi de la carte d'ombre : d'un angle à
    l'autre, il ne restait au sol que l'ombre du noir des murs. Un double des
    murs, sans couleur, porte donc l'ombre à lui seul, toujours le même. L'œil ne
    le dessine pas (`HORS_DE_L_OEIL`) : il ne cache rien à personne.
  */
  private static func noeudDesOmbres(_ v: [Float]) -> SCNNode? {
    guard let g = geometrie(v, deuxFaces: true) else { return nil }
    return porteurDOmbre(g, deuxFaces: true)
  }

  /// Un nœud sans couleur, qui ne sert qu'aux cartes d'ombre.
  private static func porteurDOmbre(_ g: SCNGeometry, deuxFaces: Bool) -> SCNNode {
    let m = SCNMaterial()
    m.lightingModel = .constant
    m.isDoubleSided = deuxFaces
    m.colorBufferWriteMask = []
    g.materials = [m]
    let n = SCNNode(geometry: g)
    n.name = NOEUD_OMBRES
    n.categoryBitMask = HORS_DE_L_OEIL
    n.castsShadow = true
    n.renderingOrder = 50
    return n
  }

  /// Un triangle d'un millimètre, au coin d'une façade et de sa couleur : dessiné, jamais vu.
  private static func temoinDuVoile(_ v: [Float], matiere: SCNMaterial?) -> SCNNode? {
    guard let matiere = matiere, v.count >= 12 else { return nil }
    let x = v[0], y = v[1], z = v[2]
    let t: [Float] = [x, y, z, x + 0.001, y, z, x, y + 0.001, z, v[9], v[10], v[11]]
    guard let g = geometrie(t, deuxFaces: false) else { return nil }
    g.materials = [matiere]
    let n = SCNNode(geometry: g)
    n.castsShadow = false
    // Cinq : l'export en réalité augmentée écarte déjà ce rang.
    n.renderingOrder = 5
    return n
  }

  /// Pose ou retire le voile de l'écorché, sans rien rebâtir ni recompiler.
  private func appliquerVoile() {
    guard let g = noeudEcorche?.geometry, let pleine = matiereEcorche, let voilee = matiereVoilee
    else { return }
    if voile && forceDuVoile > 0 {
      voilee.setValue(NSNumber(value: forceDuVoile), forKey: "force")
      g.materials = [voilee]
    } else {
      // Sans voile, la façade redevient un mur comme les autres.
      pleine.setValue(NSNumber(value: Float(clarteDesMurs)), forKey: "clarte")
      pleine.setValue(NSNumber(value: Float(clarteDesFlancs)), forKey: "clarteFlancs")
      g.materials = [pleine]
    }
  }

  // ------------------------------------------------------------- vraies images

  /**
   LES MURS ET LES SOLS EN VRAIES IMAGES — relevé du patron : « une
   reproduction à l'identique, sur le modèle 3D, de ce que l'on scanne ».

   Chaque face qu'une orthophoto couvre arrive ici plutôt que dans le
   maillage teinté : seize nombres par triangle — le rang de son image dans
   `textures`, puis trois sommets (x, y, z, u, v). Un nœud par image, une
   matière qui porte l'image ; l'image est lue une fois et gardée.

   L'image a déjà sa lumière — celle de la pièce au moment du scan : une
   part de son éclat lui revient en émission, pour qu'elle ne s'assombrisse
   pas une seconde fois sous l'éclairage de la scène.
   */
  private static func noeudsTextures(_ v: [Float], textures: [String]) -> [SCNNode] {
    let n = v.count / 16
    guard n > 0, !textures.isEmpty else { return [] }
    var parImage: [Int: [Int]] = [:]
    for t in 0..<n {
      parImage[entier(v[t * 16]), default: []].append(t)
    }
    var noeuds: [SCNNode] = []
    for (k, liste) in parImage {
      guard k >= 0, k < textures.count, let image = Self.image(textures[k]) else { continue }
      var sommets: [SCNVector3] = []
      var normales: [SCNVector3] = []
      var uvs: [CGPoint] = []
      sommets.reserveCapacity(liste.count * 3)
      normales.reserveCapacity(liste.count * 3)
      uvs.reserveCapacity(liste.count * 3)
      for t in liste {
        let b = t * 16 + 1
        var p: [SIMD3<Float>] = []
        var q: [CGPoint] = []
        for s in 0..<3 {
          let o = b + s * 5
          p.append(SIMD3<Float>(v[o], v[o + 1], v[o + 2]))
          q.append(CGPoint(x: CGFloat(v[o + 3]), y: CGFloat(v[o + 4])))
        }
        let c = simd_cross(p[1] - p[0], p[2] - p[0])
        let l = simd_length(c)
        guard l > 1e-9 else { continue }
        let nrm = c / l
        for s in 0..<3 {
          sommets.append(SCNVector3(p[s].x, p[s].y, p[s].z))
          normales.append(SCNVector3(nrm.x, nrm.y, nrm.z))
          uvs.append(q[s])
        }
      }
      guard !sommets.isEmpty else { continue }
      let indices = (0..<Int32(sommets.count)).map { $0 }
      let geometrie = SCNGeometry(
        sources: [
          SCNGeometrySource(vertices: sommets),
          SCNGeometrySource(normals: normales),
          SCNGeometrySource(textureCoordinates: uvs),
        ],
        elements: [SCNGeometryElement(indices: indices, primitiveType: .triangles)])
      let m = SCNMaterial()
      m.lightingModel = .lambert
      m.diffuse.contents = image
      m.diffuse.wrapS = .clamp
      m.diffuse.wrapT = .clamp
      m.diffuse.mipFilter = .linear
      // Un mur vu de biais garde son détail : filtrage anisotrope.
      m.diffuse.maxAnisotropy = 16
      m.diffuse.minificationFilter = .linear
      m.diffuse.magnificationFilter = .linear
      m.emission.contents = image
      m.emission.intensity = 0.35
      m.isDoubleSided = false
      geometrie.materials = [m]
      noeuds.append(SCNNode(geometry: geometrie))
    }
    return noeuds
  }

  /// Les images déjà lues : un passage de la caméra ne relit pas le disque.
  /// Soixante-quatre mégaoctets d'images décodées au plus : au-delà, le cache
  /// rend la mémoire au système au lieu de grossir sans fin.
  private static let imagesLues: NSCache<NSString, UIImage> = {
    let c = NSCache<NSString, UIImage>()
    c.totalCostLimit = 64 << 20
    return c
  }()

  /**
   L'image d'un chemin — retrouvée par son nom si l'app a été réinstallée.
   DÉCODÉE ICI, PAS À LA PREMIÈRE IMAGE : lue paresseusement, chaque JPEG se
   décodait au moment où la carte graphique le réclamait — tous ensemble, sur
   la première image de la visite, qui sautait.
   */
  static func image(_ chemin: String) -> UIImage? {
    if let deja = imagesLues.object(forKey: chemin as NSString) { return deja }
    guard let url = RoomScanExport.resolveFile(chemin),
          let src = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
    let options: [CFString: Any] = [kCGImageSourceShouldCacheImmediately: true]
    guard let cg = CGImageSourceCreateImageAtIndex(src, 0, options as CFDictionary) else { return nil }
    let image = UIImage(cgImage: cg)
    let cout: Int = cg.bytesPerRow * cg.height
    imagesLues.setObject(image, forKey: chemin as NSString, cost: cout)
    return image
  }

  // ------------------------------------------------------------- l'objet dans la main

  /*
    L'OBJET QU'ON POSE AU MUR VIT SEUL — demande du patron : « créer des étagères et
    voir le rendu en temps réel sur un mur en 3D ». Les meubles partent fondus par
    matière : en déplacer un refait tout le lot, un quart de seconde, trop pour
    suivre un doigt. Celui qu'on tient a donc son propre nœud, et le lot se refait
    sans lui pendant que la vue arrive au mur.

    - TENIR bâtit ce nœud, ou le rebâtit quand on étire l'objet : quelques centaines
      de triangles, sur la file des meubles. Une seule construction à la fois, et la
      plus récente seulement : le doigt ne fait jamais la queue.
    - BOUGER pose trois nombres, comme la caméra, sans passer par les propriétés.
    - LÂCHER ne sert qu'à retirer. Un objet posé reste ici jusqu'à ce que le lot qui
      le contient de nouveau soit accroché, dans la même image : ni trou, ni double.
      `hors` le dit, avec `meubles` : ce que ce lot-là ne contient pas. Vide, le lot
      contient tout, et plus rien n'est tenu.
  */
  private final class Tenu {
    let noeud = SCNNode()
    /// Une construction est partie ; la demande suivante attend son retour.
    var enRoute = false
    var suite: (flux: [Float], place: [Float], ordre: Int)?
    /// Le rang de la dernière place posée : un maillage plus ancien ne la reprend pas.
    var ordre = 0
    /// Le rang où on l'a pris en main, la dernière fois.
    var pris = 0
    /// Ses matières, tant que ses groupes ne changent pas : une planche étirée garde son bois.
    var signature: [Float] = []
  }
  private var tenus: [String: Tenu] = [:]
  private var ordreDesPlaces = 0

  /// Ce que `meubles` ne contient pas, parce que la vue le tient à part.
  @objc var hors: [NSString] = [] {
    didSet { if hors != oldValue { rebatir(.meubles) } }
  }

  func tenir(_ id: String, flux: [Float], place: [Float]) {
    ordreDesPlaces += 1
    let t = tenus[id] ?? Tenu()
    tenus[id] = t
    t.pris = ordreDesPlaces
    t.suite = (flux, place, ordreDesPlaces)
    batirLeTenu(id, t)
  }

  private func batirLeTenu(_ id: String, _ t: Tenu) {
    guard !t.enRoute, let s = t.suite else { return }
    t.suite = nil
    t.enRoute = true
    let choix = self.choix
    let soir = soirAffiche
    weak var vue = self
    RoomScanVisite.chantier.async {
      SCNTransaction.begin()
      SCNTransaction.disableActions = true
      let noeuds = RoomScanVisite.noeudsDesMeubles(s.flux, ambres: [], choix: choix, ombrePortee: !soir)
      // Tenu le soir, il n'a pas encore sa part de lampe : une pénombre dorée, jusqu'à ce qu'on le pose.
      if soir {
        for n in noeuds { n.geometry?.firstMaterial?.multiply.contents = UIColor(red: 0.72, green: 0.66, blue: 0.57, alpha: 1) }
      }
      SCNTransaction.commit()
      let signature = RoomScanVisite.signature(s.flux)
      DispatchQueue.main.async {
        vue?.accrocherLeTenu(id, noeuds, signature: signature, place: s.place, ordre: s.ordre)
      }
    }
  }

  /// Les en-têtes des groupes, sans leurs tailles : deux maillages qui ont les mêmes ont les mêmes matières.
  private static func signature(_ v: [Float]) -> [Float] {
    var out: [Float] = []
    var k = 0
    while k + 8 <= v.count {
      out.append(contentsOf: v[k..<(k + 6)])
      k += 8 + entier(v[k + 6]) * 8 + entier(v[k + 7])
    }
    return out
  }

  private func accrocherLeTenu(_ id: String, _ noeuds: [SCNNode], signature: [Float], place: [Float], ordre: Int) {
    guard let t = tenus[id] else { return }
    t.enRoute = false
    quandLibre("tenu \(id)") { [weak self] in
      guard let self = self, self.tenus[id] === t else { return }
      SCNTransaction.begin()
      SCNTransaction.disableActions = true
      SCNTransaction.animationDuration = 0
      let anciens = t.noeud.childNodes
      let memes = signature == t.signature && anciens.count == noeuds.count
      for (i, n) in noeuds.enumerated() {
        if n.name == Self.NOEUD_LISERE {
          n.geometry?.materials = [self.matiereContour]
        } else if memes, let m = anciens[i].geometry?.materials {
          n.geometry?.materials = m
        }
        t.noeud.addChildNode(n)
      }
      for a in anciens { a.removeFromParentNode() }
      t.signature = signature
      if ordre > t.ordre {
        t.ordre = ordre
        Self.placer(t.noeud, place)
      }
      if t.noeud.parent == nil { self.gTenus.addChildNode(t.noeud) }
      SCNTransaction.commit()
      self.journal.noter("tenu \(id)")
      self.redessiner()
    }
    batirLeTenu(id, t)
  }

  func bouger(_ id: String, place: [Float]) {
    guard let t = tenus[id] else { return }
    ordreDesPlaces += 1
    t.ordre = ordreDesPlaces
    quandLibre("place \(id)") { [weak self] in
      SCNTransaction.begin()
      SCNTransaction.disableActions = true
      SCNTransaction.animationDuration = 0
      Self.placer(t.noeud, place)
      SCNTransaction.commit()
      self?.journal.noter("bouge \(id)")
      self?.redessiner()
    }
  }

  func lacher(_ id: String) {
    guard let t = tenus.removeValue(forKey: id) else { return }
    quandLibre("lache \(id)") { [weak self] in
      t.noeud.removeFromParentNode()
      self?.redessiner()
    }
  }

  /** Ce qui cache le mur s'efface en fondu, puis revient. Effacé, il ne porte plus d'ombre non plus. */
  func estomper(_ ids: [String], opacite: CGFloat, duree: Double) {
    quandLibre("estompe \(ids.joined(separator: " "))") { [weak self] in
      guard let self = self else { return }
      let noeuds = ids.compactMap { self.tenus[$0]?.noeud }
      guard !noeuds.isEmpty else { return }
      for n in noeuds { n.isHidden = false }
      SCNTransaction.begin()
      SCNTransaction.animationDuration = duree
      SCNTransaction.completionBlock = { [weak self] in
        for n in noeuds where n.opacity < 0.01 { n.isHidden = true }
        self?.redessiner()
      }
      for n in noeuds { n.opacity = opacite }
      SCNTransaction.commit()
      self.reveiller(duree + 0.2)
    }
  }

  private static func placer(_ n: SCNNode, _ p: [Float]) {
    guard p.count >= 3, p[0].isFinite, p[1].isFinite, p[2].isFinite else { return }
    n.position = SCNVector3(x: p[0], y: p[1], z: p[2])
  }

  private func redessiner() {
    if premiereAnnoncee { vue.setNeedsDisplay() } else { reveiller(0.2) }
  }

  /**
    Un lot complet vient d'être accroché : il contient ce qu'on tenait, tel qu'on l'a laissé.
    Parti AVANT qu'on prenne un objet en main (la pièce se rebâtit encore, on touche un mur),
    il ne le reprend pas : le lot suivant arrive sans lui, et il n'était plus nulle part.
  */
  private func rendreLesTenus(hors: Set<String>, rang: Int) {
    guard hors.isEmpty else { return }
    for (id, t) in tenus where t.pris <= rang {
      t.noeud.removeFromParentNode()
      tenus.removeValue(forKey: id)
    }
  }

  // ------------------------------------------------------------- meubles

  /** Les meubles : un nœud par matière, toutes les pièces de la scène dedans. */
  private static func noeudsDesMeubles(
    _ v: [Float], ambres: [Float], soleil: SoleilAuSol? = nil, choix: Rendu, ombrePortee: Bool,
    jour: JourCuit? = nil
  ) -> [SCNNode] {
    var k = 0
    var rang = 0  // le rang du premier sommet du groupe, dans `ambres`
    var out: [SCNNode] = []
    // Les liserés de tous les groupes, bout à bout (voir `noeudDeContour`).
    var coque = Coque()
    var ombre = OmbreDesMeubles()
    var miroirs = 0  // le rang du miroir, celui de `jour_miroirs`
    while k + 8 <= v.count {
      // Au-delà de cent, la matière d'un LUMINAIRE : le calcul du jour la reconnaît
      // (voir `RoomScanJour.m`) ; ici, elle se dessine comme les autres.
      let code = entier(v[k]) % 100
      let teinte = UIColor(
        red: CGFloat(v[k + 1]), green: CGFloat(v[k + 2]), blue: CGFloat(v[k + 3]), alpha: 1)
      let rugosite = CGFloat(v[k + 4])
      let metal = CGFloat(v[k + 5])
      let nS = entier(v[k + 6])
      let nI = entier(v[k + 7])
      k += 8
      guard nS > 0, nI > 0, k + nS * 8 + nI <= v.count else { break }
      /*
        LES SOMMETS PARTENT D'UN BLOC. Le JavaScript les range déjà comme la
        carte graphique les lit — position, normale, coordonnées d'image,
        huit flottants par sommet : on les copie tels quels, au lieu de trois
        tableaux refaits sommet par sommet (et une seconde fois pour la coque).
      */
      let debut = k
      let fin = k + nS * 8
      let donnees: Data = v[debut..<fin].withUnsafeBufferPointer { Data(buffer: $0) }
      let positions = Self.source(donnees, .vertex, nS, composantes: 3, decalage: 0)
      let normales = Self.source(donnees, .normal, nS, composantes: 3, decalage: 12)
      // Le bois lit son image le long de son fil (voir `imageDuBois`) ; le reste garde ses deux nombres.
      let uvs = code == 1
        ? Self.uvDuBois(v, debut: debut, nS: nS)
        : Self.source(donnees, .texcoord, nS, composantes: 2, decalage: 24)
      k = fin
      let premier = rang
      rang += nS
      var indices: [UInt32] = []
      indices.reserveCapacity(nI)
      let dernier = Float(nS - 1)
      for j in 0..<nI {
        indices.append(UInt32(max(0, min(dernier, v[k + j]))))
      }
      k += nI
      let element = SCNGeometryElement(indices: indices, primitiveType: .triangles)
      var sources = [positions, normales, uvs]
      if code != 9, let jour = Self.jourDesSommets(v, debut: debut, nS: nS, ambres: ambres, premier: premier) { sources.append(jour) }
      let g = SCNGeometry(sources: sources, elements: [element])
      let matiere = materiauDuMeuble(code, teinte, rugosite, metal, choix: choix, soir: jour?.soir ?? false)
      if code == 0, metal >= 0.99 {
        // Un miroir par groupe (voir `meublesParEtapes`) : la pièce est celle qu'il regarde.
        var m = SIMD3<Float>(0, 0, 0)
        for i in 0..<nS {
          let b = debut + i * 8
          m += SIMD3<Float>(v[b] + v[b + 3] * 0.15, v[b + 1], v[b + 2] + v[b + 5] * 0.15)
        }
        m /= Float(nS)
        Self.montrerSaPiece(matiere, jour, Self.salle(jour, devant: m.x, m.y, m.z), miroir: miroirs)
        miroirs += 1
      }
      if code == 2, let s = soleil, Self.poseAuSol(v, debut: debut, nS: nS) {
        matiere.shaderModifiers = [.fragment: Self.nuanceurTapis]
        matiere.setValue(SCNMaterialProperty(contents: s.image), forKey: "soleil")
        matiere.setValue(NSValue(scnVector4: s.cadre), forKey: "cadre")
      }
      g.materials = [matiere]
      let n = SCNNode(geometry: g)
      // Ce qui se pose PAR-DESSUS le reste — l'ombre, le verre — passe après.
      if code == 9 { n.renderingOrder = 5 }
      if code == 3 || code == 6 { n.renderingOrder = 6 }
      // Le soleil passe par les vitres, et une ombre peinte n'en projette pas.
      // Ni un diffuseur : le tube d'un ruban LED doublait d'un trait l'ombre du mur.
      n.castsShadow = false
      if ombrePortee, code != 3 && code != 5 && code != 6 && code != 9 {
        ombre.ajouter(v, debut: debut, nS: nS, indices: indices, deuxFaces: code == 4)
      }
      out.append(n)
      // Le liseré : pour ce qui a une forme pleine (ni ombre, ni verre, ni
      // feuille, ni lumière — un diffuseur allumé n'a pas de bord sombre).
      if code != 9 && code != 3 && code != 4 && code != 5 && code != 6 {
        ajouterAuContour(v, debut: debut, nS: nS, indices: indices, dans: &coque)
      }
    }
    if let lisere = noeudDeContour(coque) { out.append(lisere) }
    if let porteur = ombre.noeud() { out.append(porteur) }
    return out
  }

  /// Un tapis : des sommets qui regardent le ciel, à moins de quatre centimètres du sol.
  private static func poseAuSol(_ v: [Float], debut: Int, nS: Int) -> Bool {
    for i in 0..<nS {
      let b = debut + i * 8
      if v[b + 4] > 0.8, v[b + 1] > -0.01, v[b + 1] < 0.04 { return true }
    }
    return false
  }

  /*
    UNE SEULE OMBRE POUR TOUS LES MEUBLES. Chaque matière était redessinée dans
    chacune des cinq cartes d'ombre de la maquette : 273 dessins par image pour
    l'appartement d'exemple, dont l'ombre ne lit pourtant ni teinte ni matière.
    Les mêmes triangles, mis bout à bout sans couleur, la portent d'un seul
    dessin par carte. Une feuille, vue des deux côtés, part dans les deux sens :
    l'ombre reste la même, au point près. La visite n'en a pas : son jour est cuit.
  */
  private struct OmbreDesMeubles {
    private var positions: [Float] = []
    private var indices: [UInt32] = []

    mutating func ajouter(_ v: [Float], debut: Int, nS: Int, indices ajout: [UInt32], deuxFaces: Bool) {
      let base = UInt32(positions.count / 3)
      for i in 0..<nS { positions.append(contentsOf: v[(debut + i * 8)..<(debut + i * 8 + 3)]) }
      for i in ajout { indices.append(base + i) }
      guard deuxFaces else { return }
      for t in stride(from: 0, to: ajout.count - 2, by: 3) {
        indices.append(base + ajout[t])
        indices.append(base + ajout[t + 2])
        indices.append(base + ajout[t + 1])
      }
    }

    func noeud() -> SCNNode? {
      guard !indices.isEmpty else { return nil }
      let donnees: Data = positions.withUnsafeBufferPointer { Data(buffer: $0) }
      let sommets = SCNGeometrySource(
        data: donnees, semantic: .vertex, vectorCount: positions.count / 3, usesFloatComponents: true,
        componentsPerVector: 3, bytesPerComponent: 4, dataOffset: 0, dataStride: 12)
      let g = SCNGeometry(
        sources: [sommets], elements: [SCNGeometryElement(indices: indices, primitiveType: .triangles)])
      return RoomScanVisite.porteurDOmbre(g, deuxFaces: false)
    }
  }

  /**
   * LE CREUX DES TISSUS — entre deux coussins, sous le bord d'un oreiller, il
   * fait plus sombre. Le JavaScript donne à chaque sommet la part de jour qu'il
   * reçoit (1 à l'air libre) ; elle part en COULEUR DE SOMMET, que SceneKit
   * multiplie de lui-même à la teinte : ni ombre à calculer, ni image, ni
   * nuanceur de plus. Un groupe entièrement au jour n'en envoie pas.
   */
  private static func jourDesSommets(
    _ v: [Float], debut: Int, nS: Int, ambres: [Float], premier: Int
  ) -> SCNGeometrySource? {
    var couleurs: [Float] = []
    couleurs.reserveCapacity(nS * 3)
    var utile = false
    for i in 0..<nS {
      let brut = v[debut + i * 8 + 6]
      let jour = brut.isFinite ? max(0, min(3, brut)) : 1
      if abs(jour - 1) > 0.01 { utile = true }
      // Sous une lampe, le plateau se dore comme le sol (mêmes parts que l'image du jour).
      let ambre: Float = premier + i < ambres.count ? ambres[premier + i] : 0
      couleurs.append(jour)
      couleurs.append(jour * (1 - 0.14 * ambre))
      couleurs.append(jour * (1 - 0.34 * ambre))
    }
    guard utile else { return nil }
    let donnees: Data = couleurs.withUnsafeBufferPointer { Data(buffer: $0) }
    return SCNGeometrySource(
      data: donnees, semantic: .color, vectorCount: nS, usesFloatComponents: true,
      componentsPerVector: 3, bytesPerComponent: 4, dataOffset: 0, dataStride: 12)
  }

  /// Une source de sommets lue dans le bloc : huit flottants (32 octets) par sommet.
  private static func source(
    _ d: Data, _ s: SCNGeometrySource.Semantic, _ n: Int, composantes: Int, decalage: Int
  ) -> SCNGeometrySource {
    SCNGeometrySource(
      data: d, semantic: s, vectorCount: n, usesFloatComponents: true,
      componentsPerVector: composantes, bytesPerComponent: 4,
      dataOffset: decalage, dataStride: 32)
  }

  /**
   * TOUS LES LISERÉS EN UN SEUL DESSIN — demande du patron : « une fluidité
   * maximale ». Ils partagent une même matière, et partaient pourtant en
   * autant d'appels que de teintes : une quarantaine, près de la moitié de ce
   * que la visite demandait à la carte graphique. Leurs sommets se mettent
   * bout à bout ; la soudure des normales, elle, reste groupe par groupe.
   */
  private struct Coque {
    var positions: [SCNVector3] = []
    var normales: [SCNVector3] = []
    var indices: [UInt32] = []
  }

  /**
   * La coque d'un groupe : les mêmes triangles, avec une normale SOUDÉE par
   * position (la moyenne des normales des sommets confondus) — sans quoi la
   * coque se fendrait à chaque arête vive d'une boîte.
   */
  private static func ajouterAuContour(
    _ v: [Float], debut: Int, nS: Int, indices: [UInt32], dans coque: inout Coque
  ) {
    guard nS > 0, !indices.isEmpty else { return }
    func point(_ i: Int) -> SCNVector3 {
      let b = debut + i * 8
      return SCNVector3(x: v[b], y: v[b + 1], z: v[b + 2])
    }
    // La position, arrondie au demi-millimètre, en clé ENTIÈRE : une chaîne
    // fabriquée par sommet coûtait plus que tout le reste de la coque.
    var cumul: [SIMD3<Int32>: SCNVector3] = [:]
    var cles: [SIMD3<Int32>] = []
    cles.reserveCapacity(nS)
    // Les normales géométriques, par triangle, cumulées sur leurs sommets.
    var parSommet = [SCNVector3](repeating: SCNVector3(x: 0, y: 0, z: 0), count: nS)
    var t = 0
    while t + 2 < indices.count {
      let a = Int(indices[t]), b = Int(indices[t + 1]), c = Int(indices[t + 2])
      t += 3
      guard a < nS, b < nS, c < nS else { continue }
      let n = normale(point(a), point(b), point(c))
      parSommet[a] = SCNVector3(x: parSommet[a].x + n.x, y: parSommet[a].y + n.y, z: parSommet[a].z + n.z)
      parSommet[b] = SCNVector3(x: parSommet[b].x + n.x, y: parSommet[b].y + n.y, z: parSommet[b].z + n.z)
      parSommet[c] = SCNVector3(x: parSommet[c].x + n.x, y: parSommet[c].y + n.y, z: parSommet[c].z + n.z)
    }
    for k in 0..<nS {
      let p = point(k)
      let cle = SIMD3<Int32>(
        Int32(entier((p.x * 2000).rounded())), Int32(entier((p.y * 2000).rounded())),
        Int32(entier((p.z * 2000).rounded())))
      cles.append(cle)
      let deja = cumul[cle] ?? SCNVector3(x: 0, y: 0, z: 0)
      cumul[cle] = SCNVector3(
        x: deja.x + parSommet[k].x, y: deja.y + parSommet[k].y, z: deja.z + parSommet[k].z)
    }
    let base = UInt32(coque.positions.count)
    for k in 0..<nS {
      let w = cumul[cles[k]] ?? SCNVector3(x: 0, y: 1, z: 0)
      let l = sqrtf(w.x * w.x + w.y * w.y + w.z * w.z)
      coque.positions.append(point(k))
      coque.normales.append(l > 1e-6 ? SCNVector3(x: w.x / l, y: w.y / l, z: w.z / l) : SCNVector3(x: 0, y: 1, z: 0))
    }
    for i in indices { coque.indices.append(base + i) }
  }

  /// Le nœud du liseré : toutes les coques, une seule géométrie.
  private static func noeudDeContour(_ coque: Coque) -> SCNNode? {
    guard !coque.indices.isEmpty else { return nil }
    let element = SCNGeometryElement(indices: coque.indices, primitiveType: .triangles)
    let g = SCNGeometry(
      sources: [SCNGeometrySource(vertices: coque.positions), SCNGeometrySource(normals: coque.normales)],
      elements: [element])
    // Sa matière, `matiereContour`, partagée par tous les liserés : posée à
    // l'accrochage, sur le fil principal (voir `accrocher`).
    let noeud = SCNNode(geometry: g)
    noeud.name = Self.NOEUD_LISERE
    // Après le reste : un voile se pose sur ce qui est déjà peint.
    noeud.renderingOrder = 4
    noeud.castsShadow = false
    return noeud
  }

  /// La matière des liserés — une seule, partagée par tous les meubles.
  private static func fabriquerContour(epaisseur: Float) -> SCNMaterial {
    let m = SCNMaterial()
    m.lightingModel = .constant
    /*
      UN VOILE AU BORD, PAS UN TRAIT DE BANDE DESSINÉE — relevé du patron :
      « réduis l'opacité des contours de meubles, ça fait trop dessin animé ;
      je cherche juste à mieux différencier les meubles des murs et des
      sols ». Un gris chaud plus clair, au tiers de son opacité : le bord d'un
      meuble blanc se détache du mur blanc d'un souffle, sans être cerné.
      Il n'écrit pas la profondeur : un voile ne doit rien cacher.
    */
    m.diffuse.contents = UIColor(red: 0.42, green: 0.40, blue: 0.37, alpha: 1)
    m.transparency = 0.32
    m.blendMode = .alpha
    m.writesToDepthBuffer = false
    // Seules les faces ARRIÈRE : la coque ne se voit qu'au bord de la forme.
    m.cullMode = .front
    m.isDoubleSided = false
    m.shaderModifiers = [
      .geometry: """
      #pragma arguments
      float epaisseur;
      #pragma body
      _geometry.position.xyz += _geometry.normal * epaisseur;
      """
    ]
    m.setValue(NSNumber(value: epaisseur), forKey: "epaisseur")
    return m
  }

  /** L'épaisseur du liseré, en mètres — un point d'écran, au zoom du moment. */
  private func regleLeContour(_ metres: Float) {
    quandLibre("contour") { [weak self] in self?.regleLeContourIci(metres) }
  }

  private func regleLeContourIci(_ metres: Float) {
    guard metres.isFinite, metres > 0 else { return }
    let voulue = min(0.05, max(0.002, metres))
    // Rien à reposer : en visite, l'épaisseur est fixe, et chaque image
    // réécrivait la même valeur dans chaque matériau.
    if voulue == epaisseurContour { return }
    epaisseurContour = voulue
    matiereContour.setValue(NSNumber(value: epaisseurContour), forKey: "epaisseur")
  }

  /*
    UN DIFFUSEUR N'EST PAS UNE TACHE BLANCHE : son bord, vu de biais, est un rien
    plus doux que son cœur. C'est ce qui rend son volume à un globe allumé.
  */
  private static let nuanceurDiffuseur = """
    #pragma body
    float face = abs(dot(normalize(_surface.normal), normalize(_surface.view)));
    _output.color.rgb *= 0.86 + 0.14 * smoothstep(0.0, 0.75, face);
    """

  /** Une matière physique : teinte, rugosité, métal — et ce que son code ajoute. */
  private static func materiauDuMeuble(
    _ code: Int, _ teinteRelevee: UIColor, _ rugosite: CGFloat, _ metal: CGFloat, choix: Rendu, soir: Bool = false
  ) -> SCNMaterial {
    let m = SCNMaterial()
    m.lightingModel = .physicallyBased
    // Les matières pleines prennent une teinte de matière réelle (voir
    // `teinteReelle`) ; le verre, la lumière, l'ombre et l'appareillage non.
    let teinte: UIColor
    if let plafond = choix.albedoMeubles, [0, 1, 2, 4].contains(code) && metal < 0.5 {
      teinte = Self.teinteReelle(teinteRelevee, plafond: plafond)
    } else {
      teinte = teinteRelevee
    }
    m.diffuse.contents = teinte
    m.roughness.contents = NSNumber(value: Float(rugosite))
    m.metalness.contents = NSNumber(value: Float(metal))
    m.isDoubleSided = false
    m.cullMode = .back
    switch code {
    case 1:
      /*
        LE BOIS A RETROUVÉ SON FIL — le patron avait fait retirer les textures
        des meubles : dessinées à grands traits, elles faisaient des rayures.
        Ses images de référence du 30/12/2026 montrent de vrais bois ; celui-ci
        se peint comme le parquet qu'il a retenu, à sa taille réelle, dans la
        teinte du meuble. `BOIS_VEINE` à faux rend l'aplat d'avant.
      */
      if Self.BOIS_VEINE, let image = Self.imageDuBois(teinte) {
        m.diffuse.contents = image
        m.diffuse.wrapS = .repeat
        m.diffuse.wrapT = .repeat
        m.diffuse.mipFilter = .linear
        m.diffuse.minificationFilter = .linear
        m.diffuse.magnificationFilter = .linear
        m.diffuse.maxAnisotropy = 8
      }
    case 2:
      // Le tissu reste sans trame : c'est la lumière, et ses plis, qui font la matière.
      break
    case 3:
      /*
        ON VOIT À TRAVERS — vu sur l'iPhone simulé : une paroi de douche était un
        panneau bleu, une suspension en verre fumé une poire brune. La transparence
        de SceneKit ne passait pas ; celle du vitrage, écrite à la main, passe.
      */
      m.lightingModel = .constant
      m.blendMode = .alpha
      m.isDoubleSided = true
      m.writesToDepthBuffer = false
      m.shaderModifiers = [.fragment: Self.leSoir(Self.nuanceurVerreTeinte, soir)]
    case 4:
      m.isDoubleSided = true
    case 7:
      /*
        L'APPAREILLAGE SE VOIT MÊME SANS LAMPE — relevé du patron : « les
        éléments élec sont trop gris sans lumière ». Une part de sa propre
        teinte en émission : une prise blanche reste blanche dans un coin
        d'ombre, sans briller.
      */
      m.emission.contents = teinte
      m.emission.intensity = 0.22
    case 5:
      // CE QUI ÉCLAIRE — le diffuseur d'une applique, le verre d'un spot,
      // une ampoule : il donne la lumière au lieu de la recevoir. Il se
      // peint donc de sa propre teinte, sans ombre, comme une lampe allumée.
      m.lightingModel = .constant
      m.shaderModifiers = [.fragment: Self.nuanceurDiffuseur]
    case 6:
      /*
        LE VITRAGE, UN VRAI VERRE — relevé du patron : « le bleu uni des
        fenêtres et baies est à revoir, ça fait trop cartoon ; on veut du
        semi-réalisme ». Il n'est plus peint : on voit À TRAVERS, le ciel et
        l'horizon que la visite pose dehors (`imageDuCiel`). Face à lui, il
        est presque invisible — un voile vert d'eau, la teinte d'un double
        vitrage ; de biais, il renvoie le jour comme une vitre (Fresnel).
      */
      m.lightingModel = .constant
      m.diffuse.contents = UIColor.white
      m.blendMode = .alpha
      m.isDoubleSided = true
      m.writesToDepthBuffer = false
      m.shaderModifiers = [.fragment: Self.leSoir(Self.nuanceurVerre, soir)]
    case 9:
      m.lightingModel = .constant
      m.diffuse.contents = RoomScanVisite.imageDOmbre(choix.ombre)
      m.blendMode = .alpha
      m.writesToDepthBuffer = false
    default:
      break
    }
    // Le plafond de couleur : les matières pleines, ni verre, ni lumière,
    // ni ombre ; un métal vit de ses reflets (voir `nuanceurMetal`).
    if code == 8 {
      m.shaderModifiers = [.fragment: Self.leSoir(Self.nuanceurMenuiserie, soir)]
    } else if metal > 0.3, metal < 0.99, [0, 7].contains(code) {
      m.shaderModifiers = [.fragment: Self.leSoir(Self.nuanceurMetal, soir)]
    } else if code == 0, metal >= 0.99 {
      m.shaderModifiers = [.fragment: Self.nuanceurMiroir]
    } else if code == 2 {
      m.shaderModifiers = [.fragment: Self.nuanceurTissu]
    } else if [0, 1].contains(code) && metal < 0.5 {
      m.shaderModifiers = [.fragment: Self.leSoir(Self.nuanceurLustre, soir)]
    } else if [4, 7].contains(code) && metal < 0.5 {
      m.shaderModifiers = [.fragment: Self.nuanceurPlafondDesMeubles]
    }
    return m
  }

  // --------------------------------------------------------------- bois des meubles

  /// Le veinage du bois des meubles. À faux : l'aplat de teinte, sans image.
  private static let BOIS_VEINE = true
  /// L'image couvre deux mètres le long du fil, un demi-mètre en travers : quatre lames.
  private static let BOIS_LONG: Float = 2
  private static let BOIS_LARGE: Float = 0.5

  /**
   * OÙ LIRE L'IMAGE DU BOIS. Le huitième nombre d'un sommet dit où court le
   * fil (voir `sensDuFil`, modeles3d) : un angle au sol, ou 9 pour une pièce
   * debout. Le long du fil, puis en travers ; la hauteur s'ajoute au travers,
   * si bien qu'une façade et un plateau se lisent de la même façon.
   */
  private static func uvDuBois(_ v: [Float], debut: Int, nS: Int) -> SCNGeometrySource {
    var uv: [Float] = []
    uv.reserveCapacity(nS * 2)
    for i in 0..<nS {
      let b = debut + i * 8
      let x: Float = v[b]
      let y: Float = v[b + 1]
      let z: Float = v[b + 2]
      let fil: Float = v[b + 7]
      var leLong: Float = y
      var enTravers: Float = x + z
      if fil.isFinite && fil < 8 {
        let c: Float = cosf(fil)
        let s: Float = sinf(fil)
        leLong = x * c + z * s
        enTravers = z * c - x * s + y
      }
      uv.append(leLong / BOIS_LONG)
      uv.append(enTravers / BOIS_LARGE)
    }
    let donnees: Data = uv.withUnsafeBufferPointer { Data(buffer: $0) }
    return SCNGeometrySource(
      data: donnees, semantic: .texcoord, vectorCount: nS, usesFloatComponents: true,
      componentsPerVector: 2, bytesPerComponent: 4, dataOffset: 0, dataStride: 8)
  }

  /// Le bois dans cette teinte : dessiné une fois, gardé avec les images des sols.
  private static func imageDuBois(_ teinte: UIColor) -> UIImage? {
    var r: CGFloat = 0
    var g: CGFloat = 0
    var b: CGFloat = 0
    var a: CGFloat = 0
    teinte.getRed(&r, green: &g, blue: &b, alpha: &a)
    let cle = "bois-\(entier(r * 255))-\(entier(g * 255))-\(entier(b * 255))"
    if let deja = Self.imagesDesSols.object(forKey: cle as NSString) { return deja }
    guard let image = dessinerLeBois(teinte) else { return nil }
    let cout: Int = image.cgImage.map { $0.bytesPerRow * $0.height } ?? 0
    Self.imagesDesSols.setObject(image, forKey: cle as NSString, cost: cout)
    return image
  }

  /**
   * LE FIL DU BOIS, UNE FOIS POUR TOUTES LES TEINTES. Quatre planches de 12,5 cm sur 2 m,
   * en gris (160 : la teinte nue). Chacune est coupée dans un tronc : ses cernes sont les
   * distances au cœur, la planche passe plus ou moins près, et le ramage en ogives vient
   * de là. S'y ajoutent des fibres longues, et des pores courts. Tout boucle sur la
   * longueur : l'image se raccorde à elle-même. Le tirage est fixe. Les traits parallèles
   * d'avant rayaient les plateaux d'un papier peint.
   */
  private static let filDuBois: [UInt8] = {
    let L = 1024
    let H = 128
    let tour: Float = 2 * Float.pi
    var graine: UInt64 = 0x2F_91D4_6A
    func hasard() -> Float {
      graine = graine &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
      return Float((graine >> 33) & 0xFF_FFFF) / Float(0xFF_FFFF)
    }
    /// Un bruit doux à `n` bosses le long du fil, qui boucle.
    func fibre(_ n: Int) -> [Float] {
      let r: [Float] = (0..<n).map { _ in hasard() }
      return (0..<L).map { x in
        let q: Float = Float(x) / Float(L) * Float(n)
        let i = Int(q)
        let t: Float = q - Float(i)
        let a: Float = r[i % n]
        let b: Float = r[(i + 1) % n]
        return a + (b - a) * t * t * (3 - 2 * t)
      }
    }
    var sortie = [UInt8](repeating: 160, count: L * H * 4)
    for p in 0..<4 {
      let ton: Float = (hasard() - 0.5) * 0.10
      let coeur: Float = 0.2 + 0.6 * hasard()
      let p1: Float = hasard() * tour
      let p2: Float = hasard() * tour
      let p3: Float = hasard() * tour
      let p4: Float = hasard() * tour
      let cernes: Float = 11 + 5 * hasard()
      var ecart = [Float](repeating: 0, count: L)
      var creux = [Float](repeating: 0, count: L)
      for x in 0..<L {
        let u: Float = Float(x) / Float(L) * tour
        ecart[x] = 0.05 * sinf(u + p1) + 0.02 * sinf(3 * u + p2)
        let c: Float = 0.30 + 0.24 * sinf(u + p3) + 0.05 * sinf(2 * u + p4)
        creux[x] = c * c
      }
      for y in 0..<H {
        let v: Float = Float(y) / Float(H)
        let longue = fibre(6)
        let moyenne = fibre(22)
        let courte = fibre(90)
        let force: Float = 0.5 + 0.5 * hasard()
        let joint: Float = y < 1 ? 0.08 : 0
        for x in 0..<L {
          let e: Float = v - coeur + ecart[x]
          let rayon: Float = sqrtf(e * e + creux[x]) * cernes + 0.10 * longue[x]
          let a: Float = rayon - floorf(rayon)
          let cerne: Float = a * a * a * (1 - max(0, (a - 0.92) / 0.08))
          let pore: Float = force * max(0, courte[x] - 0.62) / 0.38
          var k: Float = ton + 0.015 - 0.085 * cerne - 0.08 * pore - joint
          k -= 0.06 * (longue[x] - 0.5)
          k -= 0.06 * (moyenne[x] - 0.5)
          sortie[(p * H + y) * L + x] = UInt8(max(0, min(255, 160 + k * 400)))
        }
      }
    }
    return sortie
  }()

  /// Le fil, dans une teinte : trois tables de 256 tons, puis un point après l'autre.
  private static func dessinerLeBois(_ teinte: UIColor) -> UIImage? {
    var r: CGFloat = 0
    var v: CGFloat = 0
    var b: CGFloat = 0
    var a: CGFloat = 0
    teinte.getRed(&r, green: &v, blue: &b, alpha: &a)
    let c: [Float] = [Float(r), Float(v), Float(b)]
    // Un creux du fil tire vers le brun : le bleu s'y perd avant le rouge.
    let brun: [Float] = [0.712, 0.824, 0.904]
    let tables: [[UInt8]] = (0..<3).map { q in
      (0..<256).map { g in
        let k: Float = (Float(g) - 160) / 400
        let gain: Float = k >= 0 ? 1 + k : 1 + k * 1.6 * brun[q]
        return UInt8(max(0, min(255, 255 * c[q] * gain)))
      }
    }
    let fil = filDuBois
    let n = fil.count
    var points = [UInt8](repeating: 255, count: n * 4)
    points.withUnsafeMutableBufferPointer { sortie in
      fil.withUnsafeBufferPointer { entree in
        for i in 0..<n {
          let g = Int(entree[i])
          sortie[i * 4] = tables[0][g]
          sortie[i * 4 + 1] = tables[1][g]
          sortie[i * 4 + 2] = tables[2][g]
        }
      }
    }
    guard let fournisseur = CGDataProvider(data: Data(points) as CFData),
      let espace = CGColorSpace(name: CGColorSpace.sRGB),
      let image = CGImage(
        width: 1024, height: 512, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: 4096,
        space: espace, bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.noneSkipLast.rawValue),
        provider: fournisseur, decode: nil, shouldInterpolate: true, intent: .defaultIntent)
    else { return nil }
    return UIImage(cgImage: image)
  }

  /*
    UNE TEINTE DE MATIÈRE RÉELLE — relevé du patron : « les meubles font trop
    dessin animé ». Rien de ce qu'on pose dans une pièce ne renvoie toute la
    lumière : un drap blanc en rend huit dixièmes, une laque un peu moins.
    Un meuble d'un blanc parfait, d'un aplat franc, est ce qui signe le
    dessin. La teinte relevée garde sa couleur, plafonnée à ces huit
    dixièmes, et perd un soupçon de sa saturation — celle des catalogues.
  */
  static func teinteReelle(_ c: UIColor, plafond: CGFloat = 0.8) -> UIColor {
    var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
    c.getRed(&r, green: &g, blue: &b, alpha: &a)
    let l = 0.2126 * r + 0.7152 * g + 0.0722 * b
    let k: CGFloat = l > plafond ? plafond / l : 1
    let gris = l * k
    let d: CGFloat = 0.08
    return UIColor(
      red: (r * k) * (1 - d) + gris * d,
      green: (g * k) * (1 - d) + gris * d,
      blue: (b * k) * (1 - d) + gris * d,
      alpha: 1)
  }

  /*
    LE VERRE — presque rien de face, un reflet de biais. La normale et la
    position sont dans le repère de l'œil : le cosinus entre la normale et
    le regard dit à quel point on le voit de face. Couleur prémultipliée,
    comme le voile de l'écorché.
  */
  static let nuanceurVerre = """
    #pragma transparent
    #pragma body
    float3 n = normalize(_surface.normal);
    float3 v = normalize(-_surface.position);
    float f = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 4.0);
    float3 verre = float3(0.80, 0.88, 0.87);
    float3 reflet = float3(0.95, 0.96, 0.97);
    float a = 0.10 + 0.50 * f;
    _output.color = float4(mix(verre, reflet, float3(f)) * a, a);
    """

  /*
    LE VERRE D'UN MEUBLE : douche, vitrine, table, lampe (02/01/2027, « un vrai rendu pour se
    projeter »). Ce n'était qu'un voile bleuté : ni bord, ni reflet, une paroi de douche ne se
    voyait pas. Un vrai verre fait trois choses, et n'en cache aucune :
    - il RETIENT un peu de la clarté de derrière, sans en ajouter : sur un mur foncé, pas de
      brume ; fumé, il retient davantage ;
    - il RENVOIE la pièce : un vingtième de face, tout de biais. Le ciel de la pièce, sans sol
      ni matière — un dégradé du bas vers le plafond, et la lueur haute d'une fenêtre, sans
      croisée : juste dans une douche carrelée comme dans un séjour, avec ou sans fenêtre ;
    - sa TRANCHE polie est verte et presque pleine : la même teinte, plus sombre (`vitre`,
      modeles3d.ts), donc dans le même dessin. Une vitre de fenêtre, sans vert, retient encore moins.
    Aucune texture lue, un seul passage : elle couvre l'écran quand on est sous la douche.
    Le banc web porte les mêmes lignes (`VERRE`, doublures/rendu-visite.js).
  */
  static let nuanceurVerreTeinte = """
    #pragma transparent
    #pragma body
    float3 n = normalize(_surface.normal);
    float3 v = normalize(-_surface.position);
    n = dot(n, v) < 0.0 ? -n : n;
    float x = 1.0 - clamp(dot(n, v), 0.0, 1.0);
    float3 teinte = _surface.diffuse.rgb;
    float clair = smoothstep(0.02, 0.6, dot(teinte, float3(0.30, 0.60, 0.10)));
    float vert = smoothstep(0.08, 0.16, (teinte.g - teinte.r) / max(teinte.g, 0.001));
    float tranche = (1.0 - clair) * vert;
    float voile = mix(mix(0.32, 0.02 + 0.035 * vert, clair), 0.80, tranche);
    float3 dedans = teinte * mix(float3(mix(0.9, 0.35, clair)), float3(0.72, 1.25, 1.02), tranche);
    float3 r = (scn_frame.inverseViewTransform * float4(reflect(-v, n), 0.0)).xyz;
    float plat = max(length(r.xz), 0.05);
    float haut = (scn_frame.inverseViewTransform * float4(_surface.position, 1.0)).y + r.y * 2.6 / plat;
    float3 ciel = mix(float3(0.30, 0.30, 0.29), float3(0.76, 0.76, 0.74), smoothstep(-0.9, 1.3, haut));
    ciel = mix(ciel, float3(0.95, 0.95, 0.94), smoothstep(1.7, 3.0, haut));
    float ecart = abs(dot(r.xz, float2(-0.82, 0.57))) * 2.6 / plat;
    ciel += 1.5 * (1.0 - smoothstep(0.40, 0.85, ecart)) * smoothstep(0.7, 1.15, haut) * (1.0 - smoothstep(1.9, 2.5, haut));
    float renvoi = 0.05 + 0.95 * x * x * x * x * x;
    _output.color = float4(dedans * voile * (1.0 - renvoi) + ciel * renvoi, voile + renvoi * (1.0 - voile));
    """

  /**
   * LE DEHORS DE LA VISITE — un ciel, un horizon voilé, un sol lointain.
   *
   * Une image « équirectangulaire » posée en fond de scène : SceneKit la
   * tend tout autour de l'œil, et elle tourne avec le regard. Par une baie,
   * on voit donc le ciel en levant les yeux, l'horizon à hauteur d'œil, un
   * sol de campagne en les baissant — au lieu d'un aplat bleu. La teinte de
   * la scène (`fond`) donne celle du ciel.
   */
  static func imageDuCiel(_ fond: UIColor) -> UIImage {
    var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
    fond.getRed(&r, green: &g, blue: &b, alpha: &a)
    func vers(_ t: CGFloat, _ cr: CGFloat, _ cg: CGFloat, _ cb: CGFloat) -> CGColor {
      UIColor(red: r + (cr - r) * t, green: g + (cg - g) * t, blue: b + (cb - b) * t, alpha: 1).cgColor
    }
    let taille = CGSize(width: 1024, height: 512)
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    format.preferredRange = .standard
    return UIGraphicsImageRenderer(size: taille, format: format).image { ctx in
      let c = ctx.cgContext
      let couleurs = [
        vers(0.55, 0.40, 0.60, 0.84),  // le zénith, d'un bleu plus profond
        vers(0.15, 0.62, 0.76, 0.90),
        vers(0.55, 0.93, 0.94, 0.94),  // l'horizon, voilé de brume
        UIColor(red: 0.80, green: 0.81, blue: 0.77, alpha: 1).cgColor,  // le lointain
        UIColor(red: 0.62, green: 0.65, blue: 0.56, alpha: 1).cgColor,
        UIColor(red: 0.46, green: 0.50, blue: 0.40, alpha: 1).cgColor,  // le sol, sous les pieds
      ] as CFArray
      let positions: [CGFloat] = [0, 0.32, 0.497, 0.503, 0.58, 1]
      if let degrade = CGGradient(
        colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: couleurs, locations: positions)
      {
        c.drawLinearGradient(degrade, start: .zero, end: CGPoint(x: 0, y: taille.height), options: [])
      }
      // Quelques nuages, très doux : un ciel n'est jamais un dégradé parfait.
      var graine: UInt64 = 0x2545_F491_4F6C_DD1D
      func hasard() -> CGFloat {
        graine = graine &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
        return CGFloat((graine >> 33) & 0xFF_FFFF) / CGFloat(0xFF_FFFF)
      }
      for _ in 0..<26 {
        let largeur = 60 + hasard() * 180
        let hauteur = largeur * (0.18 + hasard() * 0.15)
        let x = hasard() * taille.width
        let y = 60 + hasard() * 170
        c.setFillColor(UIColor(white: 1, alpha: 0.05 + hasard() * 0.08).cgColor)
        for dx in [-taille.width, 0, taille.width] {
          c.fillEllipse(in: CGRect(x: x + dx - largeur / 2, y: y - hauteur / 2, width: largeur, height: hauteur))
        }
      }
    }
  }

  /**
   * L'OMBRE DE CONTACT : un carré noir dont l'opacité reste franche jusqu'au
   * bord du meuble, puis s'éteint sur la marge. C'est elle qui fait POSER un
   * meuble — sans elle, il flotte, même parfaitement à sa place.
   */
  private static var ombres: [Int: UIImage] = [:]
  private static func imageDOmbre(_ opacite: CGFloat) -> UIImage {
    let cle = Int(opacite * 100)
    if let deja = ombres[cle] { return deja }
    let image = dessinerOmbre(Double(opacite))
    ombres[cle] = image
    return image
  }

  private static func dessinerOmbre(_ opacite: Double) -> UIImage {
    let n = 128
    var pixels = [UInt8](repeating: 0, count: n * n * 4)
    for y in 0..<n {
      for x in 0..<n {
        let u = abs((Double(x) + 0.5) / Double(n) * 2 - 1)
        let w = abs((Double(y) + 0.5) / Double(n) * 2 - 1)
        let d = pow(pow(u, 4) + pow(w, 4), 0.25)
        let a = max(0, min(1, (1 - d) / 0.25))
        pixels[(y * n + x) * 4 + 3] = UInt8(pow(a, 1.6) * opacite * 255)
      }
    }
    guard let fournisseur = CGDataProvider(data: Data(pixels) as CFData),
      let image = CGImage(
        width: n, height: n, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: n * 4,
        space: CGColorSpaceCreateDeviceRGB(),
        bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue),
        provider: fournisseur, decode: nil, shouldInterpolate: true, intent: .defaultIntent)
    else { return UIImage() }
    return UIImage(cgImage: image)
  }

  /** Le ciel des matériaux physiques : blanc en haut, gris chaud à l'horizon, sol beige. */
  private static func imageDEnvironnement() -> UIImage {
    let taille = CGSize(width: 256, height: 128)
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    format.preferredRange = .standard
    return UIGraphicsImageRenderer(size: taille, format: format).image { ctx in
      let couleurs =
        [
          UIColor.white.cgColor,
          UIColor(red: 0.91, green: 0.9, blue: 0.88, alpha: 1).cgColor,
          UIColor(red: 0.72, green: 0.69, blue: 0.65, alpha: 1).cgColor,
        ] as CFArray
      let positions: [CGFloat] = [0, 0.5, 1]
      if let degrade = CGGradient(
        colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: couleurs, locations: positions)
      {
        ctx.cgContext.drawLinearGradient(
          degrade, start: .zero, end: CGPoint(x: 0, y: taille.height), options: [])
      }
    }
  }

  /** La normale d'un triangle, par son sens de parcours. */
  private static func normale(_ a: SCNVector3, _ b: SCNVector3, _ c: SCNVector3) -> SCNVector3 {
    let ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z
    let vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z
    let nx = uy * vz - uz * vy
    let ny = uz * vx - ux * vz
    let nz = ux * vy - uy * vx
    let l = sqrtf(nx * nx + ny * ny + nz * nz)
    guard l > 1e-9 else { return SCNVector3(x: 0, y: 1, z: 0) }
    return SCNVector3(x: nx / l, y: ny / l, z: nz / l)
  }

  /*
    LA TEINTE D'ÉCRAN, EN LUMIÈRE. SceneKit convertit lui-même une `UIColor`, mais
    prend la couleur d'un SOMMET telle quelle, pour de la lumière. Sans conversion, un
    blanc ne bougeait presque pas, et tout ce qui est foncé pâlissait : le noir du haut
    des murs sortait ardoise (capture de l'iPhone du 30/12/2026 : 92, 98, 109 pour
    27, 31, 39), un mur anthracite sortait gris clair.
  */
  static func lumiere(_ teinte: Float) -> Float {
    let t = max(0, min(1, teinte))
    return t <= 0.04045 ? t / 12.92 : powf((t + 0.055) / 1.055, 2.4)
  }

  /**
   * TOUT UN GROUPE EN UNE GÉOMÉTRIE : une couleur par sommet, une normale par
   * triangle. Une seule pièce de géométrie, c'est un seul appel de dessin
   * — c'est ce qui fait que deux mille faces ne coûtent rien.
   *
   * `deuxFaces` : le mobilier tel qu'on le décrit n'a pas toujours un sens
   * de parcours fiable, il se dessine des deux côtés. Les faces ORIENTÉES,
   * elles, ne montrent jamais leur dos : vu de l'extérieur, le mur du devant
   * ne cache pas la pièce.
   */
  private static func geometrie(_ source: [Float], deuxFaces: Bool) -> SCNGeometry? {
    let v = source
    let parTriangle = 12
    let n = v.count / parTriangle
    guard n > 0 else { return nil }
    var sommets: [SCNVector3] = []
    var normales: [SCNVector3] = []
    var couleurs: [Float] = []
    var indices: [Int32] = []
    sommets.reserveCapacity(n * 3)
    normales.reserveCapacity(n * 3)
    couleurs.reserveCapacity(n * 12)
    indices.reserveCapacity(n * 3)
    for t in 0..<n {
      let b = t * parTriangle
      let p0 = SCNVector3(x: v[b], y: v[b + 1], z: v[b + 2])
      let p1 = SCNVector3(x: v[b + 3], y: v[b + 4], z: v[b + 5])
      let p2 = SCNVector3(x: v[b + 6], y: v[b + 7], z: v[b + 8])
      let nrm = normale(p0, p1, p2)
      // Sans petit tableau par triangle : des dizaines de milliers
      // d'allocations de moins à l'ouverture de la visite.
      sommets.append(p0)
      sommets.append(p1)
      sommets.append(p2)
      normales.append(nrm)
      normales.append(nrm)
      normales.append(nrm)
      let r = lumiere(v[b + 9]), g = lumiere(v[b + 10]), bl = lumiere(v[b + 11])
      for _ in 0..<3 {
        couleurs.append(r)
        couleurs.append(g)
        couleurs.append(bl)
        couleurs.append(1)
      }
      let i = Int32(t * 3)
      indices.append(i)
      indices.append(i + 1)
      indices.append(i + 2)
    }
    let sourceSommets = SCNGeometrySource(vertices: sommets)
    let sourceNormales = SCNGeometrySource(normals: normales)
    let donnees = couleurs.withUnsafeBufferPointer { Data(buffer: $0) }
    let sourceCouleurs = SCNGeometrySource(
      data: donnees,
      semantic: .color,
      vectorCount: sommets.count,
      usesFloatComponents: true,
      componentsPerVector: 4,
      bytesPerComponent: MemoryLayout<Float>.size,
      dataOffset: 0,
      dataStride: 4 * MemoryLayout<Float>.size)
    let element = SCNGeometryElement(indices: indices, primitiveType: .triangles)
    let g = SCNGeometry(
      sources: [sourceSommets, sourceNormales, sourceCouleurs], elements: [element])
    let m = SCNMaterial()
    m.lightingModel = .lambert
    m.diffuse.contents = UIColor.white
    m.locksAmbientWithDiffuse = true
    // Les deux côtés pour ce qui n'a pas de sens : une face dont le sens de
    // parcours s'est trompé reste un mur, pas un trou.
    m.isDoubleSided = deuxFaces
    m.cullMode = .back
    m.shaderModifiers = [.fragment: Self.nuanceurClarte]
    // La clarté du mode se pose à l'accrochage, sur le fil principal (voir `accrocher`).
    g.materials = [m]
    return g
  }

  /** Les arêtes : des segments, un trait fin et léger, un peu décollé des faces. */
  private static func noeudDesAretes(_ v: [Float]) -> SCNNode? {
    let n = v.count / 6
    guard n > 0 else { return nil }
    var sommets: [SCNVector3] = []
    sommets.reserveCapacity(n * 2)
    for k in 0..<(n * 2) {
      sommets.append(SCNVector3(x: v[k * 3], y: v[k * 3 + 1], z: v[k * 3 + 2]))
    }
    let indices = (0..<Int32(n * 2)).map { $0 }
    let g = SCNGeometry(
      sources: [SCNGeometrySource(vertices: sommets)],
      elements: [SCNGeometryElement(indices: indices, primitiveType: .line)])
    let m = SCNMaterial()
    m.lightingModel = .constant
    m.diffuse.contents = UIColor(red: 0.33, green: 0.31, blue: 0.29, alpha: 1)
    m.transparency = 0.42
    m.blendMode = .alpha
    m.writesToDepthBuffer = false
    m.isDoubleSided = true
    g.materials = [m]
    let noeud = SCNNode(geometry: g)
    // Après les faces : un trait se pose sur ce qu'il souligne.
    noeud.renderingOrder = 3
    noeud.castsShadow = false
    return noeud
  }

  // --------------------------------------------------------------- sols

  /** La tuile d'une matière, en mètres : le long des lames, puis en travers. */
  private static func tuile(_ matiere: Int) -> (CGFloat, CGFloat) {
    switch matiere {
    case 1: return (2.6, 1.3)  // huit rangs de lames de seize centimètres, longueurs mêlées
    case 2: return (0.6, 0.6)  // un carreau
    default: return (1, 1)
    }
  }

  /**
   * L'IMAGE D'UN SOL, à répéter. Elle se dessine une fois par sol, dans la
   * teinte relevée : parquet ou carrelage, le sol garde SA couleur.
   */
  static func imageDuSol(_ matiere: Int, _ teinte: UIColor, choix: Rendu) -> UIImage? {
    // Dessinée une fois par matière et par teinte, pour toutes les vues.
    var r: CGFloat = 0
    var g: CGFloat = 0
    var b: CGFloat = 0
    var a: CGFloat = 0
    teinte.getRed(&r, green: &g, blue: &b, alpha: &a)
    let cle = "\(matiere)-\(entier(r * 255))-\(entier(g * 255))-\(entier(b * 255))-\(choix.veinage)"
    if let deja = Self.imagesDesSols.object(forKey: cle as NSString) { return deja }
    let image = dessinerLeSol(matiere, teinte, choix: choix)
    if let image = image {
      let cout: Int = image.cgImage.map { $0.bytesPerRow * $0.height } ?? 0
      Self.imagesDesSols.setObject(image, forKey: cle as NSString, cost: cout)
    }
    return image
  }

  /// Un fil du bois dans une lame : où il court, comment il ondule, ce qu'il pèse.
  private struct FilDeBois {
    let haut: CGFloat
    let creux: CGFloat
    let onde: CGFloat
    let phase: CGFloat
    let sombre: Bool
    let force: CGFloat
    let trait: CGFloat
  }

  private static func dessinerLeSol(_ matiere: Int, _ teinte: UIColor, choix: Rendu) -> UIImage? {
    let format = UIGraphicsImageRendererFormat.default()
    format.scale = 1
    format.preferredRange = .standard
    let joint = melange(teinte, UIColor(red: 0.04, green: 0.05, blue: 0.07, alpha: 1), 0.3)
    if matiere == 1 {
      /*
        UN PARQUET DE PHOTO — images de référence du patron (30/12/2026) : des lames
        de longueurs mêlées, jamais deux du même ton, un veinage qui se devine. L'image
        couvre 2,60 m sur 1,30 : la répétition ne se voit plus. Le tirage est fixe :
        le même parquet à chaque ouverture.
      */
      let taille = CGSize(width: 1536, height: 768)
      return UIGraphicsImageRenderer(size: taille, format: format).image { ctx in
        let c = ctx.cgContext
        var graine: UInt64 = 0x51_7CC1_B727_220A
        func hasard() -> CGFloat {
          graine = graine &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
          return CGFloat((graine >> 33) & 0xFF_FFFF) / CGFloat(0xFF_FFFF)
        }
        let brun = UIColor(red: 0.25, green: 0.15, blue: 0.08, alpha: 1)
        let miel = UIColor(red: 0.86, green: 0.62, blue: 0.38, alpha: 1)
        let rangs = 8
        let lame = taille.height / CGFloat(rangs)
        for r in 0..<rangs {
          let y = CGFloat(r) * lame
          // Quatre lames par rang, de largeurs tirées au sort, qui bouclent d'un bord à l'autre.
          var longueurs: [CGFloat] = (0..<4).map { _ in 0.7 + hasard() * 0.8 }
          let somme = longueurs.reduce(0, +)
          longueurs = longueurs.map { $0 / somme * taille.width }
          var x = -hasard() * taille.width * 0.4
          for longueur in longueurs {
            let ton = (hasard() - 0.5) * 0.17
            let chaud = hasard() * 0.10
            let base = melange(teinte, miel, chaud)
            let fond = ton >= 0 ? melange(base, .white, ton) : melange(base, brun, -ton * 1.6)
            var fils: [FilDeBois] = []
            if choix.veinage {
              for _ in 0..<16 {
                let haut: CGFloat = hasard() * lame
                let creux: CGFloat = 1 + hasard() * 5
                let onde: CGFloat = 90 + hasard() * 180
                let phase: CGFloat = hasard() * 6.28
                let sombre: Bool = hasard() < 0.72
                let force: CGFloat = 0.05 + hasard() * 0.12
                let trait: CGFloat = 0.5 + hasard() * 1.6
                fils.append(FilDeBois(
                  haut: haut, creux: creux, onde: onde, phase: phase,
                  sombre: sombre, force: force, trait: trait))
              }
            }
            // Deux fois : la lame qui sort à gauche rentre à droite.
            for decalage in [CGFloat(0), taille.width] {
              let zone = CGRect(x: x + decalage, y: y, width: longueur, height: lame)
              guard zone.maxX > 0, zone.minX < taille.width else { continue }
              c.saveGState()
              c.clip(to: zone)
              c.setFillColor(fond.cgColor)
              c.fill(zone)
              for f in fils {
                let couleur = f.sombre ? melange(teinte, brun, 0.55) : melange(teinte, .white, 0.4)
                c.setStrokeColor(couleur.withAlphaComponent(f.force).cgColor)
                c.setLineWidth(f.trait)
                c.beginPath()
                var pas: CGFloat = 0
                while pas <= longueur + 12 {
                  let angle = Double(pas / f.onde + f.phase)
                  let ecart: CGFloat = CGFloat(sin(angle)) * f.creux
                  let q = CGPoint(x: zone.minX + pas, y: y + f.haut + ecart)
                  if pas == 0 { c.move(to: q) } else { c.addLine(to: q) }
                  pas += 12
                }
                c.strokePath()
              }
              c.setFillColor(brun.withAlphaComponent(0.42).cgColor)
              c.fill(CGRect(x: zone.minX, y: y, width: 2, height: lame))
              c.restoreGState()
            }
            x += longueur
          }
          c.setFillColor(brun.withAlphaComponent(0.36).cgColor)
          c.fill(CGRect(x: 0, y: y, width: taille.width, height: 2))
        }
      }
    }
    if matiere == 2 {
      let taille = CGSize(width: 256, height: 256)
      return UIGraphicsImageRenderer(size: taille, format: format).image { ctx in
        let c = ctx.cgContext
        c.setFillColor(teinte.cgColor)
        c.fill(CGRect(origin: .zero, size: taille))
        c.setStrokeColor(joint.cgColor)
        c.setLineWidth(3)
        c.move(to: CGPoint(x: 0, y: 1.5)); c.addLine(to: CGPoint(x: taille.width, y: 1.5))
        c.move(to: CGPoint(x: 1.5, y: 0)); c.addLine(to: CGPoint(x: 1.5, y: taille.height))
        c.strokePath()
      }
    }
    return nil
  }

  /// La dernière ombre peinte et son contour : changer la teinte d'un sol ne la refait pas (file du chantier seulement).
  private static var dernierePose: (contour: [CGPoint], image: UIImage)?

  /**
   L'image de l'ombre peinte : l'empreinte des sols, floutée deux fois. `x0`, `z0` :
   le coin de l'image. Tout se calcule sur le processeur : le flou de CoreImage
   faisait d'abord compiler ses propres programmes à la carte graphique, et la
   maquette entière attendait derrière (plus de sept secondes, une fois sur l'iPhone
   simulé, 31/12/2026).
   */
  private static func imageDeLaPose(
    _ tris: [[CGPoint]], taille: CGSize, k: CGFloat, x0: CGFloat, z0: CGFloat
  ) -> UIImage? {
    let l = Int(taille.width), h = Int(taille.height)
    guard l > 0, h > 0, l <= 4096, h <= 4096 else { return nil }
    var nette = [UInt8](repeating: 0, count: l * h)
    let peinte = nette.withUnsafeMutableBytes { m -> Bool in
      guard let c = CGContext(
        data: m.baseAddress, width: l, height: h, bitsPerComponent: 8, bytesPerRow: l,
        space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue)
      else { return false }
      // Première ligne en haut, comme à l'écran.
      c.translateBy(x: 0, y: CGFloat(h))
      c.scaleBy(x: 1, y: -1)
      c.setFillColor(gray: 1, alpha: 1)
      c.setStrokeColor(gray: 1, alpha: 1)
      // Le trait déborde des sols jusqu'au nu extérieur des murs.
      c.setLineWidth(0.36 * k)
      c.setLineJoin(.round)
      for t in tris {
        c.beginPath()
        for (rang, p) in t.enumerated() {
          let q = CGPoint(x: (p.x - x0) * k, y: (p.y - z0) * k)
          if rang == 0 { c.move(to: q) } else { c.addLine(to: q) }
        }
        c.closePath()
        c.drawPath(using: .fillStroke)
      }
      return true
    }
    guard peinte, let serree = floutee(nette, l, h, 0.14 * k), let large = floutee(nette, l, h, 0.7 * k) else { return nil }
    // Un brun presque noir, plus ou moins couvrant : la serrée par-dessus la large.
    var pixels = [UInt8](repeating: 0, count: l * h * 4)
    for i in 0..<(l * h) {
      let s = Float(serree[i]) / 255 * 0.34
      let a = s + Float(large[i]) / 255 * 0.30 * (1 - s)
      pixels[i * 4] = UInt8(a * 0.12 * 255 + 0.5)
      pixels[i * 4 + 1] = UInt8(a * 0.10 * 255 + 0.5)
      pixels[i * 4 + 2] = UInt8(a * 0.08 * 255 + 0.5)
      pixels[i * 4 + 3] = UInt8(a * 255 + 0.5)
    }
    guard let source = CGDataProvider(data: Data(pixels) as CFData), let espace = CGColorSpace(name: CGColorSpace.sRGB),
      let image = CGImage(
        width: l, height: h, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: l * 4, space: espace,
        bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue),
        provider: source, decode: nil, shouldInterpolate: true, intent: .defaultIntent)
    else { return nil }
    return UIImage(cgImage: image)
  }

  /// Un flou doux : trois moyennes glissantes valent une gaussienne, à l'œil près.
  private static func floutee(_ v: [UInt8], _ l: Int, _ h: Int, _ sigma: CGFloat) -> [UInt8]? {
    let cote = UInt32(max(1, Int((sigma * 1.88 + 0.5).rounded()))) | 1
    var de = v
    var vers = [UInt8](repeating: 0, count: v.count)
    for _ in 0..<3 {
      let faute = de.withUnsafeMutableBytes { a in
        vers.withUnsafeMutableBytes { b -> vImage_Error in
          var source = vImage_Buffer(data: a.baseAddress, height: vImagePixelCount(h), width: vImagePixelCount(l), rowBytes: l)
          var sortie = vImage_Buffer(data: b.baseAddress, height: vImagePixelCount(h), width: vImagePixelCount(l), rowBytes: l)
          return vImageBoxConvolve_Planar8(&source, &sortie, nil, 0, 0, cote, cote, 0, vImage_Flags(kvImageEdgeExtend))
        }
      }
      guard faute == kvImageNoError else { return nil }
      swap(&de, &vers)
    }
    return de
  }

  /**
   LA MAISON EST POSÉE, ELLE NE FLOTTE PLUS — une ombre douce tout autour, comme
   sur une photo de maquette. Dessinée une fois, à plat, d'après les sols : une
   ombre serrée au pied des murs, une plus large qui se perd.
   */
  private static func noeudDeLaPose(_ v: [Float]) -> SCNNode? {
    var tris: [[CGPoint]] = []
    var x0 = CGFloat.infinity, z0 = CGFloat.infinity, x1 = -CGFloat.infinity, z1 = -CGFloat.infinity
    var y: Float = 0
    var i = 0
    while i + 6 <= v.count {
      let n = entier(v[i + 5])
      i += 6
      guard n > 0, i + n * 9 <= v.count else { break }
      for t in 0..<n {
        let pts: [CGPoint] = (0..<3).map { k in
          CGPoint(x: CGFloat(v[i + t * 9 + k * 3]), y: CGFloat(v[i + t * 9 + k * 3 + 2]))
        }
        guard pts.allSatisfy({ $0.x.isFinite && $0.y.isFinite }) else { continue }
        for p in pts {
          x0 = min(x0, p.x); x1 = max(x1, p.x); z0 = min(z0, p.y); z1 = max(z1, p.y)
        }
        y = v[i + t * 9 + 1]
        tris.append(pts)
      }
      i += n * 9
    }
    guard !tris.isEmpty, x1 - x0 < 300, z1 - z0 < 300, y.isFinite else { return nil }
    let contour = tris.flatMap { $0 }
    let marge: CGFloat = 2.6
    let l = x1 - x0 + 2 * marge, h = z1 - z0 + 2 * marge
    let k = 768 / max(l, h)
    let taille = CGSize(width: max(1, (l * k).rounded()), height: max(1, (h * k).rounded()))
    let image: UIImage
    if let deja = dernierePose, deja.contour == contour {
      image = deja.image
    } else {
      guard let neuve = imageDeLaPose(tris, taille: taille, k: k, x0: x0 - marge, z0: z0 - marge) else { return nil }
      dernierePose = (contour, neuve)
      image = neuve
    }
    let plan = SCNPlane(width: l, height: h)
    let m = SCNMaterial()
    m.lightingModel = .constant
    m.diffuse.contents = image
    m.blendMode = .alpha
    m.writesToDepthBuffer = false
    plan.materials = [m]
    let n = SCNNode(geometry: plan)
    n.name = NOEUD_POSE
    n.eulerAngles = SCNVector3(x: -Float.pi / 2, y: 0, z: 0)
    n.position = SCNVector3(x: Float((x0 + x1) / 2), y: y - 0.03, z: Float((z0 + z1) / 2))
    n.renderingOrder = -5
    n.castsShadow = false
    return n
  }

  private static func noeudsDesSols(_ v: [Float], choix: Rendu) -> [SCNNode] {
    var i = 0
    var out: [SCNNode] = []
    while i + 6 <= v.count {
      let matiere = entier(v[i])
      let sens = entier(v[i + 1])
      /*
        UN SOL DE MATIÈRE RÉELLE : le chêne clair d'un parquet renvoie six à
        sept dixièmes de la lumière, pas tout. Plafonné à sept dixièmes, il
        cesse de sortir délavé, d'un pêche d'écran.
      */
      let brute = UIColor(
        red: CGFloat(v[i + 2]), green: CGFloat(v[i + 3]), blue: CGFloat(v[i + 4]), alpha: 1)
      let teinte = choix.albedoSol.map { Self.teinteReelle(brute, plafond: $0) } ?? brute
      let n = entier(v[i + 5])
      i += 6
      // Un tableau tronqué ne doit pas faire tomber l'application.
      guard n > 0, i + n * 9 <= v.count else { break }
      let (long, large) = tuile(matiere)
      var sommets: [SCNVector3] = []
      var uv: [CGPoint] = []
      var indices: [Int32] = []
      for t in 0..<n {
        for k in 0..<3 {
          let b = i + t * 9 + k * 3
          let x = v[b], y = v[b + 1], z = v[b + 2]
          sommets.append(SCNVector3(x: x, y: y, z: z))
          // Les coordonnées de texture sont le MONDE, à l'échelle de la
          // tuile : les lames courent le long de x ou de z, jamais le long
          // de la pièce approximée.
          let leLong = CGFloat(sens == 0 ? x : z)
          let enTravers = CGFloat(sens == 0 ? z : x)
          uv.append(CGPoint(x: leLong / long, y: enTravers / large))
          indices.append(Int32(sommets.count - 1))
        }
      }
      i += n * 9
      let normales = [SCNVector3](repeating: SCNVector3(x: 0, y: 1, z: 0), count: sommets.count)
      let g = SCNGeometry(
        sources: [
          SCNGeometrySource(vertices: sommets),
          SCNGeometrySource(normals: normales),
          SCNGeometrySource(textureCoordinates: uv),
        ],
        elements: [SCNGeometryElement(indices: indices, primitiveType: .triangles)])
      let m = SCNMaterial()
      m.lightingModel = .lambert
      m.isDoubleSided = true
      m.locksAmbientWithDiffuse = true
      if let image = imageDuSol(matiere, teinte, choix: choix) {
        m.diffuse.contents = image
        m.diffuse.wrapS = .repeat
        m.diffuse.wrapT = .repeat
        m.diffuse.mipFilter = .linear
        m.diffuse.minificationFilter = .linear
        m.diffuse.magnificationFilter = .linear
        m.diffuse.maxAnisotropy = 8
      } else {
        m.diffuse.contents = teinte
      }
      g.materials = [m]
      let noeud = SCNNode(geometry: g)
      // Un sol reçoit les ombres, il n'en porte pas.
      noeud.castsShadow = false
      out.append(noeud)
    }
    return out
  }
}

/** Le gestionnaire qui expose la vue à React Native. */
/**
 * LA RÉGIE DE LA VISITE — la caméra, posée sans passer par les propriétés.
 * Voir `RoomScanVisite.cle`.
 */
@objc(RoomScanVisiteRegie)
final class RoomScanVisiteRegie: NSObject {
  @objc static func requiresMainQueueSetup() -> Bool { false }

  @objc func camera(_ cle: String, valeurs: [NSNumber]) {
    DispatchQueue.main.async {
      if let vue = RoomScanVisite.parCle(cle) {
        vue.poserCamera(valeurs)
      } else {
        RoomScanVisite.attendre(cle, camera: valeurs)
      }
    }
  }

  @objc func orbite(_ cle: String, valeurs: [NSNumber]) {
    DispatchQueue.main.async {
      if let vue = RoomScanVisite.parCle(cle) {
        vue.poserOrbite(valeurs)
      } else {
        RoomScanVisite.attendre(cle, orbite: valeurs)
      }
    }
  }

  /** L'objet dans la main, et ce qui s'efface devant le mur : voir `RoomScanVisite.tenir`. */
  @objc func tenir(_ cle: String, objet: String, flux: [NSNumber], place: [NSNumber]) {
    let f = flux.map { $0.floatValue }
    let p = place.map { $0.floatValue }
    DispatchQueue.main.async { RoomScanVisite.quandElleEstLa(cle) { $0.tenir(objet, flux: f, place: p) } }
  }

  @objc func bouger(_ cle: String, objet: String, place: [NSNumber]) {
    let p = place.map { $0.floatValue }
    DispatchQueue.main.async { RoomScanVisite.quandElleEstLa(cle) { $0.bouger(objet, place: p) } }
  }

  @objc func lacher(_ cle: String, objet: String) {
    DispatchQueue.main.async { RoomScanVisite.quandElleEstLa(cle) { $0.lacher(objet) } }
  }

  @objc func estomper(_ cle: String, objets: [String], opacite: NSNumber, duree: NSNumber) {
    DispatchQueue.main.async {
      RoomScanVisite.quandElleEstLa(cle) {
        $0.estomper(objets, opacite: CGFloat(opacite.doubleValue), duree: duree.doubleValue / 1000)
      }
    }
  }

  /** Le passage du plan à la maquette, ou l'inverse : voir `RoomScanVisite.passer`. */
  @objc func passer(
    _ cle: String, poses: [NSNumber], kVers: NSNumber, pivot: NSNumber, duree: NSNumber, repart: Bool,
    fini: @escaping RCTResponseSenderBlock
  ) {
    DispatchQueue.main.async {
      guard let vue = RoomScanVisite.parCle(cle) else {
        fini([false])
        return
      }
      vue.passer(
        poses: poses.map { $0.floatValue }, kVers: kVers.floatValue, pivot: pivot.floatValue,
        duree: duree.doubleValue / 1000, repart: repart, fini: { fini([$0]) })
    }
  }

  /** La visite attend que la maquette soit prête : voir `quandLaCarteEstLibre`, côté JavaScript. */
  @objc func carteLibre(_ libre: @escaping RCTResponseSenderBlock) {
    DispatchQueue.main.async { RoomScanVisite.quandLaCarteEstLibre { libre([]) } }
  }

  @objc func levee(_ cle: String, k: NSNumber, solY: NSNumber) {
    DispatchQueue.main.async {
      if let vue = RoomScanVisite.parCle(cle) {
        vue.poserLevee(k, solY: solY)
      } else {
        RoomScanVisite.attendre(cle, levee: k, solY: solY)
      }
    }
  }
}

@objc(RoomScanVisiteManager)
final class RoomScanVisiteManager: RCTViewManager {
  override static func requiresMainQueueSetup() -> Bool { true }
  override func view() -> UIView! { RoomScanVisite() }
}

/**
 * LA VUE DE SCENEKIT, SANS ATTENDRE LA CARTE GRAPHIQUE. Changer sa taille ou ses
 * bords pendant la première image attend que celle-ci soit finie, l'écran figé :
 * 1 à 8 s mesurées sur l'iPhone simulé. On le lui dit donc ensuite.
 */
private final class VueTenue: SCNView {
  private var bordsChanges = false
  private var tailleChangee = false
  /// La première image se prépare.
  var occupee = false {
    didSet {
      guard oldValue, !occupee else { return }
      if bordsChanges { super.safeAreaInsetsDidChange() }
      if tailleChangee { setNeedsLayout() }
      bordsChanges = false
      tailleChangee = false
    }
  }

  override func safeAreaInsetsDidChange() {
    if occupee { bordsChanges = true } else { super.safeAreaInsetsDidChange() }
  }

  override func layoutSubviews() {
    if occupee { tailleChangee = true } else { super.layoutSubviews() }
  }
}

/**
 * CE QUE LA CARTE GRAPHIQUE A VRAIMENT DESSINÉ pendant un passage — le film de
 * l'iPhone simulé manque des images ; elle, non. Muet, sauf lancé par nos essais
 * avec `-journal-passage YES` (voir `tools/film-passage`).
 */
final class JournalDuPassage {
  static let partage = JournalDuPassage()
  private let plume = DispatchQueue(label: "journal.passage")
  private let cahier: FileHandle?

  private init() {
    guard UserDefaults.standard.bool(forKey: "journal-passage") else {
      cahier = nil
      return
    }
    let url = FileManager.default.temporaryDirectory.appendingPathComponent("passage.log")
    FileManager.default.createFile(atPath: url.path, contents: nil)
    cahier = try? FileHandle(forWritingTo: url)
  }

  func noter(_ quoi: @autoclosure () -> String, a t: Double = Date().timeIntervalSince1970) {
    guard let cahier = cahier else { return }
    let ligne = String(format: "%.4f ", t) + quoi() + "\n"
    plume.async { cahier.write(Data(ligne.utf8)) }
  }
}
