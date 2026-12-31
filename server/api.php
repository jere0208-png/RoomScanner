<?php
/**
 * EchoPlan — l'API des comptes, en un fichier.
 *
 * Une app ne parle JAMAIS à MySQL en direct : ce fichier est la seule
 * porte. Toutes les actions sont en POST JSON :
 *
 *   code_email {email}                       → {ok} ou {ok:false, raison}
 *              Envoie un code à six chiffres à l'adresse : c'est la preuve
 *              qu'on la possède.
 *   connecter  {identifiant, prenom?, email?, appareil, + SA PREUVE}
 *              → {ok, jeton, pro, echeance, plans} ou {ok:false, raison}
 *              La preuve dépend de la méthode : `code` pour l'e-mail,
 *              `sig` pour Google (posée par auth-google.php), `jetonApple`
 *              pour Apple (le jeton d'identité signé par Apple).
 *   etat       {identifiant, jeton}          → {ok, pro, echeance, plans}
 *   plan       {identifiant, jeton}          → {ok, plans}   (n += 1)
 *   code       {identifiant, jeton, code}    → {ok, pro}

 *
 *   supprimer  {identifiant, jeton}          → {ok}  le compte ET ses plans
 *   deposer    {identifiant, jeton, scan, nom, maj, contenu, depart?, preuve?}
 *              → {ok, ecrit, maj}  `ecrit` : le contenu envoyé est bien celui
 *              gardé ; `maj` : la version en ligne.
 *              `depart` : la version en ligne dont on part (0 : aucune). Si
 *              ce n'est plus elle : {ok:false, ecrit:false, maj, raison}.
 *              `preuve` : l'abonnement signé par Apple (preuve-apple.php).
 *              Valable, il s'inscrit au compte ; sinon, le dépôt se fait
 *              quand même. Nécessite migration-abonnement.sql pour s'inscrire.
 *   retirer    {identifiant, jeton, scan}    → {ok}  un plan déposé
 *   lire_plan  → {ok:false, raison}  retiré : une phrase, aucun appel payant
 *
 * Le jeton est un HMAC de l'identifiant : sans état côté serveur, il prouve
 * que l'appelant est bien passé par `connecter`.
 *
 * PERSONNE NE SE CONNECTE AU COMPTE D'UN AUTRE. `connecter` délivrait ce
 * jeton à n'importe quel identifiant, sans preuve : il suffisait de taper
 * l'e-mail de quelqu'un pour lister et télécharger ses plans. Chaque méthode
 * apporte maintenant SA preuve, vérifiée ici avant tout (`preuveRefusee`).
 */
/*
  UNE ERREUR NE DIT RIEN DU SERVEUR — revue « sécurité » : depuis PHP 8.1,
  mysqli lève une exception au lieu de rendre `false` ; non rattrapée, elle
  s'affichait avec le chemin du fichier, l'hôte et l'utilisateur MySQL. Elle
  part désormais au journal du serveur, et l'app reçoit une phrase.
*/
@ini_set('display_errors', '0');

/**
 * CE QUI S'ÉCRIT AU JOURNAL. Une phrase de MySQL cite la valeur refusée
 * (l'e-mail d'un client) ou l'utilisateur de la base : on n'en garde que le
 * numéro, qui suffit à chercher.
 */
function erreurPourLeJournal(Throwable $e): string {
  $quoi = $e instanceof \mysqli_sql_exception ? 'MySQL ' . $e->getCode() : $e->getMessage();
  return $quoi . ' (' . basename($e->getFile()) . ':' . $e->getLine() . ')';
}
set_exception_handler(function (Throwable $e): void {
  error_log('EchoPlan api.php : ' . erreurPourLeJournal($e));
  if (!headers_sent()) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
  }
  echo json_encode(['ok' => false, 'raison' => 'Erreur serveur : réessayez dans un instant.'], JSON_UNESCAPED_UNICODE);
});

require __DIR__ . '/config-echoplan.php';
require_once __DIR__ . '/garde-fous.php';
require __DIR__ . '/preuve-apple.php';
require __DIR__ . '/diagnostic-depot.php';

header('Content-Type: application/json; charset=utf-8');

function sortir(array $reponse): void {
  echo json_encode($reponse, JSON_UNESCAPED_UNICODE);
  exit;
}

/**
 * EST-CE UN ADMINISTRATEUR ? — l'e-mail PROUVÉ du compte, comparé à la
 * liste `ADMIN_EMAILS` de la config ; ou son identifiant, s'il figure dans
 * `ADMIN_IDENTIFIANTS` (facultatif, la porte la plus sûre : `apple:…`).
 *
 * Revue « sécurité » : `connecter` enregistrait l'e-mail que l'app
 * DÉCLARAIT ; un compte e-mail déclarait celui du patron et devenait
 * administrateur. L'e-mail est maintenant celui de la preuve
 * (`emailProuve`), et celui d'un compte e-mail se relit dans son
 * identifiant (`estAdminParmi`). Listes vides : personne ne l'est.
 */
function estAdmin(?array $compte, string $identifiant): bool {
  $emails = defined('ADMIN_EMAILS') && is_array(ADMIN_EMAILS) ? ADMIN_EMAILS : [];
  $identifiants = defined('ADMIN_IDENTIFIANTS') && is_array(ADMIN_IDENTIFIANTS) ? ADMIN_IDENTIFIANTS : [];
  return estAdminParmi($compte, $identifiant, $emails, $identifiants);
}

/*
  UN ENVOI PLUS LOURD QUE `post_max_size` arrive VIDE : PHP jette tout, et
  l'on répondait « Requête vide ». On le dit.
*/
if (empty($_POST) && requeteTropLourde((int) ($_SERVER['CONTENT_LENGTH'] ?? 0), (string) ini_get('post_max_size'))) {
  sortir(['ok' => false, 'raison' => 'Envoi trop lourd pour le serveur (réglage post_max_size).']);
}

