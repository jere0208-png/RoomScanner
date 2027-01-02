/**
 * UN OBJET QUI SE POSE, FACE AU MUR — la lampe du chevet, le vase du buffet. Le mur ne
 * les tient pas : la copie d'une lampe pendait à cinquante-cinq centimètres du sol, et
 * glissée, elle y restait. Ils vont sur un meuble de ce mur, ou par terre à son pied,
 * comme sur le plan (voir `posesSurMeubles`), au plus près de ce que le doigt demande.
 */
import type { ObjectData } from 'react-native-room-scan';
import type { Pt } from './floorplan';
import { duMeuble, objetSurLaFace, obstaclesPour, plafondA, placeLaPlusProche, poseSurLeMur, type Aimant, type FaceDePose, type Place, type Pose, type Repere } from './poserAuMur';
import { lAttend, peutPorter, placeSur, porteurDe, quiAttendentSaCopie, saPlaceSur, seFixeAussi, sePose } from './posesSurMeubles';

/** Le mur, et ce qu'il y a devant. */
export interface Lieu {
  face: FaceDePose;
  objets: readonly ObjectData[];
  reperes: readonly Repere[];
  sol: number;
}
export interface Appuye {
  objet: ObjectData;
  sur: ObjectData | null;
}

/** Son dos plus loin du mur, un meuble est dans la pièce : on ne le lit plus de face (m). */
const CONTRE = 0.3;
/** Changer d'appui se mérite : sans cela, l'objet sauterait de l'un à l'autre au milieu du chemin (m). */
const GARDE = 0.04;

/** Ce qu'un meuble ou le sol porte toujours. Un micro-ondes, une barre de son fixés au mur y glissent comme une étagère. */
export const vaSurUnAppui = (o: ObjectData, objets: readonly ObjectData[], sol: number): boolean =>
  sePose(o.modele) && !(seFixeAussi(o.modele) && o.transform[13] - o.height / 2 - sol > 0.05 && !porteurDe(o, objets, sol));

const loinDuNu = (f: FaceDePose, o: ObjectData) => (o.transform[12] - f.A.x) * f.nx + (o.transform[14] - f.A.z) * f.nz;
/** De combien son dos s'écarte du mur. */
export const jourDerriere = (f: FaceDePose, o: ObjectData): number => Math.max(0, loinDuNu(f, o) - o.depth / 2);

/** Les meubles de ce mur qui portent quelque chose, et où ils sont. */
const appuis = (l: Lieu, sauf: string): { m: ObjectData; r: Repere }[] =>
  l.reperes.flatMap((r) => {
    const m = r.genre === 'meuble' && r.id !== sauf && r.z0 < CONTRE ? l.objets.find((x) => x.id === r.id) : undefined;
    return m && peutPorter(m) ? [{ m, r }] : [];
  });

/** Posé devant ce mur : sur l'un de ses meubles, ou par terre à son pied. */
export function estDevantCeMur(o: ObjectData, l: Lieu): boolean {
  if (!sePose(o.modele)) return false;
  const p = porteurDe(o, l.objets, l.sol);
  const r = l.reperes.find((x) => x.id === (p ?? o).id);
  return !!r && r.z0 < CONTRE && (!!p || Math.abs(o.transform[13] - o.height / 2 - l.sol) < 0.02);
}

const capDe = (o: ObjectData) => Math.atan2(o.transform[2], o.transform[0]);

/** Sur ce meuble, à cette abscisse du mur ; dans sa profondeur, là où il était, ou là où l'on s'attend à le trouver. */
function surCeMeuble(l: Lieu, m: ObjectData, o: ObjectData, x: number, avant: ObjectData | null): ObjectData | null {
  const f = l.face;
  const la = avant?.id === m.id ? loinDuNu(f, o) : (() => { const q = saPlaceSur(m, o); return (q.x - f.A.x) * f.nx + (q.z - f.A.z) * f.nz; })();
  const vers: Pt = { x: f.A.x + f.ux * x + f.nx * la, z: f.A.z + f.uz * x + f.nz * la };
  const cap = avant ? capDe(m) + capDe(o) - capDe(avant) : capDe(m);
  const pose = placeSur(m, o, vers, cap, l.objets, l.sol, avant?.id === m.id ? Infinity : undefined);
  if (!pose) return null;
  const p = poseSurLeMur(f, pose, l.sol);
  return p.y + p.h <= plafondA(f, p.x) + 0.002 ? pose : null;
}

/** Par terre, contre le mur, au plus près de cette abscisse. */
function auPiedDuMur(l: Lieu, o: ObjectData, x: number): ObjectData | null {
  const c = { w: o.width, h: o.height, d: o.depth };
  // Un plafond à sa hauteur : il ne reste que le sol.
  const auSol = { ...l.face, plafond: l.face.plafond.map((p) => ({ ...p, h: Math.min(p.h, c.h) })) };
  const q = placeLaPlusProche(auSol, c, { x, y: 0 }, obstaclesPour([...l.reperes], c.d, o.id));
  return q && q.y < 0.002 ? objetSurLaFace(o, l.face, { ...c, x: q.x, y: 0 }, l.sol) : null;
}

