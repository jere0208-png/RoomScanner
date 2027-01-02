/**
 * UNE DISTANCE IMPOSSIBLE NE LAISSE RIEN DERRIÈRE ELLE (vote 100) — « 9,9 » dont seul le « 9 »
 * avait placé l'objet : « OK » le laissait à neuf centimètres du mur. Il revient où il était.
 */
jest.mock('react-native-room-scan', () => ({
  scanEvents: { addListener: () => ({ remove() {} }) }, RoomScan: {}, RoomScanVisite: null, saitTenir: () => true,
  tenirUnObjet: (o: object) => mockTenu.push(['tenir', o]), bougerUnObjet: (...a: unknown[]) => mockTenu.push(['bouger', ...a]), lacherUnObjet: jest.fn(), estomperDesObjets: jest.fn(),
}));
const mockTenu: unknown[][] = [];
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}), removeItem: jest.fn(async () => {}) }));
import React from 'react';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { PoserAuMur, type AppuiSurLeMur } from '../src/components/mur/PoserAuMur';
import { objetNeuf } from '../src/components/mur/articles';
import { Text } from '../src/components/Texte';
import { catalogItem } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import { cameraOrbite } from '../src/geometry/maquette3d';
import { faceDePose, poseSurLeMur } from '../src/geometry/poserAuMur';
import { vueDuMur } from '../src/geometry/vueDuMur';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as WallSeg;
const PIECE = [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 4), mur('s', 4, 4, 0, 4), mur('o', 0, 4, 0, 0)];
const layout = { w: 393, h: 852 };
const FACE = faceDePose(PIECE, 'n', { x: 2, z: 2 })!;
const V = vueDuMur(FACE, layout, { haut: 127, bas: 300 });
const orbite = cameraOrbite(V.vue, V.cadre.centre, V.cadre.rayon, layout, 2.5);
const relais = { current: null } as React.MutableRefObject<AppuiSurLeMur | null>;
let r: ReactTestRenderer;
beforeEach(() => {
  jest.useFakeTimers();
  mockTenu.length = 0;
  st().reset();
  const o = objetNeuf(catalogItem('etagereFlottante')!, 'r', FACE, { x: 2, y: 1.4, w: 1, h: 0.25, d: 0.22 }, 0);
  useScanStore.setState({ screen: 'result', walls: PIECE, openings: [], objects: [o], rooms: [{ id: 'r', name: 'Salon', wallIds: ['n', 'e', 's', 'o'], floor: null }] as never });
  act(() => {
    r = renderer.create(
      <PoserAuMur vue={{ cle: 'c', orbite, layout, scene: { meubles: [], appareils: [], rooms: [] } as never, posee: true, decaler: jest.fn(), rendre: jest.fn() }}
        ouvert={{ mur: 'n', vers: { x: 2, z: 2 }, piece: 'r', cadre: V.cadre, entier: true, pied: V.pied, pres: false, enFace: [], objet: o.id }}
        relais={relais} onHors={jest.fn()} onFinir={jest.fn()} onCadrer={jest.fn()} />,
    );
  });
});
afterEach(() => { act(() => r.unmount()); jest.useRealTimers(); });

const toucher = (q: (p: Record<string, unknown>) => boolean) => act(() => { r.root.findAll((n) => typeof n.props.onPress === 'function' && q(n.props))[0].props.onPress(); });
const nomme = (l: string) => toucher((p) => p.accessibilityLabel === l);
const touche = (k: string) => nomme(k === ',' ? 'Virgule' : k === '⌫' ? 'Effacer' : k);
const pause = () => act(() => { jest.advanceTimersByTime(800); });
/** `|` : on s'arrête assez longtemps pour que l'objet se place. */
const taper = (t: string) => { for (const k of t) if (k === '|') pause(); else touche(k); };
const pave = () => r.root.findAll((n) => n.props.accessibilityLabel === 'Virgule').length > 0;
const ok = () => { nomme('OK'); if (pave()) nomme('OK'); };
const ici = () => poseSurLeMur(FACE, st().objects[0], 0);
const distance = (cle: string) => r.root.findAll((n) => n.props.testID === `distance-${cle}` && typeof n.props.onPress === 'function')[0].props.accessibilityLabel as string;
const ecrits = () => r.root.findAllByType(Text).map((t) => [t.props.children].flat(5).join('')).join(' | ');

