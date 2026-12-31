/**
 * CE QU'UN GESTE LAISSE DERRIÈRE LUI — les suites les plus courtes trouvées
 * par le tirage au sort (`hasarddesactions`), une épreuve par défaut :
 *   1. un coin tiré sur un autre ne laisse ni mur nul, ni mur en double ;
 *   2. une porte au bout de son mur ne part pas avec le mur d'à côté ;
 *   3. une cloison presque alignée ne file pas à quinze mètres ;
 *   4. retailler une pièce ne touche pas l'étage du dessus ;
 *   5. rouvrir un plan rend exactement ce qu'on a laissé ;
 *   6. un plan sans pièce fermée n'en reçoit pas une sans nom ;
 *   7. « Annuler » défait toujours quelque chose ;
 *   8. une pièce retirée ou copiée ne laisse pas de menuiserie dans le vide.
 */
const mockDisque = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => void mockDisque.set(k, v)),
  removeItem: jest.fn(async (k: string) => void mockDisque.delete(k)),
}));
import { interiorSide, pieceDuCote, wallFace } from '../src/geometry/electrical';
import { cadreDuTrace, niveauDe, pointOnSeg, roomParts, segLength, wallQuads, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { lireLeGeste } from '../src/geometry/traceMurs';
import { mursConfondus } from '../src/geometry/apresLeGeste';

const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number, plus: Partial<WallSeg> = {}): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, ...plus,
});

/** Salon et chambre de part et d'autre d'un refend, avec une porte et une fenêtre ; et le même étage au-dessus. */
function maison(etages = 1) {
  st().reset();
  const walls: WallSeg[] = [];
  const openings: WallSeg[] = [];
  const rooms: unknown[] = [];
  for (let n = 0; n < etages; n++) {
    const p = n ? 'h' : '';
    const plus = n ? { niveau: n } : {};
    walls.push(
      mur(`${p}no`, 0, 0, 5, 0, plus), mur(`${p}ne`, 5, 0, 8, 0, plus), mur(`${p}e`, 8, 0, 8, 4.2, plus),
      mur(`${p}se`, 8, 4.2, 5, 4.2, plus), mur(`${p}so`, 5, 4.2, 0, 4.2, plus), mur(`${p}o`, 0, 4.2, 0, 0, plus),
      mur(`${p}refend`, 5, 0, 5, 4.2, { deuxFaces: true, ...plus }),
    );
    rooms.push(
      { id: `${p}room-1`, name: `Salon ${p}`, wallIds: ['no', 'refend', 'so', 'o'].map((x) => p + x), floor: null, ...plus },
      { id: `${p}room-2`, name: `Chambre ${p}`, wallIds: ['ne', 'e', 'se', 'refend'].map((x) => p + x), floor: null, ...plus },
    );
    openings.push(
      { ...mur(`${p}porte`, 5, 1, 5, 1.83, { height: 2.04, yCenter: 1.02 }), type: 'door', ...plus },
      { ...mur(`${p}fenetre`, 1.5, 0, 2.9, 0, { height: 1.2, yCenter: 1.55 }), type: 'window', ...plus },
    );
  }
  useScanStore.setState({ screen: 'result', dirty: true, walls, openings, rooms: rooms as never });
}

const murNul = () => st().walls.filter((w) => segLength(w) < 0.005).map((w) => w.id);
const doubles = () => {
  const vus = new Map<string, string>();
  const out: string[] = [];
  for (const w of st().walls) {
    const cle = [w.a, w.b].map((q) => `${Math.round(q.x * 100)},${Math.round(q.z * 100)}`).sort().join('|') + niveauDe(w);
    if (vus.has(cle)) out.push(`${vus.get(cle)}=${w.id}`);
    vus.set(cle, w.id);
  }
  return out;
};
/** Les menuiseries dont un bout ou le milieu n'est dans aucun mur. */
const dansLeVide = () =>
  st().openings
    .filter((o) =>
      [o.a, o.b, { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }].some(
        (p: Pt) => !st().walls.some((w) => niveauDe(w) === niveauDe(o) && pointOnSeg(p, w.a, w.b).dist < 0.12),
      ),
    )
    .map((o) => o.id);
const geometrie = () => JSON.stringify([st().walls, st().openings, st().objects, st().rooms, st().fixtures, st().ceiling]);

