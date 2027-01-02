/**
 * GAINS RAPIDES DU RELEVÉ — revue « Relevé / premier usage ».
 *
 * Neuf retouches de l'écran de scan et de sa fin, chacune tenue ici :
 *
 *   1. après un échec, plus d'« Assemblage… » sans fin : le panneau d'échec
 *      est la seule chose à toucher, l'assemblage qui s'éternise offre une
 *      sortie, et le natif répond tout de suite à « Terminer » ;
 *   2. une vieille erreur ne rouvre plus le scan d'étage ou de pièce ;
 *   3. le Centre de contrôle ne coupe plus le scan ;
 *   4. les messages de fin de scan s'effacent devant la page de fin, et la file attend ;
 *   5. la page de fin d'un étage parle de cet étage ; celle d'un passage
 *      de plus, de cette pièce ;
 *   6. pendant le scan, on rappelle ce qu'on scanne ;
 *   7. la pause explique comment reprendre ;
 *   8. les boutons suivent les marges de l'iPhone ;
 *   9. des mots qui guident : « d'une traite », « Meubles ».
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { readFileSync } from 'fs';
import { join } from 'path';
import { AccessibilityInfo, AppState, StyleSheet, Text, View } from 'react-native';
import { Path } from 'react-native-svg';
import { ICONE_TORCHE } from '../src/ui/iconesOuvertures';
import { Presse } from '../src/components/Presse';
import { RoomScan, scanEvents } from 'react-native-room-scan';
import TestRenderer, { act } from 'react-test-renderer';
import {
  ASSEMBLAGE_TROP_LONG,
  DUREE_CONTEXTE,
  VISEZ_LA_PORTE,
  ScanScreen,
  contexteDuScan,
} from '../src/screens/ScanScreen';
import { HomeScreen } from '../src/screens/HomeScreen';
import { CameraScreen } from '../src/screens/CameraScreen';
import { AstuceHote } from '../src/components/AstuceHote';
import { demarrerComplement, demarrerEtage, useRoomScan } from '../src/native/useRoomScan';
import { useScanStore } from '../src/store/scanStore';
import { useFinDuScan } from '../src/store/finDuScan';
import { usePannes } from '../src/ui/journalPannes';
import { useAccountStore } from '../src/store/accountStore';
import { usePremieresFois } from '../src/store/premieresFois';
import { useUsage } from '../src/store/usage';
import { useAstuce } from '../src/ui/astuce';

const lire = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');
const st = () => useScanStore.getState();

const SOL = -1.3;
let n = 0;
/** Un mur RoomPlan, de (ax, az) à (bx, bz). */
const mur = ([ax, az, bx, bz]: number[]) => {
  const L = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / L;
  const uz = (bz - az) / L;
  return {
    id: `g${++n}-0000`,
    type: 'wall',
    length: L,
    height: 2.5,
    confidence: 'high',
    category: 'wall',
    transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, SOL + 1.25, (az + bz) / 2, 1],
  };
};
/** Une pièce rectangulaire, en quatre murs. */
const rectangle = (x: number, z: number, l: number, p: number) => [
  mur([x, z, x + l, z]),
  mur([x + l, z, x + l, z + p]),
  mur([x + l, z + p, x, z + p]),
  mur([x, z + p, x, z]),
];

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  jest.useRealTimers();
  jest.restoreAllMocks();
});

function monter(el: React.ReactElement) {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(el);
  });
  arbre = t;
  return t;
}

const textes = (t: TestRenderer.ReactTestRenderer) =>
  t.root
    .findAllByType(Text)
    .map((x) => [].concat(x.props.children).filter((c) => typeof c === 'string').join(''));

const parLabel = (t: TestRenderer.ReactTestRenderer, label: string) =>
  t.root.findAll((x) => typeof x.props?.onPress === 'function' && x.props?.accessibilityLabel === label, {
    deep: false,
  });

/** Le scan en cours, sur un magasin propre. */
function enScan(extra: Record<string, unknown> = {}) {
  act(() => {
    st().reset();
    useScanStore.setState({ screen: 'scan', scanning: true, paused: false, processing: false, ...extra } as never);
  });
}

/** Appuie sur « Terminer » et attend la fin du scan. */
async function terminer(t: TestRenderer.ReactTestRenderer) {
  const fin = t.root
    .findAllByType(Presse)
    .find((x) => x.findAllByType(Text).some((y) => y.props.children === 'Terminer'))!;
  await act(async () => {
    await fin.props.onPress();
  });
}

