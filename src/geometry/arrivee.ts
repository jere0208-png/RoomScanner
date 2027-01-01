/**
 * LE REGARD D'ARRIVÉE — la première image d'une pièce.
 *
 * On entrait face à la plus longue MARCHE libre : elle passe par les portes, et
 * l'on arrivait devant un battant ou un pan de mur. Ici, on choisit ce que l'on
 * VOIT : la plus grande profondeur DANS la pièce, ses meubles, sa fenêtre, et un
 * luminaire quand il tient dans le cadre sans lever la tête. Une porte, un mur
 * ou une armoire à moins d'un mètre cinquante ne se regardent jamais de face
 * s'il existe une autre direction.
 *
 * La place ne change pas si elle est bonne : `pointDeDepart` la choisit d'abord.
 */
import type { ObjectData } from 'react-native-room-scan';
import { degagementDevant, estLibre, HAUTEUR_OEIL, RAYON_VISITEUR, type Obstacle } from './exploration';
import { roomParts, type Pt, type RoomShape, type WallSeg } from './floorplan';

/** Presque à l'horizontale (rad) : le sol se voit, les murs restent droits. */
export const TANGAGE_D_ARRIVEE = -0.05;
/** En deçà, ce qu'on a devant soi bouche la vue (m). */
export const TROP_PRES = 1.5;
/** Une bonne place montre au moins cette part de la diagonale de sa pièce. */
const PART_DE_LA_PIECE = 0.45;
/** La moitié de ce que l'écran montre en largeur : 68° (voir `OUVERTURE_LARGEUR`). */
const DEMI_CHAMP = (34 * Math.PI) / 180;
/** La part de la largeur de l'image qu'une lampe peut prendre sans boucher la vue. */
const PART_D_UNE_LAMPE = 0.2;
/** Le haut de l'image, sur un téléphone tenu droit : la tangente de l'angle au-dessus du regard. */
const HAUT_DU_CADRE = 1.46;
const DIRECTIONS = 72;
const deg = (d: number) => (d * Math.PI) / 180;
/** L'écart entre deux angles, de 0 à π. */
const ecart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export interface PieceVue {
  walls: WallSeg[];
  openings: WallSeg[];
  rooms: RoomShape[];
  objects: ObjectData[];
  obstacles: Obstacle[];
  roomId?: string | null;
  /** Les luminaires : où, à quelle hauteur du sol est leur bas, et la demi-largeur de ceux qui pendent (m). */
  lampes?: { x: number; y: number; z: number; rayon?: number }[];
}
export interface Arrivee { at: Pt; yaw: number; tangage: number }

/** Où la demi-droite de `p` vers `t` coupe le segment ab ; l'infini sinon. */
function coupe(p: Pt, t: number, a: Pt, b: Pt): number {
  const [ux, uz, vx, vz] = [Math.cos(t), Math.sin(t), b.x - a.x, b.z - a.z];
  const d = ux * vz - uz * vx;
  if (Math.abs(d) < 1e-9) return Infinity;
  const [wx, wz] = [a.x - p.x, a.z - p.z];
  const r = (wx * vz - wz * vx) / d;
  const s = (wx * uz - wz * ux) / d;
  return r > 1e-6 && s >= -1e-6 && s <= 1 + 1e-6 ? r : Infinity;
}

const dedans = (p: Pt, c: Pt[]) => {
  let oui = false;
  for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
    if (c[i].z > p.z !== c[j].z > p.z && p.x < ((c[j].x - c[i].x) * (p.z - c[i].z)) / (c[j].z - c[i].z) + c[i].x) oui = !oui;
  }
  return oui;
};

/**
 * CE QU'UNE LAMPE BOUCHE DE L'IMAGE, de 0 (rien) à 1 : un abat-jour à 80 cm des
 * yeux en prenait la moitié. Juste au-dessus de soi, et bas, elle gêne de tous côtés.
 */
