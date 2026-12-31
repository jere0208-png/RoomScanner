/**
 * CE QUE LE RELEVÉ CONTIENT — combien de pièces, combien de mètres carrés, et
 * s'il en manque une.
 *
 * Il portait aussi une note sur cent, des étoiles et un conseil par critère.
 * Relevé du patron (30/12/2026) : « je ne vois pas trop l'intérêt d'une
 * notation ». La page de fin de scan montre le plan ; il reste ici ce qui se
 * compte, et la seule question utile : une pièce est-elle restée ouverte ?
 *
 * LA PIÈCE QUI MANQUE COMPTE AUSSI — tour 5, testeur scan : un mur oublié
 * dans le séjour, une autre pièce close à côté, et le séjour disparaît du
 * plan. Les murs de la pièce perdue, eux, sont toujours là : voir
 * `resteUnePieceOuverte`.
 */
import { pointInPolygon } from './appearance';
import { facesFermees, pointOnSeg, roomParts, type Pt, type RoomPart, type WallSeg } from './floorplan';

/** Ce qu'on lit d'une pièce. */
export interface PieceDuBilan {
  id: string;
  /** Les murs qui la bordent, tels que la fin du scan les a rangés. */
  wallIds?: string[];
}

export interface BilanDuReleve {
  pieces: number;
  /** Surface des pièces, au dixième de mètre carré. */
  surface: number;
  /** Celles qui sont vraiment fermées. */
  fermees: number;
  /** Une pièce a été vue, mais ne s'est pas fermée : elle n'est pas au plan. */
  manque: boolean;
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
  /** Des murs vus par une porte ont été écartés (voir `geometry/traversee`). */
  vuParLaPorte?: boolean;
}): BilanDuReleve | null {
  const murs = e.walls.filter(w => w.type === 'wall');
  if (murs.length === 0) return null;
  /*
    LES MURS DE CHAQUE PIÈCE SONT CEUX QU'ELLE NOMME — revue « Amandine » :
    le bilan cherchait les murs d'une pièce par leur `roomId`, que la fin du
    scan ne pose jamais. Toute pièce y valait 0 m².
  */
  const parts = roomParts(
    murs,
    e.rooms.map(r => ({ id: r.id, wallIds: r.wallIds })),
  );
  const surfaces = e.rooms.map(r => parts.find(p => p.roomId === r.id)?.surface ?? null);
  return {
    pieces: e.rooms.length,
    surface: Math.round(surfaces.reduce((s, x) => s + (x?.area ?? 0), 0) * 10) / 10,
    fermees: surfaces.filter(s => !!s?.exact).length,
    manque: resteUnePieceOuverte(murs, parts, !!e.vuParLaPorte),
  };
}