describe('1. après un échec de scan, plus d’écran qui tourne sans fin', () => {
  it('le panneau d’échec est la seule chose à toucher : ni Terminer, ni pause', () => {
    act(() => useUsage.setState({ modeElec: true }));
    enScan({ error: 'RoomCaptureSession.CaptureError error 3.' });
    const t = monter(<ScanScreen />);
    const tx = textes(t);
    expect(tx).toContain('Le relevé n’a pas abouti');
    expect(tx).toContain('Quitter le scan');
    expect(tx).not.toContain('Terminer');
    expect(parLabel(t, 'Mettre en pause')).toHaveLength(0);
    expect(parLabel(t, 'Quitter le scan')).toHaveLength(1);
  });

  it('un assemblage qui s’éternise offre « Quitter le scan », qui sort vraiment', () => {
    jest.useFakeTimers();
    enScan({ processing: true });
    const t = monter(<ScanScreen />);
    expect(textes(t)).toContain('Votre plan arrive…');
    expect(parLabel(t, 'Quitter le scan')).toHaveLength(0);
    act(() => {
      jest.advanceTimersByTime(ASSEMBLAGE_TROP_LONG - 1000);
    });
    expect(parLabel(t, 'Quitter le scan')).toHaveLength(0);
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    const sortie = parLabel(t, 'Quitter le scan');
    expect(sortie).toHaveLength(1);
    act(() => sortie[0].props.onPress());
    expect(st().scanning).toBe(false);
    expect(st().processing).toBe(false);
  });

  it('un assemblage quitté qui aboutit après coup ne touche pas au scan suivant', async () => {
    jest.useFakeTimers();
    let livrer!: (v: unknown) => void;
    (RoomScan.stop as jest.Mock).mockImplementationOnce(() => new Promise((r) => (livrer = r)));
    enScan();
    const t = monter(<ScanScreen />);
    let fin!: Promise<void>;
    act(() => {
      fin = t.root
        .findAllByType(Presse)
        .find((x) => x.findAllByType(Text).some((y) => y.props.children === 'Terminer'))!
        .props.onPress();
    });
    expect(st().processing).toBe(true);
    act(() => {
      jest.advanceTimersByTime(ASSEMBLAGE_TROP_LONG);
    });
    act(() => parLabel(t, 'Quitter le scan')[0].props.onPress());
    // Un autre relevé commence…
    act(() => useScanStore.setState({ screen: 'scan', scanning: true, processing: false } as never));
    // … et l'ancien assemblage finit enfin.
    await act(async () => {
      livrer({ surfaces: rectangle(0, 0, 4, 3), objects: [], modelPath: '' });
      await fin;
    });
    expect(st().screen).toBe('scan');
    expect(st().scanning).toBe(true);
    expect(st().walls).toHaveLength(0);
  });

  it('le natif répond tout de suite à « Terminer » sur une session tombée en panne', () => {
    const m = lire('modules/react-native-room-scan/ios/RoomScanManager.swift');
    // Le drapeau se lève dans didEndWith(error), se baisse à chaque session.
    const finEnErreur = m.slice(m.indexOf('didEndWith data: CapturedRoomData'));
    expect(finEnErreur.slice(0, 700)).toContain('sessionEnPanne = true');
    const demarrer = m.slice(m.indexOf('func start(fresh: Bool'), m.indexOf('private func noterLeTrajet'));
    expect(demarrer).toContain('sessionEnPanne = false');
    // Une promesse abandonnée ne s'enchaîne pas au relevé suivant.
    expect(demarrer).toContain('clearPromise()');
    expect(demarrer).toContain('oublierLesAssemblages()');
    expect(demarrer).toContain('releves.removeAll()');
    const arreter = m.slice(m.indexOf('func stop(resolve:'), m.indexOf('private func lancerLeMaillage'));
    expect(arreter).toMatch(/if enPause \|\| sessionEnPanne \{\s+lancerLeMaillage\(\)\s+livrerSiPret\(\)\s+return/);
    // Et la réponse passe AVANT l'arrêt d'une session déjà close.
    expect(arreter.indexOf('|| sessionEnPanne')).toBeLessThan(arreter.indexOf('fermerLaSession(garderARKit: false)'));
    // Un assemblage d'un relevé quitté se tait : numéro de relevé, vue d'avant muette.
    expect(demarrer).toContain('generationReleve &+= 1');
    expect(m.match(/guard self\.generationReleve == generation else \{ return \}/g)?.length).toBe(3);
    const vue = m.slice(m.indexOf('func makeCaptureView'), m.indexOf('func makeCaptureView') + 600);
    expect(vue).toContain('captureView?.delegate = nil');
    expect(vue.indexOf('captureView?.delegate = nil')).toBeLessThan(vue.indexOf('RoomCaptureView(frame: .zero)'));
  });
});

describe('2. une ancienne erreur ne réapparaît plus au scan suivant', () => {
  beforeEach(() => {
    act(() => {
      st().reset();
      useScanStore.setState({ supported: true, error: 'ancien échec' } as never);
    });
  });

  it('« Scanner une autre pièce » part d’une ardoise propre', async () => {
    await act(async () => {
      await demarrerComplement();
    });
    expect(st().screen).toBe('scan');
    expect(st().error).toBeNull();
  });

  it('« Scanner un étage » aussi', async () => {
    act(() => useAccountStore.setState({ peutCreerPlan: () => true } as never));
    await act(async () => {
      await demarrerEtage(1);
    });
    expect(st().screen).toBe('scan');
    expect(st().error).toBeNull();
  });

  it('« Quitter le scan » d’un scan parti du plan ramène au plan sans l’erreur', () => {
    enScan({ complementEnCours: true, error: 'boom' });
    const t = monter(<ScanScreen />);
    act(() => parLabel(t, 'Quitter le scan')[0].props.onPress());
    expect(st().screen).toBe('result');
    expect(st().error).toBeNull();
  });

  it('l’accueil dit la consigne commune, puis l’oublie en quittant', () => {
    jest.useFakeTimers();
    act(() => {
      useScanStore.setState({ screen: 'home', saves: [], brouillon: null, error: 'boom' } as never);
    });
    const t = monter(<HomeScreen />);
    const tx = textes(t);
    expect(tx).toContain('Le relevé n’a pas abouti');
    expect(tx.some((x) => /Éclairez la pièce.*\(boom\)/.test(x))).toBe(true);
    expect(tx).not.toContain('boom');
    act(() => t.unmount());
    arbre = null;
    expect(st().error).toBeNull();
  });
});

describe('3. le Centre de contrôle ne coupe plus le scan', () => {
  it('« inactive » ne met pas en pause ; l’arrière-plan, si', () => {
    let ecoute: ((e: string) => void) | null = null;
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_t: string, f: (e: string) => void) => {
      ecoute = f;
      return { remove: jest.fn() };
    }) as never);
    enScan();
    monter(<ScanScreen />);
    (RoomScan.pause as jest.Mock).mockClear();
    act(() => ecoute!('inactive'));
    expect(RoomScan.pause).not.toHaveBeenCalled();
    expect(st().paused).toBe(false);
    act(() => ecoute!('active'));
    act(() => ecoute!('background'));
    expect(RoomScan.pause).toHaveBeenCalledTimes(1);
    expect(st().paused).toBe(true);
  });
});

