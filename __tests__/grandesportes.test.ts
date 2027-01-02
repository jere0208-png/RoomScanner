/**
 * LES GRANDES PORTES, SUR TOUTE LA GRILLE — largeurs, hauteurs, ouverte ou
 * fermée, et ce qu'il y a derrière. Relevé du patron : « j'ai un grand dressing
 * avec une double porte glissante […] elle construit comme une très grande
 * porte avec une seule poignée ». L'app décide seule.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import type { ObjectData, SurfaceData } from 'react-native-room-scan';
import { roomParts, segLength, type WallSeg } from '../src/geometry/floorplan';
import { coulissantesDoubles, fenetresDouteuses } from '../src/geometry/grandesPortes';
import { nomSurLeMur } from '../src/geometry/menuiseries';
import { aDeuxVantaux, bat, jointsDeFace, modeleDe, nomDuModele, panneauxDe, placeDuPanneau, traitsCoulissants } from '../src/geometry/modelesOuvertures';
import { modeleDe as volumeDe } from '../src/geometry/modeles3d';
import { pocheDesMurs } from '../src/geometry/poche';
import { buildScene } from '../src/geometry/scene3d';
import { buildDxf } from '../src/export/dxf';
import { useScanStore } from '../src/store/scanStore';
import { MAQUETTE } from '../src/ui/maquette';

const attribut = (p: { attributes?: string[] }, cle: string) => p.attributes?.find((a) => a.startsWith(`${cle}:`))?.split(':')[1];
const SOL = -1.3;
let n = 0;
const surf = (type: string, [ax, az, bx, bz]: number[], h: number, bas = 0, open = false): SurfaceData => {
  const L = Math.hypot(bx - ax, bz - az);
  const [ux, uz] = [(bx - ax) / L, (bz - az) / L];
  return {
    id: `${type}-${++n}`, type, length: L, height: h, confidence: 'high',
    category: type === 'door' ? `door(isOpen: ${open})` : type,
    transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, SOL + bas + h / 2, (az + bz) / 2, 1],
  } as unknown as SurfaceData;
};
const obj = (category: string, x: number, z: number, width: number, depth: number, height: number): ObjectData =>
  ({ id: `o${++n}`, category, width, depth, height, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, SOL + height / 2, z, 1] }) as ObjectData;
const st = () => useScanStore.getState();
const scan = (surfaces: SurfaceData[], objects: ObjectData[] = []) => {
  useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  st().finalize({ modelPath: '', surfaces, objects, trajet: [] } as never);
};

type Derriere = 'dressing' | 'séjour' | 'véranda' | 'dehors';
let sienne = '';
/** Une chambre de 5 × 4, sa fenêtre au sud ; la porte essayée au nord (z = 4), centrée. */
const poser = (derriere: Derriere, L: number, h: number, open = false, type = 'door') => {
  const porte = surf(type, [2.5 + L / 2, 4, 2.5 - L / 2, 4], h, 0, open);
  sienne = porte.id!;
  const profondeur = derriere === 'dressing' ? 1.8 : derriere === 'véranda' ? 2.5 : 4;
  scan(
    [
      surf('wall', [0, 0, 5, 0], 2.7), surf('wall', [5, 0, 5, 4], 2.7), surf('wall', [5, 4, 0, 4], 2.7), surf('wall', [0, 4, 0, 0], 2.7),
      surf('window', [1.5, 0, 2.8, 0], 1.35, 0.9),
      surf('door', [5, 0.3, 5, 1.13], 2.04),
      ...(derriere === 'dehors'
        ? []
        : [surf('wall', [5, 4, 5, 4 + profondeur], 2.7), surf('wall', [5, 4 + profondeur, 0, 4 + profondeur], 2.7), surf('wall', [0, 4 + profondeur, 0, 4], 2.7)]),
      ...(derriere === 'séjour' ? [surf('window', [4, 8, 2.8, 8], 1.35, 0.9), surf('door', [0, 7.4, 0, 6.57], 2.04)] : []),
      ...(derriere === 'véranda' ? [surf('window', [4.6, 6.5, 0.6, 6.5], 2.1, 0.02), surf('window', [5, 4.5, 5, 6], 2.1, 0.02)] : []),
      porte,
    ],
    [
      obj('sofa', 1, 1.2, 1.9, 0.9, 0.8),
      ...(derriere === 'dressing' ? [obj('storage', 2.5, 5.45, 3, 0.5, 2.1)] : []),
      ...(derriere === 'séjour' ? [obj('table', 2.5, 6.6, 1.4, 0.8, 0.75)] : []),
    ],
  );
  return st().openings.find((o) => o.id === sienne)!;
};
const lu = (o: WallSeg) => (o.type === 'door' && aDeuxVantaux(o) && !bat(o) ? 'coulissante double' : modeleDe(o, SOL));
const doutes = () => fenetresDouteuses(st().openings, st().walls, st().objects as never, contours());
const contours = () => roomParts(st().walls, st().rooms).map((p) => p.surface?.pts ?? []).filter((c) => c.length > 2);
const poseDe = (id: string) =>
  buildScene(st().walls, st().openings, st().objects as never, { palette: MAQUETTE, rooms: st().rooms as never, showSurfaces: true }).meubles!.find((m) => m.id === `porte-${id}`)!;

