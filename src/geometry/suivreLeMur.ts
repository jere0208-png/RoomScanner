/**
 * CE QUI TIENT À UN MUR LE SUIT — novice : le studio meublé puis agrandi de
 * quarante centimètres, la cuisine, l'armoire et la corniche restaient au milieu,
 * à quarante centimètres du mur. Mur poussé, cote tapée ou coin tiré, une seule
 * règle, lue sur le plan d'avant et sur celui d'après :
 *
 * - le meuble dos au mur (ou du flanc) garde son écart au mur, et son angle si le
 *   mur a tourné ; sa chaise vient avec lui ;
 * - un flanc ne tire pas un élément hors de sa ligne : une cuisine ne se coupe pas ;
 * - le mur qui rentre pousse ce qu'il touche, sans rien enfoncer dans un voisin ;
 * - personne ne sort de la pièce, ne monte sur un autre ni ne vient devant une
 *   porte : plutôt que cela, il reste où il est, ou va à la place libre la plus proche ;
 * - la porte qui arrive avec son mur devant un meuble que rien ne tenait : il se décale
 *   d'un pas s'il en a la place ; sinon il reste, et la porte rougit ;
 * - au plafond, la corniche garde son retrait, le reste sa place relative.
 */
import type { ObjectData } from 'react-native-room-scan';
import { estVerrouille } from './alignement';
import type { CeilingFixture } from './ceiling';
import { demiFacesDe, facesDesMurs, glisseDessous, insidePoly, niveauDe, pointOnSeg, piecesSansNom, recadrerAuCadre, roomOf, segLength, solDesMurs, type DemiFaces, type PieceSansNom, type Pt, type RoomShape, type WallSeg } from './floorplan';
import { sAdosse } from './niche';
import { meublePose, pieceAMeubler } from './pieceAMeubler';
import { estFixe } from './pieceAVivre';
import { jugerSurPlace, placeQuiReste, type MeublePose, type PieceAMeubler } from './poseMeubles';
import { porteurDe } from './posesSurMeubles';
import { rubanPeripherique } from './ruban';
import { siegesDeLaTable } from './tablee';

export interface PlanQuiBouge {
  walls: WallSeg[];
  rooms: RoomShape[];
  openings: WallSeg[];
  objects: ObjectData[];
  ceiling: CeilingFixture[];
}

/** Jusqu'où un meuble est « contre » un mur (m) : le même écart que sous le doigt qui tire un bord. */
const ADOSSE = 0.12;
/** Jusqu'où une lampe tient au mur plutôt qu'à la pièce (m). */
const PRES_DU_MUR = 0.35;
const PARALLELE = Math.cos((8 * Math.PI) / 180);

interface Ligne {
  a: Pt;
  u: Pt;
  n: Pt;
  L: number;
}
const ligneDe = (w: WallSeg): Ligne | null => {
  const L = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
  if (L < 0.05) return null;
  const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
  return { a: w.a, u, n: { x: -u.z, z: u.x }, L };
};
const surLaNormale = (l: Ligne, p: Pt) => (p.x - l.a.x) * l.n.x + (p.z - l.a.z) * l.n.z;
const leLong = (l: Ligne, p: Pt) => (p.x - l.a.x) * l.u.x + (p.z - l.a.z) * l.u.z;
const pareil = (p: Pt, q: Pt, e = 1e-6) => Math.hypot(p.x - q.x, p.z - q.z) < e;
const centre = (o: ObjectData): Pt => ({ x: o.transform[12], z: o.transform[14] });
const memePlace = (a: ObjectData, b: ObjectData) => a.transform.every((v, i) => Math.abs(v - b.transform[i]) < 1e-9);
const demiSur = (o: ObjectData, n: Pt): number => {
  const t = o.transform;
  const [lx, lz] = [Math.hypot(t[0], t[2]) || 1, Math.hypot(t[8], t[10]) || 1];
  return (Math.abs(t[0] * n.x + t[2] * n.z) / lx) * (o.width / 2) + (Math.abs(t[8] * n.x + t[10] * n.z) / lz) * (o.depth / 2);
};

/** Le mur d'avant, et ce qu'il est devenu du côté de cette pièce. */
interface Couple {
  av: Ligne;
  ap: Ligne;
  faceAv: DemiFaces;
  faceAp: DemiFaces;
  aFixe: boolean;
  bFixe: boolean;
}