/*
  LE DIAGNOSTIC ARRIVE EN MULTIPART, PAS EN JSON.

  Tout le reste de l'API parle JSON (lu depuis php://input) ; le diagnostic,
  lui, porte un fichier vidéo — il vient donc en multipart/form-data, que PHP
  range dans $_POST et $_FILES et qui laisse php://input VIDE. On l'attrape
  AVANT la lecture JSON, qui sans cela répondrait « Requête vide ».

  La vidéo est facultative (ReplayKit a pu être refusé) ; le journal, non. Le
  compte s'authentifie comme partout (identifiant + jeton), et on REVÉRIFIE
  qu'il est administrateur : le réglage côté app ne suffit pas, le dépôt est
  réservé au patron.
*/
if (($_POST['action'] ?? '') === 'diagnostic') {
  $identifiant = trim((string) ($_POST['identifiant'] ?? ''));
  if ($identifiant === '' || strlen($identifiant) > 191) {
    sortir(['ok' => false, 'raison' => 'Identifiant manquant.']);
  }
  $db = base();
  if (!hash_equals(jeton($identifiant), (string) ($_POST['jeton'] ?? ''))) {
    sortir(['ok' => false, 'raison' => 'Jeton invalide.']);
  }
  $compte = compteDe($db, $identifiant);
  if (!$compte) {
    sortir(['ok' => false, 'raison' => 'Compte inconnu.']);
  }
  if (!estAdmin($compte, $identifiant)) {
    sortir(['ok' => false, 'raison' => 'Réservé à l’administrateur.']);
  }

  // Le journal est du texte JSON ; on le garde tel quel (il se rejoue au
  // banc) mais on borne sa taille : vingt mégaoctets — une session de vingt
  // minutes, ses gestes, ses évènements et le plan avant et après.
  $journal = (string) ($_POST['journal'] ?? '');
  if (strlen($journal) > 20 * 1024 * 1024) {
    sortir(['ok' => false, 'raison' => 'Journal trop lourd.']);
  }
  $message = (string) ($_POST['message'] ?? '');

  // L'instantané (version, appareil, écran, résumé du plan) voyage dans le
  // journal ; on le relit pour écrire le message.md, sans jamais échouer
  // dessus — un journal illisible donne un résumé maigre, pas une erreur.
  $decode = json_decode($journal, true);
  $instant = is_array($decode['instant'] ?? null) ? $decode['instant'] : [];
  $gestes = is_array($decode['gestes'] ?? null) ? count($decode['gestes']) : 0;
  $evenements = is_array($decode['evenements'] ?? null) ? count($decode['evenements']) : 0;
  $session = is_array($decode['session'] ?? null) ? $decode['session'] : [];

  $fichiers = [];
  $avecVideo = false;
  $video = $_FILES['video'] ?? null;
  // Une vidéo que PHP a refusée se dit : on répondait « envoyé », sans elle.
  $refusVideo = is_array($video) ? raisonDuTeleversement((int) ($video['error'] ?? UPLOAD_ERR_NO_FILE)) : null;
  if ($refusVideo !== null) {
    sortir(['ok' => false, 'raison' => $refusVideo]);
  }
  if (is_array($video) && (int) ($video['error'] ?? 1) === UPLOAD_ERR_OK) {
    if ((int) ($video['size'] ?? 0) > 25 * 1024 * 1024) {
      sortir(['ok' => false, 'raison' => 'Vidéo trop lourde.']);
    }
    $brut = @file_get_contents((string) $video['tmp_name']);
    if ($brut !== false && $brut !== '') {
      $fichiers['ecran.mp4'] = $brut;
      $avecVideo = true;
    }
  }

  $maintenant = time();
  $fichiers['journal.json'] = $journal;
  $fichiers['message.md'] = diagResume($message, $instant, $avecVideo, $gestes, $evenements, $maintenant, $session);

  $dossier = diagCheminDossier($maintenant);
  $r = diagDeposer($dossier, $fichiers);
  if (!$r['ok']) {
    sortir(['ok' => false, 'raison' => 'Le dépôt du diagnostic a échoué.']);
  }
  // Le dossier, pour que l'app y dépose les minutes suivantes (`diagnostic-video`).
  sortir(['ok' => true, 'range' => $r['range'], 'dossier' => $dossier]);
}

/*
  LES MINUTES SUIVANTES D'UNE SESSION — une requête par tranche de vidéo,
  déposée dans le dossier que la première a créé (`ecran-2.mp4`, …). Même
  contrôle que le diagnostic : administrateur seulement, et un dossier de la
  seule forme que le serveur fabrique.
*/
if (($_POST['action'] ?? '') === 'diagnostic-video') {
  $identifiant = trim((string) ($_POST['identifiant'] ?? ''));
  if ($identifiant === '' || strlen($identifiant) > 191) {
    sortir(['ok' => false, 'raison' => 'Identifiant manquant.']);
  }
  $db = base();
  if (!hash_equals(jeton($identifiant), (string) ($_POST['jeton'] ?? ''))) {
    sortir(['ok' => false, 'raison' => 'Jeton invalide.']);
  }
  $compte = compteDe($db, $identifiant);
  if (!$compte || !estAdmin($compte, $identifiant)) {
    sortir(['ok' => false, 'raison' => 'Réservé à l’administrateur.']);
  }
  $dossier = (string) ($_POST['dossier'] ?? '');
  $rang = (int) ($_POST['rang'] ?? 0);
  if (!diagDossierValide($dossier) || $rang < 2 || $rang > 60) {
    sortir(['ok' => false, 'raison' => 'Tranche invalide.']);
  }
  $video = $_FILES['video'] ?? null;
  $refusVideo = is_array($video) ? raisonDuTeleversement((int) ($video['error'] ?? UPLOAD_ERR_NO_FILE)) : null;
  if ($refusVideo !== null) {
    sortir(['ok' => false, 'raison' => $refusVideo]);
  }
  if (!is_array($video) || (int) ($video['error'] ?? 1) !== UPLOAD_ERR_OK) {
    sortir(['ok' => false, 'raison' => 'Vidéo absente.']);
  }
  if ((int) ($video['size'] ?? 0) > 25 * 1024 * 1024) {
    sortir(['ok' => false, 'raison' => 'Vidéo trop lourde.']);
  }
  $brut = @file_get_contents((string) $video['tmp_name']);
  if ($brut === false || $brut === '') {
    sortir(['ok' => false, 'raison' => 'Vidéo illisible.']);
  }
  $r = diagDeposer($dossier, ['ecran-' . $rang . '.mp4' => $brut]);
  if (!$r['ok']) {
    sortir(['ok' => false, 'raison' => 'Le dépôt de la vidéo a échoué.']);
  }
  sortir(['ok' => true, 'range' => $r['range']]);
}