export function geneDUneLampe(at: Pt, yaw: number, l: { x: number; y: number; z: number; rayon?: number }): number {
  const r = l.rayon ?? 0;
  if (!r) return 0;
  const d = Math.hypot(l.x - at.x, l.z - at.z);
  const haut = l.y - HAUTEUR_OEIL;
  if (d < r + 0.3) return haut < 0.6 ? 1 : 0;
  // Son bord le plus loin est le dernier à sortir par le haut de l'image.
  if (Math.tan(Math.atan2(haut, d + r) - TANGAGE_D_ARRIVEE) > HAUT_DU_CADRE) return 0;
  const e = ecart(Math.atan2(l.z - at.z, l.x - at.x), yaw);
  if (e - Math.atan2(r, d) > DEMI_CHAMP) return 0;
  return Math.max(0, Math.min(1, (r / (d * Math.tan(DEMI_CHAMP)) - PART_D_UNE_LAMPE) / 0.2));
}

export function regardDArrivee(depart: { at: Pt; yaw: number } | null, v: PieceVue): Arrivee | null {
  if (!depart) return null;
  const parts = roomParts(v.walls, v.rooms).filter((p) => (p.surface?.pts.length ?? 0) >= 3);
  const part = parts.find((p) => p.roomId === v.roomId) ?? parts.find((p) => dedans(depart.at, p.surface!.pts));
  if (!part) return { ...depart, tangage: TANGAGE_D_ARRIVEE };
  const contour = part.surface!.pts;

  // Ce qui arrête l'œil : le contour, les vantaux ouverts, et ce qui monte plus haut que le regard — sauf une paroi de verre.
  const hauts = new Set(v.objects.filter((o) => o.height > 1.5 && o.category !== 'bathtub' && o.transform?.length >= 15).map((o) => o.id));
  const ecrans: [Pt, Pt][] = contour.map((a, i): [Pt, Pt] => [a, contour[(i + 1) % contour.length]]);
  for (const o of v.obstacles) {
    if (o.kind === 'mur') continue;
    if (hauts.has(o.id) || o.id.startsWith('porte-')) o.coins.forEach((a, i) => ecrans.push([a, o.coins[(i + 1) % 4]]));
  }
  const milieu = (o: WallSeg): Pt => ({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 });
  const distanceAuBord = (m: Pt) => Math.min(...contour.map((a, i) => {
    const b = contour[(i + 1) % contour.length];
    const l2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1;
    const k = Math.max(0, Math.min(1, ((m.x - a.x) * (b.x - a.x) + (m.z - a.z) * (b.z - a.z)) / l2));
    return Math.hypot(m.x - a.x - k * (b.x - a.x), m.z - a.z - k * (b.z - a.z));
  }));
  const siennes = v.openings.filter((o) => distanceAuBord(milieu(o)) < 0.3);
  const fenetres = siennes.filter((o) => o.type === 'window').map(milieu);
  const portes = siennes.filter((o) => o.type === 'door').map(milieu);
  const meubles = v.objects
    .filter((o) => o.transform?.length >= 15 && o.height > 0.3 && dedans({ x: o.transform[12], z: o.transform[14] }, contour))
    .map((o) => ({ x: o.transform[12], z: o.transform[14], poids: Math.min(1, (Math.max(o.width, o.depth) * o.height) / 1.2) }));
  const lampes = (v.lampes ?? []).filter((l) => dedans(l, contour));

  const gene = (x: { at: Pt; t: number }) => Math.max(0, ...lampes.map((l) => geneDUneLampe(x.at, x.t, l)));

  const pas = (Math.PI * 2) / DIRECTIONS;
  const demi = Math.round(DEMI_CHAMP / pas);
  const tour = (k: number) => (k + DIRECTIONS) % DIRECTIONS;
  const doux = (e: number, plein: number, bord: number) => Math.max(0, Math.min(1, (deg(bord) - e) / deg(bord - plein)));

  /** Tout ce que l'on voit d'une place, direction par direction. */
  const regarder = (at: Pt) => {
    const rayons = Array.from({ length: DIRECTIONS }, (_, k) => Math.min(9, ...ecrans.map(([a, b]) => coupe(at, k * pas, a, b))));
    return rayons.map((_, k) => {
      let surface = 0;
      for (let i = -demi; i <= demi; i++) surface += rayons[tour(k + i)] ** 2;
      return { at, t: k * pas, surface, face: Math.min(...[-2, -1, 0, 1, 2].map((i) => rayons[tour(k + i)])) };
    });
  };
  type Vue = ReturnType<typeof regarder>[number];

  const choisir = (vues: Vue[]): Vue => {
    const plusLarge = Math.max(...vues.map((x) => x.surface));
    const plusLoin = Math.max(...vues.map((x) => x.face));
    let mieux: { x: Vue; bouche: boolean; note: number } | null = null;
    for (const x of vues) {
      const vers = (p: Pt) => ({ e: ecart(Math.atan2(p.z - x.at.z, p.x - x.at.x), x.t), d: Math.hypot(p.x - x.at.x, p.z - x.at.z) });
      const fenetre = Math.max(0, ...fenetres.map(vers).map((f) => (f.d > 0.8 ? doux(f.e, 14, 30) : 0)));
      const garni = Math.min(1, meubles.reduce((n, m) => {
        const q = vers(m);
        return n + (q.d > 0.9 ? m.poids * doux(q.e, 16, 34) : 0);
      }, 0) / 2);
      // Dans le cadre sans lever la tête, entre les boutons des deux bords, et assez loin pour ne pas l'emplir.
      const lampe = Math.max(0, ...lampes.map((l) => {
        const q = vers(l);
        const haut = Math.tan(Math.atan2(l.y - HAUTEUR_OEIL, q.d) - TANGAGE_D_ARRIVEE);
        return q.d > 0.9 && haut < 0.8 ? doux(q.e, 5, 20) : 0;
      }));
      const battants = portes.map(vers);
      const porte = Math.max(0, ...battants.map((q) => doux(q.e, 8, 22) * (q.d > 2 ? 0.5 : 1)));
      const bouche = x.face < TROP_PRES || battants.some((q) => q.d < TROP_PRES && q.e < deg(16));
      const note = x.surface / plusLarge + 0.8 * (x.face / plusLoin) + 0.5 * fenetre + 0.7 * garni + 0.45 * lampe - 0.6 * porte - 1.5 * gene(x);
      if (mieux && (bouche && !mieux.bouche || (mieux.bouche === bouche && note <= mieux.note + 1e-9))) continue;
      // Un meuble sous le nez coûte cher à chercher : seulement pour une vue qui peut encore gagner.
      const reste = note - 0.8 * Math.max(0, 1.1 - degagementDevant(x.at, x.t, v.obstacles, contour));
      if (!mieux || (mieux.bouche && !bouche) || reste > mieux.note + 1e-9) mieux = { x, bouche, note: reste };
    }
    return mieux!.x;
  };

  let vue = choisir(regarder(depart.at));
  const xs = contour.map((p) => p.x);
  const zs = contour.map((p) => p.z);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  /*
    LA PLACE N'EST PAS BONNE quand on se tient dans l'embrasure d'une porte, que
    rien n'y a deux mètres de recul (une salle d'eau, une entrée), qu'au milieu
    d'un grand séjour on ne voit pas la moitié de sa profondeur (la table basse
    remplissait l'image), ou qu'une lampe pend devant les yeux. Alors, et alors seulement, on essaie les autres places
    libres de la pièce.
  */
  if (distanceAuBord(depart.at) < 0.35 || vue.face < 2 || vue.face < PART_DE_LA_PIECE * Math.hypot(x1 - x0, z1 - z0) || gene(vue) > 0) {
    // Une quarantaine de places, quelle que soit la pièce.
    const maille = Math.max(0.25, Math.sqrt(((x1 - x0) * (z1 - z0)) / 40));
    const places: Pt[] = [];
    for (let x = x0 + maille / 2; x < x1; x += maille) for (let z = z0 + maille / 2; z < z1; z += maille) {
      const q = { x, z };
      if (dedans(q, contour) && distanceAuBord(q) >= 0.35 && estLibre(q, v.obstacles, RAYON_VISITEUR)) places.push(q);
    }
    if (places.length) vue = choisir(places.flatMap(regarder));
  }
  return { at: vue.at, yaw: vue.t, tangage: TANGAGE_D_ARRIVEE };
}
