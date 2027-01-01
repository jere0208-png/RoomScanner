/**
 * DES LOGEMENTS DE TOUTE SORTE pour l'automatique, au-delà des treize du banc :
 * ceux que le nom trompe, ceux qui penchent, ceux qui n'ont pas de porte. Inventés.
 */
import { pointInPolygon } from '../../src/geometry/appearance';
import { roomParts, type Pt } from '../../src/geometry/floorplan';
import { planDeReference } from '../epreuves/plansDeReference';
import { LOGEMENTS, planDuBanc, type BaieDuBanc, type LogementDuBanc, type Meuble, type PlanDuBanc } from './logements';

const porte = (x1: number, z1: number, x2: number, z2: number): BaieDuBanc => ({ type: 'door', seg: [x1, z1, x2, z2] });
const fenetre = (x1: number, z1: number, x2: number, z2: number, allege = 0.95): BaieDuBanc => ({ type: 'window', seg: [x1, z1, x2, z2], allege });

/** Le même studio, quel que soit le nom de sa pièce : ce qu'il contient ne change pas. */
const studio = (nom: string, meubles: Meuble[] = []): LogementDuBanc => ({
  nom: `Studio nommé « ${nom} »`,
  pieces: [
    { id: 'viv', nom, au: [0, 0], forme: [6.2, 4.1], meubles: meubles.length ? meubles : [['meubleBas80', 3.4, 0.3], ['evier', 4.2, 0.3], ['plaque', 4.9, 0.3], ['frigo', 5.55, 0.33], ['lit140', 0.75, 3.05, 180], ['canape2', 2.0, 0.5], ['tableRonde', 3.7, 2.6]] },
    { id: 'sde', nom: 'Salle d’eau', au: [6.3, 0], forme: [2.1, 1.9], meubles: [['douche', 1.6, 0.5], ['meubleVasque', 0.6, 0.27], ['wc', 1.75, 1.5, 270]] },
  ],
  baies: [porte(5.2, 4.1, 6.03, 4.1), fenetre(0, 0.6, 0, 1.9), porte(6.25, 1.1, 6.25, 1.83)],
});

