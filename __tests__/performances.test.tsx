/**
 * LES PERFORMANCES — ce qui suit le doigt ne paie plus pour le reste.
 *
 * Relevé du patron : « dans la continuité, cherche à améliorer les
 * performances de l'app ». Mesuré avant d'agir (T2 de l'exemple, 16 murs,
 * 32 appareils) : un glisser de mur relançait à chaque image les pièces, les
 * cheminements, le devis et le diagnostic — une quinzaine de millisecondes
 * sur un ordinateur, plusieurs fois plus sur l'iPhone, pour un budget de 16 ms
 * par image. Ce banc tient ce qui a été corrigé, pour que la prochaine
 * retouche ne le défasse pas :
 *
 *   — les listes d'un étage gardent leur référence tant que rien ne change
 *     (`filtrerAuNiveau`) : un meuble qu'on glisse ne refait plus les murs ;
 *   — les analyses attendent que le doigt se lève (`store/geste`) ;
 *   — la sauvegarde ne resérialise que les plans modifiés, et relit la
 *     bibliothèque d'un seul appel ;
 *   — la vue du plan, les poignées de coin, les vignettes, les icônes ;
 *   — et, côté iPhone, ce qui tournait pour rien (voir le dernier bloc).
 */
const mockDisque = new Map<string, string>();
const mockEcritures: string[] = [];
const mockMultiGet = jest.fn(async (cles: string[]) => cles.map((k) => [k, mockDisque.get(k) ?? null] as const));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    mockEcritures.push(k);
    mockDisque.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockDisque.delete(k);
  }),
  multiGet: (cles: string[]) => mockMultiGet(cles),
}));

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { filtrerAuNiveau } from '../src/geometry/floorplan';
import {
  FIN_DU_GESTE_MS,
  finirLeGeste,
  pasDeGeste,
  useFigePendantLeGeste,
  useGeste,
} from '../src/store/geste';
import { empreinteDe, resetPersistCache, useScanStore } from '../src/store/scanStore';

const lire = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('un étage garde ses listes', () => {
  const mur = (id: string, niveau?: number) => ({ id, niveau });
  it('rien de filtré : la liste elle-même, et la même à chaque appel', () => {
    const jeu = {
      walls: [mur('a'), mur('b')],
      openings: [],
      rooms: [{ id: 'r', wallIds: ['a', 'b'] }],
      fixtures: [{ id: 'f', wallId: 'a' }],
      photos: [],
      objects: [{ id: 'o', roomId: 'r' }],
      ceiling: [],
    };
    const un = filtrerAuNiveau(jeu as never, 0) as unknown as typeof jeu;
    expect(un.walls).toBe(jeu.walls);
    expect(un.fixtures).toBe(jeu.fixtures);
    // Un meuble qu'on glisse : seule sa liste change ; les murs restent les mêmes.
    const deux = filtrerAuNiveau({ ...jeu, objects: [{ id: 'o', roomId: 'r' }] } as never, 0) as unknown as typeof jeu;
    expect(deux.walls).toBe(un.walls);
    expect(deux.rooms).toBe(un.rooms);
    expect(deux.objects).not.toBe(un.objects);
  });

  it('un bâtiment à étages : filtré juste, et le même résultat d’un appel à l’autre', () => {
    const walls = [mur('a', 0), mur('b', 1)];
    const jeu = { walls, openings: [], rooms: [], fixtures: [{ id: 'f', wallId: 'b' }], photos: [], objects: [], ceiling: [] };
    const haut = filtrerAuNiveau(jeu as never, 1) as unknown as typeof jeu;
    expect(haut.walls.map((w) => w.id)).toEqual(['b']);
    expect(haut.fixtures.map((f) => f.id)).toEqual(['f']);
    expect((filtrerAuNiveau(jeu as never, 1) as unknown as typeof jeu).walls).toBe(haut.walls);
    expect((filtrerAuNiveau(jeu as never, 0) as unknown as typeof jeu).fixtures).toEqual([]);
  });
});