describe('ce qu’un geste laisse derrière lui', () => {
  it('un coin tiré sur le coin voisin : le mur écrasé s’en va, et ce qui reste n’est pas en double', () => {
    maison();
    st().poserLeCoin('refend', 'b', { x: 8, z: 4.2 });
    expect({ nuls: murNul(), doubles: doubles() }).toEqual({ nuls: [], doubles: [] });
    // Les pièces ne citent que des murs qui existent.
    const ids = new Set(st().walls.map((w) => w.id));
    expect(st().rooms.flatMap((r) => r.wallIds ?? []).filter((id) => !ids.has(id))).toEqual([]);
    expect(dansLeVide()).toEqual([]);
    st().undo();
    expect(st().walls).toHaveLength(7);
  });

  it('deux murs posés l’un sur l’autre n’en font plus qu’un, avec ce que portaient les deux', () => {
    st().ouvrirExemple();
    const prises = st().fixtures.length;
    st().poserLeCoin('refend', 'b', { x: 2.62, z: 4.2 });
    expect({ nuls: murNul(), doubles: doubles() }).toEqual({ nuls: [], doubles: [] });
    const ids = new Set(st().walls.map((w) => w.id));
    expect(st().fixtures.filter((f) => !ids.has(f.wallId))).toEqual([]);
    expect(st().fixtures.length).toBe(prises);
  });

  it('la porte posée au bout de son mur reste dans son mur quand on tourne celui d’à côté', () => {
    maison();
    // Contre l'angle : son milieu passe à moins de quarante centimètres du mur du salon.
    st().coterOuverture('porte', { largeur: 0.63, hauteur: 2.04, allege: 0, depuis: 3.57 } as never);
    st().setWallLength('so', 4, { auNu: false } as never);
    st().setWallAngle('so', 200);
    expect(dansLeVide()).toEqual([]);
  });

  it('une cloison à six degrés de l’alignement suit le mur, sans filer hors de la maison', () => {
    st().ouvrirExemple();
    st().poserLeCoin('nord', 'b', { x: 5.418, z: -0.402 });
    st().setWallLength('nord', 3.35, { auNu: false } as never);
    const z = st().walls.flatMap((w) => [w.a.z, w.b.z]);
    expect(Math.min(...z)).toBeGreaterThan(-3);
  });

  it('coter une cloison en biais n’ouvre pas les coins du refend qu’elle pousse', () => {
    st().ouvrirExemple();
    st().poserLeCoin('refend', 'a', { x: 8, z: 0 });
    const exactes = () => roomParts(st().walls, st().rooms).filter((p) => p.surface?.exact).map((p) => p.roomId);
    const avant = exactes();
    st().setWallLength('refend', 4.65, { auNu: false } as never);
    expect(exactes()).toEqual(avant);
  });

  it('un mur entraîné par son voisin garde sa fenêtre', () => {
    // Le mur nord finit sur un pan coupé : poussé, il raccourcit sous sa fenêtre.
    maison();
    useScanStore.setState({
      walls: st()
        .walls.map((w) => (w.id === 'no' ? { ...w, a: { x: 1.2, z: 0 } } : w.id === 'o' ? { ...w, b: { x: 0, z: 0.9 } } : w))
        .concat(mur('pan', 0, 0.9, 1.2, 0)),
      rooms: st().rooms.map((r) => (r.id === 'room-1' ? { ...r, wallIds: [...r.wallIds!, 'pan'] } : r)),
    });
    st().moveWall('no', 0, -0.6, false);
    expect(dansLeVide()).toEqual([]);
  });

  it('retailler une pièce du bas ne touche pas celle du dessus', () => {
    maison(2);
    const haut = JSON.stringify(st().walls.filter((w) => niveauDe(w) === 1));
    st().resizeRoom('room-1', 4, 3.5);
    expect(roomParts(st().walls, st().rooms).find((p) => p.roomId === 'room-1')?.surface?.area).toBeLessThan(17);
    expect(JSON.stringify(st().walls.filter((w) => niveauDe(w) === 1))).toBe(haut);
  });
});

