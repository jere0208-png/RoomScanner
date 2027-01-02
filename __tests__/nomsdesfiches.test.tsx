/**
 * LE NOM SE LIT ENTIER SUR SA FICHE, ET LA FICHE NE SAUTE PAS — superviseur
 * design, 02/01/2027 : « Boîte de rangem… » à 393, « Boîte de range… » à 375.
 * Tous les noms du catalogue, des portes et fenêtres, des appareils et des
 * lampes, à trois largeurs d'iPhone, sans rétrécir une lettre.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}), removeItem: jest.fn(async () => {}) }));
let mockEcran = { width: 393, height: 852, fontScale: 1, scale: 3 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: () => mockEcran }));

import React from 'react';
import { StyleSheet, View, type TextStyle, type ViewStyle } from 'react-native';
import renderer, { act, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { BORD } from '../src/components/BarreDuPlan';
import { CroixFermer } from '../src/components/CroixFermer';
import { EnAttente } from '../src/components/PendingPill';
import { StripBar } from '../src/components/StripBar';
import { Text } from '../src/components/Texte';
import { ECART_DOCK, L_BOUTON_MODE } from '../src/components/ToolPill';
import { CATALOG_ITEMS } from '../src/geometry/catalogue';
import { CEILINGS } from '../src/geometry/ceiling';
import { FIXTURES } from '../src/geometry/electrical';
import { LUMINAIRES } from '../src/geometry/luminaires';
import { CATALOGUE as OUVERTURES } from '../src/geometry/modelesOuvertures';
import { NOM_DU_VOLET } from '../src/geometry/volets';
import { getStyles } from '../src/screens/result/styles';
import { light } from '../src/theme';
import { largeurDuMot } from '../src/ui/feuilleDuPlan';
import { SOLAIRES } from '../src/ui/solaires';

const styles = getStyles(light) as unknown as Record<string, object>;
const plat = (s: unknown) => (StyleSheet.flatten(s as never) ?? {}) as TextStyle & ViewStyle;

/** Ses lignes dans `large`, et le mot qui n'y tient pas ; l'iPhone coupe aussi après un trait d'union. */
function lignes(t: string, corps: number, large: number): { n: number; casse: string | null } {
  let [n, x] = [1, 0];
  let casse: string | null = null;
  for (const mot of t.match(/[^\s-]+-?|\s+/g) ?? []) {
    const l = largeurDuMot(mot) * corps;
    if (/^\s/.test(mot)) { x += l; continue; }
    if (l > large) casse = mot;
    if (x + l > large && x > 0) { n++; x = 0; }
    x += l;
  }
  return { n, casse };
}
const mots = (n: ReactTestInstance) => [n.props.children].flat().join('');
/** La hauteur d'une ligne de la police du téléphone, quand le style n'en dit rien. */
const ligneDe = (s: TextStyle) => s.lineHeight ?? s.fontSize! * 1.2;

/** La fiche telle que `ResultScreen` la pose : du bord à la colonne du bouton bleu. */
function fiche(nom: string, note: string, crayon: boolean) {
  let r!: ReactTestRenderer;
  act(() => {
    r = renderer.create(
      <StripBar
        styles={styles}
        strong={nom}
        note={note}
        dessin={<View style={{ width: 26 }} />}
        onDecorer={crayon ? () => {} : undefined}
        onFermer={() => {}}
        actions={[{ label: 'Retirer', icone: SOLAIRES.supprimer, sansMot: true, onPress: () => {} }]}
      />,
    );
  });
  const titre = r.root.findAllByType(Text).find((t) => mots(t) === nom)!;
  const sous = r.root.findAllByType(Text).find((t) => mots(t) === note)!;
  let tete = titre.parent!;
  while (plat(tete.props.style).flexDirection !== 'row') tete = tete.parent!;
  return { r, titre, sous, tete: plat(tete.props.style) };
}

const carte = (ecran: number) => ecran - BORD - (BORD + L_BOUTON_MODE + ECART_DOCK) - 2 * 12;
const DECORER = 34 + 12;
const CROIX = 36 + 12;
const SILHOUETTE = 26 + 12;

const MEUBLES = [...new Set(CATALOG_ITEMS.map((i) => i.label))];
const LAMPES = [...new Set([...LUMINAIRES.map((l) => l.nom), ...Object.values(CEILINGS).map((c) => c.label)])];
const APPAREILS = [...new Set(Object.values(FIXTURES).map((f) => f.label))];

