# Carnet de qualité

Tenu par les agents (voir `.claude/skills/tour-qualite`). Une ligne par sujet. Dépôt public : ni nom, ni secret, ni plan de client.

## Priorités du patron, 01/01/2027 à midi (passent devant le reste)

« Concentre-toi un peu moins sur la visite, qui est fonctionnelle. Le plus important pour le moment est la facilité de compréhension de l'utilisateur, l'intelligence générale de l'application pour faciliter toutes les démarches, et le réalisme du 3D. Maximiser toutes les éventualités possibles, comme fournir différents meubles, télé, etc. L'utilisateur doit pouvoir s'amuser en créant lui-même facilement un appartement complet et en le décorant à sa guise, avec beaucoup de variété, comme un jeu de décoration. Un exemple parmi tant d'autres, à trouver : créer des étagères et voir le rendu en temps réel sur un mur en 3D, avec les cotes qui s'affichent en temps réel, pour un placement parfait. »

**02/01/2027, vers midi, passe devant :** « la porte a galandage est à revoir, la porte du wc rajouté a du mal a bien se placer, et il y a plusieurs portions de murs au lieu d'avoir un seul mur, sur la partie liée a la piece jointe. Il faut un vrai systeme intelligent qui s'adapte intelligemment en fonction de ce que l'on fait, peu importe le sujet. On va au plus logique en offrant la possibilité de modifier facilement à sa guise. »
Ce que cela veut dire, partout : l'app fait d'elle-même le plus logique ; un refus n'est permis que si RIEN de logique n'est possible, et il propose alors ce qui marche ; ce que l'app a choisi se change en un geste ; un choix de la personne n'est jamais défait par l'app.

**02/01/2027, 13 h :** « pourquoi le plan d'exemple ne possede pas les couleurs en 2D pour differencier les pieces ? fais en sorte que le plan d'exemple ne soit pas supprimable ». Cause : en mode Électricité, `fillOf` (FloorplanEditor) peint tout en blanc. Remplace la décision d'audit « pas sur le plan de l'électricien ». Branche `tour8/exemple-couleurs`.
Puis, 13 h 10, il change le second point : « Dans dessiner fais en sorte qu'on puisse generer le plan d'exemple, et enleve le fait qu'on puisse pas le supprimer de nos plan. ca parait plus logique » : l'exemple se crée depuis « Dessiner », et c'est un plan ordinaire, supprimable.

- Poser au mur en 3D, cotes en direct : agent du passage 3D (le gel restant de la visite attend).
- Variété du catalogue : agent des meubles. Cuisine relevée : agent du réalisme.

### Poser sans refus (branche `tour8/poser-sans-refus`, 02/01/2027)

- PRINCIPE : on prend la place ou la taille la plus logique, on le dit d'un mot, un seul « Annuler » ; jamais une question, jamais un appui muet.
- TABLEAU : plein, la rangée s'ajoute seule ; au-delà des rangées vendues, le coffret passe à 18 modules (`placeAuTableau`, `existant.ts`).
- DEUX APPAREILS L'UN SUR L'AUTRE : même hauteur, une plaque (quatre postes au plus) ; sinon la place libre la plus proche (`sansSuperposer.ts`, `rangerLAppareil`).
- « RÉPÉTER » : jusqu'au bout du mur, sans resserrer la série, puis « Mur plein à 60 cm d'écart. » Deux prises seules et éloignées ne font pas une série.
- HORS DES MURS : lampe et meuble rentrent dans la pièce la plus proche (`lacher.ts`). TROP GRAND : la taille de la même famille qui tient, de préférence celle qui laisse la porte s'ouvrir (`taillesPlusPetites.ts`) ; « Changer » rouvre le catalogue.
- PLUS DE PLACE : prise du contrôle derrière un canapé, lien vers l'interrupteur de la pièce, cadre décalé d'une porte neuve, copie dans la pièce voisine.
- « DÉCORER » : le meuble au sol se choisit, le sol mène à ses revêtements (`meubleSousLeDoigt`, `solSousLeDoigt`).
- ÉPREUVES : `tableaupleinsagrandit`, `appareilssuperposes`, `repeterjusquaubout`, `horsdesmurs`, `decorerappuijuste`, `posequandmeme`.
- RESTE : sous l'appui d'une fenêtre, une prise ne se glisse pas et ne se répète pas (`masonryRuns` compte toute la colonne comme un vide) ; « Normes auto » dit encore « Aucune place libre » quand tous les murs sont pris ; n° 25 et 26 (« Décaler la table »).

### Variété du catalogue : où l'on en est, et la suite (01/01/2027, branche `tour8/variete`)