describe('rouvrir rend ce qu’on a laissé', () => {
  it('une porte serrée contre l’angle et un meuble contre un autre ne bougent pas', () => {
    st().ouvrirExemple();
    st().moveWall('refend#1', 0.4, 0, false);
    const [a, b] = st().objects.filter((o) => o.roomId === st().objects[0].roomId);
    // Une armoire poussée exprès à moitié sur sa voisine.
    st().setObjectCenter(b.id, a.transform[12] + 0.1, a.transform[14] + 0.1, true);
    st().commitCurrent();
    const laisse = geometrie();
    const id = st().currentSaveId!;
    st().openSave(id);
    expect(geometrie()).toBe(laisse);
  });

  it('des murs tracés sans pièce ne reçoivent pas une pièce sans nom', () => {
    st().commencerAuClavier();
    st().addWallBetween({ x: 0, z: 0 }, { x: 4, z: 0 });
    st().commitCurrent();
    expect(st().rooms).toEqual([]);
    st().openSave(st().currentSaveId!);
    expect(st().rooms).toEqual([]);
  });
});

describe('« Annuler » défait toujours quelque chose', () => {
  it('redresser un plan déjà droit ne laisse ni point de reprise, ni « à enregistrer »', () => {
    maison();
    st().straightenPlan();
    useScanStore.setState({ dirty: true });
    st().commitCurrent();
    st().setWallHeight('no', 2.8);
    const avant = st().dirty;
    st().commitCurrent();
    expect(avant).toBe(true);
    st().straightenPlan();
    st().redetectRooms();
    expect(st().dirty).toBe(false);
    st().undo();
    expect(st().walls.find((w) => w.id === 'no')!.height).toBe(2.5);
  });

  it('un geste continu revenu à son départ ne demande pas un « Annuler » de plus', () => {
    maison();
    const sur = { ...st().openings[1] };
    st().setWallHeight('e', 2.9);
    st().resizeOpening('fenetre', segLength(sur), sur.height);
    st().undo();
    expect(st().walls.find((w) => w.id === 'e')!.height).toBe(2.5);
    expect(st().canUndo).toBe(false);
  });
});

describe('un meuble ramené où il était', () => {
  it('ne laisse ni « à enregistrer », ni « Annuler » allumé', () => {
    st().ouvrirExemple();
    const o = st().objects.find((x) => /tableRepas/.test(x.id))!;
    st().setObjectCenter(o.id, o.transform[12], o.transform[14], true);
    st().rangerMeuble(o.id, o.transform[12], o.transform[14]);
    expect({ sale: st().dirty, annuler: st().canUndo }).toEqual({ sale: false, annuler: false });
  });

  it('« Pivoter » un tour complet non plus', () => {
    st().ouvrirExemple();
    const o = st().objects.find((x) => /tableRepas/.test(x.id))!;
    for (let i = 0; i < 4; i++) st().rotateObject(o.id);
    expect({ sale: st().dirty, annuler: st().canUndo }).toEqual({ sale: false, annuler: false });
  });

  it('et « Murs droits » sur un plan déjà droit ne laisse pas un « Annuler » vide', () => {
    st().ouvrirExemple();
    st().straightenPlan();
    expect({ sale: st().dirty, annuler: st().canUndo }).toEqual({ sale: false, annuler: false });
  });
});

