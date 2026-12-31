<?php
/**
 * BANC DE LA CONNEXION ET DE L'ABONNEMENT, relus par un second regard —
 * `php server/tests/connexion-et-abonnement-test.php`.
 *
 * Le vrai code d'api.php, lu dans le fichier ; mysqli joué par SQLite en
 * mémoire. Ni réseau, ni configuration. Sort en code 1 s'il y a un échec.
 */
namespace Banc;

const SANS_CONCLURE = true;
ob_start();
require __DIR__ . '/abonnement-au-depot-test.php';
ob_end_clean();
$echecs = 0;

// ---- 6. Le journal ne cite pas MySQL.
if (!class_exists('\mysqli_sql_exception')) {
  eval('class mysqli_sql_exception extends RuntimeException {}');
}
eval('namespace Banc; use Throwable; ' . morceau($api, 'function erreurPourLeJournal('));
$ligneDuJournal = erreurPourLeJournal(new \mysqli_sql_exception("Duplicate entry 'client@exemple.fr' for key 'identifiant'", 1062));
attendre('une erreur MySQL : son code, pas sa phrase', strpos($ligneDuJournal, '1062') !== false && strpos($ligneDuJournal, 'client@') === false);
attendre('une autre erreur garde sa phrase', strpos(erreurPourLeJournal(new \RuntimeException('disque plein')), 'disque plein') !== false);
attendre('aucune phrase de MySQL ailleurs dans api.php', substr_count($api, '->getMessage()') === 1);

echo $echecs === 0 ? "\nTout passe.\n" : "\n$echecs échec(s).\n";
exit($echecs === 0 ? 0 : 1);
