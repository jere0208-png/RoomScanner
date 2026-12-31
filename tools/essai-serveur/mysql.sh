#!/bin/bash
# ESSAI SEULEMENT, jamais fusionné : le vrai api.php, servi par PHP, sur un vrai MySQL vide. Aucune donnée réelle.
set -e
sudo systemctl start mysql; M="mysql -h127.0.0.1 -uroot -proot"
$M -e "SELECT VERSION(); CREATE DATABASE e CHARACTER SET utf8mb4" 2>/dev/null
for f in schema migration-connexion migration-plans; do $M e < server/$f.sql 2>/dev/null; done
rm -rf /tmp/www; cp -r server /tmp/www; cd /tmp/www
cat > config-echoplan.php <<'P'
<?php const DB_HOTE='127.0.0.1'; const DB_BASE='e'; const DB_UTILISATEUR='root'; const DB_MOT_DE_PASSE='root'; const SECRET_HMAC='banc'; const APPLE_BUNDLE_ID='fr.echoplan.app'; const CODES_INTERNES=false; const ADMIN_EMAILS=['patron@exemple.fr']; const EMAIL_EXPEDITEUR='x@exemple.fr';
P
# Seul le verdict d'Apple est joué : personne n'a sa clé.
sed -i 's/^function lirePreuveApple(/function lirePreuveAppleVraie(/' preuve-apple.php
cat >> preuve-apple.php <<'P'
function lirePreuveApple(string $j, int $m): ?array { $p = explode(':', $j); return in_array($p[0], ['bonne', 'remboursee'], true) ? ['produit' => 'echoplan.pro.mensuel', 'expiration' => (int) $p[2], 'transaction' => $p[1], 'environnement' => $p[3] ?? 'Production', 'remboursee' => $p[0] === 'remboursee'] : null; }
P
php -m | grep -i mysqli; PHP_CLI_SERVER_WORKERS=8 php -d log_errors=1 -d error_log=/tmp/journal -S 127.0.0.1:8099 >/tmp/serveur.log 2>&1 & sleep 2
cat > /tmp/jouer.php <<'P'
<?php
$ko = 0; $db = mysqli_connect('127.0.0.1', 'root', 'root', 'e');
function demander(array $c): array { $x = curl_init('http://127.0.0.1:8099/api.php'); curl_setopt_array($x, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_POSTFIELDS => json_encode($c)]); return json_decode((string) curl_exec($x), true) ?: []; }
function dire(string $n, bool $v, $vu = null): void { global $ko; echo ($v ? 'ok    ' : 'ÉCHEC ') . $n . ($v ? '' : ' — ' . json_encode($vu, JSON_UNESCAPED_UNICODE)) . "\n"; if (!$v) $ko++; }
function compte(string $q) { global $db; return mysqli_fetch_assoc(mysqli_query($db, "SELECT pro, pro_echeance, apple_transaction FROM comptes WHERE identifiant='$q'")); }
$J = [];
foreach (['google:1' => 'a@exemple.fr', 'google:2' => 'b@exemple.fr'] as $id => $m) { $r = demander(['action' => 'connecter', 'identifiant' => $id, 'email' => $m, 'prenom' => 'Léa', 'appareil' => "tel-$id", 'sig' => hash_hmac('sha256', "$id|$m|Léa", 'banc')]); dire("connecter $id", ($r['ok'] ?? 0) === true && !$r['admin'], $r); $J[$id] = $r['jeton']; }
$r = demander(['action' => 'connecter', 'identifiant' => 'google:abc', 'email' => '', 'prenom' => '', 'appareil' => 't', 'sig' => hash_hmac('sha256', 'google:abc||', 'banc')]); dire('identité mal formée refusée', $r['ok'] === false, $r);
$dep = fn($q, $plus) => demander($plus + ['action' => 'deposer', 'identifiant' => $q, 'jeton' => $J[$q], 'scan' => 's1', 'nom' => 'Plan', 'maj' => 10, 'contenu' => 'un']);
$r = $dep('google:1', ['depart' => 0]); dire('premier dépôt', $r === ['ok' => true, 'ecrit' => true, 'maj' => 10], $r);
$r = $dep('google:1', ['depart' => 0]); dire('le même, rejoué', $r === ['ok' => true, 'ecrit' => true, 'maj' => 10], $r);
$r = $dep('google:1', ['depart' => 0, 'contenu' => 'autre', 'maj' => 99]); dire('déjà là, parti de rien : refusé', $r['ok'] === false && $r['ecrit'] === false && $r['maj'] === 10, $r);
$r = $dep('google:1', ['depart' => 10, 'contenu' => 'deux', 'maj' => 11]); dire('parti de la bonne version : écrit', $r['ecrit'] === true && $r['maj'] === 11, $r);
$r = $dep('google:1', ['depart' => 10, 'contenu' => 'trois', 'maj' => 12]); dire('version dépassée : refusé', $r['ok'] === false && $r['maj'] === 11, $r);
$r = $dep('google:1', ['contenu' => 'vieux', 'maj' => 5]); dire('ancienne app, plus vieux : gardé tel quel', $r === ['ok' => true, 'ecrit' => false, 'maj' => 11], $r);
$r = $dep('google:1', ['contenu' => 'neuf', 'maj' => 20]); dire('ancienne app, plus neuf : écrit', $r === ['ok' => true, 'ecrit' => true, 'maj' => 20], $r);
// Cent dépôts croisés, partis de rien, sur un plan neuf : un seul doit gagner.
$mh = curl_multi_init(); $hs = []; for ($i = 0; $i < 20; $i++) { $x = curl_init('http://127.0.0.1:8099/api.php'); curl_setopt_array($x, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_POSTFIELDS => json_encode(['action' => 'deposer', 'identifiant' => 'google:1', 'jeton' => $J['google:1'], 'scan' => 'croise', 'nom' => 'P', 'maj' => 100 + $i, 'contenu' => "c$i", 'depart' => 0])]); curl_multi_add_handle($mh, $x); $hs[] = $x; }
do { curl_multi_exec($mh, $n); curl_multi_select($mh); } while ($n > 0); $gagne = 0; foreach ($hs as $x) $gagne += (int) ((json_decode(curl_multi_getcontent($x), true)['ecrit'] ?? false) === true); dire('vingt dépôts croisés : un seul écrit', $gagne === 1, $gagne);
$ms = (int) floor(microtime(true) * 1000); $long = $ms + 365 * 86400000; $court = $ms + 5 * 86400000;
$dep('google:1', ['preuve' => "bonne:T1:$long:Sandbox"]); dire('achat de test : rien', compte('google:1')['pro'] === '', compte('google:1'));
$dep('google:1', ['preuve' => "bonne:T1:$long"]); dire('abonnement inscrit', compte('google:1') === ['pro' => 'abonnement', 'pro_echeance' => (string) $long, 'apple_transaction' => 'T1'], compte('google:1'));
$r = demander(['action' => 'etat', 'identifiant' => 'google:1', 'jeton' => $J['google:1']]); dire('etat rend l’échéance', $r['pro'] === 'abonnement' && $r['echeance'] === $long, $r);
$dep('google:1', ['preuve' => "bonne:T1:$court"]); dire('vieille preuve : rien ne raccourcit', (int) compte('google:1')['pro_echeance'] === $long, compte('google:1'));
$dep('google:2', ['preuve' => "bonne:T1:$court"]); dire('passe à l’autre compte, avec sa vraie fin', (int) compte('google:2')['pro_echeance'] === $long && compte('google:1')['pro'] === '' && compte('google:1')['apple_transaction'] === null, [compte('google:1'), compte('google:2')]);
$dep('google:2', ['preuve' => "remboursee:T1:$long"]); dire('remboursé : arrêté', compte('google:2')['pro'] === '', compte('google:2'));
$dep('google:1', ['preuve' => "bonne:T1:$long"]); dire('la preuve d’avant ne rouvre pas', compte('google:1')['pro'] === '', compte('google:1'));
$dep('google:1', ['preuve' => 'bonne:T1:' . ($long + 5)]); dire('un nouveau paiement, si', compte('google:1')['pro'] === 'abonnement', compte('google:1'));
mysqli_query($db, "UPDATE comptes SET pro_echeance = 1 WHERE identifiant='google:1'"); $r = demander(['action' => 'etat', 'identifiant' => 'google:1', 'jeton' => $J['google:1']]); dire('échu : retombe', $r['pro'] === '' && $r['echeance'] === null && compte('google:1')['pro'] === '', $r);
mysqli_query($db, 'ALTER TABLE plans MODIFY nom VARCHAR(4) NOT NULL'); $r = demander(['action' => 'deposer', 'identifiant' => 'google:1', 'jeton' => $J['google:1'], 'scan' => 's9', 'nom' => 'client@exemple.fr', 'maj' => 1, 'contenu' => 'x', 'depart' => 0]); dire('vraie erreur : dite comme telle', $r === ['ok' => false, 'raison' => 'Erreur serveur : réessayez dans un instant.'], $r);
$j = (string) @file_get_contents('/tmp/journal'); echo "journal : $j\n"; dire('le journal : un numéro, pas de donnée', strpos($j, '1406') !== false && strpos($j, 'client@') === false);
$r = demander(['action' => 'supprimer', 'identifiant' => 'google:1', 'jeton' => $J['google:1']]); dire('supprimer', $r === ['ok' => true], $r);
echo $ko ? "$ko échec(s)\n" : "Tout passe sur MySQL.\n"; exit($ko ? 1 : 0);
P
php /tmp/jouer.php
