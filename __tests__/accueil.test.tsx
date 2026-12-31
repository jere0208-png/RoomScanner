/**
 * L'ACCUEIL — une page qui a une identité, et qui montre le travail.
 *
 * Relevé du patron : « fais une refonte de la page d'accueil avec une vraie
 * identité, plus qu'un logo et trois boutons ; un design épuré et unique,
 * ludique et compréhensible, un petit message d'accueil moderne, les projets
 * directement visibles sur la page ».
 *
 * Ce banc tient la page de haut en bas :
 *
 *   — QUI ET QUAND : la date en français, le salut à l'heure, au PRÉNOM — le
 *     patron avait retiré le nom posé en bleu à côté du rond du compte (« ça
 *     fait cheap ») ; il demande maintenant un message d'accueil, et c'est
 *     dans la phrase que le prénom a sa place, pas en étiquette ;
 *   — LE MOULINET : quatre tuiles, quatre gestes, deux colonnes coupées à
 *     deux hauteurs, la marque au moyeu ;
 *   — VOS PLANS : les trois derniers, dans l'ordre, ouverts d'un appui ; la
 *     bibliothèque à côté du titre ; la recherche quand il y en a beaucoup ;
 *   — LA CLOCHE : la boîte des messages de l'éditeur, et sa pastille.
 *
 * Seconde passe du patron : « ne fais plus l'option de tracer avec le
 * doigt ; ne mets pas la date et le logo en haut, le logo est déjà au
 * centre ; le logo au centre doit être noir, et ses deux vagues varient en
 * intensité comme un écho ».
 */
jest.mock('react-native-room-scan', () => ({
  RoomScan: {
    isSupported: jest.fn(async () => true),
    // Le départ demande l'autorisation de la caméra avant de lancer le scan.
    cameraStatus: jest.fn(async () => 'granted'),
    start: jest.fn(async () => true),
    stop: jest.fn(async () => null),
    pause: jest.fn(),
    resume: jest.fn(),
    startHeading: jest.fn(async () => true),
    stopHeading: jest.fn(async () => true),
  },
  scanEvents: {
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    removeAllListeners: jest.fn(),
  },
}));
/*
  UN TÉLÉPHONE À TAILLE DE TEXTE ORDINAIRE — le doublet de React Native
  annonce un grossissement de 2, et au-delà de 1,35 le moulinet se déplie en
  une colonne (voir `tuilesentieres.test.tsx`). Ce banc-ci regarde le
  moulinet lui-même.
*/
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { LinearGradient as SvgLinearGradient, Path, Rect } from 'react-native-svg';
import { Presse } from '../src/components/Presse';
import { ContourVif, TexteVif } from '../src/components/ContourVif';
import { light } from '../src/theme';
import {
  HomeScreen,
  TEINTES_TUILES,
  questionDuJour,
  quand,
  salutation,
} from '../src/screens/HomeScreen';
import { IconeAccueil } from '../src/components/IconeAccueil';
import { LogoEcho, LogoMark } from '../src/components/LogoMark';
import { SupportSheet } from '../src/components/SupportSheet';
import { AvatarGlyph } from '../src/components/AvatarGlyph';
import { Avatar } from '../src/components/Avatar';
import { ThemeGlyph } from '../src/components/ThemeGlyph';
import { useScanStore } from '../src/store/scanStore';
import { useAccountStore } from '../src/store/accountStore';
import { NOM_EXEMPLE } from '../src/data/exemple';
import { useNotifications } from '../src/store/notifications';
import { MESSAGES_EMBARQUES } from '../src/data/nouveautes';

beforeEach(() => {
  jest.useFakeTimers();
  useScanStore.setState({
    screen: 'home',
    supported: true,
    saves: [],
    brouillon: null,
    error: null,
  });
  useAccountStore.setState({ compte: null, pro: false });
  // Tout est lu, par défaut : chaque épreuve de la cloche pose son état.
  useNotifications.setState({ charge: true, recus: [], lus: MESSAGES_EMBARQUES.map((m) => m.id), supprimes: [] });
});
afterEach(() => jest.useRealTimers());

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

