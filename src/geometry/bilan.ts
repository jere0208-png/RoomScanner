/**
 * LE BILAN DU RELEVÉ — ce que le balayage a donné, et ce qu'il vaut.
 *
 * Relevé du patron : « améliore encore nativement l'application pour être au
 * top de la concurrence ; on doit proposer mieux, repense la chose en
 * modernité et ludique ». Le moment de vérité d'une application de relevé,
 * c'est la seconde où le scan s'arrête : on veut savoir ce qu'on a, et si
 * c'est bon. Un bandeau « 3 pièces · 48 m² » le disait à moitié.
 *
 * Le bilan compte (pièces, mètres carrés, murs, portes, fenêtres, meubles)
 * et NOTE le relevé sur cent, sur ce qui fait sa valeur pour la suite :
 *
 *   — STRUCTURE (35) : les pièces se referment-elles ? Un contour ouvert
 *     n'a pas de surface, ni de plan juste ;
 *   — PRÉCISION (25) : la confiance que RoomPlan accorde à chaque mur ;
 *   — MURS EN IMAGE (20) : la part des murs que l'orthophoto a habillés —
 *     la 3D à l'identique en dépend ;
 *   — SOL EN IMAGE (12) et PLAFOND MESURÉ (8) : ce qui fait une pièce
 *     reconnaissable et une hauteur sûre.
 *
 * Trois étoiles, une mention, et pour le critère le plus faible UN conseil
 * — le geste qui le corrige au prochain passage. On n'invente rien : chaque
 * point se lit dans ce que le relevé contient.
 *
 * LA PIÈCE QUI MANQUE COMPTE AUSSI — tour 5, testeur scan : un mur oublié
 * dans le séjour, une autre pièce close à côté, et le séjour disparaît du
 * plan. Le bilan divisait les pièces fermées par les pièces TROUVÉES :
 * « 90, Excellent, 1 pièce », et rien d'autre à redire que le plafond. Les
 * murs de la pièce perdue, eux, sont toujours là : voir `resteUnePieceOuverte`.
 */
import type { ObjectData } from 'react-native-room-scan';
import { pointInPolygon } from './appearance';
import { facesFermees, pointOnSeg, roomParts, type Pt, type RoomPart, type WallSeg } from './floorplan';

/** Ce que le bilan lit d'une pièce. */
export interface PieceDuBilan {
  id: string;
  /** Les murs qui la bordent, tels que la fin du scan les a rangés. */
  wallIds?: string[];
  floor?: { texture?: { texels?: readonly unknown[] } } | null;
  releve?: { plafond?: unknown | null } | null;
}

export type CleDuCritere =
  | 'structure'
  | 'precision'
  | 'murs'
  | 'sol'
  | 'plafond';

export interface CritereDuBilan {
  cle: CleDuCritere;
  libelle: string;
  points: number;
  sur: number;
}

export interface BilanDuReleve {
  pieces: number;
  /** Surface totale des pièces refermées, au mètre carré. */
  surface: number;
  /**
   * La même, au dixième — revue « Yasmine » : le bilan disait « 45 m² »,
   * l'en-tête « 44,9 m² » ; deux arrondis pour un chiffre sèment le doute.
   */
  surfaceAuDixieme?: number;
  /**
   * Celles qui sont vraiment fermées. Facultatif : un bilan composé à la main
   * peut ne pas le dire.
   */
  fermees?: number;
  /** Une pièce a été vue, mais ne s'est pas fermée : elle n'est pas au plan. */
  manque?: boolean;
  murs: number;
  portes: number;
  fenetres: number;
  meubles: number;
  /** De 0 à 100. */
  score: number;
  etoiles: 1 | 2 | 3;
  mention: 'Excellent' | 'Très bon' | 'Bon' | 'À compléter';
  criteres: CritereDuBilan[];
  /** Le geste qui relèverait le critère le plus faible ; rien si tout est bon. */
  conseil: string | null;
  /**
   * LE CRITÈRE DONT PARLE LE CONSEIL — tournée des testeurs : « Levez le
   * téléphone vers le plafond », et la bulle désignait « Couleur des murs ».
   * La carte cherchait de son côté le critère le plus faible, en PROPORTION,
   * quand le conseil suit les POINTS perdus. Une seule réponse, rendue ici.
   * Facultatif : un bilan composé à la main peut ne pas le dire.
   */
  cleDuConseil?: CleDuCritere | null;
}

const BAREME: Record<
  CleDuCritere,
  { sur: number; libelle: string; conseil: string }
