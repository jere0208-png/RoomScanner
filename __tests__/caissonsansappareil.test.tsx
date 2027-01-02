/**
 * RIEN DANS LE CÔTÉ OÙ UNE PORTE À GALANDAGE SE RANGE — choix voté (02/01/2027) :
 * une prise ou un interrupteur glissé là se décale d'office, et ceux qui y étaient
 * quand la porte arrive, change de côté ou s'élargit glissent à côté d'elle. Dit
 * d'un mot, un seul « Annuler ». Au-dessus du linteau, rien n'empêche.
 * L'exemple, le studio, le T2, le T3 et des relevés au hasard, graine écrite.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import React from 'react';
import { View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { AppareilDeFace } from '../src/components/AppareilDeFace';
import { WallElevation } from '../src/components/WallElevation';
import { poserAuxNormes } from '../src/geometry/auto';
import { faceX, overlaps, pieceDuCote, type Fixture, type FixtureKind } from '../src/geometry/electrical';
import { niveauDe, roomParts, segLength, solDesMurs, type WallSeg } from '../src/geometry/floorplan';
import { caissonsDeFace } from '../src/geometry/modelesOuvertures';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { useAstuce } from '../src/ui/astuce';
import { doigtsSurLePlan } from '../tools/epreuves/doigts';
import { faceDe, malPoses, percee } from '../tools/epreuves/plaquesAuMur';
import { hasard, PRETS, RELEVES } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
const dit = () => useAstuce.getState().courante;
let heure = 1e12;
let arbre: TestRenderer.ReactTestRenderer | null = null;
beforeEach(() => {
  jest.spyOn(Date, 'now').mockImplementation(() => (heure += 5));
  useAstuce.setState({ courante: null, file: [] });
});
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  act(() => useUsage.setState({ modeElec: false }));
  jest.restoreAllMocks();
});
const patienter = () => void (heure += 5000);
const lui = (id: string) => st().fixtures.find((f) => f.id === id)!;
const X = (f: Fixture) => faceX(faceDe(st().walls, f), f.along);
const superposes = () => {
  const l = st().fixtures.map((f) => ({ f, x: X(f), y: f.height, kind: f.kind }));
  return l.flatMap((a, i) => l.slice(i + 1).filter((b) => a.f.wallId === b.f.wallId && a.f.side === b.f.side && !(a.f.group && a.f.group === b.f.group) && overlaps({ ...a, x: a.x + (a.x < b.x ? -1e-6 : 1e-6) }, b)).map((b) => `${a.kind} sur ${b.kind}`));
};
const sol = (o: WallSeg) => solDesMurs(st().walls.filter((w) => niveauDe(w) === niveauDe(o)));

const PLANS: [string, () => void][] = [
  ...Object.entries(PRETS),
  ...Object.entries(RELEVES).flatMap(([n, f]) => [1, 2].map((g): [string, () => void] => [`${n}, graine ${g}`, () => f(g, g * 13)])),
];

/** Ce mur, sa face, et où la porte s'y range. */
const caisson = (id: string) => {
  const o = st().openings.find((q) => q.id === id)!;
  const wall = st().walls.find((w) => percee(o, w))!;
  const side = ([1, -1] as const).find((s) => pieceDuCote(wall, s, st().walls, st().rooms)) ?? 1;
  const face = faceDe(st().walls, { wallId: wall.id, side });
  const la = o.modele === 'galandage' ? caissonsDeFace(o, face, st().walls, st().openings).map(([a, b]) => [Math.max(0, a), Math.min(face.len, b)]) : [];
  return { o, wall, side, face, la: la.filter(([a, b]) => b - a > 0.3) };
};
const posesDedans = (id: string): string[] => {
  const { o, wall, side, la } = caisson(id);
  const haut = o.yCenter + o.height / 2 - sol(o);
  return la.flatMap(([a, b]) => [
    ...([['prise', 0.25], ['inter', 1.1], ['rj45', 0.6]] as [FixtureKind, number][]).map(([k, h], i) => ({ k, h, x: a + ((b - a) * (i + 1)) / 4 })),
    { k: 'applique' as FixtureKind, h: haut + 0.2, x: (a + b) / 2 },
  ]).flatMap(({ k, h, x }) => {
    if (h > wall.height - 0.1) return [];
    const neuf = `p-${k}-${x.toFixed(2)}`;
    const face = faceDe(st().walls, { wallId: wall.id, side });
    const along = (x - face.s0) / ((face.s1 - face.s0) / segLength(wall));
    useScanStore.setState({ fixtures: [...st().fixtures, { id: neuf, kind: k, wallId: wall.id, side, height: h, along }] });
    return [neuf];
  });
};