describe.each([375, 393, 430])('à %i points', (width) => {
  beforeEach(() => { mockEcran = { width, height: 852, fontScale: 1, scale: 3 }; });

  const voir = (cas: [nom: string, note: string, crayon: boolean][]) => {
    const coupes: string[] = [];
    const hauteurs = new Set<number>();
    for (const [nom, note, crayon] of cas) {
      const { r, titre, sous, tete } = fiche(nom, note, crayon);
      const large = carte(width) - SILHOUETTE - CROIX - (crayon ? DECORER : 0);
      expect(titre.props.adjustsFontSizeToFit).toBeFalsy();
      const [st, ss] = [plat(titre.props.style), plat(sous.props.style)];
      const t = lignes(nom, st.fontSize!, large);
      const s = lignes(note, ss.fontSize!, large);
      if (t.n > titre.props.numberOfLines || t.casse || s.n > sous.props.numberOfLines || s.casse) coupes.push(`${nom} / ${note}`);
      // Ce que la fiche prend en haut : le même pour tous, sinon elle saute de l'un à l'autre.
      const contenu = t.n * ligneDe(st) + 1 + s.n * ligneDe(ss);
      hauteurs.add(Math.max(Number(tete.minHeight ?? 0), 36, Math.ceil(contenu - 0.5)));
      act(() => r.unmount());
    }
    expect(coupes).toEqual([]);
    return [...hauteurs];
  };

  it('tous les meubles du catalogue, et la fiche garde sa hauteur', () => {
    expect(MEUBLES).toContain('Boîte de rangement');
    expect(voir(MEUBLES.map((m) => [m, '12,40 × 10,60 m', true]))).toHaveLength(1);
  });

  it('toutes les lampes, seules et à plusieurs', () => {
    expect(voir(LAMPES.flatMap((l): [string, string, boolean][] => [[l, 'Chambre', false], [`12 × ${l}`, 'Chambre', false]]))).toHaveLength(1);
  });

  it('toutes les portes et fenêtres, avec leur volet', () => {
    const noms = OUVERTURES.flatMap((o) => [o.nom, ...Object.values(NOM_DU_VOLET).map((v) => `${o.nom} · ${v}`)]);
    voir(noms.map((n) => ['2,40 × 2,15 m', n, false]));
  });

  it('tous les appareils, à la pose', () => {
    for (const kind of Object.keys(FIXTURES) as (keyof typeof FIXTURES)[]) {
      let r!: ReactTestRenderer;
      act(() => { r = renderer.create(<EnAttente kind={kind} cible={null} onCancel={() => {}} haut={0} />); });
      const nom = r.root.findAllByType(Text).find((t) => mots(t) === FIXTURES[kind].label)!;
      const l = lignes(FIXTURES[kind].label, plat(nom.props.style).fontSize!, width - 24 - 14 - 36 - 36 - 20);
      expect([kind, l.casse, l.n <= nom.props.numberOfLines]).toEqual([kind, null, true]);
      act(() => r.unmount());
    }
    expect(APPAREILS.length).toBeGreaterThan(20);
  });
});

it('la croix garde ses trente-six points : la mesure ci-dessus en dépend', () => {
  let r!: ReactTestRenderer;
  act(() => { r = renderer.create(<CroixFermer onFermer={() => {}} />); });
  const ronds = r.root.findAll((n) => plat(n.props.style).width !== undefined).map((n) => plat(n.props.style).width);
  expect(ronds).toContain(36);
  act(() => r.unmount());
});

/** Les autres fiches dont le titre est un nom choisi ou tapé : deux lignes, jamais « … » au premier mot long. */
it.each([
  ['la fiche d’une pièce', 'screens/result/FichePieceSheet.tsx', 'titre'],
  ['la barre d’une pièce', 'components/RoomBar.tsx', 'bandeauTitre'],
  ['la barre d’une lampe', 'components/CeilingBar.tsx', 'bandeauTitre'],
  ['la barre d’un appareil', 'components/PendingPill.tsx', 'attenteNom'],
  ['l’objet posé au mur', 'components/mur/PoserAuMur.tsx', 'tiroirTitre'],
  ['un appareil, face au mur', 'components/WallElevation.tsx', 'ficheTitre'],
])('%s garde deux lignes pour son nom', (_ou, fichier, style) => {
  const code = jest.requireActual<typeof import('fs')>('fs').readFileSync(`${__dirname}/../src/${fichier}`, 'utf8');
  const titres = code.match(new RegExp(`<Text[^>]*\\b(s|styles)\\.${style}\\b[^>]*>`, 'g')) ?? [];
  expect(titres.length).toBeGreaterThan(0);
  for (const t of titres) expect(t).toMatch(/numberOfLines=\{2\}|lu\(2\)/);
});

/** Aux gros caractères, à 393 : « murs. » restait seul à la ligne, et l'idée touchait les bords de son bouton. */
it('dans « Meubler », les deux phrases qui vont à la ligne gardent deux mots en bas, et de l’air', () => {
  const code = jest.requireActual<typeof import('fs')>('fs').readFileSync(`${__dirname}/../src/screens/result/FurnitureSheet.tsx`, 'utf8');
  expect(code).toContain("{sansMotSeul('Des idées pour toute la pièce')}");
  expect(code).toContain('{sansMotSeul(titreDesLampes(lampes))}');
  expect(Number(code.match(/^ {2}idees: \{.*paddingVertical: (\d+)/m)?.[1])).toBeGreaterThanOrEqual(10);
});
