/**
 * LE PLAN 2D SUR QUATRE LOGEMENTS, À TROIS ZOOMS — un studio, un T3, une maison
 * à étage, trente pièces : aucun texte sur un autre, aucun nom hors de sa
 * pièce, et rien qui manque quand la place est là.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
// Sans pilote natif, un mot qui glisse n'arriverait jamais : on lit les places, pas les courses.
jest.mock('../src/ui/useReduceMotion', () => ({ ...jest.requireActual('../src/ui/useReduceMotion'), reduireLesAnimations: () => true }));

import { mkdirSync, writeFileSync } from 'node:fs';
import { act } from 'react-test-renderer';
import type { ViseurPlan } from '../src/components/FloorplanEditor';
import { imageDuPlan } from '../tools/epreuves/imageDuPlan';
import { monterLePlan } from '../tools/epreuves/motsDuPlan';
import { planDeReference, type NomDePlan } from '../tools/epreuves/plansDeReference';
import { releverLePlan } from '../tools/epreuves/releveDuPlan';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
const [L, H] = [390, 700];
const VUES: [NomDePlan, number][] = [['studio', 0], ['t3', 0], ['maison', 0], ['maison', 1], ['trente', 0]];
const DOSSIER = process.env.RELEVE_DU_PLAN;

describe.each(VUES)('%s, niveau %i', (nom, niveauCourant) => {
  it.each([[1, 0, 0], [2, 0, 0], [4.5, 0, 0], [4.5, 250, 400], [4.5, -250, -400]])('au zoom %d, glissé de %i ; %i', (zoom, gx, gy) => {
    let viseur: ViseurPlan | null = null;
    const plan = monterLePlan({ editable: false, marges: { haut: 60, bas: 90 }, onViseur: (v) => void (viseur = v ?? viseur) }, L, H, { ...planDeReference(nom), niveauCourant } as never);
    for (let z = zoom; z > 1.001; z /= 1.7) plan.doigts.pincer(Math.min(1.7, z))();
    if (gx) plan.doigts.glisser(gx, gy);
    act(() => jest.advanceTimersByTime(3000));
    const cle = `${nom}${niveauCourant}-x${zoom}${gx ? (gx > 0 ? '-haut' : '-bas') : ''}`;
    const vu = releverLePlan(plan.r, viseur!, L, H);
    if (DOSSIER) {
      mkdirSync(DOSSIER, { recursive: true });
      writeFileSync(`${DOSSIER}/${cle}.txt`, `${vu.echelle.toFixed(1)} pt/m, ${vu.noms} lignes de nom, ${vu.cotes} cotes, ${vu.attendues} attendues\n${vu.fautes.join('\n')}\n`);
      writeFileSync(`${DOSSIER}/${cle}.svg`, imageDuPlan(plan.r, L, H));
    }
    plan.demonter();
    expect(vu.fautes.filter((f) => /^(recouvre|sort|sans nom|contre|MANQUE)/.test(f))).toEqual([]);
  });
});
