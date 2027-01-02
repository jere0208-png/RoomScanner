/**
 * HORS DES MURS, OU TROP GRAND, ON POSE QUAND MÊME — liste des impasses, lot 3
 * (02/01/2027) : une lampe ou un meuble lâché à côté d'une pièce ne donnait rien,
 * un canapé trop long était refusé. La pièce la plus proche, la plus grande
 * taille qui tient, dites d'un mot, en un seul « Annuler ». À l'écran du plan,
 * sur l'exemple, le studio, le T2, le T3, et des relevés au hasard, graine écrite.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));
import React from 'react';
import { View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { pointInPolygon } from '../src/geometry/appearance';
import { CATALOGUE, catalogItem, type CatalogItem } from '../src/geometry/catalogue';
import { fitsInRoom, meubleDansLaPiece, roomParts, solDesMurs, type Pt } from '../src/geometry/floorplan';
import { battantsDesPortes, meublesQuiBloquent } from '../src/geometry/passage';
import { rubanPeripherique, rubanQuiTient } from '../src/geometry/ruban';
import { taillesPlusPetites } from '../src/geometry/taillesPlusPetites';
import { Toolbar2D } from '../src/screens/result/ResultToolbar';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { useAstuce } from '../src/ui/astuce';
import { hasard, PRETS, RELEVES } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
const CADRE = { x: 12, y: 160, w: 366, h: 560 };
let arbre: TestRenderer.ReactTestRenderer | null = null;
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  act(() => useUsage.setState({ modeElec: false }));
  jest.useRealTimers();
});
const passer = (ms = 1000) => act(() => void jest.advanceTimersByTime(ms));
const taire = () => act(() => useAstuce.setState({ courante: null, file: [] }));
const dit = () => useAstuce.getState().courante?.texte ?? '';
const plan = () => arbre!.root.findAllByType(FloorplanEditor)[0];
const ecran = (elec = false) => {
  act(() => useUsage.setState({ modeElec: elec }));
  act(() => void (arbre = TestRenderer.create(<ResultScreen />)));
  act(() => {
    for (const n of plan().findAllByType(View)) n.props.onLayout?.({ nativeEvent: { layout: { width: CADRE.w, height: CADRE.h } } });
  });
  const hote = plan().findAll((n) => n.instance && typeof n.instance.measureInWindow === 'function')[0];
  hote.instance.measureInWindow = (rendre: (...c: number[]) => void) => rendre(CADRE.x, CADRE.y, CADRE.w, CADRE.h);
  passer();
  taire();
};
const page = (p: Pt) => {
  const m = plan().findAll((n) => typeof n.props.mapping?.toPx === 'function')[0].props.mapping;
  const px = m.toPx(p);
  return { x: px.x + CADRE.x, y: px.y + CADRE.y };
};
const lacher = (item: CatalogItem, p: Pt) => {
  const feuille = arbre!.root.findByType(FurnitureSheet).props;
  const la = page(p);
  act(() => feuille.onGlisser(item, la));
  passer(50);
  act(() => arbre!.root.findByType(FurnitureSheet).props.onLacher(item, la));
  passer();
};
const pieces = () => roomParts(st().walls, st().rooms).filter((p) => p.surface);
const chez = (p: Pt) => pieces().find((x) => pointInPolygon(p, x.surface!.pts))?.roomId;
const PLANS: [string, () => void][] = Object.entries(PRETS);
/** Quatre points à côté du plan, à moins d'un mètre d'une façade. */
const dehors = (): Pt[] => {
  const pts = st().walls.flatMap((w) => [w.a, w.b]);
  const [x0, x1] = [Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x))];
  const [z0, z1] = [Math.min(...pts.map((p) => p.z)), Math.max(...pts.map((p) => p.z))];
  return [{ x: x0 - 0.6, z: z0 + 1.2 }, { x: x1 + 0.6, z: z1 - 1.2 }, { x: x0 + 1.5, z: z0 - 0.6 }, { x: x1 - 1.5, z: z1 + 0.6 }];
};

