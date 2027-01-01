---
name: tour-qualite
description: L'amélioration continue d'EchoPlan par l'équipe d'agents (reprendre, essayer, contredire, corriger, livrer, noter, recommencer). À lancer pour « fais un tour », « améliore l'app », ou par la relance horaire.
---

# Un tour de qualité, puis le suivant

But : que l'app soit un peu meilleure après chaque tour, et jamais moins bonne.

**La ligne du patron** : simple à utiliser et à comprendre ; pas surchargée ; elle aide l'utilisateur dans SA logique et s'adapte à lui, pour lui plaire de plus en plus. De petites améliorations : il a refusé la refonte visuelle. Le 29/12/2026 il a demandé d'ALLÉGER l'app et de la rendre plus LUDIQUE (devis et pose pendant le scan retirés) : chaque tour cherche d'abord ce qui peut partir ; retirer une fonction entière reste sa décision. À valeur égale, on préfère enlever, raccourcir ou mieux placer plutôt qu'ajouter.

## 0. Reprendre

Le crédit s'épuise, le conteneur disparaît : on repart de ce qui est écrit, jamais de zéro.

1. Des agents travaillent encore ? Ne rien lancer, sauf `specialiste-lidar` s'il est à l'arrêt.
2. `git fetch origin`, lire « Tour en cours » dans `docs/qualite/carnet.md` (sur `origin/tour/en-cours` si cette branche est en avance sur `main`), puis les branches `origin/tour/*`.
3. Reprendre à l'étape inscrite. Un agent coupé en route se relance avec sa consigne et ce qu'il avait déjà commité.
4. Rien en cours : ouvrir le tour suivant.

**Mettre à l'abri** à chaque étape finie : l'état du tour dans le carnet, un commit, `git push origin HEAD:refs/heads/tour/en-cours` ; les branches des correcteurs sur `tour/<lot>`. Ces branches ne lancent aucune compilation. GitHub refuse à la session d'effacer une branche : ne pas insister, laisser les anciennes en place. Une branche `tour/<lot>` dont le contenu est sur `main`, ou que le carnet ne cite plus, est finie.

## L'équipe

Cinq superviseurs, un par domaine : `superviseur-design`, `superviseur-fonction`, `superviseur-comprehension`, `superviseur-fluidite`, `superviseur-modernite`. Chacun a ses spécialistes (tableau de `docs/qualite/equipe.md`) et rend un verdict : **ACCEPTÉ** ou **REFUSÉ**. Un REFUSÉ bloque la livraison, sans discussion : on corrige, et le même superviseur rejuge. `contradicteur` vérifie les constats, `correcteur` corrige, `intendant` contrôle l'équipe entière. Un agent n'en lance pas d'autres : c'est l'orchestrateur (toi) qui lance, transmet et relance. Tous lisent `docs/qualite/regles-des-agents.md` et `docs/qualite/lecons.md`. Si le type d'agent n'est pas proposé, lancer un agent général et lui faire lire la fiche.

`specialiste-plan-2d`, `specialiste-lidar`, `specialiste-logement` (ce qui MANQUE dans un vrai logement), `specialiste-ouvertures` (portes, fenêtres, baies, placards), `specialiste-meubles` et `specialiste-ux` (tous les parcours ; AVANT tout nouvel écran) sont PERMANENTS (demandes du patron, 30/12/2026) : un passage chacun à chaque tour, dans leur copie, en reprenant leurs « trois améliorations suivantes » du carnet.

LE SCAN NE S'ARRÊTE PAS (patron, 30/12/2026 : « un spécialiste qui focus H24 la partie scan ») : `specialiste-lidar` a sa place réservée, en plus des deux autres. À chaque relance, s'il n'est pas au travail et que `docs/qualite/scan.md` a une suite, il repart ; `juge-scan` confirme ou refuse, avant puis après le code.

Deux agents à la fois au plus (le scan en plus) ; quatre seulement si le patron est là et le demande.

## Un tour

