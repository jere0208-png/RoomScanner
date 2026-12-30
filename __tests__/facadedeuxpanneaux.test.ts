/**
 * LA FAÇADE DE PLACARD DU PATRON — sa photo (30/12/2026) : du sol au plafond,
 * deux panneaux pleins d'un mètre, un bandeau contre le plafond, aucune
 * poignée, aucun miroir. L'app lui donnait trois panneaux et un miroir ; mesurée
 * sous son bandeau (2,30 sous 2,50), elle en faisait une baie vitrée.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import type { ObjectData, SurfaceData } from 'react-native-room-scan';
import { buildDxf } from '../src/export/dxf';
import { segLength, type WallSeg } from '../src/geometry/floorplan';
import { jointsDeFace, panneauxDe, panneauxSuivants, traitsCoulissants } from '../src/geometry/modelesOuvertures';
import { modeleDe as volumeDe } from '../src/geometry/modeles3d';
import { buildScene } from '../src/geometry/scene3d';
import { useScanStore } from '../src/store/scanStore';
import { MAQUETTE } from '../src/ui/maquette';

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
const rect = (x0: number, z0: number, x1: number, z1: number, h = 2.5) => [
  surf('wall', [x0, z0, x1, z0], h), surf('wall', [x1, z0, x1, z1], h), surf('wall', [x1, z1, x0, z1], h), surf('wall', [x0, z1, x0, z0], h),
];
const st = () => useScanStore.getState();
const scan = (surfaces: SurfaceData[], objects: ObjectData[] = []) => {
  useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  st().finalize({ modelPath: '', surfaces, objects, trajet: [] } as never);
};
const large = (): WallSeg => st().openings.reduce((m, o) => (segLength(o) > segLength(m) ? o : m));
/** Une chambre de 4 × 3,5 : sa fenêtre au sud, sa porte à l'est, un lit ; la façade au nord. */
const chambre = (L: number, h: number, plafond = 2.5, open = false) => {
  scan(
    [...rect(0, 0, 4, 3.5, plafond), surf('window', [1.5, 0, 2.6, 0], 1.35, 0.9), surf('door', [4, 0.3, 4, 1.13], 2.04), surf('door', [0.3 + L, 3.5, 0.3, 3.5], h, 0, open)],
    [obj('bed', 2.6, 1.6, 2, 1.4, 0.5)],
  );
  return large();
};
const poseDe = () =>
  buildScene(st().walls, st().openings, [], { palette: MAQUETTE, rooms: st().rooms as never, showSurfaces: true }).meubles!.find(
    (m) => m.id === `porte-${large().id}`,
  )!;
const matieres = () => volumeDe(poseDe()).groupes.map((g) => g.mat);
/** Les panneaux vus dans le volume : deux profilés d'aluminium chacun, comptés à leurs bords. */
const attribut = (cle: string) => poseDe().attributes?.find((a) => a.startsWith(`${cle}:`))?.split(':')[1];

describe('deux panneaux, pleins, partout', () => {
  it.each([
    [1.2, 2], [1.5, 2], [1.8, 2], [1.9, 2], [2.0, 2], [2.4, 2], [2.6, 2], [2.8, 3], [3.0, 3],
  ])('%s m : %s panneaux, aucun de plus de 1,30 m', (L, panneaux) => {
    const o = chambre(L, 2.48);
    expect(o.placard).toBe(true);
    expect(panneauxDe(o)).toBe(panneaux);
    expect(L / panneaux).toBeLessThanOrEqual(1.31);
    const baie = { a: o.a, b: o.b, n: { x: 0, z: 1 }, plus: 0.07, moins: 0.07, coeur: 0 };
    expect(traitsCoulissants(o, baie, null)!.filter((t) => t.role === 'vantail')).toHaveLength(panneaux);
    expect(jointsDeFace(o)).toHaveLength(panneaux - 1);
    expect(attribut('PortePanneaux')).toBe(String(panneaux));
    expect(matieres()).not.toContain('miroir');
  });

  it('aucune poignée : rien de noir ni de chromé ne dépasse des panneaux', () => {
    chambre(2, 2.48);
    const m = volumeDe(poseDe());
    expect(m.groupes.map((g) => g.mat)).not.toContain('chrome');
    // Le jour sombre des bords reste au cœur du mur.
    for (const g of m.groupes.filter((x) => x.mat === 'noir')) {
      for (let k = 2; k < g.v.length; k += 8) expect(Math.abs(g.v[k])).toBeLessThan(0.01);
    }
    expect(m.triangles).toBeLessThan(500);
  });

  it('le bandeau tient contre le plafond, sur toute la largeur', () => {
    chambre(2, 2.48);
    const p = poseDe();
    const laque = volumeDe(p).groupes.filter((g) => g.mat === 'laque').flatMap((g) => {
      const pts: [number, number][] = [];
      for (let k = 0; k < g.v.length; k += 8) pts.push([g.v[k], g.v[k + 1]]);
      return pts;
    });
    const haut = laque.filter(([, y]) => y > p.height - 0.03);
    expect(Math.min(...haut.map(([x]) => x))).toBeCloseTo(-1, 1);
    expect(Math.max(...haut.map(([x]) => x))).toBeCloseTo(1, 1);
  });

  it('trois vantaux vus à part restent trois', () => {
    scan(
      [...rect(0, 0, 4, 3.5), surf('window', [1.5, 0, 2.6, 0], 1.35, 0.9), surf('door', [4, 0.3, 4, 1.13], 2.04),
        surf('door', [2.7, 3.5, 1.9, 3.5], 2.45), surf('door', [1.9, 3.5, 1.1, 3.5], 2.45), surf('door', [1.1, 3.5, 0.3, 3.5], 2.45)],
      [obj('bed', 2.6, 1.6, 2, 1.4, 0.5)],
    );
    expect(panneauxDe(large())).toBe(3);
  });

  it('le fichier de DAO en dessine autant', () => {
    chambre(2, 2.48);
    const lire = () => buildDxf({ walls: st().walls, openings: st().openings, fixtures: [], objects: [], rooms: st().rooms } as never);
    const combien = (s: string) => s.split(/\bPOLYLINE\b/).length;
    const deux = combien(lire());
    st().setFacadeDePlacard(large().id, { panneaux: 3 });
    expect(combien(lire())).toBe(deux + 1);
  });
});

