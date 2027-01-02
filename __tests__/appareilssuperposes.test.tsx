/**
 * DEUX APPAREILS NE SE SUPERPOSENT JAMAIS EN SILENCE — liste des impasses, lot 3
 * (02/01/2027) : une prise glissée sur une autre restait pile dessus, deux au
 * métré, une seule au mur. Même hauteur : une plaque. Sinon, juste à côté. Un
 * seul « Annuler ». Au doigt sur le mur vu de face, puis l'exemple, le studio,
 * le T2, le T3 et des relevés au hasard, graine écrite.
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
import { ENTRAXE, FIXTURES, faceX, fromFaceX, masonryRuns, overlaps, wallFace, type Fixture, type FixtureKind } from '../src/geometry/electrical';
import { roomParts, segLength, wallQuadsOf, wallRuns, type WallSeg } from '../src/geometry/floorplan';
import { murEntier } from '../src/geometry/murEntier';
import { useScanStore } from '../src/store/scanStore';
import { doigtsSurLePlan } from '../tools/epreuves/doigts';
import { malPoses } from '../tools/epreuves/plaquesAuMur';
import { hasard, PRETS, RELEVES } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
let heure = 1e12;
beforeEach(() => void jest.spyOn(Date, 'now').mockImplementation(() => (heure += 5)));
let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  jest.restoreAllMocks();
});

const faceDe = (f: Fixture) => {
  const mur = st().walls.find((w) => w.id === f.wallId)!;
  return { mur, face: wallFace(mur, wallQuadsOf(st().walls).get(mur.id), f.side) };
};
const X = (f: Fixture) => faceX(faceDe(f).face, f.along);
const lui = (id: string) => st().fixtures.find((f) => f.id === id)!;
/** Les paires superposées : plaque sur plaque ; sous une même plaque, boîte sur boîte. */
const superposes = () => {
  const l = st().fixtures.map((f) => ({ f, x: X(f), y: f.height, kind: f.kind }));
  return l.flatMap((a, i) => l.slice(i + 1).filter((b) => a.f.wallId === b.f.wallId && a.f.side === b.f.side && (a.f.group && a.f.group === b.f.group ? Math.hypot(a.x - b.x, a.y - b.y) < ENTRAXE - 1e-6 : overlaps(a, b))).map((b) => `${a.f.kind} sur ${b.f.kind}`));
};