/**
 * LES CODES INTERNES SONT-ILS OUVERTS ? — relevé du patron : « l'app est
 * encore en dev ». Le code maison donne le Pro sans passer par l'App Store :
 * c'est ce qu'il faut pendant le développement (l'app n'est pas publiée, la
 * feuille des codes d'Apple n'existe pas pour elle), et ce que la règle
 * 3.1.1 interdit une fois l'app publiée. La config en décide :
 * `CODES_INTERNES` à true le temps des essais, à false avant la publication.
 */
function codesInternesOuverts(): bool {
  return defined('CODES_INTERNES') && CODES_INTERNES === true;
}

function jeton(string $identifiant): string {
  return hash_hmac('sha256', $identifiant, SECRET_HMAC);
}

$corps = json_decode(file_get_contents('php://input'), true);
if (!is_array($corps)) {
  sortir(['ok' => false, 'raison' => 'Requête vide.']);
}
$action = $corps['action'] ?? '';

/** La base, ouverte une fois. */
function base(): mysqli {
  static $db = null;
  if ($db === null) {
    // Un échec lève une exception, comme d'office depuis PHP 8.1 : avant, une
    // écriture refusée passait sans bruit.
    mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
    try {
      $db = mysqli_connect(DB_HOTE, DB_UTILISATEUR, DB_MOT_DE_PASSE, DB_BASE);
    } catch (Throwable $e) {
      error_log('EchoPlan api.php : base injoignable, ' . erreurPourLeJournal($e));
      $db = false;
    }
    if (!$db) {
      sortir(['ok' => false, 'raison' => 'Base injoignable.']);
    }
    mysqli_set_charset($db, 'utf8mb4');
  }
  return $db;
}

/** L'empreinte d'un code d'e-mail : le code lui-même n'est jamais gardé. */
function empreinteDuCode(string $email, string $code): string {
  return hash_hmac('sha256', 'code|' . $email . '|' . $code, SECRET_HMAC);
}

/*
  LE CODE PAR E-MAIL — la preuve qu'on possède l'adresse.

  Six chiffres tirés au hasard, gardés en EMPREINTE (jamais en clair), valables
  quinze minutes, cinq essais. Une minute au moins entre deux envois, cinq
  envois par heure au plus : on n'inonde pas la boîte de quelqu'un.
  Nécessite la table `codes_email` — voir migration-connexion.sql.
*/
if ($action === 'code_email') {
  $email = strtolower(trim((string) ($corps['email'] ?? '')));
  if (strlen($email) > 191 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    sortir(['ok' => false, 'raison' => 'Adresse e-mail invalide.']);
  }
  $db = base();
  $maintenant = time();
  $req = mysqli_prepare($db, 'SELECT envoye, envois, fenetre FROM codes_email WHERE email = ?');
  mysqli_stmt_bind_param($req, 's', $email);
  mysqli_stmt_execute($req);
  $avant = mysqli_fetch_assoc(mysqli_stmt_get_result($req));
  if ($avant && $maintenant - (int) $avant['envoye'] < 60) {
    sortir(['ok' => false, 'raison' => 'Un code vient de partir : patientez une minute avant d’en demander un autre.']);
  }
  $memeHeure = $avant && $maintenant - (int) $avant['fenetre'] < 3600;
  $envois = $memeHeure ? (int) $avant['envois'] + 1 : 1;
  $fenetre = $memeHeure ? (int) $avant['fenetre'] : $maintenant;
  if ($envois > 5) {
    sortir(['ok' => false, 'raison' => 'Trop de codes demandés pour cette adresse : réessayez dans une heure.']);
  }
  $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
  $empreinte = empreinteDuCode($email, $code);
  $expire = $maintenant + 900;
  $req = mysqli_prepare(
    $db,
    'INSERT INTO codes_email (email, empreinte, expire, essais, envoye, envois, fenetre)
     VALUES (?, ?, ?, 0, ?, ?, ?)
     ON DUPLICATE KEY UPDATE empreinte = VALUES(empreinte), expire = VALUES(expire),
       essais = 0, envoye = VALUES(envoye), envois = VALUES(envois), fenetre = VALUES(fenetre)',
  );
  mysqli_stmt_bind_param($req, 'ssiiii', $email, $empreinte, $expire, $maintenant, $envois, $fenetre);
  mysqli_stmt_execute($req);
  // L'expéditeur vient de la config, jamais de l'en-tête Host : celui-là,
  // c'est le client qui l'écrit.
  if (!defined('EMAIL_EXPEDITEUR') || EMAIL_EXPEDITEUR === '') {
    error_log('EchoPlan api.php : EMAIL_EXPEDITEUR manquant dans config-echoplan.php');
    sortir(['ok' => false, 'raison' => 'L’envoi des codes n’est pas configuré sur le serveur.']);
  }
  $expediteur = EMAIL_EXPEDITEUR;
  $sujet = '=?UTF-8?B?' . base64_encode('Votre code EchoPlan : ' . $code) . '?=';
  $texte = "Bonjour,\r\n\r\nVotre code de connexion EchoPlan : " . $code . "\r\n\r\n" .
    "Il est valable quinze minutes. Si vous n'avez rien demandé, ignorez ce message : " .
    "sans ce code, personne ne peut se connecter à votre compte.\r\n";
  $entetes = 'From: EchoPlan <' . $expediteur . ">\r\n" .
    "MIME-Version: 1.0\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: 8bit";
  if (!mail($email, $sujet, $texte, $entetes)) {
    sortir(['ok' => false, 'raison' => 'Le code n’a pas pu partir. Réessayez dans un instant.']);
  }
  sortir(['ok' => true]);
}

$identifiant = trim((string) ($corps['identifiant'] ?? ''));
if ($identifiant === '' || strlen($identifiant) > 191) {
  sortir(['ok' => false, 'raison' => 'Identifiant manquant.']);
}

$db = base();

