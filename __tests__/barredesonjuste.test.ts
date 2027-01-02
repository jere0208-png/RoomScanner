/**
 * LA BARRE DE SON VA SOUS LA TÉLÉ, PAS SUR LA TABLE À MANGER — le meuble TV était
 * pris par sa télé, posée au milieu : la barre allait au premier meuble qui avait
 * la place, la table du repas.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import { catalogItem } from '../src/geometry/catalogue';
import { meublesQuiSeChevauchent, solDesMurs } from '../src/geometry/floorplan';
import { porteurDe } from '../src/geometry/posesSurMeubles';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const poser = (cle: string, x = 2.5, z = 2) => st().addObject(catalogItem(cle)!, x, z, true);
const objet = (id: string) => st().objects.find((o) => o.id === id)!;
const sous = (id: string) => porteurDe(objet(id), st().objects, solDesMurs(st().walls))?.modele ?? 'sol';
beforeEach(() => {
  st().reset();
  st().commencerAuClavier();
  st().addRoomBox(6, 5, 'Séjour');
});

it.each(['meubleTv'])('sur le %s, devant la télé qui y est déjà', (meuble) => {
  const m = poser(meuble);
  const tele = poser('tvPied');
  expect(sous(tele)).toBe(meuble);
  poser('tableRepas');
  const barre = poser('barreDeSon');
  expect(sous(barre)).toBe(meuble);
  // Devant l'écran, du côté de la pièce : le dos du meuble est à son +z.
  const t = objet(m).transform;
  const fond = (id: string) => (objet(id).transform[12] - t[12]) * t[8] + (objet(id).transform[14] - t[14]) * t[10];
  expect(fond(barre)).toBeLessThan(fond(tele));
});

it.each(['meubleTv', 'meubleTvSuspendu'])('le %s plein : au sol contre un mur, jamais sur la table', (meuble) => {
  poser(meuble);
  poser('tvPied');
  poser('tableRepas');
  poser('tableBasse');
  poser('bureau');
  poser('barreDeSon');
  const deux = poser('barreDeSon');
  expect(['sol', meuble]).toContain(sous(deux));
  const plats = st().objects.map((o) => ({ id: o.id, cx: o.transform[12], cz: o.transform[14], width: o.width, depth: o.depth, yaw: Math.atan2(o.transform[2], o.transform[0]), y0: o.transform[13] - o.height / 2, y1: o.transform[13] + o.height / 2, category: o.category }));
  expect(meublesQuiSeChevauchent(plats, 0.01).flat()).not.toContain(deux);
});

it('sans meuble TV : le buffet, sinon le sol, jamais la table', () => {
  poser('tableRepas');
  expect(sous(poser('barreDeSon'))).toBe('sol');
  poser('buffet');
  expect(sous(poser('barreDeSon'))).toBe('buffet');
});

it('les autres objets gardent leur second choix : une table vaut mieux que le sol', () => {
  poser('tableRepas');
  expect(sous(poser('machineCafe'))).toBe('tableRepas');
});