const LARGEURS = [0.63, 0.73, 0.83, 0.93, 1.03, 1.1, 1.2, 1.4, 1.46, 1.6, 1.8, 2, 2.2, 2.4, 2.6, 3];
const HAUTEURS = [1.95, 2.04, 2.15, 2.3];
const attendu = (d: Derriere, L: number): string => {
  if (L <= 1.05) return 'porte';
  // Trop large pour deux panneaux : la façade de placard en a trois.
  if (d === 'dressing') return L <= 2.6 ? 'coulissante double' : 'placard';
  if (d === 'séjour' && L >= 1.8 && L <= 2.6) return 'coulissante double';
  if (d === 'dehors' ? L >= 1.6 : L >= 2) return 'baie2';
  return 'double';
};

describe.each<Derriere>(['dressing', 'séjour', 'véranda', 'dehors'])('derrière : %s', (d) => {
  it.each(LARGEURS)('%s m, à toutes les hauteurs, ouverte comme fermée', (L) => {
    for (const h of HAUTEURS) {
      for (const open of [false, true]) {
        const o = poser(d, L, h, open);
        const veut = attendu(d, L) === 'baie2' && L < 1.8 ? 'portefenetre' : attendu(d, L);
        expect([L, h, open, lu(o)]).toEqual([L, h, open, veut]);
        // Les cotes mesurées ne bougent pas.
        expect(segLength(o)).toBeCloseTo(L, 2);
        expect(o.height).toBeCloseTo(h, 2);
        // Un battant ne dépasse jamais un mètre et cinq, un panneau 1,30 m.
        if (bat(o)) expect(L / (aDeuxVantaux(o) ? 2 : 1)).toBeLessThanOrEqual(1.05);
        else if (o.type === 'door') expect(L / (panneauxDe(o) || 2)).toBeLessThanOrEqual(1.31);
      }
    }
  });
});

