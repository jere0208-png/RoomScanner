/**
 * OÙ SE LANCE LA PRÉSENTATION — et où elle ne se lance PAS.
 *
 * Ce bouton a cherché sa place quatre fois : au pied de l'écran d'export à
 * côté du bouton PDF, sur l'écran du scan, sous l'aperçu du plan, et enfin
 * LÀ OÙ IL FALLAIT — dans le menu qui s'ouvre sur « Exporter », avec le
 * PDF, le modèle 3D et le bordereau.
 *
 * Le malentendu était le même à chaque fois : on la rangeait dans le
 * RÉGLAGE D'UN DOCUMENT alors que c'est une SORTIE. Un réglage d'ergonomie
 * qu'on redemande est un réglage qu'un test doit tenir.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ExportScreen, feuillesElevations } from '../src/screens/ExportScreen';
import { RetourGlisse } from '../src/components/RetourGlisse';
import { ResultScreen } from '../src/screens/ResultScreen';
import { Iso3DView } from '../src/components/Iso3DView';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { useScanStore } from '../src/store/scanStore';
import {
  SNAPSHOT_FIXTURES,
  SNAPSHOT_OBJECTS,
  SNAPSHOT_OPENINGS,
  SNAPSHOT_ROOMS,
  SNAPSHOT_WALLS,
} from '../src/export/snapshotFixture';
import { Presse } from '../src/components/Presse';

/** Un bouton de l'app : `TouchableOpacity`, ou `Presse` (pastilles, ronds d'en-tête). */
const estUneTouche = (n: { type: unknown }) => n.type === TouchableOpacity || n.type === Presse;

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

function monter(quoi: 'export' | 'scan') {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    useScanStore.setState({
      screen: quoi === 'export' ? 'export' : 'result',
      scanName: 'Chantier test',
      walls: SNAPSHOT_WALLS,
      openings: SNAPSHOT_OPENINGS,
      objects: SNAPSHOT_OBJECTS,
      rooms: SNAPSHOT_ROOMS.map((r, i) => ({
        id: r.id,
        name: `Pièce ${i + 1}`,
        floor: null,
      })),
      fixtures: SNAPSHOT_FIXTURES,
      ceiling: [],
      photos: [],
      // Un cap relevé : sans lui, l'option « Nord » n'aurait rien à allumer.
      north: 0,
    });
    tree =
      quoi === 'export'
        ? TestRenderer.create(<ExportScreen />)
        : TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of tree.root.findAllByType(View)) {
      if (typeof n.props.onLayout === 'function') {
        n.props.onLayout({
          nativeEvent: { layout: { width: 390, height: 520 } },
        });
      }
    }
  });
  arbre = tree;
  return tree;
}

const textes = (tree: TestRenderer.ReactTestRenderer) =>
  tree.root
    .findAllByType(Text)
    .map((n) =>
      (Array.isArray(n.props.children) ? n.props.children : [n.props.children])
        .filter((x: unknown) => typeof x === 'string' || typeof x === 'number')
        .join(''),
    )
    .join(' | ');

describe('la présentation animée n’existe plus', () => {
  it('ne s’affiche plus dans l’écran d’export du PDF', () => {
    const tree = monter('export');
    expect(textes(tree)).not.toContain('Présentation animée');
    expect(
      tree.root
        .findAll(estUneTouche)
        .some((n) => n.props.accessibilityLabel === 'Présentation animée'),
    ).toBe(false);
  });

  /**
   * ET LA VISITE INTÉRIEURE N'EXISTE PLUS.
   *
   * Elle promettait de se tenir dans le modèle ; à l'usage, elle butait
   * trop souvent pour servir sur un chantier. Un mode qu'on n'ose pas
   * montrer à un client vaut moins que pas de mode du tout.
   */
  it('et l’écran du scan ne propose plus de visite intérieure', () => {
    const tree = monter('scan');
    const vu = textes(tree);
    // « Visiter », le bouton du plan, n'est pas cette ancienne « Visite » du relevé.
    expect(String(vu)).not.toMatch(/Visite(?!r)/);
    expect(vu).not.toContain('Modèle AR');
  });
});

