# Les questions de fin de scan : la fiche à coder

Écrite par `specialiste-ux` le 31/12/2026, AVANT le code. Croquis : `croquis/questions-scan.png` (scènes dessinées, jamais une vraie photo ici).
La crainte du patron : « on ne sait pas précisément de quelle porte il s'agit, ou de quelle fenêtre ».

## La règle, en une phrase
**On montre l'élément, on ne le décrit pas** : sa vraie photo, sa place allumée sur le plan, et le repère que l'on dirait à voix haute (« au-dessus de l'évier »). Les trois ensemble, toujours. Si un seul manque, les deux autres suffisent.

## 1. Les deux pages, et pas une de plus

### Page A : UN élément (croquis 1 et 4)
De haut en bas : ‹, la barre d'avancée, « Passer » ; **son mur** (358 × 216), l'élément encadré ; le titre ; à droite du titre, **le petit plan** (84 × 56) ; la ligne de repère ; quatre images à toucher ; le bouton.

- **Le petit plan n'est PAS sur la photo** : il finissait par cacher l'élément ou toucher son cadre. À droite du titre, il a toujours la même place.
- **Toucher le petit plan ou la photo les échange** : le plan passe en grand, la photo en petit. C'est le recours unique contre une photo ratée que l'app n'aurait pas repérée.
- **Rien n'est coché d'avance.** L'app pose la question parce qu'elle doute ; une case déjà cochée fait valider son erreur d'un appui. Le bouton « Continuer » n'apparaît qu'après un choix.
- « Continuer » devient « Voir mon plan » à la dernière page.

### Page B : PLUSIEURS éléments semblables (croquis 2 et 3)
En haut **le plan du niveau** avec des ronds **1, 2, 3** ; dessous, **une carte par élément** : sa photo, le même numéro, son repère. On touche les cartes de ceux qui en ont un.

- Le numéro fait le lien, comme dans Plans d'Apple. Il règle « gauche ou droite selon d'où l'on regarde » : plus personne n'a à le savoir.
- Toucher un rond du plan coche la même carte.
- **Pas de liste de noms sous la photo** : elle répétait la photo, et obligeait à relier un mot à une image.
- **Pas de ligne « Aucune »** : elle contredisait les cases cochées. Le bouton le dit : rien de coché, « Aucune n'en a » (blanc) ; une case ou plus, « Continuer » (bleu). Les deux ne peuvent plus se contredire.
- Deux cartes : photos hautes (176). Trois et plus : 112, deux par rangée, sous le nom de leur pièce dès qu'il y a deux pièces.

### Quand A, quand B
- Coffre : B dès que la pièce a **deux fenêtres ou plus**, même si une seule est en doute. On y met TOUTES les fenêtres de cette pièce : « laquelle ? » ne se pose plus, et le coffre que le scan a manqué se rattrape au même endroit. A seulement si la fenêtre est seule dans sa pièce, et seule en doute au niveau.
- Passage : B dès deux passages en doute. A pour un seul.
- Placard : toujours A, un par page (quatre réponses possibles, pas oui ou non).

## 2. Les mots exacts

| Page | Titre | Dessous | Réponses |
|---|---|---|---|
| Coffre, A | Qu'y a-t-il au-dessus de cette fenêtre ? | repère | Coffre de volet · Rideau ou store · Rien · Pas une fenêtre |
| Coffre, B | Quelles fenêtres ont un coffre de volet roulant ? | La boîte au-dessus, où le volet s'enroule. | cartes ; « Aucune n'en a » |
| Placard, A | Quelles portes a ce placard ? | repère | Deux panneaux · Trois panneaux · Avec miroir · Portes battantes |
| Placard suivant | Et celui-ci ? | repère | les mêmes |
| Passage, A | Y a-t-il une porte ici ? | Entre le séjour et la cuisine | Coulissante · Deux battants · Baie vitrée · Sans porte |
| Passage, B | Quels passages ont une porte ? | Touchez-les. | cartes ; « Aucun n'en a » |

Porte-fenêtre ou baie : « cette baie vitrée » à la place de « cette fenêtre », « Pas une baie vitrée » en quatrième. En B, si le lot mêle les deux : « Quelles fenêtres… ».

Ce que chaque réponse FAIT :
- Coffre de volet : `repondreAuCoffre(o, true)` ; sans mesure (fenêtre non lue), `COFFRE_H`. Rideau, Rien, carte laissée vide : `coffreRefuse`.
- « Pas une fenêtre » (un miroir, une télé, un tableau) : la fenêtre part du plan, le mur redevient plein.
- « Poutre » du premier croquis est retirée : l'app ne sait pas en dessiner une au-dessus d'une fenêtre. On ne propose pas ce que le plan ne montrera pas.
- « Avec miroir » garde le nombre de panneaux déduit de la largeur (`panneaux`, `miroir`, travail de `tour7/menuiseries`).
- Passage coché en B : porte double dès 1,20 m, porte simple en dessous.

### La ligne de repère
`Pièce · repère`. Un seul repère, le premier qui marche :
1. **un meuble dessous ou devant** (la moitié de la largeur en commun, à moins de 60 cm du mur) : « au-dessus de l'évier », « derrière le canapé », « au-dessus du lit ». Dans l'ordre : évier, cuisson, baignoire, WC, lit, canapé, bureau ou table, télé ;
2. **la porte du même mur** : « à droite de la porte ». Vu de la pièce, face au mur, comme sur la photo ;
3. **la taille**, si elle dépasse sa voisine d'un quart : « la plus grande » ;
4. **en face de la porte**, si la pièce n'a qu'une porte et que son mur est en face ;
5. rien : seulement la largeur, « 1,20 m de large ».

Jamais « mur du fond » (de quel point de vue ?), jamais nord ou sud, jamais « fenêtre 2 » sans son image. « Gauche » et « droite » seuls ne servent jamais à désigner : il y a toujours l'image et le plan. Deux cartes d'une même page n'ont jamais le même texte : au besoin on ajoute la largeur, sinon la carte reste sans texte sous sa photo.

### Le nom de la pièce
Celui qui est écrit sur le plan : on vient de le lire à la page d'avant. S'il a un jumeau (« Chambre », « Chambre 2 ») ou s'il est générique (« Pièce 3 »), on ajoute la surface : « Chambre 2, 10 m² ». Sans nom : « Pièce de 12 m² ».

## 3. L'image du mur

**Le cadre** : trait bleu 2,6, liseré blanc de 5 dessous, et tout le reste voilé d'un quart de noir. Il se voit donc sur un mur bleu, dans le noir, et par un daltonien. Marge de 6 cm autour de l'élément ; pour un coffre, il englobe la fenêtre ET 40 cm au-dessus.
**Le cadrage** : toute la hauteur du mur ; en largeur, l'élément au centre et son voisin le plus proche. Un mur trop long n'est JAMAIS réduit pour tenir : on en montre la bonne part, le plan dit le reste. Un mur plus étroit que l'image : fond uni `murClair`. Pas de flou étiré sur les côtés : on y voyait des formes qui n'existent pas.

| La photo | Ce qu'on fait |
|---|---|
| nette, l'élément entier dedans | la photo |
| sombre | éclaircie à l'affichage (deux crans au plus). Trop noire quand même : le dessin |
| encombrée (vêtements, cartons) | la photo : c'est SON désordre, il reconnaît d'un coup d'œil |
| floue, élément coupé, mur caché, absente, plan ouvert sur un autre appareil | **le dessin du mur** (croquis 4) |

**Le dessin du mur** : trait gris sur fond clair, l'élément encadré de bleu, et ses voisins : portes et fenêtres nommées, meubles en silhouette (`wallFurniture` les donne déjà). Il ne doit pas ressembler à une photo. Aucun mot d'excuse à l'écran.

**Ce que le natif doit ajouter** à chaque photo (sans quoi l'app ne peut pas trier) : `vu` (la part du mur réellement dans l'image, `x0 x1 y0 y1`), `lumiere` (moyenne, de 0 à 1), `file` (le filé en pixels : vitesse × pose). Seuils de départ, À RÉGLER par `specialiste-lidar` sur de vrais relevés : dessin si l'élément encadré sort de `vu`, si `lumiere` < 0,08, si `file` > 6. **Champs absents : le dessin en grand, la photo en petit** à la place du plan ; on n'affiche pas en grand ce qu'on n'a pas pu juger.
Mémoire : on charge les photos de la page en cours et de la suivante, réduites à la taille affichée. Les photos restent sur l'iPhone.

## 4. Quand ne PAS demander
- La réponse ne changerait rien à ce que le plan dessine.
- Déjà répondu, refusé, ou réglé à la main ; même après un nouveau scan (`coffreRefuse`, retouches).
- L'élément est sur un mur ou dans une pièce qui ne se ferme pas.
- Le coffre n'est qu'une « avancée » non reconnue (`DOUTES` de `coffreLidar`) et aucune autre fenêtre de la pièce n'est en doute.
- « Refaire le scan » a été choisi. Plan de l'exemple, plan dessiné à la main, plan importé.

**En doute** : une fenêtre avec `coffrePropose` ; une façade `placard` dont ni `panneaux` ni `miroir` n'ont été choisis ; un passage libre de 1,20 m et plus entre deux pièces relevées. Un passage plus étroit n'ouvre pas la question, mais il apparaît en B si elle est posée.

**Trois pages au plus**, quel que soit le logement. L'ordre : passages (ils changent le plan), placards, du plus large au plus étroit, puis coffres (toujours une seule page, elle garde sa place). Avec quatre placards, on en demande un ou deux ; les autres gardent le dessin d'office. La barre a autant de traits que de pages ; une seule page : pas de barre.

**« Passer »** : cette page seulement, sans rien enregistrer, et la suivante arrive. Le plan garde ce que l'app avait mis. Sur la dernière, le plan s'ouvre. Pas de « Tout passer » : trois appuis au plus.
**« Je ne sais pas »** : c'est « Passer ». Pas de cinquième image.

## 5. La place dans le parcours
Scan → « Votre plan est prêt » (`fin-1`) → **« Continuer avec ce plan »** → les questions → le plan.

Les questions viennent APRÈS la page de fin : on ne répond pas à trois questions sur un scan qu'on va refaire, et l'on a déjà vu les pièces et leurs noms. La page de fin ne change pas : ni pastille, ni compte de questions.
- « Il manque des murs » (`fin-3`) et « Continuer avec ce plan » : questions pour les seules pièces fermées. Aucune : le plan, tout de suite.
- ‹ sur la première page : retour à la page de fin, réponses gardées. ‹ ensuite : la page d'avant, son choix encore coché.
- Aucun doute : la page de fin mène droit au plan. Rien ne dit « aucune question ».
- Le plan est enregistré AVANT les questions. Chaque « Continuer » enregistre sa réponse aussitôt.
- Toutes les réponses font UN SEUL pas d'annulation, « Réponses au scan ».
- **La bulle « Coffre de volet au-dessus de cette fenêtre ? » du plan (`tour7/coffre-question`) est remplacée.** On garde `coffrePropose`, `coffreRefuse`, `repondreAuCoffre`, et l'élément entouré sur le plan ; on retire `demanderLesCoffres` et les deux boutons de la bulle. Une question ne se pose qu'à un endroit.

## 6. Changer d'avis plus tard
1. **Le geste normal** : toucher l'élément sur le plan ; sa barre le fait déjà (« Modèle », « Coffre », « Volets de la fenêtre », « Retirer »). Rien à apprendre.
2. **Une fois, la toute première** : en arrivant sur le plan, message court « Une erreur ? Touchez la porte ou la fenêtre. »
3. **Des pages passées ou jamais vues** : une ligne dans le menu ⋯ du plan, « Questions du scan », avec leur nombre. Elle rouvre les mêmes pages, et disparaît quand il n'en reste plus.
4. **App fermée au milieu** : à la réouverture on arrive sur le plan, jamais sur une question. Une seule fois, message « Il reste 2 questions sur ce scan », bouton « Répondre ». Ensuite, la ligne du menu suffit.

## 7. Tous les cas

| Cas | Ce qu'on voit |
|---|---|
| Un élément en doute | page A |
| Deux fenêtres, même mur, un seul volet | page B, cartes 1 et 2 rangées de gauche à droite comme on les voit face au mur ; sur chaque photo la boîte se voit, ou non |
| Deux fenêtres, deux pièces, une en doute dans chacune | page B, les fenêtres des deux pièces, sous le nom de chaque pièce |
| Trois à six | page B, qui défile ; le plan défile avec elle, le bouton reste |
| Dix en doute | page B, les seules fenêtres EN DOUTE (sans leurs voisines) ; douze cartes au plus |
| Fenêtres trop proches (dessins des ronds) | les ronds s'écartent le long du mur, jamais l'un sur l'autre |
| Deux fenêtres identiques sans meuble ni porte autour | numéros et plan ; repère : la largeur, ou rien |
| L'une au-dessus de l'autre, ou d'angle | deux cartes ; le repère dit « en haut », « en bas » ; en angle, deux murs, donc deux photos |
| Mur vu en bas du plan (gauche et droite retournées) | les numéros suivent la photo ; sur le plan, le 1 est alors à droite. C'est juste, et rien ne le contredit : aucun texte ne dit « gauche » |
| Pièces non nommées, ou de même nom | surface ajoutée ; la pièce est teintée sur le plan |
| Porte ou passage entre deux pièces | UNE question. La face qui a une bonne photo. Repère : « Entre le séjour et la chambre ». Une pièce sans nom : « Entre le séjour et une pièce de 9 m² » |
| Placard | toujours vu du côté où il s'ouvre |
| Fenêtre vue du dehors (balcon scanné) | la photo du dedans ; sinon le dessin |
| Sans photo, ou photo mauvaise | le dessin du mur (croquis 4) |
| Un étage ajouté | questions de cet étage seulement ; le plan montré est le sien ; repère précédé de « Étage 1 · » |
| Pièce ajoutée à un plan | questions des seuls éléments nouveaux |
| Même passage scanné deux fois | la réponse déjà donnée tient |
| Il ne sait pas | « Passer » |
| Il se trompe de carte | il touche l'autre : A remplace, B décoche |
| Il s'aperçoit après de l'erreur | ‹, ou l'élément sur le plan, même le lendemain |
| L'app se ferme, un appel arrive | réponses déjà données gardées ; voir 6.4 |
| Il touche « Aucune n'en a » trop vite | ‹ ; et « Coffre » reste dans la barre de la fenêtre |
| Écran 375 × 667 | photo ou plan : 150 de haut ; le reste défile, bouton fixe |
| Textes à 200 % | une carte par rangée, titres jusqu'à quatre lignes, le petit plan passe sous le titre, tout défile ; seuls les ronds gardent leur taille (chiffre plafonné) |
| Daltonisme | jamais la couleur seule : coche dans le rond, trait plus épais, chiffre, voile autour |
| Mode sombre | le plan et le dessin suivent le thème, la photo non |
| VoiceOver | titre d'abord : « Question 1 sur 2. Quelles fenêtres ont un coffre de volet roulant ? ». Carte : « Fenêtre 1, séjour, au-dessus de l'évier, 1,20 mètre, case à cocher, non cochée ». Photo : « Photo du mur, fenêtre encadrée au-dessus de l'évier ». Le grand plan est muet : ses ronds répètent les cartes |
| Réduire les animations | fondu à la place du glissement entre les pages |

## 8. Ce que le banc doit prouver
1. Deux fenêtres sur un mur, une en doute : une page, deux cartes, numéros du plan et des cartes identiques.
2. Rien de coché : « Aucune n'en a » ; un appui sur une carte : « Continuer ». Jamais les deux à la fois.
3. Dix doutes de trois natures : trois pages.
4. Tuer l'app à la deuxième page : le plan s'ouvre, la première réponse y est, un seul message.
5. « Annuler » sur le plan défait toutes les réponses d'un coup.
6. Mur en bas du plan : le numéro 1 est la fenêtre de gauche de la photo, à droite sur le plan.
7. Un deuxième passage ne repose aucune question répondue.
Avec 0, 1, 2, 6 et 10 éléments ; clair, sombre, 375 × 667, 200 %.

## 9. Ce qui diffère des croquis acceptés (à dire au patron)
Rien n'est coché d'avance ; « Poutre » laisse la place à « Pas une fenêtre » ; les questions suivent la page de fin au lieu de la précéder ; la réponse « Où ? » se donne sur des cartes numérotées, pas dans une liste.
