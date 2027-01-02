/**
 * PAS LA PLACE : PAS DE COPIE (choix 78). La pièce pleine, un lit copié se posait
 * sur un autre ; un plan sans pièce nommée, ou un meuble dont l'app ne sait plus
 * la pièce, y échappait encore : le cinquième fauteuil tombait sur le premier.
 * Et rien ne s'écrit dans l'historique : « Annuler » défait le geste d'avant.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { seGenent } from '../src/geometry/niche';
import { catalogItem } from '../src/geometry/catalogue';
import type { ObjectData } from 'react-native-room-scan';

const st = () => useScanStore.getState();
const meuble = (cle: string, x: number, z: number, roomId?: string): ObjectData => {
  const m = catalogItem(cle)!;
  return { id: 'o1', category: m.category, modele: m.key, roomId, width: m.w, depth: m.d, height: m.h, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, m.h / 2, z, 1] } as ObjectData;
};
/** L'étiquette des murs, celle du meuble, la pièce. */
const CAS = {
  'une pièce du plan': ['r1', 'r1', true],
  'un plan sans pièce nommée': [undefined, undefined, false],
  'un meuble dont on ne sait plus la pièce': ['r1', undefined, false],
} as const;
const poser = (L: number, o: (x: string | undefined) => ObjectData, [duMur, duMeuble, nommee]: (typeof CAS)[keyof typeof CAS]) => {
  st().reset();
  const c = [[0, 0], [L, 0], [L, L], [0, L]].map(([x, z]) => ({ x, z }));
  useScanStore.setState({
    screen: 'result', niveauCourant: 0, openings: [], fixtures: [], ceiling: [], photos: [],
    walls: c.map((a, i) => ({ id: `w${i}`, type: 'wall', a, b: c[(i + 1) % 4], height: 2.5, yCenter: 1.25, roomId: duMur })) as never,
    rooms: (nommee ? [{ id: 'r1', name: 'Chambre', floor: null, wallIds: ['w0', 'w1', 'w2', 'w3'] }] : []) as never,
    objects: [o(duMeuble)],
  });
};

describe.each(Object.entries(CAS))('%s', (_nom, cas) => {
  it.each(['lit140', 'canape3', 'fauteuil', 'armoire', 'tableRepas', 'bureau', 'commode'])('%s, copié jusqu’à remplir la pièce : jamais l’un sur l’autre, puis plus rien', (cle) => {
    for (const L of [2.4, 3.2]) {
      poser(L, (r) => meuble(cle, L / 2, catalogItem(cle)!.d / 2 + 0.1, r), cas);
      let pleine = false;
      for (let i = 0; i < 40 && !pleine; i++) {
        const avant = st();
        const id = st().dupliquerMeuble('o1');
        if (!id) {
          pleine = true;
          expect(st().objects).toBe(avant.objects);
          expect(st().canUndo).toBe(avant.canUndo);
          expect(st().dirty).toBe(avant.dirty);
          expect(st().dupliquerMeubles(['o1'])).toEqual([]);
          expect(st().objects).toBe(avant.objects);
          break;
        }
        const k = st().objects.find((o) => o.id === id)!;
        expect({ cle, L, i, sur: avant.objects.filter((o) => seGenent(k, o)).map((o) => o.id) }).toEqual({ cle, L, i, sur: [] });
      }
      expect(pleine).toBe(true);
    }
  });
});

it('une fois la pièce pleine, « Annuler » défait la dernière copie, pas un geste vide', () => {
  poser(2.4, (r) => meuble('lit140', 1.2, 1.05, r), CAS['une pièce du plan']);
  const depart = JSON.stringify(st().objects);
  st().dupliquerMeuble('o1');
  const deux = st().objects.length;
  for (let i = 0; i < 3; i++) st().dupliquerMeuble('o1');
  expect(st().objects).toHaveLength(deux);
  if (deux === 2) st().undo();
  expect(JSON.stringify(st().objects)).toBe(depart);
  expect(st().canUndo).toBe(false);
});

it('un petit objet posable garde sa règle : il se copie, même sans place au sol', () => {
  poser(2.4, (r) => meuble('lit140', 1.2, 1.05, r), CAS['une pièce du plan']);
  const v = meuble('vaseFleurs', 1.2, 2.2, 'r1');
  useScanStore.setState({ objects: [...st().objects, { ...v, id: 'v' }] });
  expect(st().dupliquerMeuble('v')).not.toBeNull();
});