describe('retirer, copier, couper', () => {
  it('la fenêtre d’une pièce retirée part avec elle, même près du refend de la voisine', () => {
    maison();
    st().coterOuverture('fenetre', { largeur: 0.8, hauteur: 1.2, allege: 0.95, depuis: 4.1 } as never);
    st().removeRoom('room-1');
    expect(dansLeVide()).toEqual([]);
    expect(st().openings.map((o) => o.id)).toEqual(['porte']);
  });

  it('la copie d’une pièce n’emporte ni la porte d’à côté, ni celles de l’étage', () => {
    maison(2);
    // La fenêtre du salon, tout près de la chambre.
    st().coterOuverture('fenetre', { largeur: 0.8, hauteur: 1.2, allege: 0.95, depuis: 4.1 } as never);
    st().duplicateRoom('room-2');
    expect(dansLeVide()).toEqual([]);
    expect(st().openings).toHaveLength(5);
  });

  it('« Scinder » un placard deux fois ne pose pas deux cloisons au même endroit', () => {
    st().commencerAuClavier();
    st().addRoomLibre(1, 0.9, 'WC', { auNu: true });
    const id = st().rooms[0].id;
    st().splitRoom(id);
    st().splitRoom(id);
    expect(doubles()).toEqual([]);
  });

  it('un meuble lâché dehors appartient à la pièce où les murs le ramènent', () => {
    st().commencerAuClavier();
    st().poserLeTrace(
      [{ x: 0, z: 0 }, { x: 6, z: 0 }, { x: 6, z: 2.5 }, { x: 3, z: 2.5 }, { x: 3, z: 5 }, { x: 0, z: 5 }],
      { ferme: true },
    );
    st().addObject({ key: 'lit180', label: 'Grand lit 180', category: 'bed', w: 1.86, d: 2.09, h: 1 } as never, 9, 9, false);
    const o = st().objects[0];
    // Sans pièce, à cheval sur le mur, dans le creux du L.
    const t = [...o.transform];
    t[12] = 3.07;
    t[14] = 5.07;
    useScanStore.setState({ objects: [{ ...o, transform: t, roomId: undefined }] });
    st().rangerMeuble(o.id, 3.07, 5.07);
    expect(st().objects[0].transform[12]).toBeLessThan(3);
    expect(st().objects[0].roomId).toBe(st().rooms[0].id);
  });

  /** Un WC de 1,14 × 1,04 : ses murs passent par x = 0 et z = 1,04. */
  const petitWC = () => {
    st().commencerAuClavier();
    st().poserLeTrace([{ x: 0, z: 0 }, { x: 1.14, z: 0 }, { x: 1.14, z: 1.04 }, { x: 0, z: 1.04 }], { ferme: true, accroche: true });
  };

  it('tracer le long d’un mur déjà là n’en pose pas un second dessus', () => {
    petitWC();
    st().poserLeTrace([{ x: 1.14, z: 1.04 }, { x: 0, z: 1.04 }, { x: 0, z: 0.237 }], { ferme: false, epaisseur: 0.07, accroche: true });
    expect(st().walls).toHaveLength(4);
  });

  it('un bout de trait de trois centimètres contre un mur ne laisse pas de mur sans longueur', () => {
    petitWC();
    st().poserLeTrace([{ x: 0, z: 0.927 }, { x: 0.035, z: 0.927 }, { x: 0.035, z: 7.3 }], { ferme: false, accroche: true });
    expect(st().walls.filter((x) => segLength(x) < 0.02)).toEqual([]);
    expect(st().walls).toHaveLength(5);
  });

  it('la pièce qui s’en va avec son mur ne garde pas ses meubles à son nom', () => {
    st().commencerAuClavier();
    st().addRoomLibre(2, 2, 'WC', { auNu: true });
    st().addObject({ key: 'wc', label: 'WC', category: 'toilet', w: 0.4, d: 0.7, h: 0.8 } as never, 0, 0, false);
    for (const w of [...st().walls].slice(0, 3)) st().removeWall(w.id);
    const la = new Set(st().rooms.map((r) => r.id));
    expect(la.size).toBe(0);
    expect(st().objects).toHaveLength(1);
    expect(st().objects.filter((o) => o.roomId && !la.has(o.roomId))).toEqual([]);
  });

  it('trois murs réunis en un : la pièce compte sur celui qui reste', () => {
    const m = (id: string, x: number): WallSeg => ({ id, type: 'wall', a: { x: 0, z: 0 }, b: { x, z: 0 }, height: 2.5, yCenter: 1.25 }) as WallSeg;
    const { remplaces } = mursConfondus([m('a', 3), m('b', 4), m('c', 5)], [m('a', 5), m('b', 5), m('c', 5)]);
    for (const reste of remplaces.values()) expect(remplaces.has(reste)).toBe(false);
    expect(remplaces.size).toBe(2);
  });
});

