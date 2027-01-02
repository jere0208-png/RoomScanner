/**
 * LE PLAFOND BOUGE, CE QU'ON A CHOISI TIENT — règle du patron (02/01/2027).
 *
 * Baissé à 2,10 m puis remonté, le plafond rendait des fenêtres, des portes et
 * des prises rabotées ; « Tout le logement à 2,60 m » montait les murets, les
 * garde-corps, et effaçait les faux plafonds. Sur chaque plan, chaque pièce.
 */
const mockDisque = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => void mockDisque.set(k, v)),
  removeItem: jest.fn(async (k: string) => void mockDisque.delete(k)),
}));

import { estGardeCorps, hauteurDeLaPiece, niveauDe, openingsOn, roomParts, segLength, type WallSeg } from '../src/geometry/floorplan';
import { estUnCaisson } from '../src/geometry/caisson';
import { FIXTURES } from '../src/geometry/electrical';
import { motDuPlafond, resteASaHauteur } from '../src/geometry/sousLePlafond';
import { useScanStore } from '../src/store/scanStore';
import { hasard, PRETS, RELEVES } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
const PLANS: Record<string, () => void> = { ...PRETS, ...Object.fromEntries(Object.entries(RELEVES).flatMap(([n, f]) => [3, 8].map((g) => [`${n}, graine ${g}`, () => f(g, g * 7)]))) };

/** Tout ce qui a une hauteur, au dixième de millimètre. */
const hauteurs = () => {
  const mm = (x: number) => Math.round(x * 1e4) / 1e4 + 0;
  const s = st();
  return Object.fromEntries([
    ...s.walls.map((w) => [`mur ${w.id}`, [mm(w.height), mm(w.yCenter)]]),
    ...s.openings.map((o) => [`baie ${o.id}`, [mm(o.height), mm(o.yCenter)]]),
    ...s.objects.map((o) => [`meuble ${o.id} ${o.modele ?? o.category}`, [mm(o.height), mm(o.transform[13])]]),
    ...s.fixtures.map((f) => [`appareil ${f.id}`, [mm(f.height)]]),
  ]);
};
const plan = () => {
  const { walls, openings, objects, rooms, fixtures, ceiling } = st();
  return JSON.stringify({ walls, openings, objects, rooms, fixtures, ceiling });
};
const piecesIci = () => st().rooms.filter((r) => niveauDe(r) === st().niveauCourant);
const hDe = (id: string) => hauteurDeLaPiece(roomParts(st().walls, st().rooms).find((p) => p.roomId === id)!);

/** De quoi dépasser : une applique haute, une armoire, un meuble haut. */
const garnir = () => {
  const un = st().walls.find((w) => w.type === 'wall' && segLength(w) > 1.5 && niveauDe(w) === st().niveauCourant)!;
  const deja = new Set(st().fixtures);
  st().addFixture('applique', un.id, 0.4);
  const f = st().fixtures.find((x) => !deja.has(x) && x.kind === 'applique');
  if (f) useScanStore.setState({ fixtures: st().fixtures.map((x) => (x === f ? { ...x, height: 2.3 } : x)) });
  for (const p of roomParts(st().walls, st().rooms).filter((x) => x.surface && niveauDe(st().rooms.find((r) => r.id === x.roomId)) === st().niveauCourant)) {
    const o = (id: string, h: number, bas: number, dx: number) => ({
      id: `${id}-${p.roomId}`, category: 'storage', devine: '', width: 0.5, depth: 0.35, height: h, roomId: p.roomId,
      transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, p.labelAt.x + dx, Math.min(...p.walls.map((w) => w.yCenter - w.height / 2)) + bas + h / 2, p.labelAt.z, 1],
    });
    useScanStore.setState({ objects: [...st().objects, o('armoire', 2.36, 0, 0), o('haut', 0.72, 1.45, 0.6), o('bas', 0.9, 0, 0.6), o('dessus', 0.1, 2.36, 0)] as never });
  }
};

