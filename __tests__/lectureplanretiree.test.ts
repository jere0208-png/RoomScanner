/**
 * LIRE UN PLAN PAPIER N'EST PLUS PROPOSÉ, ET NE COÛTE PLUS RIEN.
 *
 * L'app a retiré la lecture ; le serveur y répondait encore, et chaque
 * demande lançait des appels payants à l'IA. On lit le source : aucun banc
 * n'appelle le vrai serveur, et l'API ne se déroule pas sans sa base.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const racine = join(__dirname, '..');
const api = readFileSync(join(racine, 'server', 'api.php'), 'utf8');

function sources(dossier: string): string[] {
  return readdirSync(dossier).flatMap((n) => {
    const p = join(dossier, n);
    return statSync(p).isDirectory() ? sources(p) : /\.tsx?$/.test(n) ? [p] : [];
  });
}

it('le serveur répond une phrase, et rien d’autre', () => {
  const debut = api.indexOf("if ($action === 'lire_plan') {");
  expect(debut).toBeGreaterThan(-1);
  const bloc = api.slice(debut, api.indexOf('\n}', debut));
  expect(bloc.split('\n').slice(1)).toEqual([
    "  sortir(['ok' => false, 'raison' => 'La lecture d’un plan papier n’est plus disponible.']);",
  ]);
});

it('plus aucun chemin de l’API ne mène à l’IA', () => {
  expect(api).not.toMatch(/lirePlanPapier|lecture-plan\.php/);
});

it('et l’app ne la demande plus', () => {
  const demandent = sources(join(racine, 'src')).filter((f) => readFileSync(f, 'utf8').includes('lire_plan'));
  expect(demandent).toEqual([]);
});