describe('les analyses attendent que le doigt se lève', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    finirLeGeste();
    jest.useRealTimers();
  });

  it('un pas de geste ouvre le geste ; le silence le ferme', () => {
    pasDeGeste();
    expect(useGeste.getState().enCours).toBe(true);
    act(() => {
      jest.advanceTimersByTime(FIN_DU_GESTE_MS - 50);
    });
    pasDeGeste();
    act(() => {
      jest.advanceTimersByTime(FIN_DU_GESTE_MS - 50);
    });
    expect(useGeste.getState().enCours).toBe(true);
    act(() => {
      jest.advanceTimersByTime(60);
    });
    expect(useGeste.getState().enCours).toBe(false);
  });

  it('une valeur figée pendant le geste, rafraîchie au lâcher', () => {
    const Lecteur = ({ v }: { v: number }) => <Text>{String(useFigePendantLeGeste(v))}</Text>;
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      t = TestRenderer.create(<Lecteur v={1} />);
    });
    act(() => pasDeGeste());
    act(() => t.update(<Lecteur v={2} />));
    act(() => t.update(<Lecteur v={3} />));
    expect(t.root.findByType(Text).props.children).toBe('1');
    act(() => {
      jest.advanceTimersByTime(FIN_DU_GESTE_MS + 10);
    });
    expect(t.root.findByType(Text).props.children).toBe('3');
    act(() => t.unmount());
  });

  it('un geste continu du magasin le signale', () => {
    act(() => {
      useScanStore.getState().reset();
      useScanStore.setState({
        walls: [{ id: 'm', type: 'wall', a: { x: 0, z: 0 }, b: { x: 3, z: 0 }, height: 2.5, yCenter: 1.25 }] as never,
      });
    });
    useScanStore.getState().moveWallPoint('m', 'b', { x: 3.2, z: 0 });
    expect(useGeste.getState().enCours).toBe(true);
  });

  it('l’écran du plan lit le plan figé pour ses analyses, et la visite aussi', () => {
    const plan = lire('src/screens/ResultScreen.tsx');
    expect(plan).toContain('const fige = useFigePendantLeGeste({');
    expect(plan).toContain('marquerCuisines(fige.rooms, fige.parts, fige.objects)');
    expect(plan).toMatch(/planRoutes\(fige\.walls, piecesDesCircuits, fige\.parts, fige\.fixtures/);
    expect(plan).toMatch(/checkPlan\(fige\.walls, fige\.rooms, fige\.openings\)/);
    expect(lire('src/components/Exploration.tsx')).toContain('useFigePendantLeGeste(useMemo(');
  });
});

describe('la sauvegarde n’écrit que ce qui a changé', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockDisque.clear();
    mockEcritures.length = 0;
    resetPersistCache();
  });
  afterEach(() => jest.useRealTimers());

  it('un plan inchangé n’est ni resérialisé ni réécrit', () => {
    const a = { id: 'a', name: 'A', walls: [], updatedAt: 1 };
    const b = { id: 'b', name: 'B', walls: [], updatedAt: 1 };
    act(() => {
      useScanStore.setState({ saves: [a, b] as never });
    });
    // Un renommage passe par le magasin : seul le plan renommé change d'objet.
    useScanStore.getState().renameSave('b', 'B2');
    jest.advanceTimersByTime(700);
    const planA = useScanStore.getState().saves.find((x) => x.id === 'a');
    const serialise = jest.spyOn(JSON, 'stringify');
    useScanStore.getState().renameSave('b', 'B3');
    jest.advanceTimersByTime(700);
    // Le plan A n'a pas bougé : il n'est ni resérialisé, ni réécrit.
    expect(serialise.mock.calls.some(([x]) => x === planA)).toBe(false);
    expect(serialise.mock.calls.some(([x]) => (x as { id?: string })?.id === 'b')).toBe(true);
    serialise.mockRestore();
    expect(mockEcritures.filter((k) => k.endsWith('.a')).length).toBe(1);
  });

  it('l’empreinte distingue deux contenus et reconnaît le même', () => {
    expect(empreinteDe('{"a":1}')).toBe(empreinteDe('{"a":1}'));
    expect(empreinteDe('{"a":1}')).not.toBe(empreinteDe('{"a":2}'));
  });

  it('la bibliothèque se relit d’un seul appel groupé', () => {
    const source = lire('src/store/scanStore.ts');
    expect(source).toContain('const bruts = await lireLesCles(ids.map(scanKey));');
    expect(source).toMatch(/if \(deja && deja\.ref === s && deja\.quand === s\.updatedAt\) continue;/);
  });
});