describe('au doigt, sur le mur vu de face', () => {
  const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r1' });
  const pose = (id: string, kind: FixtureKind, along: number, height: number): Fixture => ({ id, kind, wallId: 'n', along, height, side: 1 });
  const Mur = ({ tenu }: { tenu: string }) => {
    const [sel, setSel] = React.useState<string | null>(tenu);
    return <WallElevation wallId="n" selectedId={sel} onSelect={setSel} onClose={() => {}} />;
  };
  const monter = (fixtures: Fixture[], tenu: string) => {
    st().reset();
    useScanStore.setState({ walls: [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 4), mur('s', 4, 4, 0, 4), mur('o', 0, 4, 0, 0)], rooms: [{ id: 'r1', name: 'Séjour', floor: null }] as never, fixtures });
    act(() => void (arbre = TestRenderer.create(<Mur tenu={tenu} />)));
    act(() => arbre!.root.findAllByType(View).find((n) => typeof n.props.onLayout === 'function')!.props.onLayout({ nativeEvent: { layout: { width: 390, height: 380 } } }));
  };
  /** Glisse l'appareil `id` jusqu'au point de la face (`x`, `y`). */
  const glisser = (id: string, x: number, y: number) => {
    const dessins = arbre!.root.findAllByType(AppareilDeFace).map((n) => n.props);
    const de = dessins.find((d) => d.pose.id === id)!;
    const autre = dessins.find((d) => Math.abs(d.pose.x - de.pose.x) > 0.01)!;
    const k = (autre.cx - de.cx) / (autre.pose.x - de.pose.x);
    const hote = () => arbre!.root.findAll((n) => typeof n.props.onResponderGrant === 'function' && typeof n.props.onMoveShouldSetResponder === 'function' && typeof n.type === 'string')[0].props as never;
    heure += 5000;
    doigtsSurLePlan(hote, { x: de.cx, y: de.cy }).glisser((x - de.pose.x) * k, (de.pose.y - y) * Math.abs(k));
  };
  const textes = () => JSON.stringify(arbre!.toJSON());
  const appuyer = (nom: string) => act(() => arbre!.root.findAll((n) => typeof n.props.onPress === 'function' && n.props.accessibilityLabel === nom, { deep: false })[0].props.onPress());

  it('une prise sur une prise : une double, le bandeau pour changer, un seul « Annuler »', () => {
    monter([pose('a', 'prise', 1, 0.25), pose('b', 'prise', 3, 0.25)], 'b');
    const avant = st().fixtures;
    glisser('b', 1, 0.25);
    expect(superposes()).toEqual([]);
    expect(Math.abs(X(lui('b')) - X(lui('a')))).toBeCloseTo(ENTRAXE, 6);
    expect([lui('a').group, lui('a').group !== undefined]).toEqual([lui('b').group, true]);
    expect(textes()).toContain('Ensemble 2 postes');
    act(() => st().undo());
    expect(st().fixtures).toEqual(avant);
  });

  it('une troisième : une triple ; une cinquième ne passe plus sous la plaque, et le dit', () => {
    monter([pose('a', 'prise', 1, 0.25), pose('b', 'prise', 3, 0.25), pose('c', 'prise', 3.4, 0.25), pose('d', 'rj45', 3.8, 0.25), pose('e', 'prise', 2.4, 0.25)], 'b');
    for (const id of ['b', 'c', 'd']) glisser(id, 1, 0.25);
    expect(superposes()).toEqual([]);
    expect(new Set(['a', 'b', 'c', 'd'].map((id) => lui(id).group)).size).toBe(1);
    glisser('e', 1, 0.25);
    expect([superposes(), lui('e').group]).toEqual([[], undefined]);
    expect(textes()).toContain('Posé juste à côté, la place était prise.');
    appuyer('Annuler');
    expect(X(lui('e'))).toBeCloseTo(2.4, 6);
  });

  it('une prise et un interrupteur, chacun à sa hauteur : distincts, à l’aplomb', () => {
    monter([pose('a', 'inter', 1, 1.1), pose('b', 'prise', 3, 0.25)], 'b');
    glisser('b', 1, 0.25);
    expect([X(lui('b')), lui('b').group, lui('a').group]).toEqual([expect.closeTo(1, 6), undefined, undefined]);
  });

  it('une prise du four (20 A) sur une prise : à côté, chacune sa boîte', () => {
    monter([pose('a', 'prise', 1, 0.25), pose('b', 'prise20', 3, 0.25)], 'b');
    glisser('b', 1, 0.25);
    expect([superposes(), lui('b').group]).toEqual([[], undefined]);
    expect(Math.abs(X(lui('b')) - 1)).toBeLessThan(0.15);
  });

  it('un mur en deux morceaux (un WC collé derrière) se lit d’un trait : d’un morceau à l’autre, réunis sous une plaque ; « Annuler » rend tout', () => {
    st().ouvrirExemple();
    const wc = st().poserUnePiece(1.4, 1, 'WC', { doigt: { x: 0.8, z: 6.6 } })!;
    st().arreterPiece(wc);
    const bureau = st().rooms.find((r) => r.name === 'Bureau')!.id;
    const parts = () => roomParts(st().walls, st().rooms);
    const e = st().walls.map((w) => murEntier(st().walls, parts(), w.id, bureau)).find((m) => m?.piece === bureau && m.ids.length === 2)!;
    useScanStore.setState({ fixtures: [] });
    const L = segLength(e.mur);
    const [a, b] = [0.35, L - 0.35].map((x) => st().surLeMur(e.mur.id, bureau, (s) => s.addFixture('prise', e.mur.id, x, e.cote))!);
    expect(new Set([lui(a).wallId, lui(b).wallId]).size).toBe(2);
    const Entier = () => {
      const [sel, setSel] = React.useState<string | null>(b);
      return <WallElevation wallId={e.mur.id} vuDe={bureau} selectedId={sel} onSelect={setSel} onClose={() => {}} />;
    };
    act(() => void (arbre = TestRenderer.create(<Entier />)));
    act(() => arbre!.root.findAllByType(View).find((n) => typeof n.props.onLayout === 'function')!.props.onLayout({ nativeEvent: { layout: { width: 390, height: 380 } } }));
    const avant = st().fixtures;
    const ou = (id: string) => st().surLeMur(e.mur.id, bureau, (s) => s.fixtures.find((f) => f.id === id)!.along);
    const pose = arbre!.root.findAllByType(AppareilDeFace).map((n) => n.props.pose).find((q) => q.id === a)!;
    glisser(b, pose.x, 0.25);
    expect(Math.abs(ou(a) - ou(b))).toBeCloseTo(ENTRAXE, 3);
    expect([lui(a).group !== undefined, lui(a).group]).toEqual([true, lui(b).group]);
    act(() => st().undo());
    expect(st().fixtures).toEqual(avant);
  });

  it('touché sans bouger, rien ne change, même sur un plan d’avant la règle', () => {
    monter([pose('a', 'prise', 1, 0.25), pose('b', 'prise', 1, 0.25), pose('z', 'prise', 3, 0.25)], 'z');
    const avant = st().fixtures;
    glisser('a', 1, 0.25);
    expect(st().fixtures).toEqual(avant);
  });
});

