/**
 * TOUTE TOUCHE DIT CE QU'ELLE EST ET CE QU'ELLE FAIT.
 *
 * Quatre-vingt-trois boutons n'annonçaient pas « bouton » : `Presse` le dit
 * désormais pour eux. Restait ce qui n'est pas un `Presse` : deux voiles, et les
 * dessins du plan. Un dessin qui porte un nom sans `accessible` a l'air en
 * règle, et VoiceOver ne le trouve pourtant jamais.
 *
 * La règle se lit dans le code : une touche neuve n'attend pas qu'on pense à elle.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import * as fs from 'fs';
import * as path from 'path';
import React from 'react';
import { View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import ts from 'typescript';
import { FloorplanEditor } from '../src/components/FloorplanEditor';
import { appartementExemple } from '../src/data/exemple';
import { useScanStore } from '../src/store/scanStore';

const RACINE = path.join(__dirname, '..');

/** Un dessin de la toile : ni rôle ni nom ne servent tant qu'il n'est pas `accessible`. */
const DESSIN = /^(G|Rect|Circle|Ellipse|Path|Polygon|Polyline|Line|SvgText|SousLeMot|LigneAViser|TraceAViser|RondAViser|CadreAViser)$/;
/** Une touche de React Native : elle a besoin d'un rôle, que seuls `Presse` et `Switch` portent d'eux-mêmes. */
const TOUCHE = /^(Presse|Pressable|Touchable\w+|Switch|(Animated\.)?(Text|View|Image))$/;
const GESTE = ['onPress', 'onPressIn', 'onLongPress', 'onValueChange'];

/**
 * CE QUI SE TOUCHE SANS SE DIRE, et pourquoi. Chacun double une touche qui, elle,
 * a son nom, ou prend le doigt où qu'il se pose : le lire en plus ne ferait
 * qu'un nom en double, ou un bouton grand comme l'écran.
 */
