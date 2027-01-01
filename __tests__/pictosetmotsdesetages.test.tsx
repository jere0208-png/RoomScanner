/**
 * LES DESSINS ET LES MOTS DES ÉTAGES — planches 44 et 45 (1/01/2027), B partout.
 *
 * La double flèche d'une règle servait à quatre gestes sans rapport, une maison
 * avec un plus (« ajouter ») désignait des étages déjà là, et « recaler » sur un
 * « filigrane » ne parlait à personne.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { ICONE_ALIGNER, ICONE_MUR_NEUF } from '../src/ui/iconesOuvertures';
import { SOLAIRES } from '../src/ui/solaires';

const racine = join(__dirname, '..');
const lire = (p: string) => readFileSync(join(racine, p), 'utf8');
const sansCommentaires = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const ecran = sansCommentaires(lire('src/screens/ResultScreen.tsx'));
/** Le pictogramme écrit sous un nom de menu. */
const picto = (label: string) => ecran.slice(ecran.indexOf(label)).match(/ico(?:n|ne): (?:'(\w+)'|([\w.]+))/)?.slice(1).find(Boolean);
const sources = (dossier: string): string[] =>
  readdirSync(join(racine, dossier)).flatMap((f) => {
    const p = `${dossier}/${f}`;
    return statSync(join(racine, p)).isDirectory() ? sources(p) : /\.tsx?$/.test(f) ? [p] : [];
  });

it.each([
  ['label: \'Aligner cet étage\'', 'aligner'],
  ['label: \'Scanner un étage de plus\'', 'etage'],
  ['label: \'Ajouter un mur\'', 'murNeuf'],
  ['label: nomDuNiveau(n)', 'niveau'],
  ['hint: \'Ouvre son mur : liens, mesures, hauteur.\'', 'crayon'],
  ['label: \'Couleur de la porte\'', 'ICONE_PINCEAU'],
])('%s porte le dessin voté', (label, attendu) => {
  expect(ecran).toContain(label);
  expect(picto(label)).toBe(attendu);
});

it('un étage qui existe n’a pas le plus d’« Ajouter »', () => {
  const fiche = lire('src/components/Sheet.tsx');
  expect(fiche).toMatch(/niveau: SOLAIRES\.maison,/);
  expect(SOLAIRES.maison).not.toBe(SOLAIRES.room);
});

it('les dessins neufs tiennent sur vingt-quatre points', () => {
  for (const d of [ICONE_ALIGNER, ICONE_MUR_NEUF]) {
    const n = (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    expect(Math.min(...n)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...n)).toBeLessThanOrEqual(24);
  }
});

it('« Recaler » et le « filigrane » du dessous ne se lisent plus nulle part', () => {
  const fautes = sources('src').filter((p) =>
    /(['`>][^'`<\n]*(\b[Rr]ecal(er|age|ent)\b(?!\()|filigrane (du|d’)|sur le filigrane|en filigrane))/.test(
      sansCommentaires(lire(p)).replace(/^import .*$/gm, ''),
    ));
  expect(fautes).toEqual([]);
});

it('on compte en toutes lettres : jamais « pièce(s) »', () => {
  const dossiers = ['src', 'modules/react-native-room-scan/src'].filter((d) => existsSync(join(racine, d)));
  const fautes = dossiers.flatMap(sources).filter((p) => /\} [a-zéèêà]{4,}\((s|e|es|x)\)/.test(sansCommentaires(lire(p))));
  expect(fautes).toEqual([]);
});
