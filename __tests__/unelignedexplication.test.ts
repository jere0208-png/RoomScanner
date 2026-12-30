/**
 * SOUS UN TITRE, UNE LIGNE ; SOUS UN CHOIX, UNE LIGNE.
 *
 * Refus du superviseur design : trois aides de « Nature du mur » finissaient
 * par « … », et une dizaine de sous-titres couraient sur deux ou trois lignes,
 * jusque sous la croix. À 375 points de large, quarante-cinq signes passent
 * toujours (mesuré au banc : voir `aidesdumenu`).
 *
 * On lit les phrases dans le code : toute fenêtre neuve suit la règle, sans
 * qu'on ait à l'ouvrir ici. Ne sont pas des explications, et gardent leurs
 * mots : ce qui prévient avant de RETIRER, et ce qui REFUSE un geste.
 */
import fs from 'fs';
import path from 'path';
import ts from 'typescript';
import { NATURES_MUR } from '../src/geometry/natureMurs';

const UNE_LIGNE = 45;
const SRC = path.join(__dirname, '../src');
const FICHIERS = [
  'screens/ResultScreen.tsx',
  'screens/result/ResultToolbar.tsx',
  'components/WallElevation.tsx',
  'components/ObjectBar.tsx',
  'components/ChoixOuverture.tsx',
];
/** Les fenêtres qui préviennent, ou refusent. « Nouvelle version » dit où partent des modifications non enregistrées. */
const MESSAGES = /^(Nom de la nouvelle version|Retirer|Abandonner|Ça ne s’allume pas|Ce n’est pas une commande|.* : trop grand)/;

/** Les façons d'écrire une phrase : chaque branche d'un « ? : », et les morceaux qu'on recolle. */
function phrases(n: ts.Expression): string[] {
  if (ts.isStringLiteralLike(n)) return [n.text];
  if (ts.isParenthesizedExpression(n)) return phrases(n.expression);
  if (ts.isConditionalExpression(n)) return [...phrases(n.whenTrue), ...phrases(n.whenFalse)];
  if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken)
    return phrases(n.left).flatMap((a) => phrases(n.right).map((b) => a + b));
  // Une valeur dans la phrase : quatre signes, le temps d'une cote.
  if (ts.isTemplateExpression(n)) return [n.head.text + n.templateSpans.map((s) => '0,00' + s.literal.text).join('')];
  return [''];
}

const champ = (o: ts.ObjectLiteralExpression, nom: string) =>
  o.properties.find((p): p is ts.PropertyAssignment => ts.isPropertyAssignment(p) && p.name.getText() === nom)?.initializer;

function tropLongues(fichier: string): string[] {
  const code = ts.createSourceFile(fichier, fs.readFileSync(path.join(SRC, fichier), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out: string[] = [];
  const voir = (n: ts.Node) => {
    if (ts.isObjectLiteralExpression(n)) {
      const titre = champ(n, 'title');
      // Un constat du contrôle (il a une gravité) s'écrit sur autant de lignes qu'il faut.
      const message = !!champ(n, 'severity') || !!titre && phrases(titre).some((t) => MESSAGES.test(t));
      for (const nom of ['subtitle', 'hint']) {
        const v = champ(n, nom);
        if (v && !message) out.push(...phrases(v).filter((p) => p.length > UNE_LIGNE));
      }
    }
    ts.forEachChild(n, voir);
  };
  voir(code);
  return out;
}

it.each(FICHIERS)('%s : chaque explication tient sur sa ligne', (f) => {
  expect(tropLongues(f)).toEqual([]);
});

it('la règle voit bien les phrases : sans elle, tout passerait', () => {
  expect(phrases(ts.factory.createStringLiteral('Elle rejoint ce plan.'))).toEqual(['Elle rejoint ce plan.']);
  expect(NATURES_MUR.map((n) => n.aide).filter((a) => a.length > UNE_LIGNE)).toEqual([]);
});
