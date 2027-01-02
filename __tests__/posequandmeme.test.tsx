/**
 * PLUS JAMAIS « PAS DE PLACE » QUAND IL Y EN A UNE À CÔTÉ — liste des impasses,
 * lot 3 (02/01/2027), n° 20, 22, 23 et 24 : la prise se pose derrière le canapé, la
 * lampe se relie à l'interrupteur de la pièce, le cadre glisse à côté de la porte
 * neuve, la copie va dans la pièce voisine. Dit d'un mot, un seul « Annuler ».
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { catalogItem } from '../src/geometry/catalogue';
import { COMMANDES_MURALES } from '../src/geometry/electrical';
import { meubleDansLaPiece, roomParts } from '../src/geometry/floorplan';
import { accrochesSurUneBaie, murDeLObjet } from '../src/geometry/poserAuMur';
import { ResultScreen } from '../src/screens/ResultScreen';
import { ElecSheet } from '../src/screens/result/ElecSheet';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { useAstuce } from '../src/ui/astuce';
import { PRETS } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
const dit = () => useAstuce.getState().courante?.texte ?? '';
let arbre: TestRenderer.ReactTestRenderer | null = null;
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  act(() => useUsage.setState({ modeElec: false }));
  jest.useRealTimers();
});
const passer = () => act(() => void jest.advanceTimersByTime(1000));
const taire = () => act(() => useAstuce.setState({ courante: null, file: [] }));
const ecran = (elec = false) => {
  act(() => useUsage.setState({ modeElec: elec }));
  act(() => void (arbre = TestRenderer.create(<ResultScreen />)));
  passer();
  taire();
};
const pieces = () => roomParts(st().walls, st().rooms).filter((p) => p.surface);
const LOGEMENTS = Object.entries(PRETS).filter(([n]) => n !== 'dessiné');

it.each(LOGEMENTS)('%s : sa pièce pleine, la copie va dans la plus proche qui la reçoit, sans rien changer d’elle', (nom, ouvrir) => {
  act(ouvrir);
  const de = st().objects.find((o) => /^(chaise|fauteuil|etagere|commode|bibliotheque)/.test(o.modele ?? '') && !/Flottante|Equerres|Tablettes|Cremaillere|Cuisine/.test(o.modele!))!;
  // Sa pièce, bouchée : un seul meuble la remplit ; les autres, vidées.
  const ici = pieces().find((p) => p.roomId === de.roomId)!.surface!.pts;
  const [xs, zs] = [ici.map((p) => p.x), ici.map((p) => p.z)];
  const transform = [...de.transform];
  [transform[12], transform[14]] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
  const bouchon = { ...de, id: 'bouchon', modele: 'billard', category: 'table', width: Math.max(...xs) - Math.min(...xs), depth: Math.max(...zs) - Math.min(...zs), transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, transform[12], transform[13], transform[14], 1] };
  const teinte = { ...de, couleur: '#336699' };
  act(() => useScanStore.setState({ objects: [teinte, bouchon] as never }));
  const avant = st().objects;
  const copie = st().dupliquerMeuble(de.id)!;
  // Au studio, il n'y a que la salle d'eau et l'entrée : une chaise n'y va que si elle y tient, jamais au bain.
  if (nom === 'Studio' && !copie) return expect(st().objects).toEqual(avant);
  const o = st().objects.find((x) => x.id === copie)!;
  expect([!!o, o?.roomId !== de.roomId]).toEqual([true, true]);
  expect([o.modele, o.width, o.depth, (o as { couleur?: string }).couleur]).toEqual([de.modele, de.width, de.depth, '#336699']);
  expect(meubleDansLaPiece(o, [pieces().find((p) => p.roomId === o.roomId)!.surface!.pts])?.depasse ?? 9).toBeLessThan(0.03);
  expect(dit()).toBe(`Plus de place ici, copié à côté\u00a0: ${st().rooms.find((r) => r.id === o.roomId)!.name}.`);
  st().undo();
  expect(st().objects).toEqual(avant);
});

it('une porte posée sur un cadre : il glisse à côté, à sa hauteur ; un « Annuler » rend les deux ; verrouillé, il reste', () => {
  for (const verrou of [false, true]) {
    act(() => {
      st().reset();
      st().commencerAuClavier();
      st().poserUnePiece(5, 4, 'Séjour');
      useScanStore.setState({ screen: 'result', objects: [], openings: [] });
    });
    const mur = st().walls.find((w) => Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) > 4.5)!;
    const c = { x: (mur.a.x + mur.b.x) / 2, z: (mur.a.z + mur.b.z) / 2 };
    const id = st().addObject(catalogItem('tableauMural')!, c.x, c.z + 0.2);
    if (verrou) act(() => st().verrouillerMeuble(id, true));
    ecran();
    const avant = st().objects;
    const o = avant.find((x) => x.id === id)!;
    const sien = murDeLObjet(st().walls, o)!.mur;
    const w = st().walls.find((x) => x.id === sien)!;
    const k = ((o.transform[12] - w.a.x) * (w.b.x - w.a.x) + (o.transform[14] - w.a.z) * (w.b.z - w.a.z)) / ((w.b.x - w.a.x) ** 2 + (w.b.z - w.a.z) ** 2);
    act(() => void st().addOpening(sien, 'door', [Math.max(0, k - 0.1), Math.min(1, k + 0.1)]));
    passer();
    const n = st().objects.find((x) => x.id === id)!;
    expect(st().openings).toHaveLength(1);
    expect(accrochesSurUneBaie(st().walls, st().openings, st().objects, 0).length).toBe(verrou ? 1 : 0);
    expect(dit()).toMatch(verrou ? /devant la porte\. À déplacer\.$/ : /décalé de la porte\.$/);
    expect(n.transform[13]).toBeCloseTo(o.transform[13], 6);
    act(() => st().undo());
    expect([st().openings.length, st().objects]).toEqual([0, avant]);
    act(() => arbre!.unmount());
    arbre = null;
  }
});

it.each(LOGEMENTS)('%s : relier, le doigt sur une prise : l’interrupteur de sa pièce, et on le dit', (_n, ouvrir) => {
  act(ouvrir);
  ecran(true);
  const plan = () => arbre!.root.findAllByType(FloorplanEditor)[0].props;
  let faits = 0;
  for (const f of st().fixtures.filter((x) => x.kind === 'prise')) {
    const autre = st().fixtures.find((x) => x.id !== f.id && x.kind === 'prise' && x.wallId !== f.wallId);
    if (!autre || (f.commands ?? []).length > 0) continue;
    const avant = st().fixtures;
    act(() => arbre!.root.findByType(ElecSheet).props.onLinkRequest(f.id));
    act(() => plan().onSelectFixture(autre.id, autre.wallId));
    passer();
    const liens = st().fixtures.find((x) => x.id === f.id)!.commands ?? [];
    if (liens.length > 0) {
      faits++;
      expect(liens.map((c) => COMMANDES_MURALES.includes(st().fixtures.find((x) => x.id === c)!.kind))).toEqual([true]);
      expect(dit()).toMatch(/^Une prise n’allume rien\. Relié à côté/);
      act(() => st().undo());
      expect(st().fixtures).toEqual(avant);
    }
    taire();
  }
  expect(faits).toBeGreaterThan(0);
});

it('contrôle, « Poser la prise », tous les murs pris par des canapés : posée derrière l’un d’eux, dit, un « Annuler »', () => {
  act(() => {
    st().reset();
    st().commencerAuClavier();
    st().poserUnePiece(4, 4, 'Séjour');
  });
  const part = pieces()[0];
  const nu = part.surface!.nu ?? part.surface!.pts;
  const [x0, x1, z0, z1] = [Math.min(...nu.map((p) => p.x)), Math.max(...nu.map((p) => p.x)), Math.min(...nu.map((p) => p.z)), Math.max(...nu.map((p) => p.z))];
  const canape = (id: string, x: number, z: number, w: number, d: number) => ({ id, category: 'sofa', modele: 'canape4', roomId: part.roomId, width: w, depth: d, height: 0.85, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0.425, z, 1] });
  const [mx, mz, L, P] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  const canapes = [canape('n', mx, z0 + 0.3, L, 0.6), canape('s', mx, z1 - 0.3, L, 0.6), canape('o', x0 + 0.3, mz, 0.6, P), canape('e', x1 - 0.3, mz, 0.6, P)];
  act(() => useScanStore.setState({ screen: 'result', objects: canapes as never, fixtures: [], ceiling: [{ id: 'l', kind: 'dcl', roomId: part.roomId, at: { x: mx, z: mz } }] as never }));
  ecran(true);
  const controle = () => arbre!.root.findAll((n) => typeof n.props.onFix === 'function' && Array.isArray(n.props.issues))[0].props;
  const constat = controle().issues.find((i: { fix?: { type: string; kind: string } }) => i.fix?.type === 'poser' && i.fix.kind === 'prise');
  expect(!!constat).toBe(true);
  act(() => controle().onFix(constat));
  expect(st().fixtures.length).toBeGreaterThan(0);
  expect(st().fixtures.every((f) => f.kind === 'prise' && f.height < 0.4)).toBe(true);
  expect(JSON.stringify(controle().fait)).toContain('derrière un meuble');
  act(() => st().undo());
  expect(st().fixtures).toEqual([]);
});
