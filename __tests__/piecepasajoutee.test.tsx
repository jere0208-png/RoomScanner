/**
 * TOUR 5 — « SCANNER UNE AUTRE PIÈCE » DIT SI LA PIÈCE EST VENUE.
 *
 * Relevé du testeur scan : la cuisine rescannée avec un mur manqué ouvrait le
 * bilan sur « Relevé complété, 90, Excellent ». Elle n'était pas ajoutée, et
 * rien ne le disait. Même silence quand le passage faisait DISPARAÎTRE une
 * pièce déjà au plan. Et « Recalculer les pièces », qu'on essaie alors, ne
 * répondait rien non plus quand rien ne changeait.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { RoomScan, type SurfaceData } from 'react-native-room-scan';
import { demarrerComplement, recalculerLesPieces, refaireLeReleve, useRoomScan } from '../src/native/useRoomScan';
import { useAccountStore } from '../src/store/accountStore';
import { useFinDuScan } from '../src/store/finDuScan';
import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';

const st = () => useScanStore.getState();
const fin = () => useFinDuScan.getState().fin!;
/** Sans les espaces insécables, qui ne regardent que la mise en ligne. */
const net = (x?: string | null) => (x ?? '').replace(/\u00a0/g, ' ');

type Trait = [number, number, number, number];
const mur = ([ax, az, bx, bz]: Trait): SurfaceData => {
  const l = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / l;
  const uz = (bz - az) / l;
  return {
    // Un identifiant de RoomPlan (sinon le plan le croit tracé à la main), le
    // même d'un passage à l'autre pour le même mur.
    id: `00000000-0000-4000-8000-0000${[ax, az, bx, bz].map((v) => String(v).padStart(2, '0')).join('')}`,
    type: 'wall',
    length: l,
    height: 2.5,
    confidence: 'high',
    transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, 1.25, (az + bz) / 2, 1],
  } as SurfaceData;
};
const SALON: Trait[] = [[0, 0, 5, 0], [5, 0, 5, 4], [5, 4, 0, 4], [0, 4, 0, 0]];
const CUISINE_SANS_FOND: Trait[] = [[5, 0, 8, 0], [8, 4, 5, 4]];
const FOND: Trait = [8, 0, 8, 4];

let cmd: ReturnType<typeof useRoomScan>;
let arbre: TestRenderer.ReactTestRenderer;
function Porteur() {
  cmd = useRoomScan();
  return null;
}
const rendra = (traits: Trait[], extra = {}) =>
  (RoomScan.stop as jest.Mock).mockResolvedValueOnce({ surfaces: traits.map(mur), objects: [], modelPath: '', ...extra });

async function premier(traits: Trait[]) {
  rendra(traits);
  await act(async () => {
    await cmd.begin();
    await cmd.stop();
  });
  act(() => useFinDuScan.getState().fermer());
}
async function encore(traits: Trait[], extra = {}) {
  rendra(traits, { passages: 2, ...extra });
  await act(async () => {
    await demarrerComplement();
    await cmd.stop();
  });
}

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  useAccountStore.setState({ plansUtilises: 0, pro: true });
  act(() => st().reset());
  useScanStore.setState({ saves: [], supported: true });
  useFinDuScan.getState().fermer();
  useAstuce.setState({ courante: null, file: [] });
  act(() => {
    arbre = TestRenderer.create(<Porteur />);
  });
});
afterEach(() => {
  act(() => arbre.unmount());
  jest.restoreAllMocks();
});

describe('la pièce scannée n’est pas venue', () => {
  it('il lui manque un mur : on le dit, et refaire passe devant', async () => {
    await premier(SALON);
    await encore([...SALON, ...CUISINE_SANS_FOND]);
    expect(st().rooms).toHaveLength(1);
    expect(fin()).toMatchObject({ genre: 'complement', incomplet: true, titre: 'Pièce non ajoutée' });
  });

  it('elle venait compléter un plan déjà ouvert : pareil', async () => {
    await premier([...SALON, [5, 0, 8, 0]]);
    await encore([...SALON, ...CUISINE_SANS_FOND]);
    expect(fin()).toMatchObject({ incomplet: true, titre: 'Pièce non ajoutée' });
  });

  it('une pièce déjà au plan a disparu : refaire ce scan la ramène', async () => {
    await premier([...SALON, ...CUISINE_SANS_FOND, FOND]);
    expect(st().rooms).toHaveLength(2);
    await encore([...SALON, ...CUISINE_SANS_FOND]);
    expect(st().rooms).toHaveLength(1);
    expect(fin()).toMatchObject({ incomplet: true, titre: 'Une pièce de moins', phraseDAbord: true });
    expect(net(fin().phrase)).toBe('Refaites ce scan : elle revient avec lui.');
    rendra(SALON, { passages: 1 });
    await act(async () => {
      await refaireLeReleve();
      await cmd.stop();
    });
    expect(st().rooms.length).toBeGreaterThanOrEqual(2);
  });
});

describe('la pièce est venue', () => {
  it('ajoutée, rescannée ou enfin refermée : la page est complète, sans reproche', async () => {
    await premier(SALON);
    await encore([...SALON, ...CUISINE_SANS_FOND, FOND]);
    expect(fin()).toMatchObject({ genre: 'complement', incomplet: false });
    expect(fin().titre).toBeUndefined();
    await encore([...SALON, ...CUISINE_SANS_FOND, FOND]);
    expect(fin().incomplet).toBe(false);
  });

  it('la pièce restée ouverte se ferme enfin : rien n’a manqué', async () => {
    await premier(SALON.slice(0, 3));
    await encore([...SALON]);
    expect(fin().incomplet).toBe(false);
  });
});

describe('« Recalculer les pièces » répond toujours', () => {
  const dit = () => {
    useAstuce.setState({ courante: null, file: [] });
    act(() => recalculerLesPieces());
    return net(useAstuce.getState().courante?.texte);
  };

  it('rien n’a changé : il le dit, avec ce qu’il a trouvé', async () => {
    await premier([...SALON, ...CUISINE_SANS_FOND, FOND]);
    expect(dit()).toBe('2 pièces trouvées, rien n’a changé.');
  });

  it('une pièce n’est pas fermée : il dit quoi ajouter', async () => {
    await premier([...SALON, ...CUISINE_SANS_FOND]);
    expect(dit()).toBe('Un mur manque à une pièce : ajoutez-le.');
  });

  it('une seule pièce, ouverte : pareil', async () => {
    await premier(SALON.slice(0, 3));
    expect(dit()).toBe('Aucune pièce fermée : ajoutez le mur qui manque.');
  });

  it('une pièce de plus : il compte, sans « rien n’a changé »', async () => {
    await premier([...SALON, ...CUISINE_SANS_FOND, FOND]);
    const [une] = st().rooms;
    act(() => useScanStore.setState({ rooms: [une] }));
    expect(dit()).toBe('2 pièces trouvées.');
  });
});
