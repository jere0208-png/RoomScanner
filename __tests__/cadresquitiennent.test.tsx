/**
 * UN MUR DE CADRES QUI NE TIENT PAS S'ARRANGE SEUL — huit cadres passés « En ligne »
 * sur 76 cm répondaient « Place libre : 76 cm. Il en faut 2,75 m. » : deux chiffres, et
 * rien à faire avec. L'app propose la composition qui tient, et le dit en une phrase.
 */
jest.mock('react-native-room-scan', () => ({
  scanEvents: { addListener: () => ({ remove() {} }) }, RoomScan: {}, RoomScanVisite: null, saitTenir: () => true,
  tenirUnObjet: jest.fn(), bougerUnObjet: jest.fn(), lacherUnObjet: jest.fn(), estomperDesObjets: jest.fn(),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}), removeItem: jest.fn(async () => {}) }));
import React from 'react';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { PoserAuMur, type AppuiSurLeMur } from '../src/components/mur/PoserAuMur';
import { ReglagesMeuble } from '../src/components/ReglagesMeuble';
import { Text } from '../src/components/Texte';
import { catalogItem } from '../src/geometry/catalogue';
import { ARTICLE, DISPOSITIONS, ensembleDe, lire } from '../src/geometry/ensembleDeCadres';
import type { WallSeg } from '../src/geometry/floorplan';
import { cameraOrbite } from '../src/geometry/maquette3d';
import { faceDePose, obstaclesPour, poseSurLeMur, reperesDuMur, tientLa, type FaceDePose } from '../src/geometry/poserAuMur';
import { vueDuMur } from '../src/geometry/vueDuMur';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number, height: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height, yCenter: height / 2 }) as WallSeg;
const layout = { w: 375, h: 667 };
let r: ReactTestRenderer | null = null;
let face: FaceDePose;
const ouvrir = (L: number, h = 2.5) => {
  const murs = [mur('n', 0, 0, L, 0, h), mur('e', L, 0, L, 4, h), mur('s', L, 4, 0, 4, h), mur('o', 0, 4, 0, 0, h)];
  st().reset();
  useScanStore.setState({ screen: 'result', walls: murs, openings: [], objects: [], rooms: [{ id: 'r', name: 'Salon', wallIds: murs.map((w) => w.id), floor: null }] as never });
  face = faceDePose(murs, 'n', { x: L / 2, z: 2 })!;
  const V = vueDuMur(face, layout, { haut: 88, bas: 260 });
  act(() => {
    r = renderer.create(
      <PoserAuMur
        vue={{ cle: 'c', orbite: cameraOrbite(V.vue, V.cadre.centre, V.cadre.rayon, layout, 2.5), layout, scene: { meubles: [], appareils: [], rooms: [] } as never, posee: true, decaler: jest.fn(), rendre: jest.fn() }}
        ouvert={{ mur: 'n', vers: { x: L / 2, z: 2 }, piece: 'r', cadre: V.cadre, entier: true, pied: V.pied, pres: false, enFace: [] }}
        relais={{ current: null } as React.MutableRefObject<AppuiSurLeMur | null>}
        onHors={jest.fn()}
        onFinir={jest.fn()}
        onCadrer={jest.fn()}
      />,
    );
  });
  act(() => r!.root.findAll((n) => typeof n.props.onChoisir === 'function')[0].props.onChoisir(catalogItem(ARTICLE)));
};
const fermer = () => { act(() => r?.unmount()); r = null; };
beforeEach(() => jest.useFakeTimers());
afterEach(() => { fermer(); jest.useRealTimers(); });
const siens = () => st().objects.filter((o) => ensembleDe(o));
const regler = (cle: string, v: string | number) => act(() => r!.root.findByType(ReglagesMeuble).props.onRegler(cle, v));
/** La phrase du bas : elle s'efface d'elle-même, et l'on ne lit que la dernière. */
const mot = () => r!.root.findAllByType(Text).map((t) => [t.props.children].flat(5).join('')).filter((t) => /place|Décalé|au plus|essayez|Il en faut/i.test(t)).join(' | ');
const oublier = () => act(() => { jest.advanceTimersByTime(4000); });
const tous = () => siens().every((o) => tientLa(face, poseSurLeMur(face, o, 0), obstaclesPour(reperesDuMur(face, st().walls, [], st().objects.filter((x) => !ensembleDe(x)), () => '', 0), o.depth)));

it('des cadres mêlés passés en ligne sur un petit mur : la ligne qui tient, et une phrase', () => {
  ouvrir(0.76);
  const depart = siens().length;
  expect(depart).toBeGreaterThanOrEqual(2);
  oublier();
  regler('Disposition', 'ligne');
  expect(lire(siens())).toMatchObject({ disposition: 'ligne', nombre: 3, w: 0.2, h: 0.3 });
  expect(mot()).toBe('3 cadres de 20 × 30 : c’est la place libre.');
  act(() => st().undo());
  expect(siens()).toHaveLength(depart);
});

