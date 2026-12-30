/**
 * UNE COPIE SE RECONNAÎT À SON PREMIER MOT.
 *
 * Relevé du juge de la cohérence : « Plan du 30/12/2026 (copie) » se coupait
 * dans la liste en « Plan du 30/12/2026 (… », le nom de l'original à deux
 * signes près. Ce qui distingue passe donc devant : « Copie de … », puis
 * « Copie 2 de … » — comme « Plan 2 du … » (voir `nomDuJour`).
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import fs from 'fs';
import path from 'path';
import { NOM_PLAN_MAX, nomDeCopie, useScanStore, type SavedScan } from '../src/store/scanStore';

const plan = (id: string, name: string): SavedScan => ({
  id,
  name,
  createdAt: 1,
  updatedAt: 1,
  modelPath: '',
  rooms: [],
  walls: [],
  openings: [],
  objects: [],
  fixtures: [],
  photos: [],
  ceiling: [],
});

describe('le nom d’une copie', () => {
  it('« Copie de X », puis « Copie 2 de X »', () => {
    expect(nomDeCopie('Maison Leroy', ['Maison Leroy'])).toBe('Copie de Maison Leroy');
    expect(nomDeCopie('Maison Leroy', ['Maison Leroy', 'copie de maison leroy'])).toBe('Copie 2 de Maison Leroy');
    expect(nomDeCopie('Maison Leroy', ['Copie de Maison Leroy', 'Copie 2 de Maison Leroy'])).toBe('Copie 3 de Maison Leroy');
  });

  it.each([
    'Copie de Maison Leroy',
    'Copie 2 de Maison Leroy',
    // Les plans copiés par les versions d'avant.
    'Maison Leroy (copie)',
    'Maison Leroy (copie) — version 2',
    'Maison Leroy — version 3',
    'Copie de Maison Leroy (copie)',
  ])('la copie d’une copie n’empile rien : « %s »', (nom) => {
    expect(nomDeCopie(nom, [nom])).toBe(
      nom === 'Copie de Maison Leroy' ? 'Copie 2 de Maison Leroy' : 'Copie de Maison Leroy',
    );
  });

  it('un nom qui n’est QUE le préfixe reste un nom', () => {
    expect(nomDeCopie('(copie)', [])).toBe('Copie de (copie)');
    expect(nomDeCopie('Copie de ', [])).toBe('Copie de Copie de');
  });

  it('soixante signes, préfixe compris, et deux copies distinctes', () => {
    const long = 'L'.repeat(NOM_PLAN_MAX);
    const un = nomDeCopie(long, [long]);
    const deux = nomDeCopie(long, [long, un]);
    expect(Array.from(un)).toHaveLength(NOM_PLAN_MAX);
    expect(Array.from(deux)).toHaveLength(NOM_PLAN_MAX);
    expect(deux.startsWith('Copie 2 de ')).toBe(true);
  });
});

it('« Dupliquer » s’en sert', () => {
  useScanStore.setState({ saves: [plan('a', 'Maison Leroy')] });
  const st = useScanStore.getState;
  const nom = (id: string | null) => st().saves.find((s) => s.id === id)!.name;
  expect(nom(st().duplicateSave('a'))).toBe('Copie de Maison Leroy');
  expect(nom(st().duplicateSave('a'))).toBe('Copie 2 de Maison Leroy');
});

it('« Dupliquer pour essayer une autre version » propose le même', () => {
  const src = fs.readFileSync(path.join(__dirname, '../src/screens/ResultScreen.tsx'), 'utf8');
  const bloc = src.slice(src.indexOf("label: 'Dupliquer pour essayer une autre version'"));
  expect(bloc.slice(0, bloc.indexOf('onSubmit'))).toMatch(/value: nomDeCopie\(/);
});
