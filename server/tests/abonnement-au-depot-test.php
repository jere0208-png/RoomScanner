<?php
/**
 * BANC DE L'ABONNEMENT JOINT AU DÉPÔT — `php server/tests/abonnement-au-depot-test.php`.
 *
 * Il déroule le VRAI code d'api.php (le bloc `deposer` et ses fonctions, lus
 * dans le fichier) sur une base SQLite en mémoire. Deux choses sont jouées :
 * mysqli, et le verdict de `verifierPreuveApple`, que preuve-apple-test.php
 * éprouve de son côté. Ni réseau, ni configuration. Sort en code 1 au premier
 * échec.
 */
namespace Banc;

require __DIR__ . '/../garde-fous.php';

// ---- mysqli, joué par SQLite.
class mysqli {
  public \SQLite3 $b;
  public function __construct() {
    $this->b = new \SQLite3(':memory:');
    $this->b->enableExceptions(true);
  }
}
class Requete {
  public $st;
  public string $types = '';
  public array $v = [];
  public array $lignes = [];
}
function mysqli_prepare(mysqli $db, string $sql): Requete {
  // Le seul tour de MySQL que SQLite n'a pas : reposer une ligne existante.
  $sql = preg_replace('/^INSERT (.*?)\s+ON DUPLICATE KEY.*$/s', 'INSERT OR REPLACE $1', $sql);
  $r = new Requete();
  $r->st = $db->b->prepare($sql);
  return $r;
}
function mysqli_stmt_bind_param(Requete $r, string $types, &...$v): void {
  $r->types = $types;
  $r->v = [];
  foreach ($v as $k => &$x) {
    $r->v[$k] = &$x;
  }
}
function mysqli_stmt_execute(Requete $r): bool {
  foreach ($r->v as $k => $x) {
    $r->st->bindValue($k + 1, $x, $x === null ? SQLITE3_NULL : ($r->types[$k] === 'i' ? SQLITE3_INTEGER : SQLITE3_TEXT));
  }
  $res = $r->st->execute();
  $r->lignes = [];
  while ($res->numColumns() > 0 && ($l = $res->fetchArray(SQLITE3_ASSOC))) {
    $r->lignes[] = $l;
  }
  return true;
}
function mysqli_stmt_get_result(Requete $r): Requete {
  return $r;
}
function mysqli_fetch_assoc(Requete $r): ?array {
  return array_shift($r->lignes);
}

// ---- Le verdict d'Apple, joué : `bonne:<transaction>:<échéance>`.
function verifierPreuveApple(string $jws, int $maintenantMs): ?array {
  if ($jws === 'boum') {
    throw new \RuntimeException('le reçu secret du client');
  }
  $p = explode(':', $jws);
  if ($p[0] !== 'bonne' || (int) $p[2] <= $maintenantMs) {
    return null;
  }
  return ['produit' => 'echoplan.pro.mensuel', 'expiration' => (int) $p[2], 'transaction' => $p[1], 'environnement' => 'Production'];
}
class Reponse extends \Exception {
  public array $dit = [];
}
function sortir(array $reponse): void {
  $r = new Reponse();
  $r->dit = $reponse;
  throw $r;
}

// ---- Le vrai code, pris dans api.php.
$api = file_get_contents(__DIR__ . '/../api.php');
function morceau(string $api, string $debut): string {
  $i = strpos($api, "\n" . $debut);
  if ($i === false) {
    echo "ÉCHEC introuvable dans api.php : $debut\n";
    exit(1);
  }
  return substr($api, $i + 1, strpos($api, "\n}\n", $i) + 3 - $i - 1);
}
$code = 'namespace Banc; use Throwable; ';
foreach (['prepareTolerant', 'compteDe', 'echeanceDe', 'inscrireAbonnement', 'noterLAbonnement'] as $f) {
  $code .= morceau($api, "function $f(");
}
eval($code);
$blocDeposer = 'namespace Banc; ' . morceau($api, "if (\$action === 'deposer') {");

function base(bool $migree = true): mysqli {
  $db = new mysqli();
  $db->b->exec("CREATE TABLE comptes (id INTEGER PRIMARY KEY, identifiant TEXT, email TEXT, pro TEXT NOT NULL DEFAULT '', plans INT DEFAULT 0"
    . ($migree ? ', pro_echeance INT NULL, apple_transaction TEXT NULL' : '') . ')');
  $db->b->exec('CREATE TABLE plans (identifiant TEXT, scan TEXT, nom TEXT, contenu TEXT, maj INT, PRIMARY KEY (identifiant, scan))');
  foreach (['a', 'b'] as $q) {
    $db->b->exec("INSERT INTO comptes (identifiant) VALUES ('$q')");
  }
  return $db;
}
/** Un dépôt entier, comme une requête : la réponse rendue à l'app. */
function deposer(mysqli $db, string $identifiant, array $enPlus): array {
  global $blocDeposer;
  $action = 'deposer';
  $corps = ['scan' => 's1', 'nom' => 'Plan', 'maj' => 5, 'contenu' => '{}'] + $enPlus;
  $compte = compteDe($db, $identifiant);
  try {
    eval($blocDeposer);
  } catch (Reponse $r) {
    return $r->dit;
  }
  return [];
}
function ligne(mysqli $db, string $q): array {
  return $db->b->querySingle("SELECT * FROM comptes WHERE identifiant = '$q'", true);
}
function gardes(mysqli $db, string $q): int {
  return (int) $db->b->querySingle("SELECT COUNT(*) FROM plans WHERE identifiant = '$q'");
}