/**
 * La requête préparée, ou `false` si la base ne la connaît pas (colonne pas
 * encore migrée) — que mysqli le dise par `false` (PHP 7) ou par une
 * exception (PHP 8.1 et suivants).
 */
function prepareTolerant(mysqli $db, string $sql) {
  try {
    return mysqli_prepare($db, $sql);
  } catch (Throwable $e) {
    return false;
  }
}

/**
 * Le compte, s'il existe — avec l'échéance de son abonnement quand la base
 * la connaît (`pro_echeance`, voir migration-abonnement.sql ; sans elle,
 * `null` : on ne sait pas, on ne retire rien).
 *
 * UN ABONNEMENT ÉCHU RETOMBE, ICI : `connecter` lisait le compte sans passer
 * par ce contrôle, et rendait le Pro d'un abonnement fini. Un renouvellement
 * le rendra, au prochain dépôt qui en apporte la preuve.
 */
function compteDe(mysqli $db, string $identifiant): ?array {
  $req = prepareTolerant($db, 'SELECT id, email, pro, plans, pro_echeance FROM comptes WHERE identifiant = ?');
  if (!$req) {
    $req = mysqli_prepare($db, 'SELECT id, email, pro, plans, NULL AS pro_echeance FROM comptes WHERE identifiant = ?');
  }
  mysqli_stmt_bind_param($req, 's', $identifiant);
  mysqli_stmt_execute($req);
  $res = mysqli_stmt_get_result($req);
  $ligne = mysqli_fetch_assoc($res);
  if (!$ligne) {
    return null;
  }
  $maintenant = (int) floor(microtime(true) * 1000);
  if ($ligne['pro'] === 'abonnement' && $ligne['pro_echeance'] !== null && (int) $ligne['pro_echeance'] <= $maintenant) {
    // L'échéance se recompare DANS l'écriture : un renouvellement a pu
    // s'inscrire depuis la lecture, et ce serait lui qu'on effacerait.
    $req = mysqli_prepare($db, "UPDATE comptes SET pro = '' WHERE id = ? AND pro = 'abonnement' AND pro_echeance <= ?");
    mysqli_stmt_bind_param($req, 'ii', $ligne['id'], $maintenant);
    mysqli_stmt_execute($req);
    if (mysqli_stmt_affected_rows($req) === 0) {
      return compteDe($db, $identifiant);
    }
    $ligne['pro'] = '';
  }
  return $ligne;
}

/** La fin (ms) de l'abonnement que la base connaît, pour que l'app s'arrête à temps ; `null` sinon. */
function echeanceDe(array $compte): ?int {
  return $compte['pro'] === 'abonnement' && $compte['pro_echeance'] !== null ? (int) $compte['pro_echeance'] : null;
}

/**
 * INSCRIRE L'ABONNEMENT QU'APPLE A SIGNÉ — `comptes.pro = 'abonnement'` et
 * son échéance. Un ancien code (`pro = 'code'`) n'est jamais écrasé.
 *
 * UNE TRANSACTION, UN SEUL COMPTE : LE DERNIER. Un abonné qui passe de son
 * compte e-mail à son compte Apple garde son abonnement, et l'ancien compte
 * le perd dans le même geste. Une preuve recopiée ne fait donc jamais deux
 * abonnés à la fois.
 *
 * UNE VIEILLE PREUVE NE RACCOURCIT RIEN : un téléphone peut renvoyer celle
 * d'avant le renouvellement. Pour une même transaction d'origine, la fin la
 * plus lointaine l'emporte.
 *
 * UN REMBOURSEMENT, SI : il arrête la période qu'il vise, pas une plus
 * récente. L'échéance et la transaction restent alors inscrites, sans le Pro :
 * c'est à elles qu'on reconnaît la preuve d'avant le remboursement.
 *
 * Sans les colonnes de migration-abonnement.sql, on n'inscrit RIEN : sans
 * échéance connue, ce Pro ne s'arrêterait jamais.
 */
function inscrireAbonnement(mysqli $db, array $compte, array $preuve): bool {
  if ($preuve['transaction'] === '') {
    return false;
  }
  if ($preuve['remboursee']) {
    $req = prepareTolerant($db, "UPDATE comptes SET pro = '', pro_echeance = ? WHERE apple_transaction = ? AND pro = 'abonnement' AND pro_echeance <= ?");
    if ($req) {
      mysqli_stmt_bind_param($req, 'isi', $preuve['expiration'], $preuve['transaction'], $preuve['expiration']);
      mysqli_stmt_execute($req);
    }
    return false;
  }
  // Ce que la base sait déjà de cet abonnement, sur quelque compte qu'il soit.
  $req = prepareTolerant($db, 'SELECT pro, pro_echeance FROM comptes WHERE apple_transaction = ? AND pro_echeance >= ? ORDER BY pro_echeance DESC LIMIT 1');
  if (!$req) {
    return false;
  }
  mysqli_stmt_bind_param($req, 'si', $preuve['transaction'], $preuve['expiration']);
  mysqli_stmt_execute($req);
  $connu = mysqli_fetch_assoc(mysqli_stmt_get_result($req));
  if ($connu && $connu['pro'] === '') {
    return false;
  }
  $fin = $connu ? (int) $connu['pro_echeance'] : $preuve['expiration'];
  $req = prepareTolerant($db, "UPDATE comptes SET pro = CASE WHEN pro = 'abonnement' THEN '' ELSE pro END, pro_echeance = NULL, apple_transaction = NULL "
    . 'WHERE apple_transaction = ? AND id <> ?');
  if (!$req) {
    return false;
  }
  mysqli_stmt_bind_param($req, 'si', $preuve['transaction'], $compte['id']);
  mysqli_stmt_execute($req);
  $pro = $compte['pro'] === 'code' ? 'code' : 'abonnement';
  // Et la comparaison se refait dans l'écriture, pour deux dépôts au même instant.
  $req = mysqli_prepare(
    $db,
    'UPDATE comptes SET pro = ?, pro_echeance = ?, apple_transaction = ? '
      . 'WHERE id = ? AND (apple_transaction IS NULL OR apple_transaction <> ? OR pro_echeance IS NULL OR pro_echeance < ?)',
  );
  mysqli_stmt_bind_param($req, 'sisisi', $pro, $fin, $preuve['transaction'], $compte['id'], $preuve['transaction'], $fin);
  mysqli_stmt_execute($req);
  return true;
}

