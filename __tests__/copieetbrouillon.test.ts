/**
 * LA COPIE DE SECOURS ET LE BROUILLON NE SE PERDENT PAS L'UN L'AUTRE — lecture
 * « robustesse ». La copie s'effaçait en se lisant : disque plein, le relevé ne
 * tenait plus qu'en mémoire. Et la place du brouillon pouvait être prise.
 *
 * Le fichier du natif se déroule en vrai Swift (`tools/essais-swift/secours.swift`) ;
 * ici, une doublure à la même règle : rendue deux fois au plus, sauf « garder ».
 */
const mockDisque = new Map<string, string>();
let mockRefus: (cle: string) => boolean = () => false;
let mockMuette = '';
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => {
    if (k === mockMuette) throw new Error('le stockage ne répond pas');
    return mockDisque.get(k) ?? null;
  }),
  setItem: jest.fn(async (k: string, v: string) => {
    if (mockRefus(k)) throw new Error('disque plein');
    mockDisque.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockDisque.delete(k);
  }),
}));

let mockCopie: string | null = null;
let mockDejaLue: string | null = null;
jest.mock('react-native-room-scan', () => ({
  RoomScan: {
    prendreLeSecours: async () => {
      const rendue = mockCopie ?? mockDejaLue;
      mockDejaLue = mockCopie;
      mockCopie = null;
      return rendue;
    },
    effacerLeSecours: () => {
      mockCopie = null;
      mockDejaLue = null;
    },
    garderLeSecours: () => {
      mockCopie = mockCopie ?? mockDejaLue;
      mockDejaLue = null;
    },
  },
  scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })) },
}));

import { resetPersistCache, useScanStore } from '../src/store/scanStore';

const BROUILLON = 'roomscanner.brouillon.v1';
const AT = 1_800_000_000_000;
const st = () => useScanStore.getState();
const copieLa = () => (mockCopie ?? mockDejaLue) !== null;

const mur = (id: string, cx: number, cz: number, length: number, alongZ = false) => ({
  id, type: 'wall', length, height: 2.5, confidence: 'medium',
  transform: alongZ
    ? [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, cx, 1.25, cz, 1]
    : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, cx, 1.25, cz, 1],
});
const SCAN_COUPE = JSON.stringify({
  at: AT, objects: [], sections: [], sols: [], trajet: [1, 1, 2, 1.5, 3, 2],
  surfaces: [mur('n', 2, 0, 4), mur('s', 2, 3, 4), mur('o', 0, 1.5, 3, true), mur('e', 4, 1.5, 3, true)],
});
/** Un autre relevé interrompu, celui d'un plan retouché. */
const AUTRE = JSON.stringify({
  at: 5, name: 'Chantier', saveId: 'p', openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], photos: [], modelPath: null,
  walls: [{ id: 'm', type: 'wall', a: { x: 0, z: 0 }, b: { x: 4, z: 0 }, height: 2.5, yCenter: 1.25, roomId: 'r1' }],
});

/** L'app se ferme et se rouvre : il ne reste que le disque et la copie. */
const relancer = async () => {
  const disque = [...mockDisque];
  resetPersistCache();
  st().reset();
  // `reset` efface le brouillon ; l'app qui se ferme, non.
  disque.forEach(([k, v]) => mockDisque.set(k, v));
  useScanStore.setState({ saves: [], brouillon: null, choixGarde: null, scanning: false });
  await st().loadSaves();
  await jest.advanceTimersByTimeAsync(2000);
};
const surLeDisque = () => JSON.parse(mockDisque.get(BROUILLON) ?? 'null') as { at: number; walls: unknown[] } | null;

beforeEach(() => {
  jest.useFakeTimers();
  mockDisque.clear();
  mockRefus = () => false;
  mockMuette = '';
  mockCopie = SCAN_COUPE;
  mockDejaLue = null;
});
afterEach(() => jest.useRealTimers());

it('le relevé écrit, la copie s’efface', async () => {
  await relancer();
  expect(st().brouillon?.walls).toHaveLength(4);
  expect(surLeDisque()?.at).toBe(AT);
  expect(copieLa()).toBe(false);
});