/**
 * LES POINTS CARDINAUX SUR LE DOSSIER — DE SÉRIE, SUR LE PLAN 2D SEULEMENT.
 *
 * Ils ont été une option « Nord », éteinte par défaut : le patron a
 * tranché — pas de bouton. Le dossier désigne ses murs par leur cardinal
 * (« Prise plinthe 1 · mur nord ») : le repère qui permet de le vérifier
 * sur place n'est pas un ornement qu'on coche. Et il vit sur le PLAN 2D
 * seulement — c'est la feuille qu'on oriente ; sur une perspective,
 * quatre lettres au bord du cadre ne désignent plus rien.
 */
describe('le nord dans le dossier', () => {
  it('ne s’offre pas en option', () => {
    const tree = monter('export');
    expect(
      tree.root
        .findAll(estUneTouche)
        .find((n) => n.props.accessibilityLabel === 'Nord'),
    ).toBeUndefined();
  });

  /*
   * « ÉLÉVATIONS » = TOUS LES MURS ; « COTES ÉLEC » = LES MURS ÉQUIPÉS.
   *
   * La case « Tous les murs » a vécu — relevé du patron : deux cases qui
   * se conditionnaient pour dire trois états, c'était une de trop. Deux
   * cases franches désormais, et cocher les deux n'imprime toujours
   * qu'une seule série, la plus large.
   */
  it('offre les murs de face : tous, ou les équipés — sans jamais doubler les élévations', () => {
    /*
      Deux cases qui se conditionnaient (« Élévations », « Cotes Élec ») sont
      devenues ce qu'elles voulaient dire : une feuille « Murs de face », et
      le choix franc entre tous les murs et les murs équipés.
    */
    const tree = monter('export');
    const choix = (label: string) =>
      tree.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function', {
        deep: false,
      })[0];
    expect(choix('Tous les murs')).toBeDefined();
    expect(choix('Murs équipés')).toBeDefined();
    expect(choix('Cotes Élec')).toBeUndefined();
    act(() => choix('Murs équipés').props.onPress());
    expect(choix('Murs équipés').props.accessibilityState.selected).toBe(true);
    expect(choix('Tous les murs').props.accessibilityState.selected).toBe(false);
    // Cotes Élec seul : les murs équipés.
    expect(feuillesElevations(false, true)).toEqual({
      elevations: true,
      toutesElevations: false,
    });
    // Élévations : TOUS les murs, d'office.
    expect(feuillesElevations(true, false)).toEqual({
      elevations: true,
      toutesElevations: true,
    });
    // Les deux : une seule série, la plus large.
    expect(feuillesElevations(true, true)).toEqual({
      elevations: true,
      toutesElevations: true,
    });
    expect(feuillesElevations(false, false)).toEqual({
      elevations: false,
      toutesElevations: false,
    });
  });

  it('chaque feuille dit à quoi elle sert — plus d’icône muette', () => {
    // Relevé du patron : « on ne comprend pas réellement leur intérêt sur le
    // plan PDF ». Chaque carte porte une phrase : ce que la feuille montre,
    // et pour quoi faire.
    const lu = textes(monter('export'));
    // « Métré » est un mot du métier : un peintre ne savait pas ce que c'était.
    expect(lu).toMatch(/Toutes les mesures en tableau, pièce par pièce : de quoi demander un devis/);
    expect(lu).toMatch(/en perspective, pour s’y projeter/);
    expect(lu).toMatch(/là où l’on perce/);
  });

  it('l’aperçu du PDF rend le retour au bord gauche', () => {
    const tree = monter('export');
    const bord = tree.root.findAllByType(RetourGlisse)[0];
    expect(bord).toBeDefined();
    act(() => bord.props.onRetour());
    expect(useScanStore.getState().screen).toBe('result');
  });
});

/**
 * LA REFONTE DE L'ÉCRAN — le plan d'abord, les commandes en icônes.
 *
 * Le reproche, en comparant à l'application concurrente : « notre bouton
 * d'export prend beaucoup trop de place alors que j'aimerais que ce soit
 * une petite icône ; leur plan est beaucoup mieux visible ». Deux blocs
 * pleine largeur — l'export et le nouveau scan — mangeaient cent trente
 * points de hauteur, et six chiffres en cartouche quatre-vingts de plus.
 */