function monter() {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(<HomeScreen />);
  });
  /*
    L'ÉCRAN SE MESURE, DONC LE BANC LE MESURE AUSSI. La feuille du tracé
    attend que sa carte se soit annoncée : sans cet appel, elle ne se
    dessinerait jamais, et l'épreuve accuserait le composant.
  */
  act(() => {
    for (const n of t.root.findAllByType(View)) {
      n.props.onLayout?.({ nativeEvent: { layout: { width: 342, height: 280 } } });
    }
  });
  arbre = t;
  return t;
}

const textes = (t: TestRenderer.ReactTestRenderer) =>
  t.root
    .findAllByType(Text)
    .map((n) =>
      (Array.isArray(n.props.children) ? n.props.children : [n.props.children])
        .filter((x: unknown) => typeof x === 'string' || typeof x === 'number')
        .join(''),
    )
    .join(' | ');

/** Par son étiquette et son geste, quel que soit le composant. */
const bouton = (t: TestRenderer.ReactTestRenderer, label: string) =>
  t.root.findAll(
    (n) => typeof n.props?.onPress === 'function' && n.props?.accessibilityLabel === label,
  )[0];

const compteBloc = (t: TestRenderer.ReactTestRenderer) => bouton(t, 'Mon compte');

/** Un plan de bibliothèque, assez complet pour sa vignette et son résumé. */
const plan = (id: string, name: string, updatedAt: number) => ({
  id,
  name,
  createdAt: updatedAt,
  updatedAt,
  walls: [
    { id: `${id}-n`, type: 'wall', a: { x: 0, z: 0 }, b: { x: 4, z: 0 }, height: 2.5, yCenter: 1.25 },
    { id: `${id}-e`, type: 'wall', a: { x: 4, z: 0 }, b: { x: 4, z: 3 }, height: 2.5, yCenter: 1.25 },
    { id: `${id}-s`, type: 'wall', a: { x: 4, z: 3 }, b: { x: 0, z: 3 }, height: 2.5, yCenter: 1.25 },
    { id: `${id}-o`, type: 'wall', a: { x: 0, z: 3 }, b: { x: 0, z: 0 }, height: 2.5, yCenter: 1.25 },
  ],
  openings: [],
  objects: [],
  rooms: [],
});

describe('qui et quand', () => {
  it('salue à l’heure qu’il est', () => {
    expect(salutation(8)).toBe('Bonjour');
    expect(salutation(14)).toBe('Bonjour');
    expect(salutation(20)).toBe('Bonsoir');
    expect(salutation(2)).toBe('Bonsoir');
  });

  // Revue des découvreurs : des questions plus courtes, en sous-titre d'une ligne.
  it('pose la question qui va avec ce qu’on a — le plan en danger d’abord', () => {
    expect(questionDuJour({ brouillon: true, plans: 4 })).toBe('on termine votre plan\u00a0?');
    expect(questionDuJour({ brouillon: false, plans: 0 })).toBe('on fait votre premier\u00a0plan\u00a0?');
    expect(questionDuJour({ brouillon: false, plans: 3 })).toBe('que mesure\u2011t\u2011on aujourd’hui\u00a0?');
  });

  it('dit « il y a 12 min », « hier », « il y a 3 jours »', () => {
    const t0 = Date.UTC(2026, 9, 9, 12);
    expect(quand(t0 - 12 * 60000, t0)).toBe('il y a 12 min');
    expect(quand(t0 - 26 * 3600000, t0)).toBe('hier');
    expect(quand(t0 - 3 * 86400000, t0)).toBe('il y a 3 jours');
  });

  it('salue au prénom — le premier, dans la phrase, pas en étiquette', () => {
    useAccountStore.setState({
      compte: { id: 'email:j@c.fr', prenom: 'Jérôme Martin', methode: 'email' },
    });
    const vu = textes(monter());
    expect(vu).toContain(`${salutation()} Jérôme,\n`);
    expect(vu).not.toContain('Martin');
  });

  it('sans compte, un salut sans nom', () => {
    const vu = textes(monter());
    expect(vu).toContain(`${salutation()},\non fait votre premier\u00a0plan\u00a0?`);
  });
});

