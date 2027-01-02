/**
 * OÙ IL Y A DU VERRE, ET CE QU'IL LAISSE VOIR — 31/12/2026.
 *
 * Le verre commun à tous les meubles s'est mis à laisser voir à travers. La
 * douche et la vitrine y ont gagné ; la porte d'entrée et la porte de garage y
 * ont perdu leur jour, posé sur un panneau plein, et personne ne les avait
 * regardées. Ici, TOUT ce qui porte du verre a sa réponse : on voit à travers,
 * ou il est dépoli. Un modèle nouveau sans réponse fait échouer l'épreuve.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { CATALOG_ITEMS } from '../src/geometry/catalogue';
import { CATALOGUE as OUVERTURES } from '../src/geometry/modelesOuvertures';
import { LUMINAIRES, luminaireDe } from '../src/geometry/luminaires';
import { fabriquerLuminaire } from '../src/geometry/luminaires3d';
import { modeleDe, PAR_SOMMET, TEINTES, type GroupeLocal, type ModeleLocal, type PoseDeMeuble } from '../src/geometry/modeles3d';
import { buildScene } from '../src/geometry/scene3d';
import type { WallSeg } from '../src/geometry/floorplan';
import { MAQUETTE } from '../src/ui/maquette';

/**
 * « à travers » : on voit ce qui est derrière, jamais un panneau plaqué dessus.
 * « bocal » : on voit ce qu'il contient, et qui le touche.
 * « dépoli » : plein, d'une teinte qui se lit sur le panneau qui le porte.
 */
type Reponse = 'à travers' | 'bocal' | 'dépoli';
/** CE QUE CHAQUE VERRE LAISSE VOIR. Un modèle nouveau s'ajoute ici, après l'avoir regardé dans la visite. */
const REPONSES: Record<string, Reponse> = {
  'meuble meubleHautVitre': 'à travers',
  'meuble vitrine': 'à travers',
  'meuble paroiDouche': 'à travers',
  'meuble vaisselle': 'à travers',
  'meuble tableBasseVerre': 'à travers',
  'meuble aquarium': 'à travers',
  'meuble cheminee': 'à travers',
  'meuble baignoireDouche': 'à travers',
  'meuble douche': 'à travers',
  'meuble doucheAngle': 'à travers',
  'meuble doucheItalienne': 'à travers',
  'ouverture vitree': 'à travers',
  'ouverture deux': 'à travers',
  'ouverture un': 'à travers',
  'ouverture hublot': 'à travers',
  'ouverture portefenetre': 'à travers',
  'ouverture baie2': 'à travers',
  'ouverture baie3': 'à travers',
  'luminaire verre-souffle': 'à travers',
  'meuble etagereCuisine': 'bocal',
  'ouverture entree': 'dépoli',
  'ouverture garage': 'dépoli',
};

const estVerre = (g: GroupeLocal) => g.mat === 'verre' || g.mat === 'vitrage';
const estDepoli = (g: GroupeLocal) => g.couleur === TEINTES.depoli;
type V = [number, number, number];
const triangles = (gs: GroupeLocal[]): V[][] =>
  gs.flatMap((g) => Array.from({ length: g.i.length / 3 }, (_, t) => [0, 1, 2].map((k) => {
    const o = g.i[t * 3 + k] * PAR_SOMMET;
    return [g.v[o], g.v[o + 1], g.v[o + 2]] as V;
  })));
const moins = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const croix = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scal = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** À quelle distance la droite `o` + t·`d` traverse le triangle, des deux côtés ; l'infini sinon. */
function coupe(o: V, d: V, [a, b, c]: V[]): number {
  const [u, v] = [moins(b, a), moins(c, a)];
  const p = croix(d, v);
  const det = scal(u, p);
  if (Math.abs(det) < 1e-12) return Infinity;
  const s = moins(o, a);
  const x = scal(s, p) / det;
  const q = croix(s, u);
  const y = scal(d, q) / det;
  return x < 0 || y < 0 || x + y > 1 ? Infinity : Math.abs(scal(v, q) / det);
}