/** Le déplacement d'un meuble : sa nouvelle place, et de combien il tourne. */
interface Pas {
  x: number;
  z: number;
  tour: number;
}
const enPas = (o: ObjectData, pas: Pas): ObjectData => {
  const t = [...o.transform];
  if (pas.tour !== 0) {
    const [c, s] = [Math.cos(pas.tour), Math.sin(pas.tour)];
    for (const k of [0, 8]) {
      const [x, z] = [t[k], t[k + 2]];
      [t[k], t[k + 2]] = [x * c - z * s, x * s + z * c];
    }
  }
  [t[12], t[14]] = [pas.x, pas.z];
  return { ...o, transform: t };
};

interface Contact {
  couple: Couple;
  cote: 1 | -1;
  /** Son dos, ou son devant ; sinon son flanc. */
  dos: boolean;
  jour: number;
}

export function suivreLesMursBouges(avant: PlanQuiBouge, apres: PlanQuiBouge): Pick<PlanQuiBouge, 'objects' | 'ceiling'> {
  const rendu = { objects: apres.objects, ceiling: apres.ceiling };
  const parIdAv = new Map(avant.walls.map((w) => [w.id, w]));
  const bouge = (w: WallSeg) => {
    const v = parIdAv.get(w.id);
    return !v || !pareil(v.a, w.a) || !pareil(v.b, w.b);
  };
  const niveaux = new Set(apres.walls.filter((w) => w.type === 'wall' && bouge(w)).map(niveauDe));
  for (const n of niveaux) {
    // D'un seul étage, la liste reste LA MÊME : les faces de ses murs, déjà lues pour le dessin, se retrouvent (`facesDesMurs`).
    const mursDe = (p: PlanQuiBouge) => (p.walls.every((w) => niveauDe(w) === n) ? p.walls : p.walls.filter((w) => niveauDe(w) === n));
    const duNiveau = (p: PlanQuiBouge) => ({
      walls: mursDe(p),
      rooms: p.rooms.filter((r) => niveauDe(r as { niveau?: number }) === n),
      openings: p.openings.filter((o) => niveauDe(o) === n),
    });
    const [av, ap] = [duNiveau(avant), duNiveau(apres)];
    // Le contour suffit : la place du nom, elle, se cherche quand le plan se dessine.
    const partsAv = new Map(piecesSansNom(av.walls, av.rooms).map((p) => [p.roomId, p]));
    const partsAp = new Map(piecesSansNom(ap.walls, ap.rooms).map((p) => [p.roomId, p]));
    const [facesAv, facesAp] = [facesDesMurs(av.walls), facesDesMurs(ap.walls)];
    const sol = solDesMurs(ap.walls);

    /** Ses murs qui ont bougé, chacun avec ce qu'il est devenu. */
    const couplesDe = (roomId: string): Couple[] => {
      const siens = new Set((av.rooms.find((r) => r.id === roomId)?.wallIds as string[] | undefined) ?? partsAv.get(roomId)?.walls.map((w) => w.id) ?? av.walls.map((w) => w.id));
      const neufs = partsAp.get(roomId)?.walls ?? ap.walls;
      return av.walls.flatMap((w) => {
        if (w.type !== 'wall' || !siens.has(w.id)) return [];
        // Coupé au passage d'une voisine, il porte le nom de l'ancien et un numéro.
        const v = neufs.find((x) => x.id === w.id) ?? neufs.find((x) => x.id.startsWith(`${w.id}#`));
        const [l0, l1] = [ligneDe(w), v ? ligneDe(v) : null];
        if (!v || !l0 || !l1) return [];
        const sens = l0.u.x * l1.u.x + l0.u.z * l1.u.z;
        // Plus du quart de tour : ce n'est plus le même mur.
        if (sens < 0.5) return [];
        const droit = Math.abs(surLaNormale(l0, v.a)) < 1e-6 && Math.abs(surLaNormale(l0, v.b)) < 1e-6;
        if (droit) return [];
        return [{ av: l0, ap: l1, faceAv: facesAv.get(w.id) ?? demiFacesDe(av.walls, w), faceAp: facesAp.get(v.id) ?? demiFacesDe(ap.walls, v), aFixe: pareil(w.a, v.a), bFixe: pareil(w.b, v.b) }];
      });
    };

    const objetsAv = new Map(avant.objects.map((o) => [o.id, o]));
    const pieces = new Set([...av.rooms.map((r) => r.id)]);
    // Un mur allongé dans sa ligne peut emmener sa porte le long de lui.
    const portesAv = new Map(av.openings.map((o) => [o.id, o]));
    const portes = ap.openings.filter((o) => {
      const v = portesAv.get(o.id);
      return o.type !== 'window' && !!v && !(pareil(v.a, o.a, 1e-4) && pareil(v.b, o.b, 1e-4));
    });
    const aUnePorte = (p?: PieceSansNom) => portes.some((o) => p?.walls.some((w) => pointOnSeg({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }, w.a, w.b).dist < 0.3));
    for (const roomId of pieces) {
      const [pAv, pAp] = [partsAv.get(roomId), partsAp.get(roomId)];
      const couples = couplesDe(roomId);
      if (couples.length === 0 && !aUnePorte(pAp)) continue;
      rendu.ceiling = plafondQuiSuit(roomId, couples, pAv, pAp, avant.ceiling, rendu.ceiling);
      const ici = rendu.objects.filter((o) => roomOf(o) === roomId);
      // Ce que le geste a déjà emmené (la voisine poussée d'un bloc) est à sa place.
      const aVoir = ici.filter((o) => {
        const v = objetsAv.get(o.id);
        return v && memePlace(v, o);
      });
      if (aVoir.length === 0) continue;
      const pas = meublesQuiSuiventIci(aVoir, ici, couples, pAv, pAp, av, ap, sol, portes);
      if (pas.size > 0) rendu.objects = rendu.objects.map((o) => pas.get(o.id) ?? o);
    }
  }
  return rendu;
}