describe('le compte', () => {
  it('est un rond en haut à droite, dans la rangée de la date — rien qui brille', () => {
    useAccountStore.setState({
      compte: { id: 'email:j@c.fr', prenom: 'Jérôme', methode: 'email' },
      pro: true,
    });
    const t = monter();
    const bloc = compteBloc(t);
    expect(bloc).toBeDefined();
    // Il vit dans la rangée d'en-tête, après la cloche : le dernier de la rangée.
    const rangee = bloc.parent!;
    const enfants = rangee.children.filter((e): e is TestRenderer.ReactTestInstance => typeof e !== 'string');
    expect(enfants[enfants.length - 1]).toBe(bloc);
    expect(bloc.findAllByType(Avatar)[0].props.taille).toBe(40);
    expect(bloc.findAllByType(Text).map((n) => String(n.props.children))).toContain('J');
    // En Pro comme en gratuit : le grade vit dans la page du compte.
    expect(bloc.findAllByType(TexteVif)).toHaveLength(0);
    expect(bloc.findAllByType(ContourVif)).toHaveLength(0);
    expect(bloc.findAllByType(SvgLinearGradient)).toHaveLength(0);
    // Tout le bloc prend le clic, et le cadre du clic déborde du rond.
    expect(Number(bloc.props.hitSlop)).toBeGreaterThanOrEqual(10);
    const autres = bloc.findAll((n) => typeof n.props?.onPress === 'function' && n !== bloc);
    expect(autres.filter((n) => n.props.accessibilityLabel !== bloc.props.accessibilityLabel)).toHaveLength(0);
  });

  it('mène à la page profil', () => {
    const t = monter();
    act(() => compteBloc(t).props.onPress());
    expect(useScanStore.getState().screen).toBe('profil');
  });

  it('sans prénom, l’initiale vient de l’adresse ; sans compte, une silhouette sans cerne', () => {
    useAccountStore.setState({ compte: { id: 'email:m@c.fr', email: 'marie@c.fr', methode: 'email' } });
    let t = monter();
    expect(compteBloc(t).findAllByType(Text).map((n) => String(n.props.children))).toContain('M');
    act(() => t.unmount());
    arbre = null;
    useAccountStore.setState({ compte: null });
    t = monter();
    const glyphe = compteBloc(t).findByType(AvatarGlyph);
    expect(glyphe.props.teinte).toBe(light.inkSoft);
    const traces = glyphe.findAllByType(Path);
    expect(traces).toHaveLength(1);
    expect(traces[0].props.stroke).toBeUndefined();
  });

  it('pas de bouton de thème : c’est un réglage, il vit dans le profil', () => {
    const t = monter();
    expect(t.root.findAllByType(ThemeGlyph)).toHaveLength(0);
    expect(
      t.root.findAll((n) => String(n.props?.accessibilityLabel ?? '').startsWith('Passer en thème')),
    ).toHaveLength(0);
  });
});