/**
 * LA PREUVE JOINTE À UN DÉPÔT — inscrite si elle tient, ignorée sinon. Elle ne
 * REFUSE jamais rien : absente, fausse, configuration vide (`APPLE_BUNDLE_ID`)
 * ou base pas migrée, le plan est déjà gardé et le reste.
 *
 * ET RIEN NE S'EN JOURNALISE, pas même l'erreur : la preuve est le reçu d'un
 * client, et un message de MySQL peut citer la valeur qu'il refuse.
 */
function noterLAbonnement(mysqli $db, array $compte, $jws): void {
  if (!is_string($jws) || $jws === '') {
    return;
  }
  try {
    $preuve = lirePreuveApple($jws, (int) floor(microtime(true) * 1000));
    // Un achat de test (Sandbox, Xcode) est signé comme un vrai, et gratuit.
    $deTest = defined('ABONNEMENTS_DE_TEST') && ABONNEMENTS_DE_TEST === true;
    if ($preuve !== null && ($deTest || $preuve['environnement'] === 'Production')) {
      inscrireAbonnement($db, $compte, $preuve);
    }
  } catch (Throwable $e) {
    // Le plan est déposé : c'est ce qu'on nous demandait.
  }
}

/** base64url → octets. */
function b64url(string $s): string {
  return (string) base64_decode(strtr($s, '-_', '+/') . str_repeat('=', (4 - strlen($s) % 4) % 4));
}

/** Les clés publiques d'Apple, gardées une journée. */
function clesApple(): array {
  $cache = sys_get_temp_dir() . '/echoplan-apple-keys.json';
  if (is_readable($cache) && time() - (int) filemtime($cache) < 86400) {
    $lu = json_decode((string) file_get_contents($cache), true);
    if (is_array($lu['keys'] ?? null)) {
      return $lu['keys'];
    }
  }
  $curl = curl_init('https://appleid.apple.com/auth/keys');
  curl_setopt_array($curl, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 6]);
  $brut = (string) curl_exec($curl);
  curl_close($curl);
  $lu = json_decode($brut, true);
  if (!is_array($lu['keys'] ?? null)) {
    return [];
  }
  @file_put_contents($cache, $brut);
  return $lu['keys'];
}

/** Une longueur DER. */
function derLongueur(int $n): string {
  if ($n < 128) {
    return chr($n);
  }
  $octets = ltrim(pack('N', $n), "\0");
  return chr(0x80 | strlen($octets)) . $octets;
}

/** Un entier DER (positif : un zéro devant si le bit de poids fort est levé). */
function derEntier(string $octets): string {
  $octets = ltrim($octets, "\0");
  if ($octets === '' || ord($octets[0]) > 127) {
    $octets = "\0" . $octets;
  }
  return "\x02" . derLongueur(strlen($octets)) . $octets;
}

/** La clé publique RSA d'une JWK (n, e), au format PEM qu'OpenSSL lit. */
function pemDeJwk(string $n, string $e): string {
  $rsa = derEntier(b64url($n)) . derEntier(b64url($e));
  $rsa = "\x30" . derLongueur(strlen($rsa)) . $rsa;
  // rsaEncryption (1.2.840.113549.1.1.1), paramètres NULL.
  $algo = "\x30\x0d\x06\x09\x2a\x86\x48\x86\xf7\x0d\x01\x01\x01\x05\x00";
  $bits = "\x03" . derLongueur(strlen($rsa) + 1) . "\x00" . $rsa;
  $spki = "\x30" . derLongueur(strlen($algo) + strlen($bits)) . $algo . $bits;
  return "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode($spki), 64, "\n") . "-----END PUBLIC KEY-----\n";
}

/**
 * LE JETON D'IDENTITÉ D'APPLE — signé RS256 par Apple, émis pour CET
 * utilisateur (`sub`), pas encore expiré ; et pour cette application, si
 * `APPLE_BUNDLE_ID` est renseigné dans la configuration. Rend sa charge
 * (l'e-mail qu'Apple atteste y est), ou null.
 */
function chargeAppleValide(string $sub, string $jwt): ?array {
  $parts = explode('.', $jwt);
  if (count($parts) !== 3) {
    return null;
  }
  $entete = json_decode(b64url($parts[0]), true);
  $charge = json_decode(b64url($parts[1]), true);
  if (!is_array($entete) || !is_array($charge) || ($entete['alg'] ?? '') !== 'RS256') {
    return null;
  }
  $cle = null;
  foreach (clesApple() as $k) {
    if (($k['kid'] ?? '') === ($entete['kid'] ?? '') && isset($k['n'], $k['e'])) {
      $cle = $k;
    }
  }
  if (!$cle) {
    return null;
  }
  $signe = openssl_verify(
    $parts[0] . '.' . $parts[1],
    b64url($parts[2]),
    pemDeJwk($cle['n'], $cle['e']),
    OPENSSL_ALGO_SHA256,
  );
  if ($signe !== 1) {
    return null;
  }
  if (($charge['iss'] ?? '') !== 'https://appleid.apple.com') {
    return null;
  }
  if ((int) ($charge['exp'] ?? 0) < time()) {
    return null;
  }
  if ((string) ($charge['sub'] ?? '') !== $sub) {
    return null;
  }
  if (defined('APPLE_BUNDLE_ID') && APPLE_BUNDLE_ID !== '' && ($charge['aud'] ?? '') !== APPLE_BUNDLE_ID) {
    return null;
  }
  return $charge;
}

/**
 * LA PREUVE DE CHAQUE MÉTHODE — `null` si elle tient, sinon la raison du
 * refus. Rien n'est créé, rien n'est délivré avant elle.
 */