function contactsDe(o: ObjectData, couples: Couple[]): Contact[] {
  const c = centre(o);
  const ez = { x: o.transform[8], z: o.transform[10] };
  const lz = Math.hypot(ez.x, ez.z) || 1;
  return couples.flatMap((couple) => {
    const { av } = couple;
    const s = leLong(av, c);
    if (s < 0 || s > av.L) return [];
    const surN = Math.abs(ez.x * av.n.x + ez.z * av.n.z) / lz;
    const surU = Math.abs(ez.x * av.u.x + ez.z * av.u.z) / lz;
    if (Math.max(surN, surU) < PARALLELE) return [];
    const d = surLaNormale(av, c);
    const cote = d >= 0 ? 1 : -1;
    const jour = Math.abs(d) - demiSur(o, av.n) - (cote > 0 ? couple.faceAv.plus : couple.faceAv.moins);
    return Math.abs(jour) <= ADOSSE ? [{ couple, cote, dos: surN > surU, jour }] : [];
  });
}

/** Où le meuble doit aller pour garder, à chacun de ces murs, l'écart qu'il avait. */
function pasDe(o: ObjectData, contacts: Contact[]): Pas {
  const c = centre(o);
  // Le mur de son dos mène ; les autres ne font que le pousser de leur côté.
  const [meneur, ...autres] = [...contacts].sort((p, q) => Number(q.dos) - Number(p.dos) || Math.abs(p.jour) - Math.abs(q.jour));
  const { av, ap, aFixe, bFixe } = meneur.couple;
  const tour = Math.atan2(av.u.x * ap.u.z - av.u.z * ap.u.x, av.u.x * ap.u.x + av.u.z * ap.u.z);
  const faceDe = (k: Contact, f: 'faceAv' | 'faceAp') => (k.cote > 0 ? k.couple[f].plus : k.couple[f].moins);
  const neuve = (k: Contact) => surLaNormale(k.couple.av, c) + k.cote * (faceDe(k, 'faceAp') - faceDe(k, 'faceAv'));
  let p: Pt;
  if (Math.abs(tour) < 1e-6) {
    const e = neuve(meneur) - surLaNormale(ap, c);
    p = { x: c.x + ap.n.x * e, z: c.z + ap.n.z * e };
  } else {
    const s0 = leLong(av, c);
    const s = aFixe ? s0 : bFixe ? ap.L - (av.L - s0) : (s0 / av.L) * ap.L;
    const demi = Math.min(demiSur(o, av.u), ap.L / 2);
    const t = Math.min(ap.L - demi, Math.max(demi, s));
    const d = neuve(meneur);
    p = { x: ap.a.x + ap.u.x * t + ap.n.x * d, z: ap.a.z + ap.u.z * t + ap.n.z * d };
  }
  for (const k of autres) {
    const e = neuve(k) - surLaNormale(k.couple.ap, p);
    // Parallèle au premier : c'est déjà fait.
    if (Math.abs(k.couple.ap.u.x * ap.u.z - k.couple.ap.u.z * ap.u.x) < 0.5) continue;
    p = { x: p.x + k.couple.ap.n.x * e, z: p.z + k.couple.ap.n.z * e };
  }
  return { ...p, tour: Math.abs(tour) < 1e-6 ? 0 : tour };
}