describe('les quatre gestes', () => {
  const GESTES = [
    'Commencer le scan',
    'Dessiner un plan sans scanner',
    'Mes plans',
    'Décorer',
  ];
  /** La carte colorée d'une tuile : la vue qui porte son fond. Sa hauteur
      est MINIMALE désormais (revue de lisibilité : le texte la fait grandir). */
  const carte = (t: TestRenderer.ReactTestRenderer, label: string) =>
    bouton(t, label).findAll((n) => {
      const st = StyleSheet.flatten(n.props?.style) as { backgroundColor?: string; minHeight?: number } | undefined;
      return typeof st?.minHeight === 'number' && typeof st?.backgroundColor === 'string';
    })[0];
  const style = (n: TestRenderer.ReactTestInstance) => {
    const st = StyleSheet.flatten(n.props.style) as { backgroundColor: string; minHeight: number };
    return { backgroundColor: st.backgroundColor, height: st.minHeight };
  };

  it('porte quatre gestes, chacun sa couleur', () => {
    const t = monter();
    for (const g of GESTES) expect([g, !!bouton(t, g)]).toEqual([g, true]);
    const fonds = GESTES.map((g) => style(carte(t, g)).backgroundColor);
    expect(new Set(fonds).size).toBe(4);
    expect(fonds.sort()).toEqual(Object.values(TEINTES_TUILES.clair).sort());
  });

  it('quatre tuiles égales, comme au modèle', () => {
    const t = monter();
    expect(new Set(GESTES.map((g) => style(carte(t, g)).height)).size).toBe(1);
  });


  // Demande du patron, 29/12/2026 : le logo revient, en gris, face à la cloche et au compte.
  it('un seul logo, gris et immobile, muet pour VoiceOver', () => {
    const t = monter();
    expect(t.root.findAllByType(LogoEcho)).toHaveLength(0);
    const [logo, ...autres] = t.root.findAllByType(LogoMark);
    expect(autres).toHaveLength(0);
    expect(logo.props.teinte).not.toBe(light.ink);
    expect(logo.parent!.props).toMatchObject({ accessibilityElementsHidden: true, pointerEvents: 'none' });
  });

  it('chaque tuile s’enfonce et revient sous le doigt', () => {
    const t = monter();
    for (const g of GESTES) {
      const b = bouton(t, g);
      // La touche commune : son mouvement se vérifie dans `presse.test`.
      const touches = t.root.findAllByType(Presse).filter((p) => p.props.accessibilityLabel === b.props.accessibilityLabel);
      expect([g, touches.length]).toEqual([g, 1]);
    }
  });

  it('lance le scan au doigt', async () => {
    const t = monter();
    await act(async () => {
      bouton(t, 'Commencer le scan').props.onPress();
    });
    expect(useScanStore.getState().screen).toBe('scan');
  });

  it('se tait tant qu’on ne sait pas si l’appareil sait scanner', () => {
    useScanStore.setState({ supported: null });
    const t = monter();
    const b = bouton(t, 'Commencer le scan');
    expect(b.props.disabled).toBe(true);
    expect(b.props.accessibilityState?.disabled).toBe(true);
  });

  it('dessine un plan vierge', () => {
    const t = monter();
    act(() => bouton(t, 'Dessiner un plan sans scanner').props.onPress());
    expect(useScanStore.getState().screen).toBe('result');
    expect(useScanStore.getState().planVierge).toBe(true);
  });

  it('ouvre l’appartement d’exemple, sans rien enregistrer', () => {
    const t = monter();
    act(() => bouton(t, 'Voir un exemple').props.onPress());
    const st = useScanStore.getState();
    expect(st.screen).toBe('result');
    expect(st.scanName).toBe(NOM_EXEMPLE);
    expect(st.rooms.map((r) => r.name)).toEqual(
      // « Séjour-cuisine » : la cuisine ouverte se nomme (revue « Gérard »).
      expect.arrayContaining(['Séjour-cuisine', 'Chambre', 'Salle d’eau', 'Entrée', 'Bureau']),
    );
    expect(st.objects.length).toBeGreaterThan(10);
    expect(st.currentSaveId).toBeNull();
    expect(st.dirty).toBe(false);
    expect(st.saves).toHaveLength(0);
  });

  it('« Mes plans » ouvre la bibliothèque', () => {
    const t = monter();
    act(() => bouton(t, 'Mes plans').props.onPress());
    expect(useScanStore.getState().screen).toBe('library');
  });
});

describe('sur un appareil sans LiDAR', () => {
  // Le « pourquoi » est sur la tuile, et seulement là (revue des découvreurs).
  it('n’offre plus le scan, dit pourquoi, et garde le reste', () => {
    useScanStore.setState({ supported: false });
    const t = monter();
    expect(bouton(t, 'Commencer le scan')).toBeUndefined();
    expect(bouton(t, 'Scan indisponible sur cet appareil')).toBeDefined();
    const vu = textes(t);
    expect(vu).toContain('Capteur LiDAR requis');
    expect(bouton(t, 'Dessiner un plan sans scanner')).toBeDefined();
    expect(bouton(t, 'Voir un exemple')).toBeDefined();
  });
});

