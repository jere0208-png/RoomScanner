/**
 * UN ATTRIBUT RETIRÉ DOIT S'EFFACER AUSSI SUR L'IPHONE.
 *
 * Même famille que « Recadrer » (01/01/2027) : `react-native-svg` garde la
 * dernière valeur de certains attributs quand ils disparaissent. Une fenêtre
 * passée du volet roulant aux battants gardait un battant en tirets.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import fs from 'fs';
import path from 'path';
import React from 'react';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import TestRenderer, { act } from 'react-test-renderer';
import { PastilleNature } from '../src/components/PastilleNature';
import { useScanStore } from '../src/store/scanStore';
import { TRAIT_PLEIN } from '../src/ui/traitPlein';
import { monterLePlan } from '../tools/epreuves/motsDuPlan';

const { GARDES } = require('../tools/epreuves/attributsGardes') as { GARDES: string[] };

const passer = (de: React.ReactElement, vers: React.ReactElement) => {
  // React répète l'erreur sur la console : elle est attendue.
  const muet = jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    let t!: TestRenderer.ReactTestRenderer;
    act(() => void (t = TestRenderer.create(<Svg width={9} height={9}>{de}</Svg>)));
    act(() => t.update(<Svg width={9} height={9}>{vers}</Svg>));
    act(() => t.unmount());
  } finally {
    muet.mockRestore();
  }
};

it('la liste est celle du natif installé', () => {
  const racine = path.join(__dirname, '../node_modules/react-native-svg/apple');
  const lus = new Set<string>();
  for (const dossier of ['Utils', 'Shapes', 'Elements', 'Text']) {
    for (const f of fs.readdirSync(path.join(racine, dossier))) {
      if (!/\.(mm|h)$/.test(f)) continue;
      const source = fs.readFileSync(path.join(racine, dossier, f), 'utf8');
      // « id x = … (props.x); if (x != nil) { … } », « if (props.x.size() … », « if (couleur(props.x)) ».
      for (const m of source.matchAll(/id (\w+) = RNSVGConvertFollyDynamicToId\(\w+\.(\w+)\);\s*if \(\1 != nil\)/g)) lus.add(m[2]);
      for (const m of source.matchAll(/if \(\w+[pP]rops\.(\w+)\.size\(\)/g)) lus.add(m[1]);
      for (const m of source.matchAll(/if \(RCTUIColorFromSharedColor\(\w+[pP]rops\.(\w+)\)\)/g)) lus.add(m[1]);
    }
  }
  expect([...lus].sort()).toEqual([...GARDES].sort());
});

describe('le banc refuse ce que l’iPhone garde', () => {
  it.each<[string, React.ReactElement, React.ReactElement]>([
    ['les tirets', <Path key="a" d="M0 0" strokeDasharray="4 3" />, <Path key="a" d="M0 0" />],
    ['les tirets, mis à « none »', <Path key="a" d="M0 0" strokeDasharray="4 3" />, <Path key="a" d="M0 0" strokeDasharray="none" />],
    ['la place d’un groupe', <G key="a" transform="translate(3 4)" />, <G key="a" />],
    ['la place d’un groupe, par x', <G key="a" x={3} />, <G key="a" />],
    ['l’épaisseur', <Line key="a" stroke="red" strokeWidth={4} />, <Line key="a" stroke="red" />],
    ['l’arrondi', <Rect key="a" rx={4} />, <Rect key="a" />],
    ['la police d’un groupe', <G key="a" fontSize={9} />, <G key="a" />],
    ['son dernier attribut de trait', <G key="a" stroke="red" />, <G key="a" />],
  ])('%s', (_, de, vers) => {
    expect(() => passer(de, vers)).toThrow(/sur l’iPhone, <\w+> garde/);
  });

  it.each<[string, React.ReactElement, React.ReactElement]>([
    ['un trait plein écrit', <Path key="a" d="M0 0" strokeDasharray="4 3" />, <Path key="a" d="M0 0" strokeDasharray={TRAIT_PLEIN} />],
    ['un groupe remis à sa place', <G key="a" transform="translate(3 4)" />, <G key="a" transform="matrix(1 0 0 1 0 0)" />],
    ['ce qui s’efface tout seul', <Path key="a" d="M0 0" fill="red" opacity={0.3} stroke="red" strokeOpacity={0.5} strokeDashoffset={2} clipPath="url(#a)" />, <Path key="a" d="M0 0" fill="red" />],
    ['un mot sans place', <SvgText key="a" x={3} y={4}>a</SvgText>, <SvgText key="a">a</SvgText>],
    ['un autre dessin au même endroit', <Path key="a" d="M0 0" strokeDasharray="4 3" />, <Path key="b" d="M0 0" />],
  ])('et laisse passer %s', (_, de, vers) => {
    expect(() => passer(de, vers)).not.toThrow();
  });
});

describe('les traits qui passent de tireté à plein', () => {
  const tirets = (v: unknown) => (Array.isArray(v) ? v.length > 0 : !!v);

  it('les volets d’une fenêtre, du roulant aux battants', () => {
    const m = monterLePlan({ editable: true });
    const id = useScanStore.getState().openings.find((o) => o.type === 'window')!.id;
    const poser = (genre: 'roulant' | 'battant') => act(() => useScanStore.getState().setVolet([id], genre));
    const volets = () => m.r.findAllByType(Path).filter((n) => n.props.testID === `volet-${id}`).map((n) => tirets(n.props.strokeDasharray));
    poser('roulant');
    expect(volets()).toEqual([true]);
    poser('battant');
    expect(volets().length).toBeGreaterThan(0);
    expect(volets()).not.toContain(true);
    m.demonter();
  });

  it('un mur à démolir redevenu cloison, sur sa pastille', () => {
    let t!: TestRenderer.ReactTestRenderer;
    act(() => void (t = TestRenderer.create(<PastilleNature nature="demolir" />)));
    act(() => t.update(<PastilleNature nature="cloison" />));
    expect(tirets(t.root.findByType(Rect).props.strokeDasharray)).toBe(false);
    act(() => t.unmount());
  });
});

it('aucun dessin n’écrit « rien » à la place d’une valeur que l’iPhone garderait', () => {
  const fautes: string[] = [];
  const lire = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) lire(f);
      else if (f.endsWith('.tsx')) {
        const source = fs.readFileSync(f, 'utf8');
        for (const m of source.matchAll(/\b(strokeDasharray|strokeWidth|transform|rx|ry)=\{([^{}]*\b(?:undefined|null)\b[^{}]*)\}/g)) fautes.push(`${path.basename(f)} ${m[0]}`);
      }
    }
  };
  lire(path.join(__dirname, '../src'));
  expect(fautes).toEqual([]);
});
