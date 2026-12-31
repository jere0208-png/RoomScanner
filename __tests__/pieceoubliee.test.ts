/**
 * TOUR 5 — LA PIÈCE QUI NE S'EST PAS FERMÉE COMPTE.
 *
 * Relevé du testeur scan : un mur oublié dans le séjour, dès qu'une autre
 * pièce est close, et le séjour disparaît du plan : ni nom, ni surface. La
 * fin du scan annonçait pourtant un relevé parfait. La page de fin en dépend :
 * c'est elle qui met « Refaire » devant (voir `ouvrirLaPageDeFin`).
 *
 * L'autre moitié de ce banc compte autant : un bon relevé ne reproche rien,
 * poteau, muret et cloison libre compris.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import type { ObjectData, ScanResult, SurfaceData } from 'react-native-room-scan';
import { bilanDuReleve } from '../src/geometry/bilan';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
let n = 0;

type Trait = [ax: number, az: number, bx: number, bz: number, hauteur?: number];
const mur = ([ax, az, bx, bz, h = 2.5]: Trait): SurfaceData => {
  const l = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / l;
  const uz = (bz - az) / l;
  return {
    id: `mur-${++n}`,
    type: 'wall',
    category: 'wall',
    length: l,
    height: h,
    confidence: 'high',
    transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, -1.3 + h / 2, (az + bz) / 2, 1],
  } as SurfaceData;
};

function bilanDe(traits: Trait[], options: { vuParLaPorte?: boolean } = {}) {
  st().reset();
  useScanStore.setState({ saves: [] });
  st().finalize({ surfaces: traits.map(mur), objects: [] as ObjectData[], modelPath: '' } as unknown as ScanResult);
  const { rooms, walls } = st();
  return bilanDuReleve({
    rooms,
    walls,
    vuParLaPorte: options.vuParLaPorte,
  })!;
}

/** Une chambre de 4 × 3, close. */
const CHAMBRE: Trait[] = [[0, 0, 4, 0], [4, 0, 4, 3], [4, 3, 0, 3], [0, 3, 0, 0]];
/** Le séjour d'à côté, sans son mur du fond. */
const SEJOUR_SANS_FOND: Trait[] = [[4, 0, 9, 0], [9, 3, 4, 3]];
const FOND: Trait = [9, 0, 9, 3];

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('une pièce ne s’est pas fermée', () => {
  it('on compte celle qu’on a, et l’on sait qu’il en manque une', () => {
    const b = bilanDe([...CHAMBRE, ...SEJOUR_SANS_FOND]);
    expect(b).toMatchObject({ pieces: 1, fermees: 1, manque: true });
  });

  it('même perdue parmi beaucoup de pièces fermées, elle passe devant', () => {
    const rangee: Trait[] = Array.from({ length: 12 }, (_, i) => i * 3).flatMap(
      (x): Trait[] => [[x, 0, x + 3, 0], [x + 3, 0, x + 3, 3], [x + 3, 3, x, 3], [x, 3, x, 0]],
    );
    const b = bilanDe([...rangee, [36, 0, 40, 0], [40, 3, 36, 3]]);
    expect(b).toMatchObject({ pieces: 12, manque: true });
  });

  it('un seul côté reste visible (la façade), et cela suffit', () => {
    expect(bilanDe([...CHAMBRE, [4, 0, 7, 0]]).manque).toBe(true);
  });

  it('une pièce à part, sans mur commun, compte aussi', () => {
    expect(bilanDe([...CHAMBRE, [5, 0, 9, 0], [9, 0, 9, 3], [9, 3, 5, 3]]).manque).toBe(true);
  });
});

describe('un bon relevé ne reproche rien', () => {
  const pareil = (b: ReturnType<typeof bilanDe>) => {
    expect(b.manque).toBe(false);
    expect(b.fermees).toBe(b.pieces);
  };

  it('le témoin', () => pareil(bilanDe(CHAMBRE)));
  it('deux pièces fermées', () => pareil(bilanDe([...CHAMBRE, ...SEJOUR_SANS_FOND, FOND])));
  it('un poteau dans la pièce', () =>
    pareil(bilanDe([...CHAMBRE, [2, 1, 2.3, 1], [2.3, 1, 2.3, 1.3], [2.3, 1.3, 2, 1.3], [2, 1.3, 2, 1]])));
  it('une cloison libre au milieu de la pièce', () => pareil(bilanDe([...CHAMBRE, [1.2, 1.5, 2.9, 1.5]])));
  it('un muret de terrasse, contre la façade', () =>
    pareil(bilanDe([...CHAMBRE, [4, 0, 7, 0, 0.9], [7, 0, 7, 3, 0.9]])));
  it('un petit retour de façade dehors', () => pareil(bilanDe([...CHAMBRE, [4, 0, 4.7, 0]])));
  it('un mur isolé, vu par la fenêtre', () => pareil(bilanDe([...CHAMBRE, [7, 0, 7, 3]])));
  it('le bout de mur laissé par la pièce vue par la porte', () => {
    /*
      Le mur du couloir borde la chambre ET sa voisine, qu'on n'a pas
      scannée : la voisine est écartée (elle a son message à elle), le long
      mur reste entier. Seul, il ne prouve pas une pièce ratée.
    */
    pareil(bilanDe([...CHAMBRE, [4, 0, 7, 0]], { vuParLaPorte: true }));
  });
});