describe('l’écran du scan, refondu', () => {
  it('porte l’export en icône, et plus en bandeau', () => {
    const tree = monter('scan');
    const icone = tree.root
      .findAll(estUneTouche)
      .find((n) => n.props.accessibilityLabel === 'Exporter ou imprimer le plan');
    expect(icone).toBeDefined();
    // Le bandeau bleu n'existe plus : plus aucun bouton n'écrit « Exporter ».
    expect(
      tree.root
        .findAllByType(Text)
        .some((t) => t.props.children === 'Exporter'),
    ).toBe(false);
  });

  /**
   * LES MESURES SONT LÀ DÈS L'OUVERTURE.
   *
   * Elles se sont repliées le temps d'une version, pour rendre au plan la
   * hauteur qu'elles prenaient. Le chantier a tranché : on ouvre un scan
   * pour voir un plan ET ses chiffres, et un chiffre qu'il faut déplier est
   * un chiffre qu'on ne lit plus.
   */
  it('montre les mesures sans qu’on les demande', () => {
    const vu = textes(monter('scan'));
    /*
      MIS À JOUR — revue des « découvreurs » : le bandeau ne garde que les
      pièces et les m² habitables (le même mot dans les deux modes ; ce banc
      ouvre en mode électricité, d'où « élec. »). Le tour des pièces et les
      murs ont quitté le bandeau pour la fiche de pièce.
    */
    expect(vu).toMatch(/\d+ pièces · ≈? ?[\d,]+ m²/);
    expect(vu).not.toContain('m² sol');
    expect(vu).not.toContain('m tour des pièces');
  });

  it('et n’offre plus de les masquer', () => {
    const tree = monter('scan');
    const menu = tree.root
      .findAll(estUneTouche)
      .find((n) => n.props.accessibilityLabel === 'Options du plan');
    act(() => menu!.props.onPress());
    const vu = textes(tree);
    expect(vu).not.toContain('Masquer les mesures');
    expect(vu).not.toContain('Voir les mesures');
  });

  it('et propose d’ajouter une pièce, sans effacer le relevé', () => {
    const tree = monter('scan');
    const menu = tree.root
      .findAll(estUneTouche)
      .find((n) => n.props.accessibilityLabel === 'Options du plan');
    expect(menu).toBeDefined();
    act(() => menu!.props.onPress());
    // Le menu regroupé (revue des « découvreurs ») : « Ajouter une pièce »,
    // puis la façon — scanner ou dessiner — dans une seconde feuille.
    expect(textes(tree)).toContain('Ajouter une pièce');
    // « Nouveau scan » n'y est plus : un scan se lance de l'accueil.
    expect(textes(tree)).not.toContain('Nouveau scan');
  });
});

/**
 * LA BARRE D'OUTILS EST EN BAS, ET LE SÉLECTEUR DE VUE EST UNE PASTILLE.
 *
 * Relevé du chantier, deux fois : « les boutons encadrent le plan sur le
 * haut/droite mais empiètent trop sur l'espace de travail », et « nos
 * boutons 2D/3D prennent beaucoup de place ». Le dessin était cerné par une
 * rangée en haut et une colonne à droite, et surmonté d'un bandeau de
 * cinquante points pour deux mots.
 */