describe('le reste de l’écran du plan', () => {
  it('la vue du plan vit dans une référence : pas de second rendu au lâcher', () => {
    const plan = lire('src/screens/ResultScreen.tsx');
    expect(plan).not.toMatch(/useState<VuePlan>/);
    expect(plan).toContain('onView={memoriserVuePlan}');
  });

  it('une poignée de coin garde sa clé — et son geste — pendant qu’on la tire', () => {
    const editeur = lire('src/components/FloorplanEditor.tsx');
    // La clé dit le mur et le bout, jamais la position (voir `prisedumur`).
    expect(editeur).toContain('key={`${w.id}:${end}`}');
    expect(editeur).not.toMatch(/\[corner\.wallId, corner\.end, corner\.x, corner\.z, mapping, seuil\]/);
  });

  it('la vignette d’un plan ne refait pas le contrôle à chaque rendu', () => {
    expect(lire('src/screens/LibraryScreen.tsx')).toContain('const alertesDesScans = new WeakMap<SavedScan, Set<string>>();');
  });

  it('une icône, un module : plus d’import groupé de Lucide', () => {
    for (const p of ['src/components/CeilingIcon.tsx', 'src/components/WallElevation.tsx', 'src/screens/ResultScreen.tsx']) {
      expect([p, /from 'lucide-react-native';/.test(lire(p))]).toEqual([p, false]);
    }
  });
});