> = {
  /*
    LA NOTE DIT SI LES COTES SONT FIABLES — revues « Marc », « Yasmine » et
    « Paul » : un relevé géométriquement parfait, sans couleur relevée,
    affichait « 60 / 100 · Bon ». La couleur des murs et du sol pesait 32
    points : un artisan lisait « mes cotes ne valent que 60 % ». Les
    pièces refermées et les murs bien vus font désormais la note ; la
    couleur ne compte presque plus.
  */
  structure: {
    sur: 55,
    libelle: 'Pièces refermées',
    // Le scan est fini quand on lit cette phrase : elle nomme le bouton qui
    // le reprend, au lieu de dire « avant de terminer ». Ses espaces ne
    // se coupent pas : « Scanner » commençait la ligne sans son guillemet.
    conseil:
      'Une pièce n’est pas fermée\u00a0: refaites «\u00a0Scanner une autre pièce\u00a0» en longeant tous ses murs.',
  },
  precision: {
    sur: 35,
    libelle: 'Murs bien vus',
    conseil:
      'Quelques murs ont été vus de loin : un passage lent, à un mètre, les fiabilise.',
  },
  /*
    PLUS DE « VRAIE IMAGE » — relevé du patron : « enlève la récupération
    exacte des couleurs et des décors ». Le relevé ne photographie plus les
    murs ni le sol : ce qu'il note, c'est d'en avoir lu la couleur.
  */
  murs: {
    sur: 2,
    libelle: 'Couleur des murs',
    conseil:
      'Balayez les murs à un ou deux mètres : leur couleur sera relevée.',
  },
  sol: {
    sur: 2,
    libelle: 'Couleur du sol',
    conseil:
      'Inclinez le téléphone vers le sol en marchant : sa couleur sera relevée.',
  },
  plafond: {
    sur: 6,
    libelle: 'Plafond mesuré',
    conseil:
      'Levez le téléphone vers le plafond un instant : sa hauteur sera mesurée.',
  },
};

const ORDRE: CleDuCritere[] = [
  'structure',
  'precision',
  'murs',
  'sol',
  'plafond',
];

/** La confiance d'un mur, de 0 à 1 : RoomPlan sait de quoi il doute. */
function confiance(w: WallSeg): number {
  if (w.confidence === 'low') return 0;
  if (w.confidence === 'medium') return 0.6;
  return 1;
}

/** En dessous, un poteau ou un retour de mur : pas le côté d'une pièce. */
const COTE_DE_PIECE = 1.5;
/** Le bout de couloir fait 0,90 m : tenu des deux côtés, il parle déjà. */
const BOUT_DE_COULOIR = 0.6;
/** Plus bas, un muret ou un garde-corps : il ne ferme pas de pièce. */
const HAUTEUR_DE_MUR = 1.5;
/** Deux murs qui se touchent, à la soudure près. */
const CONTACT = 0.05;

/**
 * RESTE-T-IL UNE PIÈCE OUVERTE ? — les murs qui ne bordent aucune pièce le
 * disent. Sur 621 bons relevés d'essai il n'en reste pas un ; quand une pièce
 * manque, il en reste près de sept mètres.
 *
 * Ne comptent pas : ce qui tient dans une pièce (un poteau, une cloison
 * libre), ce qui entoure un vide technique, un muret, un mur isolé dehors (vu
 * par une fenêtre), un petit retour. Il faut un angle — deux murs qui
 * tournent —, ou un mur accroché au plan.
 *
 * Limite connue : une pièce entourée de voisines fermées (un WC entre deux
 * chambres) ne laisse aucun mur derrière elle. Rien ne la trahit ici.
 */
function resteUnePieceOuverte(
  murs: readonly WallSeg[],
  parts: readonly RoomPart[],
  vuParLaPorte: boolean,
): boolean {
  const ranges = new Set(parts.flatMap(p => p.walls.map(w => w.id)));
  for (const f of facesFermees([...murs])) f.wallIds.forEach(id => ranges.add(id));
  const dansUnePiece = (w: WallSeg) => {
    const milieu = { x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 };
    return parts.some(p => !!p.surface && pointInPolygon(milieu, p.surface.pts));
  };
  const long = (w: WallSeg) => Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
  const touche = (p: Pt, w: WallSeg) => pointOnSeg(p, w.a, w.b).dist < CONTACT;
  const seTouchent = (u: WallSeg, v: WallSeg) =>
    touche(u.a, v) || touche(u.b, v) || touche(v.a, u) || touche(v.b, u);
  const tournent = (u: WallSeg, v: WallSeg) =>
    Math.abs((u.b.x - u.a.x) * (v.b.z - v.a.z) - (u.b.z - u.a.z) * (v.b.x - v.a.x)) >
    0.5 * long(u) * long(v);

  const auPlan = murs.filter(w => ranges.has(w.id));
  let restent = murs.filter(w => !ranges.has(w.id) && w.height >= HAUTEUR_DE_MUR && !dansUnePiece(w));
  while (restent.length > 0) {
    const groupe = [restent[0]];
    restent = restent.slice(1);
    for (let k = 0; k < groupe.length; k++) {
      const voisins = restent.filter(w => seTouchent(w, groupe[k]));
      groupe.push(...voisins);
      restent = restent.filter(w => !voisins.includes(w));
    }
    const longueur = groupe.reduce((s, w) => s + long(w), 0);
    if (longueur >= COTE_DE_PIECE && groupe.some(u => groupe.some(v => tournent(u, v)))) return true;
    /*
      UN MUR DROIT NE SUFFIT PAS QUAND ON A VU PAR UNE PORTE. Le long mur du
      couloir borde la pièce scannée et sa voisine, écartée parce qu'on n'y
      est pas entré : son bout dépasse, et la pièce scannée est bien fermée.
      La voisine a déjà son message (« entrez-y pour la scanner »).
    */
    if (vuParLaPorte) continue;
    const attaches = groupe
      .flatMap(w => [w.a, w.b])
      .filter(p => auPlan.some(v => touche(p, v))).length;
    if (attaches >= 1 && longueur >= COTE_DE_PIECE) return true;
    if (attaches >= 2 && longueur >= BOUT_DE_COULOIR) return true;
  }
  return false;
}