describe('vos plans', () => {
  const quatre = () =>
    useScanStore.setState({
      saves: [
        plan('a', 'Studio Hugo', 1000),
        plan('b', 'Appartement Dupont', 4000),
        plan('c', 'Maison Leroy', 3000),
        plan('d', 'Garage', 2000),
      ] as never,
    });

  it('pas de liste sur l’accueil : le dernier plan dans la barre, et lui seul', () => {
    quatre();
    const vu = textes(monter());
    expect(vu).toContain('Appartement Dupont');
    for (const mot of ['Studio Hugo', 'Maison Leroy', 'Garage', 'Tout voir', 'Par où commencer']) expect(vu).not.toContain(mot);
  });

  it('pour qui n’a encore rien, la barre offre l’exemple et l’aide', () => {
    const t = monter();
    expect(bouton(t, 'Voir un exemple')).toBeDefined();
    expect(bouton(t, 'Poser une question')).toBeDefined();
    act(() => bouton(t, 'Poser une question').props.onPress());
    expect(t.root.findByType(SupportSheet).props.visible).toBe(true);
  });

  it('la barre rouvre le dernier plan ; son bouton rond va droit à l’envoi', () => {
    quatre();
    let t = monter();
    act(() => bouton(t, 'Reprendre Appartement Dupont').props.onPress());
    expect(useScanStore.getState()).toMatchObject({ screen: 'result', currentSaveId: 'b', resultOrigin: 'scan' });
    act(() => t.unmount());
    useScanStore.setState({ screen: 'home' });
    t = monter();
    act(() => bouton(t, 'Exporter Appartement Dupont').props.onPress());
    expect(useScanStore.getState()).toMatchObject({ screen: 'result', currentSaveId: 'b', gesteDOuverture: 'envoyer' });
    useScanStore.setState({ gesteDOuverture: null });
  });

  it('« Décorer » avec un plan en cours décore CE plan, sans proposer de l’effacer', () => {
    quatre();
    const brouillon = {
      at: Date.now(), name: 'Salon', walls: plan('x', 'x', 0).walls,
      openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], photos: [], modelPath: null,
    };
    useScanStore.setState({ brouillon: brouillon as never });
    let t = monter();
    act(() => bouton(t, 'Décorer').props.onPress());
    expect(useScanStore.getState()).toMatchObject({ screen: 'result', scanName: 'Salon', gesteDOuverture: 'decorer' });
    act(() => t.unmount());
    // Rien de bâti : il se reprend, sans ouvrir la décoration dans le vide.
    useScanStore.setState({ screen: 'home', gesteDOuverture: null, brouillon: { ...brouillon, walls: [] } as never });
    t = monter();
    act(() => bouton(t, 'Décorer').props.onPress());
    expect(useScanStore.getState()).toMatchObject({ screen: 'result', gesteDOuverture: null });
  });

  it('sans rien à visiter — aucun plan, plan vide, tracé pas fini — ni « Visiter » ni « Meubler »', () => {
    const mur = { id: 'n', type: 'wall', a: { x: 0, z: 0 }, b: { x: 4, z: 0 }, height: 2.5, yCenter: 1.25 };
    const enCours = { at: Date.now(), name: 'Salon', walls: [mur], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], photos: [], modelPath: null };
    const absents = (etat: object, combien: number) => {
      useScanStore.setState({ screen: 'home', saves: [], brouillon: null, gesteDOuverture: null, ...etat } as never);
      const t = monter();
      for (const mot of ['Visiter', 'Meubler']) {
        expect(t.root.findAll((n) => n.props.accessibilityLabel === mot && typeof n.props.onPress === 'function', { deep: false })).toHaveLength(combien);
      }
      act(() => t.unmount());
    };
    absents({}, 0);
    absents({ brouillon: { ...enCours, walls: [] } }, 0);
    absents({ brouillon: { ...enCours, trace: { coins: [] } } }, 0);
    absents({ brouillon: enCours }, 1);
  });

  it('« Visiter » et « Meubler » ouvrent le dernier plan', () => {
    for (const [mot, geste] of [['Visiter', 'visiter'], ['Meubler', 'meubler']] as const) {
      quatre();
      const t = monter();
      act(() => bouton(t, mot).props.onPress());
      expect(useScanStore.getState()).toMatchObject({ screen: 'result', currentSaveId: 'b', gesteDOuverture: geste });
      act(() => t.unmount());
      useScanStore.setState({ screen: 'home', gesteDOuverture: null });
    }
  });

  it('« Décorer » ouvre le dernier plan sur la décoration, ou l’exemple quand on n’a rien', () => {
    quatre();
    let t = monter();
    act(() => bouton(t, 'Décorer').props.onPress());
    expect(useScanStore.getState()).toMatchObject({ screen: 'result', currentSaveId: 'b', gesteDOuverture: 'decorer' });
    act(() => t.unmount());
    useScanStore.setState({ screen: 'home', saves: [], gesteDOuverture: null });
    t = monter();
    act(() => bouton(t, 'Décorer').props.onPress());
    expect(useScanStore.getState()).toMatchObject({ screen: 'result', scanName: NOM_EXEMPLE, gesteDOuverture: 'decorer' });
    useScanStore.setState({ gesteDOuverture: null });
  });

  it('un plan à la corbeille n’est pas proposé', () => {
    useScanStore.setState({
      saves: [plan('a', 'Studio Hugo', 1000), { ...plan('c', 'Maison Leroy', 3000), corbeille: 5000 }] as never,
    });
    const t = monter();
    expect(bouton(t, 'Reprendre Studio Hugo')).toBeDefined();
    expect(textes(t)).not.toContain('Maison Leroy');
  });

  it('le plan en cours passe avant le dernier plan, dans la barre', () => {
    quatre();
    useScanStore.setState({
      brouillon: {
        at: Date.now() - 5 * 60000,
        name: 'Visite',
        walls: plan('x', 'x', 0).walls,
        openings: [],
        objects: [],
        rooms: [],
        fixtures: [],
        ceiling: [],
        photos: [],
        modelPath: null,
      } as never,
    });
    const t = monter();
    const vu = textes(t);
    expect(bouton(t, 'Reprendre le plan en cours')).toBeDefined();
    expect(bouton(t, 'Jeter le plan en cours')).toBeDefined();
    expect(vu).not.toContain('Appartement Dupont');
    expect(vu).toContain('on termine votre plan');
  });
});

