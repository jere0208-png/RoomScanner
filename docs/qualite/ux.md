# Les parcours de l'app

Tenu par `specialiste-ux`. Une étape non essayée est écrite « pas essayée ». **La question de tête : combien d'écrans et d'appuis avant ce que l'utilisateur est venu chercher ?**
Passage du 31/12/2026, au banc, sur la réunion 7420dae, relevé simulé `t2`.

| Parcours | Venu chercher | Aujourd'hui | Possible |
|---|---|---|---|
| Premier scan | son plan | 5 écrans, 5 appuis, dont 3 avant la caméra | 3 écrans, 3 appuis |
| Changer une porte | la porte changée | 7 appuis (8 par « Mes plans ») | 5 |
| Meubler puis visiter | se voir chez soi | 5 appuis et un glissé, puis 2 pour visiter | 3 et un glissé, puis 1 |

## 1. Premier scan, jusqu'au plan partagé
Connexion → « Essayer sans compte » → « À quoi va vous servir EchoPlan ? » → accueil → « Scanner » → scan → « Terminer » → fin de scan → plan. Puis partage → « Image du plan ».

1. **Trois écrans avant la caméra.** L'app dit « Scannez un logement » ; on trouve une page de connexion où la porte sans compte est en bas (un vrai bouton depuis le 31/12), puis une question de métier. La question peut ne pas exister : « Mesurer et meubler » d'office, l'électricité se choisit dans le profil (elle y est déjà). Un écran et un appui de moins. **Au patron** (écran connu). La connexion d'abord, ou l'accueil d'abord : **au patron**.
2. **« WC, 7,19 m² ».** Une salle d'eau où seuls les toilettes sont reconnus s'appelle WC (`votesFor`, `furniture.ts:131`). Au-delà de 3 m², dire « Salle d'eau ». Rien à demander. À voir avec les règles électriques, qui lisent ce nom.
3. **« Pièce 5 » est l'entrée** : la porte du logement y donne, et elle dessert les autres. L'app sait déjà reconnaître une porte d'entrée (`menuiseries.ts`) : qu'elle nomme la pièce.
4. Fin de scan : un écran, un appui. Celui que le patron a accepté ; rien à y ajouter (voir `questions-scan.md`).

Pas essayé : l'autorisation de la caméra, la fenêtre de partage d'iOS, l'image elle-même (vide au banc).

## 2. Retrouver un plan et y changer une porte
Accueil → « Reprendre » (ou « Mes plans » → le plan) → « Édition » → la porte → « Modèle » → un modèle → « Changer » → « Terminer ». Image : `croquis/parcours-porte.png`.

1. **On touche la porte : rien.** Hors Édition, porte, fenêtre et meuble ne répondent pas et ne disent rien (appuis de 150 ms, sept endroits) ; le NOM d'une pièce, lui, ouvre un menu. On croit l'app sourde. C'est le frère de la cote muette, déjà au carnet. Le plus simple : toucher un élément l'ouvre, Édition comprise ; deux appuis de moins (« Édition », et « Terminer » si l'on referme). Au minimum, un message. **Au patron**, avec la question de la cote. Risque : un choix par erreur en déplaçant le plan.
2. **Changer pour « Porte d'entrée » ne se voit pas.** Même dessin en 2D, même « 0,89 × 2,05 m, porte » dans la barre. La barre doit dire le modèle : « Porte d'entrée ».
3. **« Ses cotes ne changent pas », puis « 90 × 215 » sous chaque image.** Deux phrases qui se contredisent. Pour CHANGER de modèle, retirer les tailles ; les garder pour ajouter.
4. **La cible est le trait du mur, pas l'arc.** À 6 points du mur, la porte est choisie ; à 14, dans l'arc qu'on voit, rien. L'arc devrait répondre aussi, après les meubles.
5. « Sens d'ouverture » est derrière la flèche, or le scan ne le connaît pas : c'est ce qu'on corrige le plus. Ordre proposé : Modèle, Sens, Charnière, Largeur. **Au patron** (places connues).

## 3. Meubler, puis visiter
« Meubler » → une famille → un meuble → la pièce → glisser au mur → « Terminer » → « Visiter ». Image : `croquis/parcours-meuble.png`.

1. **Le catalogue oublie où l'on était.** Un meuble bas de cuisine posé, encore choisi ; « Meuble » : retour aux lits. Dix éléments de cuisine, dix fois la famille à retoucher. Le carnet dit que la famille suit le meuble choisi : le code ne le fait qu'en « Remplacer » (`ResultScreen.tsx:8985`). Prendre le meuble choisi, sinon la dernière famille.
2. **Le meuble bas arrive au milieu du séjour**, contre la table, et garde son orientation quand on le glisse contre un mur : son dos regarde ailleurs. Les meubles hauts se posent déjà dos au mur (`MEUBLES_MURAUX`, `catalogue.ts`). Même règle pour les meubles bas, l'évier, la cuisson, l'armoire, le lit, le canapé.
3. **« Où poser ? » à chaque meuble** : déjà au carnet. Le chiffre en plus : dix appuis sur dix meubles.
4. **« Terminer » avant « Visiter »** : la visite n'existe pas en Édition. La montrer là aussi : un appui de moins.
5. Dans la visite, la cinquième pièce est coupée net sous les autres (finition). « Terminer » ramène bien au plan.

## Ce qui marche
Reprendre un plan depuis l'accueil : un appui. Le plan retrouvé tel qu'on l'a laissé. Annuler, présent dès le premier changement. Enregistrement sans y penser. La visite change de pièce d'un appui.

## Le banc, à réparer
Ses meubles s'appellent `obj-0` : `duReleve` les croit posés à la main. D'où un bouclier rouge « 1 à corriger » juste après le scan, que l'iPhone ne devrait pas montrer (simple information). Leur donner de vrais identifiants dans `doublures/scan-simule.js`. Tant que ce n'est pas fait, tout essai « scan puis plan » ment sur ce point.