describe('4. les messages de fin de scan sont lus', () => {
  beforeEach(() => {
    act(() => {
      useAstuce.setState({ courante: null, file: [] });
      useFinDuScan.getState().fermer();
      usePremieresFois.setState({ charge: true, vues: [] } as never);
      useUsage.setState({ modeElec: false });
    });
  });
  afterEach(() => act(() => useUsage.setState({ modeElec: true })));

  it('aucun bandeau : la page de fin s’ouvre, et la mesure du scan reste au diagnostic', async () => {
    (RoomScan.stop as jest.Mock).mockResolvedValueOnce({
      surfaces: rectangle(0, 0, 4, 3),
      objects: [],
      modelPath: '',
      energie: { secondes: 134, batterie: 4, thermique: 'frais' },
    });
    enScan({ saves: [] });
    const t = monter(<ScanScreen />);
    await terminer(t);
    expect(useFinDuScan.getState().fin).toMatchObject({ genre: 'neuf', incomplet: false });
    const a = useAstuce.getState();
    expect([a.courante, ...a.file].filter(Boolean)).toEqual([]);
    expect(usePannes.getState().dernierScan).toMatchObject({ secondes: 134, batterie: 4, thermique: 'frais' });
  });

  it('la file des astuces attend « Continuer avec ce plan »', () => {
    act(() => {
      useScanStore.setState({ screen: 'result' } as never);
      useFinDuScan.getState().montrer({ genre: 'neuf', niveau: 0, incomplet: false, plan: null, nom: st().scanName });
      useAstuce.getState().poser({ texte: 'Pensez à enregistrer' });
    });
    const t = monter(<AstuceHote />);
    expect(textes(t)).not.toContain('Pensez à enregistrer');
    act(() => useFinDuScan.getState().fermer());
    expect(textes(t)).toContain('Pensez à enregistrer');
  });
});

