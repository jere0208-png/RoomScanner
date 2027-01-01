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

## 4. Créer un appartement de zéro (01/01/2027)

Joué au banc sur c828a45, de l'écran d'accueil à la 3D, sans scan : un T2 de quatre pièces, six portes et fenêtres, quatorze
meubles, un style. Image : `croquis/creer-aujourdhui.png`. Les appuis sont comptés ; les minutes sont ESTIMÉES (5 s par appui).

| Étape | Appuis | Ce qui se passe |
|---|---|---|
| Première pièce | 4, dont 2 du premier lancement | « Dessiner », puis « Séjour » |
| Trois pièces de plus | 17 | 5 chacune : mur, « … », « Ajouter une pièce », « Choisir une pièce toute faite », la pièce |
| Quatre portes, deux fenêtres | 30 | 5 chacune : mur, « Porte, fenêtre », modèle, poser, « Garder ainsi » |
| Quatorze meubles | 52 | 3 ou 4 chacun ; 7 sont à replacer ensuite, non comptés |
| Un style partout, puis la 3D | 7 | « Décorer » marche très bien |
| **Total** | **110** | **13 écrans, une dizaine de minutes quand on connaît tout** |

Où l'on est perdu, par ordre de gêne :

1. Après la première pièce, rien à l'écran ne dit comment ajouter la deuxième. « Ajouter une pièce » est derrière « … ».
2. Sans toucher un mur d'abord, la pièce arrive détachée : trois pièces de suite se chevauchent, et un bouclier rouge s'allume.
   Mur touché, `addRoomBox` l'accole parfaitement : la bonne mécanique existe, elle est introuvable.
3. Aucune pièce n'arrive avec sa porte.
4. Une pièce posée ne s'étire plus : ses poignées n'existent que « neuve ». Glisser sa cloison fait glisser la vue.
   Il faut « Bouger », choisir un côté, taper une distance.
5. Sans pièce nommée « Cuisine », réfrigérateur, évier, plaque et meuble bas vont dans la SALLE DE BAINS si l'on vient d'y poser
   un WC (`pieceDuMeuble.ts` : aucune pièce ne convient, alors « la dernière »). Aucun gabarit « Séjour-cuisine ».
6. La table à manger se pose sur le canapé, le meuble TV au milieu du séjour, le chevet derrière la porte, loin du lit.
7. L'exemple, seul logement tout fait, s'efface au bout de 12 heures (« Autosuppression ») même décoré.

Pour comparer deux versions : « Dupliquer le plan » et aller de l'un à l'autre par « Mes plans ». « Annuler » marche partout (40 pas).

### Recompté après `tour8/creer-un-appartement` (01/01/2027, rejoué au banc)

| Parcours | Avant | Maintenant |
|---|---|---|
| De l'accueil à un T2 meublé, en 3D | 110 | **2** (4 au tout premier lancement) : « Dessiner », « T2 » |
| Quatorze meubles à la main | 52, puis 7 à replacer | 52, **aucun à replacer** |
| Le tout à la main, pièce par pièce | 110 | 110, puis 67 : voir juste dessous |

Réglés : 2 (sans mur touché, la pièce s'accole), 5, 6 et 7. Restent 1, 3 en partie (une porte déjà dans le mur sert ; rien n'est
encore percé ni vitré) et 4.

### Recompté après `tour8/une-piece` (01/01/2027, T2 monté pièce par pièce au banc)

| Étape | Avant | Maintenant |
|---|---|---|
| Première pièce, sa porte et sa fenêtre | 14 | **2** : « Dessiner », « Séjour » |
| Une pièce de plus, sa porte et sa fenêtre | 15 | **1** tiroir ouvert, **2** sinon : « Pièce », « Chambre » |
| Quatre pièces, leurs portes et leurs fenêtres | 51 | **8**, dont 2 du premier lancement et « Fermer » |
| Choisir une autre porte, juste après | 5 | **3** : « Changer la porte », le modèle, « Changer » |
| Le T2 entier, meubles et style compris | 110 | 67, dont 52 pour les meubles posés un à un |

Réglés : 1, 3 et 4.

### Trois propositions, par ordre d'effet (votées ; la première est codée, la deuxième vit dans `tour8/idees-meubles`)

1. **Un logement tout prêt** (`croquis/creer-1.png`) : Studio, T2, T3 dans la place vide en haut de « Dessiner » ; « Tracer les murs
   au doigt » et les neuf pièces restent. Le plan s'ouvre meublé, enregistré comme un vrai plan. Toucher une pièce montre ses
   poignées. De l'accueil au logement meublé : 2 appuis.
2. **Idées de meubles** (`croquis/creer-2.png`) : la page « Idées d'éclairage », pour les meubles. La tuile « Meubles » de
   « Décorer » dit « Des idées ». Trois idées et « Tel quel » ; la maquette change sur place, c'est ainsi que l'on compare.
   4 appuis par pièce. Sert aussi tous les plans scannés. Ce qui est fixe (cuisine, sanitaires) ne bouge pas.
3. **Une pièce d'un geste** (`croquis/creer-3.png`) : « Pièce » dans la barre d'Édition, à côté de « Meuble » ; touchée ou glissée,
   elle s'accroche, avec sa porte et sa fenêtre. 2 appuis, contre 15 aujourd'hui.

## Ce qui marche
Reprendre un plan depuis l'accueil : un appui. Le plan retrouvé tel qu'on l'a laissé. Annuler, présent dès le premier changement. Enregistrement sans y penser. La visite change de pièce d'un appui.

## Le banc, à réparer
Ses meubles s'appellent `obj-0` : `duReleve` les croit posés à la main. D'où un bouclier rouge « 1 à corriger » juste après le scan, que l'iPhone ne devrait pas montrer (simple information). Leur donner de vrais identifiants dans `doublures/scan-simule.js`. Tant que ce n'est pas fait, tout essai « scan puis plan » ment sur ce point.
