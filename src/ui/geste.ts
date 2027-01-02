/**
 * QUAND UN DOIGT GLISSE, ET QUAND IL TAPE.
 *
 * Un tap n'est jamais immobile. Une main qui vise dérive de deux à six
 * points, et davantage debout, en marchant, ou avec des gants de chantier —
 * c'est-à-dire dans toutes les conditions où l'on se sert de cette
 * application. Le système d'exploitation le sait : iOS ne déclare un
 * glissement qu'à DIX POINTS de translation, Android à huit
 * (`ViewConfiguration.touchSlop`).
 *
 * L'app, elle, en comptait quatre — et pas en distance : en somme des deux
 * axes. Trois points de tremblement sur chaque axe font six, et le geste
 * partait. On tapait une pièce pour la choisir, et on la déplaçait de cinq
 * centimètres ; on tapait un mur, et le plan se mettait à glisser sous le
 * doigt. Le défaut ne se voit pas à la lecture du code : il se voit au
 * doigt, et il se mesure ici.
 *
 * LA SOMME DES AXES N'EST PAS UNE DISTANCE. |dx| + |dy| vaut jusqu'à une
 * fois et demie la vraie distance — un même geste en diagonale déclenchait
 * donc plus tôt qu'un geste droit, ce que personne n'a jamais demandé.
 */

/**
 * Ce qu'il faut parcourir pour qu'un appui devienne un glissement (points).
 *
 * Dix, comme iOS. C'est le seul chiffre de ce fichier, et il vaut pour tous
 * les gestes de l'app : le plan qu'on promène, la pièce qu'on tire, la
 * maquette qu'on tourne. Un seuil par endroit, c'est un endroit qui tremble
 * plus que les autres sans que personne sache pourquoi.
 */
export const GLISSEMENT_MIN = 10;

/** Le doigt a-t-il vraiment glissé ? */
export function estUnGlissement(dx: number, dy: number, seuil = GLISSEMENT_MIN) {
  return Math.hypot(dx, dy) > seuil;
}

/**
 * Le doigt a-t-il TAPÉ ?
 *
 * C'est exactement le contraire d'un glissement, et ce n'est pas un détail
 * d'écriture : deux seuils différents laisseraient entre eux une zone morte
 * où le geste ne serait ni l'un ni l'autre — le doigt se lève, et il ne se
 * passe rien du tout.
 */
export function estUnTap(dx: number, dy: number, seuil = GLISSEMENT_MIN) {
  return !estUnGlissement(dx, dy, seuil);
}

/**
 * LE VERROU DU SLOP — pour les gestes qui prennent la main dès l'appui.
 *
 * Une poignée sait qu'on la vise : elle s'empare du toucher au POSER, sans
 * attendre un mouvement. Rien ne la protège donc du tremblement — et
 * appliquer le déplacement dès le premier pixel, c'est déplacer le meuble de
 * cinq centimètres à chaque fois qu'on le tape pour le choisir.
 *
 * Ce petit verrou reste fermé tant que le doigt n'a pas franchi le seuil, et
 * ne se referme plus ensuite : un geste qui revient sur ses pas continue de
 * suivre le doigt, comme il se doit.
 *
 * ON N'EFFACE PAS LA COURSE UNE FOIS LE SEUIL PASSÉ. Le déplacement rendu
 * est celui du doigt depuis l'appui, dix points compris — l'objet rattrape
 * donc son retard d'un coup, exactement comme le fait iOS. L'autre école
 * (repartir de zéro au franchissement) ne saute pas, mais laisse l'objet
 * en retard de dix points sur le doigt pour toujours : dans une application
 * où l'on relève des cotes, dix points valent dix centimètres.
 */
export function creerSeuil(seuil = GLISSEMENT_MIN) {
  let ouvert = false;
  return {
    /** À chaque nouvelle prise : le verrou se referme. */
    reprendre() {
      ouvert = false;
    },
    /** Le doigt a-t-il assez bougé pour qu'on applique son geste ? */
    franchi(dx: number, dy: number) {
      if (!ouvert && estUnGlissement(dx, dy, seuil)) ouvert = true;
      return ouvert;
    },
  };
}

/**
 * CE QU'ON A DÉJÀ EN MAIN SE RÈGLE À PETITS PAS (points, ms).
 *
 * Un débutant approche sa table du mur, huit points : rien ne bouge, et la fiche
 * se ferme, puisque sous dix points tout est un appui. Ce qui est choisi, on ne
 * le vise plus, on le déplace : six points suffisent, pourvu que le doigt y ait
 * mis le temps d'un geste — un appui est déjà levé. Entre quatre points et le
 * déplacement, ce n'est ni l'un ni l'autre : rien ne bouge, et rien ne se ferme.
 */