it.each(PLANS)('%s : chaque porte devient à galandage devant des appareils : ils glissent à côté, un seul « Annuler »', (_nom, ouvrir) => {
  ouvrir();
  const portes = st().openings.filter((o) => o.type === 'door' && !o.garage && !o.placard).map((o) => o.id);
  let essayees = 0;
  for (const id of portes) {
    useScanStore.setState({ fixtures: [] });
    patienter();
    if (st().openings.find((o) => o.id === id)!.modele === 'galandage') st().choisirLaPorte(id, 'porte');
    const depart = st().openings;
    st().choisirLaPorte(id, 'galandage');
    // Où elle se range : on y pose, puis on rejoue le même geste.
    const { la } = caisson(id);
    const siens = la.length > 0 ? posesDedans(id) : [];
    useScanStore.setState({ openings: depart });
    if (siens.length === 0) continue;
    essayees++;
    useAstuce.setState({ courante: null, file: [] });
    const avant = st().fixtures;
    patienter();
    act(() => void st().choisirLaPorte(id, 'galandage'));
    expect([id, malPoses(st(), st().fixtures), superposes()]).toEqual([id, [], []]);
    // Chacun garde sa hauteur ; au-dessus du linteau, il n'a pas bougé.
    for (const f of avant) {
      if (f.kind === 'applique') expect(lui(f.id)).toEqual(f);
      else expect(lui(f.id).height).toBeCloseTo(f.height, 6);
    }
    expect(dit()?.texte).toMatch(/décalée?s?\u00a0: la porte rentre dans le mur\.$/);
    expect(dit()?.action?.label).toBe('Annuler');
    // Ce que l'écran dit ensuite de la porte (mur porteur, façade) remplace les mots de la porte, pas celui-ci.
    act(() => useAstuce.getState().retirer('historique'));
    expect(dit()?.action?.label).toBe('Annuler');
    act(() => dit()!.action!.faire());
    expect([id, st().fixtures === avant || st().fixtures]).toEqual([id, true]);
    expect(st().openings).toEqual(depart);
  }
  if (!/dessiné/.test(_nom)) expect(essayees).toBeGreaterThan(0);
});

/** Un séjour de 6 × 4, son mur du haut nu. */
const nue = (): { mur: WallSeg; side: 1 | -1 } => {
  st().reset();
  st().commencerAuClavier();
  st().poserUnePiece(6, 4, 'Séjour');
  useScanStore.setState({ openings: [], fixtures: [] });
  const mur = st().walls.find((w) => segLength(w) > 5)!;
  return { mur, side: ([1, -1] as const).find((s) => pieceDuCote(mur, s, st().walls, st().rooms))! };
};

it('ajoutée devant une plaque de deux : la plaque part entière', () => {
  const { mur, side } = nue();
  const a = st().addFixture('prise', mur.id, 3, side)!;
  const b = st().addFixture('prise', mur.id, 3, side)!;
  expect(lui(a).group).toBe(lui(b).group);
  const ecart = X(lui(b)) - X(lui(a));
  const avant = st().fixtures;
  for (const ici of [[0.3, 0.45], [0.4, 0.55], [0.5, 0.65], [0.6, 0.75]] as [number, number][]) {
    patienter();
    st().addOpening(mur.id, 'galandage', ici);
    expect([ici, malPoses(st(), st().fixtures)]).toEqual([ici, []]);
    expect(X(lui(b)) - X(lui(a))).toBeCloseTo(ecart, 6);
    expect(lui(a).group).toBe(lui(b).group);
    st().undo();
    expect([st().openings, st().fixtures]).toEqual([[], avant]);
  }
});