export const ESSAIS: LogementDuBanc[] = [
  ...['Chambre', 'Cuisine', 'Pièce 1', '', 'Studio', 'Bureau', 'Séjour'].map((n) => studio(n)),
  // Sans rien de posé au coin cuisine que l'évier et le réfrigérateur.
  { ...studio('Chambre', [['meubleBas80', 3.9, 0.3], ['evier', 4.7, 0.3], ['frigoBas', 5.35, 0.3], ['lit140', 0.75, 3.05, 180], ['tableRonde', 3.0, 2.0]]), nom: 'Studio « Chambre », évier et frigo bas' },
  {
    nom: 'T1, « Chambre » et cuisine séparée',
    pieces: [
      { id: 'cha', nom: 'Chambre', au: [0, 0], forme: [4.6, 4.2], meubles: [['lit140', 0.75, 1.05], ['canape2', 3.2, 3.7, 180], ['tv', 3.2, 0.06]] },
      { id: 'cui', nom: 'Cuisine', au: [4.7, 0], forme: [2.2, 2.4], meubles: [['evier', 0.45, 0.3], ['plaque', 1.1, 0.3], ['frigo', 1.8, 0.33]] },
      { id: 'sde', nom: 'Salle d’eau', au: [4.7, 2.5], forme: [2.2, 1.7], meubles: [['douche', 1.7, 0.45], ['lavabo', 0.5, 1.45, 180]] },
    ],
    baies: [porte(0.4, 4.2, 1.3, 4.2), porte(4.65, 1.2, 4.65, 1.93), porte(4.65, 3.0, 4.65, 3.73), fenetre(1.8, 0, 2.6, 0)],
  },
  {
    nom: 'Chambre avec lavabo, maison scannée en partie',
    pieces: [{ id: 'cha', nom: 'Chambre', au: [0, 0], forme: [3.6, 3.4], meubles: [['lit140', 1.8, 1.05], ['lavabo', 3.3, 2.9, 90]] }],
    baies: [porte(0.3, 3.4, 1.13, 3.4), fenetre(0, 1.2, 0, 2.2)],
  },
  {
    nom: 'Séjour, table contre le mur d’en face',
    pieces: [{ id: 'sej', nom: 'Séjour', au: [0, 0], forme: [5.0, 4.2], meubles: [['canape3', 2.4, 3.75, 180], ['tableRepas', 2.4, 0.5]] }],
    baies: [porte(0, 3.0, 0, 3.83), fenetre(5.0, 1.2, 5.0, 2.8)],
  },
  {
    nom: 'Séjour, canapé au milieu, table derrière',
    pieces: [{ id: 'sej', nom: 'Séjour', au: [0, 0], forme: [7.0, 4.4], meubles: [['canape3', 3.4, 2.2, 90], ['tableRepas', 5.9, 2.2, 90], ['buffet', 5.5, 4.15, 180]] }],
    baies: [porte(4.4, 0, 5.23, 0), fenetre(1.0, 4.4, 2.6, 4.4)],
  },
  {
    nom: 'Séjour, télé en face et table devant',
    pieces: [{ id: 'sej', nom: 'Salon', au: [0, 0], forme: [5.6, 4.4], meubles: [['canape3', 0.5, 2.2, 270], ['meubleTv', 5.38, 2.2, 90], ['tv', 5.5, 2.2, 90], ['tableOvale', 4.0, 0.9]] }],
    baies: [porte(0.4, 4.4, 1.23, 4.4), fenetre(2.0, 0, 3.6, 0)],
  },
  {
    nom: 'T4, tout nommé « Pièce »',
    pieces: [
      { id: 'a', nom: 'Pièce 1', au: [0, 0], forme: [5.2, 4.6], meubles: [['canape3', 2.4, 4.1, 180], ['meubleTv', 2.4, 0.25], ['tableRepas', 4.2, 2.0]] },
      { id: 'b', nom: 'Pièce 2', au: [5.3, 0], forme: [3.2, 3.2], meubles: [['evier', 0.6, 0.3], ['plaque', 1.5, 0.3], ['meubleBas80', 2.3, 0.3], ['frigo', 2.85, 1.2, 90]] },
      { id: 'c', nom: 'Pièce 3', au: [0, 5.9], forme: [3.2, 3.6], meubles: [['lit160', 1.6, 2.5, 180]] },
      { id: 'd', nom: 'Pièce 4', au: [3.3, 5.9], forme: [3.0, 3.6], meubles: [['lit90', 0.5, 2.55, 180], ['bureau', 2.65, 1.6, 90]] },
      { id: 'e', nom: 'Pièce 5', au: [6.4, 5.9], forme: [3.0, 3.6], meubles: [['lit140', 1.5, 2.5, 180]] },
      { id: 'f', nom: 'Pièce 6', au: [8.6, 0], forme: [2.2, 2.4], meubles: [['baignoire', 1.1, 2.0], ['meubleVasque', 1.0, 0.27]] },
      { id: 'g', nom: 'Couloir', au: [0, 4.7], forme: [10.8, 1.1] },
    ],
    baies: [porte(10.8, 4.8, 10.8, 5.7), porte(0.4, 4.65, 1.23, 4.65), porte(5.4, 4.65, 6.23, 4.65), porte(0.4, 5.85, 1.23, 5.85), porte(3.5, 5.85, 4.33, 5.85), porte(6.6, 5.85, 7.43, 5.85), fenetre(1.0, 0, 2.6, 0), fenetre(1.0, 9.5, 2.2, 9.5), fenetre(4.2, 9.5, 5.2, 9.5), fenetre(7.4, 9.5, 8.4, 9.5)],
  },
  {
    nom: 'Pièce sans porte',
    pieces: [{ id: 'cha', nom: 'Chambre', au: [0, 0], forme: [3.4, 3.4], meubles: [['lit140', 1.7, 1.05]] }],
    baies: [fenetre(1.0, 3.4, 2.2, 3.4)],
  },
  {
    nom: 'Logement sans aucune porte',
    pieces: [
      { id: 'sej', nom: 'Séjour', au: [0, 0], forme: [4.6, 4.0], meubles: [['canape2', 2.2, 3.5, 180]] },
      { id: 'cui', nom: 'Cuisine', au: [4.7, 0], forme: [2.6, 4.0], meubles: [['evier', 2.3, 1.0, 90], ['plaque', 2.3, 2.2, 90]] },
      { id: 'sdb', nom: 'Salle de bains', au: [7.4, 0], forme: [2.2, 2.2], meubles: [['baignoire', 1.1, 1.8], ['lavabo', 0.6, 0.3]] },
    ],
    baies: [],
  },
  {
    nom: 'Murs inclinés',
    pieces: [
      { id: 'sej', nom: 'Séjour', au: [0, 0], forme: [[0, 0], [5.4, 0.9], [5.0, 4.6], [0, 4.0]], meubles: [['canape3', 2.4, 3.75, 187]] },
      { id: 'cha', nom: 'Chambre', au: [0, 4.7], forme: [[0, -0.55], [4.0, -0.06], [3.3, 3.4], [0, 3.0]], meubles: [['lit140', 0.8, 1.4, 270]] },
    ],
    baies: [porte(0, 2.6, 0, 3.43), porte(2.6, 4.39, 3.42, 4.49), fenetre(1.6, 0.267, 3.2, 0.533), fenetre(0, 6.5, 0, 7.4)],
  },
  {
    nom: 'Combles, murs bas',
    h: 1.15,
    pieces: [{ id: 'cha', nom: 'Chambre', au: [0, 0], forme: [3.6, 3.6], meubles: [['lit140', 1.8, 1.05]] }],
    baies: [],
  },
  {
    nom: 'Très petite chambre pleine',
    pieces: [{ id: 'cha', nom: 'Chambre', au: [0, 0], forme: [2.2, 2.6], meubles: [['lit140', 0.72, 1.55, 180], ['armoire2p', 1.85, 0.75, 90]] }],
    baies: [porte(0.2, 0, 0.93, 0), fenetre(0.5, 2.6, 1.5, 2.6)],
  },
];