function preuveRefusee(mysqli $db, string $identifiant, array $corps, ?array &$chargeApple = null): ?string {
  if (strncmp($identifiant, 'email:', 6) === 0) {
    $email = substr($identifiant, 6);
    $code = preg_replace('/\D/', '', (string) ($corps['code'] ?? ''));
    if (strlen($code) !== 6) {
      return 'Entrez le code reçu par e-mail.';
    }
    /*
      L'ESSAI SE COMPTE AVANT LA COMPARAISON, d'un seul coup — revue
      « sécurité » : lire `essais`, comparer, puis l'incrémenter laissait
      cent requêtes simultanées lire toutes « moins de cinq » et tester
      chacune un code. Une seule ligne touchée, ou pas d'essai.
    */
    $maintenant = time();
    $req = mysqli_prepare($db, 'UPDATE codes_email SET essais = essais + 1 WHERE email = ? AND essais < 5 AND expire >= ?');
    mysqli_stmt_bind_param($req, 'si', $email, $maintenant);
    mysqli_stmt_execute($req);
    $compte = mysqli_stmt_affected_rows($req);
    $req = mysqli_prepare($db, 'SELECT empreinte, expire, essais FROM codes_email WHERE email = ?');
    mysqli_stmt_bind_param($req, 's', $email);
    mysqli_stmt_execute($req);
    $ligne = mysqli_fetch_assoc(mysqli_stmt_get_result($req));
    if (!$ligne || (int) $ligne['expire'] < $maintenant) {
      return 'Ce code a expiré : demandez-en un nouveau.';
    }
    if ($compte < 1) {
      return 'Trop d’essais : demandez un nouveau code.';
    }
    if (!hash_equals((string) $ligne['empreinte'], empreinteDuCode($email, $code))) {
      return 'Code incorrect.';
    }
    // Un code ne sert qu'une fois.
    $req = mysqli_prepare($db, 'UPDATE codes_email SET expire = 0 WHERE email = ?');
    mysqli_stmt_bind_param($req, 's', $email);
    mysqli_stmt_execute($req);
    return null;
  }
  if (strncmp($identifiant, 'google:', 7) === 0) {
    // Un identifiant Google n'est fait que de chiffres : le reste ne vient pas de lui.
    if (!identiteGoogle($identifiant)) {
      return 'Connexion Google non vérifiée : recommencez.';
    }
    // La signature que auth-google.php a posée sur l'identité reçue de Google.
    $attendue = hash_hmac(
      'sha256',
      $identifiant . '|' . (string) ($corps['email'] ?? '') . '|' . (string) ($corps['prenom'] ?? ''),
      SECRET_HMAC,
    );
    return hash_equals($attendue, (string) ($corps['sig'] ?? '')) ? null : 'Connexion Google non vérifiée : recommencez.';
  }
  if (strncmp($identifiant, 'apple:', 6) === 0) {
    $chargeApple = chargeAppleValide(substr($identifiant, 6), (string) ($corps['jetonApple'] ?? ''));
    return $chargeApple !== null ? null : 'Connexion Apple non vérifiée : recommencez.';
  }
  return 'Méthode de connexion inconnue.';
}

if ($action === 'connecter') {
  $appareil = trim((string) ($corps['appareil'] ?? ''));
  if ($appareil === '' || strlen($appareil) > 191) {
    sortir(['ok' => false, 'raison' => 'Appareil manquant.']);
  }
  // LA PREUVE AVANT TOUT : aucun compte créé, aucun jeton délivré sans elle.
  $chargeApple = null;
  $refus = preuveRefusee($db, $identifiant, $corps, $chargeApple);
  if ($refus !== null) {
    sortir(['ok' => false, 'raison' => $refus]);
  }
  // L'e-mail que la preuve atteste — jamais celui que l'app déclare.
  $email = substr(emailProuve($identifiant, $corps, $chargeApple), 0, 191);

  // TOUS les comptes sont accueillis. Ce que la base retient, c'est
  // l'ESSAI DU TÉLÉPHONE : le plus grand compteur `plans` porté par cet
  // appareil, tous comptes confondus — c'est lui qui décide du popup.
  $compte = compteDe($db, $identifiant);
  if (!$compte) {
    $prenom = substr(trim((string) ($corps['prenom'] ?? '')), 0, 80);
    $req = mysqli_prepare(
      $db,
      'INSERT INTO comptes (identifiant, prenom, email) VALUES (?, ?, ?)',
    );
    mysqli_stmt_bind_param($req, 'sss', $identifiant, $prenom, $email);
    mysqli_stmt_execute($req);
    $compte = compteDe($db, $identifiant);
  } elseif ((string) ($compte['email'] ?? '') !== $email) {
    // Chaque connexion réécrit l'e-mail depuis la preuve : celui qu'un
    // ancien compte avait déclaré ne survit pas à sa prochaine connexion.
    $req = mysqli_prepare($db, 'UPDATE comptes SET email = ? WHERE id = ?');
    mysqli_stmt_bind_param($req, 'si', $email, $compte['id']);
    mysqli_stmt_execute($req);
    $compte['email'] = $email;
  }

  $req = mysqli_prepare(
    $db,
    'INSERT INTO appareils (appareil, compte_id) VALUES (?, ?) ' .
      'ON DUPLICATE KEY UPDATE compte_id = compte_id',
  );
  mysqli_stmt_bind_param($req, 'si', $appareil, $compte['id']);
  mysqli_stmt_execute($req);

  $req = mysqli_prepare(
    $db,
    'SELECT COALESCE(MAX(plans), 0) AS p FROM appareils WHERE appareil = ?',
  );
  mysqli_stmt_bind_param($req, 's', $appareil);
  mysqli_stmt_execute($req);
  $res = mysqli_stmt_get_result($req);
  $duTelephone = (int) (mysqli_fetch_assoc($res)['p'] ?? 0);

  sortir([
    'ok' => true,
    'jeton' => jeton($identifiant),
    'pro' => $compte['pro'],
    'echeance' => echeanceDe($compte),
    'plans' => max((int) $compte['plans'], $duTelephone),
    'codes' => codesInternesOuverts(),
    // L'app garde ce drapeau pour montrer, au seul administrateur, le réglage
    // du mode diagnostic. Le serveur le revérifie à chaque dépôt : c'est ici
    // un affichage, pas un droit.
    'admin' => estAdmin($compte, $identifiant),
  ]);
}

