/**
 * LE NOM DONNÉ PAR L'APP SUIT LES PIÈCES QU'ON NOMME — quatre pièces sans nom
 * font un « T4 » ; une fois la salle de bains et l'entrée nommées, c'est un
 * T2, et le plan, le PDF et la bibliothèque continuaient d'annoncer « T4 ».
 *
 * Seul un nom que l'app aurait donné, à ce plan et à ces pièces, bouge. Tout
 * autre est celui de l'utilisateur.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';

type S = [number, number, number, number];
const st = () => useScanStore.getState();
const releve = (murs: S[], plus: object = {}) =>
  ({
    surfaces: murs.map(([ax, az, bx, bz], i) => {
      const L = Math.hypot(bx - ax, bz - az);
      const ux = (bx - ax) / L;
      const uz = (bz - az) / L;
      return {
        id: `mur-${i}`,
        type: 'wall',
        length: L,
        height: 2.5,
        confidence: 'high',
        transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, 1.25, (az + bz) / 2, 1],
      };
    }),
    objects: [],
    ...plus,
  }) as never;

/** Quatre pièces côte à côte. */
const QUATRE: S[] = [
  [0, 0, 16, 0], [16, 0, 16, 5], [16, 5, 0, 5], [0, 5, 0, 0],
  [4, 0, 4, 5], [8, 0, 8, 5], [12, 0, 12, 5],
];
const NEE = new Date(2026, 9, 14, 9, 5);

const nommer = (i: number, nom: string) => st().setRoomName(st().rooms[i].id, nom);
const enregistre = () => st().saves.find((s) => s.id === st().currentSaveId)!;

beforeEach(() => {
  jest.useFakeTimers({ now: NEE });
  st().reset();
  useScanStore.setState({ saves: [] });
  st().finalize(releve(QUATRE));
  // On nomme les pièces un autre jour : c'est la date du plan qui reste.
  jest.setSystemTime(new Date(2026, 9, 20, 18, 0));
  expect(st().rooms).toHaveLength(4);
  expect(st().scanName).toBe('T4 du 14 oct.');
});
afterEach(() => jest.useRealTimers());

it('T4, puis T3 avec la salle de bains, puis T2 avec l’entrée', () => {
  nommer(0, 'Salle de bains');
  expect(st().scanName).toBe('T3 du 14 oct.');
  nommer(1, 'Entrée');
  expect(st().scanName).toBe('T2 du 14 oct.');
  // Une chambre reste une pièce principale.
  nommer(2, 'Chambre');
  expect(st().scanName).toBe('T2 du 14 oct.');
});

it('« Annuler » et « Rétablir » le suivent, et le plan d’origine se dit enregistré', () => {
  nommer(0, 'Salle de bains');
  nommer(1, 'Entrée');
  st().undo();
  expect(st().scanName).toBe('T3 du 14 oct.');
  st().undo();
  expect(st().scanName).toBe('T4 du 14 oct.');
  expect(st().dirty).toBe(false);
  st().redo();
  st().redo();
  expect(st().scanName).toBe('T2 du 14 oct.');
  expect(st().dirty).toBe(true);
});

it('enregistré à T3, on y revient enregistré', () => {
  nommer(0, 'Salle de bains');
  st().commitCurrent();
  expect(enregistre().name).toBe('T3 du 14 oct.');
  nommer(1, 'Entrée');
  st().undo();
  expect(st().scanName).toBe('T3 du 14 oct.');
  expect(st().dirty).toBe(false);
});

it('la même pièce renommée d’affilée ne fait qu’un « Annuler », nom du plan compris', () => {
  nommer(0, 'Chambre');
  nommer(0, 'Entrée');
  nommer(0, 'Salle de bains');
  expect(st().scanName).toBe('T3 du 14 oct.');
  st().undo();
  expect(st().scanName).toBe('T4 du 14 oct.');
  st().redo();
  expect(st().scanName).toBe('T3 du 14 oct.');
});

it.each(['Dupont', 'Dupont · T3', 'T4 · 14/10 (2)', 'T4 · 13/10', 'T5 du 14 oct.'])('« %s » ne bouge jamais', (nom) => {
  st().renameCurrent(nom);
  nommer(0, 'Salle de bains');
  expect(st().scanName).toBe(nom);
  st().undo();
  expect(st().scanName).toBe(nom);
  st().redo();
  expect(st().scanName).toBe(nom);
});

it('un plan d’avant, à la date en chiffres, suit encore ses pièces', () => {
  st().renameCurrent('T4 · 14/10');
  nommer(0, 'Salle de bains');
  expect(st().scanName).toBe('T3 du 14 oct.');
});

it('un nom tapé après coup survit à « Annuler » et à « Rétablir »', () => {
  nommer(0, 'Salle de bains');
  st().renameCurrent('Dupont');
  st().undo();
  expect(st().scanName).toBe('Dupont');
  st().redo();
  expect(st().scanName).toBe('Dupont');
});

it('un étage scanné puis annulé, au milieu des pièces nommées', () => {
  nommer(0, 'Salle de bains');
  st().finalizeEtage(releve(QUATRE), 1);
  expect(st().rooms).toHaveLength(8);
  const avecEtage = st().scanName;
  expect(avecEtage).toMatch(/^T[5-8] du 14 oct\.$/);
  st().undo();
  expect(st().scanName).toBe('T3 du 14 oct.');
  st().undo();
  expect(st().scanName).toBe('T4 du 14 oct.');
  st().redo();
  st().redo();
  expect(st().scanName).toBe(avecEtage);
});