/** De combien ses coins passent le mur ; dehors : d'un centimètre de plus qu'avant. */
const depasse = (piece: PieceAMeubler, o: ObjectData): number => {
  const t = o.transform;
  return Math.max(
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
      const p = { x: t[12] + (t[0] * i * o.width + t[8] * j * o.depth) / 2, z: t[14] + (t[2] * i * o.width + t[10] * j * o.depth) / 2 };
      if (insidePoly(p, piece.contour)) return 0;
      return Math.min(...piece.contour.map((a, k) => pointOnSeg(p, a, piece.contour[(k + 1) % piece.contour.length]).dist));
    }),
  );
};

/** Il s'écarte d'une porte : ni verrouillé, ni fixe, ni à sa tablée. `ici` : les meubles de la pièce. */
export const peutSEcarter = (o: ObjectData, ici: ObjectData[]): boolean =>
  !estVerrouille(o) && !estFixe(o) && !ici.some((t) => (t === o || siegesDeLaTable(t, ici).includes(o)) && siegesDeLaTable(t, ici).length > 0);

/**
 * D'UN PAS, DROIT DEVANT LUI OU LE LONG DU MUR QUI LE TIENT : la première place où il ne
 * gêne plus aucune porte, sans sortir de la pièce ni entrer dans un voisin. `null` : trop loin.
 */
export function unPasDeCote(o: ObjectData, piece: PieceAMeubler, sol: number, depassait = 0): ObjectData | null {
  const t = o.transform;
  const [lx, lz] = [Math.hypot(t[0], t[2]) || 1, Math.hypot(t[8], t[10]) || 1];
  const [ex, ez] = [{ x: t[0] / lx, z: t[2] / lx }, { x: t[8] / lz, z: t[10] / lz }];
  const auMur = (u: Pt, demi: number) => [1, -1].some((k) => !insidePoly({ x: t[12] + u.x * k * (demi + ADOSSE), z: t[14] + u.z * k * (demi + ADOSSE) }, piece.contour));
  const tenu = auMur(ez, o.depth / 2) ? [ex] : auMur(ex, o.width / 2) ? [ez] : [ex, ez];
  const loin = Math.max(0.6, Math.hypot(o.width, o.depth) / 2);
  const defauts = (x: ObjectData) => jugerSurPlace(piece, meublePose(x, sol), false, true).filter((d) => d.sorte !== 'mur');
  const dejaLa = new Set(defauts(o).map((d) => `${d.sorte}${d.avec ?? ''}`));
  for (let d = 0.02; d <= loin; d += 0.02) {
    for (const u of tenu) {
      for (const k of [d, -d]) {
        const x = enPas(o, { x: t[12] + u.x * k, z: t[14] + u.z * k, tour: 0 });
        if (depasse(piece, x) <= depassait + 0.01 && !defauts(x).some((f) => f.sorte === 'porte' || !dejaLa.has(`${f.sorte}${f.avec ?? ''}`))) return x;
      }
    }
  }
  return null;
}