/** Rien de la pièce ne traverse son plafond, et rien n'est sous le sol. */
function depasse(id: string, h: number): string[] {
  const p = roomParts(st().walls, st().rooms).find((x) => x.roomId === id)!;
  const sol = Math.min(...p.walls.map((w) => w.yCenter - w.height / 2));
  const hors = (nom: string, bas: number, haut: number) => (haut > sol + h + 1e-6 || bas < sol - 0.02 ? [`${nom} de ${(bas - sol).toFixed(2)} à ${(haut - sol).toFixed(2)}`] : []);
  return [
    ...openingsOn(p.walls, st().openings.filter((o) => niveauDe(o) === st().niveauCourant), 0.2).flatMap((o) => hors(o.type, o.yCenter - o.height / 2, o.yCenter + o.height / 2)),
    ...st().objects.filter((o) => o.roomId === id && !estUnCaisson(o)).flatMap((o) => hors(o.id, o.transform[13] - o.height / 2, o.transform[13] + o.height / 2)),
    ...st().fixtures.filter((f) => p.walls.some((w) => w.id === f.wallId && w.height <= h)).flatMap((f) => hors(f.kind, sol + f.height, sol + f.height + FIXTURES[f.kind].h / 2)),
  ];
}

describe.each(Object.keys(PLANS))('%s', (nom) => {
  beforeEach(() => {
    PLANS[nom]();
    garnir();
  });

  it('chaque pièce : baissée puis remontée, tout retrouve sa hauteur ; un seul « Annuler » rend le plan', () => {
    for (const r of piecesIci()) {
      const h = hDe(r.id);
      // D'abord à sa hauteur : un relevé n'a pas tous ses murs à la même.
      st().setRoomHeight(r.id, h);
      const avant = hauteurs();
      const tel = plan();
      st().setRoomHeight(r.id, 2.1);
      expect({ piece: r.name, depasse: depasse(r.id, 2.1) }).toEqual({ piece: r.name, depasse: [] });
      expect(hDe(r.id)).toBeCloseTo(2.1, 6);
      st().undo();
      expect(plan() === tel).toBe(true);
      for (const v of [2.1, 1.95, 2.3, h]) st().setRoomHeight(r.id, v);
      expect(hauteurs()).toEqual(avant);
      // Et plus aucune trace : le plan est celui d'avant.
      expect(plan().includes('avantLePlafond')).toBe(false);
    }
  });

  it('tout le logement : la même chose, et la mémoire tient au plan enregistré', async () => {
    st().setAllRoomHeights(2.5);
    const avant = hauteurs();
    const tel = plan();
    st().setAllRoomHeights(2);
    st().undo();
    expect(plan() === tel).toBe(true);
    st().setAllRoomHeights(2);
    st().saveAsCopy('Essai');
    const id = st().currentSaveId!;
    const enregistre = plan();
    const n = st().niveauCourant;
    st().openSave(id);
    st().allerAuNiveau(n);
    expect(plan() === enregistre).toBe(true);
    st().setAllRoomHeights(2.5);
    expect(hauteurs()).toEqual(avant);
  });

  it('muret, garde-corps, mur plus bas et faux plafond choisis : ils restent, et l’app dit le faux plafond', () => {
    st().setAllRoomHeights(2.5);
    const n = st().niveauCourant;
    const pieces = piecesIci();
    const murs = st().walls.filter((w) => w.type === 'wall' && niveauDe(w) === n && segLength(w) > 0.3);
    const h = hasard(nom.length);
    const pris = [...murs].sort(() => h() - 0.5).slice(0, 3);
    const choisis: [WallSeg, number][] = [[pris[0], 1.1], [pris[1], 2.3], [pris[2], 1]];
    for (const [w, haut] of choisis) st().setWallHeight(w.id, haut);
    useScanStore.setState({ walls: st().walls.map((w) => (w.id === pris[2].id ? { ...w, nature: 'gardecorps' as const } : w)) });
    // Un faux plafond, là où il y a une autre pièce pour qu'il en soit un.
    const basse = pieces.length > 1 ? [...pieces].sort((p, q) => (p.wallIds?.length ?? 0) - (q.wallIds?.length ?? 0))[0] : null;
    if (basse) st().setRoomHeight(basse.id, 2.25);
    const tel = plan();
    const avant = st();
    const gardees = st().setAllRoomHeights(2.6);
    const ici = (id: string) => st().walls.find((w) => w.id === id)!;
    expect(ici(pris[0].id).height).toBeCloseTo(1.1, 9);
    expect(ici(pris[2].id).height).toBeCloseTo(1, 9);
    if (!basse?.wallIds?.includes(pris[1].id)) expect(ici(pris[1].id).height).toBeCloseTo(2.3, 9);
    if (basse) {
      expect([...gardees]).toEqual([[basse.id, 2.25]]);
      expect(hDe(basse.id)).toBeCloseTo(2.25, 9);
      expect(motDuPlafond(avant, st(), gardees)).toContain(`${basse.name || 'Une pièce'} à 2,25`);
    }
    for (const p of roomParts(st().walls, st().rooms).filter((x) => x.roomId !== basse?.id && pieces.some((r) => r.id === x.roomId))) expect(hauteurDeLaPiece(p)).toBeCloseTo(2.6, 6);
    const ceux = st().walls.filter((w) => niveauDe(w) === n && !estGardeCorps(w) && !choisis.some(([c]) => c.id === w.id) && !basse?.wallIds?.includes(w.id));
    expect(ceux.every((w) => Math.abs(w.height - 2.6) < 1e-9)).toBe(true);
    expect(ici(pris[0].id).yCenter - ici(pris[0].id).height / 2).toBeCloseTo(pris[0].yCenter - pris[0].height / 2, 9);
    // D'un appui, le faux plafond monte aussi ; les murets, non.
    if (basse) {
      expect(st().setAllRoomHeights(2.6, true).size).toBe(0);
      expect(hDe(basse.id)).toBeCloseTo(2.6, 9);
      expect(ici(pris[0].id).height).toBeCloseTo(1.1, 9);
      st().undo();
    }
    st().undo();
    expect(plan() === tel).toBe(true);
    // Les autres étages n'ont rien vu.
    expect(st().walls.filter((w) => niveauDe(w) !== n)).toEqual(avant.walls.filter((w) => niveauDe(w) !== n));
  });
});

