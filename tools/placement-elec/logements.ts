/**
 * LES LOGEMENTS DU BANC DE PLACEMENT — inventés, jamais un plan de client.
 *
 * Des logements entiers, pas des pièces seules : un accès, un va-et-vient, une
 * cloison mitoyenne n'existent qu'à plusieurs pièces. Les pièces se placent
 * d'un coin, une cloison de 10 cm entre elles ; les baies sont au plan du
 * logement ; les meubles viennent du catalogue, comptés du coin de leur pièce.
 */
import { catalogItem } from '../../src/geometry/catalogue';
import type { Fixture } from '../../src/geometry/electrical';
import type { Pt, WallSeg } from '../../src/geometry/floorplan';

/** Clé du catalogue, centre dans la pièce, angle en degrés (0 : large selon x). */
export type Meuble = [cle: string, x: number, z: number, angle?: number];
export interface PieceDuBanc {
  id: string;
  nom: string;
  /** Coin haut gauche, puis largeur et profondeur — ou un contour compté du coin. */
  au: [number, number];
  forme: [number, number] | [number, number][];
  meubles?: Meuble[];
}
export interface BaieDuBanc {
  type: 'door' | 'window' | 'opening';
  seg: [number, number, number, number];
  allege?: number;
  volet?: 'roulant' | 'battant';
  versExterieur?: boolean;
}
export interface LogementDuBanc {
  nom: string;
  pieces: PieceDuBanc[];
  baies: BaieDuBanc[];
  /** Ce que l'électricien a déjà posé : le mur se dit par sa pièce et son rang. */
  deja?: (Omit<Fixture, 'wallId' | 'id'> & { mur: string })[];
  h?: number;
}

const porte = (x1: number, z1: number, x2: number, z2: number): BaieDuBanc => ({ type: 'door', seg: [x1, z1, x2, z2] });
const fenetre = (x1: number, z1: number, x2: number, z2: number, allege = 0.95, volet?: 'roulant'): BaieDuBanc => ({ type: 'window', seg: [x1, z1, x2, z2], allege, volet });
const passage = (x1: number, z1: number, x2: number, z2: number): BaieDuBanc => ({ type: 'opening', seg: [x1, z1, x2, z2] });