it('un cadre de plus : de plus petits s’il le faut ; au bout, l’app dit combien', () => {
  ouvrir(1.3);
  regler('Disposition', 'ligne');
  for (let n = siens().length + 1, avant = 0; n <= 9 && avant !== siens().length; n++) {
    avant = siens().length;
    oublier();
    regler('Nombre', avant + 1);
  }
  // 5 × 20 cm et leurs écarts : 1,20 m sur 1,30.
  expect(lire(siens())).toMatchObject({ nombre: 5, w: 0.2 });
  expect(mot()).toBe('5 cadres au plus ici.');
  const avant = st().objects;
  regler('Nombre', 9);
  expect(st().objects).toBe(avant);
});

it('un format plus grand : moins de cadres ; un écart trop large : le plus large qui tient', () => {
  ouvrir(1.3);
  regler('Disposition', 'ligne');
  regler('Format', '50 × 70');
  expect(lire(siens())).toMatchObject({ nombre: 2, w: 0.5, h: 0.7 });
  expect(mot()).toBe('Posé avec 2 cadres : c’est la place libre.');
  oublier();
  regler('Ecart', 20);
  expect(lire(siens()).ecart).toBeCloseTo(0.2, 6);
  regler('Format', '20 × 30');
  regler('Ecart', 5);
  regler('Nombre', 4);
  oublier();
  regler('Ecart', 20);
  expect(lire(siens())).toMatchObject({ nombre: 4, w: 0.2 });
  expect(Math.round(lire(siens()).ecart * 100)).toBe(16);
  expect(mot()).toBe('16 cm d’écart au plus ici.');
});

it('un format qui n’entre pas du tout : rien ne bouge, et une phrase dit quoi faire', () => {
  ouvrir(0.45);
  expect(siens().length).toBeGreaterThanOrEqual(2);
  const avant = st().objects;
  oublier();
  regler('Format', '50 × 70');
  expect(st().objects).toBe(avant);
  expect(mot()).toBe('Pas la place ici : essayez plus petit.');
});

it('un ancien « Mur de cadres » d’un bloc : « Choisir chaque cadre » pose aussi ce qui tient', () => {
  ouvrir(0.76);
  act(() => useScanStore.setState({ objects: [] as never }));
  act(() => r!.root.findAll((n) => typeof n.props.onChoisir === 'function')[0].props.onChoisir(catalogItem('miroirRond')));
  const bloc = st().objects[0].id;
  act(() => useScanStore.setState({ objects: [{ ...st().objects[0], modele: ARTICLE }] as never }));
  act(() => r!.root.findAll((n) => n.props.accessibilityLabel === 'Régler' && typeof n.props.onPress === 'function')[0].props.onPress());
  oublier();
  act(() => r!.root.findAll((n) => n.props.accessibilityLabel === 'Choisir chaque cadre' && typeof n.props.onPress === 'function')[0].props.onPress());
  expect(st().objects.some((o) => o.id === bloc)).toBe(false);
  expect(siens().length).toBeGreaterThanOrEqual(2);
  expect(tous()).toBe(true);
  expect(mot()).toMatch(/^Posé avec \d cadres : c’est la place libre\.$/);
});

/*
  TOUT, PARTOUT : chaque mur, chaque disposition, chaque nombre, chaque format, chaque
  écart. Jamais un refus en deux chiffres ; ce qui est posé tient ; ce qui n'est pas ce
  qu'on a demandé se dit.
*/
it.each([[0.25], [0.5], [0.76], [1.3], [2.2], [5]])('sur %s m, sous 2,50 m et sous 1,90 m', (L) => {
  for (const h of [2.5, 1.9]) {
    ouvrir(L, h);
    expect(mot()).not.toMatch(/Il en faut|Place libre :/);
    if (siens().length === 0) {
      expect(mot()).toBe('Pas la place ici : essayez un autre mur.');
      fermer();
      continue;
    }
    for (const d of DISPOSITIONS) {
      for (const [cle, l] of [['Nombre', [2, 5, 9]], ['Format', ['20 × 30', '30 × 40', '50 × 70']], ['Ecart', [2, 5, 20]]] as [string, (string | number)[]][]) {
        for (const v of l) {
          oublier();
          regler('Disposition', d.valeur);
          oublier();
          regler(cle, v);
          const c = lire(siens());
          const eu = cle === 'Nombre' ? c.nombre : cle === 'Format' ? `${Math.round(c.w * 100)} × ${Math.round(c.h * 100)}` : Math.round(c.ecart * 100);
          expect([L, h, d.valeur, cle, v, tous(), /Il en faut|Place libre :/.test(mot())]).toEqual([L, h, d.valeur, cle, v, true, false]);
          if (eu !== v) expect([L, h, d.valeur, cle, v, mot()]).toEqual([L, h, d.valeur, cle, v, expect.stringMatching(/place|au plus ici|essayez/)]);
        }
      }
    }
    fermer();
  }
}, 60000);
