/**
 * UN `flex: 1` DANS UNE RANGÉE QUI ÉPOUSE SON CONTENU PÈSE ZÉRO — relevé du
 * patron (30/12/2026) : le message du haut n'avait plus un mot sur l'iPhone.
 * Yoga part d'une base nulle ; un navigateur, lui, compte le texte, et les
 * épreuves ne mesurent rien. La faute se lit donc ici, dans le code.
 *
 * On remonte d'un enfant en `flex: 1` à sa rangée, puis de boîte en boîte :
 * a-t-elle une largeur à partager (`width`, `left` et `right`, parent qui
 * étire), ou se serre-t-elle sur ses enfants (parent qui centre) ? Ce que le
 * code ne dit pas (la racine d'un composant, un style venu d'ailleurs) ne
 * s'accuse pas : `tools/essai-web/comme-iphone.js` le mesure à l'écran.
 */
import fs from 'fs';
import path from 'path';
import { parse } from '@babel/parser';
import traverse, { type NodePath } from '@babel/traverse';
import * as t from '@babel/types';

const SRC = path.join(__dirname, '../src');
const fichiers = (d: string): string[] =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const f = path.join(d, e.name);
    return e.isDirectory() ? fichiers(f) : /\.tsx?$/.test(e.name) ? [f] : [];
  });

type Style = Record<string, unknown>;
type Feuille = Record<string, Style>;
const lireSource = (s: string) => parse(s, { sourceType: 'module', plugins: ['typescript', 'jsx'] });

/** `{ flex: 1, … }` : les valeurs écrites en clair ; le reste vaut « ? ». */
const objet = (n: t.ObjectExpression): Style => {
  const o: Style = {};
  for (const p of n.properties) {
    // Une ombre ou une police ajoutées ne changent pas la place.
    if (t.isSpreadElement(p)) { if (!(t.isIdentifier(p.argument) && /^(shadow|ombre|type)/i.test(p.argument.name))) o['...'] = '?'; }
    else if (t.isObjectProperty(p)) {
      const k = t.isIdentifier(p.key) ? p.key.name : t.isStringLiteral(p.key) ? p.key.value : '?';
      const v = p.value;
      o[k] = t.isStringLiteral(v) || t.isNumericLiteral(v) ? v.value : '?';
    }
  }
  return o;
};

/** Toutes les feuilles d'un fichier (`StyleSheet.create({ nom: {…} })`), à plat. */
const feuilles = (arbre: t.File): Feuille => {
  const f: Feuille = {};
  traverse(arbre, {
    noScope: true,
    CallExpression({ node }) {
      const c = node.callee;
      if (!t.isMemberExpression(c) || !t.isIdentifier(c.property, { name: 'create' }) || !t.isObjectExpression(node.arguments[0])) return;
      for (const p of node.arguments[0].properties)
        if (t.isObjectProperty(p) && t.isIdentifier(p.key) && t.isObjectExpression(p.value)) f[p.key.name] = objet(p.value);
    },
  });
  return f;
};

/** Le style d'une balise. `flou` : une part vient d'ailleurs (un paramètre, un choix). */
const styleDe = (el: t.JSXElement, f: Feuille): { s: Style; flou: boolean } => {
  let flou = false;
  const s: Style = {};
  const lire = (n: t.Node | null | undefined): void => {
    if (!n || t.isNullLiteral(n) || t.isBooleanLiteral(n) || t.isJSXEmptyExpression(n)) return;
    if (t.isArrayExpression(n)) n.elements.forEach((e) => lire(e));
    else if (t.isObjectExpression(n)) Object.assign(s, objet(n));
    else if (t.isMemberExpression(n) && t.isIdentifier(n.property) && f[n.property.name]) Object.assign(s, f[n.property.name]);
    // Un style posé sous condition ajoute, sans qu'on y compte.
    else if (t.isLogicalExpression(n) || t.isConditionalExpression(n)) {
      const avant = { ...s };
      lire(t.isLogicalExpression(n) ? n.right : n.consequent);
      if (t.isConditionalExpression(n)) lire(n.alternate);
      for (const k in s) if (s[k] !== avant[k]) s[k] = '?';
    } else if (t.isArrowFunctionExpression(n)) lire(n.body); // `({ pressed }) => [ … ]`
    else flou = true;
  };
  for (const a of el.openingElement.attributes) {
    if (t.isJSXSpreadAttribute(a)) flou = true;
    else if (t.isJSXIdentifier(a.name, { name: 'style' }) && t.isJSXExpressionContainer(a.value)) lire(a.value.expression);
  }
  return { s, flou };
};