export const LOGEMENTS: LogementDuBanc[] = [
  {
    nom: '01 Cuisine en L',
    pieces: [
      { id: 'cuis', nom: 'Cuisine', au: [0, 0], forme: [4.2, 3.4], meubles: [['frigo', 0.35, 0.33], ['meubleBas80', 1.05, 0.3], ['evier', 1.85, 0.3], ['lv', 2.55, 0.3], ['meubleBas80', 3.25, 0.3], ['meubleAngle', 3.72, 0.48], ['meubleBas80', 3.9, 1.35, 90], ['plaque', 3.9, 2.05, 90], ['meubleBas', 3.9, 2.65, 90], ['hotte', 3.95, 2.05, 90], ['tableRonde', 1.3, 2.4]] },
    ],
    baies: [porte(0.2, 3.4, 1.03, 3.4), fenetre(1.35, 0, 2.35, 0, 1.15)],
  },
  {
    nom: '02 Cuisine en long',
    pieces: [
      { id: 'cuis', nom: 'Cuisine', au: [0, 0], forme: [3.6, 2.3], meubles: [['colonneFour', 0.3, 0.3], ['meubleBas80', 1.0, 0.3], ['evier', 1.8, 0.3], ['meubleBas', 2.5, 0.3], ['plaque', 3.1, 0.3], ['hotte', 3.1, 0.25], ['meubleHaut', 1.0, 0.18]] },
    ],
    baies: [porte(0, 1.2, 0, 1.93), fenetre(3.6, 0.9, 3.6, 1.9)],
  },
  {
    nom: '03 Cuisine en U',
    pieces: [
      { id: 'cuis', nom: 'Cuisine', au: [0, 0], forme: [3.4, 3.6], meubles: [['meubleBas120', 0.3, 1.5, 90], ['meubleAngle', 0.48, 0.48], ['meubleBas40', 1.15, 0.3], ['evier', 1.75, 0.3], ['meubleBas40', 2.35, 0.3], ['meubleAngle', 2.92, 0.48], ['plaque', 3.1, 1.25, 90], ['meubleBas80', 3.1, 1.95, 90], ['frigo', 3.08, 2.65, 90]] },
    ],
    baies: [porte(1.3, 3.6, 2.13, 3.6), fenetre(1.2, 0, 2.3, 0, 1.0)],
  },
  {
    nom: '04 Studio',
    pieces: [
      { id: 'sej', nom: 'Séjour-cuisine', au: [0, 0], forme: [6.2, 4.1], meubles: [['meubleBas80', 3.4, 0.3], ['evier', 4.2, 0.3], ['plaque', 4.9, 0.3], ['frigo', 5.55, 0.33], ['canapeConvertible', 1.5, 3.6, 180], ['tableBasse', 1.5, 2.4], ['meubleTv', 1.5, 0.22], ['tv', 1.5, 0.1], ['tableRonde', 3.7, 2.6]] },
      { id: 'sde', nom: 'Salle d’eau', au: [6.3, 0], forme: [2.1, 1.9], meubles: [['douche', 1.6, 0.5], ['meubleVasque', 0.6, 0.27], ['wc', 1.75, 1.5, 270]] },
    ],
    baies: [porte(5.2, 4.1, 6.03, 4.1), fenetre(0, 1.2, 0, 2.9, 0.9, 'roulant'), porte(6.25, 1.1, 6.25, 1.83)],
  },
  {
    nom: '05 Deux-pièces',
    pieces: [
      { id: 'ent', nom: 'Entrée', au: [0, 0], forme: [1.5, 3.4] },
      { id: 'sej', nom: 'Séjour', au: [1.6, 0], forme: [5.2, 3.9], meubles: [['canape3', 3.3, 0.5], ['tableBasse', 3.3, 1.7], ['meubleTv', 3.3, 3.68, 180], ['tableRepas', 0.9, 2.6, 90]] },
      { id: 'cui', nom: 'Cuisine', au: [6.9, 0], forme: [2.4, 3.4], meubles: [['frigo', 2.07, 0.35, 90], ['meubleBas', 2.1, 1.0, 90], ['evier', 2.1, 1.7, 90], ['plaque', 2.1, 2.4, 90], ['meubleBas40', 2.1, 2.9, 90], ['lv', 0.3, 0.4, 270], ['meubleBas120', 0.3, 1.3, 270]] },
      { id: 'cha', nom: 'Chambre', au: [1.6, 4.0], forme: [3.6, 3.3], meubles: [['lit160', 1.05, 1.6, 270], ['chevet', 0.2, 0.45, 270], ['chevet', 0.2, 2.75, 270], ['armoire', 3.3, 1.2, 90]] },
      { id: 'sde', nom: 'Salle d’eau', au: [5.3, 4.0], forme: [2.4, 2.0], meubles: [['baignoire', 0.85, 1.6], ['meubleVasque', 1.0, 0.27], ['ll', 0.32, 0.32]] },
    ],
    baies: [porte(0.3, 0, 1.2, 0), porte(1.55, 1.2, 1.55, 2.03), porte(6.85, 2.5, 6.85, 3.33), porte(2.2, 3.95, 3.03, 3.95), porte(6.8, 3.95, 7.53, 3.95), fenetre(3.6, 0, 5.6, 0, 0, 'roulant'), fenetre(7.6, 0, 8.6, 0, 1.1), fenetre(2.6, 7.3, 4.2, 7.3, 0.95, 'roulant')],
  },
  {
    nom: '06 Trois-pièces et couloir',
    pieces: [
      { id: 'cou', nom: 'Couloir', au: [0, 3.6], forme: [7.4, 1.1] },
      { id: 'sej', nom: 'Séjour', au: [0, 0], forme: [4.6, 3.5], meubles: [['canape2', 2.0, 3.0, 180], ['tv', 2.0, 0.06], ['tableOvale', 3.7, 1.3, 90]] },
      { id: 'cui', nom: 'Cuisine', au: [4.7, 0], forme: [2.7, 3.5], meubles: [['evier', 2.4, 0.9, 90], ['meubleBas80', 2.4, 1.7, 90], ['fourEtPlaque', 2.4, 2.4, 90], ['frigo', 2.37, 3.1, 90], ['meubleBas80', 0.9, 0.3], ['meubleBas80', 1.7, 0.3]] },
      { id: 'ch1', nom: 'Chambre 1', au: [0, 4.8], forme: [3.5, 3.6], meubles: [['lit140', 1.75, 2.55, 180], ['commode', 0.3, 0.8, 270]] },
      { id: 'ch2', nom: 'Chambre 2', au: [3.6, 4.8], forme: [2.6, 3.6], meubles: [['lit90', 0.5, 2.6, 180], ['bureau', 2.25, 2.4, 90], ['armoire2p', 2.3, 0.9, 90]] },
      { id: 'sdb', nom: 'Salle de bains', au: [6.3, 4.8], forme: [2.3, 2.4], meubles: [['baignoire', 1.4, 2.0], ['doubleVasque', 1.98, 0.75, 90], ['secheServiettes', 0.1, 1.5, 270]] },
    ],
    baies: [porte(0, 3.7, 0, 4.6), porte(3.5, 3.55, 4.33, 3.55), porte(5.0, 3.55, 5.83, 3.55), porte(2.4, 4.75, 3.23, 4.75), porte(3.7, 4.75, 4.53, 4.75), porte(6.5, 4.75, 7.23, 4.75), fenetre(0, 1, 0, 2.6, 0.4), fenetre(5.6, 0, 6.6, 0, 1.1), fenetre(1.0, 8.4, 2.5, 8.4), fenetre(4.4, 8.4, 5.6, 8.4)],
  },
  {
    nom: '07 Grande pièce à vivre',
    pieces: [
      { id: 'viv', nom: 'Séjour cuisine', au: [0, 0], forme: [9.0, 5.0], meubles: [['colonneFour', 8.7, 0.3], ['frigo', 8.0, 0.33], ['meubleBas80', 7.3, 0.3], ['evier', 6.5, 0.3], ['lv', 5.8, 0.3], ['meubleBas80', 5.1, 0.3], ['ilot', 6.8, 2.1], ['canapeAngle', 1.9, 1.6], ['meubleTv', 1.9, 4.75, 180], ['tableExtensible', 5.8, 3.9]] },
      { id: 'bur', nom: 'Bureau', au: [9.1, 0], forme: [2.6, 3.0], meubles: [['bureau160', 1.4, 0.4], ['biblio', 2.4, 1.8, 90]] },
      { id: 'cel', nom: 'Buanderie', au: [9.1, 3.1], forme: [2.6, 1.9], meubles: [['ll', 2.3, 0.35, 90], ['sl', 2.3, 1.0, 90]] },
    ],
    baies: [porte(9.0, 4.0, 9.0, 4.83), porte(9.05, 1.9, 9.05, 2.73), fenetre(0.6, 0, 3.4, 0, 0, 'roulant'), fenetre(5.6, 5.0, 8.2, 5.0, 0, 'roulant'), fenetre(9.9, 0, 11.1, 0), porte(3.6, 5.0, 4.5, 5.0)],
  },
  {
    nom: '08 Trois-pièces nu',
    pieces: [
      { id: 'ent', nom: 'Entrée', au: [0, 0], forme: [1.6, 4.5] },
      { id: 'sej', nom: 'Séjour', au: [1.7, 0], forme: [5.4, 4.5] },
      { id: 'cui', nom: 'Cuisine', au: [7.2, 0], forme: [2.8, 3.8] },
      { id: 'ch1', nom: 'Chambre 1', au: [1.7, 4.6], forme: [3.4, 3.4] },
      { id: 'ch2', nom: 'Chambre 2', au: [5.2, 4.6], forme: [3.0, 3.4] },
      { id: 'bur', nom: 'Bureau', au: [8.3, 4.6], forme: [2.4, 3.4] },
      { id: 'sdb', nom: 'Salle de bains', au: [0, 4.6], forme: [1.6, 2.6] },
    ],
    baies: [porte(0.3, 0, 1.2, 0), porte(1.65, 1.5, 1.65, 2.33), porte(7.15, 2.7, 7.15, 3.53), porte(2.0, 4.55, 2.83, 4.55), porte(5.4, 4.55, 6.23, 4.55), porte(8.4, 4.55, 9.23, 4.55), porte(0.4, 4.55, 1.13, 4.55), fenetre(3.2, 0, 5.6, 0, 0, 'roulant'), fenetre(8.0, 0, 9.2, 0, 1.1), fenetre(2.6, 8, 4.0, 8, 0.95, 'roulant'), fenetre(6.0, 8, 7.4, 8), fenetre(9.0, 8, 10.2, 8)],
  },
  {
    nom: '09 Logement commencé',
    pieces: [
      { id: 'sej', nom: 'Séjour', au: [0, 0], forme: [5.0, 4.0], meubles: [['canape3', 2.5, 3.5, 180], ['meubleTv', 2.5, 0.25]] },
      { id: 'cha', nom: 'Chambre', au: [5.1, 0], forme: [3.4, 4.0], meubles: [['lit160', 1.7, 1.05]] },
      { id: 'cui', nom: 'Cuisine', au: [0, 4.1], forme: [3.2, 2.8], meubles: [['meubleBas80', 0.6, 2.5, 180], ['evier', 1.4, 2.5, 180], ['plaque', 2.1, 2.5, 180], ['meubleBas80', 2.8, 2.5, 180]] },
    ],
    baies: [porte(0, 3.0, 0, 3.9), porte(5.05, 2.9, 5.05, 3.73), porte(1.0, 4.05, 1.83, 4.05), fenetre(1.6, 0, 3.4, 0), fenetre(6.0, 4.0, 7.4, 4.0)],
    deja: [
      { mur: 'sej-m0', kind: 'prise2', along: 1.2, height: 0.25, side: 1 },
      { mur: 'sej-m0', kind: 'rj45', along: 1.35, height: 0.25, side: 1 },
      { mur: 'cha-m0', kind: 'prise', along: 0.6, height: 0.65, side: 1 },
      { mur: 'cha-m3', kind: 'inter', along: 1.5, height: 1.1, side: 1 },
      { mur: 'cui-m2', kind: 'prise2', along: 2.6, height: 1.1, side: 1 },
    ],
  },
  {
    nom: '10 Chambres d’enfants',
    pieces: [
      { id: 'c1', nom: 'Chambre 1', au: [0, 0], forme: [3.0, 3.2], meubles: [['litSuperpose', 0.55, 1.1, 0], ['bureauEnfant', 2.65, 1.2, 90]] },
      { id: 'c2', nom: 'Chambre 2', au: [3.1, 0], forme: [3.2, 3.2], meubles: [['litBebe', 0.5, 0.75], ['tableLanger', 2.8, 1.0, 90]] },
      { id: 'c3', nom: 'Chambre parentale', au: [6.4, 0], forme: [4.4, 3.8], meubles: [['lit180', 2.2, 1.05], ['chevet', 0.95, 0.22], ['chevet', 3.45, 0.22], ['tv', 2.2, 3.74, 180], ['dressing', 0.35, 2.6, 270]] },
    ],
    baies: [porte(0.2, 3.2, 1.03, 3.2), porte(3.3, 3.2, 4.13, 3.2), porte(10.8, 2.6, 10.8, 3.43), fenetre(1.4, 0, 2.6, 0, 0.95, 'roulant'), fenetre(4.5, 0, 5.8, 0, 0.95, 'roulant')],
  },
  {
    nom: '11 Séjour en L',
    pieces: [
      { id: 'sej', nom: 'Salon', au: [0, 0], forme: [[0, 0], [6.5, 0], [6.5, 3.0], [3.6, 3.0], [3.6, 5.8], [0, 5.8]], meubles: [['canape3', 0.5, 1.8, 270], ['tableRepas', 1.8, 4.6, 90], ['bureau', 5.8, 0.35]] },
      { id: 'cui', nom: 'Cuisine', au: [3.7, 3.1], forme: [2.8, 2.7], meubles: [['meubleBas80', 0.4, 0.3], ['meubleBas80', 1.2, 0.3], ['evierDouble', 1.5, 2.4, 180], ['fourEtPlaque', 0.6, 2.4, 180], ['frigoEncastre', 2.45, 2.4, 180]] },
    ],
    baies: [porte(2.4, 5.8, 3.3, 5.8), passage(3.65, 4.0, 3.65, 4.9), fenetre(0, 3.6, 0, 5.4, 0.4), fenetre(3.0, 0, 5.0, 0, 0, 'roulant')],
  },
  {
    nom: '12 Maison, bas',
    pieces: [
      { id: 'deg', nom: 'Dégagement', au: [0, 0], forme: [1.2, 6.5] },
      { id: 'sej', nom: 'Séjour', au: [1.3, 0], forme: [7.0, 4.4], meubles: [['canape4', 2.4, 3.85, 180], ['meubleTvSuspendu', 2.4, 0.25], ['tv', 2.4, 0.06], ['tableRepas', 5.6, 2.0], ['poeleBois', 6.6, 4.0]] },
      { id: 'wc', nom: 'WC', au: [1.3, 4.5], forme: [1.0, 2.0], meubles: [['wc', 0.5, 1.65, 180], ['laveMains', 0.85, 0.5, 90]] },
      { id: 'cui', nom: 'Cuisine', au: [2.4, 4.5], forme: [5.9, 2.6], meubles: [['frigo', 0.35, 2.27, 180], ['meubleBas120', 1.3, 2.3, 180], ['evier', 2.3, 2.3, 180], ['lv', 3.0, 2.3, 180], ['meubleBas120', 3.9, 2.3, 180], ['plaque80', 4.9, 2.3, 180], ['meubleBas40', 5.5, 2.3, 180]] },
      { id: 'gar', nom: 'Garage', au: [8.4, 0], forme: [3.0, 5.5] },
    ],
    baies: [porte(0.15, 0, 1.05, 0), porte(1.25, 3.0, 1.25, 3.83), porte(1.25, 4.8, 1.25, 5.53), porte(3.0, 4.45, 3.83, 4.45), porte(8.35, 0.5, 8.35, 1.33), porte(0.2, 6.5, 1.03, 6.5), passage(6.0, 4.45, 7.4, 4.45), fenetre(5.6, 0, 7.4, 0, 0, 'roulant'), fenetre(4.2, 7.1, 5.6, 7.1, 1.15)],
  },
  {
    nom: '13 Petites pièces',
    pieces: [
      { id: 'kit', nom: 'Kitchenette', au: [0, 0], forme: [1.6, 1.9], meubles: [['evier', 0.5, 0.3], ['frigoBas', 1.25, 0.3]] },
      { id: 'cha', nom: 'Chambre', au: [1.7, 0], forme: [2.4, 3.6], meubles: [['lit140', 0.75, 1.05]] },
      { id: 'sde', nom: 'Salle d’eau', au: [0, 2.0], forme: [1.6, 1.6], meubles: [['doucheAngle', 0.45, 1.15], ['lavabo', 1.3, 0.3, 90]] },
    ],
    baies: [porte(0, 1.0, 0, 1.73), porte(0.4, 1.95, 1.03, 1.95), fenetre(2.4, 0, 3.4, 0), porte(3.2, 3.6, 4.0, 3.6)],
  },
];

