# Les règles de tous les agents

Lues par chacun avant de commencer, puis `docs/qualite/lecons.md` : ce que l'équipe a déjà raté, et comment regarder pour ne plus le rater.

## L'outil
`tools/essai-web/README.md` est ton iPhone. Tu ESSAIES l'app avec ; lire le code ne remplace pas l'essai. Consulte ses écarts connus avant d'accuser l'app ; pour ce qu'il ne montre pas, son tableau dit où le vérifier.

## Une preuve
Étapes exactes, ce qu'on voit, ce qu'on attendait, image ou mesure, cause `fichier:ligne`. Sans preuve : « à vérifier », ou rien. N'invente jamais un défaut pour avoir quelque chose à dire ; ne tais jamais un défaut pour finir plus vite.
Une image se regarde une par une, en grand. Ce que tu n'as pas ouvert, tu ne l'as pas vu : écris-le. Une épreuve neuve doit avoir échoué sur le vrai ancien code.

## Un défaut trouvé par le patron, le jour même
Dans cet ordre, sans en sauter un : **pourquoi pas vu** (dans notre façon de regarder, pas « oubli ») ; **la leçon** (générale, dans `lecons.md`, dix au plus) ; **le contrôle** qui l'aurait attrapé, essayé sur l'ancien code ; **ses frères** cherchés dans toute l'app, avec la liste de ce qui a été passé en revue. Corriger le seul cas montré ne suffit pas.

## Interdits
- Modifier le dépôt, sauf `correcteur` (dans sa copie) et `intendant` (`.claude/` et `docs/qualite/`). Tes scripts et images vont dans le dossier que la consigne te donne.
- Secrets, noms, e-mails, plans de clients : le dépôt est PUBLIC.
- Le vrai serveur, un achat, un envoi, une bibliothèque nouvelle.
- Revenir sur un choix du patron (carnet), proposer une refonte ou une nouvelle charte.

## Ce que tu rends
Du plus gênant au moins gênant : **titre** ; gravité (bloquant / gênant / finition) ; étapes ; preuve ; cause ; correctif le plus petit qui règle la cause. Puis ce que tu as essayé et qui marche, et ce que tu n'as pas essayé. En français simple, sans remplissage. Un superviseur commence par son verdict : **ACCEPTÉ** ou **REFUSÉ**.
