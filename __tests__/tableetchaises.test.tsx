/**
 * LA TABLE ET SES CHAISES FORMENT UN ENSEMBLE — étirer, dupliquer, remplacer,
 * choisir à plusieurs, aligner, annuler. Glisser et tourner : voir
 * `tablequiemmene.test.tsx`. Qui est « autour » : voir `tablee.test.ts`.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));

import React from 'react';
import { Rect } from 'react-native-svg';
import { View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import type { ObjectData } from 'react-native-room-scan';
import { SideHandle } from '../src/components/FloorplanEditor';
import { SelectionMeublesBar } from '../src/components/SelectionMeublesBar';
import { catalogItem } from '../src/geometry/catalogue';
import { facesDesMurs, type WallSeg } from '../src/geometry/floorplan';
import { seGenent } from '../src/geometry/niche';
import { poserLibre } from '../src/geometry/poser';
import { emmenerLesChaises } from '../src/geometry/tablee';
import { ResultScreen } from '../src/screens/ResultScreen';
import { finirLeGeste, mettreEnVol, useEnVol } from '../src/store/geste';
import { libelleDuRetour } from '../src/store/libelleDuGeste';
import { cleDuDernierRetour, meublesDuDernierRetour, useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r1', deuxFaces: true,
});
/** Un séjour de 8 × 8. */
const MURS = [mur('n', 0, 0, 8, 0), mur('e', 8, 0, 8, 8), mur('s', 8, 8, 0, 8), mur('w', 0, 8, 0, 0)];
function meuble(id: string, modele: string, x: number, z: number, cap = 0, plus: object = {}): ObjectData {
  const m = catalogItem(modele)!;
  const [c, s] = [Math.cos((cap * Math.PI) / 180), Math.sin((cap * Math.PI) / 180)];
  return {
    id, category: m.category, modele, roomId: 'r1', width: m.w, depth: m.d, height: m.h, baseWidth: m.w, baseDepth: m.d,
    transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, m.h / 2, z, 1], ...plus,
  } as ObjectData;
}
/** 1,60 × 0,90 : deux chaises par grand côté. */
const REPAS = () => [
  meuble('t', 'tableRepas', 4, 4),
  meuble('a', 'chaise', 3.6, 3.25, 180),
  meuble('b', 'chaise', 4.4, 3.25, 180),
  meuble('c', 'chaise', 3.6, 4.75, 0),
  meuble('d', 'chaise', 4.4, 4.75, 0),
];
const st = () => useScanStore.getState();
const le = (id: string) => st().objects.find((o) => o.id === id)!;
const r2 = (n: number) => Math.round(n * 100) / 100;
/** Sa place vue de la table. */
const ecart = (id: string, t = 't') => ({ x: r2(le(id).transform[12] - le(t).transform[12]), z: r2(le(id).transform[14] - le(t).transform[14]) });
const chevauchements = (objets: readonly ObjectData[]) =>
  objets.flatMap((o, i) => objets.slice(0, i).filter((x) => o.category === 'chair' && x.category === 'chair' && seGenent(o, x)).map((x) => `${x.id}/${o.id}`));
const poser = (objects: ObjectData[]) => {
  act(() => {
    st().reset();
    useScanStore.setState({ walls: MURS, openings: [], objects, rooms: [{ id: 'r1', name: 'Séjour', floor: null, wallIds: ['n', 'e', 's', 'w'] }] as never });
  });
};
beforeEach(() => poser(REPAS()));
let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  mettreEnVol(null);
  finirLeGeste();
});
const annuler = () => {
  act(() => st().undo());
  return libelleDuRetour(cleDuDernierRetour()!, meublesDuDernierRetour());
};