describe('5. la page de fin parle de ce qu’on vient de scanner', () => {
  beforeEach(() => {
    act(() => {
      useAstuce.setState({ courante: null, file: [] });
      useFinDuScan.getState().fermer();
    });
  });

  it('un étage se juge seul : le rez-de-chaussée parfait ne cache pas un étage ouvert', async () => {
    enScan();
    act(() => {
      st().addRoomBox(5, 4, 'Séjour');
      useScanStore.setState({ etageEnCours: 1, screen: 'scan', scanning: true } as never);
    });
    (RoomScan.stop as jest.Mock).mockResolvedValueOnce({ surfaces: rectangle(0, 0, 4, 3).slice(0, 3), objects: [], modelPath: '' });
    const t = monter(<ScanScreen />);
    await terminer(t);
    expect(useFinDuScan.getState().fin).toMatchObject({ genre: 'etage', niveau: 1, incomplet: true });
  });

  it('une pièce de plus : la page est la sienne, et tout y est', async () => {
    enScan();
    act(() => {
      st().addRoomBox(3, 3, 'Chambre');
      useScanStore.setState({ complementEnCours: true, screen: 'scan', scanning: true } as never);
    });
    (RoomScan.stop as jest.Mock).mockResolvedValueOnce({ surfaces: rectangle(20, 0, 4, 3), objects: [], modelPath: '', passages: 1 });
    const t = monter(<ScanScreen />);
    await terminer(t);
    expect(useFinDuScan.getState().fin).toMatchObject({ genre: 'complement', niveau: 0, incomplet: false });
  });
});