/** Le premier chiffre passe, la suite non : trop loin, trop haut, trop long, et trop court. */
const IMPOSSIBLES: [string, string][] = [['gauche', '9|,9|'], ['gauche', '9|9|9|'], ['droite', '9|,9|'], ['droite', '30|0|0|'], ['sol', '9|,9|'], ['sol', '50|0|'], ['longueur', '90|0|'], ['longueur', '90|⌫|']];

describe.each(IMPOSSIBLES)('« %s », tapé %s', (cle, saisie) => {
  const sorties: [string, () => void][] = [
    ['OK', ok],
    ['Terminer', () => nomme('Terminer')],
    ['un appui sur le mur', () => act(() => relais.current!(200, 300))],
  ];
  it.each(sorties)('%s : la distance et l’objet d’avant', (_n, sortir) => {
    const avant = st().objects;
    toucher((p) => p.testID === `distance-${cle}`);
    taper(saisie);
    sortir();
    expect(st().objects).toBe(avant);
    // Ce que la carte graphique montre est à sa place aussi (la hauteur se compte depuis celle où elle l'a bâti).
    const dernier = mockTenu[mockTenu.length - 1];
    if (cle !== 'longueur') expect(dernier.find((x) => Array.isArray(x))).toEqual([avant[0].transform[12], expect.closeTo(0, 6), avant[0].transform[14]]);
  });
  it('l’objet revient dès le refus, et l’on dit pourquoi', () => {
    const d = distance(cle);
    toucher((p) => p.testID === `distance-${cle}`);
    taper(saisie);
    expect(distance(cle)).toBe(d);
    expect(ecrits()).toMatch(/au plus|au moins/);
  });
});

it('une distance possible se garde, même tapée sans attendre, par « OK », « Terminer » ou le mur', () => {
  for (const sortir of [ok, () => act(() => relais.current!(200, 300)), () => nomme('Terminer')]) {
    toucher((p) => p.testID === 'distance-gauche');
    taper('9|0');
    sortir();
    expect(ici().x).toBeCloseTo(1.4, 2);
    act(() => st().undo());
    expect(ici().x).toBeCloseTo(2, 2);
  }
});
it('tapée sans pause, l’impossible ne laisse pas son premier chiffre', () => {
  for (const sortir of [() => act(() => relais.current!(200, 300)), () => nomme('Terminer')]) {
    const avant = st().objects;
    toucher((p) => p.testID === 'distance-gauche');
    taper('9|,9');
    sortir();
    expect(st().objects).toBe(avant);
  }
});
it('effacée en entier, puis OK : rien n’a changé', () => {
  const avant = st().objects;
  toucher((p) => p.testID === 'distance-gauche');
  taper('90|⌫⌫|');
  expect(ici().x).toBeCloseTo(2, 2);
  ok();
  expect(st().objects).toBe(avant);
});
it('« 1, » puis OK vaut 1 m ; « 9, » dit pourquoi et rend la place', () => {
  toucher((p) => p.testID === 'distance-gauche');
  taper('1,|');
  nomme('OK');
  expect(pave()).toBe(false);
  expect(ici().x).toBeCloseTo(1.5, 2);
  const avant = st().objects;
  toucher((p) => p.testID === 'distance-gauche');
  taper('9|,');
  ok();
  expect(st().objects).toBe(avant);
});
it('après un refus, une distance possible se tape encore', () => {
  toucher((p) => p.testID === 'distance-gauche');
  taper('9|,9|⌫⌫⌫|70|');
  ok();
  expect(ici().x).toBeCloseTo(1.2, 2);
});
