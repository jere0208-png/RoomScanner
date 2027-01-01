/**
 * LA VUE D'UN MUR, EN FACE — où se place l'œil pour y poser un objet au doigt
 * (vote 47) : le mur entier, son haut sous les boutons, le plafond visible, et de
 * la place dessous pour le tiroir. Trop long pour l'écran, il déborde, et la vue
 * suit l'objet.
 *
 * C'est une vue de la maquette comme une autre (`View3DParams`), avec son propre
 * cadre : le doigt la tourne et la pince sans rien savoir de plus.
 */
import { cameraOrbite, projeterParLaCamera, reculDeLOeil, type VueOrbite } from './maquette3d';
import { type FaceDePose, plafondA, pointDuMur } from './poserAuMur';
import { type Pt } from './floorplan';

export interface CadreDuMur {
  centre: { x: number; y: number; z: number };
  rayon: number;
  /** Les murs d'en face, entre l'œil et celui qu'on regarde : ni leurs fenêtres ni leurs portes ne se dessinent. */
  enFace?: string[];
}
export interface VueDuMur {
  cadre: CadreDuMur;
  vue: VueOrbite;
  /** Points d'écran par mètre, sur le mur. */
  echelle: number;
  /** Le mur tient-il entier entre les bords de l'écran ? */
  entier: boolean;
  /** Le pied du mur, à l'écran : ce qui est dessous est au tiroir. */
  pied: number;
}

/** Presque de face : le sol se voit encore assez pour qu'on sache où l'on est. */
const INCLINAISON = 80;
/** L'œil à hauteur d'homme (m) : sous le plafond, qui se voit donc par-dessous. */
const OEIL = 1.6;
const MARGE = 16;
/** Le mur se montre entier pour choisir ; au-delà de dix mètres, on ne verrait plus ce qu'il porte (points par mètre). */
const ECHELLE_MIN = 34;
/** Un placard de quarante centimètres ne se regarde pas à la loupe. */
const ECHELLE_MAX = 170;

/**
 * @param haut où doit tomber le haut du mur, en points depuis le haut de l'écran.
 * @param bas  ce qui reste libre sous le pied du mur, en points : le tiroir.
 * @param suivre l'abscisse à garder à l'écran, sur un mur trop long.
 * @param large ce qu'on veut voir du mur (m) ; absent, tout.
 */
export function vueDuMur(face: FaceDePose, layout: { w: number; h: number }, o: { haut: number; bas: number; suivre?: number; large?: number }): VueDuMur {
  const H = Math.max(...face.plafond.map((p) => p.h));
  const large = (layout.w - 2 * MARGE) / Math.max(0.5, Math.min(face.len, o.large ?? face.len));
  const haute = Math.max(120, layout.h - o.haut - o.bas) / H;
  const echelle = Math.min(ECHELLE_MAX, haute, Math.max(ECHELLE_MIN, large));
  const entier = face.len * echelle <= layout.w - 2 * MARGE + 1;
  // Ce que l'écran montre du mur, une marge de chaque côté ; au-delà de ses bouts, il n'y a rien à voir.
  const demi = (layout.w / 2 - MARGE) / echelle;
  const x = entier ? face.len / 2 : Math.min(face.len - demi, Math.max(demi, o.suivre ?? face.len / 2));
  const centre = pointDuMur(face, x, H / 2);
  const f = (INCLINAISON * Math.PI) / 180;
  const theta = (Math.atan2(face.nx, face.nz) * 180) / Math.PI;
  // Le haut du mur monte sous les boutons : le centre de l'écran descend d'autant, et l'œil recule pour rester à sa hauteur.
  const sousLeHaut = (layout.h / 2 - o.haut) / echelle;
  const recul = Math.min(30, Math.max(6, (OEIL - (H - sousLeHaut)) / Math.cos(f)));
  const rayon = recul / (reculDeLOeil(INCLINAISON, 1) || 1);
  const vue: VueOrbite = { theta, tilt: INCLINAISON, zoom: 1, ox: 0, oy: 0 };
  // La perspective se corrige en regardant où les points tombent, pas en la résolvant.
  const [gauche, droite, sommet] = [pointDuMur(face, x - 0.5, H), pointDuMur(face, x + 0.5, H), pointDuMur(face, x, H)];
  for (let i = 0; i < 8; i++) {
    const cam = () => cameraOrbite(vue, centre, rayon, layout, H);
    const l = projeterParLaCamera(cam(), droite, layout).sx - projeterParLaCamera(cam(), gauche, layout).sx;
    vue.zoom *= echelle / Math.max(1e-6, Math.abs(l));
    const s = projeterParLaCamera(cam(), sommet, layout);
    vue.oy += o.haut - s.sy;
    vue.ox += layout.w / 2 - s.sx;
  }
  const pied = projeterParLaCamera(cameraOrbite(vue, centre, rayon, layout, H), pointDuMur(face, x, 0), layout).sy;
  return { cadre: { centre, rayon }, vue, echelle, entier, pied };
}