describe('6. pendant le scan, on rappelle ce qu’on scanne', () => {
  it('le contexte : étage et dossier, pièce raccordée ou à placer, rien pour un relevé neuf', () => {
    const base = { etageEnCours: null, complementEnCours: false, scanName: 'Chantier Dupont', passagesDuPlanOuvert: () => true };
    expect(contexteDuScan(base)).toBeNull();
    expect(contexteDuScan({ ...base, etageEnCours: 1 })).toBe('1er étage · Chantier Dupont');
    expect(contexteDuScan({ ...base, complementEnCours: true })).toBe('Scannez la pièce à ajouter');
    expect(contexteDuScan({ ...base, complementEnCours: true, passagesDuPlanOuvert: () => false })).toBe(
      'Pièce ajoutée · à placer ensuite sur le plan',
    );
  });

  it('la pastille s’affiche en entrant et s’efface après quelques secondes', () => {
    jest.useFakeTimers();
    enScan({ etageEnCours: 1, scanName: 'Chantier Dupont' });
    const t = monter(<ScanScreen />);
    expect(textes(t)).toContain('1er étage · Chantier Dupont');
    act(() => {
      jest.advanceTimersByTime(DUREE_CONTEXTE);
    });
    expect(textes(t)).not.toContain('1er étage · Chantier Dupont');
  });

  describe('l’iPhone cherche d’abord la pièce d’avant', () => {
    const CHERCHE = { complementEnCours: true, chercheLaPieceDAvant: true, passagesDuPlanOuvert: () => true };
    const vrai = useScanStore.getState().passagesDuPlanOuvert;
    afterEach(() => act(() => useScanStore.setState({ passagesDuPlanOuvert: vrai, chercheLaPieceDAvant: false } as never)));

    it('dès l’ouverture, on dit quoi viser, entier et à voix haute ; trouvée ou non, le scan commence', () => {
      jest.useFakeTimers();
      const voix = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => undefined);
      enScan(CHERCHE);
      const t = monter(<ScanScreen />);
      expect(textes(t)).toContain(VISEZ_LA_PORTE);
      expect(textes(t)).not.toContain('Scannez la pièce à ajouter');
      expect(voix).toHaveBeenCalledWith(VISEZ_LA_PORTE, { queue: true });
      expect(t.root.findAllByType(Text).find((x) => x.props.children === VISEZ_LA_PORTE)!.props.numberOfLines).toBeUndefined();
      act(() => useScanStore.setState({ chercheLaPieceDAvant: false }));
      expect(textes(t)).not.toContain(VISEZ_LA_PORTE);
      expect(textes(t)).toContain('Scannez la pièce à ajouter');
      // Toute sa durée, comptée depuis le vrai début du scan.
      act(() => { jest.advanceTimersByTime(DUREE_CONTEXTE - 100); });
      expect(textes(t)).toContain('Scannez la pièce à ajouter');
      act(() => { jest.advanceTimersByTime(200); });
      expect(textes(t)).not.toContain('Scannez la pièce à ajouter');
    });

    it('un appel, le premier mur, ou un téléphone muet : elle ne reste jamais', () => {
      jest.useFakeTimers();
      for (const fin of [() => st().setPaused(true), () => st().applyLiveUpdate({ wallCount: 1, objectCount: 0, doorCount: 0, windowCount: 0 } as never), () => jest.advanceTimersByTime(12000)]) {
        enScan(CHERCHE);
        const t = monter(<ScanScreen />);
        expect(textes(t)).toContain(VISEZ_LA_PORTE);
        act(() => { fin(); });
        expect(textes(t)).not.toContain(VISEZ_LA_PORTE);
        act(() => t.unmount());
      }
    });

    it('l’iPhone le dit en partant, puis par évènement ; une pièce sans carte n’en parle pas', async () => {
      const Sonde = () => (useRoomScan(), null);
      monter(<Sonde />);
      const entendre = (scanEvents.addListener as unknown as jest.Mock).mock.calls.filter(([nom]) => nom === 'onRaccord').pop()![1];
      const dire = (cherche: boolean) => act(() => entendre({ cherche }));
      act(() => useScanStore.setState({ passagesDuPlanOuvert: () => true } as never));
      for (const carte of [true, false]) {
        (RoomScan.startAdditional as jest.Mock).mockResolvedValueOnce(carte);
        await act(async () => demarrerComplement());
        expect(st().chercheLaPieceDAvant).toBe(carte);
      }
      dire(true);
      expect(st().chercheLaPieceDAvant).toBe(true);
      dire(false);
      expect(st().chercheLaPieceDAvant).toBe(false);
      // En pause, un battement en retard ne la ramène pas.
      act(() => st().setPaused(true));
      dire(true);
      expect(st().chercheLaPieceDAvant).toBe(false);
    });
  });

  it('texte grossi : elle passe à la ligne au lieu de déborder de l’écran', () => {
    enScan({ complementEnCours: true });
    const mot = monter(<ScanScreen />).root.findAllByType(Text).find((x) => x.props.children === 'Pièce ajoutée · à placer ensuite sur le plan')!;
    expect(mot.props.numberOfLines).toBe(2);
    expect(mot.props.maxFontSizeMultiplier).toBeLessThanOrEqual(1.5);
    let n = mot.parent!;
    while (typeof n.type !== 'string') n = n.parent!;
    expect(StyleSheet.flatten(n.props.style).maxWidth).toBe('92%');
  });

  it('le premier mur trouvé ne la fait pas partir : elle tient trois secondes au moins', () => {
    jest.useFakeTimers();
    enScan({ complementEnCours: true });
    const t = monter(<ScanScreen />);
    act(() => useScanStore.setState({ wallCount: 1 } as never));
    act(() => { jest.advanceTimersByTime(3000); });
    expect(textes(t)).toContain('Pièce ajoutée · à placer ensuite sur le plan');
    // Et la consigne d'un mur mal vu se lit en même temps, sous elle.
    act(() => useScanStore.setState({ mursDouteux: 1 } as never));
    expect(textes(t).some((x) => /repass|revene|mur/i.test(x) && !/Pièce ajoutée/.test(x))).toBe(true);
    act(() => { jest.advanceTimersByTime(DUREE_CONTEXTE - 3000); });
    expect(textes(t)).not.toContain('Pièce ajoutée · à placer ensuite sur le plan');
  });
});

describe('7. un vrai écran de pause', () => {
  it('il dit comment reprendre, et son grand bouton reprend', () => {
    enScan({ paused: true });
    const t = monter(<ScanScreen />);
    const tx = textes(t);
    expect(tx).toContain('Scan en pause');
    expect(tx.some((x) => /visez un mur déjà\sscanné/.test(x))).toBe(true);
    (RoomScan.resume as jest.Mock).mockClear();
    act(() => parLabel(t, 'Reprendre')[0].props.onPress());
    expect(RoomScan.resume).toHaveBeenCalledTimes(1);
    expect(st().paused).toBe(false);
    expect(textes(t)).not.toContain('Scan en pause');
  });

  it('il propose aussi de terminer, et rien ne le redit en bas', () => {
    enScan({ paused: true });
    const t = monter(<ScanScreen />);
    expect(parLabel(t, 'Terminer le scan')).toHaveLength(1);
    expect(parLabel(t, 'Reprendre')).toHaveLength(1);
    // Sous la carte, les mêmes boutons doublaient les siens.
    expect(parLabel(t, 'Reprendre le scan')).toHaveLength(0);
    expect(parLabel(t, 'Terminer')).toHaveLength(0);
    act(() => useScanStore.setState({ paused: false }));
    expect(parLabel(t, 'Mettre en pause')).toHaveLength(1);
    expect(parLabel(t, 'Terminer')).toHaveLength(1);
  });
});

