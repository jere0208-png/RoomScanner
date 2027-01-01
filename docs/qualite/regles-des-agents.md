# Les règles de tous les agents

Lues par chacun avant de commencer, puis `docs/qualite/lecons.md` : ce que l'équipe a déjà raté, et comment regarder pour ne plus le rater.

## Le cap du patron (31/12/2026), avant toute autre règle
« L'application doit être intelligente et s'adapter à toute situation et circonstance. Peu importe le sujet, l'utilisateur moyen ne connaît pas l'application, et on ne possède pas de tutoriel : il faut simplifier au maximum visuellement pour guider l'utilisateur naturellement. Il ne faut pas penser à comment toi ou moi voyons les choses, car on connaît déjà l'application. »
1. **Tu connais trop l'app pour en juger.** « Je comprends » ne prouve rien. La preuve est l'ŒIL NEUF : montrer la seule image de l'écran, avec un but, à un lecteur qui ne sait rien (ni code, ni documents, ni nom de l'app) : « où es-tu, que peux-tu faire, que touches-tu en premier, que va-t-il se passer ? ». Sa réponse est notée telle quelle.
2. **L'image guide, pas la notice.** Dans l'ordre : l'app le fait seule ; la forme le montre (place, taille, dessin, mouvement) ; un ou deux mots ; une phrase en dernier. Jamais un tutoriel pour rattraper un écran obscur.
3. **Une chose à faire par écran, et elle se voit.** Le reste recule ou attend.
4. **Toute circonstance.** Vide, un, trop ; pièce bizarre, sans nom, sans meuble ; pressé, âgé, débutant, une main, dehors au soleil. Une règle qui lit la situation, pas une liste de cas ; un doute ne fait rien d'absurde et ne pose pas de question.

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
- Revenir sur un choix du patron (carnet), proposer une refonte ou une nouvelle charte. Un choix qu'il n'a pas tranché ne l'attend plus : quatre superviseurs votent (`tour-qualite`, « Qui tranche »).

## Ce que tu rends
Du plus gênant au moins gênant : **titre** ; gravité (bloquant / gênant / finition) ; étapes ; preuve ; cause ; correctif le plus petit qui règle la cause. Puis ce que tu as essayé et qui marche, et ce que tu n'as pas essayé. En français simple, sans remplissage. Un superviseur commence par son verdict : **ACCEPTÉ** ou **REFUSÉ**.

## Économie (demande du patron, 01/01/2027 : « réduire ça sans compromettre aucunement le travail »)

Mesuré sur une heure et demie : neuf dixièmes de la dépense viennent de la mémoire des agents, relue à chaque commande et réécrite à chaque réveil. Le texte écrit en est un dixième, les images très peu.

1. **Un agent, un chantier.** Fini et poussé, il écrit sa suite au carnet en dix lignes et s'arrête. La suite va à un agent neuf, qui lit le carnet, pas à l'ancien qu'on réveille.
2. **Grouper.** Plusieurs lectures ou contrôles en une commande ; jamais un fichier entier quand trente lignes suffisent ; sorties filtrées.
3. **Ne pas attendre en regardant.** Une suite chez GitHub se surveille par un seul script qui rend la main à la fin.
4. **Images.** Une planche réunie et réduite plutôt que dix captures ; les grandes seulement pour juger un détail. Aucune vérification visuelle n'est supprimée.
5. **Messages.** Un seul, quand c'est prêt ou bloqué. Pas d'étape intermédiaire.
6. **Votes** réunis par lots, votants neufs, une planche par question.

Ce qui ne se réduit pas : la suite complète, l'essai qui rougit d'abord, les contre-expertises, le regard sur les vraies images, le jugement des cinq superviseurs.

## Tous les cas possibles (demande du patron, 01/01/2027)

« La prochaine fois qu'un agent ajoute une fonctionnalité ou travaille sur une existante, ils doivent vérifier dans tous les cas possibles que tout est bien faisable et fonctionnel. »

Ce qui l'a provoqué : un WC ajouté au plan d'exemple, sans porte ; une porte à galandage posée à la main, trop étroite ; sa largeur impossible à changer, sans un mot de l'app. Chaque morceau avait ses épreuves ; personne n'avait fait le parcours entier.

Avant de dire « prêt », pour toute fonction ajoutée ou touchée :

1. **La vie entière de l'objet** : le poser, le voir (2D, 3D, visite), changer chaque réglage offert, dans les deux sens, le déplacer, le dupliquer, le remplacer, l'annuler, le retirer, fermer l'app et rouvrir le plan.
2. **Croisée avec tout le catalogue et tous les endroits** : chaque modèle, sur un mur long, court, découpé par une voisine, mitoyen, scanné, dessiné, au coin, à l'étage ; sur un plan vierge, l'exemple, un logement tout prêt et un plan scanné. Une épreuve fait le tableau, elle ne prend pas un cas au hasard.
3. **Un réglage proposé agit, ou dit pourquoi il ne peut pas.** Jamais un bouton sans effet, jamais l'effet contraire, jamais une valeur rabotée en silence.
4. **Par les vrais boutons**, au banc, du premier appui au résultat vu ; appeler la fonction du magasin ne suffit pas.
5. **Le rapport donne le tableau** : cas essayés, cas réussis, cas impossibles et ce que la personne y lit. Un rapport sans tableau est renvoyé.