/** La part du verre, en surface, plaquée à moins de trois centimètres d'un plein : elle ne montre que lui. */
function plaque(m: ModeleLocal): number {
  const pleins = triangles(m.groupes.filter((g) => !estVerre(g) && !g.lampe));
  let [colle, tout] = [0, 0];
  for (const t of triangles(m.groupes.filter(estVerre))) {
    const n = croix(moins(t[1], t[0]), moins(t[2], t[0]));
    const l = Math.hypot(...n);
    if (l < 1e-6) continue;
    const c = [0, 1, 2].map((k) => (t[0][k] + t[1][k] + t[2][k]) / 3) as V;
    const d = n.map((x) => x / l) as V;
    tout += l;
    if (pleins.some((p) => coupe(c, d, p) < 0.03)) colle += l;
  }
  return tout > 0 ? colle / tout : 0;
}

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r1',
});
/** Une menuiserie du catalogue, posée par l'app : son volume dans la maquette, ou dans la visite. */
function ouverture(cle: (typeof OUVERTURES)[number]['cle'], visite: boolean): ModeleLocal[] {
  useScanStore.setState({
    walls: [mur('n', 0, 0, 6, 0), mur('e', 6, 0, 6, 4), mur('s', 6, 4, 0, 4), mur('o', 0, 4, 0, 0)],
    openings: [], objects: [], fixtures: [], ceiling: [], photos: [],
    rooms: [{ id: 'r1', name: 'Séjour', floor: null }], screen: 'result', currentSaveId: null, scanName: 'Essai',
  } as never);
  useScanStore.getState().addOpening('n', cle);
  const { walls, openings, rooms } = useScanStore.getState();
  const s = buildScene(walls, openings, [], { palette: MAQUETTE, rooms: rooms as never, showSurfaces: true, plafonds: visite });
  return (s.meubles ?? []).map(modeleDe);
}

/** Tout ce qui se pose, par son nom de catalogue. */
const TOUT: [string, () => ModeleLocal[]][] = [
  ...CATALOG_ITEMS.map((i): [string, () => ModeleLocal[]] => [
    `meuble ${i.key}`,
    () => [modeleDe({ id: i.key, category: i.category, modele: i.key, width: i.w, depth: i.d, height: i.h, cx: 0, cz: 0, yaw: 0, yb: i.base ?? 0 } as PoseDeMeuble)],
  ]),
  // Dans la maquette et dans la visite : le vitrage n'y est pas le même.
  ...OUVERTURES.map((o): [string, () => ModeleLocal[]] => [`ouverture ${o.cle}`, () => [...ouverture(o.cle, false), ...ouverture(o.cle, true)]]),
  ...LUMINAIRES.map((m): [string, () => ModeleLocal[]] => [
    `luminaire ${m.id}`,
    () => [fabriquerLuminaire(luminaireDe({ modele: m.id }, m.points[0], { hauteur: 2.5 }), m.pose === 'ruban' ? { points: [{ x: 0, z: 0 }, { x: 3, z: 0 }], ferme: false } : undefined)],
  ]),
];

it('tout ce qui porte du verre a sa réponse, et rien d’autre', () => {
  const portent = TOUT.filter(([, f]) => f().some((m) => m.groupes.some((g) => estVerre(g) || estDepoli(g)))).map(([nom]) => nom);
  expect(portent.sort()).toEqual(Object.keys(REPONSES).sort());
});

it.each(TOUT.filter(([nom]) => REPONSES[nom]))('%s', (nom, f) => {
  for (const m of f()) {
    const [verre, depoli] = [m.groupes.some(estVerre), m.groupes.some(estDepoli)];
    if (REPONSES[nom] === 'dépoli') expect({ verre, depoli }).toEqual({ verre: false, depoli: true });
    else {
      expect({ verre, depoli }).toEqual({ verre: true, depoli: false });
      if (REPONSES[nom] === 'à travers') expect(plaque(m)).toBeLessThan(0.5);
    }
  }
});