describe('Étirer la table', () => {
  it('chacune garde son côté et son écart au bord ; sa place le long du bord suit la longueur', () => {
    st().resizeObject('t', 2.4, 1.1);
    expect(['a', 'b', 'c', 'd'].map((id) => ecart(id))).toEqual([{ x: -0.6, z: -0.85 }, { x: 0.6, z: -0.85 }, { x: -0.6, z: 0.85 }, { x: 0.6, z: 0.85 }]);
    expect(st().objects).toHaveLength(5);
  });

  it('rétrécie, elles se serrent sans se chevaucher, et débordent autant des deux bouts', () => {
    st().resizeObject('t', 0.7, 0.9);
    expect(chevauchements(st().objects)).toEqual([]);
    const [a, b] = [ecart('a'), ecart('b')];
    expect(a.x).toBeCloseTo(-b.x, 2);
    expect(a.z).toBe(-0.75);
  });

  it('très étroite : celles qui étaient glissées dessous ressortent des deux côtés', () => {
    poser([meuble('t', 'tableRepas', 4, 4), meuble('a', 'chaise', 4, 3.7, 180), meuble('c', 'chaise', 4, 4.3, 0)]);
    st().resizeObject('t', 1.6, 0.4);
    expect(chevauchements(st().objects)).toEqual([]);
    expect(ecart('a').z).toBeCloseTo(-ecart('c').z, 2);
  });

  it('une chaise en bout de table suit le bout', () => {
    poser([...REPAS(), meuble('e', 'chaise', 5.1, 4, -90)]);
    st().resizeObject('t', 2, 0.9);
    expect(ecart('e')).toEqual({ x: 1.3, z: 0 });
  });

  it('ronde, elles gardent leur angle et leur écart', () => {
    poser([meuble('t', 'tableRonde', 4, 4), meuble('a', 'chaise', 4, 3.1, 180), meuble('b', 'chaise', 4.9, 4, -90)]);
    st().resizeObject('t', 1.6, 1.6);
    expect([ecart('a'), ecart('b')]).toEqual([{ x: 0, z: -1.1 }, { x: 1.1, z: 0 }]);
  });

  it('tournée, c’est dans son sens à elle', () => {
    poser([meuble('t', 'tableRepas', 4, 4, 90), meuble('a', 'chaise', 4.75, 4.4, -90)]);
    st().resizeObject('t', 1.6, 1.1);
    expect(ecart('a')).toEqual({ x: 0.85, z: 0.4 });
  });

  it('les tabourets d’un îlot aussi, et ils ne l’arrêtent pas', () => {
    const ilot = { ...meuble('t', 'tableRepas', 4, 4), modele: 'ilot', category: 'storage', height: 0.9 } as ObjectData;
    poser([ilot, meuble('a', 'tabouret', 4, 4.6)]);
    st().resizeObject('t', 1.6, 1.3);
    expect(le('t').depth).toBeCloseTo(1.3, 3);
    expect(ecart('a')).toEqual({ x: 0, z: 0.8 });
  });

  it('une chaise écartée ou verrouillée reste où elle est', () => {
    poser([...REPAS(), meuble('loin', 'chaise', 6.5, 4, -90), meuble('fixe', 'chaise', 5.1, 4, -90, { verrou: true })]);
    const avant = [le('loin'), le('fixe')];
    st().resizeObject('t', 2.4, 0.9);
    expect([le('loin'), le('fixe')]).toEqual(avant);
  });

  it('près d’un mur, elles se poussent sans entrer dedans ni l’une dans l’autre', () => {
    for (let n = 0; n < 60; n++) {
      const [x, z] = [1.2 + (n % 6) * 0.25, 1.05 + Math.floor(n / 6) * 0.1];
      const objets = [
        meuble('t', 'tableRepas', x, z), meuble('a', 'chaise', x - 0.4, z - 0.62, 180), meuble('b', 'chaise', x + 0.4, z - 0.62, 180),
        meuble('c', 'chaise', x - 0.4, z + 0.62, 0), meuble('d', 'chaise', x + 0.4, z + 0.62, 0),
      ];
      const faces = facesDesMurs(MURS);
      for (const [w, d] of [[2.2, 0.9], [0.8, 0.9], [1.6, 0.6], [1.9, 1.3]]) {
        const la = emmenerLesChaises({ table: objets[0], chaises: objets.slice(1) }, { ...objets[0], width: w, depth: d }, MURS, faces, objets);
        expect([n, w, d, chevauchements(la)]).toEqual([n, w, d, []]);
        for (const o of la) expect(poserLibre({ x: o.transform[12], z: o.transform[14] }, { width: o.width, depth: o.depth, yaw: 0 }, MURS, faces).valide).toBe(true);
      }
    }
  });

  it('un seul « Annuler », qui dit ce qui revient', () => {
    const avant = st().objects;
    st().resizeObject('t', 2.4, 1.1);
    expect(annuler()).toBe('taille de la table à manger et place de ses 4 chaises');
    expect(st().objects).toEqual(avant);
  });

  it('au doigt, elles se replacent en vol, puis restent là au lâcher', () => {
    const CENT = { toPx: (p: { x: number; z: number }) => ({ x: p.x * 100, y: p.z * 100 }), toMeters: (p: { x: number; y: number }) => ({ x: p.x / 100, z: p.y / 100 }), deltaToMeters: (dx: number, dy: number) => ({ x: dx / 100, z: dy / 100 }), scale: 100, off: { x: 0, y: 0 } } as never;
    const avant = st().objects;
    act(() => {
      arbre = TestRenderer.create(<SideHandle objectId="t" cote="largeur+" at={{ x: 0, y: 0 }} angle={0} normale={{ x: 1, z: 0 }} mapping={CENT} />);
    });
    const h = arbre!.root.findAllByType(View).find((v) => v.props.onResponderMove)!.props;
    let t: Record<string, number | boolean> = { touchActive: true, startPageX: 0, startPageY: 0, startTimeStamp: 1, currentPageX: 0, currentPageY: 0, currentTimeStamp: 1, previousPageX: 0, previousPageY: 0, previousTimeStamp: 1 };
    const ev = (n: number) => ({ nativeEvent: { touches: [], pageX: 0, pageY: 0 }, touchHistory: { touchBank: [t], numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: n } });
    act(() => h.onResponderGrant(ev(1)));
    for (const [i, dx] of [30, 80].entries()) {
      t = { ...t, previousPageX: t.currentPageX, previousTimeStamp: t.currentTimeStamp, currentPageX: dx, currentTimeStamp: 20 + i * 16 };
      act(() => h.onResponderMove(ev(20 + i * 16)));
    }
    const vol = useEnVol.getState();
    expect(vol.objet?.width).toBeCloseTo(2.4, 2);
    const enVol = ['a', 'b', 'c', 'd'].map((id) => r2(vol.suite!.get(id)!.transform[12]));
    expect(enVol).toEqual([3.8, 5, 3.8, 5]);
    act(() => h.onResponderRelease(ev(60)));
    expect(['a', 'b', 'c', 'd'].map((id) => r2(le(id).transform[12]))).toEqual(enVol);
    act(() => st().undo());
    expect(st().objects).toEqual(avant);
  });
});