// Toutes les actions suivantes exigent le jeton.
if (!hash_equals(jeton($identifiant), (string) ($corps['jeton'] ?? ''))) {
  sortir(['ok' => false, 'raison' => 'Jeton invalide.']);
}
$compte = compteDe($db, $identifiant);
if (!$compte) {
  sortir(['ok' => false, 'raison' => 'Compte inconnu.']);
}

if ($action === 'etat') {
  sortir(['ok' => true, 'pro' => $compte['pro'], 'echeance' => echeanceDe($compte), 'plans' => (int) $compte['plans'], 'codes' => codesInternesOuverts(), 'admin' => estAdmin($compte, $identifiant)]);
}

if ($action === 'plan') {
  $req = mysqli_prepare($db, 'UPDATE comptes SET plans = plans + 1 WHERE id = ?');
  mysqli_stmt_bind_param($req, 'i', $compte['id']);
  mysqli_stmt_execute($req);
  // L'essai se consomme au TÉLÉPHONE : toutes ses lignes avancent d'un.
  $appareil = trim((string) ($corps['appareil'] ?? ''));
  if ($appareil !== '') {
    $req = mysqli_prepare(
      $db,
      'UPDATE appareils SET plans = plans + 1 WHERE appareil = ?',
    );
    mysqli_stmt_bind_param($req, 's', $appareil);
    mysqli_stmt_execute($req);
  }
  sortir(['ok' => true, 'plans' => (int) $compte['plans'] + 1]);
}

if ($action === 'code') {
  if (!codesInternesOuverts()) {
    sortir(['ok' => false, 'raison' => 'Les codes internes sont fermés.']);
  }
  $code = strtoupper(trim((string) ($corps['code'] ?? '')));
  $req = mysqli_prepare(
    $db,
    'SELECT pour_cent FROM codes_promo WHERE code = ? AND actif = 1',
  );
  mysqli_stmt_bind_param($req, 's', $code);
  mysqli_stmt_execute($req);
  $res = mysqli_stmt_get_result($req);
  $promo = mysqli_fetch_assoc($res);
  if (!$promo || (int) $promo['pour_cent'] < 100) {
    sortir(['ok' => false, 'raison' => 'Code inconnu ou partiel.']);
  }
  $req = mysqli_prepare($db, "UPDATE comptes SET pro = 'code' WHERE id = ?");
  mysqli_stmt_bind_param($req, 'i', $compte['id']);
  mysqli_stmt_execute($req);
  $req = mysqli_prepare(
    $db,
    'UPDATE codes_promo SET utilisations = utilisations + 1 WHERE code = ?',
  );
  mysqli_stmt_bind_param($req, 's', $code);
  mysqli_stmt_execute($req);
  sortir(['ok' => true, 'pro' => 'code']);
}

/*
  LES PLANS SUIVENT LE COMPTE.

  Relevé du chantier : « que les photos soient lues même s'il réinstalle
  l'application, tant qu'il est sur son compte ». Les photos vivent
  désormais dans la photothèque du téléphone, où elles survivent — mais un
  scan, lui, vit dans le stockage de l'application, et celui-là part avec
  elle. Une photo restaurée n'aurait plus de plan où se punaiser.

  Trois actions, et rien de plus : DÉPOSER un plan, LISTER ce que le compte
  garde, REPRENDRE un plan. Les images ne montent jamais ici : le plan ne
  porte que leurs identifiants dans la photothèque.

  Nécessite la table `plans` — voir migration-plans.sql.
*/
if ($action === 'deposer') {
  // L'identifiant d'un plan tient dans sa colonne (64), son nom dans la sienne (191).
  $scan = scanRecevable((string) ($corps['scan'] ?? ''));
  $contenu = (string) ($corps['contenu'] ?? '');
  $nom = nomBorne((string) ($corps['nom'] ?? ''));
  $maj = (int) ($corps['maj'] ?? 0);
  if ($scan === null || $contenu === '') {
    sortir(['ok' => false, 'raison' => 'Plan vide.']);
  }
  // Deux mégaoctets : le relevé d'un logement entier en fait moins de cent
  // kilo-octets. Au-delà, ce n'est plus un plan.
  if (strlen($contenu) > 2097152) {
    sortir(['ok' => false, 'raison' => 'Plan trop lourd.']);
  }
  // Un nombre de plans borné par compte : une boucle ne remplit pas la base.
  $req = mysqli_prepare($db, 'SELECT COUNT(*) AS n, SUM(scan = ?) AS deja FROM plans WHERE identifiant = ?');
  mysqli_stmt_bind_param($req, 'ss', $scan, $identifiant);
  mysqli_stmt_execute($req);
  $nb = mysqli_fetch_assoc(mysqli_stmt_get_result($req)) ?: ['n' => 0, 'deja' => 0];
  if ((int) $nb['n'] >= PLANS_PAR_COMPTE_MAX && (int) $nb['deja'] === 0) {
    sortir(['ok' => false, 'raison' => 'Trop de plans gardés sur ce compte.']);
  }
  /*
    DEUX TÉLÉPHONES QUI SE CROISENT. L'app compare la version en ligne avant
    d'envoyer, mais l'autre téléphone peut déposer entre sa lecture et son
    envoi. `depart` est la version qu'elle vient de lire (0 : aucune). Si ce
    n'est plus celle d'ici, on n'écrit pas : l'app gardera les deux.

    La comparaison est DANS l'écriture (`maj = ?`, `maj = maj`) : relire puis
    écrire laisserait le même trou, en plus petit. `maj = maj` ne touche à rien
    et compte zéro ligne ; `INSERT IGNORE` taisait aussi les vraies erreurs.
    Sans `depart`, une ancienne app est servie comme avant.
  */
  $depart = is_int($corps['depart'] ?? null) ? $corps['depart'] : null;
  if ($depart !== null) {
    $req = mysqli_prepare(
      $db,
      'UPDATE plans SET nom = ?, contenu = ?, maj = ? WHERE identifiant = ? AND scan = ? AND maj = ? AND maj <= ?',
    );
    mysqli_stmt_bind_param($req, 'ssissii', $nom, $contenu, $maj, $identifiant, $scan, $depart, $maj);
    mysqli_stmt_execute($req);
    if ($depart === 0 && mysqli_stmt_affected_rows($req) < 1) {
      $req = mysqli_prepare($db, 'INSERT INTO plans (identifiant, scan, nom, contenu, maj) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE maj = maj');
      mysqli_stmt_bind_param($req, 'ssssi', $identifiant, $scan, $nom, $contenu, $maj);
      mysqli_stmt_execute($req);
    }
  } else {
    /*
      UNE VERSION PLUS ANCIENNE N'ÉCRASE PAS LA PLUS RÉCENTE — revue
      « données » : un téléphone resté sur une vieille copie, ou une requête
      abandonnée qui arrive en retard, remplaçait le plan du serveur. Le
      contenu et le nom ne changent que si `maj` n'est pas plus vieux ; `maj`
      se met à jour EN DERNIER (MySQL évalue les affectations dans l'ordre :
      les IF lisent encore l'ancien).
    */
    $req = mysqli_prepare(
      $db,
      'INSERT INTO plans (identifiant, scan, nom, contenu, maj)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE nom = IF(VALUES(maj) >= maj, VALUES(nom), nom),
         contenu = IF(VALUES(maj) >= maj, VALUES(contenu), contenu),
         maj = GREATEST(maj, VALUES(maj))',
    );
    mysqli_stmt_bind_param($req, 'ssssi', $identifiant, $scan, $nom, $contenu, $maj);
    mysqli_stmt_execute($req);
  }
  /*
    A-T-ON VRAIMENT ÉCRIT ? On répondait « ok » même quand une version plus
    récente était restée. Zéro ligne changée, c'est elle, ou bien le même plan
    renvoyé à l'identique : on relit pour le savoir.
  */
  $ecrit = mysqli_stmt_affected_rows($req) > 0;
  $enLigne = $maj;
  if (!$ecrit) {
    $req = mysqli_prepare($db, 'SELECT contenu, maj FROM plans WHERE identifiant = ? AND scan = ?');
    mysqli_stmt_bind_param($req, 'ss', $identifiant, $scan);
    mysqli_stmt_execute($req);
    $la = mysqli_fetch_assoc(mysqli_stmt_get_result($req));
    $enLigne = $la ? (int) $la['maj'] : 0;
    $ecrit = $la && $enLigne === $maj && $la['contenu'] === $contenu;
  }
  // APRÈS le dépôt : quoi qu'il arrive à la preuve, il est déjà joué.
  noterLAbonnement($db, $compte, $corps['preuve'] ?? null);
  if (!$ecrit && $depart !== null) {
    sortir(['ok' => false, 'ecrit' => false, 'maj' => $enLigne, 'raison' => 'Ce plan a changé en ligne entre-temps.']);
  }
  sortir(['ok' => true, 'ecrit' => $ecrit, 'maj' => $enLigne]);
}

