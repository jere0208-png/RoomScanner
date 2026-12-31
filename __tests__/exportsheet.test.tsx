/**
 * LA FEUILLE DES SORTIES.
 *
 * Elle est la porte de tout ce que l application produit : un format qui n y
 * figure pas n existe pas pour l utilisateur, quelle que soit la qualite du
 * code qui le genere. Ce banc verifie que chaque sortie est LA et qu elle
 * appelle bien la sienne — l erreur classique etant de brancher deux entrees
 * sur la meme action.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { Presse } from '../src/components/Presse';
import TestRenderer, { act } from 'react-test-renderer';
import { ExportSheet, HAUTEUR_CARTE } from '../src/screens/result/ExportSheet';
import { ETIQUETTES, PLAN_EXEMPLE, PetiteFeuille, cadrerLePlan, fondDeCarte } from '../src/components/PetiteFeuille';
import { dark, light } from '../src/theme';
import { useAccountStore } from '../src/store/accountStore';

const appels: string[] = [];
const monter = (modeElec = true) => {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(
      <ExportSheet
        visible
        modeElec={modeElec}
        onClose={() => {}}
        onDismiss={() => {}}
        onPdf={() => appels.push('pdf')}
        onObj={() => appels.push('obj')}
        onMaterial={() => appels.push('materiel')}
        onCsv={() => appels.push('csv')}
        onDxf={() => appels.push('dxf')}
        onImage={() => appels.push('image')}
      />,
    );
  });
  return t;
};

beforeEach(() => {
  appels.length = 0;
});

describe('les sorties offertes', () => {
  it('propose le DXF a cote du PDF', () => {
    const t = monter();
    const mots = t.root.findAllByType(Text).map((n) => String(n.props.children));
    expect(mots.join(' | ')).toContain('Plan DXF');
    // Et il se presente pour ce qu il est : un dessin qu on rouvre ailleurs.
    expect(mots.join(' | ')).toMatch(/AutoCAD|ArchiCAD/);
    act(() => t.unmount());
  });

  /*
    UNE SORTIE PAR LIGNE, ET CHACUNE MONTRE CE QU ELLE DONNE — releve du
    patron : « revois le menu exporter pour afficher des options dans un
    listing vertical 1 par 1, avec des images de fond pour une comprehension
    visuelle ».

    La grille de deux tenait dans l ecran, mais chaque tuile ne portait
    qu une icone : on lisait le format, on ne voyait pas le resultat. Chaque
    carte prend maintenant la largeur, et son fond le montre — dessine avec
    le plan qu on vient de relever. La liste defile si l ecran est court.
  */
  const tuiles = (t: TestRenderer.ReactTestRenderer) =>
    t.root
      .findAllByType(Presse)
      .filter((n) => typeof n.props.onPress === 'function' && n.props.accessibilityLabel !== 'Fermer');

  it('range les sorties en liste, une par ligne, dans une vue qui defile', () => {
    const t = monter();
    const liste = tuiles(t);
    expect(liste).toHaveLength(6);
    for (const x of liste) {
      const st = StyleSheet.flatten(x.props.style) as { width?: unknown; height?: number; minHeight?: number };
      // Pleine largeur : aucune demi-largeur ne traine.
      expect(st.width).toBeUndefined();
      // Une hauteur MINIMALE, plus une hauteur fixe : la revue de lancement
      // a vu « a envoyer… » coupe dans une carte de 92 points (voir
      // `exportsanstroncature.test.tsx`).
      expect(st.height).toBeUndefined();
      expect(st.minHeight).toBe(HAUTEUR_CARTE);
    }
    // Toutes dans la meme liste qui defile, sans grille qui passe a la ligne.
    const defile = t.root.findAllByType(ScrollView);
    expect(defile).toHaveLength(1);
    for (const x of liste) {
      let n: TestRenderer.ReactTestInstance | null = x.parent;
      let dans = false;
      while (n) {
        if (n === defile[0]) dans = true;
        expect((StyleSheet.flatten(n.props?.style) as { flexWrap?: string } | undefined)?.flexWrap).not.toBe('wrap');
        n = n.parent;
      }
      expect(dans).toBe(true);
    }
    act(() => t.unmount());
  });

  it('chaque carte porte sa petite feuille, son format, et le plan releve', () => {
    const murs = [
      { a: { x: 0, z: 0 }, b: { x: 4, z: 0 } },
      { a: { x: 4, z: 0 }, b: { x: 4, z: 3 } },
    ];
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      t = TestRenderer.create(
        <ExportSheet
          visible
          murs={murs}
          onClose={() => {}}
          onDismiss={() => {}}
          onPdf={() => {}}
          onObj={() => {}}
          onMaterial={() => {}}
          onCsv={() => {}}
          onDxf={() => {}}
          onImage={() => {}}
        />,
      );
    });
    const fonds = t.root.findAllByType(PetiteFeuille);
    // Sans Pro, l'image gratuite vient en tête (revue « Bernard »).
    expect(fonds.map((f) => f.props.kind)).toEqual(['image', 'pdf', 'obj', 'materiel', 'csv', 'dxf']);
    for (const f of fonds) {
      expect(f.props.murs).toBe(murs);
      expect(f.findAllByType(Text).map((n) => n.props.children)).toEqual([ETIQUETTES[f.props.kind as keyof typeof ETIQUETTES].mot]);
    }
    // Revue « clair-20 » : un seul traitement pour toutes les cartes. L ecran
    // noir du DXF est dans le dessin ; son titre est a l encre, comme ailleurs.
    const titreDxf = t.root.findAllByType(Text).find((n) => n.props.children === 'Plan DXF')!;
    expect(StyleSheet.flatten(titreDxf.props.style).color).toBe(light.ink);
    const titrePdf = t.root.findAllByType(Text).find((n) => n.props.children === 'Plan PDF')!;
    expect(StyleSheet.flatten(titrePdf.props.style).color).toBe(light.ink);
    act(() => t.unmount());
  });

  it('chaque carte se dit au lecteur d ecran : son nom, et ce qu elle donne', () => {
    const t = monter();
    // Le nom, suivi de ce qu'il coute : voir `exportsanstroncature.test.tsx`.
    const pdf = tuiles(t).find((x) => String(x.props.accessibilityLabel).startsWith('Plan PDF'))!;
    expect(pdf.props.accessibilityRole).toBe('button');
    expect(pdf.props.accessibilityHint).toMatch(/Cot/);
    act(() => t.unmount());
  });

  it('chaque tuile appelle la sienne, et pas celle d a cote', () => {
    const t = monter();
    const liste = tuiles(t);
    // Six sorties : PDF, 3D, materiel, CSV, DXF, image.
    expect(liste.length).toBe(6);
    for (const tuile of liste) act(() => tuile.props.onPress());
    // Chacune une fois, aucune deux fois : un doublon signalerait deux
    // entrees branchees sur la meme action.
    for (const nom of ['pdf', 'obj', 'materiel', 'csv', 'dxf', 'image']) {
      expect(appels.filter((a) => a === nom)).toHaveLength(1);
    }
    act(() => t.unmount());
  });
});

