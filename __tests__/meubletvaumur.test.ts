/**
 * LE MEUBLE TV, CHOISI D'UN APPUI — constat du 02/01/2027 : il se posait devant
 * la fenêtre alors qu'un autre mur était libre, et parfois à seize centimètres
 * du mur, ou au milieu de la pièce.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { CATALOG_ITEMS } from '../src/geometry/catalogue';
import { pointOnSeg, roomParts, solDesMurs, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { pieceAMeubler } from '../src/geometry/pieceAMeubler';
import { useAstuce } from '../src/ui/astuce';

const st = () => useScanStore.getState();
const dessine = (...noms: [string, number, number][]) => () => {
  st().commencerAuClavier();
  for (const [nom, l, p] of noms) st().poserUnePiece(l, p, nom);
};
const SEJOUR: [string, number, number] = ['Séjour', 5, 4];
const PLANS: Record<string, () => void> = {
  'un séjour dessiné': dessine(SEJOUR),
  'un logement dessiné': dessine(SEJOUR, ['Chambre', 3.4, 3], ['Cuisine', 3.2, 2.6], ['Salle de bains', 2.4, 2], ['Balcon', 3, 1.4]),
  exemple: () => st().ouvrirExemple(),
  studio: () => st().ouvrirLogement('studio'),
  t2: () => st().ouvrirLogement('t2'),
  t3: () => st().ouvrirLogement('t3'),
};
const dansLaPiece = (id: string) => {
  const s = st();
  return pieceAMeubler(s as never, roomParts(s.walls, s.rooms).find((p) => p.roomId === id)!, [], solDesMurs(s.walls))!;
};
/** Son dos, au nu du mur (m) ; et s'il couvre une fenêtre, mesuré sur elle. */
const lire = (piece: string) => {
  const o = st().objects.at(-1)!;
  const [ux, uz, nx, nz] = [o.transform[0], o.transform[2], o.transform[8], o.transform[10]];
  const c = { x: o.transform[12], z: o.transform[14] };
  const { contour, fenetres } = dansLaPiece(piece);
  const auNu = (q: Pt) => Math.min(...contour.map((a, i) => pointOnSeg(q, a, contour[(i + 1) % contour.length]).dist));
  const ecart = Math.min(...[1, -1].map((k) => auNu({ x: c.x + (k * nx * o.depth) / 2, z: c.z + (k * nz * o.depth) / 2 })));
  const couvre = (f: Pick<WallSeg, 'a' | 'b'>) => {
    const t = [f.a, f.b].map((p) => (p.x - c.x) * ux + (p.z - c.z) * uz);
    const loin = Math.abs(((f.a.x + f.b.x) / 2 - c.x) * nx + ((f.a.z + f.b.z) / 2 - c.z) * nz);
    return loin < 0.6 && Math.min(Math.max(...t), o.width / 2) - Math.max(Math.min(...t), -o.width / 2) > 0.1;
  };
  return { ecart, fenetre: fenetres.some(couvre) };
};

/** Pose `liste` dans chaque pièce d'au moins sept mètres carrés ; rend ce que dit `faute` du meuble TV. */
const partout = (ouvrir: () => void, vide: boolean, liste: string[], faute: (l: ReturnType<typeof lire>) => boolean) => {
  // Un plan dessiné renaît avec d'autres numéros : on retrouve ses pièces par leur rang.
  const pieces = () => {
    ouvrir();
    return roomParts(st().walls, st().rooms).filter((p) => (p.surface?.area ?? 0) >= 7);
  };
  return pieces().flatMap((_, i) => {
    const p = pieces()[i];
    if (vide) useScanStore.setState({ objects: [] });
    const ids = liste.map((cle) => st().addObject(CATALOG_ITEMS.find((i) => i.key === cle)!, p.labelAt.x, p.labelAt.z, true));
    // Refusé : l'app le dit, elle ne le laisse pas au milieu.
    if (!ids.at(-1)) return useAstuce.getState().courante || useAstuce.getState().file.length ? [] : [`${p.roomId} : refusé sans un mot`];
    const l = lire(p.roomId);
    return faute(l) ? [`${st().rooms.find((r) => r.id === p.roomId)?.name} : à ${(l.ecart * 100).toFixed(0)} cm${l.fenetre ? ', devant la fenêtre' : ''}`] : [];
  });
};

describe.each(Object.keys(PLANS))('%s', (nom) => {
  it('dans une pièce vide, jamais devant une fenêtre', () => {
    expect(partout(PLANS[nom], true, ['meubleTv'], (l) => l.fenetre)).toEqual([]);
    expect(partout(PLANS[nom], true, ['tv', 'meubleTv'], (l) => l.fenetre)).toEqual([]);
  });
  it('meublée ou non, toujours collé au mur', () => {
    for (const liste of [['meubleTv'], ['canape3', 'meubleTv'], ['canapeAngle', 'tableRepas', 'meubleTv'], ['tv', 'meubleTv']])
      for (const vide of [true, false]) expect([liste.join(), ...partout(PLANS[nom], vide, liste, (l) => l.ecart > 0.02)]).toEqual([liste.join()]);
  });
});