describe('côté iPhone, plus rien ne tourne pour rien', () => {
  const natif = (f: string) => lire(`modules/react-native-room-scan/ios/${f}`);

  it('rien ne se dessine par-dessus la caméra du scan, et la boussole s’arrête avec lui', () => {
    const manager = natif('RoomScanManager.swift');
    // La pose au viseur est partie : RoomPlan a la carte graphique pour lui seul.
    expect(manager).not.toMatch(/SCNView|raycast/);
    expect(manager).toContain('RoomScanCompass.shared.detach()');
  });

  it('le maillage se bâtit hors du fil de l’interface', () => {
    expect(natif('RoomScanManager.swift')).toContain('DispatchQueue.global(qos: .userInitiated).async {');
    expect(natif('RoomScanMaillage.swift')).toContain('static func construire(_ ancres: [ARMeshAnchor])');
  });

  it('les photos à un pixel par point', () => {
    const photo = natif('RoomScanPhoto.swift');
    expect(photo.match(/format: RoomScanPhoto\.pixelParPoint\(\)/g)?.length).toBe(1);
    // La relecture pour le PDF passe par ImageIO, qui compte en pixels.
    expect(photo).toContain('kCGImageSourceThumbnailMaxPixelSize');
  });

  it('la boussole du nord s’allume à l’invitation, et s’éteint après la lecture', () => {
    /*
      Trouvé pendant l'audit : le module natif répond « rien » tant qu'on ne
      l'a pas démarré, et personne ne le démarrait — le bouton nord échouait
      toujours. Elle s'allume au premier appui, s'éteint après la lecture, et
      au départ de l'écran.
    */
    const editeur = lire('src/components/FloorplanEditor.tsx');
    const debut = editeur.indexOf('RoomScan.startHeading()');
    const lecture = editeur.indexOf('await RoomScan.heading()');
    const fin = editeur.indexOf('RoomScan.stopHeading()', lecture);
    expect(debut).toBeGreaterThan(0);
    expect(lecture).toBeGreaterThan(debut);
    expect(fin).toBeGreaterThan(lecture);
  });

  it('la visite : deux pixels par point, des diffuseurs réutilisés, une coque sans chaînes', () => {
    const visite = natif('RoomScanVisite.swift');
    expect(visite).toContain('vue.contentScaleFactor = min(2, UIScreen.main.scale)');
    // Une seule matière de diffuseur (toujours éteint), créée une fois — pas une par luminaire.
    expect(visite).toContain('private lazy var diffuseurEteint: SCNMaterial');
    expect(visite).not.toMatch(/materiauDeDiffuseur/);
    // La coque des meubles soude ses normales sur une clé entière, pas une chaîne.
    expect(visite).toContain('var cumul: [SIMD3<Int32>: SCNVector3] = [:]');
    expect(visite).not.toMatch(/for p in \[p0, p1, p2\]/);
  });

  it('le scan : les couleurs échantillonnées sans allocation, la photo des murs sans copie', () => {
    const texture = natif('RoomScanTexture.swift');
    expect(texture).toContain('withUnsafeTemporaryAllocation(of: SIMD3<Float>.self, capacity: 9)');
    // Le sol garde son lot en place (un seul accès), renouvelé comme celui des murs.
    expect(texture).toContain('Self.garder(c, dans: &floorTiles[key, default: []])');
    const mur = natif('RoomScanPhotoMur.swift');
    expect(mur).toContain('.priorityRequestLow: true');
    expect(natif('RoomScanCopie.swift')).toContain('contexte.jpegRepresentation(');
  });

  it('l’image d’ARKit repart avant qu’on la redresse, et la boussole ne garde pas la sienne', () => {
    // La copie elle-même se déroule sur un Mac : `tools/essais-swift/copie`.
    const mur = natif('RoomScanPhotoMur.swift');
    // Un seul endroit touche à l'image, dans un bloc qui la rend, et il n'en sort que la copie.
    expect(mur.match(/capturedImage/g)).toHaveLength(1);
    const prendre = mur.slice(mur.indexOf('private func prendre('), mur.indexOf('LA NOTE D\'UNE VUE'));
    expect(prendre).toContain('autoreleasepool');
    expect(prendre).toContain('CopieReduite.copier(');
    expect(prendre).not.toContain('Redressement');
    // Le filé se mesure sur la caméra d'après, sans image retenue, et avant la carte graphique.
    const tick = mur.slice(mur.indexOf('private func tick()'), mur.indexOf('private static func regard('));
    expect(tick.indexOf('filer(mur, vue')).toBeGreaterThan(0);
    expect(tick.indexOf('filer(mur, vue')).toBeLessThan(tick.indexOf('Redressement.jpeg('));
    for (const f of ['RoomScanPhotoMur.swift', 'RoomScanCompass.swift', 'RoomScanTexture.swift', 'RoomScanRelief.swift']) {
      const code = natif(f).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      const prises = code.match(/currentFrame/g)?.length ?? 0;
      expect([f, prises]).toEqual([f, code.match(/autoreleasepool/g)?.length ?? 0]);
    }
  });

  it('la fin du scan écrit sur le disque hors du fil de l’interface', () => {
    const manager = natif('RoomScanManager.swift');
    const livrer = manager.slice(manager.indexOf('private func livrer('), manager.indexOf('// MARK: - RoomCaptureSessionDelegate'));
    const fond = livrer.indexOf('DispatchQueue.global(qos: .userInitiated).async {');
    expect(fond).toBeGreaterThan(0);
    // L'export, la teinte, les photos et l'attente du maillage sont DANS la file de fond.
    for (const geste of ['try exporter(usdzURL)', 'Self.tintModel(at: usdzURL)', 'PhotographeDesMurs.shared.livrer(', 'self.maillageFini.wait']) {
      expect([geste, livrer.indexOf(geste) > fond]).toEqual([geste, true]);
    }
  });

  it('la visite ne se rebâtit que si sa géométrie a changé — et seulement la famille touchée', () => {
    const visite = natif('RoomScanVisite.swift');
    const familles: [string, string, string][] = [
      ['maillage', 'fMaillage', 'bati'],
      ['sols', 'fSols', 'sols'],
      ['orientes', 'fOrientes', 'bati'],
      ['ecorche', 'fEcorche', 'bati'],
      ['legers', 'fLegers', 'bati'],
      ['meubles', 'fMeubles', 'meubles'],
      ['texturees', 'fTexturees', 'images'],
    ];
    for (const [p, f, g] of familles) {
      // Rien de gardé en nombres objets : la propriété ne fait que recevoir.
      const prop = visite.slice(visite.indexOf(`@objc var ${p}: [NSNumber] {`));
      expect(prop.slice(0, 60)).toContain('get { [] }');
      expect(visite).toContain(`set { if Self.recevoir(newValue, dans: &${f}) { rebatir(.${g}) } }`);
    }
    // Le voile change une matière, il ne rebâtit rien.
    expect(visite).toMatch(/didSet \{ if voile != oldValue \{ quandLibre\("[^"]+"\) \{ \[weak self\] in self\?\.appliquerVoile\(\) \} \} \}/);
    // Une seule matière pour tous les liserés.
    expect(visite).toContain('private lazy var matiereContour: SCNMaterial');
    expect(visite).not.toContain('materiauxContour');
  });
});
