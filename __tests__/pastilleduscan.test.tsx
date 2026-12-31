/** RELEVÉS DU SUPERVISEUR DESIGN, 30/12/2026 — à taille de texte NORMALE. */
import { quatreCompteurs } from '../src/screens/ScanScreen';

jest.mock('@react-native-async-storage/async-storage', () => ({ __esModule: true, default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} } }));

it('le compteur du scan rend la place des meubles là où il passait sous la croix', () => {
  expect([375, 390, 393, 402, 430].map(quatreCompteurs)).toEqual([false, false, false, false, true]);
});