describe('l’espace de travail du plan', () => {
  /** Le style aplati d'un nœud, quel que soit son empilement. */
  const style = (n: TestRenderer.ReactTestInstance) => {
    const plats = Array.isArray(n.props.style) ? n.props.style : [n.props.style];
    return Object.assign({}, ...plats.filter(Boolean).flat(Infinity));
  };

  /**
   * LE PLAN PREND TOUT L'ÉCRAN — maquette A, choisie par le patron : « la
   * partie haute semble prendre trop de place alors que le plus important
   * reste le plan ». Une ligne en haut, deux en bas, tout le reste au dessin ;
   * et plus aucune colonne contre son bord droit.
   */
  const absolus = (tree: TestRenderer.ReactTestRenderer) =>
    tree.root.findAll((n) => typeof n.type === 'string' && style(n).position === 'absolute');

  it('l’en-tête tient sur une seule ligne, posée sur le plan', () => {
    const tree = monter('scan');
    const tete = absolus(tree).filter(
      (n) => n.findAll((x) => x.props.accessibilityLabel === 'Retour').length > 0 && typeof style(n).top === 'number' && style(n).flexDirection === 'row',
    );
    expect(tete).toHaveLength(1);
    // Le nom, le contrôle, l'export et le menu : tous dans cette ligne-là.
    for (const l of ['Exporter ou imprimer le plan', 'Options du plan']) {
      expect([l, tete[0].findAll((x) => x.props.accessibilityLabel === l).length > 0]).toEqual([l, true]);
    }
    // Et le plan sait où elle finit : il se cadre dessous.
    const plan = tree.root.findByType(FloorplanEditor);
    expect(plan.props.marges.haut).toBeGreaterThanOrEqual(Number(style(tete[0]).top) + 44);
    // Les deux lignes du bas, et rien de plus, lui sont retirées en bas.
    expect(plan.props.marges.bas).toBeLessThanOrEqual(34 + 64 + 44 + 2 * 8);
  });

  it('la barre s’arrête avant le bouton bleu, et ne défile pas', () => {
    const tree = monter('scan');
    const portant = (label: string) =>
      absolus(tree)
        .filter((n) => typeof style(n).bottom === 'number' && n.findAll((x) => x.props.accessibilityLabel === label).length > 0)
        .map(style)
        .pop()!;
    const barre = portant('Afficher');
    const bleu = portant('Édition');
    expect(barre.bottom).toBe(bleu.bottom);
    expect(barre.right).toBeGreaterThanOrEqual(Number(bleu.right) + 72);
    expect(tree.root.findAllByType(ScrollView).filter((n) => style(n).position === 'absolute')).toHaveLength(0);
  });

  it('2D et 3D sont deux moitiés du même bouton ; l’active ne fait rien', () => {
    const tree = monter('scan');
    const touche = (l: string) => tree.root.findAll(estUneTouche).find((n) => n.props.accessibilityLabel === l)!;
    expect(touche('2D').props.accessibilityState).toEqual({ selected: true });
    expect(touche('3D').props.accessibilityState).toEqual({ selected: false });
    act(() => touche('2D').props.onPress());
    act(() => {
      jest.advanceTimersByTime(300);
    });
    expect(tree.root.findAllByType(FloorplanEditor)).toHaveLength(1);
    expect(textes(tree)).not.toContain('Plan 2D');
  });
});

/**
 * LA BARRE DU BAS RESPECTE L'INDICATEUR D'ACCUEIL.
 *
 * Relevé du chantier, capture à l'appui : « le menu en bas est trop collé au
 * bord ». Les mots « Meubles » et « Surfaces » étaient tranchés par le trait
 * blanc de l'iPhone. Toutes les applications réservent cette bande ; on la
 * demande au système plutôt que de la coder en dur — c'est la même mesure
 * sur un modèle à encoche, sur un modèle à bouton, et sur un iPad.
 */
describe('les marges du système', () => {
  it('remonte les commandes au-dessus de l’indicateur, sans creuser la carte', () => {
    const tree = monter('scan');
    const style = (n: TestRenderer.ReactTestInstance) => {
      const plats = Array.isArray(n.props.style) ? n.props.style : [n.props.style];
      return Object.assign({}, ...plats.filter(Boolean).flat(Infinity));
    };
    // La carte ne porte PLUS la réserve en padding : son blanc descend
    // jusqu'au bord, sinon les pastilles tombent sur le gris de la page —
    // c'est exactement ce que montrait la capture.
    const creuse = tree.root.findAll(
      (n) => style(n).paddingBottom === 34 && style(n).flex === 1,
    ).length;
    expect(`${creuse === 0 ? 'plein' : 'creusé'}`).toBe('plein');
    /*
      La barre se pose sur l'indicateur d'accueil, dont la barre blanche
      n'occupe que les treize derniers points : elle le dégage de moitié, sans
      laisser une bande vide sous elle.
    */
    const barre = tree.root
      .findAll((n) => typeof n.type === 'string' && style(n).position === 'absolute' && typeof style(n).bottom === 'number')
      .filter((n) => n.findAll((x) => x.props.accessibilityLabel === 'Afficher').length > 0)
      .map(style)
      .pop();
    expect(barre!.bottom).toBeGreaterThanOrEqual(13 + 8);
  });
});

