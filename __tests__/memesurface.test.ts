/**
 * LA MÊME TUILE A LA MÊME SURFACE PARTOUT — superviseur compréhension
 * (02/01/2027) : le Placard, 1,50 × 0,65 m, lisait 0,97 ou 0,98 m² selon sa place.
 * Il fait 0,975 : le dernier chiffre d'un nombre à virgule tranchait au hasard.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { MODELES_DE_PIECE } from '../src/screens/result/AddRoomSheet';
import { roomParts } from '../src/geometry/floorplan';
import { arrondiM2, frM2 } from '../src/ui/mots';
import { hasard } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();

it('deux cents logements : chaque tuile garde la surface de ses deux cotes', () => {
  const lues = new Map<string, Set<string>>();
  let ecart = 0;
  for (let g = 1; g <= 200; g++) {
    const h = hasard(g * 104729);
    for (let i = 0; i < 9; i++) h();
    st().commencerAuClavier();
    const posees = new Map<string, number>();
    for (let k = 0; k < 5; k++) {
      const m = k > 0 && h() < 0.4 ? MODELES_DE_PIECE.find((x) => x.nom === 'Placard')! : MODELES_DE_PIECE[Math.floor(h() * MODELES_DE_PIECE.length)];
      const murs = st().walls;
      const id = st().poserUnePiece(m.largeur, m.profondeur, m.nom, k > 0 && h() < 0.5 ? { mur: murs[Math.floor(h() * murs.length)].id } : undefined);
      if (id) posees.set(id, MODELES_DE_PIECE.indexOf(m));
    }
    for (const p of roomParts(st().walls, st().rooms)) {
      const m = MODELES_DE_PIECE[posees.get(p.roomId)!];
      ecart = Math.max(ecart, Math.abs(p.surface!.area - m.largeur * m.profondeur));
      lues.set(m.nom, (lues.get(m.nom) ?? new Set()).add(frM2(p.surface!.area)));
    }
  }
  expect(ecart).toBeLessThan(1e-6);
  expect([...lues].filter(([, s]) => s.size > 1).map(([nom, s]) => [nom, ...s])).toEqual([]);
  expect([...lues.get('Placard')!]).toEqual(['0,98']);
});

it('un vrai écart se lit toujours', () => {
  expect([0.9749, 0.9748, 12.344, 0].map(arrondiM2)).toEqual([0.97, 0.97, 12.34, 0]);
  expect(frM2(0.975 - 1e-9)).toBe('0,98');
});
