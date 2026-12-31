/**
 * TROIS MOTS QUE HUIT LECTEURS NEUFS N'ONT PAS COMPRIS (31/12).
 *
 * « À vos cotes » : deux sur deux ne savent pas ce qu'est une cote. « À
 * galandage » : deux sur deux non plus — le terme du métier reste, et dit ce
 * qu'il veut dire. « Logo EchoPlan », posé au bout d'une phrase : on se
 * demandait s'il était dans l'image.
 *
 * On lit les phrases dans le code : un écran neuf suit la règle sans qu'on ait
 * à l'ouvrir ici.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import fs from 'fs';
import path from 'path';
import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import ts from 'typescript';
import { ChoixOuverture } from '../src/components/ChoixOuverture';

const SRC = path.join(__dirname, '../src');
/** Le dossier imprimé se remet à un artisan : sur le papier, « cote » est le mot juste. */
const PAPIER = ['export/pdf.ts', 'export/dxf.ts'];

const fichiers = (d: string): string[] =>
  fs.readdirSync(path.join(SRC, d), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? fichiers(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : [],
  );

/** Une phrase, et non une clé du code : « cotes » seul en est une, « Ses cotes » se lit. */
const seLit = (t: string) => /(^|[\s'’«])(Cotes?|cotes?|coter|cotent)(?=$|[\s.,:;»])/.test(t) && /[A-ZÀ-Ý ]/.test(t.trim());

function phrases(fichier: string): string[] {
  const code = ts.createSourceFile(fichier, fs.readFileSync(path.join(SRC, fichier), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out: string[] = [];
  const voir = (n: ts.Node) => {
    if (ts.isStringLiteralLike(n) || ts.isJsxText(n) || ts.isTemplateHead(n) || ts.isTemplateMiddleOrTemplateTail(n)) out.push(n.text);
    ts.forEachChild(n, voir);
  };
  voir(code);
  return out;
}

it('« cote » ne se lit plus à l’écran : on dit « mesures »', () => {
  const vus = fichiers('')
    .filter((f) => !PAPIER.includes(f))
    .flatMap((f) => phrases(f).filter(seLit).map((t) => `${f} : ${t.trim()}`));
  expect(vus).toEqual([]);
});

it('la règle voit bien les phrases : sans elle, tout passerait', () => {
  expect(['Ses cotes', 'à vos cotes', 'Cotes de la pièce', 'Cote ', 'À la cote tapée'].filter(seLit)).toHaveLength(5);
  expect(['cotes', 'cote', 'doigt-cote-', 'à côté'].filter(seLit)).toEqual([]);
});

it.each([['on la pose', null], ['on change de modèle', 'porte' as const]])('« À galandage » dit ce qu’il veut dire : %s', (_, actuel) => {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(<ChoixOuverture visible actuel={actuel} onClose={() => {}} onChoisir={() => {}} />);
  });
  const lus = t.root.findAllByType(Text).map((n) => String(n.props.children).replace(/\u00a0/g, ' '));
  expect(lus).toContain('À galandage');
  expect(lus.filter((x) => x === 'Rentre dans le mur')).toHaveLength(1);
  // Et la voix aussi : ce qui se lit s'entend.
  expect(t.root.findAll((n) => /^Porte à galandage, rentre dans le mur/.test(String(n.props?.accessibilityLabel ?? '').replace(/\u00a0/g, ' '))).length).toBeGreaterThan(0);
  act(() => t.unmount());
});
