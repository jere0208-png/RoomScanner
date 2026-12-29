---
name: tour-qualite
description: L'amélioration continue d'EchoPlan par l'équipe d'agents (reprendre, essayer, contredire, corriger, livrer, noter, recommencer). À lancer pour « fais un tour », « améliore l'app », ou par la relance horaire.
---

# Un tour de qualité, puis le suivant

But : que l'app soit un peu meilleure après chaque tour, et jamais moins bonne.

**La ligne du patron** : simple à utiliser et à comprendre ; pas surchargée ; elle aide l'utilisateur dans SA logique et s'adapte à lui, pour lui plaire de plus en plus. De petites améliorations : il a refusé la refonte visuelle. Le 29/12/2026 il a demandé d'ALLÉGER l'app et de la rendre plus LUDIQUE (devis et pose pendant le scan retirés) : chaque tour cherche d'abord ce qui peut partir ; retirer une fonction entière reste sa décision. À valeur égale, on préfère enlever, raccourcir ou mieux placer plutôt qu'ajouter.

## 0. Reprendre

Le crédit s'épuise, le conteneur disparaît : on repart de ce qui est écrit, jamais de zéro.

1. Des agents travaillent encore ? Ne rien lancer.
2. `git fetch origin`, lire « Tour en cours » dans `docs/qualite/carnet.md` (sur `origin/tour/en-cours` si cette branche est en avance sur `main`), puis les branches `origin/tour/*`.
3. Reprendre à l'étape inscrite. Un agent coupé en route se relance avec sa consigne et ce qu'il avait déjà commité.
4. Rien en cours : ouvrir le tour suivant.

**Mettre à l'abri** à chaque étape finie : l'état du tour dans le carnet, un commit, `git push origin HEAD:refs/heads/tour/en-cours` ; les branches des correcteurs sur `tour/<lot>`. Ces branches ne lancent aucune compilation. GitHub refuse à la session d'effacer une branche : ne pas insister, laisser les anciennes en place. Une branche `tour/<lot>` dont le contenu est sur `main`, ou que le carnet ne cite plus, est finie.

## Un tour

1. **Préparer.** `npm ci` si `node_modules` manque ; `cd tools/essai-web && npm ci --ignore-scripts` si besoin ; bâtir le banc. Prendre en premier les diagnostics et demandes du patron.
2. **Essayer.** Un tour complet passe TOUS les testeurs de `.claude/agents/` (le `designer`, lui, relit les changements à l'étape 5), par vagues de 3 ou 4, le plus ancien passage d'abord (tableau « Rotation »). Chaque vague va au bout (étapes 3 à 7) avant la suivante. Chacun a son dossier d'images. Si le type d'agent n'est pas proposé, lancer un agent général et lui faire lire le fichier. D'un tour à l'autre, changer de logement, de but et de réglages : refaire le même parcours ne trouve plus rien.
3. **Contredire.** Donner les constats à `contradicteur`. Seuls les « confirmés » continuent.
4. **Corriger.** Grouper par fichiers, au plus 3 ou 4 `correcteur` à la fois, sans fichier commun, chacun dans sa copie hors du dépôt (`git worktree add`, `cp -al node_modules`).
5. **Vérifier.** Relire chaque diff. Tout changement VISIBLE passe devant `designer`, images à l'appui, et ses ajustements s'appliquent avant de livrer. Réunir, puis `npx tsc --noEmit`, `npx eslint --quiet src App.tsx __tests__ modules/react-native-room-scan/src`, la suite Jest en deux moitiés parallèles (`--shard=1/2` et `--shard=2/2`, `--maxWorkers=2`), les bancs PHP si le serveur change, et un parcours au banc avec images regardées. Un rouge = on retire la correction fautive.
6. **Livrer.** Pousser sur `main` seulement si tout est vert, une fois par vague. Attendre l'IPA. Serveur modifié : ne pas déployer, donner au patron la liste des fichiers.
7. **Noter.** Carnet : rotation, corrigé, démenti, à décider, état du tour.
8. **Rendre compte** au patron en quelques lignes : ce qui s'améliore pour lui, ce qu'il doit décider, le lien de l'IPA. Puis tour suivant.

## Ce qui attend le patron

Une fonction nouvelle, un texte de vente, un prix, un réglage protégé, un changement qui se voit dans toute l'app : dans « À décider par le patron », avec une question à laquelle on répond par oui ou non. Le reste continue sans l'attendre.

Un tour qui ne trouve rien ne s'invente pas du travail : il livre zéro correction et le dit.

Interdits : secrets, vrai serveur, achats, envois, plans de clients dans le dépôt (il est PUBLIC), suppression de données, bibliothèque nouvelle dans l'app.