/** Ce qu'on garde à l'écran autour de l'objet : de quoi lire sa distance de chaque côté (m). */
const AUTOUR = 0.7;
/** Un mur de moins de deux mètres vingt ne se regarde pas de plus près. */
const PRES = 2.2;
/** En deçà, le mur est déjà assez grand : il ne bouge pas (vote 51). */
const ASSEZ_GRAND = 1.2;

/**
 * LE MUR VIENT À VOUS (vote 51) — un objet choisi, la vue s'approche, centrée sur lui :
 * un mètre passe de douze à vingt-cinq millimètres sous le doigt. Le mur tient en
 * hauteur entre les boutons et le tiroir bas : rien de ce qu'on pose n'est couvert.
 * `null` : vu en entier, il est déjà assez grand.
 */
export function vueDePres(face: FaceDePose, layout: { w: number; h: number }, o: { haut: number; bas: number; entier: number }, objet: { x: number; w: number }): VueDuMur | null {
  const large = Math.max(PRES, objet.w + 2 * AUTOUR);
  const H = Math.max(...face.plafond.map((p) => p.h));
  const e = vueDuMur(face, layout, { haut: o.haut, bas: o.bas, suivre: objet.x, large });
  if (e.echelle < o.entier * ASSEZ_GRAND) return null;
  const reste = Math.max(0, layout.h - o.haut - o.bas - H * e.echelle);
  return vueDuMur(face, layout, { haut: o.haut + reste * 0.4, bas: o.bas, suivre: objet.x, large });
}

/** Une boîte de la scène : son emprise au sol, son dessous et son dessus (m, du sol). */
export interface Boite {
  id: string;
  cx: number;
  cz: number;
  w: number;
  d: number;
  yaw: number;
  y0: number;
  y1: number;
}

/**
 * LES MURS D'EN FACE — l'œil recule plus loin que la pièce n'est profonde : il les a
 * devant lui. Leurs pans s'effacent, mais pas leurs fenêtres ni ce qui s'y adosse : le
 * comptoir de la cuisine, vu de dos, couvrait la moitié du mur d'en face.
 */
export function mursDEnFace(face: FaceDePose, faces: FaceDePose[]): FaceDePose[] {
  return faces.filter((f) => {
    if (f.nx * face.nx + f.nz * face.nz > -0.3) return false;
    return (f.A.x - face.A.x) * face.nx + (f.A.z - face.A.z) * face.nz > 0.5;
  });
}

/** Le dos de cette boîte touche-t-il un de ces murs ? */
export function adosse(faces: FaceDePose[], b: Boite): boolean {
  const coins = coinsDe(b);
  return faces.some((f) => {
    const s = coins.map((p) => (p.x - f.A.x) * f.ux + (p.z - f.A.z) * f.uz);
    const l = coins.map((p) => (p.x - f.A.x) * f.nx + (p.z - f.A.z) * f.nz);
    return Math.min(...l) < CONTRE && Math.max(...l) > 0 && Math.max(...s) > 0.02 && Math.min(...s) < f.len - 0.02;
  });
}

const coinsDe = (b: Boite): Pt[] => {
  const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)];
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
    const [lx, lz] = [(i * b.w) / 2, (j * b.d) / 2];
    return { x: b.cx + lx * c - lz * s, z: b.cz + lx * s + lz * c };
  });
};

/** Contre ce mur, il en fait partie : il arrête l'objet, il ne le cache pas. */
const CONTRE = 0.35;
/** Plus bas, ce qui est devant le mur ne cache pas ce qu'on y pose : le canapé, la table restent. */
const BAS = 1;

/**
 * CE QUI CACHE LE MUR, vu de l'œil : son ombre, portée depuis l'œil, déborde sur
 * lui au-dessus d'un mètre. Décidé une fois, à l'arrivée (vote 47).
 */
export function cacheLeMur(face: FaceDePose, cam: number[], b: Boite): boolean {
  const [tx, ty, tz, vx, vy, vz, , , , , recul = 0] = cam;
  const e = { x: tx + vx * (recul || 100), y: ty + vy * (recul || 100), z: tz + vz * (recul || 100) };
  const loin = (p: Pt) => (p.x - face.A.x) * face.nx + (p.z - face.A.z) * face.nz;
  const le = loin(e);
  const coins = coinsDe(b);
  if (Math.min(...coins.map(loin)) < CONTRE) return false;
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const p of coins) {
    for (const y of [b.y0, b.y1]) {
      const d = loin(p);
      if (d >= le - 0.05) return false;
      const t = le / (le - d);
      const q = { x: e.x + (p.x - e.x) * t, z: e.z + (p.z - e.z) * t };
      const x = (q.x - face.A.x) * face.ux + (q.z - face.A.z) * face.uz;
      const h = e.y + (y - e.y) * t;
      [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, h), Math.max(y1, h)];
    }
  }
  const milieu = Math.min(face.len, Math.max(0, (x0 + x1) / 2));
  return x1 > 0.05 && x0 < face.len - 0.05 && y1 > BAS && y0 < plafondA(face, milieu);
}