describe('les petites feuilles', () => {
  it('cadrent le plan dans leur zone, sans deborder', () => {
    const boite = { x: 100, y: 10, w: 120, h: 60 };
    const segs = cadrerLePlan(
      [
        { a: { x: 2, z: 5 }, b: { x: 12, z: 5 } },
        { a: { x: 12, z: 5 }, b: { x: 12, z: 9 } },
      ],
      boite,
    );
    for (const s of segs) {
      for (const [x, y] of [[s.x1, s.y1], [s.x2, s.y2]]) {
        expect(x).toBeGreaterThanOrEqual(boite.x - 1e-9);
        expect(x).toBeLessThanOrEqual(boite.x + boite.w + 1e-9);
        expect(y).toBeGreaterThanOrEqual(boite.y - 1e-9);
        expect(y).toBeLessThanOrEqual(boite.y + boite.h + 1e-9);
      }
    }
  });

  it('sans murs, un logement d exemple : le dessin ne reste jamais blanc', () => {
    expect(cadrerLePlan([], { x: 0, y: 0, w: 100, h: 50 })).toHaveLength(PLAN_EXEMPLE.length);
  });

  it('la carte est claire le jour, profonde la nuit ; les etiquettes portent du blanc', () => {
    const { luminance } = require('../src/geometry/appearance') as typeof import('../src/geometry/appearance');
    expect(luminance(fondDeCarte(light))).toBeGreaterThan(0.8);
    expect(luminance(fondDeCarte(dark))).toBeLessThan(0.2);
    // Contraste WCAG du blanc : 4,5 au moins.
    const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    for (const { teinte } of Object.values(ETIQUETTES)) {
      const [r, g, b] = [1, 3, 5].map((k) => lin(parseInt(teinte.slice(k, k + 2), 16) / 255));
      expect([teinte, 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) >= 4.5]).toEqual([teinte, true]);
    }
  });
});

/*
  LE PRO SE DIT AVANT LE TOUCHER — modèle « exporter et partager ». Une
  carte qui ouvre l'offre au lieu du fichier, sans prévenir, ressemble à un
  piège ; un badge « PRO » sur ce qui est Pro, et rien sur l'image
  filigranée, qui reste libre.
*/
describe('le badge Pro', () => {
  const badges = (t: TestRenderer.ReactTestRenderer) =>
    t.root
      .findAll((n) => typeof n.props?.testID === 'string' && n.props.testID.startsWith('badge-pro-'))
      .map((n) => n.props.testID as string)
      .filter((x, i, a) => a.indexOf(x) === i)
      .sort();

  it('marque les exports Pro, pas l’image, quand on n’est pas abonné', () => {
    act(() => useAccountStore.setState({ pro: false }));
    const t = monter();
    expect(badges(t)).toEqual(
      ['badge-pro-csv', 'badge-pro-dxf', 'badge-pro-materiel', 'badge-pro-obj', 'badge-pro-pdf'],
    );
    act(() => t.unmount());
  });

  it('et disparaît chez l’abonné : il n’y a plus rien à acheter', () => {
    act(() => useAccountStore.setState({ pro: true }));
    const t = monter();
    expect(badges(t)).toEqual([]);
    act(() => t.unmount());
    act(() => useAccountStore.setState({ pro: false }));
  });
});

describe('pour le particulier', () => {
  it('le PDF et l’image d’abord ; les formats techniques sous « Autres formats »', () => {
    const t = monter(false);
    const titres = () => t.root.findAllByType(Text).map((n) => String(n.props.children));
    expect(titres()).toContain('Plan PDF');
    expect(titres()).toContain('Image du plan');
    expect(titres()).not.toContain('Plan DXF');
    const autres = t.root.findAllByType(Presse).find((n) => n.props.accessibilityLabel === 'Autres formats')!;
    act(() => autres.props.onPress());
    expect(titres()).toContain('Plan DXF');
    act(() => t.unmount());
  });
});