it('un brouillon illisible passe à côté, et la copie prend sa place', async () => {
  mockDisque.set(BROUILLON, '{"walls":[{"a"');
  await relancer();
  expect(mockDisque.get(`${BROUILLON}.illisible`)).toBe('{"walls":[{"a"');
  expect(surLeDisque()?.at).toBe(AT);
  expect(st().brouillon?.at).toBe(AT);
});

it('un brouillon illisible sans place à côté : on n’écrit pas dessus, le scan va dans les plans', async () => {
  mockDisque.set(BROUILLON, '{"walls":[{"a"');
  mockRefus = (k) => k.endsWith('.illisible');
  await relancer();
  expect(mockDisque.get(BROUILLON)).toBe('{"walls":[{"a"');
  expect(st().saves.map((x) => x.walls.length)).toEqual([4]);
  expect(st().saves[0].supprimeLe).toBeGreaterThan(Date.now());
  expect(copieLa()).toBe(false);
});

it('un brouillon à reprendre est déjà là : les deux restent, une seule fois', async () => {
  mockDisque.set(BROUILLON, AUTRE);
  await relancer();
  expect(st().brouillon?.name).toBe('Chantier');
  expect(mockDisque.get(BROUILLON)).toBe(AUTRE);
  expect(st().saves).toHaveLength(1);
  // La même copie rendue encore (l'app fermée avant de l'effacer) n'entre pas deux fois.
  mockCopie = SCAN_COUPE;
  await relancer();
  expect(st().saves).toHaveLength(1);
  expect(copieLa()).toBe(false);
});

it('disque plein : la copie revient à chaque lancement, jusqu’à être écrite', async () => {
  mockRefus = () => true;
  for (let k = 0; k < 4; k++) {
    await relancer();
    expect(st().brouillon?.walls).toHaveLength(4);
    expect(mockDisque.has(BROUILLON)).toBe(false);
  }
  mockRefus = () => false;
  await relancer();
  expect(surLeDisque()?.walls).toHaveLength(4);
  expect(copieLa()).toBe(false);
});

it('disque plein et un brouillon déjà là : la copie attend aussi', async () => {
  mockDisque.set(BROUILLON, AUTRE);
  mockRefus = () => true;
  await relancer();
  await relancer();
  expect(mockDisque.get(BROUILLON)).toBe(AUTRE);
  expect(copieLa()).toBe(true);
  mockRefus = () => false;
  await relancer();
  expect([...mockDisque.keys()]).toContain(`roomscanner.scan.v2.secours-${AT}`);
  expect(copieLa()).toBe(false);
});

it('disque plein, puis repris : la copie part quand le brouillon s’écrit, pas avant', async () => {
  mockRefus = () => true;
  await relancer();
  st().reprendreBrouillon();
  await jest.advanceTimersByTimeAsync(1000);
  expect(copieLa()).toBe(true);

  await relancer();
  mockRefus = () => false;
  st().reprendreBrouillon();
  await jest.advanceTimersByTimeAsync(1000);
  expect(surLeDisque()?.walls).toHaveLength(4);
  expect(copieLa()).toBe(false);
});

it('disque plein, puis abandonné : la copie ne revient pas', async () => {
  mockRefus = () => true;
  await relancer();
  st().oublierBrouillon();
  expect(copieLa()).toBe(false);
});

it('le stockage ne répond pas : on ne touche ni à l’un, ni à l’autre', async () => {
  mockDisque.set(BROUILLON, AUTRE);
  mockMuette = BROUILLON;
  await relancer();
  expect(mockDisque.get(BROUILLON)).toBe(AUTRE);
  expect(mockCopie).toBe(SCAN_COUPE);
});

it('l’app fermée entre la lecture et l’écriture : la copie revient encore une fois', async () => {
  // Le natif l'a rendue, et l'app s'est arrêtée là.
  mockDejaLue = mockCopie;
  mockCopie = null;
  await relancer();
  expect(st().brouillon?.walls).toHaveLength(4);
});