describe('la double coulissante est vraie partout', () => {
  it('plan, volume, face, carnet, fichier de DAO', () => {
    const o = poser('dressing', 2, 2.15);
    const baie = { a: o.a, b: o.b, n: { x: 0, z: 1 }, plus: 0.07, moins: 0.07, coeur: 0 };
    const vantaux = traitsCoulissants(o, baie, { x: 0, z: 1 })!.filter((t) => t.role === 'vantail');
    expect(vantaux).toHaveLength(2);
    for (const v of vantaux) expect(Math.max(...v.pts.map((p) => p.x)) - Math.min(...v.pts.map((p) => p.x))).toBeCloseTo(1, 2);
    expect(jointsDeFace(o)).toEqual([0.5]);
    expect(nomDuModele(o, SOL)).toBe('Porte double coulissante');
    expect(nomSurLeMur({ ...o, open: true }, 0)).toBe('Porte double coulissante');
    const pose = poseDe(o.id);
    expect(attribut(pose, 'PorteVantaux')).toBe('2');
    expect([attribut(pose, 'PorteGlisse'), attribut(pose, 'PorteGlisse2')]).toEqual(['92', '92']);
    // Deux poignées cuvette par face, de part et d'autre du milieu ; un seul rail d'un bout à l'autre.
    const noirs = volumeDe({ ...pose, attributes: pose.attributes!.map((a) => a.replace(/^(PorteGlisse2?):.*/, '$1:0')) }).groupes.filter((g) => g.mat === 'noir');
    const xs: number[] = [];
    for (const g of noirs) for (let k = 0; k < g.v.length; k += 8) if (g.v[k + 1] > 0.9 && g.v[k + 1] < 1.2) xs.push(g.v[k]);
    expect(xs.some((x) => x < -0.03) && xs.some((x) => x > 0.03)).toBe(true);
    expect(Math.max(...xs.map(Math.abs))).toBeLessThan(0.15);
    expect(volumeDe(pose).triangles).toBeLessThan(1200);
    const dxf = buildDxf({ walls: st().walls, openings: [o], fixtures: [], objects: [], rooms: st().rooms } as never);
    const seule = buildDxf({ walls: st().walls, openings: [{ ...o, modele: undefined }], fixtures: [], objects: [], rooms: st().rooms } as never);
    expect(dxf).not.toBe(seule);
  });

  it('battante, coulissante : un appui, dans les deux sens, et « Annuler »', () => {
    const o = poser('séjour', 1.46, 2.04);
    expect(lu(o)).toBe('double');
    st().setModeleOuverture(o.id, 'coulissante');
    const la = () => st().openings.find((x) => x.id === o.id)!;
    expect(lu(la())).toBe('coulissante double');
    st().undo();
    expect(lu(la())).toBe('double');
    st().setModeleOuverture(o.id, 'coulissante');
    st().setModeleOuverture(o.id, 'double');
    expect(lu(la())).toBe('double');
  });

  it('une porte seule de 83 reste à un panneau, à la pose comme au dessin', () => {
    const o = poser('séjour', 0.83, 2.04);
    st().setModeleOuverture(o.id, 'coulissante');
    expect(aDeuxVantaux(st().openings.find((x) => x.id === o.id)!)).toBe(false);
  });
});

/*
  « LE CAISSON D'UNE PORTE À GALANDAGE TRAVERSE LE MUR DE REFEND » — superviseur
  design, 30/12/2026.
*/
describe('ce qui coulisse reste dans son mur', () => {
  const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 });
  // Une façade de 8 m, un refend à x = 5 ; la porte à 60 cm du refend.
  const murs = [mur('f', 0, 0, 8, 0), mur('r', 5, 0, 5, 4)];
  const porte = (plus: object = {}): WallSeg => ({ id: 'p', type: 'door', a: { x: 5.6, z: 0 }, b: { x: 6.5, z: 0 }, height: 2.04, yCenter: 1.02, modele: 'galandage', ...plus });
  const baieDe = (o: WallSeg, ouvertures = [o]) => pocheDesMurs(murs, ouvertures).baies.find((b) => b.id === 'p')!;
  const bords = (o: WallSeg, ouvertures?: WallSeg[]) => {
    const xs = traitsCoulissants(o, baieDe(o, ouvertures), { x: 0, z: 1 })!.flatMap((t) => t.pts.map((q) => q.x));
    return [Math.min(...xs), Math.max(...xs)].map((v) => Math.round(v * 100) / 100);
  };
  it('il s’arrête au refend, au bout du mur, à la fenêtre voisine', () => {
    // Le panneau en applique bute contre le refend, de son côté ; le caisson, dans la façade, passe derrière.
    const applique = porte({ modele: 'coulissante' });
    expect(placeDuPanneau(applique, murs, [applique], { x: 0, z: 1 }).a).toBeCloseTo(0.53, 2);
    expect(placeDuPanneau(applique, murs, [applique], { x: 0, z: -1 }).a).toBeCloseTo(5.6, 2);
    expect(placeDuPanneau(porte(), murs, [porte()]).a).toBeCloseTo(5.6, 2);
    expect(placeDuPanneau(porte(), murs, [porte()]).b).toBeCloseTo(1.5, 2);
    for (const plus of [{}, { vantaux: 2 }]) expect(bords(porte({ modele: 'coulissante', ...plus }))[0]).toBeGreaterThanOrEqual(5.07);
    // Un refend qui TRAVERSE la façade l'arrête.
    const traverse = [...murs, mur('r2', 5, 0, 5, -3)];
    expect(placeDuPanneau(porte(), traverse, [porte()]).a).toBeCloseTo(0.53, 2);
    const fenetre: WallSeg = { ...porte(), id: 'v', type: 'window', modele: undefined, a: { x: 6.8, z: 0 }, b: { x: 7.4, z: 0 } };
    expect(bords(porte({ pivot: 'b' }), [porte({ pivot: 'b' }), fenetre])[1]).toBeLessThanOrEqual(6.8);
    // Là où il a la place, rien ne change.
    expect(bords(porte({ pivot: 'b' }))).toEqual([5.6 + 0.45, 7.4]);
  });
  it('changée en galandage, elle se range du côté libre', () => {
    const o = porte({ modele: undefined });
    useScanStore.setState({ walls: murs, openings: [o], objects: [], rooms: [] } as never);
    st().setModeleOuverture('p', 'galandage');
    expect(st().openings[0].pivot).toBe('b');
  });
});

