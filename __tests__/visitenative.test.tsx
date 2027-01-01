/**
 * L'EXPLORATION, QUAND LE NATIF EST LÀ — la scène part une fois, la caméra à
 * chaque pas, et le JavaScript ne peint plus rien.
 *
 * Le banc d'à côté (`explorationecran`) tourne SANS natif : il voit la vue
 * en JavaScript, celle qui tient lieu sur le banc d'essai. Ici on monte un
 * doublet de la vue SceneKit et l'on vérifie ce que le téléphone, lui,
 * recevra : des triangles prêts AVANT qu'on entre, la caméra à hauteur
 * d'œil, qui avance avec la manette — et aucune vue JavaScript derrière,
 * sans quoi on paierait les deux.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
jest.mock('react-native-room-scan', () => ({
  RoomScan: {
    isSupported: jest.fn(async () => false),
    start: jest.fn(async () => undefined),
    stop: jest.fn(async () => ({ surfaces: [], objects: [], modelPath: '' })),
    pause: jest.fn(() => undefined),
    resume: jest.fn(() => undefined),
    cameraStatus: jest.fn(async () => 'granted'),
    takePhoto: jest.fn(async () => null),
    readPhoto: jest.fn(async () => null),
    deletePhotos: jest.fn(async () => 0),
    startHeading: jest.fn(async () => false),
    stopHeading: jest.fn(async () => false),
    heading: jest.fn(async () => null),
    sharePDF: jest.fn(async () => true),
    shareText: jest.fn(async () => true),
    shareFile: jest.fn(async () => true),
    viewModel: jest.fn(async () => false),
  },
  scanEvents: {
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    removeAllListeners: jest.fn(),
  },
  laserEvents: {
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    removeAllListeners: jest.fn(),
  },
  RoomScanView: 'RoomScanView',
  // Le doublet de la vue SceneKit : un élément hôte, qui garde ses props.
  RoomScanVisite: 'RoomScanVisite',
  // La régie : elle reçoit la caméra à chaque image (voir `poserCameraDeVisite`).
  poserCameraDeVisite: (cle: string, camera: number[]) => {
    mockRegie.push({ cle, camera });
    return true;
  },
}));
/** Ce que la régie native a reçu, dans l'ordre. */
const mockRegie: { cle: string; camera: number[] }[] = [];

import React from 'react';
import { Presse } from '../src/components/Presse';
import { TouchableOpacity, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ResultScreen } from '../src/screens/ResultScreen';
import { Iso3DView } from '../src/components/Iso3DView';
import { useScanStore } from '../src/store/scanStore';
import { HAUTEUR_OEIL } from '../src/geometry/exploration';
import { PAR_TRIANGLE } from '../src/geometry/visite3d';
import {
  PERIODE_NATIF,
  RAYON_MANETTE,
  SENSIBILITE,
  cadenceDeMarche,
} from '../src/components/Exploration';
import {
  SNAPSHOT_OBJECTS,
  SNAPSHOT_OPENINGS,
  SNAPSHOT_ROOMS,
  SNAPSHOT_WALLS,
} from '../src/export/snapshotFixture';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

function monter() {
  mockRegie.length = 0;
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({
      screen: 'result',
      scanName: 'Appartement',
      walls: SNAPSHOT_WALLS,
      openings: SNAPSHOT_OPENINGS,
      objects: SNAPSHOT_OBJECTS,
      rooms: SNAPSHOT_ROOMS.map((r, i) => ({
        id: r.id,
        name: `Pièce ${i + 1}`,
        floor: null,
        wallIds: r.wallIds,
      })),
      fixtures: [],
      ceiling: [],
      photos: [],
    });
    t = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of t.root.findAllByType(View)) {
      if (typeof n.props.onLayout === 'function') {
        n.props.onLayout({ nativeEvent: { layout: { width: 390, height: 520 } } });
      }
    }
  });
  act(() => jest.advanceTimersByTime(400));
  arbre = t;
  return t;
}

