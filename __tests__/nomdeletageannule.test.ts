/**
 * ANNULER UN ÉTAGE REND AUSSI SON NOM AU PLAN — relevé du testeur
 * « robustesse » : « T4 » devient « T8 » quand on scanne l'étage, et restait
 * « T8 » une fois l'étage annulé. En mode Électricité, le plan réclamait en
 * plus un enregistrement alors qu'il était identique.
 *
 * Mais un nom TAPÉ entre-temps est celui de l'utilisateur : ni « Annuler »
 * ni « Rétablir » n'y touchent.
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

const RDC: S[] = [
  [0, 0, 8, 0], [8, 0, 8, 5], [8, 5, 0, 5], [0, 5, 0, 0],
  // Un refend : deux pièces, donc un nom qui les compte.
  [4, 0, 4, 5],
];

let avant = '';
let apres = '';
beforeEach(() => {
  st().reset();
  useScanStore.setState({ saves: [] });
  st().finalize(releve(RDC));
  avant = st().scanName;
  st().finalizeEtage(releve(RDC), 1);
  apres = st().scanName;
  // Sans quoi le banc ne montrerait rien.
  expect(apres).not.toBe(avant);
});

it('« Annuler » rend le nom, et le plan redevient l’enregistré', () => {
  st().undo();
  expect(st().scanName).toBe(avant);
  expect(st().dirty).toBe(false);
});

it('« Rétablir » ramène l’étage et son nom, autant de fois qu’on veut', () => {
  st().undo();
  st().redo();
  expect(st().scanName).toBe(apres);
  st().undo();
  expect(st().scanName).toBe(avant);
  st().redo();
  expect(st().scanName).toBe(apres);
});

it('un geste annulé après l’étage ne touche pas au nom', () => {
  st().addNote('gaine', { x: 1, z: 1 });
  st().undo();
  expect(st().scanName).toBe(apres);
});

it('un nom tapé après l’étage survit à « Annuler » et à « Rétablir »', () => {
  st().renameCurrent('Chantier du port');
  st().undo();
  expect(st().scanName).toBe('Chantier du port');
  st().redo();
  expect(st().scanName).toBe('Chantier du port');
});

it('un nom tapé après « Annuler » survit à « Rétablir »', () => {
  st().undo();
  st().renameCurrent('Chantier du port');
  st().redo();
  expect(st().scanName).toBe('Chantier du port');
});