it('une porte vitrée de 1,46 m a deux vantaux, comme une porte d’entrée ; à 93, un seul', () => {
  const o = poser('séjour', 1.46, 2.04);
  for (const cle of ['vitree', 'entree'] as const) {
    st().setModeleOuverture(o.id, cle);
    const la = st().openings.find((x) => x.id === o.id)!;
    expect([modeleDe(la, SOL), aDeuxVantaux(la), jointsDeFace(la)]).toEqual([cle, true, [0.5]]);
    expect(attribut(poseDe(la.id), 'PorteVantaux')).toBe('2');
  }
  const p = poser('séjour', 0.93, 2.04);
  st().setModeleOuverture(p.id, 'vitree');
  expect(aDeuxVantaux(st().openings.find((x) => x.id === p.id)!)).toBe(false);
});

describe('l’app décide seule', () => {
  it('toute la grille, portes et passages : aucune question', () => {
    for (const d of ['dressing', 'séjour', 'véranda', 'dehors'] as const) {
      for (const L of LARGEURS) {
        for (const type of ['door', 'opening']) {
          const o = poser(d, L, 2.04, false, type);
          expect([d, L, type, doutes()]).toEqual([d, L, type, []]);
          // Rien vu dans l'ouverture : un passage libre, sauf à la largeur d'une porte.
          if (type === 'opening' && L > 1.05) expect(modeleDe(o, SOL)).toBe('passage');
        }
      }
    }
  });

  it('un seul doute : la fenêtre avec une autre pièce juste derrière', () => {
    const cloison = (d: Derriere, bas = 0.9, h = 1.2) => {
      poser(d, 0.83, 2.04);
      const o = st().openings.find((x) => x.id === sienne)!;
      const sol = o.yCenter - o.height / 2;
      const f: WallSeg = { ...o, id: 'miroir', type: 'window', a: { x: 4.4, z: o.a.z }, b: { x: 3.6, z: o.b.z }, height: h, yCenter: sol + bas + h / 2 };
      return fenetresDouteuses([...st().openings, f], st().walls, st().objects as never, contours());
    };
    expect(cloison('séjour')).toEqual(['miroir']);
    // Vers la véranda, vers le dehors, ou jusqu'au sol : une vraie fenêtre.
    expect(cloison('véranda')).toEqual([]);
    expect(cloison('dehors')).toEqual([]);
    expect(cloison('séjour', 0, 2.1)).toEqual([]);
  });

  it('jamais plus de deux signes, et aucun sur ce qu’on a réglé à la main', () => {
    poser('séjour', 0.83, 2.04);
    const o = st().openings.find((x) => x.id === sienne)!;
    const f = (k: number, plus: object = {}): WallSeg => ({ ...o, id: `f${k}`, type: 'window', a: { x: 0.2 + k + 0.3 + k / 20, z: o.a.z }, b: { x: 0.2 + k, z: o.b.z }, height: 0.8, yCenter: SOL + 1.5, ...plus });
    const voir = (fs: WallSeg[]) => fenetresDouteuses([...st().openings, ...fs], st().walls, [], contours());
    expect(voir([f(0), f(1), f(3), f(4)])).toEqual(['f4', 'f3']);
    expect(voir([f(0, { choisie: true }), f(1, { modele: 'hublot' }), f(3, { volet: 'roulant' })])).toEqual([]);
  });

  it('une pièce aperçue derrière une grande porte, et le jour ailleurs : une double coulissante', () => {
    const o = poser('dehors', 2, 2.15);
    const [d] = coulissantesDoubles([{ ...o, type: 'door', versNonReleve: true }, ...st().openings.filter((x) => x.id !== o.id)] as WallSeg[], st().walls, [], contours());
    expect(lu(d)).toBe('coulissante double');
  });
});
