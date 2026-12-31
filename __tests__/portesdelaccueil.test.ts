/**
 * LES PORTES DE L'ACCUEIL NE SE TROMPENT PAS DE PLAN ET N'EN PERDENT PAS —
 * les constats du « casseur » sur l'accueil du 29/12.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { useAlerte } from '../src/ui/alerte';
import { surLePlanCourant, ouvrirUnPlan } from '../src/ui/ouvrirUnPlan';
import { dernierPlan, plansTrouves } from '../src/ui/recherche';
import { aEnregistrer } from '../src/screens/HomeScreen';
import { NOM_EXEMPLE } from '../src/data/exemple';

const st = () => useScanStore.getState();
const MUR = { id: 'n', type: 'wall', a: { x: 0, z: 0 }, b: { x: 4, z: 0 }, height: 2.5, yCenter: 1.25 };
const plan = (id: string, name: string, updatedAt: number, plus = {}) => ({
  id, name, createdAt: 1, updatedAt, walls: [MUR], openings: [], objects: [], rooms: [], ...plus,
});
const brouillon = (plus = {}) => ({
  at: Date.now(), name: 'Salon', walls: [MUR], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], photos: [], modelPath: null, ...plus,
});

beforeEach(() => {
  useAlerte.setState({ courante: null, file: [] } as never);
  useScanStore.setState({ screen: 'home', saves: [], brouillon: null, currentSaveId: null, gesteDOuverture: null, lectureEnCours: false, walls: [] });
});

it('le plan retouché sans être enregistré est le dernier, et ses ajouts se trouvent', () => {
  const martin = plan('m', 'Martin', 200);
  const dupont = plan('d', 'Dupont', 100, { retouche: { at: 300, jusqua: 900, plan: { rooms: [{ name: 'WC' }] } } });
  expect(dernierPlan([martin, dupont])?.id).toBe('d');
  expect(plansTrouves([martin, dupont] as never, '', 3).map((p) => p.id)).toEqual(['d', 'm']);
  expect(plansTrouves([martin, dupont] as never, 'wc', 3).map((p) => p.id)).toEqual(['d']);
});

it('l’exemple qu’on a touché ne devient pas « votre » dernier plan', () => {
  const exemple = plan('e', NOM_EXEMPLE, 900, { supprimeLe: 5000 });
  expect(dernierPlan([exemple])).toBeUndefined();
  expect(dernierPlan([exemple, plan('m', 'Martin', 1)])?.id).toBe('m');
  expect(aEnregistrer([exemple])).toBe(0);
});

it('touché avant la fin de la lecture, le geste attend et trouve le plan en cours', () => {
  useScanStore.setState({ lectureEnCours: true });
  surLePlanCourant('decorer');
  expect(st().screen).toBe('home');
  useScanStore.setState({ brouillon: brouillon() as never });
  expect(st().screen).toBe('home');
  useScanStore.setState({ lectureEnCours: false });
  expect(st()).toMatchObject({ screen: 'result', scanName: 'Salon', gesteDOuverture: 'decorer' });
});

it('la lecture finie rend la main, même si le disque est vide', async () => {
  const lu = st().loadSaves();
  expect(st().lectureEnCours).toBe(true);
  await lu;
  expect(st().lectureEnCours).toBe(false);
});

it('le plan en cours EST ce plan : on le reprend sans l’opposer à lui-même', () => {
  useScanStore.setState({ saves: [plan('m', 'Maison', 1)] as never, brouillon: brouillon({ saveId: 'm', name: 'Maison' }) as never });
  ouvrirUnPlan('m');
  expect(useAlerte.getState().courante).toBeNull();
  expect(st().screen).toBe('result');
});

it('un plan échu pendant que le plan en cours s’écrit : rien n’est jeté, aucun geste ne traîne', async () => {
  useScanStore.setState({ saves: [plan('m', 'Maison', 1)] as never, brouillon: brouillon() as never });
  ouvrirUnPlan('m', 'envoyer');
  useScanStore.setState((s) => ({ saves: s.saves.filter((x) => x.id !== 'm') }));
  for (let i = 0; i < 12; i++) await Promise.resolve();
  expect(st().screen).toBe('home');
  expect(st().saves.map((x) => x.name)).toEqual(['Salon']);
  expect(st().gesteDOuverture).toBeNull();
});

it('sans plan à soi, l’exemple déjà meublé se rouvre, et non un neuf', () => {
  const garde = plan('ex', NOM_EXEMPLE, 100, { supprimeLe: Date.now() + 3600_000 });
  useScanStore.setState({ saves: [garde] as never });
  surLePlanCourant('meubler');
  expect(st()).toMatchObject({ screen: 'result', currentSaveId: 'ex', gesteDOuverture: 'meubler' });
  // Dès qu'on a un plan à soi, c'est lui.
  useScanStore.setState({ screen: 'home', currentSaveId: null, walls: [], dirty: false, saves: [garde, plan('m', 'Maison', 1)] as never });
  surLePlanCourant('meubler');
  expect(st().currentSaveId).toBe('m');
});