describe('la cloche', () => {
  const cloche = (t: TestRenderer.ReactTestRenderer) =>
    t.root.findAll(
      (n) => typeof n.props?.onPress === 'function' && String(n.props?.accessibilityLabel ?? '').startsWith('Notifications'),
    )[0];
  const pastille = (t: TestRenderer.ReactTestRenderer) =>
    t.root.findAll((n) => n.props?.testID === 'pastille-notifications')[0];

  it('vit dans l’en-tête, juste avant le compte, et ouvre la boîte', () => {
    const t = monter();
    const b = cloche(t);
    expect(b).toBeDefined();
    const enfants = b.parent!.children.filter((e): e is TestRenderer.ReactTestInstance => typeof e !== 'string');
    expect(enfants.indexOf(b)).toBe(enfants.indexOf(compteBloc(t)) - 1);
    act(() => b.props.onPress());
    expect(useScanStore.getState().screen).toBe('notifications');
  });

  it('sans rien de neuf, pas de pastille', () => {
    const t = monter();
    expect(pastille(t)).toBeUndefined();
    expect(cloche(t).props.accessibilityLabel).toBe('Notifications');
  });

  // La bienvenue ne compte pas dans la pastille (voir `notificationsepurees.test.tsx`).
  it('la pastille compte ce qu’on n’a pas lu — et s’arrête à « 9+ »', () => {
    useNotifications.setState({ lus: [] });
    let t = monter();
    const n = MESSAGES_EMBARQUES.filter((m) => m.id !== 'bienvenue').length;
    expect(pastille(t).findByType(Text).props.children).toBe(String(n));
    expect(cloche(t).props.accessibilityLabel).toBe(`Notifications, ${n} non lue${n > 1 ? 's' : ''}`);
    act(() => t.unmount());
    arbre = null;
    useNotifications.setState({
      recus: Array.from({ length: 12 }, (_, i) => ({
        id: `m${i}`,
        date: Date.UTC(2026, 9, 1 + i),
        titre: `Message ${i}`,
        texte: 'Texte.',
        genre: 'info' as const,
      })),
    });
    t = monter();
    expect(pastille(t).findByType(Text).props.children).toBe('9+');
  });

  it('une notification supprimée ne compte plus', () => {
    const premier = MESSAGES_EMBARQUES[0].id;
    useNotifications.setState({ lus: MESSAGES_EMBARQUES.slice(1).map((m) => m.id), supprimes: [premier] });
    expect(pastille(monter())).toBeUndefined();
  });
});