const presser = (t: TestRenderer.ReactTestRenderer, label: string) => {
  const b = t.root
    .findAll((n) => n.type === TouchableOpacity || n.type === Presse)
    .find((n) => n.props.accessibilityLabel === label);
  expect(b).toBeDefined();
  act(() => b!.props.onPress());
  act(() => jest.advanceTimersByTime(50));
  // Les commandes de la visite arrivent avec son image.
  if (label === 'Visiter') act(() => natif(t).props.onPremiereImage());
};

/** La vue SceneKit, telle que le natif la recevrait. */
const natif = (t: TestRenderer.ReactTestRenderer) =>
  t.root.findAll((n) => (n.type as unknown) === 'RoomScanVisite')[0];
/**
 * LA CAMÉRA QUE LE TÉLÉPHONE MONTRE : la dernière posée par la régie, ou, tant
 * qu'on n'a pas bougé, celle d'entrée.
 */
const vueNative = (t: TestRenderer.ReactTestRenderer): number[] =>
  mockRegie.length ? mockRegie[mockRegie.length - 1].camera : (natif(t).props.camera as number[]);

const touche = (id: number, x: number, y: number) => ({
  identifier: id,
  pageX: x,
  pageY: y,
  locationX: x,
  locationY: y,
});
const evenement = (touches: ReturnType<typeof touche>[]) => ({
  nativeEvent: { touches, changedTouches: touches, pageX: 0, pageY: 0, timestamp: Date.now() },
});
/** La vue des deux pouces — voir `explorationecran.test.tsx`. */
const pouces = (t: TestRenderer.ReactTestRenderer) =>
  t.root
    .findAllByType(View)
    .find(
      (n) =>
        n.props.accessibilityLabel === 'Marcher et regarder' &&
        typeof n.props.onResponderGrant === 'function',
    )!;
/** Le pouce gauche pousse vers le haut pendant `ms`, puis se lève. */
const marcher = (t: TestRenderer.ReactTestRenderer, ms: number) => {
  const z = pouces(t);
  act(() => {
    z.props.onStartShouldSetResponder(evenement([touche(0, 120, 900)]));
    z.props.onResponderGrant(evenement([touche(0, 120, 900)]));
    z.props.onResponderMove(evenement([touche(0, 120, 850)]));
  });
  act(() => jest.advanceTimersByTime(ms));
  act(() => z.props.onResponderRelease(evenement([])));
  act(() => jest.advanceTimersByTime(100));
};

