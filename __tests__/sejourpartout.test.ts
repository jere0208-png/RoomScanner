/**
 * « SÉJOUR » PARTOUT (choix 83). Le scan disait « Salon », la norme et le catalogue
 * « Séjour » : deux mots pour la même pièce. L'app ne dit plus que « Séjour » ; qui a
 * écrit « Salon » le garde, et tout continue de le reconnaître.
 */
jest.mock('@react-native-async-storage/async-storage', () => {
  const m = new Map<string, string>();
  return { getItem: jest.fn(async (k: string) => m.get(k) ?? null), setItem: jest.fn(async (k: string, v: string) => void m.set(k, v)), removeItem: jest.fn(async (k: string) => void m.delete(k)) };
});
import fs from 'fs';
import path from 'path';
import ts from 'typescript';
import { roomKindLabel, ROOM_NAME_CHOICES } from '../src/geometry/furniture';
import { familleDeLaPiece } from '../src/geometry/catalogue';
import { roomUse } from '../src/geometry/nfc15100';
import { fenetresPour } from '../src/geometry/baiesDeLaPiece';
import { motDeLaPiece } from '../src/ui/motDeLaPiece';

it('le nom que donne le scan, et celui des tuiles', () => {
  expect(roomKindLabel('living')).toBe('Séjour');
  expect(ROOM_NAME_CHOICES).toContain('Séjour');
  expect(ROOM_NAME_CHOICES).not.toContain('Salon');
  expect(new Set(ROOM_NAME_CHOICES).size).toBe(ROOM_NAME_CHOICES.length);
});

/** Les mots que l'écran ou un document peut montrer : les textes du code, ni les commentaires ni les clés. */
it('plus un texte de l’app ne dit « salon », hors le mobilier de jardin', () => {
  const dits: string[] = [];
  const voir = (f: string) => (n: ts.Node): void => {
    const texte = ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddleOrTemplateTail(n) || ts.isJsxText(n) ? n.text : '';
    if (/salon/i.test(texte) && /[\sA-ZÀ-Ý]/.test(texte.replace(/^V:/, '')) && !/salons? de jardin/i.test(texte)) dits.push(`${f} : ${texte.trim().slice(0, 80)}`);
    ts.forEachChild(n, voir(f));
  };
  const lire = (dossier: string) => {
    for (const f of fs.readdirSync(dossier, { withFileTypes: true })) {
      const p = path.join(dossier, f.name);
      if (f.isDirectory()) lire(p);
      else if (/\.tsx?$/.test(f.name)) {
        const code = fs.readFileSync(p, 'utf8');
        if (/salon/i.test(code)) voir(f.name)(ts.createSourceFile(f.name, code, ts.ScriptTarget.Latest, false));
      }
    }
  };
  lire(path.join(__dirname, '../src'));
  expect(dits).toEqual([]);
});

it.each(['Salon', 'salon', 'Grand salon', 'Salon TV'])('« %s » écrit par la personne reste un séjour pour l’app', (nom) => {
  expect(roomUse(nom)).toBe(roomUse('Séjour'));
  expect(familleDeLaPiece(nom)).toBe(familleDeLaPiece('Séjour'));
  expect(fenetresPour(roomUse(nom), nom)).toEqual(fenetresPour(roomUse('Séjour'), 'Séjour'));
});

it('« Salon posé » s’accorde comme « Séjour posé »', () => {
  const quoi = { accolee: true, porte: true, fenetre: true, dehors: false };
  expect(motDeLaPiece('Salon', quoi)).toBe(motDeLaPiece('Séjour', quoi).replace('Séjour', 'Salon'));
});
