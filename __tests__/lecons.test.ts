/** L'ÉQUIPE APPREND, ET SA MÉMOIRE RESTE COURTE — voir `docs/qualite/lecons.md`. */
import fs from 'fs';
import path from 'path';

const RACINE = path.join(__dirname, '..');
const lire = (f: string) => fs.readFileSync(path.join(RACINE, f), 'utf8');
const lecons = lire('docs/qualite/lecons.md').split(/^(?=\d+\. )/m).slice(1);

it('dix leçons au plus, chacune avec ce qu’on a cru, ce qu’il faut penser et son contrôle', () => {
  expect(lecons.length).toBeGreaterThan(0);
  expect(lecons.length).toBeLessThanOrEqual(10);
  for (const l of lecons) {
    expect(l).toMatch(/On a cru :[\s\S]*Penser :[\s\S]*Contrôle :/);
    expect(l.length).toBeLessThan(800);
  }
});

it('un contrôle cité existe vraiment', () => {
  const ou = ['', 'tools/essai-web'];
  const cites = lecons.flatMap((l) => [...l.matchAll(/`([\w./-]+\.(?:js|tsx?|md))/g)].map((m) => m[1]));
  expect(cites.length).toBeGreaterThan(4);
  expect(cites.filter((c) => !ou.some((d) => fs.existsSync(path.join(RACINE, d, c))))).toEqual([]);
});

it('chaque agent est renvoyé aux règles, et les règles aux leçons', () => {
  const dossier = path.join(RACINE, '.claude/agents');
  const sans = fs.readdirSync(dossier).filter((f) => !/regles-des-agents/.test(fs.readFileSync(path.join(dossier, f), 'utf8')));
  expect(sans).toEqual([]);
  expect(lire('docs/qualite/regles-des-agents.md')).toContain('lecons.md');
});