/** Tourne un logement entier : un relevé n'est jamais aligné sur les axes. */
export function tourner(p: PlanDuBanc, degres: number): PlanDuBanc {
  const [c, s] = [Math.cos((degres * Math.PI) / 180), Math.sin((degres * Math.PI) / 180)];
  const t = (q: Pt): Pt => ({ x: q.x * c - q.z * s, z: q.x * s + q.z * c });
  const seg = <T extends { a: Pt; b: Pt }>(w: T): T => ({ ...w, a: t(w.a), b: t(w.b) });
  return {
    ...p,
    walls: p.walls.map(seg),
    openings: p.openings.map(seg),
    objects: p.objects.map((o) => {
      const m = [...o.transform];
      const ou = t({ x: m[12], z: m[14] });
      const yaw = Math.atan2(m[2], m[0]) + (degres * Math.PI) / 180;
      [m[0], m[2], m[8], m[10], m[12], m[14]] = [Math.cos(yaw), Math.sin(yaw), -Math.sin(yaw), Math.cos(yaw), ou.x, ou.z];
      return { ...o, transform: m };
    }),
  };
}

/** Comme l'iPhone les rend : ni modèle, ni dos ; des boîtes et leurs six mots. */
export const sansModele = (p: PlanDuBanc): PlanDuBanc => ({ ...p, objects: p.objects.map(({ modele: _, ...o }) => o as never) });

export const PLANS_D_ESSAI = (): { nom: string; plan: PlanDuBanc }[] => [
  ...[...ESSAIS, ...LOGEMENTS].flatMap((l) => {
    const plan = planDuBanc(l);
    return [
      { nom: l.nom, plan },
      { nom: `${l.nom}, tourné de 17°`, plan: tourner(plan, 17) },
      { nom: `${l.nom}, sans modèle`, plan: sansModele(plan) },
    ];
  }),
  ...(['studio', 't3', 'maison', 'trente'] as const).map((n) => ({ nom: `Référence ${n}`, plan: planDeReference(n) as never as PlanDuBanc })),
];

/**
 * UN TIRAGE VRAISEMBLABLE : le hasard pose un réfrigérateur dans la porte et un
 * îlot dans l'évier. Ce qui chevauche un autre meuble, sort ou bouche une porte est
 * retiré ; ce qui reste est un logement qu'on pourrait relever.
 */
export function vraisemblable(p: PlanDuBanc): PlanDuBanc {
  const coins = (o: PlanDuBanc['objects'][number], jeu: number): Pt[] => {
    const t = o.transform;
    const n = Math.hypot(t[0], t[2]) || 1;
    const u = { x: t[0] / n, z: t[2] / n };
    const [w, d] = [o.width / 2 + jeu, o.depth / 2 + jeu];
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: t[12] + u.x * a * w - u.z * b * d, z: t[14] + u.z * a * w + u.x * b * d }));
  };
  /** Deux quadrilatères convexes se touchent-ils ? Un axe les sépare, ou non. */
  const touche = (a: Pt[], b: Pt[]) =>
    ![a, b].some((c) => c.some((q, i) => {
      const r = c[(i + 1) % c.length];
      const n = { x: -(r.z - q.z), z: r.x - q.x };
      const sur = (l: Pt[]) => l.map((v) => v.x * n.x + v.z * n.z);
      const [x, y] = [sur(a), sur(b)];
      return Math.max(...x) <= Math.min(...y) + 1e-9 || Math.max(...y) <= Math.min(...x) + 1e-9;
    }));
  const seuils = p.openings.filter((o) => o.type !== 'window').map((o) => {
    const L = Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z) || 1;
    const n = { x: (-(o.b.z - o.a.z) / L) * 0.7, z: ((o.b.x - o.a.x) / L) * 0.7 };
    return [{ x: o.a.x + n.x, z: o.a.z + n.z }, { x: o.b.x + n.x, z: o.b.z + n.z }, { x: o.b.x - n.x, z: o.b.z - n.z }, { x: o.a.x - n.x, z: o.a.z - n.z }];
  });
  const pieces = roomParts(p.walls, p.rooms as never).flatMap((r) => (r.surface ? [r.surface.pts] : []));
  const gardes: PlanDuBanc['objects'] = [];
  for (const o of p.objects) {
    const ici = coins(o, -0.03);
    const bas = o.transform[13] - o.height / 2;
    if (seuils.some((s) => touche(ici, s)) || !pieces.some((c) => pointInPolygon({ x: o.transform[12], z: o.transform[14] }, c))) continue;
    if (gardes.some((g) => touche(ici, coins(g, -0.03)) && bas < g.transform[13] + g.height / 2 - 0.02 && g.transform[13] - g.height / 2 < bas + o.height - 0.02)) continue;
    gardes.push(o);
  }
  return { ...p, objects: gardes };
}