if ($action === 'catalogue') {
  // Le contenu ne descend PAS ici : on liste ce que le compte garde, avec
  // de quoi choisir. Un téléphone qui se reconnecte n'a pas à télécharger
  // vingt relevés pour en ouvrir un.
  $req = mysqli_prepare(
    $db,
    'SELECT scan, nom, maj, LENGTH(contenu) AS taille
     FROM plans WHERE identifiant = ? ORDER BY maj DESC',
  );
  mysqli_stmt_bind_param($req, 's', $identifiant);
  mysqli_stmt_execute($req);
  $res = mysqli_stmt_get_result($req);
  $liste = [];
  while ($ligne = mysqli_fetch_assoc($res)) {
    $liste[] = [
      'scan' => $ligne['scan'],
      'nom' => $ligne['nom'],
      'maj' => (int) $ligne['maj'],
      'taille' => (int) $ligne['taille'],
    ];
  }
  sortir(['ok' => true, 'plans' => $liste]);
}

if ($action === 'reprendre') {
  $scan = trim((string) ($corps['scan'] ?? ''));
  $req = mysqli_prepare(
    $db,
    'SELECT nom, contenu, maj FROM plans WHERE identifiant = ? AND scan = ?',
  );
  mysqli_stmt_bind_param($req, 'ss', $identifiant, $scan);
  mysqli_stmt_execute($req);
  $res = mysqli_stmt_get_result($req);
  $ligne = mysqli_fetch_assoc($res);
  if (!$ligne) {
    sortir(['ok' => false, 'raison' => 'Plan introuvable.']);
  }
  sortir([
    'ok' => true,
    'nom' => $ligne['nom'],
    'contenu' => $ligne['contenu'],
    'maj' => (int) $ligne['maj'],
  ]);
}

/*
  SUPPRIMER SON COMPTE L'EFFACE D'ICI AUSSI — ses plans d'abord, puis le
  compte (ses appareils partent avec, par la clé étrangère). La page
  Confidentialité le promettait ; le serveur n'avait pas de quoi le tenir.
*/
if ($action === 'supprimer') {
  $req = mysqli_prepare($db, 'DELETE FROM plans WHERE identifiant = ?');
  mysqli_stmt_bind_param($req, 's', $identifiant);
  mysqli_stmt_execute($req);
  $req = mysqli_prepare($db, 'DELETE FROM comptes WHERE id = ?');
  mysqli_stmt_bind_param($req, 'i', $compte['id']);
  mysqli_stmt_execute($req);
  sortir(['ok' => true]);
}

// Un plan supprimé du téléphone ne reste pas sur le serveur.
if ($action === 'retirer') {
  $scan = trim((string) ($corps['scan'] ?? ''));
  $req = mysqli_prepare($db, 'DELETE FROM plans WHERE identifiant = ? AND scan = ?');
  mysqli_stmt_bind_param($req, 'ss', $identifiant, $scan);
  mysqli_stmt_execute($req);
  sortir(['ok' => true]);
}

/*
  LIRE UN PLAN PAPIER : RETIRÉ. L'app ne le propose plus, mais une ancienne
  version, ou n'importe qui avec un compte, pouvait encore le demander, et
  chaque demande lançait des appels payants à l'IA. On répond, sans rien
  appeler ni rien compter. La phrase est dans `raison` : c'est elle que les
  anciennes versions affichent.
*/
if ($action === 'lire_plan') {
  sortir(['ok' => false, 'raison' => 'La lecture d’un plan papier n’est plus disponible.']);
}

sortir(['ok' => false, 'raison' => 'Action inconnue.']);
