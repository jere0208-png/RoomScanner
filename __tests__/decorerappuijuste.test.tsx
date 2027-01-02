/**
 * « DÉCORER », ONGLET MEUBLES : CE QU'ON TOUCHE RÉPOND — liste des impasses, lot 3
 * (02/01/2027) : un meuble posé au sol et le plancher restaient muets. Le meuble se
 * choisit, le sol mène à ses revêtements, le mur reste au mur. Un quadrillage
 * d'appuis, vrai rayon, sur chaque pièce de l'exemple, du studio, du T2 et du T3.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}), removeItem: jest.fn(async () => {}) }));
import React from 'react';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { DecorSheet } from '../src/components/DecorSheet';
import { Iso3DView, type VueDeLaMaquette } from '../src/components/Iso3DView';
import { useMurEn3D } from '../src/components/mur/useMurEn3D';
import { seFixeAuMur } from '../src/geometry/catalogue';
import { roomParts, solDesMurs } from '../src/geometry/floorplan';
import { projeterParLaCamera } from '../src/geometry/maquette3d';
import { pointInPolygon } from '../src/geometry/appearance';
import { useScanStore } from '../src/store/scanStore';
import { PRETS } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
let arbre: ReactTestRenderer | null = null;
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  jest.useRealTimers();
});
const onMur = jest.fn();
const Feuille = ({ piece }: { piece: string }) => {
  const auMur = useMurEn3D({ vue: {} as never, poserLaVue: () => {}, peutEntrer: true, taille: () => undefined });
  return <DecorSheet visible onClose={() => {}} pieceInitiale={piece} chercherMur={auMur.chercher} onMur={onMur} />;
};
const layout = { w: 360, h: 300 };
/** La pièce vue de `haut` degrés au-dessus de l'horizon, de l'angle `tour`. */
const vueSur = (c: { x: number; z: number }, piece: string, haut: number, tour: number): VueDeLaMaquette => {
  const [p, t] = [(haut * Math.PI) / 180, (tour * Math.PI) / 180];
  const v = [Math.cos(p) * Math.sin(t), Math.sin(p), Math.cos(p) * Math.cos(t)];
  const h = [-Math.sin(p) * Math.sin(t), Math.cos(p), -Math.sin(p) * Math.cos(t)];
  return { orbite: [c.x, 0, c.z, ...v, ...h, 3.2, 0], layout, scene: { rooms: [{ roomId: piece }] } } as never;
};
const onglet = () => arbre!.root.findAll((n) => n.props.accessibilityRole === 'tab' && n.props.accessibilityState?.selected && typeof n.props.onPress === 'function')[0].props.accessibilityLabel as string;
const aller = (nom: string) => act(() => arbre!.root.findAll((n) => n.props.accessibilityLabel === nom && typeof n.props.onPress === 'function')[0].props.onPress());
const choisi = () => {
  const vignette = arbre!.root.findAll((n) => n.props.accessibilityState?.selected === true && n.props.accessibilityRole === 'button' && n.findAll((x) => /^vignette-meuble-/.test(x.props.testID ?? '')).length > 0)[0];
  return vignette?.findAll((x) => /^vignette-meuble-/.test(x.props.testID ?? ''))[0].props.testID.replace('vignette-meuble-', '') as string | undefined;
};
const toucher = (x: number, y: number, v: VueDeLaMaquette) => {
  let rendu = false;
  act(() => void (rendu = arbre!.root.findByType(Iso3DView).props.onAppui(x, y, v)));
  return rendu;
};

it.each(Object.entries(PRETS).filter(([n]) => n !== 'dessiné'))('%s : chaque meuble, chaque bout de sol répond', (_n, ouvrir) => {
  act(ouvrir);
  const sol = solDesMurs(st().walls);
  for (const part of roomParts(st().walls, st().rooms).filter((p) => p.surface)) {
    act(() => void (arbre = TestRenderer.create(<Feuille piece={part.roomId} />)));
    const siens = st().objects.filter((o) => o.roomId === part.roomId && !seFixeAuMur(o.modele));
    for (const [haut, tour] of [[60, 20], [35, 200]]) {
      const v = vueSur(part.labelAt, part.roomId, haut, tour);
      for (const o of siens) {
        aller('Meubles');
        const q = projeterParLaCamera(v.orbite, { x: o.transform[12], y: o.transform[13] + o.height / 2 - sol, z: o.transform[14] }, layout);
        onMur.mockClear();
        expect([o.modele, toucher(q.sx, q.sy, v)]).toEqual([o.modele, true]);
        if (onMur.mock.calls.length > 0) continue; // Devant lui, un mur ou ce qu'il porte.
        expect([o.modele, onglet()]).toEqual([o.modele, 'Meubles']);
        // Lui, ou ce qui est posé devant ou dessus.
        const pris = siens.find((x) => x.id === choisi());
        expect([o.modele, !!pris]).toEqual([o.modele, true]);
        if (siens.every((x) => x === o || Math.hypot(x.transform[12] - o.transform[12], x.transform[14] - o.transform[14]) > 1.6)) expect(pris!.id).toBe(o.id);
      }
      // Le sol nu, au quadrillage.
      let nus = 0;
      const pts = part.surface!.nu ?? part.surface!.pts;
      for (let i = 1; i < 5; i++)
        for (let j = 1; j < 5; j++) {
          const xs = pts.map((p) => p.x);
          const zs = pts.map((p) => p.z);
          const p = { x: Math.min(...xs) + ((Math.max(...xs) - Math.min(...xs)) * i) / 5, z: Math.min(...zs) + ((Math.max(...zs) - Math.min(...zs)) * j) / 5 };
          if (!pointInPolygon(p, pts)) continue;
          aller('Meubles');
          const q = projeterParLaCamera(v.orbite, { x: p.x, y: 0, z: p.z }, layout);
          onMur.mockClear();
          expect([part.roomId, p, toucher(q.sx, q.sy, v)]).toEqual([part.roomId, p, true]);
          if (onglet() === 'Sol') nus++;
        }
      if (siens.length < 3) expect(nus).toBeGreaterThan(0);
    }
    act(() => arbre!.unmount());
    arbre = null;
  }
});

it('sous « Murs », le mur d’abord ; dans le vide, rien', () => {
  act(() => st().ouvrirExemple());
  const part = roomParts(st().walls, st().rooms).filter((p) => p.surface)[0];
  act(() => void (arbre = TestRenderer.create(<Feuille piece={part.roomId} />)));
  const v = vueSur(part.labelAt, part.roomId, 35, 20);
  const vide = { ...v, orbite: [part.labelAt.x + 80, 0, ...v.orbite.slice(2)] } as VueDeLaMaquette;
  expect([toucher(180, 150, vide), onglet()]).toEqual([false, 'Murs']);
  aller('Meubles');
  expect([toucher(180, 150, vide), onglet()]).toEqual([false, 'Meubles']);
});