$echecs = 0;
function attendre(string $nom, bool $vrai): void {
  global $echecs;
  echo ($vrai ? 'ok    ' : 'ÉCHEC ') . $nom . "\n";
  if (!$vrai) {
    $echecs++;
  }
}
$journal = tempnam(sys_get_temp_dir(), 'echoplan-journal-');
ini_set('log_errors', '1');
ini_set('error_log', $journal);

$ms = (int) floor(microtime(true) * 1000);
$plusTard = $ms + 20 * 86_400_000;
$bonne = "bonne:T1:$plusTard";
$oui = ['ok' => true];

$db = base();
attendre('une preuve valable : le plan est gardé', deposer($db, 'a', ['preuve' => $bonne]) === $oui && gardes($db, 'a') === 1);
$a = ligne($db, 'a');
attendre('… et l’abonnement inscrit, avec sa fin', $a['pro'] === 'abonnement' && $a['pro_echeance'] === $plusTard && $a['apple_transaction'] === 'T1');
attendre('… que `etat` et `connecter` rendent', echeanceDe(compteDe($db, 'a')) === $plusTard);

foreach ([
  'absente' => [],
  'fausse' => ['preuve' => 'nimporte'],
  'échue' => ['preuve' => 'bonne:T1:' . ($ms - 1)],
  'qui n’est pas un texte' => ['preuve' => ['x' => 1]],
  'qui fait planter la vérification' => ['preuve' => 'boum'],
] as $quoi => $enPlus) {
  $db = base();
  attendre("une preuve $quoi : le dépôt se fait, rien ne s’inscrit",
    deposer($db, 'a', $enPlus) === $oui && gardes($db, 'a') === 1 && ligne($db, 'a')['pro'] === '');
}

$db = base(false);
attendre('base pas migrée : le dépôt se fait, et aucun Pro sans fin ne s’inscrit',
  deposer($db, 'a', ['preuve' => $bonne]) === $oui && gardes($db, 'a') === 1 && ligne($db, 'a')['pro'] === '');

$db = base();
$db->b->exec("UPDATE comptes SET pro = 'code' WHERE identifiant = 'a'");
deposer($db, 'a', ['preuve' => $bonne]);
attendre('un ancien code n’est pas écrasé', ligne($db, 'a')['pro'] === 'code');
deposer($db, 'b', ['preuve' => $bonne]);
attendre('… ni retiré quand l’abonnement change de compte', ligne($db, 'a')['pro'] === 'code' && ligne($db, 'a')['apple_transaction'] === null);

$db = base();
deposer($db, 'a', ['preuve' => $bonne]);
deposer($db, 'b', ['preuve' => 'nimporte']);
deposer($db, 'b', ['preuve' => 'bonne:T1:' . ($ms - 1)]);
attendre('une preuve fausse ou échue ne prend l’abonnement de personne', ligne($db, 'a')['pro'] === 'abonnement' && ligne($db, 'b')['pro'] === '');
deposer($db, 'b', ['preuve' => $bonne]);
$a = ligne($db, 'a');
attendre('il passe au dernier compte, et à lui seul',
  ligne($db, 'b')['pro'] === 'abonnement' && $a['pro'] === '' && $a['pro_echeance'] === null && $a['apple_transaction'] === null);
attendre('… sans toucher aux plans de l’ancien', gardes($db, 'a') === 1);

$db = base();
$db->b->exec("UPDATE comptes SET pro = 'abonnement', pro_echeance = " . ($ms - 1) . " WHERE identifiant = 'a'");
$db->b->exec("UPDATE comptes SET pro = 'abonnement' WHERE identifiant = 'b'");
attendre('un abonnement échu retombe dès qu’on lit le compte', compteDe($db, 'a')['pro'] === '' && ligne($db, 'a')['pro'] === '');
attendre('sans échéance connue, on ne retire rien', compteDe($db, 'b')['pro'] === 'abonnement');
attendre('un compte inconnu reste inconnu', compteDe($db, 'c') === null);

attendre('rien au journal du serveur', (string) file_get_contents($journal) === '');
unlink($journal);
echo $echecs === 0 ? "\nTout passe.\n" : "\n$echecs échec(s).\n";
exit($echecs === 0 ? 0 : 1);