it('élargie, puis changée de côté : ils s’écartent ; un « Annuler » par geste', () => {
  const { mur, side } = nue();
  st().addOpening(mur.id, 'galandage', [0.45, 0.58]);
  const id = st().openings[0].id;
  const { la } = caisson(id);
  const [a, b] = la[0];
  const versLeBout = Math.abs(a - X({ wallId: mur.id, side, along: 0 } as Fixture));
  expect(versLeBout).toBeGreaterThan(0);
  // Juste au-delà du caisson, des deux côtés possibles.
  const o = caisson(id);
  const t = (p: { x: number; z: number }) => (p.x - o.face.A.x) * o.face.ux + (p.z - o.face.A.z) * o.face.uz;
  const porte = [t(o.o.a), t(o.o.b)].sort((x, y) => x - y);
  const loin = b <= porte[0] + 0.01 ? a - 0.1 : b + 0.1;
  const p = st().addFixture('prise', mur.id, loin, side)!;
  const avant = st().fixtures;
  patienter();
  st().resizeOpening(id, 1.2);
  expect(segLength(st().openings[0])).toBeCloseTo(1.2, 2);
  expect([malPoses(st(), st().fixtures), Math.abs(X(lui(p)) - loin) > 0.05]).toEqual([[], true]);
  patienter();
  const large = st().fixtures;
  st().flipBattant(id, 'pivot');
  expect(malPoses(st(), st().fixtures)).toEqual([]);
  st().undo();
  expect(st().fixtures).toEqual(large);
  st().undo();
  expect(st().fixtures).toEqual(avant);
});

it('la porte traverse le mur sous le doigt : ceux qu’elle a dépassés reprennent leur place', () => {
  const { mur, side } = nue();
  st().addOpening(mur.id, 'galandage', [0.05, 0.19]);
  const id = st().openings[0].id;
  const ids = [2.6, 3.1, 3.4].map((x) => st().addFixture(x > 3 ? 'inter' : 'prise', mur.id, x, side)!);
  const avant = st().fixtures;
  const L = segLength(mur);
  patienter();
  for (let bord = 0.1; bord <= L - 0.9; bord += 0.05) {
    st().moveOpening(id, bord);
    expect([bord, malPoses(st(), st().fixtures), superposes()]).toEqual([bord, [], []]);
  }
  expect(ids.map((i) => X(lui(i)).toFixed(3))).toEqual(avant.map((f) => X(f).toFixed(3)));
  // Plus personne n'est décalé : le mot ne reste pas.
  expect(dit()?.texte ?? '').not.toContain('décalé');
  // Menée d'un mur à l'autre, lâchée là : pareil, à chaque geste.
  const u = { x: (mur.b.x - mur.a.x) / L, z: (mur.b.z - mur.a.z) / L };
  for (let d = 1; d <= L - 1; d += 0.35) {
    const etat = [st().openings, st().fixtures];
    st().deplacerOuverture(id, { x: mur.a.x + u.x * d, z: mur.a.z + u.z * d });
    expect([d, malPoses(st(), st().fixtures), superposes()]).toEqual([d, [], []]);
    if (st().openings !== etat[0]) {
      st().undo();
      expect([st().openings, st().fixtures]).toEqual(etat);
      st().redo();
    }
  }
});

it.each(PLANS)('%s : glissés au hasard, jamais dans le caisson ; au-dessus du linteau, oui', (_nom, ouvrir) => {
  ouvrir();
  useScanStore.setState({ fixtures: [] });
  for (const o of st().openings.filter((q) => q.type === 'door' && !q.garage && !q.placard)) st().choisirLaPorte(o.id, 'galandage');
  const gal = st().openings.filter((o) => o.modele === 'galandage' && caisson(o.id).la.length > 0);
  const h = hasard(5);
  for (const { id } of gal) {
    useScanStore.setState({ fixtures: [] });
    const { o, wall, side, face, la } = caisson(id);
    const haut = o.yCenter + o.height / 2 - sol(o);
    const [a, b] = la[0];
    const p = st().addFixture('prise', wall.id, (a + b) / 2, side)!;
    if (!p) continue;
    const enrobe = () => malPoses(st(), st().fixtures);
    expect([id, 'pose', enrobe()]).toEqual([id, 'pose', []]);
    for (let k = 0; k < 20; k++) {
      patienter();
      const depuis = { x: X(lui(p)), y: lui(p).height };
      const x = a + (b - a) * h();
      st().moveFixture(p, (x - face.s0) / ((face.s1 - face.s0) / segLength(wall)), 0.1 + h() * 1.7);
      st().rangerLAppareil(p, { depuis });
      expect([id, k, enrobe()]).toEqual([id, k, []]);
      if (Math.abs(x - X(lui(p))) > 0.01) expect(st().ecarte).toBe(p);
    }
    if (wall.height > haut + 0.15 && b - a > 0.2) {
      patienter();
      st().moveFixture(p, ((a + b) / 2 - face.s0) / ((face.s1 - face.s0) / segLength(wall)), haut + 0.08);
      expect([X(lui(p)), lui(p).height]).toEqual([expect.closeTo((a + b) / 2, 3), expect.closeTo(haut + 0.08, 3)]);
    }
  }
});

