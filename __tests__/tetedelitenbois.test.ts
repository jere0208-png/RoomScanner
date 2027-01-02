/**
 * LA TÊTE DE LIT, EN BOIS CLAIR D'OFFICE (choix 84) : on en posait une, elle arrivait
 * capitonnée et verte. Sur un lit ou seule au mur, c'est du bois clair ; la
 * capitonnée verte reste dans ses réglages.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import type { ObjectData } from 'react-native-room-scan';
import { catalogItem } from '../src/geometry/catalogue';
import { modeleDe } from '../src/geometry/modeles3d';
import { reglagesDuMeuble } from '../src/geometry/reglagesDuMeuble';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const la = (id: string) => st().objects.find((o) => o.id === id)!;
const c = [[0, 0], [4, 0], [4, 3.6], [0, 3.6]].map(([x, z]) => ({ x, z }));
beforeEach(() => {
  st().reset();
  useScanStore.setState({
    screen: 'result', niveauCourant: 0, openings: [], objects: [],
    walls: c.map((a, i) => ({ id: `w${i}`, type: 'wall', a, b: c[(i + 1) % 4], height: 2.5, yCenter: 1.25 })) as never,
    rooms: [{ id: 'r', name: 'Chambre', floor: null, wallIds: ['w0', 'w1', 'w2', 'w3'] }] as never,
  });
});
const poser = (cle: string, x = 2, z = 1.8) => la(st().addObject(catalogItem(cle)!, x, z, true));
const dessin = (o: ObjectData) =>
  JSON.stringify(modeleDe({ id: o.id, category: o.category, modele: o.modele, width: o.width, depth: o.depth, height: o.height, attributes: o.attributes, cx: 0, cz: 0, yaw: 0, yb: 0 }).groupes.map((g) => [g.mat, g.couleur, g.i.length]));
const valeur = (o: ObjectData, cle: string) => (reglagesDuMeuble(o).find((r) => r.cle === cle) as { valeur?: unknown } | undefined)?.valeur;

it('seule au mur : du bois clair, et ses réglages le disent', () => {
  const o = poser('teteLit');
  expect(valeur(o, 'Tete')).toBe('pleine');
  expect(valeur(o, 'Bois')).toBe('chene');
  expect(valeur(o, 'Housse')).toBeUndefined();
  const nu = dessin(o);
  // Le chêne clair, et rien d'autre.
  expect(JSON.parse(nu).every(([mat]: [string]) => mat === 'bois')).toBe(true);
  st().reglerMeuble(o.id, 'Tete', 'pleine');
  expect(dessin(la(o.id))).toBe(nu);
});

it('sur un lit : en bois clair', () => {
  const lit = poser('lit140');
  expect(poser('teteLit').id).toBe(lit.id);
  expect(valeur(la(lit.id), 'Tete')).toBe('pleine');
  expect(valeur(la(lit.id), 'Bois')).toBe('chene');
});

it.each(['teteLit', 'lit140'])('%s : la capitonnée verte reste au choix, et revient d’un « Annuler »', (cle) => {
  const o = poser(cle);
  if (cle !== 'teteLit') poser('teteLit');
  const avant = dessin(la(o.id));
  const choix = reglagesDuMeuble(la(o.id)).find((r) => r.cle === 'Tete') as { choix: { valeur: string }[] };
  expect(choix.choix.map((x) => x.valeur)).toContain('capitonnee');
  st().reglerMeuble(o.id, 'Tete', 'capitonnee');
  expect(valeur(la(o.id), 'Tete')).toBe('capitonnee');
  expect(valeur(la(o.id), 'Housse')).toBe('tissu');
  expect(dessin(la(o.id))).not.toBe(avant);
  st().undo();
  expect(dessin(la(o.id))).toBe(avant);
});

it('une tête dont on avait choisi le tissu reste tendue', () => {
  const o = poser('teteLit');
  useScanStore.setState({ objects: [{ ...o, attributes: ['Housse:velours'] }] });
  expect(valeur(la(o.id), 'Tete')).toBe('capitonnee');
});