describe('Remplacer la table', () => {
  it('par une plus grande : les chaises se replacent autour ; par un lit : elles restent', () => {
    st().remplacerMeuble('t', catalogItem('tableOvale')!);
    expect(ecart('a').z).toBeCloseTo(-0.8, 1);
    expect(annuler()).toBe('remplacement de la table ovale et place de ses 4 chaises');
    const chaises = st().objects.slice(1);
    st().remplacerMeuble('t', catalogItem('lit140')!);
    expect(st().objects.slice(1)).toEqual(chaises);
  });
});

describe('Dupliquer la table', () => {
  it('copie le tout à côté, chaque chaise à sa place, sans toucher personne ; un seul « Annuler »', () => {
    const avant = st().objects;
    const id = st().dupliquerMeuble('t')!;
    const copies = st().objects.slice(5);
    expect(copies.map((o) => o.category)).toEqual(['table', 'chair', 'chair', 'chair', 'chair']);
    expect(copies[0].id).toBe(id);
    expect(copies.slice(1).map((c) => ecart(c.id, id))).toEqual(['a', 'b', 'c', 'd'].map((x) => ecart(x)));
    expect(st().objects.slice(0, 5)).toEqual(avant);
    for (const c of copies) for (const o of avant) expect(seGenent(c, o)).toBe(false);
    expect(new Set(st().objects.map((o) => o.id)).size).toBe(10);
    expect(annuler()).toBe('copie de la table à manger et de ses 4 chaises');
    expect(st().objects).toEqual(avant);
  });

  it('les quatre côtés pris, elle va à la place libre la plus proche, dans la pièce', () => {
    poser([...REPAS(), meuble('o1', 'commode', 6.2, 4), meuble('o2', 'commode', 1.8, 4), meuble('o3', 'commode', 4, 6), meuble('o4', 'commode', 4, 1.9)]);
    const n = st().objects.length;
    st().dupliquerMeuble('t');
    const copies = st().objects.slice(n);
    expect(copies).toHaveLength(5);
    for (const c of copies) for (const o of st().objects.slice(0, n)) expect(seGenent(c, o)).toBe(false);
  });

  it('sans la place pour toutes, la table seule, comme avant', () => {
    poser([...REPAS(), ...[1.2, 6.8].flatMap((x) => [0.5, 2.5, 4.5, 6.5].map((z) => meuble(`m${x}${z}`, 'lit160', x, z + 0.5))), meuble('m9', 'lit160', 4, 1.2), meuble('m8', 'lit160', 4, 6.9)]);
    const n = st().objects.length;
    st().dupliquerMeuble('t');
    expect(st().objects.slice(n).map((o) => o.category)).toEqual(['table']);
  });

  it('une table sans chaise : sa copie seule', () => {
    poser([REPAS()[0]]);
    st().dupliquerMeuble('t');
    expect(st().objects).toHaveLength(2);
  });
});