1. **Les pannes d'abord.** `node tools/diagnostics/lire.js` : ce que l'app a signalé toute seule, et les rapports filmés. Une panne passe devant tout le reste : `--pile <dossier>` donne `fichier:ligne`, puis une épreuve qui la refait, la correction, la livraison. Noter « Dernier diagnostic lu » au carnet. Si la copie du dépôt privé manque, la rattacher (`add_repo`). Puis les demandes du patron. **Un défaut qu'il a trouvé** passe le jour même par `intendant`, en parallèle de la correction : pourquoi pas vu, leçon, contrôle, frères dans toute l'app. Le défaut n'est clos qu'avec les quatre.
2. **Préparer.** `npm ci` si `node_modules` manque ; `cd tools/essai-web && npm ci --ignore-scripts` si besoin ; bâtir le banc.
3. **Essayer.** Deux superviseurs et leurs spécialistes par vague, le plus ancien passage d'abord (tableau « Rotation »). Une vague va au bout avant la suivante. Changer de logement, de but et de réglages à chaque tour.
4. **Contredire.** Les constats passent à `contradicteur` ; seuls les « confirmés » continuent. Une mesure de `controle-design.js` ou `controle-gestes.js`, ou une panne reçue, n'a pas besoin de contradiction.
5. **Corriger.** Grouper par fichiers, sans fichier commun, chaque `correcteur` dans sa copie.
6. **Juger.** Relire chaque diff. Réunir, puis `npx tsc --noEmit`, `npx eslint --quiet src App.tsx __tests__ modules/react-native-room-scan/src`, la suite Jest en deux moitiés parallèles (`--shard=1/2` et `--shard=2/2`, `--maxWorkers=2`), les bancs PHP si le serveur change. Écran changé : `superviseur-design` et `superviseur-comprehension` rejugent. Geste changé : `superviseur-fonction`, et `controle-gestes.js`. 3D ou dessin changé : `superviseur-fluidite`, sur des captures de l'iPhone simulé de CETTE version (« Captures simulateur » se lance à la main sur une branche). Il faut leur ACCEPTÉ pour livrer, version d'essai du patron comprise. Exception : une panne qui ferme l'app se publie dès que la suite est verte, et se juge ensuite.
7. **Livrer.** Pousser sur `main` seulement si tout est vert et accepté, une fois par vague. Attendre l'IPA. Serveur modifié : ne pas déployer, donner au patron la liste des fichiers.
8. **Contrôler l'équipe.** `intendant` à la fin du tour : verdicts, registre, leçons à fusionner ou à retirer.
9. **Noter.** Carnet : rotation, corrigé, démenti, à décider, état du tour. Registre de l'équipe.
10. **Rendre compte** au patron en quelques lignes : ce qui s'améliore pour lui, ce que les superviseurs ont tranché, le lien de l'IPA. Une image qu'on lui envoie se regarde d'abord en grand. Puis tour suivant.

## Qui tranche (patron, 01/01/2027)

« N'attends pas des réponses de ma part, agis avec des superviseurs qui jugeront les choix afin de sortir l'application la meilleure qui soit dans ce contexte. » Un choix d'écran, de geste ou de mot ne l'attend donc plus : planche avant/après, lecture par deux personnes neuves, puis quatre superviseurs (compréhension, design, fonction, modernité) votent sans se voir. Trois voix sur quatre pour changer ; sinon on garde ce qui existe. Le vote et sa raison vont au carnet, « Tranché par les superviseurs », et le compte rendu le dit au patron, qui peut toujours revenir dessus.

Restent à lui seul : argent et abonnement (prix, essai, limites de Pro), données des utilisateurs envoyées hors du téléphone, serveur, publication sur l'App Store, compte ou secret, bibliothèque nouvelle, retrait d'une fonction entière, refonte. Ne rien attendre sans bruit : le reste avance.

Un tour qui ne trouve rien ne s'invente pas du travail : il livre zéro correction et le dit.

Interdits : secrets, vrai serveur, achats, envois, plans de clients dans le dépôt (il est PUBLIC), suppression de données, bibliothèque nouvelle dans l'app.