export function bilanDuReleve(e: {
  rooms: readonly PieceDuBilan[];
  walls: readonly WallSeg[];
  openings: readonly WallSeg[];
  objects: readonly ObjectData[];
  /** Des murs vus par une porte ont été écartés (voir `geometry/traversee`). */
  vuParLaPorte?: boolean;
  /** Celui qui appelle SAIT qu'il manque une pièce (un passage de plus raté). */
  manque?: boolean;
}): BilanDuReleve | null {
  const murs = e.walls.filter(w => w.type === 'wall');
  if (murs.length === 0) return null;
  const pieces = e.rooms.length;
  /*
    LES MURS DE CHAQUE PIÈCE SONT CEUX QU'ELLE NOMME — revue « Amandine » :
    le bilan cherchait les murs d'une pièce par leur `roomId`, que la fin du
    scan ne pose jamais. Toute pièce y valait 0 m² : « 0 m² », « Pièces
    refermées 0 », et le conseil de longer un mur manquant sur un studio
    parfaitement fermé.
  */
  const parts = roomParts(
    murs,
    e.rooms.map(r => ({ id: r.id, wallIds: r.wallIds })),
  );
  const surfaces = e.rooms.map(
    r => parts.find(p => p.roomId === r.id)?.surface ?? null,
  );
  const aires = surfaces.map(s => s?.area ?? 0);
  const refermees = surfaces.filter(s => !!s?.exact).length;
  const manque = !!e.manque || resteUnePieceOuverte(murs, parts, !!e.vuParLaPorte);
  const surface = Math.round(aires.reduce((s, a) => s + a, 0));
  const part = (n: number, d: number) =>
    d > 0 ? Math.max(0, Math.min(1, n / d)) : 0;

  const fractions: Record<CleDuCritere, number> = {
    structure: part(refermees, pieces + (manque ? 1 : 0)),
    precision: murs.reduce((s, w) => s + confiance(w), 0) / murs.length,
    murs: part(murs.filter(w => !!w.color).length, murs.length),
    // Une couleur de sol RELEVÉE : sa grille le prouve (un sol sans relevé
    // peut porter une teinte par défaut).
    sol: part(e.rooms.filter(r => !!r.floor?.texture?.texels?.length).length, pieces),
    plafond: part(e.rooms.filter(r => !!r.releve?.plafond).length, pieces),
  };
  const criteres = ORDRE.map(cle => ({
    cle,
    libelle: BAREME[cle].libelle,
    sur: BAREME[cle].sur,
    points: Math.round(BAREME[cle].sur * fractions[cle]),
  }));
  const score = Math.max(
    0,
    Math.min(
      100,
      criteres.reduce((s, c) => s + c.points, 0),
    ),
  );
  /*
    UNE PIÈCE OUVERTE PASSE AVANT TOUT LE RESTE. Une perdue sur dix ne coûte
    que cinq points : la note resterait « Excellent », et le conseil, qui suit
    les points, parlerait du plafond. Or il manque une pièce entière au plan.
  */
  const ouverte = fractions.structure < 1;
  // Le conseil vise le critère qui perd le plus de points — s'il en perd vraiment.
  const faible = [...criteres].sort(
    (a, b) => b.sur - b.points - (a.sur - a.points),
  )[0];
  const cleDuConseil = ouverte
    ? 'structure'
    : faible && faible.sur - faible.points >= Math.max(3, faible.sur * 0.3)
      ? faible.cle
      : null;
  return {
    pieces,
    fermees: refermees,
    manque,
    surface,
    surfaceAuDixieme: Math.round(aires.reduce((s, a) => s + a, 0) * 10) / 10,
    murs: new Set(murs.map(w => w.id.split('#')[0])).size,
    // Une façade de placard n'est pas une porte de la pièce.
    portes: e.openings.filter(o => o.type === 'door' && !o.placard).length,
    fenetres: e.openings.filter(o => o.type === 'window').length,
    meubles: e.objects.length,
    score,
    etoiles: score >= 85 && !ouverte ? 3 : score >= 60 ? 2 : 1,
    mention: ouverte
      ? 'À compléter'
      : score >= 85
        ? 'Excellent'
        : score >= 70
        ? 'Très bon'
        : score >= 50
        ? 'Bon'
        : 'À compléter',
    criteres,
    conseil: cleDuConseil && BAREME[cleDuConseil].conseil,
    cleDuConseil,
  };
}