describe('Retirer', () => {
  it('la table seule : ses chaises restent où elles sont, et l’annulation la nomme', () => {
    const chaises = st().objects.slice(1);
    st().removeObject('t');
    expect(st().objects).toEqual(chaises);
    expect(annuler()).toBe('suppression de la table à manger');
  });
});

describe('Choisir plusieurs', () => {
  const barre = () => arbre!.root.findByType(SelectionMeublesBar).props;
  const toucher = (nom: RegExp, n = 0) =>
    act(() => arbre!.root.findAll((x) => x.type === (Rect as unknown) && typeof x.props.onPress === 'function' && nom.test(x.props.accessibilityLabel ?? ''))[n].props.onPress());
  const ouvrir = () => {
    act(() => {
      arbre = TestRenderer.create(<ResultScreen />);
    });
    act(() => {
      for (const v of arbre!.root.findAllByType(View)) v.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 800 } } });
    });
  };
  const plusieurs = () => act(() => arbre!.root.findAll((x) => x.props.accessibilityLabel === 'Choisir plusieurs meubles' && typeof x.props.onPress === 'function')[0].props.onPress());

  it('depuis la table, ses chaises viennent ; une se retire à part ; la table s’en va avec les siennes', () => {
    poser([...REPAS(), meuble('lit', 'lit140', 1.2, 1.5)]);
    ouvrir();
    toucher(/^Meuble Table/);
    plusieurs();
    expect([...barre().ids].sort()).toEqual(['a', 'b', 'c', 'd', 't']);
    // Une table et les siennes : rien à aligner.
    expect(barre().seuls).toBe(1);
    toucher(/^Meuble Chaise/);
    expect(barre().ids).toHaveLength(4);
    toucher(/^Meuble Lit/);
    expect(barre().seuls).toBe(2);
    toucher(/^Meuble Table/);
    expect(barre().ids).toEqual(['lit']);
    toucher(/^Meuble Table/);
    expect(barre().ids).toHaveLength(6);
  });

  it('depuis une chaise : elle seule', () => {
    ouvrir();
    toucher(/^Meuble Chaise/);
    plusieurs();
    expect(barre().ids).toHaveLength(1);
  });
});

describe('À plusieurs', () => {
  it('aligner avec un lit : la table s’aligne, ses chaises la suivent', () => {
    poser([...REPAS(), meuble('lit', 'lit140', 2, 6.5)]);
    const avant = ['a', 'b', 'c', 'd'].map((id) => ecart(id));
    st().alignerMeubles(['t', 'a', 'b', 'c', 'd', 'lit'], 'gauche', 0);
    expect(le('t').transform[12]).toBeCloseTo(le('lit').transform[12] - 0.7 + 0.8, 1);
    expect(['a', 'b', 'c', 'd'].map((id) => ecart(id))).toEqual(avant);
  });

  it('répartir aussi, d’un seul « Annuler »', () => {
    poser([...REPAS(), meuble('g', 'commode', 0.8, 7), meuble('m', 'commode', 7, 7)]);
    const avant = st().objects;
    const places = ['a', 'b', 'c', 'd'].map((id) => ecart(id));
    act(() => useScanStore.setState({ objects: avant.map((o) => (o.id === 't' || o.category === 'chair' ? { ...o, transform: o.transform.map((v, i) => (i === 12 ? v - 0.8 : v)) } : o)) }));
    st().repartirMeubles(['t', 'a', 'b', 'c', 'd', 'g', 'm'], 'horizontal', 0);
    expect(le('t').transform[12]).toBeCloseTo(3.9, 1);
    expect(['a', 'b', 'c', 'd'].map((id) => ecart(id))).toEqual(places);
    expect(annuler()).toBe('répartition de la table à manger et de ses 4 chaises');
  });

  it('déplacer l’ensemble : l’annulation le nomme ; plusieurs meubles se comptent', () => {
    st().deplacerMeubles(['t', 'a', 'b', 'c', 'd'], 0.3, 0);
    expect(annuler()).toBe('déplacement de la table à manger et de ses 4 chaises');
    poser([meuble('l', 'lit140', 2, 2), meuble('m', 'commode', 6, 6, 0, { nom: 'Buffet de mamie' })]);
    st().deplacerMeubles(['l', 'm'], 0.3, 0);
    expect(annuler()).toBe('déplacement de 2 meubles');
    st().setObjectCenter('m', 5, 5);
    expect(annuler()).toBe('déplacement de « Buffet de mamie »');
    act(() => st().redo());
    expect(libelleDuRetour(cleDuDernierRetour()!, meublesDuDernierRetour())).toBe('déplacement de « Buffet de mamie »');
  });
});
