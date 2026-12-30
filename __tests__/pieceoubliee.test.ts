/**
 * TOUR 5 — LE BILAN COMPTE LA PIÈCE QUI NE S'EST PAS FERMÉE.
 *
 * Relevé du testeur scan : un mur oublié dans le séjour, dès qu'une autre
 * pièce est close, et le séjour disparaît du plan : ni nom, ni surface. Le
 * bilan annonçait pourtant « 90 / 100, Excellent, 1 pièce », avec pour seul
 * conseil de lever le téléphone vers le plafond. Il divisait les pièces
 * fermées par les pièces TROUVÉES : la perdue n'y était pas.
 *
 * L'autre moitié de ce banc compte autant : un bon relevé garde sa note, son
 * mot et son conseil au caractère près, poteau, muret et cloison libre
 * compris.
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

function bilanDe(traits: Trait[], options: { vuParLaPorte?: boolean; plafond?: boolean } = {}) {
  st().reset();
  useScanStore.setState({ saves: [] });
  st().finalize({ surfaces: traits.map(mur), objects: [] as ObjectData[], modelPath: '' } as unknown as ScanResult);
  const { rooms, walls, openings, objects } = st();
  return bilanDuReleve({
    rooms: options.plafond ? rooms.map((r) => ({ ...r, releve: { plafond: { hauteur: 2.5 } } })) : rooms,
    walls,
    openings,
    objects,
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
  it('le bilan ne dit plus « Excellent », et parle d’elle avant le plafond', () => {
    const b = bilanDe([...CHAMBRE, ...SEJOUR_SANS_FOND]);
    expect(b.pieces).toBe(1); // celle qu'on a : on n'invente ni nom ni surface
    expect(b.score).toBeLessThan(85);
    expect(b.etoiles).toBeLessThan(3);
    expect(b.mention).toBe('À compléter');
    expect(b.cleDuConseil).toBe('structure');
    expect(b.conseil).toMatch(/pas fermée/);
    // Quoi faire, avec le nom du bouton, sans jargon.
    expect(b.conseil!.replace(/\u00a0/g, ' ')).toContain('« Scanner une autre pièce »');
    expect(b.conseil).not.toMatch(/contour|polygone/i);
  });

  it('même perdue parmi beaucoup de pièces fermées, elle passe devant', () => {
    const rangee: Trait[] = Array.from({ length: 12 }, (_, i) => i * 3).flatMap(
      (x): Trait[] => [[x, 0, x + 3, 0], [x + 3, 0, x + 3, 3], [x + 3, 3, x, 3], [x, 3, x, 0]],
    );
    const b = bilanDe([...rangee, [36, 0, 40, 0], [40, 3, 36, 3]], { plafond: true });
    expect(b.pieces).toBe(12);
    expect(b.mention).toBe('À compléter');
    expect(b.etoiles).toBeLessThan(3);
    expect(b.cleDuConseil).toBe('structure');
  });

  it('un seul côté reste visible (la façade), et cela suffit', () => {
    expect(bilanDe([...CHAMBRE, [4, 0, 7, 0]]).cleDuConseil).toBe('structure');
  });

  it('une pièce à part, sans mur commun, compte aussi', () => {
    expect(bilanDe([...CHAMBRE, [5, 0, 9, 0], [9, 0, 9, 3], [9, 3, 5, 3]]).cleDuConseil).toBe('structure');
  });
});

describe('un bon relevé garde sa note, son mot et son conseil', () => {
  const temoin = () => bilanDe(CHAMBRE);
  const pareil = (b: ReturnType<typeof bilanDe>) => {
    const t = temoin();
    expect([b.score, b.etoiles, b.mention, b.conseil, b.cleDuConseil]).toEqual([
      t.score, t.etoiles, t.mention, t.conseil, t.cleDuConseil,
    ]);
  };

  it('le témoin : 90, « Excellent », et le plafond à mesurer', () => {
    const b = temoin();
    expect([b.score, b.mention, b.cleDuConseil]).toEqual([90, 'Excellent', 'plafond']);
  });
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