describe.each(PLANS)('%s', (_nom, ouvrir) => {
  it('une lampe touchée dehors : dans la pièce la plus proche, dite, un « Annuler »', () => {
    act(ouvrir);
    act(() => useScanStore.setState({ ceiling: [] }));
    ecran(true);
    for (const kind of ['dcl', 'spot', 'daaf'] as const)
      for (const p of dehors()) {
        const avant = st().ceiling;
        act(() => arbre!.root.findByType(Toolbar2D).props.setPendingCeiling(kind));
        act(() => plan().props.onPlaceAt(p));
        expect([kind, p, st().ceiling.length]).toEqual([kind, p, avant.length + 1]);
        const neuve = st().ceiling[st().ceiling.length - 1];
        const surface = pieces().find((x) => x.roomId === neuve.roomId)!.surface!;
        expect([kind, p, chez(neuve.at)]).toEqual([kind, p, neuve.roomId]);
        expect(pointInPolygon(neuve.at, surface.nu ?? surface.pts)).toBe(true);
        expect(dit()).toMatch(/plus proche/);
        taire();
        passer();
        if (kind !== 'daaf') continue;
        act(() => st().undo());
        expect(st().ceiling).toEqual(avant);
      }
  });

  it('un meuble lâché dehors : rentré, entier dans la pièce, un « Annuler »', () => {
    act(ouvrir);
    act(() => useScanStore.setState({ objects: [] }));
    ecran();
    for (const [i, cle] of ['canape2', 'armoire2p', 'chaise', 'lit140'].entries())
      for (const p of [dehors()[i]]) {
        lacher(catalogItem(cle)!, p);
        const [o] = st().objects;
        expect([cle, p, !!o]).toEqual([cle, p, true]);
        const contour = pieces().find((x) => x.roomId === o.roomId)!.surface!.pts;
        expect([cle, p, (meubleDansLaPiece(o, [contour])?.depasse ?? 9) < 0.03]).toEqual([cle, p, true]);
        expect(dit()).not.toBe('');
        act(() => st().undo());
        expect(st().objects).toEqual([]);
        taire();
        passer();
      }
  });
});

describe('trop grand : la taille qui tient', () => {
  const dessiner = (l: number, p: number, nom: string) => {
    act(() => {
      st().reset();
      st().commencerAuClavier();
      st().poserUnePiece(l, p, nom);
      useScanStore.setState({ screen: 'result' });
    });
  };
  it.each([
    ['canape4', 2.5, 2.6, 'Séjour', 'canape3', 'Canapé 3 places, faute de place.'],
    ['canape4', 2, 2.1, 'Séjour', 'canape2', 'Canapé 2 places, faute de place.'],
    ['lit180', 1.8, 2.6, 'Chambre', 'lit160', 'Lit 160, faute de place.'],
    ['buffet', 1.7, 1.7, 'Entrée', 'buffet', 'Buffet de 1,50\u00a0m, faute de place.'],
    ['tableRepas', 1.3, 1.5, 'Cuisine', 'tableRepas', 'Table à manger de 1,20\u00a0m, faute de place.'],
  ])('%s dans %s × %s m (%s) : %s', (cle, l, p, nom, modele, mot) => {
    dessiner(l, p, nom);
    ecran();
    const tuile = () => arbre!.root.findByType(FurnitureSheet).props;
    act(() => tuile().onPick(catalogItem(cle)!));
    passer();
    expect([st().objects.map((o) => o.modele), dit()]).toEqual([[modele], mot]);
    // Un appui pour en changer.
    expect(useAstuce.getState().courante?.action?.label).toBe('Changer');
    act(() => useAstuce.getState().courante!.action!.faire());
    passer();
    expect(tuile().visible).toBe(true);
    act(() => st().undo());
    expect(st().objects).toEqual([]);
  });
});

it('faute de place, la taille qui laisse la porte s’ouvrir, s’il y en a une', () => {
  act(() => st().ouvrirExemple());
  const bureau = pieces().find((p) => st().rooms.find((r) => r.id === p.roomId)!.name === 'Bureau')!;
  const vide = st().objects.filter((o) => o.roomId !== bureau.roomId);
  const gene = (cle: string) => {
    act(() => useScanStore.setState({ objects: vide }));
    act(() => void st().addObject(catalogItem(cle)!, bureau.labelAt.x, bureau.labelAt.z, true));
    const [o] = st().objects.filter((x) => x.roomId === bureau.roomId);
    return [o?.modele, meublesQuiBloquent(battantsDesPortes(st().openings, st().walls, st().rooms), o ? [o] : [], solDesMurs(st().walls)).size > 0];
  };
  // À sa taille, le choix de la personne reste ; replié, l'app choisit bien.
  expect(gene('canape3')).toEqual(['canape3', true]);
  const libres = ['canape2'].filter((c) => !gene(c)[1]);
  expect(libres).toEqual(['canape2']);
  expect(gene('canape4')).toEqual(['canape2', false]);
});

