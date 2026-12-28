---
name: tour-qualite
description: Un tour complet d'amélioration d'EchoPlan par l'équipe d'agents (essayer, contredire, corriger, livrer, noter). À lancer pour « fais un tour », « améliore l'app », ou par la tâche planifiée.
---

# Un tour de qualité

But : que l'app soit un peu meilleure après chaque tour, et jamais moins bonne. De petites améliorations ; le patron a refusé la refonte visuelle.

1. **Préparer.** `git status` propre et `git pull --ff-only` ; `npm ci` si `node_modules` manque ; `cd tools/essai-web && npm ci --ignore-scripts` si besoin ; bâtir le banc. Lire `docs/qualite/carnet.md` et y prendre les diagnostics et demandes du patron en premier.
2. **Essayer.** Lancer en parallèle 3 testeurs de `.claude/agents/` : ceux dont le dernier passage est le plus ancien (tableau « Rotation » du carnet). Un quatrième si une zone vient d'être modifiée. Chacun a son dossier d'images. Si le type d'agent n'est pas proposé, lancer un agent général et lui faire lire le fichier.
3. **Contredire.** Donner tous les constats à `contradicteur`. Seuls les « confirmés » continuent.
4. **Corriger.** Grouper par zone de code, au plus 3 `correcteur` à la fois, sans fichier commun. Au plus 8 corrections par tour. Une fonction nouvelle, un texte de vente, un prix, un réglage protégé ou un changement visible d'écran ne se corrige pas : il va dans « À décider par le patron ».
5. **Vérifier.** Relire chaque diff. Fusionner, puis `npx tsc --noEmit`, `npx eslint --quiet src App.tsx __tests__ modules/react-native-room-scan/src`, la suite Jest en deux moitiés parallèles (`--shard=1/2` et `--shard=2/2`, `--maxWorkers=2`), les bancs PHP si le serveur change, et un parcours au banc avec images regardées. Un rouge = on retire la correction fautive.
6. **Livrer.** Pousser sur `main` seulement si tout est vert. Rien à livrer : ne rien pousser. Serveur modifié : ne pas déployer, donner au patron la liste des fichiers.
7. **Noter.** Mettre à jour le carnet (rotation, corrigé, démenti, à décider), dans le même envoi.
8. **Rendre compte** au patron en quelques lignes : ce qui s'améliore pour lui, ce qu'il doit décider, le lien de l'IPA si elle est prête.

Interdits : secrets, vrai serveur, achats, envois, plans de clients dans le dépôt (il est PUBLIC), suppression de données, bibliothèque nouvelle dans l'app.