const nomDe = (el: t.JSXElement) => (t.isJSXIdentifier(el.openingElement.name) ? el.openingElement.name.name : t.isJSXMemberExpression(el.openingElement.name) ? `${(el.openingElement.name.object as t.JSXIdentifier).name}.${el.openingElement.name.property.name}` : '');
/** Des boîtes dont on connaît la mise en page. Un composant maison peut poser son propre style. */
const BOITES = /^(View|Pressable|TouchableOpacity|Animated\.View|Text|Animated\.Text|TextInput)$/;
const parentDe = (p: NodePath<t.JSXElement>): NodePath<t.JSXElement> | null => {
  let q = p.parentPath as NodePath | null;
  while (q && !q.isJSXElement()) {
    const liste = q.isCallExpression() && t.isMemberExpression(q.node.callee) && t.isIdentifier(q.node.callee.property, { name: 'map' });
    if (liste || q.isJSXFragment() || q.isJSXExpressionContainer() || q.isLogicalExpression() || q.isConditionalExpression()) q = q.parentPath;
    else if ((q.isArrowFunctionExpression() || q.isReturnStatement() || q.isBlockStatement()) && q.findParent((x) => x.isCallExpression() || x.isJSXElement())?.isCallExpression()) q = q.parentPath;
    else return null; // une fonction, une propriété : on ne sait pas où elle sera posée
  }
  return q as NodePath<t.JSXElement> | null;
};
const pousse = (s: Style) => (typeof s.flex === 'number' && s.flex > 0) || (s.flexGrow !== undefined && s.flexGrow !== 0);

/** La boîte se serre-t-elle sur son contenu, en largeur ? `null` : le code ne le dit pas. */
const seSerre = (p: NodePath<t.JSXElement>, f: Feuille): boolean | null => {
  const { s, flou } = styleDe(p.node, f);
  if ((flou && !Object.keys(s).length) || s['...'] || !BOITES.test(nomDe(p.node))) return null;
  if (s.width !== undefined || s.minWidth === '100%' || s.aspectRatio !== undefined) return false;
  const cotes = (s.left !== undefined || s.start !== undefined) && (s.right !== undefined || s.end !== undefined);
  if (s.position === 'absolute') return !cotes;
  const parent = parentDe(p);
  if (s.alignSelf === 'stretch') return parent ? seSerre(parent, f) : null;
  if (['center', 'flex-start', 'flex-end', 'baseline'].includes(s.alignSelf as string)) return parent ? styleDe(parent.node, f).s.flexDirection !== 'row' : true;
  if (!parent) return null;
  const q = styleDe(parent.node, f);
  // Une part vient d'ailleurs (une animation, une marge) : ce qui est écrit reste écrit.
  if ((q.flou && q.s.alignItems === undefined && q.s.flexDirection === undefined) || !BOITES.test(nomDe(parent.node))) return null;
  if (q.s.flexDirection === 'row') return pousse(s) ? seSerre(parent, f) : true;
  if (q.s.flexDirection === '?' || q.s.alignItems === '?') return null;
  if (['center', 'flex-start', 'flex-end', 'baseline'].includes(q.s.alignItems as string)) return true;
  return seSerre(parent, f);
};

/** Les enfants en `flex: 1` d'une rangée qui se serre : `fichier:ligne`. */
export const fautifs = (source: string, nom: string, commun: Feuille = {}): string[] => {
  const arbre = lireSource(source);
  const f = { ...commun, ...feuilles(arbre) };
  const trouves: string[] = [];
  traverse(arbre, {
    noScope: true,
    JSXElement(p) {
      const { s } = styleDe(p.node, f);
      if (!(typeof s.flex === 'number' && s.flex > 0) && s.flexBasis !== 0) return;
      if (s.width !== undefined || (typeof s.minWidth === 'number' && s.minWidth > 0) || s.flexBasis === 'auto') return;
      const rangee = parentDe(p as NodePath<t.JSXElement>);
      if (!rangee || styleDe(rangee.node, f).s.flexDirection !== 'row') return;
      if (seSerre(rangee, f)) trouves.push(`${nom}:${p.node.loc?.start.line}`);
    },
  });
  return trouves;
};

const PASTILLE = (message: string, texte: string) => `
  const Hote = () => (
    <View style={s.zone}><View style={s.porte}><View style={[s.pilule, fete && s.fete]}>
      <View style={s.message}><Text style={[s.texte, fete && s.texteFete]}>{x}</Text></View><Pressable style={s.croix} />
    </View></View></View>);
  const s = StyleSheet.create({
    zone: { position: 'absolute', left: 14, right: 14, alignItems: 'center' }, porte: { maxWidth: 460 }, fete: { backgroundColor: 'x', ...shadowCard }, texteFete: { color: 'x' },
    pilule: { flexDirection: 'row', maxWidth: 460 }, message: { ${message}, flexDirection: 'row' }, texte: { ${texte} }, croix: { width: 36 },
  });`;

it('l’épreuve sait voir la faute d’hier, et se taire quand la rangée a une largeur', () => {
  expect(fautifs(PASTILLE('flex: 1', 'flex: 1'), 'hier').length).toBe(2);
  expect(fautifs(PASTILLE('flexShrink: 1', 'flexShrink: 1'), 'corrigé')).toEqual([]);
  expect(fautifs(PASTILLE('flex: 1', 'flex: 1').replace("alignItems: 'center'", "alignItems: 'stretch'"), 'étirée')).toEqual([]);
});

it('aucun enfant en `flex: 1` dans une rangée qui épouse son contenu', () => {
  const tous = fichiers(SRC).filter((f) => f.endsWith('.tsx'));
  const commun = feuilles(lireSource(fs.readFileSync(path.join(SRC, 'screens/result/styles.ts'), 'utf8')));
  expect(tous.flatMap((f) => fautifs(fs.readFileSync(f, 'utf8'), path.relative(SRC, f), commun))).toEqual([]);
});