const EXCUSES: { fichier: string; reconnu: RegExp; pourquoi: string }[] = [
  { fichier: 'CalqueTrace', reconnu: /accessibilityLabel="Tracer un mur"/, pourquoi: 'toute la surface prend le doigt' },
  { fichier: 'FloorplanEditor', reconnu: /accessibilityLabel="Tirer une pièce"/, pourquoi: 'toute la surface prend le doigt' },
  { fichier: 'FloorplanEditor', reconnu: /onRegleTap/, pourquoi: 'toute la surface prend le doigt' },
  { fichier: 'FloorplanEditor', reconnu: /testID="calque-pose-murale"/, pourquoi: 'toute la surface prend le doigt' },
  { fichier: 'FloorplanEditor', reconnu: /width=\{layout\.w\}[\s\S]*onPress=\{\(e\) => \{\s*\/\/ Le spot/, pourquoi: 'toute la surface prend le doigt' },
  { fichier: 'FloorplanEditor', reconnu: /width=\{layout\.w\}[\s\S]*onPress=\{\(\) => \{[\s\S]*setPier\(null\);\s*onSelectWall/, pourquoi: 'le vide du plan : il lâche ce qui est choisi' },
  { fichier: 'FloorplanEditor', reconnu: /actes\.current\.selectedObjectId\) \{\s*onSelectObject/, pourquoi: 'le sol : la pièce se choisit par son nom' },
  { fichier: 'FloorplanEditor', reconnu: /^<G onPress=\{prenable && !editable/, pourquoi: 'le sol en lecture : l’appui va au dessin le plus proche, qui a son nom' },
  { fichier: 'FloorplanEditor', reconnu: /testID=\{`doigt-nom-/, pourquoi: 'sous le nom de la pièce, qui se lit déjà' },
  { fichier: 'FloorplanEditor', reconnu: /poche-des-murs/, pourquoi: 'chaque mur, chaque cote a sa cible nommée ; le poché rattrape l’appui tombé entre elles' },
  { fichier: 'FloorplanEditor', reconnu: /accessibilityLabel=\{`Autour du meuble/, pourquoi: 'la marge du meuble' },
  { fichier: 'FloorplanEditor', reconnu: /testID=\{`doigt-arc-/, pourquoi: 'le débattement de la porte' },
  { fichier: 'FloorplanEditor', reconnu: /^<G onPress=\{onPress\} pointerEvents=\{GROUPE_MUET\}>$/, pourquoi: 'le corps du mur : il se choisit par sa mesure' },
];

type Faute = { ou: string; tag: string; manque: string; balise: string };

/** Les touches fautives d'un fichier. */
function fautes(source: string, fichier = 'essai.tsx'): Faute[] {
  const arbre = ts.createSourceFile(fichier, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const trouvees: Faute[] = [];
  const visiter = (n: ts.Node) => {
    if (ts.isJsxSelfClosingElement(n) || ts.isJsxOpeningElement(n)) {
      const tag = n.tagName.getText();
      const a = new Map<string, string>();
      for (const p of n.attributes.properties) if (ts.isJsxAttribute(p)) a.set(p.name.getText(), p.initializer?.getText() ?? 'true');
      const dessin = DESSIN.test(tag);
      const seTouche = /^(Presse|Pressable|Touchable)/.test(tag) || GESTE.some((g) => a.has(g));
      const cachee = !dessin && (a.get('accessible') === '{false}' || a.has('accessibilityElementsHidden'));
      if (seTouche && !cachee && (dessin || TOUCHE.test(tag))) {
        const manque: string[] = [];
        if (dessin ? !a.has('accessible') || a.get('accessible') === '{false}' : !/^(Presse|Switch)$/.test(tag) && !a.has('accessibilityRole')) manque.push(dessin ? 'accessible' : 'rôle');
        const nom = a.get('accessibilityLabel');
        if (nom === undefined ? dessin || !seLit(n) : /^\{?(["'`])\s*\1\}?$/.test(nom)) manque.push('nom');
        if (manque.length) {
          const ligne = arbre.getLineAndCharacterOfPosition(n.getStart()).line + 1;
          trouvees.push({ ou: `${fichier}:${ligne}`, tag, manque: manque.join(' et '), balise: n.getText() });
        }
      }
    }
    ts.forEachChild(n, visiter);
  };
  visiter(arbre);
  return trouvees;
}

/** Des mots dans la touche la nomment ; une croix ou un chevron, non. */
function seLit(n: ts.JsxOpeningElement | ts.JsxSelfClosingElement): boolean {
  if (!ts.isJsxOpeningElement(n)) return false;
  let mots = false;
  const chercher = (m: ts.Node) => {
    if (ts.isJsxElement(m) && /^(Animated\.)?Text$/.test(m.openingElement.tagName.getText())) {
      const dedans = m.children.map((e) => (ts.isJsxText(e) ? e.text : ts.isJsxExpression(e) && e.expression ? e.expression.getText() : '')).join(' ');
      if (/[a-zà-ÿ]{2}/i.test(dedans)) mots = true;
    }
    ts.forEachChild(m, chercher);
  };
  n.parent.children.forEach(chercher);
  return mots;
}

const fichiers = (d: string): string[] =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(d, e.name);
    return e.isDirectory() ? fichiers(p) : p.endsWith('.tsx') ? [p] : [];
  });

it('aucune touche de l’app n’est sans rôle ni sans nom', () => {
  const servies = new Set<RegExp>();
  const restent = [path.join(RACINE, 'App.tsx'), ...fichiers(path.join(RACINE, 'src'))]
    .flatMap((f) => fautes(fs.readFileSync(f, 'utf8'), path.relative(RACINE, f)))
    .filter((x) => {
      const e = EXCUSES.find((y) => x.ou.includes(`/${y.fichier}.tsx`) && y.reconnu.test(x.balise));
      if (e) servies.add(e.reconnu);
      return !e;
    })
    .map((x) => `${x.ou} <${x.tag}> sans ${x.manque}`);
  expect(restent).toEqual([]);
  // Une excuse qui ne sert plus en couvrirait une autre.
  expect(EXCUSES.filter((e) => !servies.has(e.reconnu)).map((e) => String(e.reconnu))).toEqual([]);
});