describe('ce que le juge de la stabilité a trouvé', () => {
  const poser = (walls: WallSeg[], openings: WallSeg[], rooms: unknown[], objects: unknown[] = []) => {
    st().reset();
    useScanStore.setState({ screen: 'result', dirty: true, walls, openings, rooms: rooms as never, objects: objects as never });
  };
  const porte = (id: string, ax: number, az: number, bx: number, bz: number) =>
    ({ ...mur(id, ax, az, bx, bz, { height: 2.04, yCenter: 1.02 }), type: 'door' }) as WallSeg;
  const meuble = (id: string, x: number, z: number) => ({
    id, category: 'table', modele: 'tableRepas', width: 0.5, depth: 0.5, height: 0.7, roomId: 'room-1',
    transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0.35, z, 1],
  });
  const ou = () => st().objects.map((o) => [o.id, o.transform[12].toFixed(3), o.transform[14].toFixed(3)].join(' '));
  const aire = (id: string) => roomParts(st().walls, st().rooms).find((r) => r.roomId === id)?.surface;

  it('« Répartir » avec un premier meuble bloqué s’annule seul, sans emporter le geste d’avant', () => {
    poser(
      [mur('n', 0, 0, 8, 0), mur('e', 8, 0, 8, 6), mur('s', 8, 6, 3, 6), mur('r1', 3, 6, 3, 3), mur('r2', 3, 3, 0, 3), mur('o', 0, 3, 0, 0)],
      [],
      [{ id: 'room-1', name: 'Salon', wallIds: ['n', 'e', 's', 'r1', 'r2', 'o'], floor: null }],
      [meuble('b', 3.25, 4.5), meuble('c', 5, 1), meuble('d', 7.6, 2), meuble('a', 0.6, 1)],
    );
    st().addNote('à voir', { x: 7, z: 5 });
    const avant = ou();
    st().repartirMeubles(['a', 'b', 'c', 'd'], 'horizontal' as never, 0);
    expect(ou()).not.toEqual(avant);
    st().undo();
    expect(ou()).toEqual(avant);
    expect(st().notes).toHaveLength(1);
  });

  it('le refend tiré sur l’angle garde la fenêtre de la façade', () => {
    maison();
    const f = { ...mur('fb', 5.8, 0, 7.2, 0, { height: 1.2, yCenter: 1.55 }), type: 'window' } as WallSeg;
    useScanStore.setState({ openings: [...st().openings, f] });
    st().poserLeCoin('refend', 'a', { x: 8, z: 0 });
    const reste = st().openings.find((o) => o.id === 'fb');
    expect(reste && [reste.a.x, reste.b.x]).toEqual([5.8, 7.2]);
    expect(dansLeVide()).toEqual([]);
  });

  it.each([5, 12, 16, 20, 30, 45])('une cote tapée au coin d’une cloison en biais de %i° tombe juste', (deg) => {
    const d = 4 * Math.tan((deg * Math.PI) / 180);
    poser(
      [
        mur('no', 0, 0, 4, 0), mur('ne', 4, 0, 9, 0), mur('e', 9, 0, 9, 8), mur('s', 9, 8, 4 + d, 8), mur('so', 4 + d, 8, 0, 8),
        mur('o', 0, 8, 0, 4), mur('o2', 0, 4, 0, 0), mur('c1', 4, 0, 4, 4), mur('c2', 4, 4, 4 + d, 8), mur('ref', 0, 4, 4, 4),
      ],
      [porte('p', 4, 2.9, 4, 3.73)],
      [
        { id: 'A', name: 'A', wallIds: ['no', 'c1', 'ref', 'o2'], floor: null },
        { id: 'B', name: 'B', wallIds: ['ref', 'c2', 'so', 'o'], floor: null },
        { id: 'C', name: 'C', wallIds: ['ne', 'e', 's', 'c2', 'c1'], floor: null },
      ],
    );
    st().setWallLength('ref', 3.5);
    const w = st().walls.find((x) => x.id === 'ref')!;
    expect(segLength(w)).toBeCloseTo(3.5, 3);
    expect(w.a.z).toBeCloseTo(w.b.z, 6);
    expect(aire('A')?.area).toBeCloseTo(14, 2);
    expect(aire('A')?.exact).toBe(true);
    expect(segLength(st().openings[0])).toBeCloseTo(0.83, 3);
  });

  it('« Revenir à la version enregistrée » remet les meubles où ils étaient', () => {
    maison();
    useScanStore.setState({ objects: [meuble('t', 2, 2), meuble('c', 2.2, 2.1)] as never });
    st().commitCurrent();
    const avant = ou();
    st().addNote('en trop', { x: 1, z: 1 });
    st().revertCurrent();
    expect(ou()).toEqual(avant);
    expect(st().notes).toEqual([]);
  });

  it.each([0.12, 0.2, 0.3])('un mur relevé deux fois, à %f m : en retirer un laisse la porte dans l’autre', (e) => {
    poser([mur('mA', 4, 0, 4, 4), mur('mB', 4 + e, 0, 4 + e, 4)], [porte('p', 4, 1, 4, 1.83)], []);
    st().removeWall('mA');
    expect(st().openings).toHaveLength(1);
    expect(dansLeVide()).toEqual([]);
  });

  it('un muret retracé d’un bout à l’autre devient un mur, et s’annule', () => {
    maison();
    useScanStore.setState({ walls: [...st().walls, mur('muret', 2, 0, 2, 4.2, { height: 1.1, yCenter: 0.55 })] });
    const n = st().walls.length;
    st().addWallBetween({ x: 2, z: 0 }, { x: 2, z: 4.2 });
    expect([st().walls.length, st().walls.find((w) => w.id === 'muret')?.height]).toEqual([n, 2.5]);
    st().undo();
    expect(st().walls.find((w) => w.id === 'muret')?.height).toBe(1.1);
  });

  it('retracer la cloison entre deux pièces réunies les sépare', () => {
    maison();
    st().mergeRooms('room-1', 'room-2');
    expect(st().rooms).toHaveLength(1);
    st().addWallBetween({ x: 5, z: 0 }, { x: 5, z: 4.2 });
    expect(st().rooms).toHaveLength(2);
    st().undo();
    expect(st().rooms).toHaveLength(1);
  });

  it('une pièce tracée contre un mur équipé : la prise reste où elle est', () => {
    maison();
    useScanStore.setState({ fixtures: [{ id: 'pr', wallId: 'e', side: 1, along: 3.8, height: 0.25, kind: 'prise' }] as never });
    const place = () => {
      const f = st().fixtures[0];
      const w = st().walls.find((x) => x.id === f.wallId)!;
      const k = f.along / segLength(w);
      return { x: w.a.x + (w.b.x - w.a.x) * k, z: w.a.z + (w.b.z - w.a.z) * k, dedans: f.along <= segLength(w) + 1e-6 };
    };
    st().poserLeTrace([{ x: 8, z: 0 }, { x: 11, z: 0 }, { x: 11, z: 2 }, { x: 8, z: 2 }], { ferme: true, accroche: true });
    const p = place();
    expect([p.x.toFixed(2), p.z.toFixed(2), p.dedans]).toEqual(['8.00', '3.80', true]);
  });

  it('tracer une pièce en bas ne fait pas descendre les prises de l’étage', () => {
    maison(2);
    const prise = (id: string, wallId: string) => ({ id, wallId, side: 1, along: 2, height: 0.25, kind: 'prise' });
    const photo = { id: 'ph', wallId: 'he', along: 1, side: 1, height: 1.2, path: 'x.jpg' };
    useScanStore.setState({ fixtures: [prise('bas', 'e'), prise('haut', 'he'), prise('haut2', 'hno')] as never, photos: [photo] as never });
    st().poserLeTrace([{ x: 8, z: 0 }, { x: 11, z: 0 }, { x: 11, z: 3 }, { x: 8, z: 3 }], { ferme: true, accroche: true });
    const etage = (wallId: string) => niveauDe(st().walls.find((w) => w.id === wallId)!);
    expect(st().fixtures.map((f) => [f.id, etage(f.wallId)])).toEqual([['bas', 0], ['haut', 1], ['haut2', 1]]);
    expect(st().photos.map((f) => etage(f.wallId))).toEqual([1]);
  });

  it.each([12, 16, 20, 30, 45])('pousser une cloison en biais de %i° ne penche pas la cloison droite d’à côté', (deg) => {
    const d = 4 * Math.tan((deg * Math.PI) / 180);
    poser(
      [
        mur('no', 0, 0, 4, 0), mur('ne', 4, 0, 9, 0), mur('e', 9, 0, 9, 8), mur('s', 9, 8, 4 + d, 8), mur('so', 4 + d, 8, 0, 8),
        mur('o', 0, 8, 0, 4), mur('o2', 0, 4, 0, 0), mur('c1', 4, 0, 4, 4), mur('c2', 4, 4, 4 + d, 8), mur('ref', 0, 4, 4, 4),
      ],
      [porte('p', 4, 1, 4, 1.83)],
      [
        { id: 'A', name: 'A', wallIds: ['no', 'c1', 'ref', 'o2'], floor: null },
        { id: 'B', name: 'B', wallIds: ['ref', 'c2', 'so', 'o'], floor: null },
        { id: 'C', name: 'C', wallIds: ['ne', 'e', 's', 'c2', 'c1'], floor: null },
      ],
    );
    st().moveWall('c2', 0.2, 0, false);
    const c1 = st().walls.find((w) => w.id === 'c1')!;
    expect(c1.b.x - c1.a.x).toBeCloseTo(0, 6);
    expect(aire('A')?.area).toBeCloseTo(16, 2);
    for (const id of ['A', 'B', 'C']) expect([id, aire(id)?.exact]).toEqual([id, true]);
  });

  it('retirer le devant d’une gaine ne pose pas sa trappe dans la façade', () => {
    poser(
      [mur('n', 0, 0, 8, 0), mur('g1', 2, 0, 2, 0.3), mur('devant', 2, 0.3, 3.5, 0.3), mur('g2', 3.5, 0.3, 3.5, 0)],
      [porte('trappe', 2.4, 0.3, 3, 0.3)],
      [],
    );
    st().removeWall('devant');
    expect(st().openings).toEqual([]);
  });

  it('un bout de trait sur la cloison de deux pièces réunies ne les sépare pas', () => {
    maison();
    st().mergeRooms('room-1', 'room-2');
    const murs = geometrie();
    st().addWallBetween({ x: 5, z: 1 }, { x: 5, z: 1.6 });
    expect(geometrie()).toBe(murs);
  });

  it('une prise posée pile où l’on coupe son mur reste sur ce mur', () => {
    maison();
    useScanStore.setState({ fixtures: [{ id: 'p', wallId: 'e', side: 1, along: 2, height: 0.25, kind: 'prise' }] as never });
    const e = st().walls.find((w) => w.id === 'e')!;
    const L = Math.hypot(e.b.x - e.a.x, e.b.z - e.a.z);
    const u = { x: (e.b.x - e.a.x) / L, z: (e.b.z - e.a.z) / L };
    const y = e.a.z + u.z * 2;
    st().poserLeTrace([{ x: e.a.x, z: y }, { x: e.a.x + 3, z: y }, { x: e.a.x + 3, z: y + u.z * 2 }, { x: e.a.x, z: y + u.z * 2 }], { ferme: true, accroche: true });
    const w = st().walls.find((m) => m.id === st().fixtures[0].wallId)!;
    expect(Math.abs(w.b.x - w.a.x)).toBeLessThan(1e-6);
  });

  it('au doigt, la cloison de deux pièces réunies se retrace d’un bout à l’autre, pas à moitié', () => {
    maison();
    st().mergeRooms('room-1', 'room-2');
    const c = st().walls.find((w) => w.nonSeparateur)!;
    const milieu = { x: (c.a.x + c.b.x) / 2, z: (c.a.z + c.b.z) / 2 };
    const geste = (de: Pt, a: Pt) =>
      lireLeGeste({ pose: de, doigt: a, tire: true, coins: [], walls: st().walls, parMetre: 55, aimant: true, cadre: 0 });
    expect(geste(c.a, milieu).rien).toBe(true);
    const lu = geste(c.a, c.b);
    expect(lu.rien).toBe(false);
    st().poserLeTrace([lu.origine!, lu.visee.p], { ferme: false, accroche: true });
    expect(st().walls.some((w) => w.nonSeparateur)).toBe(false);
    expect(roomParts(st().walls, st().rooms)).toHaveLength(2);
  });

  it('la cloison dessinée avant le tour : la façade s’arrête à sa face, comme dessinée après', () => {
    const tour = [{ x: 0, z: 0 }, { x: 5, z: 0 }, { x: 5, z: 8 }, { x: 0, z: 8 }];
    const refend = [{ x: 0, z: 4 }, { x: 5, z: 4 }];
    const faces = (cloisonDabord: boolean) => {
      st().reset();
      st().commencerAuClavier();
      if (cloisonDabord) st().poserLeTrace(refend, { ferme: false, accroche: false });
      st().poserLeTrace(tour, { ferme: true, accroche: false });
      if (!cloisonDabord) {
        const [g, d] = [-0.07, 5.07];
        st().poserLeTrace([{ x: g, z: 4 }, { x: d, z: 4 }], { ferme: false, accroche: true });
      }
      const { walls, rooms } = st();
      const quads = wallQuads(walls);
      return walls.map((w) => Math.round(wallFace(w, quads.get(w.id), interiorSide(w, walls, rooms)).len * 1000) / 1000).sort();
    };
    expect(faces(true)).toEqual(faces(false));
    expect(faces(true)).toContain(3.93);
  });

  it('dans un U, le mur de la cour se regarde depuis sa pièce', () => {
    st().reset();
    st().commencerAuClavier();
    st().poserLeTrace(
      [{ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 2, z: 4 }, { x: 4, z: 4 }, { x: 4, z: 0 }, { x: 6, z: 0 }, { x: 6, z: 8 }, { x: 0, z: 8 }],
      { ferme: true, accroche: false },
    );
    const { walls, rooms } = st();
    for (const w of walls) {
      const s = interiorSide(w, walls, rooms);
      expect([w.id.slice(-1), pieceDuCote(w, s, walls, rooms)]).toEqual([w.id.slice(-1), rooms[0].id]);
    }
  });

  it('le meuble posé hors des pièces suit son étage, et la pièce qui grandit jusqu’à lui le prend', () => {
    st().reset();
    st().commencerAuClavier();
    st().poserLeTrace([{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 3 }, { x: 0, z: 3 }], { ferme: true, accroche: false });
    const T = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 5, 0.4, 1.5, 1];
    const dehors = { id: 'm', category: 'table', width: 0.8, depth: 0.8, height: 0.75, transform: T };
    const ou = () => [st().objects[0].transform[12], st().objects[0].transform[14]];
    const coin = () => st().walls[0].a;
    useScanStore.setState({ objects: [dehors] as never });
    const ecart = [ou()[0] - coin().x, ou()[1] - coin().z];
    st().recalerNiveau(0, 1, 2);
    expect([ou()[0] - coin().x, ou()[1] - coin().z]).toEqual(ecart);
    st().tournerNiveau(0, Math.PI / 2);
    expect(Math.hypot(ou()[0] - coin().x, ou()[1] - coin().z)).toBeCloseTo(Math.hypot(...ecart), 6);
    st().tournerNiveau(0, -Math.PI / 2);
    st().resizeRoom(st().rooms[0].id, 7, 3);
    expect(st().objects[0].roomId).toBe(st().rooms[0].id);
  });

  /** Un contour en L tracé par-dessus la cloison qui le coupe en deux. */
  const contourEnL = [{ x: 0, z: 0 }, { x: 3, z: 0 }, { x: 3, z: 3 }, { x: 5, z: 3 }, { x: 5, z: 7 }, { x: 0, z: 7 }];
  const enLCloisonDabord = () => {
    st().reset();
    st().commencerAuClavier();
    st().poserLeTrace([{ x: 0, z: 3 }, { x: 3, z: 3 }], { ferme: false, accroche: false });
    st().poserLeTrace(contourEnL, { ferme: true, accroche: false });
  };

  it('le contour en L tracé après sa cloison : deux pièces, deux numéros', () => {
    enLCloisonDabord();
    const ids = st().rooms.map((r) => r.id);
    expect(ids.length).toBe(2);
    expect(new Set(ids).size).toBe(2);
    st().removeRoom(ids[0]);
    expect(st().rooms.map((r) => r.id)).toEqual([ids[1]]);
  });

  it('un plan enregistré avec deux fois le même numéro se répare à l’ouverture', () => {
    enLCloisonDabord();
    const [une, autre] = st().rooms;
    const la = roomParts(st().walls, st().rooms).find((p) => p.roomId === autre.id)!.labelAt;
    useScanStore.setState({
      rooms: [une, { ...autre, id: une.id }],
      objects: [{ id: 'm', category: 'table', width: 0.8, depth: 0.8, height: 0.75, roomId: une.id, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, la.x, 0.4, la.z, 1] }] as never,
    });
    st().saveAsCopy('Doublon');
    const garde = st().saves.find((x) => x.name === 'Doublon')!;
    st().reset();
    st().openSave(garde.id);
    const ids = st().rooms.map((r) => r.id);
    expect(ids.length).toBe(2);
    expect(new Set(ids).size).toBe(2);
    expect(st().objects[0].roomId).toBe(ids[1]);
  });

  it('une cloison en biais ne donne pas son sens au contour ; un plan tourné et un relevé gardent le leur', () => {
    const biais = mur('b', 0, 0, 2, 0.8, { auNu: true });
    const carre = [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('o', 0, 3, 0, 0)];
    const dessine = carre.map((w) => ({ ...w, auNu: true }));
    const tourne = (p: Pt) => ({ x: p.x * Math.cos(0.3) - p.z * Math.sin(0.3), z: p.x * Math.sin(0.3) + p.z * Math.cos(0.3) });
    const enBiais = (ws: WallSeg[]) => ws.map((w) => ({ ...w, a: tourne(w.a), b: tourne(w.b) }));
    expect(cadreDuTrace([biais])).toBe(0);
    expect(cadreDuTrace([...dessine, biais])).toBeCloseTo(0, 6);
    expect(cadreDuTrace(enBiais(dessine))).toBeCloseTo(0.3, 6);
    expect(cadreDuTrace(enBiais(carre))).toBeCloseTo(0.3, 6);
  });
});