it('« Normes auto » ne pose rien dans un caisson', () => {
  for (const [, ouvrir] of PLANS) {
    ouvrir();
    useScanStore.setState({ fixtures: [], ceiling: [] });
    for (const o of st().openings.filter((q) => q.type === 'door' && !q.garage && !q.placard)) st().choisirLaPorte(o.id, 'galandage');
    const n = niveauDe(st().rooms[0]);
    const walls = st().walls.filter((w) => niveauDe(w) === n);
    const openings = st().openings.filter((o) => niveauDe(o) === n);
    const rooms = roomParts(walls, st().rooms.filter((r) => niveauDe(r) === n)).map((p) => {
      const r = st().rooms.find((q) => q.id === p.roomId)!;
      return { id: r.id, name: r.name, kind: r.kind, area: p.surface?.area ?? 0, wallIds: r.wallIds ?? [], outline: p.surface?.pts, interieur: p.labelAt };
    });
    let k = 0;
    const la = poserAuxNormes({ rooms: rooms as never, walls, openings, objects: st().objects.filter((o) => rooms.some((r) => r.id === o.roomId)) as never, fixtures: [], ceiling: [], placement: new Map(), id: (p) => `${p}-${(k += 1)}` });
    expect(la.fixtures.length).toBeGreaterThan(0);
    expect(malPoses({ walls, openings }, la.fixtures)).toEqual([]);
  }
});

it.each([false, true])('au doigt, sur le mur vu de face : le mot court et « Annuler » (une prise attend déjà à côté : %s)', (voisine) => {
  const { mur, side } = nue();
  st().addOpening(mur.id, 'galandage', [0.45, 0.58]);
  const { la } = caisson(st().openings[0].id);
  const [a, b] = la[0];
  const ailleurs = a > 3 ? 0.6 : 5.4;
  const p = st().addFixture('prise', mur.id, ailleurs, side)!;
  if (voisine) for (const x of [a - 0.045, b + 0.045]) st().addFixture('prise', mur.id, x, side);
  useUsage.setState({ modeElec: true });
  act(() => void (arbre = TestRenderer.create(<WallElevation wallId={mur.id} selectedId={p} onSelect={() => {}} onClose={() => {}} />)));
  act(() => arbre!.root.findAllByType(View).find((n) => typeof n.props.onLayout === 'function')!.props.onLayout({ nativeEvent: { layout: { width: 390, height: 380 } } }));
  const de = arbre!.root.findAllByType(AppareilDeFace).map((n) => n.props)[0];
  const k = de.cx / de.pose.x;
  const hote = () => arbre!.root.findAll((n) => typeof n.props.onResponderGrant === 'function' && typeof n.props.onMoveShouldSetResponder === 'function' && typeof n.type === 'string')[0].props as never;
  const avant = st().fixtures;
  patienter();
  // Le cadre a une marge : deux essais encadrent le caisson, dont le milieu.
  doigtsSurLePlan(hote, { x: de.cx, y: de.cy }).glisser(((a + b) / 2 - de.pose.x) * k * 0.98, 0);
  const ecrit = () => JSON.stringify(arbre!.toJSON());
  expect(malPoses(st(), st().fixtures)).toEqual([]);
  expect(ecrit()).toContain('Prise décalée\u00a0: la porte rentre dans le mur.');
  expect(ecrit().includes('Ensemble 2 postes')).toBe(voisine);
  act(() => arbre!.root.findAll((n) => typeof n.props.onPress === 'function' && n.props.accessibilityLabel === 'Annuler', { deep: false })[0].props.onPress());
  expect(st().fixtures).toEqual(avant);
  // L'ensemble défait, ses réglages (« Ensemble 1 postes ») n'ont plus d'objet.
  expect(ecrit()).not.toContain('Ensemble');
});