const PLANS: [string, () => void][] = [
  ...Object.entries(PRETS),
  ...Object.entries(RELEVES).flatMap(([n, f]) => [1, 2, 3].map((g): [string, () => void] => [`${n}, graine ${g}`, () => f(g, g * 11)])),
];
const SORTES: FixtureKind[] = ['prise', 'prise', 'rj45', 'tv', 'inter', 'va', 'prise20', 'prise32', 'prise2', 'volet', 'sortie', 'tableau'].filter((k): k is FixtureKind => k in FIXTURES);

const au0 = (l: Fixture[]) => JSON.stringify(l, (_k, v) => (typeof v === 'number' ? Math.round(v * 1e6) : v));

it.each(PLANS)('%s : posés, glissés, séparés, retournés au hasard, jamais l’un sur l’autre', (_nom, ouvrir) => {
  ouvrir();
  useScanStore.setState({ fixtures: [] });
  const h = hasard(7);
  const un = <T,>(l: T[]) => l[Math.floor(h() * l.length)];
  const murs = st().walls.filter((w) => segLength(w) > 0.4);
  const scene = [un(murs), un(murs), un(murs)];
  for (let i = 0; i < 60; i++) {
    heure += 5000;
    const avant = st().fixtures;
    const f = avant.length > 0 ? un(avant) : null;
    const geste = f === null ? 0 : Math.floor(h() * 5);
    if (geste <= 1) {
      const m = un(scene);
      st().addFixture(un(SORTES), m.id, h() * segLength(m), h() < 0.5 ? 1 : -1, h() < 0.3 ? 1.1 : undefined);
    } else if (geste === 2) {
      // Lâché pile sur un autre de sa face, à sa hauteur ou à quelques centimètres.
      const la = avant.filter((o) => o.wallId === f!.wallId && o.side === f!.side && o.id !== f!.id);
      const sur = la.length > 0 ? un(la) : f!;
      const { face } = faceDe(f!);
      const depuis = { x: X(f!), y: f!.height };
      st().moveFixture(f!.id, fromFaceX(face, X(sur) + (h() - 0.5) * 0.1), sur.height + (h() < 0.5 ? 0 : 0.03));
      st().rangerLAppareil?.(f!.id, { depuis });
    } else if (geste === 3) {
      const { face } = faceDe(f!);
      st().splitFixture(f!.id, fromFaceX(face, Math.min(face.len - 0.1, X(f!) + 0.4)));
    } else st().flipFixture(f!.id);
    expect([i, geste, superposes()]).toEqual([i, geste, []]);
    for (const g of new Set(st().fixtures.map((x) => x.group).filter(Boolean))) expect(st().fixtures.filter((x) => x.group === g).length).toBeGreaterThan(1);
    const apres = st().fixtures;
    // Rien de changé (déjà au bout du mur) : rien à annuler.
    if (au0(apres) !== au0(avant)) {
      heure += 5000;
      st().undo();
      expect([i, geste, st().fixtures]).toEqual([i, geste, avant]);
      st().redo();
    }
    // Sur du mur, à la hauteur de sa plaque : sous une fenêtre, l'allège en est (choix voté) ; pas dans une baie ni au-delà.
    for (const x of st().fixtures) {
      const { mur, face } = faceDe(x);
      const pleins = masonryRuns(wallRuns(mur, st().openings), segLength(mur), face);
      const w = FIXTURES[x.kind].w / 2;
      if (pleins.some((p) => p.x1 - p.x0 >= 2 * w)) expect([i, geste, x.kind, malPoses(st(), [x])]).toEqual([i, geste, x.kind, []]);
    }
  }
  expect(st().fixtures.length).toBeGreaterThan(8);
});