/**
 * LÀ OÙ LE DOIGT LE VEUT, MAIS POSÉ : de tous les appuis de ce mur, celui qui le laisse
 * le plus près. `seuil` : jusqu'où le milieu du meuble l'attire. `pleins` : les meubles
 * où il n'entre pas, retenus le temps d'un geste. `null` : rien ne le reçoit ici.
 */
export function poserDevantLeMur(l: Lieu, o: ObjectData, voulu: Place, geste: { seuil?: number; pleins?: Set<string>; dernier?: string | null } = {}): (Appuye & { pose: Pose; x?: Aimant }) | null {
  const avant = porteurDe(o, l.objets, l.sol);
  const { pleins, dernier = avant?.id ?? null, seuil = 0 } = geste;
  let mieux: (Appuye & { pose: Pose; cout: number }) | null = null;
  const essayer = (objet: ObjectData | null, sur: ObjectData | null) => {
    if (!objet) return;
    const pose = poseSurLeMur(l.face, objet, l.sol);
    const cout = Math.hypot(pose.x - voulu.x, pose.y - voulu.y) + ((sur?.id ?? null) === dernier ? 0 : GARDE);
    if (!mieux || cout < mieux.cout) mieux = { objet, sur, pose, cout };
  };
  essayer(auPiedDuMur(l, o, voulu.x), null);
  // Le plus prometteur d'abord : souvent, les autres n'ont plus rien à prouver.
  const auMieux = ({ m, r }: { m: ObjectData; r: Repere }) =>
    Math.hypot(Math.max(0, r.x0 - voulu.x, voulu.x - r.x1), Math.max(0, voulu.y - r.y1)) + (m.id === dernier ? 0 : GARDE);
  for (const a of appuis(l, o.id).filter((x) => !pleins?.has(x.m.id)).sort((x, y) => auMieux(x) - auMieux(y))) {
    if (mieux && auMieux(a) >= (mieux as { cout: number }).cout) break;
    const pose = surCeMeuble(l, a.m, o, voulu.x, avant);
    if (pose) essayer(pose, a.m);
    else pleins?.add(a.m.id);
  }
  const choisi = mieux as (Appuye & { pose: Pose }) | null;
  const r = choisi?.sur && l.reperes.find((x) => x.id === choisi.sur!.id);
  if (!choisi || !r || !choisi.sur) return choisi;
  // Le milieu de son meuble, s'il en est tout près.
  const centre = (r.x0 + r.x1) / 2;
  if (Math.abs(choisi.pose.x - centre) >= seuil) return choisi;
  const pile = surCeMeuble(l, choisi.sur, o, centre, avant);
  const pose = pile && poseSurLeMur(l.face, pile, l.sol);
  if (!pile || !pose || Math.abs(pose.x - centre) > 0.005) return choisi;
  return { objet: pile, sur: choisi.sur, pose, x: { axe: 'x', v: centre, raison: `Centre ${duMeuble(r.nom)}`, de: r.y1 * 0.5, a: pose.y + pose.h, rang: 0 } };
}

/**
 * SA COPIE, comme sur le plan (voir `copieDUnObjetPose`) : sur le meuble libre de ce
 * mur qui l'attend — l'autre chevet ; sinon juste à côté, sur le même meuble ou par
 * terre ; sinon où il reste de la place. Toujours devant ce mur : on la voit.
 */
export function doublerDevantLeMur(l: Lieu, o: ObjectData, copie: ObjectData): Appuye | null {
  const p = poseSurLeMur(l.face, o, l.sol);
  const sous = porteurDe(o, l.objets, l.sol);
  const ecart = (r: Repere) => Math.abs((r.x0 + r.x1) / 2 - p.x);
  const autres = appuis(l, o.id).filter(({ m }) => m.id !== sous?.id).sort((a, b) => ecart(a.r) - ecart(b.r));
  const sur = (m: ObjectData, x: number, depuis: ObjectData | null): Appuye | null => {
    const objet = surCeMeuble(l, m, copie, x, depuis);
    return objet && { objet, sur: m };
  };
  const premier = (liste: readonly ObjectData[]): Appuye | null => {
    for (const m of liste) {
      const { r } = autres.find((x) => x.m.id === m.id)!;
      const la = sur(m, (r.x0 + r.x1) / 2, null);
      if (la) return la;
    }
    return null;
  };
  const parTerre = (): Appuye | null => {
    const objet = auPiedDuMur(l, copie, p.x + p.w + 0.04);
    return objet && { objet, sur: null };
  };
  const meubles = autres.map(({ m }) => m);
  return (
    premier(quiAttendentSaCopie(o, meubles, l.objets, l.sol)) ??
    (sous && sur(sous, p.x + p.w + 0.04, sous)) ??
    parTerre() ??
    premier([...meubles].sort((a, b) => Number(lAttend(b, o)) - Number(lAttend(a, o))))
  );
}