function meublesQuiSuiventIci(
  aVoir: ObjectData[],
  ici: ObjectData[],
  couples: Couple[],
  pAv: PieceSansNom | undefined,
  pAp: PieceSansNom | undefined,
  av: Pick<PlanQuiBouge, 'walls' | 'rooms' | 'openings'>,
  ap: Pick<PlanQuiBouge, 'walls' | 'rooms' | 'openings'>,
  sol: number,
  /** Les portes que le geste a emmenées. */
  portes: WallSeg[],
): Map<string, ObjectData> {
  const pas = new Map<string, ObjectData>();
  // Ce qui est posé sur un meuble part avec lui, à la porte du magasin.
  const debout = aVoir.filter((o) => !porteurDe(o, ici, sol));
  const seTouchent = (a: ObjectData, b: ObjectData) => {
    const ex = { x: a.transform[0], z: a.transform[2] };
    const d = { x: centre(b).x - centre(a).x, z: centre(b).z - centre(a).z };
    const ez = { x: a.transform[8], z: a.transform[10] };
    const long = Math.abs(d.x * ex.x + d.z * ex.z) - a.width / 2 - demiSur(b, ex);
    const large = Math.abs(d.x * ez.x + d.z * ez.z) - a.depth / 2 - demiSur(b, ez);
    return long < 0.05 && large < 0;
  };
  for (const o of debout) {
    let contacts = contactsDe(o, couples);
    if (contacts.length === 0) continue;
    /*
      UN FLANC NE COUPE PAS UNE CUISINE : l'élément du coin, dos à un mur qui ne
      bouge pas et flanc contre flanc avec le suivant, reste dans sa ligne quand
      le mur de côté s'éloigne.
    */
    const c = centre(o);
    const seloigne = (k: Contact) => (surLaNormale(k.couple.ap, c) - surLaNormale(k.couple.av, c)) * k.cote > 0;
    if (ici.some((v) => v.id !== o.id && seTouchent(o, v))) contacts = contacts.filter((k) => k.dos || !seloigne(k));
    if (contacts.length > 0) pas.set(o.id, enPas(o, pasDe(o, contacts)));
  }
  const nu = pAp?.surface && pieceAMeubler(ap, pAp, [], sol);
  if (!nu) return pas;
  const nuAvant = pAv?.surface ? pieceAMeubler(av, pAv, [], sol) : null;

  /** La chaise glissée sous son bureau vient avec lui. */
  for (const o of debout) {
    const la = pas.get(o.id);
    if (!la) continue;
    for (const ch of debout) {
      if (pas.has(ch.id) || ch.category !== 'chair' || !glisseDessous(ch, o)) continue;
      if (Math.hypot(centre(ch).x - centre(o).x, centre(ch).z - centre(o).z) > Math.hypot(o.width, o.depth) / 2 + 0.45) continue;
      pas.set(ch.id, enPas(ch, { x: centre(ch).x + centre(la).x - centre(o).x, z: centre(ch).z + centre(la).z - centre(o).z, tour: 0 }));
    }
  }

  const ou = (o: ObjectData) => pas.get(o.id) ?? o;
  // Qui est au sol, et le dessin de chacun : les mêmes d'une place essayée à l'autre, on ne les refait pas.
  const auSol = ici.filter((v) => !porteurDe(v, ici, sol));
  const lus = new Map<ObjectData, MeublePose>();
  const pose = (o: ObjectData): MeublePose => {
    let m = lus.get(o);
    if (!m) lus.set(o, (m = meublePose(o, sol)));
    return m;
  };
  const autour = (o: ObjectData, apres: boolean) => auSol.filter((v) => v.id !== o.id).map((v) => (apres ? ou(v) : v));
  const defauts = (piece: PieceAMeubler, o: ObjectData, voisins: ObjectData[]) =>
    jugerSurPlace({ ...piece, meubles: voisins.map(pose) }, pose(o), false, true).filter((d) => d.sorte !== 'mur');
  const dehorsAvant = new Map(debout.map((o) => [o.id, nuAvant ? depasse(nuAvant, o) : 0]));
  /** Ses chevets, flanc contre flanc : un lit ne va nulle part sans eux. */
  const chevetsDe = (o: ObjectData) =>
    o.category === 'bed' ? debout.filter((v) => /^chevet/.test(v.modele ?? '') && !estVerrouille(v) && seTouchent({ ...o, width: o.width + 0.2 }, v)) : [];
  const sort = (o: ObjectData, la: ObjectData) => depasse(nu, la) > (dehorsAvant.get(o.id) ?? 0) + 0.01;

  // LE MUR QUI RENTRE POUSSE CE QU'IL TOUCHE, même ce qui n'était pas contre lui.
  for (const o of debout) {
    if (pas.has(o.id) || !sort(o, o)) continue;
    let p = centre(o);
    for (const k of couples) {
      const s = leLong(k.ap, p);
      if (s < -o.width / 2 || s > k.ap.L + o.width / 2) continue;
      const cote = surLaNormale(k.av, centre(o)) >= 0 ? 1 : -1;
      const manque = demiSur(o, k.ap.n) + (cote > 0 ? k.faceAp.plus : k.faceAp.moins) + 0.005 - surLaNormale(k.ap, p) * cote;
      if (manque > 0 && manque < 5) p = { x: p.x + k.ap.n.x * manque * cote, z: p.z + k.ap.n.z * manque * cote };
    }
    pas.set(o.id, enPas(o, { ...p, tour: 0 }));
  }
  // … et celui qu'il pousse pousse le suivant, tant que la ligne avance.
  for (let tour = 0; tour < 6; tour++) {
    let encore = false;
    for (const o of debout) {
      const la = pas.get(o.id);
      if (!la) continue;
      const v = { x: centre(la).x - centre(o).x, z: centre(la).z - centre(o).z };
      const dejaSur = new Set(defauts(nu, o, autour(o, false)).map((d) => d.avec));
      for (const d of defauts(nu, la, autour(o, true))) {
        const w = d.sorte === 'chevauche' && !dejaSur.has(d.avec) ? debout.find((x) => x.id === d.avec) : undefined;
        if (!w || pas.has(w.id)) continue;
        pas.set(w.id, enPas(w, { x: centre(w).x + v.x, z: centre(w).z + v.z, tour: 0 }));
        encore = true;
      }
    }
    if (!encore) break;
  }
  /*
    ET PERSONNE N'EST MAL POSÉ POUR AUTANT : hors de la pièce, sur un autre ou
    devant une porte qu'il laissait libre, il reste où il était s'il y tient
    encore, sinon il va à la place libre la plus proche.
  */
  for (let tour = 0; tour < 3; tour++) {
    let repris = false;
    for (const o of debout) {
      const la = pas.get(o.id);
      if (!la) continue;
      const avantLui = new Set(defauts(nuAvant ?? nu, o, autour(o, false)).map((d) => `${d.sorte}${d.avec ?? ''}`));
      const neufs = (x: ObjectData) => defauts(nu, x, autour(o, true)).filter((d) => !avantLui.has(`${d.sorte}${d.avec ?? ''}`));
      if (!sort(o, la) && neufs(la).length === 0) continue;
      if (la !== o && !sort(o, o) && neufs(o).length === 0) {
        pas.set(o.id, o);
        repris = true;
        continue;
      }
      /*
        LE LIT GARDE SON SENS. L'armoire poussée de quarante centimètres touchait son
        pied : il partait d'un quart de tour contre l'autre mur, sans ses chevets. Il
        glisse d'abord le long de sa tête, avec eux.
      */
      const bloc = [o, ...chevetsDe(o)];
      const tiennent = (neuves: ObjectData[]) =>
        neuves.every((x, i) => {
          const voisins = [...autour(bloc[i], true).filter((v) => !bloc.some((b) => b.id === v.id)), ...neuves.filter((v) => v !== x)];
          const deja = new Set(defauts(nuAvant ?? nu, bloc[i], autour(bloc[i], false)).map((d) => `${d.sorte}${d.avec ?? ''}`));
          return !sort(bloc[i], x) && defauts(nu, x, voisins).every((d) => deja.has(`${d.sorte}${d.avec ?? ''}`));
        });
      if (o.category === 'bed') {
        const ex = { x: o.transform[0], z: o.transform[2] };
        const glisse = Array.from({ length: 100 }, (_, i) => (Math.floor(i / 2) + 1) * (i % 2 ? -0.02 : 0.02))
          .map((d) => bloc.map((x) => enPas(x, { x: centre(x).x + ex.x * d, z: centre(x).z + ex.z * d, tour: 0 })))
          .find(tiennent);
        if (glisse) {
          for (const x of glisse) pas.set(x.id, x);
          repris = true;
          continue;
        }
      }
      const m = pose(la);
      const reste = placeQuiReste({ ...nu, meubles: autour(o, true).map(pose) }, { ...m, cle: m.cle ?? '', height: o.height, base: m.bas }, centre(la), m.yaw, {
        adosse: sAdosse(o.modele),
        mural: m.bas > 0.5,
      });
      if (!reste) {
        // Nulle part où aller : plutôt chez elle, serrée, que de l'autre côté du mur.
        if (la !== o && sort(o, la) && !sort(o, o)) {
          pas.set(o.id, o);
          repris = true;
        }
        continue;
      }
      const yaw = Math.atan2(o.transform[2], o.transform[0]);
      const tourne = reste.yaw - yaw;
      pas.set(o.id, enPas(o, { x: reste.x, z: reste.z, tour: tourne }));
      // Il a dû partir ailleurs : ses chevets le suivent, s'ils y tiennent.
      const [cos, sin] = [Math.cos(tourne), Math.sin(tourne)];
      const suivent = bloc.map((x) => {
        const d = { x: centre(x).x - centre(o).x, z: centre(x).z - centre(o).z };
        return enPas(x, { x: reste.x + d.x * cos - d.z * sin, z: reste.z + d.x * sin + d.z * cos, tour: tourne });
      });
      if (suivent.length > 1 && tiennent(suivent)) for (const x of suivent) pas.set(x.id, x);
      repris = true;
    }
    if (!repris) break;
  }
  /*
    LA PORTE QUI ARRIVE AVEC SON MUR : le meuble que rien ne tenait n'a pas bougé, et
    la porte ne s'ouvrait plus. Il se décale d'un pas, droit devant lui ou le long du mur
    qui le tient, jusqu'à la première place où plus rien ne gêne. Trop loin, verrouillé,
    fixe, ou avec sa tablée, il reste : sur le plan, la porte rougit.
  */
  for (const o of debout) {
    if (pas.has(o.id) || !peutSEcarter(o, ici)) continue;
    const portee = Math.hypot(o.width, o.depth) / 2;
    if (!portes.some((p) => pointOnSeg(centre(o), p.a, p.b).dist < portee + segLength(p) + 0.5)) continue;
    const barre = (piece: PieceAMeubler, x: ObjectData) => jugerSurPlace({ ...piece, meubles: [] }, pose(x), false, true).some((d) => d.sorte === 'porte');
    if (!barre(nu, o) || (nuAvant && barre(nuAvant, o))) continue;
    const la = unPasDeCote(o, { ...nu, meubles: autour(o, true).map(pose) }, sol, dehorsAvant.get(o.id));
    if (la) pas.set(o.id, la);
  }
  for (const [id, o] of pas) if (o === ici.find((x) => x.id === id)) pas.delete(id);
  return pas;
}