describe('la scène part vers SceneKit', () => {
  it('des triangles et des sols, prêts à l’ouverture', () => {
    const t = monter();
    presser(t, 'Visiter');
    const v = natif(t);
    expect(v).toBeDefined();
    expect(v.props.maillage.length).toBeGreaterThan(0);
    expect(v.props.maillage.length % PAR_TRIANGLE).toBe(0);
    expect(v.props.sols.length).toBeGreaterThan(0);
    expect(typeof v.props.fond).toBe('string');
    expect(v.props.fond).toMatch(/^#[0-9a-fA-F]{6}$/);
  });

  it('porte les plinthes au pied des murs', () => {
    const t = monter();
    presser(t, 'Visiter');
    const src: number[] = natif(t).props.maillage;
    let bandes = 0;
    for (let i = 0; i + PAR_TRIANGLE <= src.length; i += PAR_TRIANGLE) {
      const ys = [src[i + 1], src[i + 4], src[i + 7]];
      if (Math.min(...ys) > -1e-6 && Math.max(...ys) > 0.05 && Math.max(...ys) < 0.1) bandes += 1;
    }
    expect(bandes).toBeGreaterThan(8);
  });

  it('la caméra est à hauteur d’œil, six nombres', () => {
    const t = monter();
    presser(t, 'Visiter');
    const cam = natif(t).props.camera as number[];
    expect(cam).toHaveLength(6);
    expect(cam[1]).toBeCloseTo(HAUTEUR_OEIL, 6);
    expect(cam.every((x) => Number.isFinite(x))).toBe(true);
    // L'ouverture, en degrés : ni une meurtrière, ni un fisheye.
    expect(cam[5]).toBeGreaterThan(40);
    expect(cam[5]).toBeLessThan(140);
  });

  it('et rien n’est peint en JavaScript derrière', () => {
    const t = monter();
    presser(t, 'Visiter');
    expect(t.root.findAllByType(Iso3DView).some((n) => !!n.props.pov)).toBe(false);
  });

  it('la manette fait avancer la caméra native, dans le sens du regard', () => {
    const t = monter();
    presser(t, 'Visiter');
    const avant = vueNative(t);
    marcher(t, 600);
    const apres = vueNative(t);
    const dx = apres[0] - avant[0];
    const dz = apres[2] - avant[2];
    expect(Math.hypot(dx, dz)).toBeGreaterThan(0.1);
    const f = { x: Math.sin(avant[3]), z: Math.cos(avant[3]) };
    expect((dx * f.x + dz * f.z) / Math.hypot(dx, dz)).toBeGreaterThan(0.8);
    // La scène, elle, n'a pas bougé d'un nombre : c'est la même référence.
    expect(natif(t).props.maillage).toBe(natif(t).props.maillage);
  });

  it('la scène ne se recalcule pas à chaque pas', () => {
    const t = monter();
    presser(t, 'Visiter');
    const maille = natif(t).props.maillage;
    marcher(t, 300);
    expect(natif(t).props.maillage).toBe(maille);
  });

  /*
    LA CAMÉRA NE PASSE PLUS PAR LES PROPRIÉTÉS — relevé du patron : « la visite
    est bug encore plus qu'avant pour le déplacement ». Chaque propriété
    changée faisait reconvertir le maillage entier par la couche de
    compatibilité, soixante fois par seconde. La caméra part par la régie,
    à la clé de la vue ; les propriétés ne bougent plus de toute la marche.
  */
  it('la caméra part par la régie : les propriétés ne bougent plus en marchant', () => {
    const t = monter();
    presser(t, 'Visiter');
    const props = natif(t).props;
    const entree = props.camera;
    marcher(t, 600);
    expect(mockRegie.length).toBeGreaterThan(10);
    expect(typeof natif(t).props.cle).toBe('string');
    expect(mockRegie.every((r) => r.cle === natif(t).props.cle)).toBe(true);
    // Ni la caméra d'entrée, ni la scène n'ont été renvoyées.
    expect(natif(t).props.camera).toBe(entree);
    expect(natif(t).props.maillage).toBe(props.maillage);
    expect(natif(t).props.meubles).toBe(props.meubles);
  });

  it('et la marche prend son élan, puis s’arrête net au lever du pouce', () => {
    const t = monter();
    presser(t, 'Visiter');
    const z = pouces(t);
    act(() => {
      z.props.onStartShouldSetResponder(evenement([touche(0, 120, 900)]));
      z.props.onResponderGrant(evenement([touche(0, 120, 900)]));
      z.props.onResponderMove(evenement([touche(0, 120, 842)]));
    });
    // Les premiers pas sont plus courts que ceux d'après : l'élan.
    const pas = (ms: number) => {
      const a = vueNative(t);
      act(() => jest.advanceTimersByTime(ms));
      const b = vueNative(t);
      return Math.hypot(b[0] - a[0], b[2] - a[2]);
    };
    const debut = pas(30);
    pas(200);
    const lance = pas(30);
    expect(debut).toBeLessThan(lance);
    // Au lever, on s'arrête en moins de deux dixièmes de seconde.
    act(() => z.props.onResponderRelease(evenement([])));
    act(() => jest.advanceTimersByTime(200));
    expect(pas(500)).toBeLessThan(1e-6);
  });
});

/*
  MARCHER ET TOURNER EN MÊME TEMPS — relevé du patron : « le déplacement se
  coupe lorsqu'on change en même temps la vue dans la visite ».

  Le banc rejoue ce qu'iOS envoie vraiment : pendant que seul le pouce du
  regard bouge, la liste de TOUS les doigts (`touches`) redonne le pouce de
  la marche à sa position d'arrivée. Relire cette liste ramenait la manette
  au centre, et la marche s'arrêtait. Seuls les doigts de l'événement
  (`changedTouches`) comptent désormais.
*/
describe('marcher et tourner en même temps', () => {
  const ev = (changes: ReturnType<typeof touche>[], toutes: ReturnType<typeof touche>[]) => ({
    nativeEvent: { touches: toutes, changedTouches: changes, pageX: 0, pageY: 0, timestamp: Date.now() },
  });

  it('tourner la vue ne coupe pas la marche', () => {
    const t = monter();
    presser(t, 'Visiter');
    const z = pouces(t);
    const depart = vueNative(t);
    // Le pouce gauche se pose et pousse vers le haut : on avance.
    act(() => {
      z.props.onStartShouldSetResponder(ev([touche(0, 120, 900)], [touche(0, 120, 900)]));
      z.props.onResponderGrant(ev([touche(0, 120, 900)], [touche(0, 120, 900)]));
      z.props.onResponderMove(ev([touche(0, 120, 850)], [touche(0, 120, 850)]));
    });
    act(() => jest.advanceTimersByTime(300));
    const enMarche = vueNative(t);
    // Le pouce droit se pose, puis tourne — et iOS redonne le gauche à sa
    // position d'arrivée dans la liste complète.
    const gaucheFige = touche(0, 120, 900);
    act(() => {
      z.props.onResponderStart(ev([touche(1, 300, 500)], [gaucheFige, touche(1, 300, 500)]));
    });
    for (let i = 1; i <= 10; i++) {
      act(() => {
        z.props.onResponderMove(ev([touche(1, 300 + i * 6, 500)], [gaucheFige, touche(1, 300 + i * 6, 500)]));
        jest.advanceTimersByTime(30);
      });
    }
    const apres = vueNative(t);
    // On a tourné…
    expect(apres[3]).not.toBeCloseTo(enMarche[3], 3);
    // …et l'on a CONTINUÉ d'avancer pendant ce temps.
    const pendant = Math.hypot(apres[0] - enMarche[0], apres[2] - enMarche[2]);
    expect(pendant).toBeGreaterThan(0.05);
    expect(Math.hypot(enMarche[0] - depart[0], enMarche[2] - depart[2])).toBeGreaterThan(0.05);
    act(() => z.props.onResponderRelease(ev([touche(0, 120, 850), touche(1, 360, 500)], [])));
    act(() => jest.advanceTimersByTime(100));
  });

  /*
    LE GESTE DÉCLARÉ FINI, UN POUCE ENCORE POSÉ — relevé du patron : « un
    déplacement se coupe lorsqu'on tourne en même temps puis qu'on lâche que
    la partie du regard ». Sur le téléphone, React Native peut envoyer
    `onResponderRelease` dès qu'un doigt sur deux se lève. Le banc le rejoue
    tel quel : le regard se lève, la vue perd la main, la marche continue ;
    son prochain mouvement redonne la main sans rien perdre de sa force, et
    sa levée — vue n'ayant plus la main — l'arrête.
  */
  it('lâcher le regard ne coupe pas la marche, même si le geste est déclaré fini', () => {
    const t = monter();
    presser(t, 'Visiter');
    const z = pouces(t);
    const marche = touche(0, 120, 850);
    act(() => {
      z.props.onResponderGrant(ev([touche(0, 120, 900)], [touche(0, 120, 900)]));
      z.props.onResponderMove(ev([marche], [marche]));
      z.props.onResponderStart(ev([touche(1, 300, 500)], [marche, touche(1, 300, 500)]));
    });
    for (let i = 1; i <= 5; i++) {
      act(() => {
        z.props.onResponderMove(ev([touche(1, 300 + i * 8, 500)], [marche, touche(1, 300 + i * 8, 500)]));
        jest.advanceTimersByTime(40);
      });
    }
    // Le regard se lève — et React Native déclare le geste entier fini.
    const leve = ev([touche(1, 340, 500)], [marche]);
    act(() => {
      z.props.onResponderEnd(leve);
      z.props.onResponderRelease(leve);
      z.props.onTouchEnd(leve);
    });
    const parcours = (ms: number) => {
      const a = vueNative(t);
      act(() => jest.advanceTimersByTime(ms));
      const b = vueNative(t);
      return Math.hypot(b[0] - a[0], b[2] - a[2]);
    };
    // Le pouce de la marche, immobile, pousse toujours : on avance à fond.
    expect(parcours(300)).toBeGreaterThan(0.3);
    // Il bouge d'un point : la vue reprend la main, la manette garde sa force.
    const bouge = touche(0, 121, 849);
    act(() => {
      z.props.onResponderGrant(ev([bouge], [bouge]));
      z.props.onResponderMove(ev([bouge], [bouge]));
    });
    expect(parcours(300)).toBeGreaterThan(0.3);
    // Il se lève alors que la vue n'a plus la main : on s'arrête quand même.
    act(() => {
      z.props.onResponderRelease(ev([bouge], []));
      z.props.onTouchEnd(ev([bouge], []));
    });
    act(() => jest.advanceTimersByTime(250));
    expect(parcours(300)).toBeLessThan(1e-6);
  });

  it('et la marche levée la première laisse le regard tourner', () => {
    const t = monter();
    presser(t, 'Visiter');
    const z = pouces(t);
    const marche = touche(0, 120, 850);
    act(() => {
      z.props.onResponderGrant(ev([touche(0, 120, 900)], [touche(0, 120, 900)]));
      z.props.onResponderMove(ev([marche], [marche]));
      z.props.onResponderStart(ev([touche(1, 460, 500)], [marche, touche(1, 460, 500)]));
    });
    // La marche se lève, geste déclaré fini : le regard, lui, continue.
    const leve = ev([marche], [touche(1, 460, 500)]);
    act(() => {
      z.props.onResponderEnd(leve);
      z.props.onResponderRelease(leve);
    });
    const avant = vueNative(t)[3];
    for (let i = 1; i <= 5; i++) {
      act(() => {
        const r = touche(1, 460 + i * 10, 500);
        z.props.onResponderGrant(ev([r], [r]));
        z.props.onResponderMove(ev([r], [r]));
        jest.advanceTimersByTime(30);
      });
    }
    expect(Math.abs(vueNative(t)[3] - avant)).toBeGreaterThan(0.3);
    act(() => z.props.onTouchEnd(ev([touche(1, 510, 500)], [])));
    act(() => jest.advanceTimersByTime(300));
  });

  it('lever le pouce du regard laisse marcher ; lever celui de la marche arrête', () => {
    const t = monter();
    presser(t, 'Visiter');
    const z = pouces(t);
    act(() => {
      z.props.onResponderGrant(ev([touche(0, 120, 900)], [touche(0, 120, 900)]));
      z.props.onResponderMove(ev([touche(0, 120, 850)], [touche(0, 120, 850)]));
      z.props.onResponderStart(ev([touche(1, 300, 500)], [touche(0, 120, 850), touche(1, 300, 500)]));
    });
    act(() => jest.advanceTimersByTime(200));
    // Le regard se lève : la marche continue.
    act(() => z.props.onResponderEnd(ev([touche(1, 300, 500)], [touche(0, 120, 850)])));
    const a = vueNative(t);
    act(() => jest.advanceTimersByTime(300));
    const b = vueNative(t);
    expect(Math.hypot(b[0] - a[0], b[2] - a[2])).toBeGreaterThan(0.05);
    // La marche se lève : on s'arrête — l'élan retombe en moins de deux
    // dixièmes de seconde.
    act(() => z.props.onResponderEnd(ev([touche(0, 120, 850)], [])));
    act(() => jest.advanceTimersByTime(250));
    const c = vueNative(t);
    act(() => jest.advanceTimersByTime(300));
    const d = vueNative(t);
    expect(Math.hypot(d[0] - c[0], d[2] - c[2])).toBeLessThan(1e-6);
  });
});

/*
  LA SENSIBILITÉ — relevé du patron : « augmente la sensibilité des
  mouvements de la visite ». Se retourner demandait trois balayages, et la
  pleine marche un pouce étiré d'un centimètre et demi.
*/
describe('la visite répond au moindre geste', () => {
  const ev = (changes: ReturnType<typeof touche>[], toutes: ReturnType<typeof touche>[]) => ({
    nativeEvent: { touches: toutes, changedTouches: changes, pageX: 0, pageY: 0, timestamp: Date.now() },
  });

  it('cent points de pouce droit tournent la tête de plus de cinquante degrés', () => {
    const t = monter();
    presser(t, 'Visiter');
    const z = pouces(t);
    const avant = vueNative(t);
    act(() => {
      z.props.onStartShouldSetResponder(ev([touche(1, 460, 500)], [touche(1, 460, 500)]));
      z.props.onResponderGrant(ev([touche(1, 460, 500)], [touche(1, 460, 500)]));
    });
    for (let i = 1; i <= 10; i++) {
      act(() => {
        z.props.onResponderMove(ev([touche(1, 460 + i * 10, 500)], [touche(1, 460 + i * 10, 500)]));
        jest.advanceTimersByTime(20);
      });
    }
    act(() => z.props.onResponderRelease(ev([touche(1, 560, 500)], [])));
    act(() => jest.advanceTimersByTime(100));
    const apres = vueNative(t);
    expect(Math.abs(apres[3] - avant[3])).toBeGreaterThan((50 * Math.PI) / 180);
    // Et un petit geste reste un petit regard : jamais plus d'un demi-tour
    // pour cent points.
    expect(Math.abs(apres[3] - avant[3])).toBeLessThan(Math.PI / 2);
  });

  it('la pleine marche sous un pouce qui glisse de quarante-quatre points', () => {
    const parcouru = (pousse: number) => {
      const t = monter();
      presser(t, 'Visiter');
      const z = pouces(t);
      const a = vueNative(t);
      act(() => {
        z.props.onStartShouldSetResponder(ev([touche(0, 120, 900)], [touche(0, 120, 900)]));
        z.props.onResponderGrant(ev([touche(0, 120, 900)], [touche(0, 120, 900)]));
        z.props.onResponderMove(ev([touche(0, 120, 900 - pousse)], [touche(0, 120, 900 - pousse)]));
      });
      act(() => jest.advanceTimersByTime(600));
      const b = vueNative(t);
      act(() => z.props.onResponderRelease(ev([touche(0, 120, 900 - pousse)], [])));
      act(() => jest.advanceTimersByTime(100));
      act(() => arbre?.unmount());
      arbre = null;
      return Math.hypot(b[0] - a[0], b[2] - a[2]);
    };
    const court = parcouru(RAYON_MANETTE);
    const etire = parcouru(90);
    expect(court).toBeGreaterThan(0.2);
    expect(court).toBeCloseTo(etire, 2);
    expect(RAYON_MANETTE).toBeLessThanOrEqual(44);
    expect(SENSIBILITE).toBeGreaterThanOrEqual(0.009);
  });
});

describe('la cadence en natif', () => {
  it('une image par rafraîchissement quand le téléphone suit', () => {
    expect(PERIODE_NATIF).toBe(16);
    expect(cadenceDeMarche(3, PERIODE_NATIF)).toBe(16);
    expect(cadenceDeMarche(40, PERIODE_NATIF)).toBe(60);
  });
});
