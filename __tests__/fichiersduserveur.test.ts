/**
 * LA LISTE DES FICHIERS À ENVOYER SUR L'HÉBERGEMENT.
 *
 * La notice n'en citait que deux. Avec eux seuls, `api.php` s'arrête à son
 * premier `require` : plus de connexion, plus de plans en ligne.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const serveur = join(__dirname, '..', 'server');
const notice = readFileSync(join(__dirname, '..', 'docs', 'comptes-configuration.md'), 'utf8');
const api = readFileSync(join(serveur, 'api.php'), 'utf8');
const etape = notice.slice(notice.indexOf('3. **Téléverser l'), notice.indexOf('4. **Configurer**'));

it('cite tout ce que api.php réclame', () => {
  const reclames = [...api.matchAll(/^require(?:_once)? __DIR__ \. '\/([^']+)'/gm)].map((m) => m[1]);
  expect(reclames).toContain('garde-fous.php');
  expect(reclames.filter((f) => !etape.includes(`\`${f}\``))).toEqual([]);
});

it('dit de chaque fichier PHP du dossier s’il part ou non', () => {
  const php = readdirSync(serveur).filter((f) => f.endsWith('.php') && !f.endsWith('.exemple.php'));
  expect(php.filter((f) => !etape.includes(`\`${f}\``))).toEqual([]);
});

it('cite les fichiers cachés, et tout ce qui se joue en base', () => {
  expect(etape).toContain('`.user.ini`');
  expect(etape).toContain('`diagnostics/.htaccess`');
  // La lecture d'un plan papier est retirée : sa migration ne sert plus.
  const sql = readdirSync(serveur).filter((f) => f.endsWith('.sql') && f !== 'migration-lecture.sql');
  expect(sql.filter((f) => !notice.includes(f))).toEqual([]);
});
