<?php
/**
 * BANC DU DÉPÔT D'UN PLAN — l'abonnement qu'on y joint, et deux téléphones qui
 * se croisent — `php server/tests/abonnement-au-depot-test.php`.
 *
 * Il déroule le VRAI code d'api.php (le bloc `deposer` et ses fonctions, lus
 * dans le fichier) sur une base SQLite en mémoire. Deux choses sont jouées :
 * mysqli, et le verdict de `lirePreuveApple`, que preuve-apple-test.php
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
  public $base;
  public string $types = '';
  public array $v = [];
  public array $lignes = [];
  public int $touchees = 0;
  public bool $ecrit = false;
}
function mysqli_prepare(mysqli $db, string $sql): Requete {
  // Les tours de MySQL, dits à la façon de SQLite.
  $sql = str_replace(
    ['INSERT IGNORE', 'ON DUPLICATE KEY UPDATE', ' IF(', 'GREATEST('],
    ['INSERT OR IGNORE', 'ON CONFLICT(identifiant, scan) DO UPDATE SET', ' iif(', 'max('],
    $sql,
  );
  $sql = preg_replace('/VALUES\((\w+)\)/', 'excluded.$1', $sql);
  $r = new Requete();
  $r->st = $db->b->prepare($sql);
  $r->base = $db->b;
  $r->ecrit = strncmp(ltrim($sql), 'SELECT', 6) !== 0;
  return $r;
}
/** Tout ce que la base garde : MySQL ne compte que les lignes vraiment CHANGÉES. */
function photo(\SQLite3 $b): string {
  $tout = [];
  foreach (['plans', 'comptes'] as $table) {
    $res = $b->query("SELECT * FROM $table");
    while ($l = $res->fetchArray(SQLITE3_ASSOC)) {
      $tout[] = $l;
    }
  }
  return serialize($tout);
}
function mysqli_stmt_affected_rows(Requete $r): int {
  return $r->touchees;
}
function mysqli_stmt_bind_param(Requete $r, string $types, &...$v): void {
  $r->types = $types;
  $r->v = [];
  foreach ($v as $k => &$x) {
    $r->v[$k] = &$x;
  }
}
/** Joué juste avant la prochaine écriture : l'autre requête, arrivée entre la lecture et elle. */
$entreDeux = null;
function mysqli_stmt_execute(Requete $r): bool {
  global $entreDeux;
  if ($entreDeux !== null && $r->ecrit) {
    $faire = $entreDeux;
    $entreDeux = null;
    $faire();
  }
  foreach ($r->v as $k => $x) {
    $r->st->bindValue($k + 1, $x, $x === null ? SQLITE3_NULL : ($r->types[$k] === 'i' ? SQLITE3_INTEGER : SQLITE3_TEXT));
  }
  $avant = photo($r->base);
  $res = $r->st->execute();
  $r->touchees = photo($r->base) === $avant ? 0 : 1;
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

// ---- Le verdict d'Apple, joué : `bonne:<transaction>:<échéance>[:<environnement>]`, ou `remboursee:…`.
function lirePreuveApple(string $jws, int $maintenantMs): ?array {
  if ($jws === 'boum') {
    throw new \RuntimeException('le reçu secret du client');
  }
  $p = explode(':', $jws);
  if (!in_array($p[0], ['bonne', 'remboursee'], true) || (int) $p[2] <= $maintenantMs) {
    return null;
  }
  return ['produit' => 'echoplan.pro.mensuel', 'expiration' => (int) $p[2], 'transaction' => $p[1], 'environnement' => $p[3] ?? 'Production', 'remboursee' => $p[0] === 'remboursee'];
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
  $corps = $enPlus + ['scan' => 's1', 'nom' => 'Plan', 'maj' => 5, 'contenu' => '{}'];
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
$oui = ['ok' => true, 'ecrit' => true, 'maj' => 5];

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

// ---- Deux téléphones, un même plan.
$enLigne = fn(mysqli $db) => $db->b->querySingle("SELECT contenu, maj FROM plans WHERE identifiant = 'a'", true);
$db = base();
attendre('un premier dépôt, parti de rien, s’écrit',
  deposer($db, 'a', ['contenu' => 'un', 'maj' => 10, 'depart' => 0]) === ['ok' => true, 'ecrit' => true, 'maj' => 10]);
attendre('parti de la version en ligne : il s’écrit',
  deposer($db, 'a', ['contenu' => 'deux', 'maj' => 11, 'depart' => 10]) === ['ok' => true, 'ecrit' => true, 'maj' => 11]);
$refus = deposer($db, 'a', ['contenu' => 'l’autre', 'maj' => 99, 'depart' => 10]);
attendre('l’autre téléphone a écrit entre-temps : refusé, et dit',
  $refus['ok'] === false && $refus['ecrit'] === false && $refus['maj'] === 11 && $enLigne($db) === ['contenu' => 'deux', 'maj' => 11]);
$refus = deposer($db, 'a', ['contenu' => 'l’autre', 'maj' => 11, 'depart' => 10]);
attendre('… même quand les deux ont tiré la même date', $refus['ok'] === false && $refus['ecrit'] === false && $enLigne($db)['contenu'] === 'deux');
$refus = deposer($db, 'a', ['contenu' => 'l’autre', 'maj' => 99, 'depart' => 0]);
attendre('… ou quand on croyait le plan absent', $refus['ok'] === false && $refus['ecrit'] === false && $enLigne($db)['contenu'] === 'deux');
$refus = deposer($db, 'a', ['scan' => 's2', 'maj' => 99, 'depart' => 10]);
attendre('… ou présent, alors qu’il vient d’être jeté', $refus['ok'] === false && $refus['maj'] === 0 && gardes($db, 'a') === 1);
attendre('le même envoi reçu deux fois est bien écrit', deposer($db, 'a', ['contenu' => 'deux', 'maj' => 11, 'depart' => 11])['ecrit'] === true);
$refus = deposer($db, 'a', ['contenu' => 'l’autre', 'maj' => 99, 'depart' => 10, 'preuve' => $bonne]);
attendre('un dépôt refusé inscrit quand même l’abonnement', $refus['ok'] === false && ligne($db, 'a')['pro'] === 'abonnement');

// ---- Une ancienne app : pas de `depart`.
$db = base();
deposer($db, 'a', ['contenu' => 'un', 'maj' => 10]);
attendre('sans `depart`, plus récent : il s’écrit, comme avant',
  deposer($db, 'a', ['contenu' => 'deux', 'maj' => 20]) === ['ok' => true, 'ecrit' => true, 'maj' => 20] && $enLigne($db) === ['contenu' => 'deux', 'maj' => 20]);
attendre('sans `depart`, plus ancien : « ok » comme avant, et `ecrit` dit que non',
  deposer($db, 'a', ['contenu' => 'vieux', 'maj' => 15]) === ['ok' => true, 'ecrit' => false, 'maj' => 20] && $enLigne($db) === ['contenu' => 'deux', 'maj' => 20]);
attendre('sans `depart`, renvoyé à l’identique : `ecrit`', deposer($db, 'a', ['contenu' => 'deux', 'maj' => 20])['ecrit'] === true);

attendre('rien au journal du serveur', (string) file_get_contents($journal) === '');
unlink($journal);
if (\defined(__NAMESPACE__ . '\\SANS_CONCLURE')) {
  return;
}
echo $echecs === 0 ? "\nTout passe.\n" : "\n$echecs échec(s).\n";
exit($echecs === 0 ? 0 : 1);