const SOL = -1.3;
export interface PlanDuBanc {
  walls: WallSeg[];
  openings: WallSeg[];
  rooms: { id: string; name: string; wallIds: string[] }[];
  objects: { id: string; category: string; modele: string; width: number; depth: number; height: number; transform: number[]; roomId: string }[];
  fixtures: Fixture[];
}

export function planDuBanc(l: LogementDuBanc): PlanDuBanc {
  let n = 0;
  const h = l.h ?? 2.5;
  const plan: PlanDuBanc = { walls: [], openings: [], rooms: [], objects: [], fixtures: [] };
  for (const p of l.pieces) {
    const [ox, oz] = p.au;
    const coins: Pt[] = (Array.isArray(p.forme[0]) ? (p.forme as [number, number][]) : ([[0, 0], [p.forme[0], 0], [p.forme[0], p.forme[1]], [0, p.forme[1]]] as [number, number][])).map(([x, z]) => ({ x: ox + x, z: oz + z }));
    const murs = coins.map((a, i): WallSeg => ({ id: `${p.id}-m${i}`, type: 'wall', a, b: coins[(i + 1) % coins.length], height: h, yCenter: SOL + h / 2, roomId: p.id }));
    plan.walls.push(...murs);
    plan.rooms.push({ id: p.id, name: p.nom, wallIds: murs.map((m) => m.id) });
    for (const [cle, x, z, angle = 0] of p.meubles ?? []) {
      const m = catalogItem(cle);
      if (!m) throw new Error(`Meuble inconnu au banc : ${cle}`);
      const y = (angle * Math.PI) / 180;
      const [c, s] = [Math.cos(y), Math.sin(y)];
      plan.objects.push({ id: `o${++n}`, category: m.category, modele: m.key, width: m.w, depth: m.d, height: m.h, roomId: p.id, transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, ox + x, SOL + (m.base ?? 0) + m.h / 2, oz + z, 1] });
    }
  }
  l.baies.forEach((b, i) => {
    const [x1, z1, x2, z2] = b.seg;
    const bas = b.type === 'window' ? b.allege ?? 0.95 : 0;
    const haut = 2.1 - bas;
    plan.openings.push({ id: `${b.type}${i}`, type: b.type, a: { x: x1, z: z1 }, b: { x: x2, z: z2 }, height: haut, yCenter: SOL + bas + haut / 2, ...(b.volet ? { volet: b.volet } : {}), ...(b.versExterieur ? { versExterieur: true } : {}) });
  });
  plan.fixtures = (l.deja ?? []).map(({ mur, ...f }, i) => ({ id: `el-${i}`, wallId: mur, ...f }));
  return plan;
}