describe('le détail', () => {
  const fenetre = () => st().openings.find((o) => o.type === 'window')!;
  const porte = () => st().openings.find((o) => o.type === 'door')!;
  const bas = (o: WallSeg) => o.yCenter - o.height / 2;
  beforeEach(() => PRETS.exemple());

  it('la fenêtre descend avant de se raccourcir, jamais sous 90 cm', () => {
    st().setAllRoomHeights(2.1);
    for (const o of st().openings.filter((x) => x.type === 'window' && x.avantLePlafond)) {
      expect(bas(o)).toBeGreaterThanOrEqual(Math.min(0.9, o.avantLePlafond!.bas) - 1e-9);
      if (bas(o) > 0.9 + 1e-6) expect(o.height).toBeCloseTo(o.avantLePlafond!.h, 9);
    }
  });

  it('réglée à la main entre-temps, elle garde ce qu’on a réglé', () => {
    const { id } = fenetre();
    st().setAllRoomHeights(1.9);
    const o = st().openings.find((x) => x.id === id)!;
    expect(o.avantLePlafond).toBeDefined();
    useScanStore.setState({ openings: st().openings.map((x) => (x.id === id ? { ...x, height: 0.6, yCenter: bas(x) + 0.3 } : x)) });
    st().setAllRoomHeights(2.5);
    expect(st().openings.find((x) => x.id === id)!.height).toBeCloseTo(0.6, 9);
  });

  it('un seul mot dit ce qui a cédé, et rien quand rien n’a cédé', () => {
    const avant = st();
    st().setAllRoomHeights(2.45);
    const rien = st();
    expect(motDuPlafond(avant, rien)).toBeNull();
    st().setAllRoomHeights(1.9);
    expect(motDuPlafond(rien, st())).toMatch(/fenêtre.*porte.* sous le plafond\.$/);
    const la = st();
    st().setAllRoomHeights(2.5);
    expect(motDuPlafond(la, st())).toBeNull();
    expect(porte().height).toBeCloseTo(avant.openings.find((o) => o.id === porte().id)!.height, 9);
  });

  it('le plafond que le LiDAR a lu ne contredit pas celui qu’on tape', () => {
    const r = piecesIci()[0];
    const lu = { hMin: 2.5, hMax: 2.5, hMoy: 2.5, couverture: 1, rampant: false };
    useScanStore.setState({ rooms: st().rooms.map((x) => (x.id === r.id ? { ...x, releve: { plafond: lu as never } } : x)) });
    st().setRoomHeight(r.id, 2.3);
    expect(hDe(r.id)).toBeCloseTo(2.3, 9);
    st().setAllRoomHeights(2.7, true);
    expect(hDe(r.id)).toBeCloseTo(2.7, 9);
  });

  it('un mur relevé à quelques centimètres près suit ; un muret relevé, non', () => {
    const [a, b] = st().walls.filter((w) => w.type === 'wall');
    const murs = st().walls.map((w) => (w === a ? { ...w, height: w.height - 0.06 } : w === b ? { ...w, height: 1.2 } : w));
    expect(resteASaHauteur(murs.find((w) => w.id === a.id)!, murs, st().rooms)).toBe(false);
    expect(resteASaHauteur(murs.find((w) => w.id === b.id)!, murs, st().rooms)).toBe(true);
  });
});
