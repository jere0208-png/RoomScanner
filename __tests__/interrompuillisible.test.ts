/**
 * UN RELEVÉ INTERROMPU QU'ON NE SAIT PAS RELIRE N'EST PAS EFFACÉ — lecture
 * « robustesse ». Une lecture ratée au lancement, une seule, coûtait le
 * relevé pourtant intact sur le disque.
 */
const mockDisque = new Map<string, string>();
let mockMuettes: string[] = [];
let mockPlein = false;
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => {
    if (mockMuettes.includes(k)) throw new Error('le stockage ne répond pas');
    return mockDisque.get(k) ?? null;
  }),
  setItem: jest.fn(async (k: string, v: string) => {
    if (mockPlein) throw new Error('disque plein');
    mockDisque.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockDisque.delete(k);
  }),
}));

import { resetPersistCache, useScanStore } from '../src/store/scanStore';

const BROUILLON = 'roomscanner.brouillon.v1';
const CHOIX = 'roomscanner.choix.v1';
const st = () => useScanStore.getState();
const mur = { id: 'm', type: 'wall', a: { x: 0, z: 0 }, b: { x: 4, z: 0 }, height: 2.5, yCenter: 1.25, roomId: 'r1' };
const releve = { at: 1, name: 'Chantier', walls: [mur], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], photos: [], modelPath: null };
const relancer = async () => {
  await st().loadSaves();
  await new Promise((r) => setTimeout(r, 5));
};

beforeEach(() => {
  mockDisque.clear();
  mockMuettes = [];
  mockPlein = false;
  resetPersistCache();
  useScanStore.setState({ saves: [], brouillon: null, choixGarde: null });
});

it.each([
  [BROUILLON, 'brouillon', releve],
  [CHOIX, 'choixGarde', { ...releve, choix: { fin: {}, finDAvant: {}, points: [], enregistre: 0, avant: 0 } }],
] as const)('%s : la lecture ratée ne touche à rien, le lancement suivant le retrouve', async (cle, champ, contenu) => {
  mockDisque.set(cle, JSON.stringify(contenu));
  mockMuettes = [cle];
  await relancer();
  expect(st()[champ]).toBeNull();
  expect(mockDisque.get(cle)).toBe(JSON.stringify(contenu));
  mockMuettes = [];
  await relancer();
  expect(st()[champ]?.name).toBe('Chantier');
});

it.each([BROUILLON, CHOIX])('%s : un texte abîmé passe à côté, au caractère près', async (cle) => {
  mockDisque.set(cle, '{"walls":[{"a"');
  await relancer();
  expect(mockDisque.has(cle)).toBe(false);
  expect(mockDisque.get(`${cle}.illisible`)).toBe('{"walls":[{"a"');
});

it('pas de place pour la copie : l’original reste', async () => {
  mockDisque.set(BROUILLON, '{"walls":[{"a"');
  mockPlein = true;
  await relancer();
  expect(mockDisque.get(BROUILLON)).toBe('{"walls":[{"a"');
});