describe('le catalogue entier, dans des pièces au hasard', () => {
  it('chaque taille de repli existe, rapetisse, et garde sa famille', () => {
    for (const i of CATALOGUE.flatMap((f) => f.items)) {
      let avant = i.w * i.d + 1e-9;
      const replis = taillesPlusPetites(i);
      for (const { item, dit: mot } of replis) {
        expect([i.key, mot, item.category, mot.includes('undefined')]).toEqual([i.key, mot, i.category, false]);
        expect([i.key, item.w * item.d < i.w * i.d]).toEqual([i.key, true]);
        if (item.key === replis[0].item.key) {
          expect([i.key, mot, item.w * item.d <= avant]).toEqual([i.key, mot, true]);
          avant = item.w * item.d;
        }
      }
    }
  });

  it.each(Object.entries(RELEVES).flatMap(([n, f]) => [1].map((g): [string, number, () => void] => [n, g, () => f(g, g * 17)])))('%s, graine %s : vide ou pleine, posé entier ou refusé d’un mot, jamais refusé si une taille tient', (_n, g, ouvrir) => {
    ouvrir();
    const h = hasard(g);
    const items = CATALOGUE.flatMap((f) => f.items).filter((i) => taillesPlusPetites(i).length > 0 && !/tableau|miroir|rideau|store|voilage|tapis|credence|tete/i.test(i.key));
    const niveau = st().niveauCourant;
    for (let k = 0; k < 12; k++) {
      // Vide une fois sur deux, sinon ce que les précédents ont laissé.
      if (k % 4 === 0) useScanStore.setState({ objects: [] });
      const ici = roomParts(st().walls.filter((w) => (w.niveau ?? 0) === niveau), st().rooms.filter((r) => (r.niveau ?? 0) === niveau)).filter((p) => p.surface);
      const piece = ici[Math.floor(h() * ici.length)];
      const item = items[Math.floor(h() * items.length)];
      const vide = !st().objects.some((o) => o.roomId === piece.roomId);
      passer();
      const avant = st().objects;
      const id = st().addObject(item, piece.labelAt.x, piece.labelAt.z, true);
      const o = st().objects.find((x) => x.id === id);
      if (o) {
        expect([k, item.key, (meubleDansLaPiece(o, [piece.surface!.pts])?.depasse ?? 9) < 0.03]).toEqual([k, item.key, true]);
        passer();
        st().undo();
        expect([k, item.key, st().objects]).toEqual([k, item.key, avant]);
        st().redo();
      } else {
        expect([k, item.key, st().objects === avant || st().objects.length === avant.length]).toEqual([k, item.key, true]);
        if (vide) expect([k, item.key, [item, ...taillesPlusPetites(item).map((t) => t.item)].every((i) => !fitsInRoom({ width: i.w + 0.6, depth: i.d + 0.6 }, piece.surface!.pts))]).toEqual([k, item.key, true]);
      }
    }
  });
});

it('ruban LED à un retrait trop grand : le plus grand qui tienne, au centimètre', () => {
  for (const [l, p, voulu] of [[0.9, 2, 0.6], [1.2, 1.2, 0.6], [5, 4, 0.6], [0.8, 3, 1]] as const) {
    const contour = [{ x: 0, z: 0 }, { x: l, z: 0 }, { x: l, z: p }, { x: 0, z: p }];
    const tient = rubanQuiTient(contour, voulu)!;
    expect(tient.trace).toEqual(rubanPeripherique(contour, tient.retrait));
    if (tient.retrait < voulu) expect(rubanPeripherique(contour, tient.retrait + 0.01)).toBeNull();
    else expect(tient.retrait).toBe(voulu);
  }
});