/**
 * LA BASCULE 2D ↔ 3D : LE PLAN SE RELÈVE, IL NE SAUTE PAS.
 *
 * Relevé du chantier : « au passage du 2D au 3D et inversement, le plan doit
 * se placer exactement comme l'autre ; ajoute une rapide animation, comme si
 * le 2D se construisait en 3D ». Les deux vues partagent la même projection :
 * la 3D SANS inclinaison EST le plan. La bascule n'invente donc rien — elle
 * entre à plat, dans l'orientation exacte du plan, puis relève.
 */
describe('la bascule entre le plan et le volume', () => {
  it('entre en 3D à plat, dans l’orientation du plan, puis relève', () => {
    const tree = monter('scan');
    const plan = tree.root.findByType(FloorplanEditor);
    // Le plan a été tourné d'un quart de tour par l'utilisateur.
    act(() =>
      plan.props.onView({ zoom: 1.4, ox: 12, oy: -8, rot: Math.PI / 2 }),
    );

    const pastille = tree.root
      .findAll(estUneTouche)
      .find((n) => n.props.accessibilityLabel === '3D');
    expect(pastille).toBeDefined();
    act(() => pastille!.props.onPress());

    // La bascule commence par un bref fondu : la vue 3D paraît ensuite.
    act(() => {
      jest.advanceTimersByTime(130);
    });
    const vue3d = () => tree.root.findByType(Iso3DView).props.value;
    // Même orientation, même zoom, même cadrage — et À PLAT.
    expect(vue3d().theta).toBeCloseTo(90, 3);
    expect(vue3d().zoom).toBeCloseTo(1.4, 3);
    expect(vue3d().ox).toBe(12);
    expect(vue3d().tilt).toBeLessThan(12);

    // Puis le volume se relève tout seul, en tournant de trois quarts : de
    // face, une maquette ne montre qu'un mur.
    act(() => {
      jest.advanceTimersByTime(900);
    });
    expect(vue3d().tilt).toBeGreaterThan(30);
    expect(Math.abs(vue3d().theta - 90)).toBeGreaterThan(20);
    expect(Math.abs(vue3d().theta - 90)).toBeLessThan(50);
  });
});

/**
 * LE DOSSIER SE PRÉPARE PENDANT QU'ON CHOISIT.
 *
 * Relevé du chantier : « aucune latence n'est tolérée si elle peut être évitée
 * en chargeant au préalable ». L'assemblage du PDF — plan, deux vues 3D,
 * élévations, schémas, métré — tombait tout entier APRÈS l'appui sur le
 * bouton : l'écran se figeait une demi-seconde, et l'on croyait avoir mal
 * appuyé. Or l'électricien passe plusieurs secondes à régler ses options :
 * c'est là qu'il faut travailler.
 */
describe('le préchargement du dossier', () => {
  it('bâtit le PDF dès que les choix se posent, avant tout appui', () => {
    const pdf = require('../src/export/pdf');
    // L'écran bâtit son dossier par `chantierDuDossier` (feuille par feuille, sans
    // figer) : mêmes trois premiers arguments que `buildScanPdf`.
    const espion = jest.spyOn(pdf, 'chantierDuDossier');
    espion.mockClear();
    const tree = monter('export');
    arbre = tree;
    // Rien tant que la main bouge encore.
    expect(espion).not.toHaveBeenCalled();
    act(() => {
      jest.advanceTimersByTime(1200);
    });
    // ...et le dossier est prêt, sans que personne n'ait touché le bouton.
    expect(espion.mock.calls.length).toBeGreaterThan(0);
    espion.mockRestore();
  });
});

