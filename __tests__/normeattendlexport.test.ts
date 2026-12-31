/**
 * LA NORME ATTEND LE PREMIER APPAREIL, DANS LES FICHIERS AUSSI — le patron,
 * 31/12 : « la norme NFC 15100 s'impose après un scan directement ». L'écran
 * se taisait déjà ; la liste du matériel et le tableur d'un plan sans une
 * prise réclamaient encore tout le logement.
 */
import { buildMetreCsv } from '../src/export/csv';
import { buildMaterialPdf } from '../src/export/pdf';
import type { Fixture } from '../src/geometry/electrical';
import { constatsDuLogement } from '../src/geometry/listedulogement';
import { materialList } from '../src/geometry/nfc15100';
import { useScanStore } from '../src/store/scanStore';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

const PRISE: Fixture = { id: 'p1', kind: 'prise', wallId: 's1', along: 1, height: 0.3, side: 1 };
const liste = (fixtures: Fixture[]) =>
  materialList([{ id: 's', name: 'Séjour', area: 20, wallIds: ['s1'] }], fixtures, new Map([['s1', ['s']]]));
const pdf = (fixtures: Fixture[]) => Buffer.from(buildMaterialPdf('Essai', liste(fixtures))).toString('latin1');

it('sans un appareil, ni la liste ni le tableur ne réclament rien, et ils ne se disent pas conformes', () => {
  expect(liste([]).issues).toEqual([]);
  expect(buildMetreCsv('Essai', [], liste([]))).not.toContain('CONFORMITÉ');
  expect(pdf([])).not.toMatch(/Conformit/);
  expect(pdf([])).not.toMatch(/Aucun .cart/);
});

it('au premier appareil, les deux disent ce qui manque, comme avant', () => {
  expect(liste([PRISE]).issues.length).toBeGreaterThan(1);
  expect(buildMetreCsv('Essai', [], liste([PRISE]))).toContain('CONFORMITÉ');
  expect(pdf([PRISE])).toMatch(/Conformit/);
});

it('la maison entière suit la même règle', () => {
  const st = useScanStore.getState;
  st().ouvrirExemple();
  const tout = st();
  expect(constatsDuLogement({ ...tout, fixtures: [], ceiling: [] })).toEqual([]);
  expect(constatsDuLogement({ ...tout, fixtures: tout.fixtures.slice(0, 1), ceiling: [] }).length).toBeGreaterThan(1);
});
