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

// ---- 1. L'identité Google : `google:` et des chiffres, rien d'autre.
\define('SECRET_HMAC', 'secret-de-banc');
eval('namespace Banc; ' . morceau($api, 'function preuveRefusee('));
$signer = fn(string $id, string $email, string $prenom) => hash_hmac('sha256', "$id|$email|$prenom", SECRET_HMAC);
$db = base();
$corps = ['email' => 'moi@exemple.fr', 'prenom' => 'Léa', 'sig' => $signer('google:42', 'moi@exemple.fr', 'Léa')];
attendre('Google : une identité signée passe', preuveRefusee($db, 'google:42', $corps) === null);
attendre('Google : une autre signature, non', preuveRefusee($db, 'google:43', $corps) !== null);
foreach (['google:', 'google:4 2', "google:42\n", 'google:abc'] as $id) {
  attendre('Google : identité mal formée refusée, même signée : ' . json_encode($id),
    preuveRefusee($db, $id, ['sig' => $signer($id, '', '')]) !== null);
}
attendre('seule une identité bien formée peut administrer',
  !\estAdminParmi(['email' => 'patron@exemple.fr'], 'google:abc', ['patron@exemple.fr'])
  && \estAdminParmi(['email' => 'patron@exemple.fr'], 'google:42', ['patron@exemple.fr']));

// ---- 2. Un achat de test n'inscrit rien.
foreach (['Sandbox', 'Xcode', ''] as $env) {
  $db = base();
  attendre('achat de test (' . ($env ?: 'sans environnement') . ') : le plan est gardé, rien ne s’inscrit',
    deposer($db, 'a', ['preuve' => "$bonne:$env"]) === $oui && gardes($db, 'a') === 1 && ligne($db, 'a')['pro'] === '');
}

// ---- 3. Une vieille preuve ne raccourcit pas ; un remboursement, si.
$long = $ms + 365 * 86_400_000;
$court = $ms + 5 * 86_400_000;
$db = base();
deposer($db, 'a', ['preuve' => "bonne:T1:$long"]);
deposer($db, 'a', ['preuve' => "bonne:T1:$court"]);
attendre('une vieille preuve ne raccourcit pas l’échéance', ligne($db, 'a')['pro_echeance'] === $long);
deposer($db, 'b', ['preuve' => "bonne:T1:$court"]);
attendre('… ni quand l’abonnement change de compte', ligne($db, 'b')['pro_echeance'] === $long && ligne($db, 'a')['pro'] === '');
deposer($db, 'b', ['preuve' => "bonne:T2:$court"]);
attendre('un autre abonnement, lui, a sa propre fin', ligne($db, 'b')['pro_echeance'] === $court && ligne($db, 'b')['apple_transaction'] === 'T2');

$db = base();
deposer($db, 'a', ['preuve' => "bonne:T1:$long"]);
deposer($db, 'a', ['preuve' => "remboursee:T1:$court"]);
attendre('le remboursement d’une période passée laisse celle qui court', ligne($db, 'a')['pro'] === 'abonnement');
$r = deposer($db, 'a', ['preuve' => "remboursee:T1:$long"]);
attendre('un remboursement arrête l’abonnement, et le plan se garde', $r === $oui && ligne($db, 'a')['pro'] === '' && echeanceDe(compteDe($db, 'a')) === null);
deposer($db, 'a', ['preuve' => "bonne:T1:$long"]);
deposer($db, 'b', ['preuve' => "bonne:T1:$long"]);
attendre('… et la preuve d’avant ne le rouvre pas, ni ici ni ailleurs', ligne($db, 'a')['pro'] === '' && ligne($db, 'b')['pro'] === '');
deposer($db, 'a', ['preuve' => 'bonne:T1:' . ($long + 1)]);
attendre('… un nouveau paiement, si', ligne($db, 'a')['pro'] === 'abonnement' && ligne($db, 'a')['pro_echeance'] === $long + 1);
$db = base();
$db->b->exec("UPDATE comptes SET pro = 'code' WHERE identifiant = 'a'");
deposer($db, 'a', ['preuve' => "bonne:T1:$long"]);
deposer($db, 'a', ['preuve' => "remboursee:T1:$long"]);
attendre('un remboursement ne retire pas un code', ligne($db, 'a')['pro'] === 'code');

// ---- 4. Une vraie erreur de la base ne passe pas pour un croisement.
$db = base();
$db->b->exec('DROP TABLE plans');
$db->b->exec('CREATE TABLE plans (identifiant TEXT, scan TEXT, nom TEXT CHECK (length(nom) < 10), contenu TEXT, maj INT, PRIMARY KEY (identifiant, scan))');
$dit = null;
try {
  $dit = deposer($db, 'a', ['nom' => 'un nom bien trop long', 'depart' => 0]);
} catch (\Exception $e) {
}
attendre('une ligne que la base refuse se dit en erreur, pas « changé entre-temps »', $dit === null);

// ---- 5. Un renouvellement inscrit pendant qu'on lit n'est pas effacé.
$db = base();
$db->b->exec("UPDATE comptes SET pro = 'abonnement', pro_echeance = " . ($ms - 1) . ", apple_transaction = 'T1' WHERE identifiant = 'a'");
$entreDeux = fn() => $db->b->exec("UPDATE comptes SET pro_echeance = $long WHERE identifiant = 'a'");
$c = compteDe($db, 'a');
$entreDeux = null;
attendre('le renouvellement arrivé pendant la lecture reste', ligne($db, 'a')['pro'] === 'abonnement' && ligne($db, 'a')['pro_echeance'] === $long);
attendre('… et c’est lui qu’on rend', $c['pro'] === 'abonnement' && echeanceDe($c) === $long);

// ---- 6. Le journal ne cite pas MySQL.
if (!class_exists('\mysqli_sql_exception')) {
  eval('class mysqli_sql_exception extends RuntimeException {}');
}
eval('namespace Banc; use Throwable; ' . morceau($api, 'function erreurPourLeJournal('));
$ligneDuJournal = erreurPourLeJournal(new \mysqli_sql_exception("Duplicate entry 'client@exemple.fr' for key 'identifiant'", 1062));
attendre('une erreur MySQL : son code, pas sa phrase', strpos($ligneDuJournal, '1062') !== false && strpos($ligneDuJournal, 'client@') === false);
attendre('une autre erreur garde sa phrase', strpos(erreurPourLeJournal(new \RuntimeException('disque plein')), 'disque plein') !== false);
attendre('aucune phrase de MySQL ailleurs dans api.php', substr_count($api, '->getMessage()') === 1);

// ---- 2, suite : la configuration peut ouvrir les achats de test (posée en dernier : une constante ne se retire pas).
\define('ABONNEMENTS_DE_TEST', true);
$db = base();
deposer($db, 'a', ['preuve' => "$bonne:Sandbox"]);
attendre('ABONNEMENTS_DE_TEST à true : l’achat de test s’inscrit', ligne($db, 'a')['pro'] === 'abonnement');

echo $echecs === 0 ? "\nTout passe.\n" : "\n$echecs échec(s).\n";
exit($echecs === 0 ? 0 : 1);