describe('changer d’un appui', () => {
  it('deux, trois, deux ; plein, miroir, plein ; et « Annuler » revient', () => {
    chambre(2, 2.48);
    const id = large().id;
    expect(panneauxSuivants(large())).toBe(3);
    st().setFacadeDePlacard(id, { panneaux: panneauxSuivants(large()) });
    expect(panneauxDe(large())).toBe(3);
    expect(panneauxSuivants(large())).toBeUndefined();
    st().setFacadeDePlacard(id, { miroir: true });
    expect(matieres()).toContain('miroir');
    st().undo();
    expect(large().miroir).toBeUndefined();
    st().setFacadeDePlacard(id, { panneaux: undefined });
    expect('panneaux' in large()).toBe(false);
  });

  it('un autre modèle les oublie', () => {
    chambre(2, 2.48);
    const id = large().id;
    st().setFacadeDePlacard(id, { panneaux: 3, miroir: true });
    st().setModeleOuverture(id, 'coulissante');
    st().setModeleOuverture(id, 'placard');
    expect(panneauxDe(large())).toBe(2);
    expect(large().miroir).toBeUndefined();
  });
});

describe('mesurée sous son bandeau', () => {
  it.each([[2.0, 2.3, 2.5], [1.9, 2.3, 2.5], [1.4, 2.32, 2.5], [2.4, 2.35, 2.5], [2.0, 2.22, 2.4], [2.0, 2.5, 2.7]])(
    'chambre : %s × %s sous %s, un placard',
    (L, h, plafond) => {
      for (const open of [false, true]) expect(chambre(L, h, plafond, open).placard).toBe(true);
    },
  );

  it('l’entrée sans jour et son placard', () => {
    scan([...rect(0, 0, 3, 2.6), ...rect(3.1, 0, 7, 4), surf('window', [7, 1, 7, 2.2], 1.35, 0.9),
      surf('door', [0, 0.4, 0, 1.3], 2.04), surf('door', [3.05, 1, 3.05, 1.83], 2.04), surf('door', [2.4, 2.6, 0.4, 2.6], 2.3)]);
    expect(large().placard).toBe(true);
  });

  it('le mur du voisin 60 cm derrière : un placard, même bas', () => {
    scan([...rect(0, 0, 4, 3.5), surf('window', [1.5, 0, 2.6, 0], 1.35, 0.9), ...rect(0, 4.1, 4, 7), surf('door', [2.3, 3.5, 0.3, 3.5], 2.1)]);
    expect(large().placard).toBe(true);
  });
});

describe('ce qui n’est pas un placard', () => {
  it.each([[2.4, 2.15, 2.5], [2.0, 2.15, 2.4], [2.4, 2.15, 2.4]])('la baie de la chambre, %s × %s sous %s', (L, h, plafond) => {
    const o = chambre(L, h, plafond);
    expect(o.placard).toBeUndefined();
    expect(o.type).toBe('window');
  });

  it('la seule baie du séjour, 2,40 × 2,35 : c’est son jour', () => {
    scan([...rect(0, 0, 5, 4), surf('door', [1, 0, 3.4, 0], 2.35), surf('door', [0, 3, 0, 3.83], 2.04)], [obj('sofa', 2.5, 2, 2, 0.9, 0.8)]);
    expect(large().type).toBe('window');
  });

  it('le séjour d’angle, une fenêtre et une baie de 2,30 : une baie', () => {
    scan([...rect(0, 0, 5, 4), surf('door', [1, 0, 3.4, 0], 2.3), surf('window', [5, 1, 5, 2.2], 1.35, 0.9), surf('door', [0, 3, 0, 3.83], 2.04)], [obj('sofa', 2.5, 2, 2, 0.9, 0.8)]);
    expect(large().type).toBe('window');
  });

  it('la baie d’une chambre, sur la façade où est déjà sa fenêtre', () => {
    scan([...rect(0, 0, 5, 4), surf('door', [0.4, 0, 2.4, 0], 2.3), surf('window', [3, 0, 4.2, 0], 1.35, 0.9), surf('door', [0, 3, 0, 3.83], 2.04)], [obj('bed', 2.5, 2.5, 1.6, 2, 0.5)]);
    expect(large().type).toBe('window');
  });

  it('la porte haussmannienne, 1,40 × 2,60 sous 3,30', () => {
    expect(chambre(1.4, 2.6, 3.3).placard).toBeUndefined();
  });

  it('entre deux pièces relevées : un passage', () => {
    scan([...rect(0, 0, 5, 4), ...rect(5.1, 0, 8, 4), surf('window', [1, 0, 2.2, 0], 1.35, 0.9), surf('door', [5.05, 1, 5.05, 2.6], 2.3)], [obj('bed', 2.5, 2, 1.6, 2, 0.5)]);
    expect(large().placard).toBeUndefined();
  });
});
