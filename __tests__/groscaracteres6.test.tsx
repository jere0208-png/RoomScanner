/**
 * TEXTE PLUS GRAND, À 375 DE LARGE — tour 6 : ce qui se coupait encore.
 *
 * Relevé au banc, à 200 % : « 3,40 × 3,… » sous un modèle, « Meuble TV sus… »,
 * « Scandina… », « Réalité augm… », « Reno / mmer » sous sa pastille,
 * « Appare / nce » dans le profil. Une place comptée plafonne le mot ; ailleurs,
 * il prend ses lignes. À taille normale, rien ne change : chaque épreuve le dit.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

let mockGrossissement = 1;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 375, height: 667, scale: 2, fontScale: mockGrossissement }),
}));

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { BilanDuReleveCarte } from '../src/components/BilanDuReleve';
import { Bouton } from '../src/components/Bouton';
import { CeilingBar } from '../src/components/CeilingBar';
import { ChoixOuverture } from '../src/components/ChoixOuverture';
import { ControlePastille } from '../src/components/ControlePastille';
import { DecorSheet } from '../src/components/DecorSheet';
import { CATALOGUE as MODELES_OUVERTURE } from '../src/geometry/modelesOuvertures';
import { PLAFOND_TITRE } from '../src/components/EnTetePage';
import { RoomBar } from '../src/components/RoomBar';
import { RoomChoice } from '../src/components/RoomChoice';
import { SelectionMeublesBar } from '../src/components/SelectionMeublesBar';
import { ActionSheet } from '../src/components/Sheet';
import { ProfilScreen } from '../src/screens/ProfilScreen';
import { ElecSheet } from '../src/screens/result/ElecSheet';
import { FurnitureSheet } from '../src/screens/result/FurnitureSheet';
import { PeintureSheet } from '../src/screens/result/PeintureSheet';
import { getStyles } from '../src/screens/result/styles';
import type { BilanAffiche } from '../src/store/bilanStore';
import { useScanStore } from '../src/store/scanStore';
import { PLAFOND_BARRE, light } from '../src/theme';

const rien = () => {};
const styles = getStyles(light) as unknown as Record<string, object>;
let arbre: TestRenderer.ReactTestRenderer | null = null;
const monter = (e: React.ReactElement, gros = 1) => {
  mockGrossissement = gros;
  act(() => arbre?.unmount());
  act(() => {
    arbre = TestRenderer.create(e);
  });
  return arbre!;
};
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  mockGrossissement = 1;
  jest.useRealTimers();
});
const mots = (n: TestRenderer.ReactTestInstance) => [n.props.children].flat(9).join('');
const texte = (t: TestRenderer.ReactTestRenderer, mot: string | RegExp) => {
  const n = t.root.findAllByType(Text).find((x) => (typeof mot === 'string' ? mots(x) === mot : mot.test(mots(x))));
  expect([String(mot), !!n]).toEqual([String(mot), true]);
  return n!.props;
};
const plat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as Record<string, unknown>;

describe('« Dessiner », « Meubler », « Décorer »', () => {
  it('les cotes d’un modèle se resserrent au lieu de se couper', () => {
    const p = texte(monter(<RoomChoice modeles={[{ nom: 'Chambre', largeur: 3.4, profondeur: 3 }]} onChoose={rien} onCustom={rien} compact />), /3,40 × 3,00/);
    expect([p.adjustsFontSizeToFit, p.minimumFontScale]).toEqual([true, 0.8]);
  });
  it('« Meuble TV suspendu » : trois vignettes par rangée, deux larges quand c’est agrandi', () => {
    const largeur = (g: number) => {
      const t = monter(<FurnitureSheet visible quete="Meuble TV suspendu" onQuete={rien} onClose={rien} onPick={rien} />, g);
      return plat(t.root.findAll((n) => /^Meuble TV suspendu/.test(n.props.accessibilityLabel ?? '') && !!n.props.style)[0].props.style).width as number;
    };
    // La rangée fait 279 points, un écart de 8 entre deux vignettes.
    expect([3 * largeur(1) + 2 * 8, 2 * largeur(2) + 8].map(Math.round)).toEqual([279, 279]);
  });
  it('« Scandinave » et « Bord de mer » se resserrent', () => {
    useScanStore.getState().reset();
    useScanStore.setState({ screen: 'result', rooms: [{ id: 'r1', name: 'Séjour', floor: null }] as never });
    const t = monter(<DecorSheet visible onClose={rien} pieceInitiale="r1" />, 2);
    const onglet = t.root.findAll((n) => n.props.accessibilityLabel === 'Ambiance' && typeof n.props.onPress === 'function')[0];
    act(() => onglet.props.onPress());
    for (const mot of ['Scandinave', 'Bord de mer']) expect([mot, texte(t, mot).adjustsFontSizeToFit]).toEqual([mot, true]);
  });
});

describe('le bilan du relevé', () => {
  it('« Réalité augmentée » a ses deux lignes, à toute taille', () => {
    const bilan = {
      score: 63, etoiles: 1, mention: 'À compléter', titre: 'Pièce non ajoutée', conseil: 'Rescannez-la.', cleDuConseil: 'structure',
      pieces: 1, surface: 20, murs: 4, portes: 1, fenetres: 0, meubles: 0, criteres: [],
    } as unknown as BilanAffiche;
    const lignes = (g: number) =>
      texte(monter(<BilanDuReleveCarte bilan={bilan} onFermer={rien} onVoir3D={rien} onRealiteAugmentee={rien} />, g), 'Réalité augmentée').numberOfLines;
    expect([lignes(1), lignes(2)]).toEqual([2, 2]);
  });
});

describe('les bandeaux du plan', () => {
  const piece = (
    <RoomBar
      room={{ id: 'r1', name: 'Séjour' }} surface={{ area: 12.4, exact: true }} extent={{ width: 4.2, depth: 3.1 }} hauteur={2.5}
      styles={styles} onName={rien} onCotes={rien} onHeight={rien} onDupliquer={rien} onFusionner={rien} onScinder={rien} onPeindre={rien} onRetirer={rien}
    />
  );
  const choisis = (
    <SelectionMeublesBar
      ids={['a']} styles={styles} palette={light} onAligner={rien} onRepartir={rien} onNudge={rien} onRetirer={rien} onTerminer={rien} onMenu={rien}
    />
  );
  const spot = (
    <CeilingBar
      fixture={{ id: 'c1', kind: 'dcl', roomId: 'r1', at: { x: 2.5, z: 2 } }} walls={[]} trame={0} styles={styles} palette={light}
      onMove={rien} onPrompt={rien} onLink={rien} onRemove={rien} onDone={rien}
    />
  );
  it.each([
    ['Renommer', piece],
    ['Terminer', choisis],
    ['Terminer', spot],
  ])('« %s » tient sur une ligne sous sa pastille', (mot, barre) => {
    const p = texte(monter(barre, 2), mot);
    expect([p.numberOfLines, p.maxFontSizeMultiplier, p.adjustsFontSizeToFit]).toEqual([1, PLAFOND_BARRE, true]);
  });
  it.each([
    ['Séjour', piece],
    ['Touchez un meuble pour l’ajouter', choisis],
    ['Point lumineux DCL', spot],
  ])('« %s » se lit en entier quand il est agrandi', (mot, barre) => {
    expect(texte(monter(barre), mot).numberOfLines).toBe(1);
    expect(texte(monter(barre, 2), mot).numberOfLines).toBeUndefined();
  });
});

describe('les feuilles et les boutons', () => {
  it('le compte des alertes reste dans sa pastille', () => {
    expect(texte(monter(<ControlePastille releve alertes={1} onPress={rien} />, 2), '1').maxFontSizeMultiplier).toBe(PLAFOND_BARRE);
  });
  it('l’aide d’un menu a trois lignes à 200 %, une à taille normale', () => {
    const menu = <ActionSheet data={{ title: 'Plan', actions: [{ label: 'Pièce', hint: 'Une aide.', onPress: rien }] }} onClose={rien} />;
    expect([texte(monter(menu), 'Une aide.').numberOfLines, texte(monter(menu, 2), 'Une aide.').numberOfLines]).toEqual([1, 3]);
  });
  it('un bouton passe à la ligne au lieu de se couper, et reste centré', () => {
    const b = <Bouton label="Visiter l’appartement exemple" onPress={rien} />;
    expect(texte(monter(b), /Visiter/).numberOfLines).toBe(1);
    const p = texte(monter(b, 2), /Visiter/);
    expect([p.numberOfLines, plat(p.style).textAlign]).toEqual([undefined, 'center']);
  });
  it('« Blanc cassé » prend deux lignes sous sa teinte, un mot seul se resserre', () => {
    const f = <PeintureSheet visible nomPiece="le séjour" choisie={null} onChoisir={rien} onClose={rien} />;
    expect(texte(monter(f), 'Blanc cassé').numberOfLines).toBe(1);
    const p = texte(monter(f, 2), 'Blanc cassé');
    expect([p.numberOfLines, p.maxFontSizeMultiplier]).toEqual([2, PLAFOND_BARRE]);
  });
  it('chaque modèle de porte et de fenêtre garde son nom dans sa case', () => {
    const t = monter(<ChoixOuverture visible onClose={rien} onChoisir={rien} />, 2);
    expect(MODELES_OUVERTURE.length).toBeGreaterThan(14);
    for (const { nom } of MODELES_OUVERTURE) {
      const p = texte(t, nom);
      expect([nom, p.maxFontSizeMultiplier, p.numberOfLines, p.adjustsFontSizeToFit]).toEqual([nom, PLAFOND_TITRE, 2, true]);
    }
  });
  it('le choix d’un appareil : deux tuiles larges par rangée quand c’est agrandi', () => {
    const largeur = (g: number) => {
      const t = monter(<ElecSheet visible vue="catalogue" wallId={null} focusX={undefined} selectedId={null} onSelect={rien} onChoose={rien} onClose={rien} />, g);
      return plat(t.root.findAll((n) => n.props.accessibilityLabel === 'Thermostat' && !!n.props.style)[0].props.style).width;
    };
    expect([largeur(1), largeur(2)]).toEqual([plat(styles.elecChip).width, '48%']);
  });
});

describe('le profil', () => {
  it('« Apparence » a toute la largeur : sa valeur passe dessous', () => {
    const valeur = (g: number) => plat(texte(monter(<ProfilScreen />, g), /^Système/).style).maxWidth;
    expect([valeur(1), valeur(2)]).toEqual(['55%', '100%']);
  });
});

it('le catalogue des portes : trois par ligne, deux en gros texte, et le nom sur deux lignes', () => {
  const rendu = (g: number) => {
    const t = monter(<ChoixOuverture visible onClose={rien} onChoisir={rien} />, g);
    const cases = t.root.findAll((n) => n.props?.accessibilityLabel?.startsWith?.('Porte double,') && plat(n.props.style).width);
    return [Math.round(Number(plat(cases[0].props.style).width)), texte(t, 'Porte double').numberOfLines];
  };
  const [trois, lignes] = rendu(1);
  const [deux] = rendu(1.35);
  expect(lignes).toBe(2);
  expect(deux).toBeGreaterThan(trois * 1.45);
});