it('la règle refuse ce qui est muet, et laisse passer le reste', () => {
  const dit = (jsx: string) => fautes(`const x = ${jsx};`).map((f) => f.manque);
  expect(dit('<Pressable accessibilityLabel="Fermer" onPress={f} />')).toEqual(['rôle']);
  expect(dit('<TouchableOpacity onPress={f}><Text>Fermer</Text></TouchableOpacity>')).toEqual(['rôle']);
  expect(dit('<View onPress={f} />')).toEqual(['rôle et nom']);
  expect(dit('<Presse onPress={f}><Svg><Path d={D} /></Svg></Presse>')).toEqual(['nom']);
  expect(dit('<Presse onPress={f}><Text>›</Text></Presse>')).toEqual(['nom']);
  expect(dit('<Presse accessibilityLabel="" onPress={f}><Text>Fermer</Text></Presse>')).toEqual(['nom']);
  expect(dit('<Switch onValueChange={f} />')).toEqual(['nom']);
  expect(dit('<G accessibilityLabel="Prise" onPress={f} />')).toEqual(['accessible']);
  expect(dit('<RondAViser onPress={f} />')).toEqual(['accessible et nom']);

  expect(dit('<Presse onPress={f}><Text>Fermer</Text></Presse>')).toEqual([]);
  expect(dit('<Presse onPress={f}><Text>{mot}</Text></Presse>')).toEqual([]);
  expect(dit('<Presse accessibilityLabel={nom} onPressIn={f} />')).toEqual([]);
  expect(dit('<Pressable accessible={false} onPress={f} />')).toEqual([]);
  expect(dit('<G accessible accessibilityLabel="Prise" onPress={f} />')).toEqual([]);
  expect(dit('<G><Path d={D} /></G>')).toEqual([]);
});

/** Le bleu dit « c'est celui-ci » à l'œil ; il faut le dire aussi à l'oreille. */
it('une touche qui change de couleur quand elle est choisie le dit', () => {
  const muettes: string[] = [];
  for (const f of fichiers(path.join(RACINE, 'src'))) {
    const arbre = ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const visiter = (n: ts.Node) => {
      if ((ts.isJsxSelfClosingElement(n) || ts.isJsxOpeningElement(n)) && n.tagName.getText() === 'Presse') {
        const a = new Map(n.attributes.properties.filter(ts.isJsxAttribute).map((p) => [p.name.getText(), p.getText()]));
        if (/\b(on|pris|prise|choisi|choisie|actif|active|selected) && s/.test(a.get('style') ?? '') && !a.has('accessibilityState'))
          muettes.push(`${path.basename(f)}:${arbre.getLineAndCharacterOfPosition(n.getStart()).line + 1}`);
      }
      ts.forEachChild(n, visiter);
    };
    visiter(arbre);
  }
  expect(muettes).toEqual([]);
});

it('en édition, VoiceOver trouve sur le plan les murs, les baies et les appareils', () => {
  const rien = () => {};
  const { ceiling } = appartementExemple();
  act(() => useScanStore.setState({ ...appartementExemple(), showFurniture: true, showSurfaces: true } as never));
  let r!: TestRenderer.ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(
      <FloorplanEditor showMeasures editable showFixtures showCeiling ceiling={ceiling} selectedWallId={null} onSelectWall={rien} onSelectOpening={rien} onSelectFixture={rien} onSelectCeiling={rien} />,
    );
  });
  act(() => r.root.findAllByType(View)[0].props.onLayout?.({ nativeEvent: { layout: { width: 390, height: 844 } } }));
  const dits = new Set(r.root.findAll((n) => n.props.accessible === true).map((n) => String(n.props.accessibilityLabel)));
  act(() => r.unmount());
  expect([...dits].filter((d) => /^Mur de \d+,\d\d mètres$/.test(d)).length).toBeGreaterThan(5);
  expect([...dits].some((d) => /^Porte/.test(d))).toBe(true);
  expect([...dits].some((d) => /^Fenêtre/.test(d))).toBe(true);
  expect([...dits].some((d) => /[Pp]rise/.test(d))).toBe(true);
  expect([...dits].some((d) => /[Pp]oint lumineux|DCL|Spot/.test(d))).toBe(true);
});
