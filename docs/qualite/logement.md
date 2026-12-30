# Ce qu'il y a dans un vrai logement

L'inventaire du `specialiste-logement` : pièce par pièce, du sol au plafond. États : **présent** (vient tout seul), **catalogue** (on le pose), **manque**, **écarté** (avec la raison, une ligne).
Les autres agents l'ouvrent pour une seule question : « que verrait-on ici, chez quelqu'un, qui n'y est pas ? »
« Présent » veut dire en 3D et en visite. Relevé dans le code le 30/12/2026 ; le catalogue grandit le même jour dans une autre branche.

## Le bâti, partout
- Plinthes : **présent**. Blanches comme les portes, ou du carrelage du sol. `src/geometry/plinthes.ts`.
- Sol sous une porte, barre de seuil : **présent**. Métal là où deux sols se rencontrent, rien si c'est le même. `src/geometry/seuils.ts`.
- Seuil de la porte d'entrée et de la porte-fenêtre : **présent**.
- Portes, chambranle, poignée ; double, vitrée, à galandage, coulissante : **présent**.
- Fenêtres, dormant, vantaux, crémone ; hublot, porte-fenêtre, baie : **présent**.
- Tablette de fenêtre, côté pièce : **écarté**. La fenêtre est posée au nu intérieur, il n'y a pas de place pour elle.
- Coffre de volet roulant : **présent** s'il a été mesuré. Sinon **écarté** : la moitié des logements n'en a pas.
- Volets : **présent**, fenêtre par fenêtre. Pastille « Volet » de la fenêtre choisie : aucun, roulant, battants ; « Toutes les fenêtres » en un appui. Ouverts, vus du dehors et à travers la vitre ; au plan, au PDF, au carnet des menuiseries et au DXF. Rien sur une fenêtre entre deux pièces ni un hublot ; une baie coulissante ne prend que le roulant. Volets coulissants, grilles, moustiquaires : **manque**.
- Appui de fenêtre, dehors : **manque**. Vrai presque partout, visible seulement quand la 3D est couchée.
- Poutre, caisson, coffrage : **catalogue** (outil « Caisson »).
- Corniche, moulures, rosace : **écarté**. L'ancien seulement ; deviner serait inventer.
- Rideaux : **catalogue**.

## Séjour
- Parquet, murs blancs, plafond : **présent**.
- Canapés, tables, meuble TV, bibliothèque, tapis, tableaux, plantes : **catalogue**.
- Radiateur, climatiseur, poêle : **catalogue**. Le radiateur n'est pas posé tout seul : sa place change selon le logement.
- Cheminée : **manque** au catalogue (l'autre branche l'ajoute).
- Éclairage du plafond, prises, interrupteurs, RJ45, télévision : **présent** en mode électricité.

## Cuisine
- Carrelage : **présent**.
- Crédence derrière l'évier ou la plaque : **présent**. Un panneau uni, elle suit le meuble et s'arrête sous la fenêtre. `src/geometry/revetements.ts`.
- Socle noir sous les meubles bas, plan de travail : **présent** avec le meuble.
- Meubles bas, hauts, évier, plaque, four, hotte, réfrigérateur, lave-vaisselle, îlot : **catalogue**.
- Bouche de VMC : **présent** en mode électricité, au plafond. Pas posée d'office : voir plus bas.
- Jambage, fileur, retour de plan : **manque**. Rare à remarquer.

## Chambre, chambre d'enfant
- Lits, chevets, armoires, dressing, commode, coiffeuse, lit bébé, lits superposés : **catalogue**.
- Porte de placard : **présent** (menuiserie « Placard »).
- Bureau d'enfant, table à langer, coffre à jouets : **manque** au catalogue (l'autre branche les ajoute).

## Salle d'eau, WC
- Carrelage au sol et plinthe assortie : **présent**.
- Faïence autour de la douche et de la baignoire : **présent**. Carreaux de 60 × 30, sept rangs entiers, partis du sol et de l'angle, accordés au carrelage choisi. Une image : aucun chiffre n'en parle.
- Faïence derrière la vasque : **manque**. Moins général ; à voir une fois la première jugée.
- Baignoire, douche, vasque, miroir, WC, WC suspendu, sèche-serviettes : **catalogue**.
- Tablier de baignoire, paroi, mitigeur, colonne de douche : **présent** avec le meuble.
- Dérouleur, patères, brosse : **manque**. Petit ; affaire du catalogue.
- Trappe de visite, siphon, nourrice : **écarté**. Ce qu'on cache chez soi n'a pas à se voir ici.

## Entrée, dégagement
- Porte d'entrée : **présent**. Portemanteau, meuble à chaussures, console, banc, miroir : **catalogue**.
- Vidéophone, tableau électrique, détecteur de fumée : **présent** en mode électricité.
- Paillasson : **manque** au catalogue.

## Buanderie, cellier
- Carrelage : **présent** (c'était du parquet).
- Lave-linge, sèche-linge, chauffe-eau : **catalogue**. Bac à laver, étendoir, chaudière : **manque** (l'autre branche les ajoute).

## Garage, cave
- Dalle nue, sans plinthe : **présent** (c'était du parquet).
- Porte de garage : **présent**. Voiture, établi, étagères : **manque** au catalogue (l'autre branche les ajoute).

## Balcon, terrasse
- Carrelage, sans plinthe : **présent** (c'était du parquet).
- Garde-corps : **présent**. Une pièce tracée à la main et nommée balcon ou terrasse reçoit un garde-corps à ses bords qui donnent dehors ; une loggia garde ses côtés. Un mur relevé par le scan, muret compris, ne change jamais seul : il se choisit dans « Nature du mur ». Plus de plafond au-dessus d'un balcon ; ni prise ni porte sur un garde-corps.
- Mobilier de jardin, jardinière, parasol, barbecue : **catalogue**.

## Combles, étage
- Plafond en pente relevé par le scan : à vérifier sur un vrai relevé.
- Escalier : **présent** s'il est scanné ; absent du catalogue, donc **manque** sur un plan dessiné à la main.
- Fenêtre de toit : **manque**. Garde-corps d'escalier : **manque**.

## Dehors
- Façade d'une teinte : **présent**. Gouttière, toit, boîte aux lettres : **écarté**. L'app montre un intérieur.

## Signalé au mode électricité, sans y toucher
- La bouche de VMC existe chez presque tout le monde (cuisine, salle d'eau, WC), et ne se voit qu'une fois posée en mode électricité.
