/**
 * UN MUR COUPÉ S'APPELLE « m0#1 », LE TRONÇON 1 DU MUR « m0 » AUSSI — les deux
 * se confondaient : le mur « m0#1 » sorti de l'écran emportait la cote de la
 * fenêtre de « m0 », qu'on avait sous les yeux.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
jest.mock('../src/ui/useReduceMotion', () => ({ ...jest.requireActual('../src/ui/useReduceMotion'), reduireLesAnimations: () => true }));

import { act } from 'react-test-renderer';
import { useScanStore } from '../src/store/scanStore';
import { cotesEcrites, monterLePlan } from '../tools/epreuves/motsDuPlan';
import { planDeReference } from '../tools/epreuves/plansDeReference';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

it('de près, chaque fenêtre à l’écran garde sa cote quand le reste de la façade en sort', () => {
  const plan = monterLePlan({ editable: false, marges: { haut: 60, bas: 90 } }, 390, 700, { ...planDeReference('maison'), niveauCourant: 1 } as never);
  expect(useScanStore.getState().walls.some((w) => w.id === 'maison1-m0#1')).toBe(true);
  for (const k of [1.7, 1.7, 1.557]) plan.doigts.pincer(k)();
  plan.doigts.glisser(250, 400);
  act(() => jest.advanceTimersByTime(3000));
  // Les fenêtres de 1,40 m des deux chambres du nord et du sud.
  expect(cotesEcrites(plan.r).filter((n) => n.props.texte === '1,40').length).toBeGreaterThan(0);
  plan.demonter();
});