describe('le glyphe de la marque', () => {
  const monterLogo = () => {
    act(() => {
      arbre = TestRenderer.create(<LogoEcho size={76} teinte={light.ink} />);
    });
    return arbre!;
  };
  it('garde la part du bloc que l’icône lui donne', () => {
    const logo = monterLogo().root.findByType(LogoEcho);
    let minX = Infinity;
    let maxX = -Infinity;
    for (const p of logo.findAllByType(Path)) {
      const demi = (p.props.strokeWidth ?? 0) / 2;
      const re = /([MLHVA])([^MLHVA]*)/g;
      let m: RegExpExecArray | null;
      let x = 0;
      while ((m = re.exec(p.props.d))) {
        const nb = (m[2].trim().match(/-?[\d.]+/g) ?? []).map(Number);
        if (m[1] === 'H') x = nb[0];
        else if (m[1] === 'V') continue;
        else if (m[1] === 'A') x = nb[nb.length - 2];
        else x = nb[0];
        minX = Math.min(minX, x - demi);
        maxX = Math.max(maxX, x + demi);
      }
    }
    expect((maxX - minX) / 76).toBeGreaterThan(0.61);
    expect((maxX - minX) / 76).toBeLessThan(0.66);
  });

  it('n’a ni fond ni contour : les trois tracés, chacun dans sa couche', () => {
    const logo = monterLogo().root.findByType(LogoEcho);
    expect(logo.findAllByType(Rect)).toHaveLength(0);
    expect(logo.findAllByType(Path)).toHaveLength(3);
    for (const cle of ['courte', 'longue', 'angle']) {
      expect(logo.findAll((n) => n.props?.testID === `echo-${cle}`).length).toBeGreaterThan(0);
    }
  });
});

/*
  DES TUILES CONSTRUITES — relevé du patron : « dans les tuiles il y a trop
  d'espace et le Mes Plans est sur deux lignes alors qu'il y a l'espace ».
*/
describe('les quatre tuiles', () => {
  const ronds = (t: TestRenderer.ReactTestRenderer) =>
    t.root
      .findAllByType(View)
      .map((n) => ({ n, st: StyleSheet.flatten(n.props.style) as { width?: number; borderRadius?: number } }))
      .filter((x) => typeof x.st?.width === 'number' && x.st.borderRadius === (x.st.width as number) / 2);
  const svgDe = (n: TestRenderer.ReactTestInstance) =>
    n.findAll((x) => typeof x.props?.width === 'number' && typeof x.props?.viewBox === 'string')[0];

  it('chaque tuile porte son icône, toutes de la même taille', () => {
    const t = monter();
    const icones = ['Commencer le scan', 'Dessiner un plan sans scanner', 'Mes plans', 'Décorer'].map(
      (l) => bouton(t, l).findByType(IconeAccueil).props,
    );
    expect(icones.map((i) => i.quoi)).toEqual(['scanner', 'dessiner', 'plans', 'decorer']);
    expect(new Set(icones.map((i) => i.taille)).size).toBe(1);
  });

  it('chaque nom tient sur une seule ligne', () => {
    const t = monter();
    for (const nom of ['Scanner', 'Dessiner', 'Mes plans', 'Décorer']) {
      const mot = t.root.findAllByType(Text).find((n) => n.props.children === nom)!;
      expect(mot.props.numberOfLines).toBe(1);
    }
  });

  /*
    PLUS DE FLÈCHE DU TOUT — revue des découvreurs : la flèche « ↗ », même
    discrète, faisait croire à un lien qui quitte l'application (voir
    `lidartot.test.tsx`). Son rond de 26 a disparu avec elle.
  */
  it('la flèche et son rond ont disparu', () => {
    const t = monter();
    expect(ronds(t).filter((x) => x.st.width === 26 && svgDe(x.n)?.props.width === 12)).toHaveLength(0);
    // Plus aucun rond de 36 dans les bulles.
    expect(ronds(t).filter((x) => x.st.width === 36 && svgDe(x.n)?.props.width === 16)).toHaveLength(0);
  });
});