export const GLISSE_EN_MAIN = 6;
export const APPUI_MAX_MS = 180;
const HESITE = 4;

/** Le verrou d'une poignée : comme `creerSeuil`, et plus fin dès que le geste prend son temps. */
export function creerPrise() {
  const franc = creerSeuil();
  let depuis = 0;
  let ouvert = false;
  return {
    reprendre() {
      franc.reprendre();
      ouvert = false;
      depuis = Date.now();
    },
    franchi(dx: number, dy: number) {
      if (!ouvert) ouvert = franc.franchi(dx, dy) || (estUnGlissement(dx, dy, GLISSE_EN_MAIN) && Date.now() - depuis >= APPUI_MAX_MS);
      return ouvert;
    },
    /** Il a bougé plus qu'un appui : ce qu'on tient reste choisi. */
    hesite: (dx: number, dy: number) => ouvert || estUnGlissement(dx, dy, HESITE),
  };
}

/**
 * CE QUE DEUX DOIGTS DOIVENT VRILLER AVANT QUE LE PLAN TOURNE (radians).
 *
 * Accepté par le patron : pincer pour zoomer ne fait plus tourner le plan. Une
 * main qui écarte deux doigts les vrille toujours de quelques degrés, et le
 * plan sortait de travers de chaque zoom. Douze degrés : plus que cette dérive,
 * assez peu pour qu'une rotation voulue réponde tout de suite.
 */
export const TORSION_MIN = (12 * Math.PI) / 180;

/**
 * L'ÉCART SOUS LEQUEL LA ROTATION NE SE LIT PLUS (points) : un centimètre.
 * Plus près, deux doigts qui tremblent de deux millimètres vrillent leur ligne
 * de plus de douze degrés, et le plan tournait sans qu'on l'ait voulu.
 */
export const ECART_DE_TORSION = 60;

/** Un pincement en cours : l'angle d'où se compte sa rotation, si elle a commencé, et où elle en est. */
export interface Torsion {
  a0: number;
  libre: boolean;
  tourne: number;
}

/**
 * De combien le plan tourne quand la ligne des doigts est à `angle`.
 *
 * Au franchissement, `a0` avance du seuil : la rotation PART DE ZÉRO, et le
 * plan ne rattrape pas les douze degrés d'un coup. Il prend au contraire tout
 * ce qui dépasse, même quand une seule image franchit le seuil de loin : sans
 * quoi l'angle rendu dépendrait de la cadence des images. Une fois libre, elle
 * le reste : revenir sur ses pas ne remet pas le plan en prise.
 *
 * Doigts trop proches, le plan garde l'angle qu'il a, et le compte repart de
 * là quand ils s'écartent.
 */
export function torsionDuPincement(t: Torsion, angle: number, ecart: number): number {
  if (ecart < ECART_DE_TORSION) {
    t.a0 = angle - t.tourne;
    return t.tourne;
  }
  let twist = angle - t.a0;
  if (twist > Math.PI) twist -= 2 * Math.PI;
  if (twist < -Math.PI) twist += 2 * Math.PI;
  if (!t.libre && Math.abs(twist) <= TORSION_MIN) return 0;
  if (!t.libre) {
    const seuil = Math.sign(twist) * TORSION_MIN;
    t.libre = true;
    t.a0 += seuil;
    twist -= seuil;
  }
  t.tourne = twist;
  return twist;
}

/** Où était le doigt, sur l'écran : ce qu'on a le droit de garder d'un évènement. */
export interface PlaceDuDoigt {
  nativeEvent: { pageX: number; pageY: number };
}

/**
 * GARDER LA PLACE DU DOIGT, JAMAIS L'ÉVÈNEMENT — relevé du patron : « si je
 * fais un glisser déposer dans Dessiner, une page d'erreur apparaît ». React
 * Native recycle ses évènements : sitôt le gestionnaire rendu, `nativeEvent`
 * vaut `null`. L'appui y échappe (`Touchable` appelle `persist`), pas le
 * glissé : relu au lâcher, il faisait tomber l'écran. Ni le navigateur ni les
 * épreuves ne recyclent rien, et personne ne l'avait vu.
 */
export const placeDuDoigt = (e: PlaceDuDoigt): PlaceDuDoigt => ({
  nativeEvent: { pageX: e.nativeEvent.pageX, pageY: e.nativeEvent.pageY },
});
