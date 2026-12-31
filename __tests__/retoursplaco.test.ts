/** LES RETOURS DE PLACO — voir `tools/epreuves/retoursDeRoomPlan` et `scenesDesMurs`. */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
}));
import { useScanStore } from '../src/store/scanStore';
import { avecLesJouesManquantes, fusionnerMursDoubles, roomParts, type WallSeg } from '../src/geometry/floorplan';
import { sansCeQuOnAVuParLaPorte } from '../src/geometry/traversee';
import { hasard } from '../tools/epreuves/scenesDuScan';
import { FORMES, aire, contourTenu, mursDe, type Coin, type Forme } from '../tools/epreuves/retoursDeRoomPlan';

const st = () => useScanStore.getState();
const finir = (r: object) => {
  st().reset();
  useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  st().finalize({ modelPath: '', passages: 1, surfaces: [], objects: [], ...r } as never);
  return roomParts(st().walls, st().rooms as never);
};

/** Combien de décrochés, sur `n` pièces tirées au hasard, arrivent justes au plan. */
function tenus(forme: Forme, [a0, a1]: Coin, [b0, b1]: Coin, joues: number, graine: number, n = 40) {
  const h = hasard(graine);
  let [justes, ouvertes, ecart] = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const taille: Coin = [h.entre(3.2, 5), h.entre(2.6, 4)];
    const contour = FORMES[forme](taille, h.entre(a0, a1), h.entre(b0, b1), h.entre(1, taille[0] - 1.6));
    const p = finir({ surfaces: mursDe(contour, h, 0.008, joues) });
    const s = p.length === 1 ? p[0].surface : null;
    if (!s?.exact) { ouvertes++; continue; }
    if (contourTenu(contour, s.pts)) justes++;
    ecart = Math.max(ecart, Math.abs(s.area - aire(contour.map(([x, z]) => ({ x, z })))));
  }
  return { justes, ouvertes, ecart };
}

if (process.env.MESURER) {
  it('tableau RoomPlan', () => {
    const lignes = ['forme | largeur | avancée | joues rendues | justes /120 | sans sol | pire écart m²'];
    const graines = (process.env.GRAINES ?? '1,2,3').split(',').map(Number);
    for (const forme of Object.keys(FORMES) as Forme[])
      for (const b of [[0.06, 0.12], [0.12, 0.2], [0.2, 0.4], [0.4, 0.6]] as Coin[])
        for (const larg of [[0.1, 0.3], [0.31, 0.6]] as Coin[]) for (const joues of [0, 0.3]) {
          if (forme !== 'gaine' && joues && larg[0] < 0.2) continue; // sa face aussi manquerait
          const t = graines.map((g) => tenus(forme, larg, b, joues, g));
          lignes.push(`${forme} | ${larg.map((x) => Math.round(x * 100)).join('-')} | ${b.map((x) => Math.round(x * 100)).join('-')} | ${joues ? 'non sous 30 cm' : 'oui'} | ${t.reduce((s, x) => s + x.justes, 0)} | ${t.reduce((s, x) => s + x.ouvertes, 0)} | ${Math.max(...t.map((x) => x.ecart)).toFixed(2)}`);
        }
    require('fs').writeFileSync(process.env.MESURER!, lignes.join('\n'));
  });
}

describe('CE QUE ROOMPLAN REND, L’APP LE GARDE', () => {
  it.each([
    ['saillie', [0.31, 0.6], [0.2, 0.4], 0],
    ['niche', [0.31, 0.6], [0.2, 0.4], 0],
  ] as [Forme, Coin, Coin, number][])('%s : ses deux joues ne sont pas les faces d’un mur', (f, a, b, j) => {
    // Avant : 53 sur 120, l'autre moitié effacée du plan.
    expect(tenus(f, a, b, j, 21, 20)).toMatchObject({ justes: 20, ouvertes: 0 });
  });
  it.each(['gaine', 'saillie', 'doublage', 'niche'] as Forme[])('%s : la joue que RoomPlan a sautée se referme', (f) => {
    // Avant : 0 juste, et deux pièces sur trois sans sol.
    expect(tenus(f, [0.31, 0.6], [0.13, 0.28], 0.3, 22, 20)).toMatchObject({ justes: 20, ouvertes: 0 });
  });

  const trait = (i: number, a: Coin, b: Coin): WallSeg => ({
    id: `w${i}`, type: 'wall', a: { x: a[0], z: a[1] }, b: { x: b[0], z: b[1] }, height: 2.5, yCenter: 1.25,
  } as WallSeg);
  it('n’invente rien', () => {
    const nus: [string, WallSeg[]][] = [
      ['un mur droit rendu en deux morceaux, à 5 cm près', [trait(1, [0, 0], [3, 0]), trait(2, [3.02, 0.05], [5, 0.05])]],
      ['deux chambres que sépare une cloison', [trait(1, [0, 0], [3, 0]), trait(2, [3.1, 0.2], [6, 0.2]), trait(3, [3.05, 0], [3.05, 3])]],
      ['une cloison vue de ses deux côtés', [trait(1, [0, 0], [3, 0]), trait(2, [3, 0.1], [0, 0.1])]],
      ['un passage entre deux murs décalés', [trait(1, [0, 0], [3, 0]), trait(2, [3.8, 0.3], [6, 0.3])]],
      ['un couloir : les bouts se croisent', [trait(1, [0, 0], [3, 0]), trait(2, [2.6, 0.4], [6, 0.4])]],
    ];
    for (const [nom, murs] of nus) expect([nom, avecLesJouesManquantes(murs).length]).toEqual([nom, murs.length]);
  });
  it('un bout de cloison reste un mur, avec son épaisseur', () => {
    const bout = fusionnerMursDoubles([trait(1, [2, 0], [2, 0.6]), trait(2, [2, 0.6], [2.1, 0.6]), trait(3, [2.1, 0.6], [2.1, 0])]);
    expect(bout.find((w) => w.deuxFaces)?.epaisseur).toBeCloseTo(0.1, 2);
  });
});

it.each(Object.keys(FORMES) as Forme[])('« vu par la porte » ne jette aucun mur d’un décroché (%s)', (f) => {
  const h = hasard(31);
  for (let i = 0; i < 40; i++) {
    const contour = FORMES[f]([4, 3], h.entre(0.2, 0.6), h.entre(0.08, 0.5), h.entre(1, 2.4));
    const surfaces = mursDe(contour, h, 0.01);
    const trajet = Array.from({ length: 12 }, (_, k) => [1 + k * 0.18, 1.6 + 0.4 * Math.sin(k)]).flat();
    expect(sansCeQuOnAVuParLaPorte({ surfaces, objects: [], trajet } as never).releve.surfaces).toHaveLength(surfaces.length);
  }
});