- PRÊTS : télés (43 à 85 pouces ; mur, pied, bras, façon cadre ; barre de son) et étagères réglables (`modelesReglables3d.ts`), choisies dans « Décorer » > Meubles. Tout réglage passe par `reglagesDuMeuble.ts` et `reglerMeuble` : une ligne par choix.
- DESSINÉS ET AU CATALOGUE, à faire juger sur l'iPhone avant « prêt » : 6 canapés, 7 fauteuils, 10 chaises et bancs, 5 lits, 10 tables, 6 bureaux, 6 tapis, 5 rideaux et stores, 5 miroirs, un mur de cadres, 7 plantes et pampas.
- Palmier, monstera, pampas : 7 à 10 cm de vide dans leur caisse. Tapis à arches : motif peu lisible de loin. « Marbre » : sans veines.
- Voilage : opaque (le verre de SceneKit le rendrait invisible) ; chercher une étoffe à jour.
- Sans choix de matière encore : méridiennes de jardin, tables ovale et extensible, commodes, buffets, armoires, bureaux droits.
- Petits objets à poser : livres, bougies, coussins, plaids, corbeilles, jeux, enceintes, vaisselle ; les poser SUR un meuble demande un aimant au plateau.
- Lampes à poser et lampadaires : un seul modèle chacun ; commodes, buffets, meubles TV et bibliothèques : une seule forme par article.
- ALLÉGÉ (branche `tour8/catalogue-leger`, 01/01) : le catalogue demande 101 lots de dessin au lieu de 155 ; aucun article ni réglage ôté. Trois moyens, à garder pour tout article neuf :
  - `tonDe` (`src/geometry/teintes.ts`) : une teinte plus sombre ou plus claire d'une teinte déjà là part dans le même lot, son jour porté par le sommet. Les trois verts ne font plus qu'un lot. Avant une teinte neuve, chercher un ton. À vérifier sur l'iPhone : les tons dans l'export en réalité augmentée (couleur par sommet).
  - `partsGarnies` (`modelesReglables3d.ts`) : les planches se partagent un budget ; une planche de plus retire des objets, n'en déplace aucun. À sept planches, deux ou trois objets par planche.
  - Un anneau réduit à un point, un triangle sans surface ne partent plus (4 % du catalogue, rien à voir à l'œil).
- Bornes tenues par `catalogueleger` : 120 lots pour tout le catalogue, 11 par article, 2 100 triangles (lits et canapés 3 000), 3 000 pour toute étagère réglée, 50 lots pour un séjour plein.
- GAIN SUIVANT, FAIT le 01/01/2027 : un seul maillage porte l'ombre de tous les meubles, 237 → 61 dessins mesurés (voir « Suite du réalisme 3D »).
- Derniers choix : une rangée en tête du catalogue (`derniersMeubles.ts`), clés seulement ; garder aussi la matière serait mieux.
- Épreuve à tenir : `reglagesdumeuble` (caisse, budget, chaque choix change l'image).
- Créer un appartement complet de zéro : agent UX. Idées à voter : veille.
- Le scan continue : mur seul, recalage.

### Finir un appartement : ce qui manquait (branche `tour8/dix-manques`, 02/01/2027)

- SEIZE ARTICLES, 12 à 418 triangles, 1 à 4 lots : `modelesFinitions3d.ts` (un registre, `MODELES_FINITIONS`). Le T3 de la visite est identique à l'octet.
- LA TÊTE DE LIT ET LA CRÉDENCE N'ENTRENT PAS EN PLUS : posées dans une pièce qui a un lit ou une cuisine, elles deviennent un choix du meuble (`Tete`, `Credence`), à sa largeur, et le suivent. Seules sur un mur sinon (`aHabiller`, `compagnons.ts`).
- LA SALLE D'EAU SE TIENT : rideau à la largeur du bain, paroi sur son bord, tapis devant ; bouger le bain les emmène (`sesCompagnons`). Un seul « Annuler ».
- ET SE RASSOIT (`tour8/compagnons-justes`, 02/01/2027) : la douche garnie se pose comme nue (ses compagnons ne sont ni des voisins ni des murs pour elle), puis chacun s'assoit du bon côté ; un mur, une porte ou un meuble le fait changer de côté, la place revenue il y retourne (mémoire de séance) ; sans place, il reste au moins mauvais endroit et un mot le dit. Retirée, elle les emmène ; remplacée par autre chose qu'un bain, aussi. Le rideau pend au-dessus du tapis : il ne compte pas comme un meuble qui prend sa place. Épreuve à tenir : `compagnonsjustes` (`GRAINES=800` en local).
- UNE COTE CHOISIE À LA MAIN RESTE : couchage, style de tête, modèle, nombre de planches ne la changent plus. La télé, elle, suit sa diagonale.
- LA TABLE SE MET à autant de couverts qu'elle en tient, autour de ce qui y est déjà ; coussins sur le canapé ou le lit, plaid au bout.
- PLACARD : il s'ouvre sur toute sa largeur (`portesDuPlacard`), ne mure pas une porte, et on ne passe pas par lui. Sur un mur montré du doigt, il peut encore prendre une porte.
- Un symbole neuf se trace au rapport largeur sur profondeur : le plan compte en pixels, le PDF en mètres (épreuve dans `dixmanques`).
- FAIT (`tour8/design-net-2`) : la crédence, d'office ou choisie, se voit aussi face au mur et au PDF (`credenceDeFace`, mêmes panneaux que la 3D au centimètre).
- RESTE : sans angle libre, l'étagère d'angle va contre un mur ; un plaid jeté, en drapé, demanderait une nappe.

## Le 3D de chaque élément (`tour8/design-3d`, 01/01/2027)

Demande du patron : « un réalisme accru et un meilleur rendu, sans perdre trop de fluidité […] un vrai rendu pour se projeter ». L'outil : `node tools/rendu3d/banc.js --sortie /dossier articles` (planche des articles, triangles et lots) ou `… logements t3,t2,studio,exemple` (à hauteur d'œil, jour et soir). Il suit les règles de `RoomScanVisite.swift` ; le dernier mot reste au banc natif (`essai/design-3d`, jamais réunie).

Gains communs, sans un triangle ni un dessin de plus : bois à ramage et planches inégales (le veinage reste, choix du 30/12) ; miroirs, verres noirs, laques et métaux qui reflètent la pièce (`pieceVue`) ; un dehors avec arbres, haies et horizon ; étoffes que le jour traverse (matière `voile`) ; l'ombre au sol suit un meuble en L et ne se noircit plus sous des pieds fins (`assiseDe`, `enEquerre`).

Triangles des meubles et appareils, avant puis après : visite de l'exemple 45 268, 40 532 ; du T3 49 679, 44 040 ; du studio 28 497, 25 178. Les modèles repris coûtent un peu plus ; l'appareillage électrique a tout rendu (une prise : 444, 244, sans différence visible). Suite possible : les six plafonniers du T3 coûtent 5 592 à eux seuls.

Articles repris (note avant, après) : rideaux et voilage 1, 4 ; miroirs 1, 3 ; hotte inclinée 1, 4 ; tapis uni et jute 2, 3 ; plantes et olivier 2, 3 à 4 ; four, colonne de four et micro-ondes 2, 3 à 4 ; lits enfant, superposé et escamotable 2, 4 ; tables de marbre 2, 4 ; canapés et fauteuil 3, 4 ; commodes 3, 3.

Deuxième lot (`tour8/design-3d-2`, 01/01/2027). Le banc voit maintenant chaque article `--vues pres,loin,soir,maquette,vignette`. Gains communs : l'ombre au sol fond au lieu de s'arrêter net, suit un canapé courbe ou en U, s'arrondit et s'étale sous ce qui pend (`ombreDe`, `empriseAuSol`) ; le chrome renvoie la pièce par bandes, clair dessus, sombre dessous (`sommet`) ; le chrome renvoie la pièce par bandes (`sommet`) ; quatre outils neufs, `couronne` (feuillage sans trou, deux triangles la feuille), `feu`, `vetement` et `abatJour` (`feuillages3d`, `flammes3d`, `linges3d`).

Notes avant, après (deuxième lot) : olivier 2, 4 ; fauteuil du séjour 2, 4 ; chaise 3, 4 ; fauteuil de bureau 3, 4 ; bureau 3, 4 ; lit 4, 4 ; armoires 3, 3,5 ; dressing 3, 4 ; portant 2, 4 ; lampe de chevet et lampadaire 2, 3 ; lampe de bureau 2, 3,5 ; lave-linge, sèche-linge 3, 4 ; mezzanine 2, 3 ; gigogne, banquette-lit 2, 3,5 ; store bateau 2, 3,5 ; radiateur vertical 2, 4, horizontal 2, 3 ; monstera, cactus, plante suspendue 2, 4 ; cheminée 2, 3 ; poêles 2, 4 ; lavabo, lave-mains 3, 4 ; panier à linge 2, 3,5 ; cumulus 2, 3 ; parasol 2, 3,5 ; jardinière, potager 2, 4 ; aquarium 2, 3,5 ; grand vase 2, 4 ; réfrigérateur 3, 3 ; meubles hauts 3, 3 ; voiture 2, 2,5. Les douze objets posés : 4, sauf serviettes et petite plante (3, 4) et enceinte 3.

Triangles des meubles et appareils, avant puis après : visite du T3 44 040, 43 269 (lots 50, 49) ; du studio 25 178, 25 178 (47, 46) ; de l'exemple 40 532, 41 042 (52, 51). Les six plafonniers du T3 : 5 592, 3 468.

Troisième lot (`tour8/design-3d-3`, 02/01/2027). Gains communs : les caisses de rangement ont leur cadre et leurs façades en retrait (`caisseEncadree`), leurs niches s'assombrissent vers le fond (`niche`) ; le réfrigérateur a des portes d'acier bombées qui balaient le reflet de la pièce, une caisse peinte plus sombre, un joint, des barres noires (`porteAcier`).

Notes avant, après (troisième lot) : réfrigérateur, américain 3, 4 ; table-top, congélateur 3, 3,5 ; armoire coulissante 3, 4 ; meuble TV 3, 4 ; vitrine, meuble haut vitré 3, 4 ; commodes, chevet, buffet 3, 3,5 ; cave à vin 2, 3,5 ; cheminée 2,5, 3,5 ; portemanteau 2,5, 4 ; console 3, 3,5 ; chaise de métal 2,5, 4 ; pouf 3, 3,5 ; voiture 2,5, 3,5. Gain faible : table haute, casiers, meubles hauts pleins, méridienne, fauteuil à oreilles (3,5, 3,5). Essayé puis rendu, le gain ne se voyait pas : coutures du convertible, du modulable, du relax. Laissés tels quels : lits, TV, bibliothèque, tables gigognes, chaises coque et pliante, tabourets, fauteuil suspendu, plantes, bain d'huile, ballon, bac à laver, coffre, vestiaire, imprimante, chaudière, poubelle, piscine, abri.

Triangles et lots, avant puis après : catalogue entier 182 450, 182 036 (lots 1 120, 1 110) ; visite du T3 43 269, 43 154 (49, 47) ; du studio 25 178, 24 939 (46, 44) ; de l'exemple 41 042, 40 977 (51, 50). Seul le portemanteau gagne un lot (le manteau), rendu ailleurs.

LE VERRE ET LA SALLE D'EAU (`tour8/verre`, 02/01/2027), jugés au banc natif (`essai/verre`, jamais réunie). `nuanceurVerreTeinte` a trois parts, aucune texture lue, aucun dessin de plus : il retient un peu de la clarté de derrière sans en ajouter (pas de brume sur un mur foncé) ; il renvoie un ciel neutre, sans sol ni croisée, juste avec ou sans fenêtre (5 % de face, tout de biais) ; sa tranche est verte. La tranche n'est pas une teinte de plus : c'est `TRANCHE` (`tonDe` du verre), reconnue par le nuanceur, posée par `vitre` ; tout verre neuf passe par `vitre`. La première formule (le sol de bois de `pieceVue` dans une douche) est écartée. `VERRE` du banc web porte les mêmes nombres, en visite et en maquette : `verrejuste` le vérifie.
Avec lui : colonne à douchette et flexible (`colonneDeDouche`), receveur à pans et grille ou caniveau, barre de maintien au lieu du cadre, chants polis au lieu des montants de chrome qui scintillaient, serviette dans le blanc du radiateur, faïence blanc chaud à cinq tons voisins (la crédence de cuisine ne change pas), miroir au sol neutre, sa fenêtre a un cadre et un dehors pâle. Cas à revoir d'un coup : `banc.js logements eau` (quatre pièces, jour, soir, maquette).
Quatrième lot (`tour8/design-3d-4`, 02/01/2027).
- LE SOIR se cuit dans l'image du jour (`jour_soir`, constantes `NUIT_*`, RoomScanJour.m) : reste bleuté, zone de chaque lampe, dehors de nuit ; la maquette du soir passe par la même image (ni lampe de SceneKit, ni carte d'ombre). La visite n'a pas de bouton (interdit du patron) : elle prend le soir si « Décorer » est resté sur la lune, et rend le jour en se fermant.
- LE MIROIR renvoie sa pièce (`jour_salles` : quinze nombres par pièce ; `laVraiePiece`, Swift, et `VRAIE_PIECE`, banc : on les change ensemble) : murs, sol, plafond, trois vraies baies, quatre lampes ; pas les meubles. Sans pièce connue, un reflet neutre.
- LE CARREAU luit (`LUISANT`, +2 sur le rouge d'un triangle du bâti, `nuanceurEmail`) : un dessin de plus par pièce carrelée, ses joints restent mats. La crédence assortie prend la matière du sol (`credenceAssortie`), en 3D comme face au mur.
- VERRE : plateau de dix millimètres (`VERRE_DE_TABLE`), tablette de huit, réglable de six à douze. CHEMINÉE peu profonde dans sa cote. ÉTAGÈRE D'ANGLE : sans angle libre, au flanc d'un meuble haut ; sans meuble haut non plus, elle reste contre un mur.
- BANC NATIF D'ABORD (`essai/design-3d-4`, jamais réunie ; images sur `captures-design4`) : lui seul a montré des vitres grises la nuit (le voile clair du verre, `leSoir` le change), un fil noir autour des fenêtres (`lampesALaBaie` éclaire leur tableau) et une guirlande d'ombres sous un rail de douche (un métal de moins de trois centimètres n'arrête plus une lampe, `FRANC`).
- Le moins vrai du T3 meublé par les Idées, repris : les fenêtres, un aplat blanc (`moulure`, joints dans les sommets) ; les feuilles en étiquette ; la frange du tapis en peigne ; l'abat-jour cerné de noir.
- Triangles et lots, avant puis après : visite du T3 44 608, 44 405 (47, 45) ; du studio 25 734, 25 850 (44, 42). Cuisson du jour et du soir au même temps que l'ancien jour.
Cinquième lot (`tour8/design-3d-5`, 02/01/2027).
- LA CRÉDENCE d'office s'accorde à la façade (`credenceDOffice`) : carreaux clairs, ou panneau uni sous une façade foncée ; « Assortie au sol » reste un choix.
- LE MIROIR montre les meubles de sa pièce. D'abord une seule image suivie pas à pas : déchirée, refusée. Depuis, chaque meuble a la sienne, lissée, dans sa boîte (`emprisesDesReflets`, `jour_reflet`), et un relief lissé s'il est plein ; `lesMeublesVus` (Swift) et `MEUBLES_VUS` (banc), mêmes nombres (`lesoir`). Environ 25 ms par miroir au banc, un cœur chacun. Huit meubles, six miroirs au plus ; ni triangle ni lot. Omis : ce dont le milieu est à moins de 45 cm de la glace, les portes ouvertes ; les fenêtres viennent de `laVraiePiece`, jamais deux fois. Le sol et les murs y sont d'une seule teinte.
- LE FILET SOMBRE sous les fenêtres en maquette du soir : elle n'envoyait pas ses baies, leur tableau passait pour l'intérieur d'une cloison. Elle les envoie éteintes (`baiesEteintes`, demi-hauteur négative) : rien de plus à cuire.
- TABLEAUX en lavis (`oeuvre`, `Atelier.lavis`, dégradés par la part de jour, sans lot de plus), passe-partout, photo noir et blanc. FEUILLE pliée, au bord rond ; au cœur, en éventail depuis la tige. PLAIDS en plis. CHAISE COQUE aux coins ronds.
- Le moins vrai des logements tout prêts, repris : le fauteuil taillé à pans, les franges du tapis en scie, le dossier de chaise à pans coupés (`galette` répartit ses points à pente égale).
- Repris ailleurs : bouche d'aération, détecteur de fumée et pots ont moins de côtés. Triangles et lots, avant puis après : visite du T3 44 405, 44 806 (45, 45) ; studio 25 850, 26 144 (42, 42) ; exemple 42 383, 42 538 (48, 48). Le T3 meublé par les Idées, lui, était déjà à 50 423 : 51 851 (54, 54).

Reste à faire : le sol d'un miroir est uni, sans lames ; le T3 meublé par les Idées dépasse 45 000 triangles.

À savoir avant d'y revenir : le banc web dessinait le verre des douches en bleu, l'iPhone jamais ; un tissu « avec du grain » a été demandé puis écarté, le choix du patron du 30/12 (tissus sans trame) reste ; les points gris près des fenêtres ne sont qu'au banc.

## Ligne du patron

- Garder l'app telle qu'elle est ; de petites améliorations, pas de refonte (28/12/2026 : trois directions visuelles refusées).
- L'app doit être simple à utiliser et à comprendre, pas surchargée, aider l'utilisateur dans sa logique et s'adapter à lui intelligemment (28/12/2026).
- Amélioration continue : reprendre là où le crédit a coupé, et enchaîner les tours complets (28/12/2026).
- Alléger l'app et la rendre plus ludique (29/12/2026) : supprimer le DEVIS (écran, magasin, gammes, prix, pastille, PDF) et la pose d'appareils électriques PENDANT le scan. La liste du matériel, la liste d'achats et le mode électricité restent.
- Ne jamais se mettre en pause (31/12/2026, remplace « finir en douceur ») : pousser sa branche à chaque étape pour que rien ne se perde si la session est coupée.
- Priorité : scan, plan 2D, maquette 3D.
- Réglages à ne pas toucher : voir `docs/reprise-contexte.md`.
- Équipe intransigeante (30/12/2026) : un superviseur par domaine, un agent qui veille à l'équipe, chaque page et chaque fenêtre épurée, une trame de design commune (`trame-design.md`).
- Les bugs se signalent tout seuls (30/12/2026) : on les lit et on les corrige sans que le patron ait à les envoyer. Dernier diagnostic lu : 2026-10-18_20-42-05
- Prise du réfrigérateur DERRIÈRE lui, jamais en crédence (31/12/2026) : « personne ne branche sa prise de frigo en crédence ». Une prise se place comme on s'en sert vraiment. Ne plus reposer la question.
- « Visiter » est le seul mot pour la visite 3D, à l'accueil comme sur le plan (30/12/2026). Ne plus reposer la question.
- Le veinage discret du bois sur les meubles RESTE (30/12/2026) : il remplace la consigne « enlève les textures sur les meubles » pour le bois seulement ; les tissus restent sans trame. Ne plus reposer la question.

## Tour en cours

### Où reprendre (02/01/2027, 07 h UTC)
- **Dernière version envoyée au patron** : 657518d, exécution 53223535870, artefact 18436987289 (vérification verte, superviseur fonction d'accord ; superviseur design REFUSE pour la publication : lumière à travers la façade, pastille sous la croix, noms coupés au mur, cote qui perce un mur). Publiée sur main : 6317dcd.
- **`tour8/ensemble` a en plus** : troisième lot 3D, salle d'eau et verre, scan pièce par pièce (jugé, réserve sur le placard), création de logement, seize articles et tuiles Placard et Balcon, documents exportés, compagnons (rideau, paroi, tapis, tête de lit, crédence), noms entiers, votes 76 à 87.
- **3e64ae1 REFUSÉ** par compréhension (tuiles Balcon et Placard mal collées), design (nom coupé), fonction (compagnons). Corrigé sauf les tuiles : `tour8/tuiles-justes`, avec facadealignee et piecesenfoncees encore rouges.
- **Au travail** : `tour8/tuiles-justes` ; juge du scan sur `tour8/scan-placard` (à réunir s'il accepte).
- **Ensuite** : rejuger par les cinq superviseurs, donner le lien ; baignoire mise à la place d'une douche qui mord le WC de 7 cm ; « + Meuble sur mesure » énorme aux gros caractères ; faïence qui ne luit pas ; miroir qui montre une fenêtre absente ; soir trop proche du jour.
- **Avant main** : suite verte et les cinq superviseurs d'accord sur le MÊME état.
- **Votes 54 à 87 tranchés** ; 76 à 87 codés ou inchangés.
- **Votes 77 à 87 livrés** : voir « Huit choix votés » plus bas.
- **À voter** : 2 cm de trop après « Cotes » ; meuble qui s'écarte d'une porte ; copie d'une douche garnie ; tapis de bain écarté ; longueur totale d'un mur coupé en deux.
- **À faire** : « Hauteur » sur un mur plein ; lâcher d'un coin et ouverture du catalogue (vitesse) ; yeux neufs.
- **Réservé au patron** : joindre le plan d'avant réparation aux diagnostics ? (rien de plus n'est envoyé en attendant) ; compte, prix, essai gratuit, serveur, publication.
- **LA NORME NE S'IMPOSE PLUS APRÈS UN SCAN** (demande du patron, 31/12) : un scan ne pose aucune prise, ne compte aucun manque et ne demande rien. Ne pas y revenir. `RETOURS_LUS` (tracer, coulissants) reste éteint. `COFFRES_LUS` : `poser` est RALLUMÉ le 02/01/2027, sur le premier relevé d'un vrai iPhone, pour la boîte lue devant le mur (`coffreDuMur`) ; `parLaBaie` et `parLaCarte` restent éteints. Ne pas éteindre `poser` sans rejouer `coffrevrai` : c'est le coffre du patron, demandé trois fois (scan.md, « Le coffre de la chambre »).
- Ne jamais réunir : `essai/*`, `captures-*`, `sauvegarde/*`, `*-temoin*`, `tour8/contre-eclairage`, `tour/lidar-mesures`, `tour/lidar-essais`, `tour/lidar-bancs`, `tour/refend-epais`, `tour/doublage`, `tour8/candidate`, `tour8/cuisine-vraie-2`, `tour8/mur-doute`, `tour8/recalage`, `tour8/coffre-du-mur`.

### Portes justes, où reprendre (`tour8/portes-justes`, 02/01/2027)

- UNE PORTE QUI RELIE DEUX PIÈCES reste sur leur mur commun (`placeDuDeplacement`) et s'arrête à ses bouts. « La mettre là » l'emmène quand même, et la pièce laissée sans accès en garde une (`rendreLesAcces`).
- CE QUE LA PERSONNE A RÉGLÉ S'ÉCRIT SUR LA PORTE (`regles` : place, largeur, côté, sens, modèle) : l'app ne le change qu'en dernier, et le dit (`adaptee`). Sans réglage, changer la taille ou la place d'une pièce replace sa porte.
- GALANDAGE ET COULISSANTE SE RANGENT SEULS (`rangerLaPorte`) : côté, décalage, prolongement du mur droit, puis largeur du commerce la plus proche. `conseilDeLaPorte` ne parle que si rien ne marche, ou si le mur est mince, porteur ou en façade.
- PORTE D'UNE PIÈCE AJOUTÉE (`baiesDeLaPiece`) : circulation d'abord, à 10 cm du nu de l'angle, ou au milieu s'il resterait moins de 45 cm de chaque côté ; ni meuble, ni autre porte ; WC et salle de bains s'ouvrent vers le logement.
- UN BANDEAU dont le bouton a sa propre réponse la laisse à l'écran (`AstuceHote`) ; les mots d'une porte sont de la famille `historique`, « Annulé : … » les remplace.
- Épreuves : `portesjustes` (`TABLEAU=1` : toutes les pièces), `conseildelaporte`.
- RESTE : une prise ou un interrupteur posé sur un caisson n'est ni déplacé ni signalé ; le vantail en 2D est toujours dessiné à demi rentré ; glisser la cloison d'une pièce coûte 3 à 5 ms de plus par image (Node), à sentir sur l'iPhone ; une longueur de mur tapée plus courte que sa porte la ramène parfois de 83 à 73 cm sans le dire (déjà avant cette branche).

### Idées fines, où reprendre (`tour8/idees-fines`, 02/01/2027)
- **Idées de meubles** : rien devant une porte ou une porte-fenêtre (`gardeLesPassages`, `pieceAVivre`), télé loin des fenêtres (`aContreJour`) ; sans mur pour elle, l'idée s'en passe. À la main, la porte-fenêtre se couvre encore en dernier recours. Épreuve `ideeslibres` (`LOGEMENTS=`, `TABLEAU=1`).
- **Tapis de bain couvert** (`tapisCaches`) : dessiné par-dessus, cerné de rouge en Édition, pris du premier coup.
- **Remplacer une douche** (`leBainQuiTient`, `scanStore`) : tournée contre l'autre mur, sinon 1,60, 1,50 ou 1,40 m ; tout autre meuble qui mord le dit (`direSurQuoiIlDepasse`).
- **Tuile en biais** (`prendLaPiece`) : prise dès 30°, avant dix points. Partie à plat puis remontée, la rangée garde le doigt : à regarder sur un vrai iPhone.
- **Surface** : `arrondiM2` tranche les demi-centièmes vers le haut, partout. **« Quel meuble ? »** se ferme dès qu'on prend autre chose.
- **Leçon** : pour accélérer le moteur de pose, comparer les idées à l'octet avant et après ; ce qui est posé ne bouge pas, son dessin se garde.
- **À voter** : le tapis montré sur la douche ; une idée de séjour sans télé quand seul un mur à fenêtre lui fait face ; la baignoire raccourcie d'office.

### Créer juste, où reprendre (`tour8/creer-juste`, 02/01/2027)
- **Fait** : une coordonnée devient une clé par `cleDuNombre`/`cleDuCoin` seulement (un zéro négatif ouvrait le contour) ; un balcon en est un dès sa création (`habillerLesBalcons`) ; un meuble qui ne tient pas n'est pas posé, et l'app le dit (`placeQuiReste`) ; lâché à moins de 25 cm d'un mur, il lui tourne le dos (`capAuLacher`) ; ce qui tient à un mur le suit dans tous les gestes (`geometry/suivreLeMur`), et le balcon recule avec la façade.
- **Leçon** : une épreuve rouge parce que l'ancien code n'a pas la fonction, ou qui ne bouge rien, ne prouve rien. Lire le message, pas la couleur.
- **Tranché (80)** : une longueur tapée pousse la voisine, comme « Cotes ». **À voter** : le bout d'une cloison tracé hors des façades reste dehors.
- **Reste** : réglé, voir « Hasard net » ci-dessous.

### Un seul mur, où reprendre (`tour8/un-seul-mur`, 02/01/2027)
- **Règle** : un mur va d'un angle de la pièce à l'autre. Porte, pièce accolée, cloison en T derrière : rien ne le coupe. Rangé en morceaux comme avant (`x`, `x#1`) ; `src/geometry/murEntier.ts` est le seul à dire le mur entier, et il lui faut la pièce d'où on regarde.
- **Écrire dessus** : `surLeMur` (poser, glisser : le geste voit un seul trait, chaque chose retourne sur son morceau), `surChaqueMorceau` (type, hauteur, retirer), `bougerLeMur`, `coterLeMurEntier`, `setEpaisseurDuMur`. Un geste neuf qui prend un `wallId` seul refait le défaut.
- **Une partie** : mode demandé (`partieDe`), avec les boutons d'avant ; jamais obtenu en touchant.
- **Refus** : un geste qui ouvrirait une pièce ou sortirait une porte de son mur ne fait rien, et l'app le dit (`sansRienOuvrir`). Au hasard, un geste sur dix environ, presque tous sur des relevés.
- **Leçon** : tenir le mur entier sans ses prises, le temps d'un geste, fait glisser la prise du morceau qui lui prête son nom. Le plan prêté doit tout porter.
- **Droit** : deux épaisseurs bout à bout se raccordent par un ressaut (`wallQuads`), jamais par une face en pente ; `facesdroites` le juge, plan et 3D. Après « Fermer » sous une chambre relevée, la partie partagée se centre sur son trait : le ressaut se voit un peu dans la chambre. `tenirLesFaces` l'éviterait.
- **Reste** : sur un relevé de biais, bouger un mur peut encore faire un décroché chez la voisine (`moveWall` glisse hors d'équerre). Rien n'a tourné sur un iPhone.
- **À voter** : à la longueur tapée, des WC calés dans le coin qui bouge s'élargissent ; ils pourraient garder leur taille et se décaler.

### Huit choix votés, où reprendre (`tour8/votes-76-87`, 02/01/2027)
- **80, longueur tapée** (`pousserLaLigne`, `scanStore`) : toute la ligne du refend avance, tout ce qui est au-delà part d'un bloc ; sinon pièce par pièce comme « Cotes » ; sinon l'ancienne règle, et l'app nomme la pièce qui cède. Jamais poussé : un plan de biais, une pièce enveloppée par une autre (studio), une pièce tenue par un passage.
- **77** (`prolongerCeluiDessous`) : le mur libre posé sur un refend disparaît, le refend s'allonge. À dix centimètres, c'est un doublage : il reste. Là où une cloison arrive de l'autre côté, le mur reste en deux tronçons (un seul rendait les surfaces fausses), et l'app dit « 4,50 m en tout : une cloison coupe ce mur en deux. »
- **78** : il ne manquait que les plans sans pièce nommée. **84** : une tête de lit déjà posée sans réglage passe aussi au bois.
- **83** : un texte neuf qui dit « salon » fait rougir `sejourpartout` ; les clés de code (`'salon'`) restent.
- **Leçon** : deux pièces décollées le temps d'un pas gardent chacune une face figée (`faceTenue`) : la surface perd sept centimètres sur un côté sans qu'aucun mur n'ait bougé. Comparer les surfaces, pas seulement les murs.
- **À voter** : le mur coupé en deux doit-il afficher sa longueur totale ?

### Votes sur les objets, où reprendre (`tour8/votes-objets`, 02/01/2027)
- **Copie garnie (90)** : `copierUnMeuble` (`scanStore`), compagnons lus par `ceQuiVaAvec`. Un lit sans place sur son mur se tourne vers un autre, d'un bloc (`copierLeBloc`, `tour`).
- **Tapis de bain écarté (91)** : sa place voulue se garde dans `voulu`, champ facultatif de l'objet ; SCHEMA_PLAN reste à 4, un ancien plan s'ouvre tel quel. Déplacé à la main, il y reste.
- **3D un peu inclinée (96)** : `vueDOuverture` (30°, orientation du plan gardée) cadre dans la bande du plan (`bandeDuPlan`). La course part de la vue du plan et y mène l'œil : React ne pose AUCUNE orbite entre les deux, sinon l'œil saute. `avanceDeLOeil` part lentement, le temps que le plan s'efface. Rien de changé en Swift.
- **Après l'ouverture** : `enTournant` passe en 25° au cadrage qui tient à tout angle ; « Recentrer » et un autre étage rendent celui de l'ouverture.
- **Meuble haut au mur (99)** : `reglagesDuMeuble`, portes par `portesDuMeubleHaut`.
- **Distance impossible (100)** : chaque essai part de l'objet d'avant la saisie. Les autres champs n'écrivent qu'à la validation : rien à y changer.
- **Le mur ne défile que sous le doigt** au bord de l'écran (`LISIERE`, `PoserAuMur`).
- **Leçon** : au banc, filmer le passage horloge arrêtée (`page.clock.pauseAt`, puis 20 ms à la fois). En temps réel, la machine saute des images et montre un faux défaut, ou en cache un vrai.
- **À regarder sur un vrai iPhone** : le départ d'un plan très zoomé, où la maison rétrécit pendant que le plan s'efface.

### Hasard net, où reprendre (`tour8/hasard-net`, 02/01/2027)
- **Fait** : un mur écrasé à moins d'un centimètre s'en va et son coin se ferme au bout de la cote tapée (`coinsDesEcrases`) ; un côté de pièce tiré de moins d'un centimètre n'a rien tiré ; la baie qui n'a plus de mur assez long se rabote au sien ; la cloison libre dont un bout touche le contour ne retire rien à la surface, le poteau collé au mur retire son tour (`massifsDedans`) ; l'appareil du bout de la face dehors revient au bord quand le mur d'angle part ; une pièce neuve ne se pose plus dans une pièce qui a perdu un mur.
- **Fait aussi** : lâché sur une étagère murale pleine ou trop haute, l'objet reste sur son meuble et l'app dit pourquoi ; le meuble devant qui une porte arrive avec son mur se décale d'un pas (jamais s'il est fixe, verrouillé ou à sa tablée).
- **Leçon** : un point posé pile sur un contour tombe dedans ou dehors selon l'arrondi. Trancher le bord avant de demander « dedans ? ».
- **Essayé** : graines 417, 31337, 2027, 58, 90210, 7777, 161803 et 4242, 60 suites par plan, vertes.
- **À voter** : « Cotes » rétrécit de 2 cm une pièce dont les voisines sont retenues. Aujourd'hui : chacune garde ses cotes, deux murs à 2 cm l'un de l'autre (le banc l'admet pour cette action seule). Sinon : la cloison bouge, et la voisine gagne 2 cm.

### Votes du plan, où reprendre (`tour8/votes-plan`, 02/01/2027)
Choix 93, 94, 95 et 101. Essayé au banc web, à vrais appuis, pas sur un iPhone. Ce qu'il faut savoir avant d'y toucher :
1. **La porte d'entrée** passe à la première pièce par où l'on entre (entrée, puis couloir, puis séjour) tant qu'on n'y a pas touché : `entreeACeder`. Glissée ou cotée, elle porte `deplacee` dans `baiesPosees` et ne bouge plus.
2. **Une tuile touchée** essaie les pièces de passage, puis cuisine et divers, puis le reste (`chezQui`, dans `placeIci`) ; toilettes et salle d'eau commencent par l'entrée ou le couloir. Une place dont la porte donnerait dans un meuble coûte plus cher. Glissée au doigt, elle va où l'on veut.
3. **Dans l'exemple et le T2**, les toilettes vont contre le séjour-cuisine : l'entrée n'a qu'un mur dehors, et la porte d'entrée l'occupe.
4. **Un bout de mur isolé** allume la pastille seul ; jamais s'il tient par un bout, ni sans pièce, ni pendant le tracé (`seul`, dans `diagnostics`).
5. **Une mesure tapée** se tient de trois façons, dans l'ordre (`Facon` : pousser, bloc, lacher), puis par l'autre côté si une pièce devient trop étroite. Aucune ne convient : rien ne bouge, et une phrase dit quoi faire. Un geste neuf passe par `sansRienDefaire`.
6. **Toute pièce qui change de taille est nommée** (`taillesDesPieces`, seuil 0,05 m²) ; l'épreuve `voisinesnommees` compare les tailles avant et après, elle ne lit pas l'intention du code.
7. **Reste** : quatre cas sur les plans d'épreuve où une pièce passe sous sa largeur utile faute d'autre issue (une salle de bains à 0,82 m quand la chambre du T3 tombe à 2,12). L'app le fait et nomme la pièce ; refuser serait un choix à voter.
8. **Reste** : un second séjour touché dans le T3 ouvre derrière les meubles de la cuisine, seul pan de cinq mètres.

### Cotes et pièces voisines, où reprendre (`tour8/accroche-juste`, 01/01/2027)
- **Fait** : une cote tapée est tenue, les pièces voisines gardent les leurs (`src/geometry/retailler.ts`, épreuves `piecealacotevoulue`). Toute règle du magasin se vérifie sur la suite COMPLÈTE : une liste de voisins choisie par nom de fichier a laissé passer `refairelescan`.
- **Reste, du plus au moins grave** :
  1. Réglé (`tour8/une-piece`) : `addRoomBox` regarde toute sa place, et ne recouvre plus personne.
  2. Pièce tracée au doigt (l'autre `dejaLa` de `scanStore.ts`) : reprend encore un mur à 12 cm près, comme `addRoomRect` avant correction. Lu dans le code, pas essayé.
  3. À un coin qui mêle murs relevés et murs dessinés, la cote affichée peut rester fausse de 6 à 7 cm (3 cas sur 2 155).
  4. Appartement entièrement relevé : corriger une pièce pousse ses voisines au lieu de les rogner. Voulu, à regarder sur un vrai plan.
  5. `contourAuNu` corrigé : la surface affichée de rares plans enregistrés peut bouger un peu ; leurs murs ne bougent pas.
  6. Après agrandissement d'une pièce, la cote totale de gauche peut toucher le bord de l'écran (cadrage figé, déjà là avant).
  7. Plan provisoire : ni le DXF ni la page de garde du PDF ne le disent ; sur la feuille, les cotes de deux pièces voisines peuvent se chevaucher. « Refaire cette pièce » reste au singulier pour plusieurs pièces.
  8. Rien de tout cela n'a tourné sur un vrai iPhone.

### Documents clairs, où reprendre (`tour8/exports-clairs`, 02/01/2027)
- **Fait** (épreuve `exportsclairs`) : noms des meubles au DXF (calque `ECHOPLAN-MEUBLES-NOMS`) et au tableur (« MEUBLES », du niveau affiché) ; « portes et fenêtres » partout au dossier ; `aDeuxVantaux` ne croit plus un `vantaux: 2` resté sur une porte qui glisse de moins de 1,05 m ; murs de face : nom entier, plus petit puis debout, baie étroite sur deux lignes ; WC : nom entre ses murs au PDF, cotes séparées au DXF ; un L ne s'écrit plus « 6,10 × 5,00 m ».
- **Deux étages, mêmes noms** : tout ce qui parle de la maison entière passe par `nomsDansLaMaison` (« Chambre (R+1) ») ; avant, la « Chambre » du haut devenait « Chambre 2 », le nom d'une autre.
- **Méthode** : DXF relu par `ezdxf` et dessiné, hors du dépôt ; PDF en images, avant et après, sur une copie figée des sources (le banc se rebâtit quand elles changent).
- **Reste** : au plan d'un WC, les numéros 13 et 14 touchent les cotes de la porte ; une porte d'entrée s'appelle « Porte » sur son mur de face, « Porte d'entrée » au tableau ; au DXF, un petit meuble barré par une cote n'a pas de nom.
- **À voter** : « cour. 100 m » écrit « couronne de 100 m » ; lampes dans la légende du PDF simple.

### Exports, où reprendre (`tour8/exports-3`, 31/12/2026)
- **Fait et vu en image** : page de garde ; unifilaire sur plusieurs feuilles ; gaines par niveau ; métré et menuiseries réunis si le logement est petit ; légende commune des élévations par deux ; grand plan en ensemble et zones (1:50 ou 1:75), gaines et tirage compris ; DXF en pièce étroite ; titre et m² sur l'image 3D. Épreuve : `exportsrestes`.
- **Images regardées en grand** : l'exemple et le même « chargé » (la proposition d'éclairage la plus fournie de chaque pièce, volets, nord, note, mesure), en dossier d'électricien : plan, métré, unifilaire, gaines, toutes les élévations, liste du matériel, DXF, images. PDF clair du plan chargé et de la maison à étage aussi. Pas encore : dossier d'électricien de la maison, trente pièces après la dernière réunion.
- **Reste, du plus au moins grave** :
  1. Plan coté : une grille de spots répète la même cote à chaque rang (82, 164, 164, 82, quatre fois), et des chiffres quittent leur trait : on ne sait plus ce qu'ils mesurent. Une seule fois par alignement. Ces cotes en long sont noires, celles en travers bleues ; la légende ne connaît que le bleu.
  2. Plan des gaines : retirer les cotes des lampes et les mesures (déjà au plan coté) ; le plan passerait au 1:50 avec le tirage à part.
  3. Plan coté : « ×3 », « FO », « ×3 » l'un sur l'autre au-dessus du four ; « ×2 » sur un spot de la chambre.
  4. DXF chargé : « Point lumineux DCL » et « Spot encastré » écrits à chaque lampe, sur le nom du séjour et sur les points ; « Bureau », « Entrée » encore serrés, « Interrupteur » de l'entrée dans le mur.
  5. Murs de face : le symbole tombe sous sa ligne de hauteur ; ronds blancs visibles sur le mur teinté.
  6. Repères « C10 » à « C12 » plus larges que leur losange. « VMC — » sans pièce à l'unifilaire.
  7. L'exemple (8,48 × 6,48 m) sort au 1:75 dans une feuille à moitié vide ; la maison, de même taille, est tournée et sort au 1:50. Comprendre pourquoi l'un tourne et pas l'autre.
  8. Image du plan en 2D : ni titre, ni note entière (coupée au bord) ; la 3D, elle, a son titre.

Tour 3 ouvert le 29/12/2026, deux testeurs à la fois. Vague 1 : novice et plan 2D, sur la nouvelle page du plan (images dans `scratchpad/tour3/`). Ensuite, par deux : scan et 3D ; électricien et simplicité ; finitions et documents ; robustesse et concurrence. Rien à corriger avant contradiction ; un changement visible passe devant `designer`.

- Tour 3, novice : cinq constats confirmés (carte « gêne l'ouverture » qui mène à la pièce, « sur mesure » toujours classé rangement, « Poser » éteint sans raison, meuble devant une porte du côté sans battant, carte du meuble qui déborde). Corrigés et publiés. Écarté : interdire de glisser une pièce choisie en partant d'un meuble (geste voulu).
- Tour 3, plan 2D : six constats confirmés (carte du choix sous l'en-tête, consigne de pose sur le mur du haut, titre illisible sur le plan, noms à cheval sur les cloisons plan tourné, pastille des étages sur le plan, trait de rappel sur la cote). Corrigés et publiés ; un nom qui ne tient pas chez lui passe sur le battant de sa porte plutôt que de tirer un trait à travers la pièce voisine. À voir sur un vrai iPhone SE : « Face au mur », prise choisie. Non essayé : recalage d'étage, gestes en 440×956.
- Tour 3, relecture `designer` : la carte du meuble ne répète plus Pivoter, Plusieurs, Dupliquer, Retirer (déjà autour du meuble). Ne pas les remettre. VAGUE 1 FINIE ; ensuite scan et 3D.
- Tour 3, 3D : corrigés (`tour3/troisd`) : photo de « Décorer » entière, porte à deux vantaux en 3D et dans la visite, sur-mesure dessiné selon son nom (clé `sur-mesure:commode`), « Remplacer » sur la bonne famille, « Décorer » rouvert sur la pièce décorée, « Aucun meuble » qui dit où en ajouter. L'aperçu qui tourne garde son zoom de 1,3 (le patron le trouvait trop petit). À vérifier sur iPhone : une première photo du séjour sortie petite et décalée, une fois sur trois.
- Tour 3, scan (deuxième pièce) : CORRIGÉ. Le magasin garde ce que le dernier passage a rendu (`passagesNatifs.rendu`, `geometry/retouches`) : décoration, hauteur, épaisseur, portes réglées, meubles déplacés ou retirés survivent au passage suivant. La pièce retirée puis refaite revient (chemin de la caméra). Celle d'un autre jour arrive d'équerre. La pièce recollée se ferme, sans porte en double, sans emporter la porte du voisin. LIMITE : une longueur corrigée à la main est remesurée, et une astuce le dit. À vérifier sur iPhone : ce que rend l'assemblage de deux passages dans la même pièce (la cloison de la pièce ratée revient-elle ?).
- Tour 3, vague scan et 3D : LIVRÉE sur `main` (d10bbed, exécution 52574559924), avec le lot réalisme. EN COURS : électricien et simplicité (images dans `scratchpad/tour3/elec` et `scratchpad/tour3/simple`), puis contradiction.
- ACCUEIL ÉPURÉ (demande du patron, 29/12) : « Lire un plan papier » retiré de toute l’app, « Mes plans » en tuile, plus de liste, de recherche ni de phrase en pied de page ; le plan en cours garde sa carte. Ne pas les remettre. Côté serveur, `lire_plan` répond aux anciennes versions que ce n’est plus disponible, sans appel payant ; `lecture-plan.php` ne sert plus.
- TUILES DE L’ACCUEIL (relevé du patron) : un dessin au trait et un nom sur une ligne, plus de pastille ni de vide. « Mes plans » : une ligne « 5 pièces · 45,82 m² », pas de noms de pièces sur la vignette, en-tête à la hauteur de celui de l’accueil. Reste : retrouver la liste défilée au retour d’un plan ; 58 en dur en haut de la page du plan et de l’export ; petit bleu à 4,40 en sombre ; titres coupés à 200 %.
- 3D RÉALISTE ET FLUIDE (demande du patron, 29/12) : deux agents permanents, `modeleur-realisme` et `gardien-fluidite`. Budget : 3 000 triangles pour un canapé ou un lit, 1 200 pour un meuble courant, 500 pour un petit, 250 par plaque murale, 45 000 pour 100 m² meublés, 60 appels de dessin. FAIT : la visite fermée ne calcule plus rien (63 à 95 ms par retouche), l'ombre sur le tapis, `maillageDesMeubles` en écriture directe (÷ 3), les liserés en un seul dessin, le rendu à la demande dans « Décorer », le jour plus de côté, les tissus modelés, des façades séparées et des coussins bombés. RESTE : l'appareillage allégé (`appareils3d.ts`), la visite n'écoute pas la chaleur du téléphone, double vasque, bibliothèque, portant et lit bébé au-dessus de 1 200 triangles. Rejeté : occlusion d'écran, textures sur les meubles, plafond de lumière adouci.
- CE QU'ON A CHOISI TIENT (02/01/2027, `tour8/choix-tiennent`) : plafond baissé puis remonté (`geometry/sousLePlafond`), « Tout le logement » qui laisse murets et faux plafonds choisis, couper à côté d'une baie (`geometry/couperLeMur`), garde-corps sur un mur occupé, cote tapée gardée au deuxième scan de la même pièce (`geometry/memePieceScannee`). Reste : un mur raccourci de moitié puis rallongé sans « Annuler » garde sa baie rétrécie (`reporterOuverture` ; exemple, studio, T2, T3). À vérifier sur iPhone : le deuxième scan d'une pièce, au vrai LiDAR.
- MOBILIER DES IMAGES DE RÉFÉRENCE (demande du patron, 30/12) : le chêne des meubles s'éclaircit et ne se confond plus avec le parquet ; table basse de noyer, canapé bleu ardoise, fauteuil terre cuite, tapis à losanges et à franges, couette en plis, plaids, oreillers sur deux rangs, plan de quartz sur façades de chêne, réfrigérateur gris satiné. Le bas des meubles s'assombrit vers le sol. Le bois retrouve un fil doux, peint comme le parquet (`BOIS_VEINE` dans `RoomScanVisite.swift` à faux : l'aplat d'avant) ; les tissus restent sans trame. Un meuble a un dos : le mur de devant s'efface. Pas de crédence : elle sortirait de la hauteur relevée. À vérifier sur iPhone : le fil du bois, les prises qui ne sont plus noires.
- RIEN QUI NE SE VENDE PLUS (consigne du patron, 29/12) : plaque à induction encastrée, four encastré à part, WC et vasques suspendus, lave-vaisselle intégré, douche à l'italienne de plain-pied. Un article retiré passe dans `RETIRES`. Sur le plan 2D, le four a son symbole (la porte et sa barre), la plaque garde ses quatre feux.

- Reste de l'électricien : au bureau et dans l'entrée de l'exemple, le nom couvre encore le point lumineux, faute de place. À vérifier sur iPhone SE : « Face au mur », mur très petit, plaques qui se chevauchent. Non essayé : tableau existant, « Répéter », maison à étage.
- Vague 3 : robustesse intégrée (pièce ouverte effacée, numéros des pièces, sens des portes après « Aligner », surface à la cloison, interrupteur sur prise, « Annuler » du message). Reste : `finalizeMerge` numérote encore les pièces par leur rang ; 33 écouteurs de plus par ouverture de plan, à surveiller.
- REDESIGN DE LA PAGE DU PLAN (maquette A, choisie par le patron) : construit, relu par `designer`, LIVRÉ sur `main` (39184f6, exécution 52528224995). Bouclier du contrôle inchangé, Enregistrer en icône seule, coche seule pour terminer. Ne pas y revenir. Le tour 2 est clos : ouvrir le tour 3. Scripts de captures (`.maestro`) mis aux nouveaux libellés, à vérifier à la prochaine publication ; captures App Store à refaire.
- Consigne du patron, 29/12/2026 : ne pas surcharger d'informations, rester compréhensible et simple ; tout changement visible passe devant l'agent `designer`.
- À étudier (vu le 29/12/2026) : exemple, « Retirer » le pan entre séjour et chambre : les cotes voisines passent de 4,13 à 4,20 et 4,93 à 5,00 (la pièce n'est plus close, on lit l'axe). Les chiffres d'un mur auquel on n'a pas touché ne devraient pas changer.
- À trancher : meubles choisis à plusieurs, retirer les quatre flèches (`SelectionMeublesBar`), titre coupé « 3 meu… ».

Tour 1 fini et livré.

Restes connus du tour 1 :

- Lot `travail` (robustesse 1 à 9, et le nom qui suit les pièces) : livré. Reste : une pièce typée par ses meubles puis renommée « Salle de bains » compte encore comme pièce principale (`defaultName` lit le type avant le nom, `roomUse` l'inverse) ; un tracé dans l'exemple se perd si l'app est tuée (choix existant).

- Documents et simplicité, contredits :
  - lot `documents` : livré. Reste : sur certains plans équipés, la légende touche encore la cote du bas (28 tailles sur 400 essayées) ; le cartouche coupe les très longs noms ; les textes d'appareils du DXF tourné ont un petit décalage.
- Vu, sans correctif : sur un plan très chargé au 1:75, le repère d'une porte s'imprime sur le nom d'un WC de 1,2 m² (essai de pénalité sans effet).

- Lot `electricite` : livré. Reste :
  - Établi en sombre : la pastille « 1 meuble » est blanche sur blanc.
  - `volumeAt` ignore les murs : une prise de la salle d'eau voisine pourrait être jugée en volume 2 (lu, non essayé).
  - Deux pièces de même nom sur deux niveaux se confondent dans les phrases du contrôle ; le CSV d'une maison porte le nom du niveau affiché.
  - `catalogue.ts` ~251 classe encore l'arrière-cuisine en cuisine pour les meubles.
  - Toucher une porte pose sur le mur percé, sans choisir le trumeau le plus proche du doigt. Viser un mur avec VoiceOver n'est pas possible.

- Piste : une commode de 80 à 102 cm côté chambre, sur un mur rattaché à la cuisine, compte comme plan de travail (`roomOf(wall)`, aussi dans `WallElevation.tsx` ~807 et `scanStore.ts` ~8194).
- Pistes pour un prochain tour : (réglé, choix 77 et 80 : 4,50 sur le refend de l'exemple) ; allonger `bureau-est` à 2,20 fait perdre au bureau son contour exact (5,72 m² affichés pour 5,39).
- Piste non vérifiée : à l'accueil, une carte de plan ne se supprime sans doute pas avec VoiceOver (`CartePlan`, l'action existe dans la bibliothèque).
- Pistes, suite : un lit 1,46 × 1,99 lâché dans le bureau de l'exemple s'y pose en dépassant de 26 cm (`fitsInRoom` l'accepte tourné, `lacherUnMeuble` ne le tourne pas). (« Dimensio… » coupé à 390 : écart du banc.)

## Rotation

| Testeur | Dernier passage |
|---|---|
| testeur-scan | 30/12/2026, tour 5 |
| testeur-plan-2d | 29/12/2026, tour 2 |
| testeur-3d | 30/12/2026, tour 5 |
| testeur-electricien | 30/12/2026, tour 5 |
| testeur-documents | 30/12/2026, tour 5 |
| testeur-novice | 29/12/2026, tour 2 |
| testeur-finitions | 30/12/2026, tour 5 |
| testeur-robustesse | 29/12/2026, tour 2 |
| testeur-simplicite | 29/12/2026, tour 2 |
| veilleur-concurrence | 29/12/2026, tour 2 |
| superviseur-design | 30/12/2026, tour 5, REFUSÉ |
| superviseur-comprehension, -fonction, -fluidite, -modernite | jamais |
| intendant | jamais |

## Questions de fin de scan : presque jamais (patron, 31/12)

« Les questions restent des éléments intempestifs et néfastes pour l'expérience utilisateur, ça prend plus de temps pour arriver sur le plan que l'utilisateur attend. Ces questions doivent cibler des éléments précis dont on n'est pas sûrs. […] si rien de détecté autour d'une fenêtre, ça doit être sûrement qu'il n'y a rien à détecter si le scan a bien fait son travail. Je préfère mettre le maximum d'effort pour que le scan soit presque infaillible que poser un tas de questions après. »

Règles : rien entre la page de fin et le plan ; l'app décide seule ; rien vu = rien dessiné, sans demander, même si le relief n'a pas été lu ; un doute = quelque chose de VU et deux preuves qui se contredisent, montré sur le plan déjà ouvert, sans bloquer. REFUSÉ : les pages de questions en série, et « quelles fenêtres ont un coffre ? » posé d'office. LEÇON : avant de dessiner une étape de plus, chercher comment elle peut ne pas exister.

Fait, 31/12 (`tour8/pages-3`, épreuve `faitpuisannule`) : trois fenêtres de plus en moins, chacune remplacée par le geste, une ligne et « Annuler ». Un recoin noir touché devient un placard ; « Normes auto » dit combien d'appareils il a posés. La fenêtre « Points lumineux reliés » ne pouvait pas paraître : une lampe ne se relie qu'à un interrupteur posé au même instant, donc déjà compté.
« Commencer un nouveau scan ? » ne protégeait rien : le bouton ne paraît que sur un plan sans aucun mur, et ce qu'on quitte se range comme avec la flèche de retour. Seul le fil des « Annuler » s'arrête là, comme à chaque sortie d'un plan.
« Tout est aux normes » reste : il n'y a rien à annuler, et il porte la liste de ce qui reste à prévoir.

## Fin de scan (demande du patron, 31/12, capture à l'appui)

« Cette page de fin de scan ne me convient pas, elle n'apporte pas des informations très utiles, je ne vois pas trop l'intérêt d'une notation, on devrait avoir une page très professionnelle présentant le plan avec la possibilité de refaire un scan ou alors de continuer avec celui-ci. » REFUSÉ pour toujours : note, étoiles, tuiles d'icônes, ronds de réussite. Maquettes montrées (plan en grand, 2D/3D, « Continuer avec ce plan », « Refaire le scan » ; incomplet : « Il manque des murs », traits orange, l'ordre des boutons s'inverse) ; à coder après son accord. « Refaire » ne jette l'ancien relevé qu'une fois le nouveau terminé. Les mesures (durée, batterie, relief) restent dans le diagnostic, plus à l'écran.

## Corrigé

- Compréhension, livraison 1 (30/12) : REFUSÉE pour deux blocages nouveaux. (1) les noms du plan, passés chacun dans leur feuille, prenaient l'appui des murs voisins : chez `specialiste-plan-2d`. (2) « Ajouter un mur, en tapant sa longueur » ne demandait rien : la phrase dit « Un mur d'un mètre, à placer. » et le mur neuf reste choisi. Aussi : « Le bout gauche ne bouge pas », pause du scan sans « s'y recale », « 0 porte » au singulier. LEÇON : un élément qui change de calque se rejoue au doigt, sur tout ce qu'il couvre.
- Étage (30/12, superviseur fonctionnalité) : le trait gris de l'autre niveau passait au-dessus des meubles et avalait leurs appuis, dans la version publiée aussi. `pointerEvents="none"`, épreuve dans `cadrageetage`, geste rejoué au banc. LEÇON : un élément qui ne fait que se regarder se déclare intouchable, sinon il prend l'appui de ce qu'il couvre.
- « Barre du bas absente après Meubler » était rangée dans les écarts connus du banc : c'était un vrai défaut. LEÇON : un écart du banc ne s'écrit qu'avec sa cause.
- Banc du hasard : « annuler change une surface » était une fausse alerte (il retirait une cloison). Reste vrai, rare : dans une pièce de 0,9 m² trop petite pour le meuble posé, le meuble garde une pièce qui n'existe pas (`toutPetit`, graine 50812887691).
- Liste d'achats retirée (29/12/2026, demande du patron : « retire ») : menu du plan, « Décorer », dossier PDF, tableur. Reste la liste du matériel électrique. Les surfaces de murs du métré passent par `geometry/mursnets`. Les réglages enregistrés (`echoplan.reglagesTravaux`) ne sont plus lus.
- Tour 2, règles NF C 15-100 (29/12/2026, `normesansdemander`) : séjour de plus de 28 m², sept socles ; prise double = deux socles, triple = trois (A5) ; aucun appareillage 230 V en volume 2 ; deux circuits d'éclairage au-delà de 35 m² ; spots et rubans comptés par tranche de 300 VA et par pièce ; circuit « Volets roulants » 1,5 mm² / 16 A ; boîte DCL pour les appliques. Sources : guides Legrand, Schneider, Rexel et EDF lus par extraits, pas le texte de la norme.
- Tour 2, documents (29/12/2026, `documentscoherents`) : un seul schéma pour une maison à étages ; cloison cotée pareil au plan et de face ; vue 3D gardée sur la page de garde, et « Vues 3D » qui l'enlève ; cotes en double retirées sur l'exemple ; boîte DCL commandée une fois ; WC nommé ; totaux au centième ; légende des plans dessinés. Reste : sur une maison, « 0,43 m » et « 1,88 m » encore écrits deux fois.
- Tour 2, plus aucun prix (29/12/2026, demande du patron : « enlève tout ce qui était lié au devis, estimations de prix ») : « Estimer le prix », prix au PDF et au tableur, fichier du distributeur (natif), relevé quotidien, catalogue du serveur, recherche par numéro de devis. Les anciens chiffrages restent sur le disque, sans être lus (`sansdevis`, `donneesdevisgardees`). Le seul prix de l'app est celui de l'abonnement. Ne pas en reproposer.
- Tour 2, électricité (29/12/2026) : plaques mixtes (RJ45 + prise, TV + prise) interdites en volumes 1 et 2 ; sorties de câble nommées (FO, LV, LL, SL) avec leur départ, sans nom elles ne comptent plus (un ancien plan peut passer à « 1 à corriger ») ; prises du plan de travail réparties d'un coup, 20 cm au plus serré ; lien sans la porte ; « Appareil » visible après une pose ; avis et dessin des gaines (`nfc15100`, `volumes`, `cuisineprises`).
- 29/12/2026, demande du patron (modèle 21st.dev « File Card Collections ») : la feuille « Exporter » montre une petite feuille par sortie, son vrai plan dessus, l'étiquette du format en couleur (`PetiteFeuille`, dessin maison, aucun code repris). `ExportFond` et `ExportArt` retirés. Garder : une sortie par ligne, l'image gratuite en tête, un seul fond de carte.
- 29/12/2026, demande du patron (« Retirer ce bouton ») : « Vue de dessus » et « Perspective » quittent la 3D ; « Recentrer » reste, en icône, seulement quand la maquette est déplacée (`manquesvues`).
- Tour 2, 3D et concurrence (29/12/2026) : pièce isolée par identifiant et au niveau affiché ; pots de toutes les pièces visées, sur une ligne-lien ; onglets de « Décorer » ouverts en haut ; grande image du meuble retirée ; visite dans la pièce décorée ; nom posé sur un meuble touchable en lecture (`bonnepiece`, `potsdecorer`, `listedachats`). Limite connue : à plusieurs niveaux, les pots comptent tout le logement, la liste d'achats le niveau affiché.
- Compilation iPhone annulée au bout de 15 minutes : GitHub manquait de machines Mac, rien à corriger ; relancer.
- Tour 2, plan 2D (29/12/2026) : cloison en plein mur cotée de nu à nu (dessin seulement, jamais un mur scanné), à la lecture et au tracé ; pièce créée au lâcher d'un coin qui ferme (`poserLeCoin`) ; poignées à 32 points ; noms serrés en dernier recours ; ronds cachés pendant la pose d'une cloison ; « Retirer » un retour vide le choix ; « Garder ainsi » ; libellé de la copie (`tour2plan2d`).
- Tour 2, finitions (29/12/2026) : compteurs du scan plafonnés entre la croix et la torche, bilan plafonné, pastilles de l'établi lisibles en sombre, les 19 noms de pièce visibles et annoncés, titre du plan entier, premier lancement sans défiler à 390, phrases raccourcies à l'export et au profil (`finitionstour2`). À confirmer sur iPhone en « Texte plus grand » : le scan et le bilan.
- 29/12/2026, choix du patron (« Suivre votre avis ») : « Laser » réservé au mode Électricité ; « Personnaliser les vues » retiré du PDF (cotes toujours, plafond automatique, meubles comme sur le plan) ; « Dupliquer » à la place du cadenas ouvert ; « Ajouter un mur » et « Recalculer les pièces » GARDÉS (`exportepure`, `enregistrerseul`, `meublesmulti`).
- 29/12/2026, tour 2, vague 1 (`enregistrerseul`, `tour2scan`) :
  - Allégé : « Enregistrer » seulement là où lui seul enregistre, retrait d'un mur ou de meubles sans question, « Nouveau scan » hors des options, exemple une seule fois à l'accueil, doublons de l'export, du profil et du bilan.
  - Travail perdu : un plan ouvert déjà modifié (relevé repris, retour de l'export) ne s'enregistrait pas tant qu'on n'y touchait pas.
  - Scan : deuxième pièce ouverte « en pause », nom du plan après une pièce ajoutée, WC de moins de 1 m², murs comptés en morceaux, fenêtre de trop après « Terminer ».
  - Tracé et murs : pincer ne pose plus de coin, « Touchez-la » qui posait un mur, « Porte » à la vue. Décorer : palette qui sautait. « Réduire les animations » au bilan.
- 29/12/2026, tour 1, vague 2, et l'allègement demandé par le patron :
  - Retirés : le devis (écrans, magasin, gammes, prix, PDF ; les chiffrages enregistrés restent dans les plans, `donneesdevisgardees`) et la pose d'appareils pendant le scan (`scansanspose`).
  - Travail perdu : reprise puis « Annuler », « Retour » pendant un tracé, tracé après fermeture, reprise du compte coupée, étage écrit tout de suite, plan d'une version plus récente.
  - Électricité : règles par face de mur, pose sur un mur équipé ou percé, volumes, volet et thermostat, détecteur, liste de toute la maison.
  - Documents : noms longs, légende, vue 3D de garde, DXF tourné, étage dans la liste, date à l'accueil, noms avant l'envoi.
- 29/12/2026, tour 1, vague 1 :
  - Scan : coin ouvert à l'étage et en complétant, décrochés de 6 à 16 cm, étage d'équerre, nom des placards, astuce traversante, longueur tapée après un T (`coinouvertetage`, `petitdecroche`, `etagedequerre`, `placardetage`, `astucequipasse`, `longueurapresunt`).
  - Plan 2D : premier coin du tracé, une seule cote par mur choisi, retour de mur, pivot à deux doigts, barre du tracé, bandeau Mesurer, aides du menu, porte gênée, pièces trop petites.
  - Meubles : un meuble glissé du catalogue se pose (`lachersurleplan`) ; catalogue lisible, recherche sans résultat utile.
  - 3D : pincement, visite de la pièce isolée, bande de Décorer, rangée du haut.
  - Documents : cotes du DXF par côté. Bilan : flèche juste.
  - Écrans : thème sombre avec une teinte (`teintesombre`), notifications, magasin, gammes, liste d'achats.
- 28/12/2026, plan 2D : écarter deux doigts d'autant ne zoomait pas, et le lâcher ouvrait la fiche de la pièce (`pincementsymetrique.test.tsx`).

## Tranché par le patron (30/12/2026)

- Annuler et refaire : cachés tant qu'il n'y a rien à défaire. Retirer un meuble ou un mur : une corbeille (pour le mur, tranché le 31/12 : la croix rouge se lisait « fermer »). Une fiche part avec ce qu'elle décrit (31/12). Fenêtres de saisie : la croix seule, sans « Annuler ».
- Premiers mots, planches acceptées le 31/12 : « Essayer sans compte » en vrai bouton ; plus de « Passer » au premier lancement, « Mesurer et meubler » ; « Aligner » devient « Murs droits » ; la visite se quitte par « Retour au plan » (« Retour » si l'on vient de la 3D). « Terminer » reste le mot du scan.
- « Exporter ou imprimer » RESTE dans le menu « ⋯ ». Ne pas le reproposer.
- Bilan du scan, à redessiner plus tard : « elle fait trop gaming et pas professionnelle. Manque de visuel sur le scan etc. » Des maquettes au patron avant de coder ; d'ici là, n'y rien retoucher.

## Tranché par les superviseurs (01/01/2027)

Quatre votes sans se voir (compréhension, design, fonction, modernité) ; trois voix pour changer. Le patron peut revenir sur chacun.

- **Retenus** : portes ajoutées blanches ; « Sens » puis « Charnière » en tête de la fiche d'une porte ; « Décorer » ouvert en 2D rend la 2D ; une seule icône de partage, la boîte à flèche ; « Porte, fenêtre » ; Siri range et ouvre sans phrase ; l'appareil se pose là où le doigt a touché ; en Édition, un nom touché n'ouvre que le bandeau ; un chiffre touché ouvre les mesures du mur ; boutons pleins lisibles en sombre ; longueur des murs déjà posés pendant le tracé.
- **Gardés tels quels, à deux voix** : l'accueil avant la connexion ; créer un plan par le « + » de « Mes plans » (son dessin devient un dossier) ; la liste des noms d'office sur « Pièce 4 ».
- **Gardés** : fiche du premier choix ; « Visiter » caché en Édition ; pas d'élan au glissé ; la maquette de « Décorer » tourne ; pas de message quand une cote voisine change ; rien au toucher d'un meuble en 3D ; pas d'interrupteur à toucher dans la visite.
- **Meuble coincé, à quatre voix** (`tour8/meubles-empiles`) : la mesure tapée passe, et les voisins touchés s'écartent juste ce qu'il faut, le long du même mur ; une seule « Annuler ». Jamais en chaîne, devant une baie, dans un troisième meuble ; ni un meuble verrouillé, ni un appareil fixe, ni une table avec ses chaises. Sans la place, rien n'est poussé : « 1,52 m au plus : faites glisser la table de chevet. » La lampe posée sur un chevet part avec lui ; les prises restent sur leur mur. Au doigt, le bord s'arrête contre le voisin. Le dessin de face et « Quel meuble ? » pour les meubles empilés.
- **Meubles empilés, la suite, à quatre voix chacun** (`tour8/meubles-empiles`) :
  - « Quel meuble ? » dit « Accroché au mur » ou « Posé au sol » sous le nom. La mesure ne reste que si deux lignes se liraient pareil, ou si ni l'un ni l'autre n'est vrai.
  - Dans une cuisine, un rangement bas posé au sol s'appelle toujours « Meuble bas », empilé ou non ; ailleurs, « Rangement ». Jamais une colonne, une armoire ni un meuble accroché ; un nom tapé ne change pas.
  - Les meubles qui retiennent une mesure sont cernés de rouge, du même trait que le bleu du meuble choisi, tant que la phrase est là, et se glissent du premier coup, l'autre meuble encore choisi. « 1,43 m au plus : faites glisser une table de chevet. » Ni dans l'image partagée, ni dans le PDF.
  - Choix 32 : cette phrase prend la place des flèches, qui pousseraient l'autre meuble ; elles reviennent dès qu'on le touche ou le glisse, qu'une mesure est retapée, qu'une table est déplacée, ou à « Annuler ». Aux lectures, 2 sur 2 font alors glisser la table rouge.
  - Essayé et écarté : le titre « 2 meubles à cet endroit » (0 lecteur sur 2 choisissait le bon meuble). « Quel meuble ? » reste.
  - Cuisine sans plaque : « Plaque de cuisson » en tête de la liste des meubles, sans message, et rien de posé tout seul.
- **Dessins des boutons, C partout** (`tour8/tables-et-noms`, choix 33 à 37), après trois lectures à froid. Un geste, un dessin, sur toutes les fiches (`src/ui/iconesOuvertures.ts`) :
  - « Mesurer » entre deux points : la règle. « Mesures » d'un mur, d'un meuble, d'une pièce : la cote fléchée entre deux butées.
  - « Bouger » un mur, « Déplacer » une note : la croix à quatre flèches. Le mur n'a que deux sens : le panneau les nomme dès qu'il s'ouvre.
  - « Placer » un meuble, « Position » d'une porte ou d'une fenêtre : l'épingle.
  - Couleur d'un meuble : un pinceau sur rond bleu pâle, puis la couleur choisie. Un filet seulement si elle se perd sur la fiche (presque blanche en clair, presque noire en sombre).
  - Les autres boutons de la planche, chevron compris : inchangés.
- **Choix 44 à 46, B partout, quatre voix sur quatre** (`tour8/noms-vrais`) :
  - Le nom et le dessin d'un meuble relevé se décident ensemble, une fois (fin de scan ou première ouverture), dans `devine` (`deciderLesMeubles`, `piecesDeVie.ts`). Seuls « Remplacer » et un nom tapé y changent quelque chose ; dans le doute, « Rangement ». En cuisine, « Meuble bas ». Un meuble relevé accroché n'a jamais de pieds.
  - « Quel meuble ? » : le meuble TV a sa niche. « Face au mur » : un nom s'écarte du contour qui le barrerait.
  - « Aligner cet étage », « Glissez-le sur l'étage du dessous. » : « recaler » et « filigrane » ne parlent à personne. Dans son dessin, le vide autour de la flèche est exigé : serrée, elle se lit « télécharger ».
  - « Ajouter un mur » : un mur et un plus. « Scanner un étage de plus » : la flèche double. « Modifier » une prise : le crayon. « Couleur » d'une porte : le pinceau. Un étage qui existe : la maison sans plus. Jamais « pièce(s) ».
  - **À faire, retenu, rien de codé** :
    - « Tracer des murs » se lit « gomme » (trois voix sur trois). Dessin prêt, à voter : un angle de mur et un crayon. `M3.8 2.5H20.2A1.3 1.3 0 0 1 21.5 3.8V5.7A1.3 1.3 0 0 1 20.2 7H7V20.2A1.3 1.3 0 0 1 5.7 21.5H3.8A1.3 1.3 0 0 1 2.5 20.2V3.8A1.3 1.3 0 0 1 3.8 2.5ZM17.4 10.6 20.9 14.1 14.3 20.7 9.9 21.6 10.8 17.2ZM18.4 9.6 19 9A2.47 2.47 0 0 1 22.5 12.5L21.9 13.1Z`
    - « Fiche de la pièce » et « Cette pièce seulement » portent encore la maison avec un plus.
- **Déjà faits** : caméra gardée d'une pièce à l'autre ; phrase du bas de l'accueil ; scan interrompu annoncé ; meubles posés à la suite.
- **Défaut, à traiter à part** : assemblage refusé par l'iPhone, la copie de secours garde tous les passages du même repère, la fin normale n'en garde qu'un (`RoomScanManager.swift`, `livrerSiPret`). Simulation d'abord, essai iPhone ensuite.

- **Un logement tout prêt** (choix 48, `tour8/creer-un-appartement`) : FAIT. Studio, T2 et T3 meublés en tête de « Dessiner », ouverts en 3D. Regardé, il ne laisse rien ; touché, nommé ou envoyé, il est à la personne et ne s'efface plus seul, l'exemple non plus. Vignettes : la maquette l'emporte sur le trait, où l'on ne voyait pas les meubles. `logements.ts` change ? Relancer `tools/essai-web/vignettes-logements.js`.

### UNE PIÈCE D'UN GESTE (choix 50) : FAIT (`tour8/une-piece`, 01/01/2027), où reprendre

- **Fait** : « Pièce » en premier dans la barre d'Édition, un tiroir qui reste ouvert ; touchée ou glissée, la pièce s'accroche avec sa porte et sa fenêtre ; une poignée par côté libre, la limite écrite ; les huit cas du carnet, une épreuve chacun (`unepiecedungeste`, `tiroirdespieces`).
- **Toute pièce a sa porte** (retour du patron, WC sur l'exemple) : sur la cloison commune ; pas la place d'y percer, elle donne dehors et le bandeau le dit ; la première pièce aussi. « Changer la porte » est dans le bandeau. Jamais devant la porte d'entrée, ni sur un meuble s'il y a mieux. Tableau rejouable : `TABLEAU=1 npx jest toutepieceasaporte`.
- **Où** : `placeDePiece.ts` choisit la place, `baiesDeLaPiece.ts` les ouvertures, `poserUnePiece` écrit, `motDeLaPiece.ts` parle.
- **Reste, du plus au moins grave** :
  1. Rien n'a tourné sur un iPhone : la prise vers le haut dans une rangée qui défile, surtout.
  2. Après cinq secondes, le bandeau part ; la porte se change alors en la touchant, comme les autres.
  3. Une porte ne bat plus sur un meuble (154 places sur 3 102 avant, aucune après). Un meuble reste DERRIÈRE elle là où ce mur n'offre rien d'autre (160 places sur 803 sur l'exemple) ; le bouclier le dit.
  4. Une porte double demandée sur un mur trop court prend la largeur qui tient ; l'app dit laquelle.
  5. Sur un plan scanné, une pièce accolée à un passage libre le garde : le bandeau dit « sans porte » et propose « Mettre une porte ».
  6. Tenue tout près du bord gauche, la pièce en vol sort un peu de l'écran ; le sol ne s'étire pas pendant le tirage, seulement au lâcher.
- **Choisi sans vote, à regarder** : Dressing et Garage dans la liste ; quatre tuiles par rangée sur petit écran ; en mode Électricité, « Murs droits » est dans « … » (six cases coupaient tous les mots).

### PORTES ET FENÊTRES, LA SUITE : FAIT (`tour8/portes-suite`, 01/01/2027), où reprendre

1. Geste nouveau, sans vote : en Édition, la porte ou la fenêtre choisie se glisse au doigt, le long de son mur et d'un mur à l'autre (`PoigneeDOuverture`, `deplacerOuverture`). Rien de dessiné en plus. À faire sentir au patron sur son iPhone.
2. Règle unique (`placeDuDeplacement`, `copieDOuverture`) : elle garde sa largeur et sa hauteur ; là où elle ne tient pas, elle ne bouge pas et l'app dit « X cm, il en faut Y ». « Position » ne rétrécit plus.
3. Sous un plafond plus bas, une fenêtre descend et l'app dit de combien ; une porte trop haute refuse.
4. En vol, on voit la trouée et un trait bleu ; l'arc de la porte revient au lâcher. Le dessiner en vol serait mieux.
5. Pousser une pièce recolle la coupe qu'elle laissait (`unSeulMur`, `recollerApresRetrait`). Deux murs relevés par l'iPhone restent deux, même alignés ; deux morceaux peints autrement aussi.
6. Une porte qui glisse s'ouvre toujours en entier dans la visite. Le panneau s'arrête au coin du mur ou au premier meuble (`PorteLogement`) : sans place, on n'en voit qu'un bout.
7. Reste : une porte qui BAT, bloquée par un meuble à tous les angles, est dessinée fermée, et la visite ne la traverse pas.
8. Un relevé de plusieurs pièces range tous ses murs dans la première : `pieceDuMur` corrige ce qu'on pose ou déplace, pas les portes venues du scan.
9. « Position » découpait le plan deux fois à chaque essai pour placer des noms : `piecesSansNom` suffit, l'épreuve passe de 450 à 28 secondes.
10. Rejouer : `TABLEAU=1 npx jest portetouslescas`, puis `coupesrecollees`, `coulissantesvisite`, `toutepieceasaporte`.

## À décider par le patron

- Signaler aussi les pannes des autres utilisateurs, une fois l'app publiée ? (Ajout serveur, et à déclarer à Apple.)
- **Règles électriques : ne plus demander.** Consigne du 29/12/2026 : « fie-toi au mieux à la norme NF C 15-100, sans me demander ».
- Passage 2D vers 3D à plat : le plan rétrécit de 17 % et descend de 61 points. Cadrage et caméra native : à régler ensemble, sur iPhone.
- « Surprise » avec une ambiance par pièce ? Aujourd'hui, la même partout, comme demandé.
- Départ dédié quand une bouche de VMC est posée ? La norme veut 1,5 mm² sous 2 A pour une VMC individuelle, rien en collectif : le plan ne sait pas laquelle c'est.
- « Où poser ? » alors qu'une pièce est choisie : en lecture, la pièce choisie ne se voit pas à l'écran. La montrer et y poser directement, ou garder la question ?
- Fin de scan : retenir le dernier choix de « Électricité proposée aux normes », au lieu de la recocher à chaque scan ?
- Un premier PDF complet offert ?
- Quelques cotes du PDF se lisent à l'axe au lieu du nu sur un relevé bruité (1,46 pour 1,43) : la cause touche au découpage des faces, réglage protégé. Y toucher ?

- **Où la norme parle encore sans qu'on l'appelle** (mode Électricité, relevé du 31/12). Proposition, planche faite, rien de livré : ce qui est FAUX s'affiche toujours (prise au ras du sol, appareil dans une baie, volume d'une douche) ; ce qui MANQUE se lit seulement en ouvrant le contrôle.
  - Le bouclier passe au rouge et compte tout le logement dès le premier appareil. Proposé : gris et sans compte s'il ne fait que manquer.
  - « Mes plans » peint en rouge les murs des pièces à qui il manque des prises.
  - Le mur de face : muet tant que rien n'est posé (corrigé, `tour8/pages-4`) ; dès le premier appareil, il compte la pièce.
  - Liste du matériel et tableur : muets sans appareil (corrigé) ; dès le premier, ils listent ensemble le faux et le manque.
  - La fête « Plan aux normes » dépend du même compte : à revoir avec le bouclier.
- **Planches à montrer (31/12)** : dessins de « Dupliquer » et de la sélection multiple ; date en clair dans le nom (« T3 du 31 déc. ») avec « Donner un nom » sur place ; icône de « Scanner » ; « Style » et « Cette pièce / Toutes » dans « Décorer » ; familles de meubles, Séjour en premier ; la fiche du meuble comme celle de la porte, et la table qui emmène ses chaises.

## À nettoyer un jour

- Siri et Spotlight : `src/ui/raccourci.ts` répond « Enregistrez le plan en cours avant d'en ouvrir un autre » alors que l'app range déjà le plan toute seule partout ailleurs. À aligner un jour ; pas touché.

## À vérifier sur iPhone

- Pincer pendant un tracé de murs : aucun coin ne se pose.
- Bilan : la surface tient-elle dans sa tuile au-delà de 100 m² ? VoiceOver lit-il la mention ?
- Le scan sans la pose : caméra et guides dès l'ouverture, pause, reprise, abandon, « Terminer », étage. Le « +2 » du bandeau « mur à revoir » passe-t-il à la ligne ?
- Poser une prise au doigt sur un mur de cuisine chargé, près d'une porte et près d'un angle ; glisser et pincer pendant l'attente.
- Un vrai appel pendant un tracé de murs, puis le glissé de retour pendant un tracé : les coins, puis les murs, sont-ils là ?
- Pincement en 3D, sur la vraie maquette et dans « Décorer ».
- Tout premier coin d'un tracé au doigt, en appui bref puis en glissant un peu.
- « Scanner une autre pièce » ouvre une session neuve : Apple demande un repère commun aux passages. Les pièces ajoutées tombent-elles à leur place ?
- Un étage scanné arrive d'équerre et dans le bon sens ; compléter cet étage le garde en place ; une gaine de 6 à 16 cm reste sur le plan.
- L'écart réel entre les bouts de murs d'un relevé RoomPlan, et s'il rend de petits pans parasites dans les coins.

## Démenti

- 29/12/2026, tour 2 : croix du bilan à retirer (seule sortie en très grands caractères) ; « Surprise » au lieu de « Libre » (se perd à la réouverture) ; phrase « Avec Pro, le PDF part net » à retirer (seule explication du flou).
- 29/12/2026 : « Au plan » qui ne désigne rien (le texte dit quoi toucher) ; titre du cartouche serré contre « FEUILLE » (déjà débattu). (ne pas resignaler)

- Bouton « Pivoter » d'un meuble au bord du plan, en partie hors cadre : il répond, et la rangée suit le meuble par choix.
- Meuble sur mesure en mètres (« 2,30 ») : le clavier de l'iPhone n'a pas de virgule dans ces champs.
- Pastille « 3D » hors de l'écran à 430 et 440 : écart du banc (à l'iPhone, la rangée déborde à gauche puis se rattrape).
- Bandeau de la couleur de la carte en sombre : règle de toutes les cartes de sélection.
- « Tirer une piece » : jamais affiché.
- Bilan du relevé : le conseil arrive après le scan, c'est voulu.

## Accueil d'après le modèle du patron (29/12/2026)

Relu par quatre agents (conformité, finitions, particulier, casseur), 24 constats corrigés :
mesures au point près ; « Envoyer » ouvre la feuille d'export ; recherche au pluriel, en phrase et par étage ;
« Décorer » vise le plan en cours ; la barre suit la retouche non enregistrée (mode électricité) ;
rien ne s'efface tant que le disque se lit (`quandLu`). À voir sur iPhone : hauteur de la barre noire au-dessus
du trait d'accueil, titre avec la vraie police, « Scanner » en Contrôle vocal. Restes : la bulle
« Modifications gardées » couvre 5 s la barre noire ; la feuille s'appelle « Exporter » quand l'accueil dit « Envoyer ».

## Accueil, un cran plus petit (29/12/2026)

Le patron, sur son iPhone : titre et cadres « trop zoomés ». Titre −20 %, tuiles −19 %, et la place gagnée va à
« Visiter » / « Meubler » sous la recherche. Deux agents ont jugé : échelle juste (ne plus réduire), 11 boutons,
PLAFOND ATTEINT : toute nouveauté devra remplacer quelque chose. Écartés : vignette du dernier plan (double la barre
noire), « Mesurer » (se confond avec Scanner), contrôle aux normes (électricien seulement), conseil du moment (du texte).
Règle : un cadre a un rayon de 24, une ligne est une capsule. À voir sur iPhone : espacement des lettres du titre
(−0,045 réglé pour 47 ; si serré, −0,035). « Visiter » partout, tranché par le patron le 30/12.

## Tour 3, constats du 29/12, contredits le même jour

CORRIGÉS : S1, S2, S4, S5, S8, E1 à E7. Restes : un lave-linge entièrement sous une fenêtre (corrigé le 01/01, sauf porte-fenêtre) ;
« Face au mur », dessin très petit quand la règle est ouverte avec un appareil choisi ; un tableau déjà constitué ne gagne pas
le départ « Prises cuisine » (il ne suit aucune modification du plan, comme avant).
À NE PAS RESIGNALER (choix déjà faits) : S3 (le catalogue s'ouvre sur la famille de la pièce ou du meuble choisi, sinon
« Tout »), S6 (le compte est utile à chaque endroit), S7 (« devinée » prévient que l'app suppose).

Électricien (scans `t2` et `studio`) :
- E1 cuisine ouverte dans un « Salon » : ses prises partent sur le circuit des chambres. `roomInputsOf` (`nfc15100.ts:1652`) attend `objects`, aucun appelant ne le passe : `listedulogement.ts:49,64`, `ExportScreen.tsx:474`, `ResultScreen.tsx:2988`, `elecplan.ts:143`, `tableauFini.ts:242`. Tous à la fois, sinon les repères divergent.
- E2 20 A du lave-vaisselle et du four bas posée à 1,10 m, sur d'autres prises ou dans une baie. `derriereUnAppareil` (`auto.ts:910`) : 0,25 m, refuser une place prise.
- E3 un micro-ondes (catégorie `oven`) prend le circuit du four, le lave-linge reste sans prise. `auto.ts:900`, `fichePiece.ts:332`.
- E4 « Face au mur » contredit le contrôle (32 A « hors cuisine », pastille 7/6). `WallElevation.tsx:517`, `LibraryScreen.tsx:171`, `nfc15100.ts:916`.
- E5 « Poser PC 110 » : « Aucune place libre » à tort. `placesLibres` (`auto.ts:175`) ignore hauteur et face.
- E6 studio : « 1 prise RJ45 sur 2 » sans bouton. Pas de `fix` (`nfc15100.ts` ~1416).
- E7 va-et-vient relié à un interrupteur simple, sans remarque (`toggleCeilingCommand`).

Simplicité (scans `t2` et `l`) :
- S1 le plus sérieux : corriger une longueur côté façade (2,60 en 2,80) laisse la cote d'en face et dessine des murs de travers. `moveWall` crée un tronçon que `setWallLength` (`scanStore.ts` ~11360) ne refond pas ; biais peut-être dans `facesDesMurs` (`floorplan.ts:602`).
- S2 une douche « ne passe pas par la porte » et s'appelle « Baignoire » (`passage.ts`).
- S3 le catalogue rouvre toujours sur les lits (`FurnitureSheet.tsx`, `ResultScreen.tsx:8414`).
- S4 « Où poser … ? » : la bonne pièce n'est pas en tête (`ResultScreen.tsx:2513`).
- S5 meuble posé d'un appui dans le battant d'une porte (`rangerMeuble`, `scanStore.ts` ~12712).
- S6 contrôle : « 2 à corriger » répété partout (`DiagnosticSheet.tsx` ~266, ~370).
- S7 mur : « porteur (devinée) », « de nu à nu » (`ResultScreen.tsx:7244`, `3966`).
- S8 la famille choisie du catalogue est hors écran (`FurnitureSheet.tsx`).

## La même langue partout (29/12/2026)

Règles communes, tenues par les bancs `memesmots`, `memescroix`, `entetecommun` :
- un geste, un nom (`GESTES`, `src/ui/mots.ts`) : Visiter, Exporter, Réalité augmentée, Poser une question ; et une seule icône ;
- une page prend `EnTetePage` (retour 40 points à 20 du bord, titre au centre). « Mes plans » garde son titre à gauche, le plan sa barre ;
- tout ce qui s'ouvre par-dessus est une feuille (`SheetShell`), tableau existant compris ; seuls les deux
  catalogues sont des fenêtres. La sortie est `CroixFermer`, en haut à droite ;
- un message (`astuce`) se pose sous l'en-tête, jamais sur les boutons du bas ; ce qui peut se couper passe en dernier ;
- ce qui s'annule est en bas (`BandeauAnnuler`), sous le pouce ; ce que la page montre déjà (une copie dans la liste) ne se dit pas
  en plus, et deux messages ne se croisent jamais ;
- ce qui distingue passe devant : « Copie 2 de X », « Plan 2 du … », jamais en queue où la liste coupe.

Au patron : « Décorer » depuis la 2D laisse en 3D ; le « + » de « Mes plans » crée un dossier ; deux icônes pour exporter
(flèche à l'accueil, partage sur le plan).
## Tour 4, « Dessiner » (29/12)

Tranché par le patron (« des erreurs si on glisse le doigt et qu'on lâche ») : un glissé tire un mur, un appui pose un
coin. Le motif et la règle sont dans le README, « Il est revenu, coin après coin, puis au glissé ». À NE PAS REFAIRE :
le réticule levé au-dessus du doigt (murs de travers) ; « Annuler » et « Terminer » dans la carte du tracé (déjà à
droite). À voir sur iPhone : la loupe (netteté, fluidité), un second doigt posé sans bouger, un mur parti du bord
gauche, un appel reçu pendant un tracé.

Après le juge (30/12) : 15 dessins sur 15 justes (2 avant). Les seuils sont en tête de `traceMurs.ts` et se règlent sur
`mainimprecise` (`MAIN_TIRAGES=60 MAIN_BAVARDE=1`), jamais sur un seul dessin. À NE PAS REFAIRE : borner l'aide à l'écart du
doigt (elle lâche les longues cloisons) ; refermer à 60 cm (un passage de 55 disparaît). Sous le doigt, la
longueur se lit de nu à nu, du même calcul que le plan (`retraitDuBout`).

Second juge (30/12), 6,5/10 puis corrigé : la cloison dessinée AVANT le tour coupe la pièce (`raccorderAuTour`) ; vers un
angle, c'est le départ qui glisse ; le mur qui referme se lit comme les autres. Ses logements sont dans `mainimprecise`.
Restent, connus : un retour de moins de 58 cm tiré d'un mur ne laisse qu'un point ; à moins de 73 cm du premier coin, la
pièce se referme (annoncé avant de lâcher) ; un tour laissé ouvert se cote 7 cm de moins que sous le doigt. À voir sur
iPhone : « Annuler » touché d'un second doigt en plein tracé.

## REPRISE (30/12/2026)

Tour 4 LIVRÉ sur `main` (4625557, exécution 52665853156) : stabilité, cohérence, « Dessiner ». Le patron garde
« Visiter » (30/12). TOUR 5 OUVERT le 30/12, vague 1 : `testeur-finitions` et `testeur-documents` (que le
tour 3 n'avait pas eus) ; images dans `scratchpad/t5/`. Ensuite, par deux : scan et 3D ; électricien et plan 2D ; novice et simplicité ;
robustesse et concurrence.

Tour 5, corrigé : murs de face faux quand la cloison est dessinée avant le tour ; cour d'un U vue de dehors ; contrôle
de la cuisine sans meuble bas ; corde en travers des portes du DXF ; meuble hors des pièces laissé sur place par un étage qu'on
recale. Reste connu : « Scinder » après un mur percé puis une pièce glissée peut laisser un éclat de 5 mm, superposé à un mur
(`ouverte`, graine 520738260) ; le plan et les surfaces restent justes. Vague 1 terminée : finitions
(12 points, puis 6 retouches du designer) et mise en page du PDF (7 points). Restes connus des documents : (page de garde à 4 niveaux : fait)
(« Contenu du dossier » sur les cases) ; plateau équipé au 1:150 très chargé ; cotes « 0,40 m » des retours d'un petit décrochement
écrites à moitié sur le mur ; « Mesurer » coupé à 200 %. Vague 1 PUBLIÉE sur `main` (2430484,
exécution 52680836706). Vague 2 ouverte : `testeur-scan` et `testeur-3d` (images dans `scratchpad/t5/`), puis électricien et plan 2D, novice et
simplicité, robustesse et concurrence.

Tour 5, vagues 2 et 3 (30/12), PUBLIÉ : « Dessiner » (deux pièces sous le même numéro, contour penché par une cloison en biais, voir
`cadreDuTrace`) ; les sept constats 3D ; le scan (`prolongerLesBouts` : la pièce perdue pour un mur arrêté à 15 cm ; bilan « À compléter » ;
« Pièce non ajoutée » ; « Recalculer » qui répond ; « Recommencer » après un assemblage raté ; consignes jamais affichées retirées) ; page de
garde à quatre niveaux ; électricité, points 1 à 4 (plaque de la fiche en 6 mm² / 32 A, tableau hors salle d'eau et WC, prise du lave-linge
hors volumes, cuisine ouverte = séjour sur la surface moins 8 m² + six socles, d'après les guides Schneider et EDF).
Électricité, points 5 à 9 : LIVRÉS (30/12, `tour5elec`). Restes, multifilaire des circuits mêlés et
permutateur à 4 fils : corrigés le 01/01 (`tour8elecsuite`).
Idée notée, pas un défaut : encastrer la plaque dans un îlot (celle du catalogue est un meuble complet, elle se range à côté).
À voir sur iPhone : où RoomPlan arrête ses murs entre deux pièces ; l'avertissement « Il manque un mur » (natif, `trouDuContour`), muet
44 fois sur 48 dans les essais. Ensuite, par deux : plan 2D et novice ; simplicité et robustesse ; concurrence.

ÉTAT du 30/12, midi. `main` = 6317dcd : croix et torche communes (`BoutonRond`, `CroixFermer`), pannes signalées toutes seules
(`pannesAuto`, compte administrateur seulement, rien à téléverser), électricité 5 à 9, retouches du bilan. Compilation 52745835322 ; les Mac de
GitHub manquaient ce jour-là : « not acquired by Runner » n'est pas un défaut de l'app, relancer.
`superviseur-design` a REFUSÉ : ses constats sont dans `docs/qualite/design-30-12.md` (à effacer une fois tout traité). Deux correcteurs :
`tour/design-a` (fenêtres, plan) et `tour/design-b` (pages, puis l'outil `controle-design.js`). Ensuite : fusion, nouveau passage de
`superviseur-design` jusqu'à ACCEPTÉ, puis `superviseur-comprehension`, les autres domaines par deux, et `intendant`.

## Stabilité (30/12)

Le banc `hasarddesactions` tire des gestes au sort sur sept plans et vérifie tout après chacun ; `apreslegeste` garde les
cas trouvés. Pour chasser : `HASARD_SUITES=80 HASARD_GRAINE=<n>` (une minute). Juge neuf : 5,5, 7 puis 8,5/10 ; ses régressions sont corrigées et gardées dans `apreslegeste`. Retenir : ce qui tient à un mur ne
se reporte que par `surLesMorceaux` (étages superposés !) ; un geste ne jette que les
points d'annulation QU'IL a écrits ; à un coin, le voisin le plus d'équerre mène ; un plan de la bibliothèque se relit par
`relireLePlan`, jamais par `migrateSave` nu. Reste, rare : « Recalculer » peut changer une surface après un mur ajouté en
travers ; allonger un refend contre une cloison en biais (5° et plus) le laisse à son ancienne cote, la pièce est juste. Vu aussi : un mur
de moins de 6 mm naît parfois d'un tracé sur l'exemple (`tracer@658045769`) ; « Annuler » après avoir renommé le plan défait
le geste d'avant.

## 30/12 — passage du plan à la 3D, lumière, mobilier, contrôle design

Fait : la maquette arrive vue du dessus, posée sur le plan au pixel près (`vueSurLePlan`, `avanceDeLaCible`,
`construire` côté Swift) ; façades de la maquette à l'épaisseur du plan (`facadesEpaisses`) ; lumière plus chaude
et vitres claires ; mobilier refait ; « Hauteur sous plafond » et « Fusionner » règlent la pièce touchée ; un seul
geste plein par bandeau ; flèches qui ne couvrent plus un geste ; noms de pièces mieux posés.

Reste du contrôle design (refusé le 30/12, bloquants corrigés, à refaire passer) :
- Équiper le plafond : photos trouées (caméra, bouche de VMC, détecteur) en sombre ;
- mur choisi en 3D : les boutons cachent le nom de la pièce ;
- gros caractères : sous-titre de Meubler plus gros que le titre, « Édition » perd son accent ;
- noms longs posés hors de la pièce : leur trait barre encore la cote totale.
Traité ensuite : bas des fenêtres dans ce qui défile, en-têtes de JournalSheet, LaserSheet et ChoixScan, contour des
meubles du plan électrique. Écarté : grossir RJ45, LV, PL (le patron veut que le mot dézoome avec son symbole).

Second contrôle design (refusé, 8 bloquants corrigés, gardés par `controle3012`) : la rangée des gestes va par pages (`pagesDeGestes`) pour
qu'aucun ne soit coupé sous la flèche ; étiquettes de la maquette rangées dans leur pièce (`etiquettes3d`) ; cotes
de la vue du dessus au faîte des murs ; ronds du mur choisi jamais sur un nom ; nom de pièce qui s'écarte d'un meuble au
centimètre. Reste :
pastille « D'origine » des murs légèrement bleutée.

Troisième contrôle design (refusé, 3 bloquants sur les cotes 3D) et contrôle de compréhension (refusé, 2 bloquants), corrigés le 30/12 :
les cotes de la maquette cherchent leur place À L'ÉCRAN (`ui/cotesEcran` : hors de la maison, sans se croiser, sinon rien ;
éprouvé sous 36 angles et deux largeurs) ; les étiquettes de surface les évitent, se réduisent au nom, puis se taisent ;
une pièce accolée à une façade relevée ne la met plus de biais (`tenirLesFaces`, `faceTenue`) ; une ouverture se pose sur le
bout de mur touché et reste seule choisie ; l'en-tête nomme la pièce isolée en 3D. Gardé par `cotesecran` et `compris3012`.
Reste : « Cette pièce | Tout le logement » côte à côte dans Décorer ; « Porte » qui cache la fenêtre (voir le catalogue) ;
mots de métier hors électricité (retour, allège, retombée) ; 1,41 m sur le plan contre 1,48 m dans la carte d'un bout de mur.

Second contrôle de compréhension (refusé, 1 bloquant), corrigé le 30/12 : une pièce demandée depuis un BOUT de mur s'accole à son
mur entier et sa carte remplace celle du bout ; une pièce accolée puis retirée rend le mur qu'elle avait coupé, d'un seul tenant
(`recollerApresRetrait`, éprouvé contre chaque mur de l'exemple) ; « Caisson posé. » ; « Ajouter une pièce » a l'en-tête commun
(son aide passait sous la croix) et une seule phrase.

Demande du patron, 30/12 : « "sur la table" n'est pas compréhensible, enlève ce bouton […] place-le dans les "…" ». Fait : la pastille
quitte l'écran 3D ; le menu « ⋯ » dit « Voir en réalité augmentée » (« La maquette chez vous, par la caméra. »), et le bilan du scan aussi.

Quatrième contrôle design (refusé, 2 bloquants et 3 gênants), corrigé le 30/12 : les cotes de la maquette se mesurent sur les murs TELS QUE
DESSINÉS (façades épaissies), pas sur l'épaisseur brute ; une étiquette de surface garde son centre dans sa pièce, préfère rester sur
la maison, et tous les noms sans surface valent mieux qu'une pièce sans nom ; en 2D, un nom garde de l'air avec les meubles ; le bleu
d'un bout de mur tombe pile sur le noir ; les rangées de « Décorer » vont jusqu'aux bords, la carte suivante dépasse toujours.

Troisième contrôle de compréhension : ACCEPTÉ (30/12, version 1e082a1). Corrigé ensuite : depuis une cloison entre deux pièces, la feuille
ne promet plus « contre le mur choisi » et dit de toucher un mur EXTÉRIEUR ; la recherche de l'accueil trouve la réalité augmentée ;
« La scanner ou la choisir ». Reste, pour la livraison du catalogue : la pièce accolée part du début du mur, pas du bout touché.

Cinquième contrôle design : ACCEPTÉ (30/12, version 1e082a1). Corrigé ensuite : sous-titres d'« Ajouter une pièce » sur une ligne ; nom de
pièce ajusté à deux centimètres près ; chiffre écarté d'un trait plus court que lui. Reste : à 375, « Bureau » de l'exemple touche presque
sa chaise ; à 375, clavier ouvert, « Gabarits / Ajouter » passent dessous (à vérifier).

RETOURS DU PATRON SUR LA VERSION D'ESSAI (30/12). « Lors de l'inclinaison, l'intérieur perd son ombre » : une façade voilée n'écrit plus la
profondeur, SceneKit la retirait aussi de la carte d'ombre. Un double des murs, sans couleur (`noeudDesOmbres`), porte désormais l'ombre à lui
seul, le même sous tous les angles ; le ruban LED (bande et tube) n'en projette plus. « On voit le temps de chargement » : la maquette se monte
sous le plan au repos (0,7 s, doigt levé), à plat, invisible ; « 3D » n'a plus qu'à la déplier (au banc : 119 ms avant le départ, contre 346),
en 0,56 s au lieu de 0,72. Le mot « Glissez vers le haut » ne reste plus affiché de retour sur le plan.
« La visite n'est pas aussi réaliste que la 3D » : en cours, à part.

Patron, 30/12, 18 h 21 à 18 h 24. (1) « Message de sauvegarde sur l'accueil mal fait » : CORRIGÉ. Un `flex: 1` dans une pastille qui épouse son
contenu pèse zéro sur l'iPhone : TOUS les messages du haut étaient sans texte depuis le 29/12 (966c96e, publié). Le banc compte désormais comme
l'iPhone (`iphone.js`). (2) « Des textes touchent la barre du compteur », « le flash en gras même inactif » : CORRIGÉ. Apple écrit ses consignes de 40 à
88 points sous la marge ; compteur sur une ligne au-dessus, nos messages dessous. (3) Vidéo : au lâcher d'un zoom du plan 2D, l'épaisseur et la
clarté des traits sautent et les noms changent de place, 0,3 s après l'arrêt du doigt ; le mouvement, lui, tient 60 images par seconde. Confié à
`specialiste-plan-2d`. (4) « Un agent spécialisé dans le scan lidar » : `specialiste-lidar`. (5) « Tous les défauts dont je t'ai parlé auraient dû être
déjà trouvés par les agents, ils doivent s'améliorer » : `intendant`.

30/12/2026, scan LiDAR (spécialiste). Corrigé, Swift compilé, À VOIR SUR IPHONE : session tombée (chaud, trop grand, suivi perdu) = relevé gardé et
« Scan interrompu » ; passage raté en arrière-plan retenté à « Terminer » ; assemblage refusé = passage le plus complet + phrase au bilan ; caméra coupée
après « Terminer » en pause ; écran gardé allumé ; « Il manque un mur » voit les pans de plus de 3,50 m (12 % → 64 % des oublis simulés, 0 fausse alerte
sur 320) ; « Terminer » dégage la maquette d'Apple. Épreuve permanente : `justessescan`.
Reste : cloison relevée d'un seul côté = 3 à 13 % de surface en trop (simulé), attend un vrai relevé de deux pièces mesuré au mètre ; « Scanner une autre
pièce » repart d'un repère neuf, cause probable des assemblages refusés ; murs courbes et non rectangulaires ignorés ; porte du couloir 0,81 pour 0,83 m ;
taille du mur manquant fausse de plus de 50 cm une fois sur dix.
Les trois suivantes : épaisseur des cloisons lue dans le maillage ; même repère d'une pièce à l'autre ; scan gardé sur le disque à chaque pause.
Visite (30/12) : vrai jour calculé une fois à l'ouverture (`RoomScanJour.m`, `RoomScanJourVisite.swift`). À voir sur iPhone ; carrelage peut-être trop sombre.

Scan, relecture critique du même jour (contradicteur, drapeaux simulés 30 000 fois) : 9 points corrigés. Le grave : après un appel, le passage d'AVANT pouvait être
remplacé par celui d'après, sans un mot. Aussi : « Terminer » puis verrouiller (la seconde chance attend le premier plan), pièce vide annoncée « Excellent », fausse
alerte de perte, caméra derrière le panneau d'échec, écran jamais éteint, conseil impossible avant iOS 17, attente de 60 s au lieu de 20.
Leçon : un drapeau qui parle d'« un passage » doit dire LEQUEL ; toute réécriture du scan passe par une simulation des enchaînements avant d'être livrée.
Supposé, à voir sur iPhone : l'assemblage échoue en arrière-plan ; les données rendues avec une erreur suffisent à refaire le plan.

INTENDANT, 30/12. Les six défauts trouvés par le patron sont devenus huit leçons (`lecons.md`, dix au plus). Contrôles neufs, essayés sur l'ancien code : `flexquipesezero`,
`comme-iphone.js` (le moteur de mise en page de l'iPhone au banc), `controle-gestes.js` (film du geste, `--attente`), `cote-a-cote.js`, l'heure, l'encoche et la phrase d'Apple au banc.
Frères : message du haut coupé (« Recoin fermé… », grands caractères) → CORRIGÉ (`AstuceHote`, le bouton passe dessous) ; coin de cloison tiré contre une façade, qui penche puis se
redresse → confié au spécialiste du plan 2D. À corriger : textes coupés à 200 % (modèles de « Dessiner », « Meuble TV suspendu », « Scandinave », « Bord de mer », « Réalité augmentée » au
bilan). À mesurer au repos : « Visiter », « Meubler », retour en 2D. L'ombre de la 3D n'a aucun contrôle automatique : captures 15, 15b, 15c à ouvrir par paires.
Fautes du meneur : une version d'essai donnée avec deux verdicts sur cinq ; captures non refaites après les travaux 3D.

30/12, plan 2D, le lâcher invisible (spécialiste). Relevé du patron (vidéo) : au lâcher d'un zoom, les traits changeaient de clarté et les noms sautaient. Cause : image
agrandie sous les doigts, dessin à épaisseur fixe après. Le plan est maintenant une feuille qu'on agrandit d'un bloc (`feuilleDuPlan.ts`) : 66 traits sur 66 changeaient, aucun aujourd'hui.
Calcul au lâcher (processeur bridé) : glisser 400 → 41 ms, pincer 365 → 88 ; sur 30 pièces 1290 → 67 et 1550 → 260.
Coin tiré contre une façade : la cause annoncée (deux fonctions différentes) était fausse ; le dessin pendant le geste oubliait l'épaisseur de façade. Corrigé, pour quelques ms par image… à tort : trop lourd sur 30 pièces (82 ms par image sur GitHub, borne 80), à alléger avant livraison.
Pourquoi personne ne l'avait vu : l'épreuve du pincer suivait la PLACE du plan, jamais l'épaisseur des traits ni les noms.
Reste : iPhone réel ; allègement au-delà de ×3 à ×4 ; pincer en tournant sur gros plan (470 ms) ; à 375 le geste « meuble » de `controle-gestes.js` ne bouge rien.
Au patron : seuil avant que le plan tourne en pinçant ; élan au glissé et recadrage animé ?

30/12, texte plus grand. À 375 de large et 200 %, une vingtaine d'écrans coupaient ou cassaient leurs mots (« Reno/mmer », « Appare/nce », « 3,40 × 3,… », « Réalité augm… ») : corrigés.
Règle : là où la place est comptée, le mot plafonne et se resserre ; ailleurs, il prend ses lignes ; quand un mot ne tient pas dans une vignette, deux larges par rangée au lieu de trois.
La règle des bandeaux est écrite une fois, dans `StripBar` (`MOT_DE_PASTILLE`, `useLuDansLeBandeau`). Épreuve : `groscaracteres6`. Menu « 2 éléments ici » corrigé aussi ; le contrôle de design trouve
de nouveau pièce, mur et meuble à 375 (« SdE »). Reste : le bas du bilan à 375 en 200 % (page à redessiner).

iPhone simulé, 30/12 à 19 h 32 : l'ombre de la 3D tient dessus, tournée, inclinée et couchée ; la visite a son jour, son jardin et ses ombres. Le robot n'était pas allé dans la salle d'eau
(le bouton se nomme « Aller dans : … ») : corrigé, carrelage encore à juger. À regarder : fines lignes verticales en pointillé sur des murs, au banc seulement jusqu'ici ; l'arrivée dans une
pièce regarde la porte, pas la pièce (question « départ de la visite » en attente du patron).
Une planche à 200 % montrée sans légende a fait croire au patron que tout était cassé : toute planche porte la taille d'écran, la taille du texte et le thème.

Demande du patron, 30/12 au soir : « Tu n'as pas pensé à tout : les plinthes […] Mets un agent sur tout l'équipement normal d'un appartement/maison. Ajoute des meubles aussi dans ce sens pour combler un max de demandes. »
Livraison 3, partie de la livraison 2 : `tour7/logement` (plinthes d'abord, puis inventaire `logement.md` et autres absences du bâti ; pousse `tour/logement`) et `tour7/mobilier` (50 à 70 articles de catalogue ; pousse `tour/mobilier`).
Livraison 2 remise sur la livraison 1 : les portes coulissantes et le meneau se dessinent sur la feuille du plan (`mTraits`), la croix du mur garde sa touche en gelée. Suite complète à relancer.
Coin tiré et rotation allégés (38613e9), 30 pièces, millisecondes par image : coin 12,1 avant le nouveau zoom, 38,0 avec, 14,5 maintenant ; rotation 13,2, 43,9, 16,8. La borne de 80 n'a pas bougé. Le geste cherchait à chaque image où écrire le nom des pièces, que personne ne lit en vol.
Suite pour le spécialiste 2D : le lâcher du coin (environ 370 ms, déjà long avant) cherche la place des trente noms et compte deux fois les pièces fermées ; la première image du geste ; à essayer sur un vrai iPhone.

iPhone simulé, 30/12 à 20 h 18 (d49fd2d) : salle d'eau et chambre vues. Carrelage gris clair aux joints nets, pas trop sombre ; ombres au sol justes ; aucune ligne en pointillé sur les murs (défaut du banc seulement). À reprendre : tache de soleil trop floue sur le mur de la salle d'eau ; ni faïence ni plinthe (confié à `specialiste-logement`).
Version d'essai 89ceb3b : suite verte sur GitHub (6777), coin tiré 23,7 ms sur 30 pièces.

Superviseur design sur 89ceb3b : REFUSÉ, à taille de texte NORMALE. Corrigé : la pastille du compteur passait sous la croix et l'éclair (jusqu'à 393 de large avec des nombres à deux chiffres) ; les meubles y cèdent leur place sous 400 de large, le « +1 » ne monte plus sous l'heure ; au bilan, « Réalité augmentée » tombait à 10,5 points à côté de « Voir en 3D » à 15,5.
C'était la « disproportion » du patron, ou une partie : en comparant 31f12fa à 89ceb3b, le défaut était dans les DEUX images, et je l'ai donné pour bon. Comparer à la version PUBLIÉE, et regarder l'image pour elle-même.
`controle-design.js` mesure maintenant la pastille d'un texte, pas seulement ses lettres (il signale l'ancien écran), et a un départ `scan-plein`. En cours chez le spécialiste 2D : lâcher au-delà de ×2,4, cotes trop grosses au zoom, sens de lecture à gauche, « Bureau » contre sa chaise.

Superviseur fonctionnalité sur 1409b9a : REFUSÉ. Quitter la 3D autrement que par sa pastille (« Meubler », un constat) laissait la page blanche : la montée efface le plan, un seul chemin de retour le rallumait. Corrigé par une règle unique (`vue` 2D et aucun passage : plan visible), gardée par `quitterla3d`. Corrigé aussi : barre restée pâle quand la vue change pendant son fondu (18 essais au banc de 0 à 400 ms, 0 mal ; ancien code : 10 sur 36) ; zone morte au doigt là où un meuble avait été lâché ; « Tracer des murs » et « Ajouter un mur » depuis la 3D reviennent au plan.
Leçon : un état visible qui se cache à un endroit et se rallume à un autre finit par rester caché. L'écrire comme une règle sur l'état, jamais comme une étape d'une animation ; et suivre TOUTES les sorties d'un mode, pas celle qu'on a en tête.
Reste à lui faire essayer : étage, messages du haut, pause du scan, enregistrer et rouvrir, exports. « Ajouter un mur » promet « En tapant sa longueur » et pose, sur un contour fermé, un mur d'un mètre au milieu sans rien demander.

30/12, le logement (spécialiste). Relevé du patron : « Tu n'as pas pensé à tout : les plinthes ». Elles viennent seules en 3D et en visite, avec le sol sous les portes, la barre de seuil,
la crédence, la faïence de douche et de baignoire. Garage, balcon et buanderie n'ont plus de parquet. Rien en 2D ni dans les documents, sauf ce parquet retiré. Rien en Swift.
Coût mesuré, 30 pièces : bâti 4 624 → 5 212 triangles, cuisson du jour +7 % de points. Inventaire complet : `logement.md`.
Relecture de fluidité, refusé puis corrigé : le sol sous les portes était posé en double (30 pièces : 89 → 137 lots de dessin en 3D, 40 → 98 sans meubles) et la faïence refaisait
toutes les arêtes à chaque douche déplacée (8 → 165 ms). Lots revenus exactement à avant, arêtes gardées. Leçon : compter les LOTS DE DESSIN, pas seulement les triangles.
Pourquoi personne ne l'avait vu : chacun jugeait ce qui est dessiné, personne ne dressait la liste de ce qui devrait l'être.
Carreaux de la faïence (accord du patron) : joints taillés dans le panneau, aucune image, rien en Swift. 30 pièces : 6 160 → 7 096 triangles, 126 lots de dessin en visite, aucun de plus.
Garde-corps du balcon (accord du patron) : une nature de mur de plus, posée d'office sur les seuls murs tracés à la main d'une pièce qu'on nomme balcon. Un lot de dessin de plus (65 → 66 en 3D, 67 → 68 en visite), 608 triangles pour 7,80 m, points de jour 49 022 → 46 261. Aucune surface, aucun périmètre, aucune cote de mur ne bouge ; le hors tout s'arrête aux façades, la surface à peindre perd le garde-corps. Trouvé en route : une porte-fenêtre restait murée vue du séjour quand le balcon a son propre mur à quelques centimètres de la façade.
Volets au choix de la fenêtre (accord du patron) : tous dans un seul maillage, un lot de dessin de plus pour le logement entier (64 → 65 en 3D, 66 → 67 en visite ; 30 pièces : 89 → 90, 126 → 127), 552 triangles pour cinq fenêtres, 3 420 pour trente ; sans volet, rien ne bouge. Leur placement coûte 5 ms pour trente fenêtres. Un battant qui n'a pas sa place contre la façade se plie en deux, sinon reste d'équerre : jamais devant la fenêtre voisine. Le coffre relevé et la commande électrique restent à part, rien ne se crée seul.
Les trois suivantes : appui de fenêtre dehors ; garde-corps d'escalier ; volets coulissants, si on les demande.
Demande du patron, 30/12 au soir : « Tu n'as pas pensé à tout : les plinthes […] Mets un agent sur tout l'équipement normal d'un appartement/maison. Ajoute des meubles aussi dans ce sens pour combler un max de demandes. »
Livraison 3, partie de la livraison 2 : `tour7/logement` (plinthes d'abord, puis inventaire `logement.md` et autres absences du bâti ; pousse `tour/logement`) et `tour7/mobilier` (50 à 70 articles de catalogue ; pousse `tour/mobilier`).
Livraison 2 remise sur la livraison 1 : les portes coulissantes et le meneau se dessinent sur la feuille du plan (`mTraits`), la croix du mur garde sa touche en gelée. Suite complète à relancer.

Retouches du balcon et des volets, 30/12 au soir. Messages sur une ligne à 375 : « Garde-corps posé. · Garder le mur », « Volets battants · Partout » (tous les étages). Les cotes de façade se comptent depuis les battants rabattus : l'écart passe de 1,1 à 2,8 points à 3,8 au moins, à 375, 390 et 402, et il reste 6,6 points jusqu'aux cotes hors tout.
Pour `specialiste-plan-2d`, défaut ANCIEN (même mesure sur 9c8e9fd, avant ce lot, avec n'importe quel message) : à 375 × 667, sur le mur du haut d'un balcon tracé devant la façade, le message (81 à 131 points) couvre 13 des 30 points des ronds « tourner » et « retirer » (118 à 148), pendant 3 s, 5 s avec un bouton. À 390 × 844 et 402 × 874, rien : 39 et 48 points d'air. Les ronds sont là parce que leur flanc habituel, dans la pièce, porte son nom. Non corrigé ici : les écarter d'un message qui passe les ferait bouger deux fois sous le doigt. Piste : garder au plan, à petit écran, la hauteur d'un message au-dessus du premier mur.

Portes et placards, 31/12 (`tour7/menuiseries`). Photo du patron : dressing fermé, deux panneaux pleins du sol au plafond ; l'app l'avait reconnu, et dessinait trois panneaux, un miroir et des poignées.
Pourquoi pas vu : on contrôlait que la façade était RECONNUE (elle ne battait plus, ne comptait plus pour une porte), jamais qu'elle RESSEMBLAIT à une vraie. Contrôle : `facadedeuxpanneaux`, le nombre de panneaux comparé dans chaque dessin. Frères trouvés sur la grille (16 largeurs, 4 hauteurs, ouverte et fermée, 4 fonds) : la porte double restée ouverte n'avait qu'un battant, jusqu'à 2 m ; un dressing derrière une porte de 2,20 m devenait une baie vitrée ; un choix fait à la main était repris au passage suivant.
Décisions : l'app décide seule, aucune question sur une porte ou un placard ; un miroir ne se devine jamais ; 1,10 m, c'est deux vantaux.
Questions : aucune sur les 180 plans d'épreuve (71 avec fenêtre) ; ce sont des plans d'essai, pas 180 logements. Coût en 3D : façade à deux panneaux 102 triangles, double coulissante 588, double vitrée 848, double porte d'entrée 888.
À savoir : la 3D ne montre pas si la porte était ouverte ou fermée au scan. Entre deux pièces elle est dessinée ouverte (on y marche), une façade de placard fermée.

Le blanc des menuiseries, 31/12 (`tour7/menuiseries`). Façade blanche chez le patron, grise dans la visite : 174 à 196, à côté d'un mur à 230. Le jour calculé n'y était pour rien. Deux causes : leur blanc était tassé comme celui des meubles (`adoucirLeBlanc`, réglé avant le jour calculé), et les lampes fixes, faibles sur une face debout, passaient une seconde fois sur un jour déjà compté. Portes, fenêtres et placards blancs ont maintenant la teinte et la lumière de la plinthe (`CODE_MENUISERIE`) : 238, jamais plus que leur teinte. Meubles, maquette et lampes : pas un nombre ne change. Un lot de dessin de plus en visite (39 → 40 sur l'exemple).
Et l'ombre de l'angle du sol montait jusqu'au plafond : un panneau n'avait de sommets qu'à ses deux bouts. Un rang à 30 cm de chacun ; la leçon vaut pour toute grande surface plane posée en « meuble ».
Le Swift fait les mêmes sommes, à la lecture ; aucune capture de l'iPhone ne le prouve encore : `clair-60-visite` est prise avant que la 3D ne s'affiche. À corriger dans les captures.
La pièce derrière la double porte s'appelle « Dressing ». Placard à portes battantes : « Coulisse » dans la barre. Une ouverture choisie restait bleue après « Terminer ».

Réalisme de la 3D, 31/12 (`tour8/realisme`). Écrit sans rien exécuter, puis compté et rendu chez GitHub (branche d'essai `essai/realisme-planche`, jamais fusionnée).
Vignettes : la lumière tournait le dos aux façades (58 % de leur teinte, 86 maintenant) ; en thème sombre seulement, les noirs remontent. Points gris près des fenêtres : une arête longue du trumeau contre trois courtes à côté ; le trumeau se coud aux coins des baies, 8 triangles par fenêtre, 4 par porte. Baignoire et lavabo d'une seule peau ; baignoire îlot sans carreaux au mur.
Triangles, vérifiés par le programme sur l'ancien et le nouveau code : baignoire 370 → 344, lavabo 534 → 502, meuble bas de 1,20 m 468 → 334, évier 896 → 618, armoire 312 → 222, chaise 394 → 294 (chaque pied avant était posé deux fois, au même endroit ; la méridienne du canapé d’angle aussi, 48 de moins), fauteuil de bureau 708 → 680. Catalogue entier : 122 785 → 118 573, aucun article plus lourd, aucune matière de plus.
Vus en grand et gardés : baignoire, chaise, fauteuil de bureau. Les poignées étrier sortaient en trait blanc : au-delà de 0,5 de métal, le natif ne plafonne pas la couleur. Inox brossé à 0,45, teinte soutenue : il ne dépasse plus sa teinte et 15 %, sous aucune lampe.

Ce qui se voit au premier coup d'œil, 31/12 (`tour8/realisme-2`, vu sur l'iPhone simulé, de jour). Les meubles blancs sortaient gris béton : la laque et la céramique claires prennent la règle des menuiseries (jamais plus clair que leur teinte) et gardent l'ombre du bas ; foncés et maquette inchangés. Réfrigérateur en acier brossé : bande claire peinte dans le jour des sommets, joint noir, arêtes rondes. Armoire : deux vantaux à cadre et leurs poignées. Lave-linge : bandeau, porte et socle séparés.
Compte : armoire 1,50 m 222 → 210 triangles, réfrigérateur 154 → 180, lave-linge 612 → 522 ; logement d'exemple en visite 15 948 → 15 850 et 36 → 34 appels de dessin.

Bibliothèque, 31/12 (`tour8/bibliotheque`). Relevé du patron : « les livres sont beaucoup trop enfoncés à l'intérieur des étagères ». Ils partaient du FOND du meuble ; ils s'alignent à 2 ou 3 cm du bord, quelle que soit la profondeur relevée. Six compositions tournent d'une tablette à l'autre (pile, boîte, cadre et plante, serre-livres, rangée pleine) ; un montant au plus tous les mètres ; le fond passe devant la plinthe du mur, qui le traversait d'un trait blanc.
Moyenne de vingt tirages : bibliothèque 1 099 → 1 085 triangles, étagère murale 338 → 204, flottante 405 → 239, casiers 4×4 699 → 903 (une case vide sur cinq au lieu d'une sur trois) ; catalogue plus léger. Entre deux livres d'une série, les côtés ne se fabriquent pas : c'est ce qui paie le reste.

Cuisine, table, chaise, 31/12 (`tour8/trois-meubles`). Les vingt-quatre meubles les plus posés rendus un à un, à 1,60 m d'œil ; les trois pires refaits. Cuisine : chaque façade se veinait dans sa longueur, une porte en travers à côté d'une porte debout ; tout monte (`debout`), la colonne four prend les façades de la ligne et une plinthe en retrait, la cuve passe sous le plan. Table : `bloc` gardait le fil de la pièce d'avant, les pieds étaient veinés en travers ; pieds carrés aux arêtes abattues (`poteau`), qui s'affinent. Chaise : montants coudés, galette bombée, dossier incliné aux angles ronds. Lit : le plaid et la couette étaient au même nu et se perçaient. Table ronde : `tour` gardait lui aussi le fil du pied, le socle montrait un disque veiné au milieu.
Compte : colonne four 246 → 206 triangles, table 140 → 180, chaise 294 → 292, lit et meubles bas inchangés ; catalogue +0,1 %. Gardés après examen : canapés, fauteuils, méridienne, table ronde, tabouret.

Évier et lave-linge, 01/01 (`tour8/evier-lave-linge`). Relevé du patron : « l'évier semble être mal fait ». La cuve lue au scan, sans modèle, recevait le lavabo de céramique posé sur un plan plein : blanc sur blanc, sans fond. `cuisineRelevee` la range désormais en module d'évier ; le modèle est refait (`evierDeCuisine`) : feuille d'inox, cuve de 18 cm qui s'assombrit vers le fond, bonde à panier, égouttoir dès 74 cm de meuble, mitigeur sur sa plage. Juste de 50 cm à 1,20 m. Évier 504 → 678 triangles, double 890 → 1 046.

Salle de bains relevée, 01/01 (`tour8/salle-de-bains-vraie`). Jugée sur un scan simulé (`?scan=bains` au banc : trois pièces d'eau, boîtes brunes, dos à la pièce), pas sur les modèles du catalogue. RoomPlan rend deux boîtes pour une vasque et son meuble : on dessinait une commode sur pieds et un lavabo plat posé dessus. `salleDeBainsRelevee` n'en fait qu'un, moulé ou posé selon l'écart lu (`Vasque`). Une boîte de 42 cm est une cuvette suspendue, plus un WC de poupée ; sa plaque va au mur s'il y en a un (`MurDerriere`). Une baignoire relevée en long se tourne, et son bec coule dans la cuve, au bout qui touche un mur (`BaignoireMur`). Un lavabo perché a un vrai fond. WC caréné. La céramique ne prend plus le brun de nuit. Une cuve lue jusqu'au sol, large de 50 cm et plus, reçoit un meuble. Catalogue 118 900 → 118 634 triangles. Épreuve : `salledebainsrelevee`.
Un appareil ménager lu de nuit sortait brun : `teinteDAppareil` ne choisit qu'entre blanc, inox et noir, sauf couleur franche ; une couleur choisie à la main passe devant. Le lave-linge a bien sa façade : RoomPlan l'avait tourné vers le mur. Le grand meuble haut brun a bien ses portes, on le voyait par le dessus et le bout. Essayé et retiré : un jour sombre entre porte et caisson, invisible sur un meuble foncé, et un lot de dessin de plus. Un lave-linge glissé sous le plan (`SousPlan`) compte dans la cuisine : la crédence s'arrêtait net derrière l'évier.

Chambre et séjour relevés, 01/01 (`tour8/chambre-sejour-vrais`, banc `?scan=sejour`). Du plus au moins gênant : une commode de chambre de 50 cm de fond sortait en meuble bas de cuisine, plan de travail compris ; l'armoire lue en deux boîtes faisait deux placards de hauteurs différentes ; armoire, canapé, étagères restaient presque noirs contre des murs rendus à la lumière ; le meuble TV était un buffet à portes blanches ; le bureau une table à manger ; un fauteuil une chaise élargie ; une télé au mur sous 90 cm gardait un pied dans le vide. `piecesDeVie.ts` : `reunirLesRangements` à l'arrivée du scan, `dessinDuMeuble` au dessin, d'après les voisins. Rien ne s'écrit dans le plan : les plans déjà faits en profitent, sans nouveau format (sauf l'armoire réunie, pour les scans neufs). Un meuble nommé au catalogue, une cuisine, une salle d'eau ne passent pas par là.
Les meubles reçoivent le gain de pénombre des murs (`eclairerLeReleve`), le même pour tout le logement ; de jour il ne change rien. Un brun terne que la balance des blancs pousse au mauve redevient brun (`sansMauve`). Une façade brune garde son fil, une grise ou une blanche est une laque (`matiereDeFacade`). Scène du banc : 9 526 → 10 006 triangles, 34 → 32 lots ; catalogue 118 634 → 118 228. Un lavabo de moins de 50 cm relevé jusqu'au sol reste sans meuble ; entre 50 et 60 cm, une colonne recevrait encore un meuble, le scan ne dit pas la différence. Un lit relevé sans tête n'en reçoit pas.

Le reflet du miroir, essai du 01/01 (`essai/chambre-sejour-vrais`, jamais fusionné). Un second rendu depuis l'œil passé derrière la glace, lu par la matière du miroir : reflet juste, 512 points suffisent (1 024 n'apporte rien à l'œil). Deux pièges : `usesReverseZ = false` sur ce second rendu vide toute la visite, et `projectionTransform` est pris tel quel, donc à écrire en profondeur inversée, sinon le plus lointain gagne.

La visite vide, 01/01 (même branche). Vu deux fois sur l'iPhone simulé : « Visiter » ouvrait sur un pré et un ciel, sans murs. Rien ne se perdait : le voile « Préparation de la visite… » se levait au bout de 2,5 s, prêt ou non. À froid, la maquette préparée d'avance met jusqu'à 19 s, et la visite attend derrière elle dans la même file (`chantier`) ; première image 7 s après l'entrée. Le voile tient maintenant jusqu'à l'image annoncée (`SECOURS_PREMIERE_IMAGE`, 20 s). Un fond de pré vert olive est le ciel d'attente (`imageDuCiel`) : le logement n'est pas encore là. Revu une fois ensuite, logement absent une minute après « Visiter », au premier lancement d'un simulateur à peine démarré ; pas reproduit en neuf démarrages à froid tracés. Cause inconnue : la construction de la maquette, devant la visite dans la file, a pris une fois 16 s au lieu de 1,5 s.

Couleur des murs, 31/12 (`tour8/couleur-des-murs`). Un soir de scan, le mur de la fenêtre sort brun presque noir : c'était le rideau. La baie votait, son rideau aussi, et une case jamais vue reprend la médiane du mur : le rideau votait encore. `couleursMurs.ts` écarte la baie, 45 cm de chaque côté d'une fenêtre, et les cases jamais vues ; un mur qui n'est pas sûr prend la teinte de ses voisins de pièce, sinon celle du bâti.
La pénombre se compense d'un seul gain, si la surface la plus claire du logement est entre 35 et 62 de clarté et sans couleur franche. Un mur foncé vu de bout en bout reste foncé. Vaut pour les plans déjà enregistrés. Reste : un rideau de mur à mur, vu en entier, ressemble à une peinture foncée ; seule la profondeur le dirait, donc le natif.

Au scan (`tour8/couleur-au-scan`, `RoomScanPeinture.swift`) : `texture.cases` dit ce que vaut chaque case, jamais vue, mur, baie, ou devant le mur. Avec chaque couleur, le relevé garde de combien le point est devant le plan de RoomPlan ; la vraie face est l'écart le plus reculé qui revient sur un cinquième des cases, et ce qui la dépasse de 3 cm est un rideau. Ne pas resserrer le seuil de 8 cm : le plan se trompe de plusieurs centimètres. `color` et `texels` ne changent pas.

Bibliothèque, retouches du 31/12 (`tour8/bibliotheque-2`). Cinq à dix livres pareils se lisaient comme un bloc rayé : trois au plus à la suite, d'épaisseurs différentes, un seul le plus souvent. Un flanc que le voisin cache ne se fabrique plus (bibliothèque : 1 077 triangles). Le meuble flottait : la plinthe touchait bien le sol, mais à 3 cm en retrait la tablette du bas la cachait (1 cm maintenant), et l'ombre de contact, une image étirée sur toute la largeur, s'éteignait aux angles. Ses bouts s'arrondissent désormais sur la profondeur : quatre triangles de plus par meuble long, et cela vaut pour tous (buffets, canapés, armoires).
Vu sur image seulement : l'étoile allégée du fauteuil de bureau passait pour un socle plein, un carré noir au sol (`assiseDe`, seuil de 3 à 4 cm). Et chaque caisson d'une cuisine posait son ombre arrondie, un feston de taches sous le plan : contre un voisin, l'ombre se coupe au milieu du joint, deux triangles de plus aux bouts, aucun entre deux voisins.
Points en ligne sur les coussins et tirets d'un mur : le lissage du navigateur d'essai, pas l'app. Sans lissage, il n'en reste aucun à ces endroits. Ne plus les signaler sur une image du banc. Vérifié sur l'iPhone simulé (plaid, coussins, mur du séjour) : rien, ni avant ni après. Les points gris près des fenêtres n'y sont pas non plus, même avant : la couture ne se juge qu'au banc.

Passage 2D / 3D, 31/12 (`tour8/passage`). Relevé du patron : « on voit une coupure rapide (disparition puis réapparition du plan) ». Filmé sur l'iPhone simulé, ancien code, « 3D » touché dès l'ouverture : la maison s'affiche 15 % trop petite à la fin, puis reprend sa taille ; pareil à 30 pièces ; « Réduire les animations », au retour, montre une page blanche.
Quatre causes : le cadrage de la maquette posé après l'arrivée ; « prête » dit par une image commencée AVANT que la maison soit accrochée, ou par le secours de 8 s ; la vue 3D retirée de la fenêtre et remise à chaque passage, pour un changement de style ; le pivot et la hauteur écrits l'un après l'autre, d'où une image à pleine hauteur au milieu du repli (7 retours sur 18).
Désormais : une seule course, menée par la carte graphique, partie à l'appui (`passerLaMaquette`) ; elle dit elle-même sa fin ; un appui en route repart de là où l'on est ; plan et maquette restent montés l'un sur l'autre, seul leur voile change. Aller 340 ms (560 + 80 avant), retour 280 à 440 (jusqu'à 760 avant). Tout est dans `ui/passageMaquette.ts`.
Contrôles : `passagefluide` (l'écran relu toutes les 20 ms, vu échouer sur l'ancien code) ; le film et le journal de la carte graphique, `tools/film-passage`, dans les captures. Le film seul ne suffit pas : le Mac de GitHub manque des images, et son heure s'écarte d'une seconde de celle du doigt. Une première mesure fondée sur cette heure criait autant avant qu'après : jetée.

L'interrupteur à l'entrée, 31/12 (`tour8/placement-elec`). Porte près d'un angle : il partait derrière la tête de lit. « Normes auto », « Idées d'éclairage » et « Poser l'interrupteur » avaient chacun leur repli ; ils suivent la même règle (`commandesDEntree`). Contrôles : `interrupteuralaporte`, et `ordreeclairagenormes` pour les lampes choisies avant « Normes auto ».
Sur 1 751 pièces au hasard, meubles jetés n'importe où, gond par défaut puis l'autre : sans interrupteur, 32 et 32 avant, 27 et 29 après. La voiture garée ne cache plus la place, et une bande de mur de quarante centimètres suffit.
Les 12 pièces qui en avaient un avant et n'en ont plus, vues une à une, tirages 170, 487, 603, 1033, 1098, 1459, 1515, 1536, 1615, 1727, 1923, 1938 : porte percée dans un mur de moins de 1,20 m (4), porte barrée par un lit, un canapé ou une bibliothèque (3), deux portes face à face dans un placard ou des toilettes (2), douche à l'italienne au bord de la porte (1), porte entre une fenêtre et une table (1). Discutable, une seule : la 1615, un dressing de 1,25 m de large avec 31 cm de mur entre l'angle et la fenêtre ; il s'y pose à la main, ou dehors.

Deux groupes de lampes, deux accès, 31/12 (`tour8/placement-elec-2`). Le double allumage des idées d'éclairage devenait un seul va-et-vient et mélangeait les groupes : il y en a un par groupe, deux mécanismes sous une plaque double à chaque accès (`secondesCommandes`). La lampe dit sa touche (`touche`). Contrôle : `doubleallumage`, commandes, fils et achats comptés dans les deux ordres.
Reste tel quel, et « Normes auto » le dit : le double allumage d'un plan d'avant, dont rien ne dit quelle touche allume quoi. À savoir : dans la visite, un double allumage allume encore toutes ses lampes d'un appui.
Hors du mode Électricité, une idée d'éclairage ne sépare rien : les commandes de l'électricien n'y gagnent aucun mécanisme (`electricite`, épreuve `lampessansmecanisme`).

Chauffage et antenne, 01/01 (`tour8/tableau-stable`). Le texte en vigueur est la série NF C 15-100 publiée le 23/08/2024 ; les réseaux de communication sont dans sa partie 11, vendue par l'AFNOR : non lue. Ce qui suit vient des guides de fabricants, lus par extraits.
- Coaxial : « La distribution des signaux TV à travers un câblage coaxial peut, selon le choix du maître d'ouvrage, venir compléter le réseau sur paires torsadées » (guide Hager QZD218) ; « optionnelle » (guide Schneider, 09/2024) ; « une installation coaxiale complémentaire reste possible » (guide Legrand, révision du 23/08/2024). « Normes auto » n'en pose donc plus : les deux RJ45 du séjour portent la télévision. Le socle TV reste dans la liste, pour qui le veut.
- Chauffage : la norme n'impose pas de chauffage électrique. Quand il y en a, un circuit à lui (guide Legrand) et une sortie de câble. Un radiateur ou un climatiseur fixe posé au plan reçoit la sienne ; avec une chaudière ou une pompe à chaleur, les radiateurs sont à eau et rien ne se pose. Sans radiateur au plan, rien ne se devine : aucune source ne dit où, et le plan ne sait pas l'énergie.

« Normes auto » sur des pièces relevées, 01/01 (scans simulés `cuisine`, `bains`, `t2`, épreuve `placementreleve`). Ce qu'un électricien déplacerait, du plus au moins gênant :
1. Chambre : le lit relevé à 40 cm du mur (la boîte s'arrête au matelas) n'avait ni prise ni commande à sa tête. Corrigé : 60 cm admis.
2. Salle de bains : l'interrupteur passait derrière la fenêtre, à 1,40 m de la porte ; la bande de 23 cm entre les deux le porte. Corrigé.
3. Cuisine : une boîte relevée à l'envers faisait sortir la 32 A et la prise du réfrigérateur sur le mur d'à côté, et le four attendait derrière le lave-linge. Corrigé.
4. « washerDryer », le seul mot de l'iPhone pour les deux, devenait un sèche-linge : circuit et mots faux. Corrigé.
5. Le compte rendu disait « Tableau électrique : Salle d'eau » pour un tableau posé côté entrée de la cloison. Corrigé.
6. La télévision face au lit tombait devant la fenêtre : juste à côté maintenant.
Les deux restes (studio nommé « Chambre », télévision derrière une table) : corrigés, voir « Normes auto comprend le logement ».
Numéros : `tableauvivant` rendait 14 au lieu de 13 quand deux disjoncteurs clipsés dans la même milliseconde tiraient les mêmes trois lettres (1 fois sur 3 600 attendue, 3 sur 30 000 mesurées). Tout ce que l'app numérote passe désormais par `numeroNeuf` ou `marqueNeuve` (heure, rang dans la séance, hasard) : murs, baies, pièces, meubles, appareils, lampes, notes, mesures, photos, plans, dossiers, et la marque d'un relevé ajouté à un autre. Épreuve `numerosuniques`, heure et hasard arrêtés ; elle refuse aussi qu'un fichier refasse un numéro dans son coin. Les murs et meubles du scan gardent l'identifiant de RoomPlan.
Un plan déjà enregistré qui porte deux fois le même numéro se répare à l'ouverture (`sansDoublon`, à chaque lancement, sans toucher à `SCHEMA_PLAN`) : le second devient `…~2`, rien ne part ni ne bouge, et lampe, circuit, rangée et mur retrouvent le leur. Sur le T2 relevé, les 35 paires d'appareils de même sorte mises au même numéro reviennent toutes à l'identique. Coût : 4 ms pour deux cents plans, que leur lecture prend en 21 (au poste, pas sur un iPhone).

Idées de meubles, 01/01/2027 (`tour8/idees-meubles`). Le moteur de pose dit OÙ un meuble tient ; `ideesDeMeubles` dit QUOI mettre et comment vivre la pièce (un programme par façon de vivre, essayé, noté, écarté s'il ressemble à un autre). `pieceAVivre` lit le plan et tient la règle de la pièce déjà meublée : chaque meuble d'une idée porte son empreinte (`idee`), et cesse de lui appartenir dès qu'on le touche. Contrôles : `ideesdemeubles`, et `tools/meubles/tirage.ts`, dont le juge ne connaît pas le moteur (2 300 idées au hasard, aucune faute).
À savoir : tourner ou déplacer toute la pièce change aussi l'empreinte ; ses meubles deviennent alors ceux de la personne, et une seconde idée vient autour au lieu de remplacer.

Idées de meubles et catalogue, 01/01/2027. Un article nouveau n'a pas de rôle tout seul : sans ligne dans `ROLES` (`ideesDeMeubles`), une chaise ou une télé posée par la personne ne compte pas, et l'idée en rajoute une. `node tools/eclairage/lancer.mjs ../meubles/couverture.ts` montre le rôle de tout le catalogue ; une épreuve refuse un siège, un lit, une table ou une télé oubliés. Une matière choisie (`Plateau:marbre`) passe devant la teinte de l'ambiance.

Décorer comme un jeu, 01/01/2027 (`tour8/decorer-au-doigt`, votes 51 et 52). Face au mur, toucher un objet fait venir le mur (`vueDePres`), toucher le mur vide le fait reculer. Dans « Décorer », un mur se touche et se peint (`setMursAccent`), la lune montre le soir avec les lampes du plan, le doigt gardé (ou « Avant ») montre la pièce de l'ouverture. Au mur, « Régler » : pouces d'une télé, taille d'un cadre ou d'un miroir, « Mur de cadres ». Ce qui répond à un besoin ne part plus avec « Remplacer mes meubles » (`repondAUnBesoin`). Contrôles : `vuedumur`, `aumurgeste`, `decoreraudoigt`, `regleraumur` (chaque article du mur, chaque choix, quatre murs), `ideesdemeubles`. À savoir, et la suite :
1. Un mur de cadres est fait de vraies affiches, liées par l'attribut `Ensemble:` (`ensembleDeCadres`) ; il n'est un seul objet que face au mur. Sur le plan et en 3D, on prend encore un cadre à la fois.
2. L'article `murDeCadres` (d'une seule pièce) ne sert plus qu'aux plans déjà faits : « Choisir chaque cadre » le défait. Un nouvel article de mur se donne une taille dans `TAILLES`, celle où il arrive comprise.
3. Une matière jamais choisie ne coche aucune pastille (image d'un tableau, bois d'un cadre) : dire « D'origine », ou cocher ce qu'on voit.
4. En très grand texte, une distance peut s'écarter de son trait, reliée par un pointillé ; sur 375 × 667, le pavé de chiffres couvre le bas du mur.
5. Le soir dore aussi les murs peints et les sols, donc les idées d'éclairage à l'essai (`dorer`, `maquette.ts`).
6. Chaise haute et table à langer partent encore avec « Remplacer » : le vote 52 ne les nomme pas.
7. Sans lampe dans la pièce, la lune mène aux idées d'éclairage ; elle ne montre jamais une pièce noire.
8. La fluidité du mur qui vient et du doigt gardé n'a été jugée qu'au banc web : à sentir sur l'iPhone.

La baie de nuit, 01/01/2027 (`tour8/baie-de-nuit`). Relevé du patron : « la baie vitrée a été considérée comme une porte double, peut-être parce qu'il fait nuit dehors ». La nuit n'y était pour rien : une pièce qui ne se referme pas ne dit pas ce qui est dehors, et l'app n'écoutait alors que la largeur, 1,80 m ou rien. Pourquoi pas vu : nos grilles ne posaient que des pièces refermées. Elles en ont désormais des ouvertes (`baiedenuit`).
La nuit laisse pourtant une trace, lue dans les points du même relevé : l'iPhone doute de la vitre, jamais du mur nu (`vitresDuScan`). Elle compte pour un point, lue seulement quand une largeur se dispute, 11 à 32 ms au banc.
Une fausse baie corrigée du même coup : la double porte de 1,60 m vers un couloir aperçu, ou dont on n'a que le mur d'en face.

La 3D prête après un scan, 01/01/2027 (`tour8/pret-apres-scan`, `tour8/attente-3d`). Le fil principal se figeait de 3 à 7 s derrière un verrou de SceneKit : toute écriture attend la fin de la première image. La vue se place d'abord, et ne reçoit sa scène qu'ensuite. Sur l'exemple, « Visiter » passe de dix gels de plus d'une seconde sur dix (pire 6,4 s) à un sur dix (1,5 s) ; quitter, de 3,2 s à 0,1 s. L'attente totale n'a pas changé : environ 10 s au simulateur, d'où le plan qui respire et son mot. « Visiter » tout de suite après « 3D » revient au plan si la 3D n'est pas venue.
EN SUSPENS, le gel restant de 1 à 1,5 s, environ une ouverture de la 3D sur deux. Cause lue dans les piles : quand la maquette sort de son abri, `setFrame` ou `addSubview` change la marge sûre ou les traits, et `-[SCNRenderer _setInterfaceOrientation:]` attend le verrou de la deuxième image. Cette image ne compile plus rien : aucun programme après la première. Piste : donner à l'abri la taille et les marges définitives, ou attendre la deuxième image avant de sortir.
EN SUSPENS, l'attente. Programmes Metal comptés à l'exemple : 25 pour la maquette (environ 4 s), 35 avec la visite, 14 pour la visite seule (2,3 s). Sans maquette préparée dessous, la visite paraît en 5,4 · 5,5 · 6,7 · 5,5 · 5,9 s au lieu de 8,8 · 10,9 · 8,2 · 8,9 · 10,0 ; à trente pièces, rien à gagner (9,7 contre 9,2). Reste à savoir ce que coûte alors le retour vers la 3D. Le vrai iPhone dira s'il connaît ces attentes : trois chiffres partent dans le diagnostic envoyé à la main.
Essayé et retiré : relancer la préparation, guetter « la carte est occupée » avant d'entrer. Une médiane seule cache les pires cas : donner chaque passage.

La cuisine relevée, 01/01/2027 (`tour8/cuisine-relevee`). Chaque élément était juste, et la cuisine ne l'était pas : lave-vaisselle à 84 cm entre deux meubles à 90, évier deux centimètres devant, façades coincées dans l'angle. RoomPlan mesure des boîtes ; une cuisine se pose sous un seul plan. Le four d'une colonne et la cuisinière d'un meuble bas, eux, disparaissaient dans la boîte qui les contient. Pourquoi pas vu : nos épreuves regardaient un meuble à la fois, jamais la rangée.
L'angle compté deux fois (les deux lignes menées jusqu'au mur) poussait un meuble de soixante centimètres dans la cloison. Au dessin, rien ne s'écrit dans le plan (`dessinerLaCuisine`) ; à l'arrivée du scan, seules les boîtes emboîtées se découpent (`rangerLaCuisine`).

L'appareil qu'on voit chez soi reste visible, 01/01/2027. La cuisine relevée cachait un réfrigérateur derrière une façade sur sa seule hauteur, ou sur celle de sa voisine. Il faut désormais quatre mesures d'accord avec une colonne qui le touche : 2,05 m au moins, même haut à 8 cm, même nu à 5 cm, même teinte. 28 268 frigos posés tirés au hasard (deux niveaux de bruit) : 3 830 cachés avant, aucun après. Le prix : 46 % des vrais encastrés restent dessinés comme un frigo posé au bruit ordinaire, 89 % au bruit double ; ils se choisissent à la main. Le lave-vaisselle d'une autre couleur que les façades garde de même sa porte.
La hotte n'est jamais supposée : il faut une lame lue devant le mur, et maintenant un conduit ou un meuble au-dessus. Une étagère de 45 cm passait trois fois sur quatre ; zéro sur 400, et 400 vraies hottes sur 400 gardées. Cas de synthèse, pas de vrais relevés.

Poser au mur en 3D, 01/01/2027 (`tour8/poser-au-mur`, vote 47). On touche un mur (après « Meubler », dans « Décorer », ou en Édition), on choisit, on glisse, on tire un bout ; les distances se lisent et s'écrivent. L'objet tenu est un nœud natif à lui : la pièce n'est pas rebâtie sous le doigt. La suite, pour l'agent suivant :
1. Télé, cadres, miroirs : réglés depuis (« Décorer comme un jeu », plus haut).
2. Appliques, prises, tringles : les règles (`poserAuMur`) les connaissent, le tiroir ne les propose pas.
3. Mansarde : la règle existe et son épreuve passe, mais le plan enregistré ne garde pas la pente du plafond ; seul le relevé brut l'a (`VolumeReleve`).
4. L'entrée face au mur retient l'écran une demi-seconde au simulateur (pièce rebâtie sans ce qui se tient) : à préparer avant l'appui.
5. Un repère attire à sept points et huit centimètres au plus (`porteeDeLAimant`) : à dix points, l'étagère tirée lentement restait collée 0,7 s. Un tapis n'aligne plus rien.
6. Téléphone droit, mur long : réglé depuis, le mur vient à vous (vote 51).
7. Au banc web, le plan caché prend encore les doigts et un appui dure parfois plus d'une demi-seconde : ni l'un ni l'autre sur l'iPhone.
8. Rien de tout cela n'a encore été essayé sur un vrai iPhone : le film vient du simulateur (`filmer.sh film mur`, temps dans `gestes.txt`).
9. Passage 2D/3D : le gel restant est `_setInterfaceOrientation:` dans `sortirDeLAbri`, et la maquette prépare 25 programmes Metal (environ 4 s).
10. Après « Continuer », le plan s'affiche trop haut environ 0,6 s puis se recentre ; la carte « Votre plan est prêt » est vide un instant.

L'ombre des meubles sur leur mur, 01/01/2027 (`tour8/ombres-aux-murs`). Chaque meuble posait son ombre au sol, aucun au mur : sous un meuble haut, 1 % de clarté en moins mesuré sur l'iPhone simulé, quand on en attend un quart. D'où l'air collé des meubles hauts, de la hotte, de la télé. Le même voile qu'au sol, dans le même appel de dessin (`ombresAuMur`) ; pas de lampe, rien dans le Swift.
Quatre fautes vues sur image seulement : une raie claire au joint de deux meubles et dans l'intervalle étroit d'un angle, un trou clair derrière un meuble décollé du mur (canapé, télé), un trait au raccord de deux murs alignés, et une bande claire au-dessus de la lame de la hotte. Payé par le dessous des poignées basses, que personne ne voit : la cuisine passe de 8 104 à 8 048 triangles, le séjour de 10 006 à 10 104.
À savoir : la vue 3D du banc web ne dessine pas ce voile (`rendu3d.js`), sa visite si. En juger dans la visite, ou sur l'iPhone.

Suite du réalisme 3D, pour qui reprend (01/01/2027, `tour8/realisme-suite`), du plus au moins visible :
Fait : une seule ombre portée pour tous les meubles, que l'œil ne dessine pas (`porteurDOmbre`, 237 → 61 dessins par image dans la maquette du T3, image identique) ; les métaux reflètent la pièce (`nuanceurMetal`) ; un voile sous ce qui est posé sur un meuble (`ombresPosees.ts`) ; le creux du mur et du plafond (`auPlafond`, `RoomScanJour.m`).
1. Un objet posé perd son voile tant qu'on le tient dans « Décorer » : `useObjetsTenus` le bâtit seul, sans le meuble qui le porte. Il revient au lâcher.
2. Le micro-ondes se pose à 1 m quand un meuble bas finit à 90 cm : il flotte. Le poser sur le meuble qui est dessous, comme la lampe sur son chevet.
3. Un raccord de murs alignés se devine encore dans la lumière et sur la plinthe (banc, scène `dos`) : à vérifier sur iPhone.
4. Les encastrés : la moitié des vrais frigos intégrés restent visibles, par prudence. Un relevé réel dirait si le nu à 5 cm suffit.
5. Une cuisinière lue jusqu'au sol devient une plaque sur casserolier ; les plans déjà enregistrés gardent leur four et leur angle mal découpés (format 4, réservé).
6. Les modèles de `tour8/variete` restent à juger en planche, de trois quarts et adossés à un mur.
Méthode : `essai/realisme-suite` (jamais réunie) porte un banc natif, `tools/banc-natif` : la vraie `RoomScanVisite`, avant et après, photographiée et mesurée (dessins, triangles, temps) sur l'iPhone simulé ; 12 minutes par exécution. Régler d'abord au banc web. Toujours un meuble décollé du mur, un objet posé de biais, un mur en deux segments.

Les plans abîmés, 01/01/2027 (`tour8/plans-abimes`). Un plan abîmé s'ouvre réparé, sans question (`geometry/planRepare`, `geometry/solRepare`). Ce qu'il faut savoir avant d'y toucher :
1. Ces réparations passent à CHAQUE ouverture, pas une fois par format : un plan sain doit en ressortir le même objet, et vite (0,15 ms pour un T3, 0,6 ms pour trente pièces). Les migrations, elles, gardent leur borne (`SCHEMA_PLAN` = 4).
2. L'original attend sous `roomscanner.avant.v1.<id>` jusqu'à la première modification du dessin. Il reste sur le téléphone : le joindre au diagnostic que la personne envoie attend l'accord du patron (`dossierDuDiagnostic` sait déjà le lire, sans client ni adresse). Aucun écran ne permet encore de le reprendre.
3. Une cote retrouvée est une cote d'usage (porte de 83 cm, hauteur médiane de l'étage) : rien ne le dit à la personne. Une note sur la pièce serait plus honnête.
4. Une ouverture à plus d'1,50 m de tout mur, ou sans place libre, reste où elle est ; une pièce sans contour ne reprend une face que si elle est seule à pouvoir la prendre ; un meuble sans place ni pièce reste écarté.
5. Une liste qui n'en est plus une (`walls` en texte) laisse le plan « illisible », gardé tel quel. Une date illisible n'est pas réparée.
6. Cuisine des formats 2 et 3 : redécoupée seulement si le plan vient d'un scan et n'a jamais été modifié (`createdAt` = `updatedAt`). Ailleurs rien ne dit quels meubles ont été rangés à la main. La hotte et la façade effacées par l'ancienne découpe ne reviennent pas.
7. Épreuves : `plansrepares` (25 abîmes, cinq sortes de plans, d'ouvrir à exporter), `plansabimes` (chaque version). Un nouvel abîme s'ajoute en une ligne à la liste.

« Normes auto » comprend le logement, 01/01/2027 (`tour8/elec-suite`). L'usage d'une pièce se lit dans ses meubles et dans le logement entier, pas dans son seul nom (`comprendreLesPieces`, champ `usage`, lu par `usageDe`). La suite, pour qui reprend :
1. Le nom affiché ne change pas : un studio reste « Chambre » à l'écran, équipé en séjour et cuisine. Proposer de le renommer serait un choix d'écran, pas fait.
2. `tools/placement-elec/juge.ts` juge sans lire le code de l'app ; `comme-lecran.ts` rejoue le geste de l'écran ; `essais.ts` ajoute dix-neuf logements piégés. Épreuves `tour8elecsuite` et `tour8elecjuge`. Une règle nouvelle se met d'abord au juge.
3. Ce que l'app dit ne pas pouvoir faire (`dit-`) n'est pas compté comme une faute : douche à l'italienne dans moins de 5 m² (tout est en volume), mur de 1,15 m, cuisine sans plan libre.
4. Reste : la commande à plus de 90 cm de la poignée alors qu'un pan est libre à côté, 38 fois sur 6 000 tirages (66 avant). Souvent une douche à l'italienne, dont l'app compte les volumes plus largement que le juge.
5. Reste : un canapé qui n'a aucune place en face de lui garde sa télévision de côté (4 sur 6 000, 93 avant) ; un réfrigérateur devant une porte-fenêtre a sa prise à côté.
6. Reste : un lave-linge devant une porte-fenêtre plus large que lui n'a pas de place ; l'app le dit, et pose une 20 A sans nom sur un autre mur.
7. Reste : un interrupteur derrière une coiffeuse (1 tirage sur 9 000) ; deux pièces de même nom sur deux niveaux se confondent dans les phrases du contrôle ; un tableau déjà constitué ne gagne pas le départ « Prises cuisine ».
8. Nos 1,20 m autour d'une douche sans receveur, les 60 cm ailleurs et les comptes de prises viennent des guides déjà cités ; le texte de la norme n'a pas été lu. « Face au canapé à 45° » et « pas à moins d'un mètre derrière une table » sont des choix de métier, pas la norme.
9. Micro-ondes, lavabo et petit réfrigérateur ne font pas une cuisine ; il faut des feux, ou un évier avec un réfrigérateur, un lave-vaisselle ou un four. Une chambre d'étudiant avec évier et réfrigérateur est donc équipée en studio.
10. Essayé sur des logements inventés et des scans simulés seulement : aucun vrai relevé de studio.

À reprendre sur « face au mur » (vu sur les planches du 01/01/2027) : le mur de cadres « En escalier » laisse encore une bande vide entre le mur et le tiroir ; des noms de tuiles sont coupés (« Étagère sur équer… », « Étagère à crémaill… », « Télévision mur… » en grand texte) ; en 375 × 667, le message « Place libre » couvre la hauteur affichée.

Un petit objet sur un meuble, 01/01/2027 (`tour8/objets-poses`). Touché, il va au meuble qui l'attend ; glissé dessus, il s'y pose ; il le suit, et part avec lui. Ce qu'il faut savoir avant d'y toucher :
1. Rien n'est enregistré : « posé » se lit à la géométrie (`posesSurMeubles`), comme les chaises d'une table. Le plateau se lit sur le modèle du meuble, vu du ciel, à 2 cm près : un meuble neuf au catalogue n'a rien à déclarer.
2. Le suivi est à la porte du magasin (`set`, `emporterCeQuiEstPose`) : un geste neuf n'a rien à appeler. « Annuler » et « Refaire » passent à côté, par `rendreLEtat`.
3. Un objet de plus : sa clé dans `POSABLES` (qui l'attend, dans l'ordre), son modèle dans `modelesPoses3d`, son symbole, son mot de recherche, et une place dans `OBJETS` de `objetsposes`.
4. Une table de chevet de 46 cm tient une lampe, pas une lampe et des livres : le second descend au sol, et le message le dit. Des livres plus petits, ou la lampe qui se pousse, seraient plus généreux.
5. Aux flèches, un objet au sol ne monte pas sur le meuble voisin : il le contourne. Au doigt, si.
6. Le catalogue garde des hauteurs à lui (micro-ondes 1 m, télé sur pied 45 cm) : `aHauteurDuPlateau` les ramène au plateau dans les idées de meubles et à l'ouverture d'un plan. Une hauteur réglée à la main n'est jamais reprise.
7. En « Décorer », l'objet tenu garde l'ombre de son plateau, et ce que porte une étagère la suit sous le doigt (`useObjetsTenus`). Une étagère garnie n'a pas de place libre : il faut choisir « Garniture : Vide ».
8. Un meuble choisi avant d'ouvrir le catalogue n'est pas préféré aux autres ; la pièce choisie, si.
9. Bibliothèques, vitrines, réfrigérateurs hauts ne portent rien : au-delà de 1,75 m on ne voit plus l'objet. Poser DANS une bibliothèque reste à faire.
10. Une télé relevée par le scan suit son meuble, mais reste si on le retire : c'est une mesure.

La vitesse, 01/01/2027 (`tour8/vitesse`, puis `tour8/vitesse-2`). Temps du processeur, banc web ; rien n'a été mesuré sur iPhone. Ce qu'il faut savoir avant d'y toucher :
1. La 3D préparée sous le plan se bâtit par tranches de 8 ms (`parTranches`, `maquetteParEtapes`) ; un doigt posé la suspend. Un calcul neuf dans la maquette doit rendre la main (`yield`), sinon le gel revient.
2. Ouvrir un plan : plus aucune tâche au-dessus de 50 ms. `usePremierDessin` range les noms par tranches (`rangerLesNoms` rend la main à chaque pièce et à chaque écriture essayée), puis monte le plan en transition ; il paraît d'un coup, entier. Plus longue tâche, moteur bridé : T3 114 puis 23 ms, trente pièces 390 puis 27 ; sans bride 56 puis 17, 130 puis 19. Le plan ne paraît pas plus tôt pour autant. Ensuite, tout se refait d'un trait : un geste n'attend pas. Les épreuves dessinent d'un trait (`planDunTrait`, `jest.setup.js`) ; `premierdessin` éprouve les tranches.
3. Tirer un coin, moteur bridé : 9,7 puis 6,8 ms par image (main 6,7). Le gros venait du pointillé du bouton d'édition, recalculé à chaque image, et des icônes des poignées ; le poché, réécrit au bit près (`pochepareil`), comptait peu.
4. Le lâcher du coin reste plus long que sur main : pire tâche 166 puis 122 ms, main 96, moteur bridé. Ce qui reste : les noms des pièces touchées (un quart) et le redessin de l'éditeur, d'un seul tenant. Le couper en tranches montrerait l'ancien plan une image de plus : pas fait.
5. Le catalogue a 2,5 fois plus d'articles : son ouverture coûte le double au total, mais sa pire tâche est plus courte (87 puis 50 ms). Il se monte par paquets, recherche effacée comprise.
6. Au repos, `rienNeTournePourRien` nomme chaque boucle par son fichier, écran par écran. Une animation neuve s'y déclare, ou l'épreuve échoue.
7. Le pointillé du bouton d'édition se calcule sur le fil JavaScript : 71 ms par seconde. Il s'arrête sous une feuille et dès qu'on tient un meuble, un mur, un coin ou une pièce ; en mode édition, au repos, il tourne encore.
8. « Décorer » ne fait plus tourner la maquette qu'il couvre (4 boucles, puis 2). Le gain en temps n'est pas établi : 88 puis 65 dans une série, 97 puis 92 dans l'autre. Le commit f339f2a n'en cite qu'une, et son « 57 > 1 » du catalogue se lit 71 > 0.
9. Un mur touché dans « Décorer » l'emporte sur tout mouvement de caméra en cours (`vueVisee`, `murdepuisleplan`).
10. Pour mesurer : le temps processeur des traces, pas `longtask`, que la charge de la machine gonfle quatre à neuf fois.

La lumière et la profondeur de la visite, 01/01/2027 (`tour8/lumiere`). Jugé sur images du banc natif (simulateur, branche `essai/lumiere`), pas sur un iPhone. Ce qu'il faut savoir avant d'y toucher :
1. Tout se règle en tête de `RoomScanJour.m`, une ligne par effet. La pièce paraissait dessinée parce que le fond de lumière (`FOND`) était égal partout et que le blanc saturait trop tôt (`QUART`, `COURBE`).
2. Le soleil ne se mélange plus au jour : il est dans la quatrième valeur de l'image, le nuanceur l'ajoute par-dessus avec un bord net. Une lampe allumée ne le noie plus.
3. Un tapis est un meuble, il ne lit pas l'image du sol : il reçoit le soleil par une petite carte vue de dessus (`soleilVuDeDessus`). Un canapé ou un lit au soleil ne l'ont pas encore.
4. Une pièce sans fenêtre garde un fond plus fort (`FOND_CLOS`, `SANS_JOUR`). Baisser `SANS_JOUR` à 0,015 creuse toutes les pièces, mais les blancs virent au gris.
5. Une porte, une vasque, une façade laquée (code 8) se creusent moins (`CREUX_LAQUE`, `MODELE_LAQUE`), sinon elles sortent grises. Le plafond aussi (`CREUX_PLAFOND`), sinon il y a de la suie au-dessus d'une hotte.
6. Les mêmes sommes sont écrites deux fois, en Swift et dans `rendu-visite.js` : `jourvisite` compare la force du soleil et l'or des lampes, pas le reste.
7. Essayé et laissé : un relief d'enduit sur les murs, invisible à deux mètres ou sale de près.
8. Banc : `node tools/rendu3d/banc.js --sortie <dossier> logements cas` montre séjour vitré, murs foncés, murs vifs, salle d'eau sans fenêtre.

Poser, copier, chercher, 01/01/2027 (`tour8/copier-chercher`). Ce qu'il faut savoir avant d'y toucher :
1. « Posé » et « accroché » ne sont jamais enregistrés : ils se lisent (`porteurDe`, `murDeLObjet`). Un micro-ondes ou une barre de son reste en hauteur seulement le dos à moins de cinq centimètres d'un mur, et le doigt l'en décroche au-delà de 15 cm (`DECROCHE`).
2. Ce que le scan a vu ne s'efface jamais avec son meuble : il descend. Ce qui vient du catalogue part avec lui.
3. Un ancien plan où une télé flotte ne bouge pas à l'ouverture ; le premier glissé la descend.
4. Toute copie passe par `copierUnMeuble` (plan) ou `doublerDevantLeMur` (face au mur) ; l'ordre des meubles qui attendent est partagé (`quiAttendentSaCopie`).
5. Une copie sans place tout contre va à la place libre la plus proche de la pièce. Pièce vraiment pleine : pas de copie, et une phrase le dit (`placeQuiReste`, la même règle pour un meuble ajouté : il ne quitte pas sa pièce).
6. Recherche : tout se compare au singulier (`motsDe`). « table de nuit » ne trouve toujours rien : il manque un synonyme.
7. Banc web, face au mur : les appuis répondent (02/01/2027). Une VUE muette y coupe tout ce qu'elle porte, dessins compris ; un GROUPE de dessin muet laisse ses tracés répondre. Les deux comme sur l'iPhone (`batir.js`).

Viser juste sur le plan, 01/01/2027 (`tour8/viser-juste-2`). Jugé à la règle de l'iPhone simulée et au banc web, pas sur un iPhone. Ce qu'il faut savoir avant d'y toucher :
1. `touslesappuis` pose le doigt partout sur deux logements meublés et compare à ce qui est peint. Grille lâche à chaque vérification ; après un changement du plan, la fine : `APPUIS_PAS=13 APPUIS_LOG=fichier npx jest touslesappuis --testTimeout=300000` (neuf minutes).
2. La règle est dans `auPlusPres` : ce que le doigt couvre, sinon le plus proche à portée, nom, chiffre et mur compris. Plusieurs choses couvertes : la carte « lequel ? ».
3. Sur l'iPhone, `pointerEvents="none"` sur un groupe ne fait pas taire ses enfants. Un décor neuf se tait tracé par tracé, et son groupe prend `GROUPE_MUET`.
4. En lecture, plan électrique : un point du plafond ne répond pas, un mur non plus. C'est voulu.

Le logement pièce par pièce, après le juge, 02/01/2027 (`tour8/scan-reconnaitre`). Scans simulés seulement ; le détail et le tableau sont dans `scan.md`. Ce qu'il faut savoir avant d'y toucher :
1. La règle : au moindre doute, la pièce se pose à côté, comme avant. Réunir ne doit jamais coûter une pièce, ni une correction faite à la main (`reunionSure`, `mursRetires`).
2. La relecture de l'iPhone est écrite deux fois : `RoomScanReperes.swift`, et `tools/epreuves/relecture.ts` pour le banc. Toute retouche de l'une va dans l'autre. Un banc qui la saute juge des réunions que l'app ne fera pas.
3. `SuiteDuMonde` (Swift pur) se déroule sous Linux ; `GuetDuMonde`, qui lit la caméra, seulement sur l'iPhone. Ses seuils (10 cm, 6°, trois secondes sans image ; un trou plus court lève un doute que le plan tranche) sont supposés : `raccord.origine` au diagnostic, et ses `faits` datés, diront s'ils sont trop sévères.
4. Un mur corrigé au mètre avant la pièce suivante : le plan ne bouge pas, la pièce neuve s'accroche au mur corrigé (`poserContreLeMurCorrige`) ; au moindre mur qui bougerait, à côté.
5. Une pièce de cinq mètres carrés réunie peut lire 5 à 8 % de trop : la cloison passe au milieu de ses deux faces.

Finir de décorer, 02/01/2027 (`tour8/decorer-fin`). Essayé au banc web, à vrais appuis, pas sur un iPhone. Ce qu'il faut savoir avant d'y toucher :
1. « D'origine » montre la couleur du modèle : `couleurDOrigine` le construit deux fois, nu puis teint, et garde la couleur qui perd le plus de surface. Tout nouvel écran qui teint un meuble passe par `teintesDuMeuble`, jamais par `TEINTES_MEUBLES` seul.
2. `TEINTES_MEUBLES` reste la liste des choix : on y compare les clés, le gris de « D'origine » n'y est qu'un repli.
3. « Décorer » rouvert après un détour (`reprise`) garde son onglet et montre l'objet qu'on avait en main (`posee`). Une ouverture neuve repart des murs.
4. Face au mur, deux chiffres ne se couvrent jamais (`chiffresquisecouvrent`). À l'étroit, la longueur choisit sa place en premier.
5. Un objet neuf ne se propose pas derrière une armoire décollée du mur (`cacheSonMur`) ; le doigt, lui, peut l'y glisser.

Le contrôle répare, 02/01/2027 (`tour8/controle-repare`). Essayé au banc web, à vrais appuis, pas sur un iPhone. Ce qu'il faut savoir avant d'y toucher :
1. Un bouton du contrôle ne se montre qu'après un essai à blanc (`store/reparer`) : son constat part, aucun autre ne naît, aucune pièce ne se perd. Un constat neuf y ajoute son `case`, et un cas à `controlerepare`.
2. Les mots : Décaler (un peu, au même endroit), Déplacer (ailleurs), Retirer, Rattacher, Fermer la pièce.
3. L'endroit ouvert se relit dans les murs (`geometry/fermetures`), rien n'est gardé du scan. Seul ce qui ferme vraiment une pièce se montre ; entre deux coins déjà pris, il faut un meuble dedans (sinon une cour passerait pour une pièce).
4. Sans bouton, parce que rien ne se devine : appareil fixe ou meuble coincé devant une porte dans une entrée trop petite, circuits, parafoudre, liaison équipotentielle, cote à vérifier.
- **À voter** : fermer d'office quand le mur est quasi certain (`FERMETURE_DOFFICE`, éteint ; le message porterait « Annuler »).

### Le prix du meuble qui suit le mur (`tour8/vif-3`, 02/01/2027)

Mesures alternées avant/après au banc, sur machine chargée. Plans identiques à l'octet sur 6 028 gestes (exemple, studio, T2, T3, trente pièces nues et meublées, 24 plans au hasard).
- `suivreLesMursBouges`, premier lâcher d'un coin, moteur froid : 64 → 15 ms. L'écriture entière au lâcher, dans le navigateur : 32 → 19 ms.
- La plus longue tâche au lâcher d'un coin ne passe que de 182 à 172 ms (douze paires) : la cible de 143 n'est PAS atteinte. Le reste, 140 ms environ, est le dessin de l'écran.
- Longueur tapée sur trente pièces, moteur bridé : le calcul passe de 405 à 99 ms. Mais la tâche entière reste vers 330 à 410 ms dans le navigateur : là aussi, c'est le dessin.
- Réunion de cinq pièces, moteur bridé : 110 → 71 ms.

Ce qu'il faut savoir avant d'y toucher :
1. Pour essayer un plan, `piecesSansNom`. `roomParts` cherche en plus où écrire le nom, dix fois le prix du contour.
2. `placeQuiReste` cherche par cercles autour du meuble : il rend la première place libre, la distance (`d`) est donc le seul ordre possible. Une préférence nouvelle s'ajoute à `d`, pas après (`placelaplusproche`).
3. Faire suivre les meubles une image plus tard ne rapporterait qu'une dizaine de millisecondes : essayé, pas retenu.
4. Prochain gain : ce que `FloorplanEditor` redessine au lâcher, pas le calcul.