describe('8. les boutons du scan suivent les marges de l’iPhone', () => {
  it('la croix et la torche sous la barre d’état, les commandes au-dessus de la barre du bas', () => {
    // Le banc rend les marges d'un iPhone à encoche : 59 en haut, 34 en bas.
    enScan();
    const t = monter(<ScanScreen />);
    const croix = parLabel(t, 'Arrêter le scan')[0];
    const torche = parLabel(t, 'Allumer la torche')[0];
    expect(StyleSheet.flatten(croix.props.style).top).toBe(59 - 4);
    expect(StyleSheet.flatten(torche.props.style).top).toBe(59 - 4);
    // La phrase d'Apple (« Éloignez-vous ») s'écrit de 40 à 88 points sous la marge : rien de nous dessus.
    const bandeaux = t.root.findAll((n) => n.props.testID === 'bandeaux')[0];
    expect(59 - 4 + 44).toBeLessThanOrEqual(59 + 40);
    expect(StyleSheet.flatten(bandeaux.props.style).top + 10).toBeGreaterThanOrEqual(59 + 88 + 6);
    const bas = t.root
      .findAllByType(View)
      .find((v) => v.props.pointerEvents === 'box-none' && StyleSheet.flatten(v.props.style)?.bottom !== undefined)!;
    expect(StyleSheet.flatten(bas.props.style).bottom).toBe(34 + 12);
  });

  it('la torche est une lampe de poche pleine, éteinte comme allumée, et VoiceOver dit ce que fera l’appui', () => {
    enScan();
    const t = monter(<ScanScreen />);
    const lampe = (nom: string) => parLabel(t, nom)[0].findAllByType(Path).map((n) => [n.props.d, n.props.fill]);
    expect(lampe('Allumer la torche')).toEqual([[ICONE_TORCHE, '#F4F6FA']]);
    act(() => parLabel(t, 'Allumer la torche')[0].props.onPress());
    // Sombre sur le rond jaune.
    expect(lampe('Éteindre la torche')).toEqual([[ICONE_TORCHE, '#0B0D12']]);
    expect(parLabel(t, 'Allumer la torche')).toHaveLength(0);
  });

  it('la page caméra aussi', () => {
    act(() => useScanStore.setState({ screen: 'camera' } as never));
    const t = monter(<CameraScreen />);
    // La zone sûre, puis la marge de l'en-tête commun : la hauteur de toutes les pages.
    const hauts = t.root.findAllByType(View).map((x) => StyleSheet.flatten(x.props.style)?.paddingTop);
    expect(hauts).toContain(59);
  });
});

describe('9. des mots qui guident', () => {
  it('le compteur dit « Meubles »', () => {
    enScan();
    const t = monter(<ScanScreen />);
    const libelles = t.root.findAll((x) => typeof x.props?.libelle === 'string').map((x) => x.props.libelle);
    // Au départ, zéro meuble : au singulier, comme en français.
    expect(libelles).toContain('meuble');
    expect(libelles).not.toContain('objets');
  });

  it('la tuile de l’accueil pousse le scan d’une traite', () => {
    jest.useFakeTimers();
    act(() => {
      useScanStore.setState({ screen: 'home', supported: true, saves: [], brouillon: null, error: null } as never);
    });
    const t = monter(<HomeScreen />);
    // La tuile n'a plus que son nom (modèle du patron) : la synthèse vocale
    // le dit, et la page caméra le montre avant le premier scan.
    const scan = t.root.findAll((n) => n.props.accessibilityLabel === 'Commencer le scan')[0];
    expect(scan.props.accessibilityHint).toContain('Tout le logement');
    expect(textes(t)).not.toContain('Pièce après pièce');
  });

  it('la page caméra, seule page vue avant le premier scan, dit le bon geste', () => {
    const t = monter(<CameraScreen />);
    expect(textes(t)).toContain('Passez de pièce en pièce, sans terminer.');
  });
});