/** AU PLAFOND : la corniche garde son retrait au mur, le reste sa place dans la pièce. */
function plafondQuiSuit(roomId: string, couples: Couple[], pAv: PieceSansNom | undefined, pAp: PieceSansNom | undefined, avant: CeilingFixture[], apres: CeilingFixture[]): CeilingFixture[] {
  const [sAv, sAp] = [pAv?.surface, pAp?.surface];
  if (!sAv || !sAp || !apres.some((cl) => cl.roomId === roomId)) return apres;
  // Partie d'un bloc, avec ce qu'elle a : rien à refaire.
  if (sAv.pts.length === sAp.pts.length) {
    const v = { x: sAp.pts[0].x - sAv.pts[0].x, z: sAp.pts[0].z - sAv.pts[0].z };
    if (sAv.pts.every((p, i) => pareil({ x: p.x + v.x, z: p.z + v.z }, sAp.pts[i], 1e-4))) return apres;
  }
  const [nuAv, nuAp] = [sAv.nu ?? sAv.pts, sAp.nu ?? sAp.pts];
  const suivre = (p: Pt): Pt => {
    const la = recadrerAuCadre(p, sAv.pts, sAp.pts);
    let q = la;
    for (const k of couples) {
      const s = leLong(k.av, p);
      const d = surLaNormale(k.av, p);
      if (s < -0.1 || s > k.av.L + 0.1 || Math.abs(d) > PRES_DU_MUR) continue;
      const e = d - surLaNormale(k.ap, q);
      q = { x: q.x + k.ap.n.x * e, z: q.z + k.ap.n.z * e };
    }
    const tient = (x: Pt) => insidePoly(x, sAp.pts);
    return tient(q) || !tient(p) ? q : tient(la) ? la : p;
  };
  const deja = new Map(avant.map((cl) => [cl.id, cl]));
  return apres.map((cl) => {
    const v = deja.get(cl.id);
    if (cl.roomId !== roomId || !v) return cl;
    if (v.trace && v.ferme && v.retrait !== undefined) {
      const [tour, neuf] = [rubanPeripherique(nuAv, v.retrait), rubanPeripherique(nuAp, v.retrait)];
      const sien = tour && v.trace.every((p) => tour.some((q) => pareil(p, q, 0.02)));
      if (sien && neuf) return { ...cl, trace: neuf, at: neuf[0] };
    }
    const at = suivre(v.at);
    if (!v.trace) return pareil(at, cl.at) ? cl : { ...cl, at };
    const trace = v.trace.map(suivre);
    return { ...cl, at: pareil(v.at, v.trace[0]) ? trace[0] : at, trace };
  });
}
