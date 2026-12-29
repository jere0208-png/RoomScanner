# Carnet de qualité

Tenu par les agents (voir `.claude/skills/tour-qualite`). Une ligne par sujet. Dépôt public : ni nom, ni secret, ni plan de client.

## Ligne du patron

- Garder l'app telle qu'elle est ; de petites améliorations, pas de refonte (28/12/2026 : trois directions visuelles refusées).
- L'app doit être simple à utiliser et à comprendre, pas surchargée, aider l'utilisateur dans sa logique et s'adapter à lui intelligemment (28/12/2026).
- Amélioration continue : reprendre là où le crédit a coupé, et enchaîner les tours complets (28/12/2026).
- Priorité : scan, plan 2D, maquette 3D.
- Réglages à ne pas toucher : voir `docs/reprise-contexte.md`.

## Tour en cours

Tour 1, vague 2 (électricien, documents, robustesse, simplicité) : essais en cours.

La vague 1 (scan, plan 2D, 3D, novice, finitions, concurrence) est livrée.

- Robustesse, rapport reçu, causes 1 à 4 relues et confirmées, EN CORRECTION (lot `travail`, prioritaire) :
  1. Relevé repris, un geste, « Annuler » : le plan se dit enregistré, puis le brouillon est effacé (`clearHistory` remet `savedDepth` à 0 alors que le plan est modifié).
  2. « Retour » pendant un tracé au doigt : les murs ne sont rangés nulle part (`sortirDuPlan` range avant que le tracé soit posé).
  3. Reprise depuis le compte : un plan dont le téléchargement échoue ne se retente jamais (`reprendreDuCompte`, marqueur posé quand même).
  4. App fermée par iOS pendant un tracé : les coins sont perdus.
  5. Étage ou complément scanné : jusqu'à 30 s sans copie sur le disque.
  6. Décaler ou tourner un étage, « Annuler », compléter : l'étage se dédouble (`passagesNatifs` absent de l'historique).
  7. « Annuler » un étage scanné laisse le nom changé.
  8. « Annuler » puis le même geste en moins de 0,8 s : fusion fautive (`lastKey`).
  9. À vérifier : un plan sans liste `walls`, ou avec un appareil inconnu, fait tomber l'écran.

- Simplicité, rapport reçu, À CONTREDIRE :
  1. Le nom automatique « T4 » ne suit pas quand on nomme les pièces, jusque sur le PDF (`scanStore.ts` `setRoomName`, `defaultName`).
  2. Accueil : « il y a 3 jours » toujours coupé, en fin d'une ligne trop longue (`HomeScreen.tsx` ~933).
  3. « Où poser ? » demandé alors qu'une pièce est choisie (`ResultScreen.tsx` `placeObject` ignore `targetRoomId`).
  4. « Scinder la pièce » (menu du nom) coupe au milieu sans rien demander, quand « Couper » (bandeau) ouvre ses réglages (`ResultScreen.tsx` ~3589).
  5. « N pièces n'ont pas de nom → Au plan » : aucune pièce désignée, et des numéros qui ne sont pas ceux du plan (`ExportScreen.tsx` ~1627, `avantEnvoi.ts` ~55).

- Documents, rapport reçu, À CONTREDIRE :
  1. Maison à étage : la liste du matériel (PDF et CSV) de l'étage commande un second tableau, sans dire le niveau (`ResultScreen.tsx` ~2085, 2124, 2143 ; `pdf.ts` ~8659, 8744, 9191).
  2. DXF d'un scan à trame tournée : la surface s'imprime sur le nom de la pièce (`dxf.ts` ~444, décalage avant `tourner`).
  3. Devis : la page à signer, quand elle est seule, ne porte aucun montant (`pdf.ts` ~9172).
  4. Liste du matériel : « appareil sanitaire que l'app ne connaît pas » alors que la douche est dessinée (`volumes` pas transmis à `materialList`).
  5. Studio : la légende recouvre la cote du bas (`pdf.ts` ~2740, 4989).
  6. Studio : la 3D de la page de garde est rognée (`pdf.ts` ~9490, zoom fixe).
  7. Plan chargé : repère de porte imprimé sur le nom d'un petit WC (`pdf.ts` ~3361, 3800).
  8. Devis : adresse du client coupée avant la ville (`pdf.ts` ~8920).
  9. Noms longs coupés ou collés : garde, métré, liste d'achats, liste du matériel (`pdf.ts` ~9391, 5541, 5849, 8393).
  10. « Cellier / arrière-cuisine » contrôlé comme une cuisine (`nfc15100.ts` ~87). Et « 1 conducteurs » (`conduits.ts` ~676).

- Électricien, contredit, tout confirmé, EN CORRECTION (lot `electricite`) :
  1. Règles « par mur » qui ignorent le côté du mur : fausses alertes, socles de cuisine perdus, crédence comptée deux fois (`nfc15100.ts`, `naming.ts`, `travaux.ts`).
  2. Pose d'un appareil sur un mur équipé, ou percé d'une porte ou d'une fenêtre : rien ne se pose (`FloorplanEditor.tsx`, calque de pose comme au plafond).
  3. Volumes de la salle d'eau : alerte absente du CSV, « l'app ne connaît pas » à tort (réunit Documents 4).
  4. Volet et thermostat : dire que leur circuit n'est pas compté, au lieu de « conforme ».
  5. Phrase fausse sur l'applique, détecteur sur le luminaire, « réserve comprise ».

- Piste : une commode de 80 à 102 cm côté chambre, sur un mur rattaché à la cuisine, compte comme plan de travail (`roomOf(wall)`, aussi dans `WallElevation.tsx` ~807 et `scanStore.ts` ~8194).
- Pistes pour un prochain tour : une longueur tapée au-delà de la jonction suivante (4,50 sur le refend de l'exemple) laisse des murs superposés, la refuser ou l'expliquer ; allonger `bureau-est` à 2,20 fait perdre au bureau son contour exact (5,72 m² affichés pour 5,39).
- Piste non vérifiée : à l'accueil, une carte de plan ne se supprime sans doute pas avec VoiceOver (`CartePlan`, l'action existe dans la bibliothèque).
- Pistes, suite : un lit 1,46 × 1,99 lâché dans le bureau de l'exemple s'y pose en dépassant de 26 cm (`fitsInRoom` l'accepte tourné, `lacherUnMeuble` ne le tourne pas) ; « Dimensio… » coupé dans la barre du bas à 390, écart du banc ou de l'app ?

## Rotation

| Testeur | Dernier passage |
|---|---|
| testeur-scan | 28/12/2026, tour 1 |
| testeur-plan-2d | 28/12/2026, tour 1 |
| testeur-3d | 28/12/2026, tour 1 |
| testeur-electricien | 29/12/2026, tour 1 |
| testeur-documents | 29/12/2026, tour 1 |
| testeur-novice | 28/12/2026, tour 1 |
| testeur-finitions | 28/12/2026, tour 1 |
| testeur-robustesse | 29/12/2026, tour 1 |
| testeur-simplicite | 29/12/2026, tour 1 |
| veilleur-concurrence | 28/12/2026, tour 1 |

## Corrigé

- 29/12/2026, tour 1, vague 1 :
  - Scan : coin ouvert à l'étage et en complétant, décrochés de 6 à 16 cm, étage d'équerre, nom des placards, astuce traversante, longueur tapée après un T (`coinouvertetage`, `petitdecroche`, `etagedequerre`, `placardetage`, `astucequipasse`, `longueurapresunt`).
  - Plan 2D : premier coin du tracé, une seule cote par mur choisi, retour de mur, pivot à deux doigts, barre du tracé, bandeau Mesurer, aides du menu, porte gênée, pièces trop petites.
  - Meubles : un meuble glissé du catalogue se pose (`lachersurleplan`) ; catalogue lisible, recherche sans résultat utile.
  - 3D : pincement, visite de la pièce isolée, bande de Décorer, rangée du haut.
  - Documents : cotes du DXF par côté. Bilan : flèche juste.
  - Écrans : thème sombre avec une teinte (`teintesombre`), notifications, magasin, gammes, liste d'achats.
- 28/12/2026, plan 2D : écarter deux doigts d'autant ne zoomait pas, et le lâcher ouvrait la fiche de la pièce (`pincementsymetrique.test.tsx`).

## À décider par le patron

- Électricité, effet mesuré sur l'exemple (3 827,66 € TTC, 9 circuits) :
  - deux circuits d'éclairage au moins au-delà de 35 m² : +1 disjoncteur, +20,61 € ;
  - une prise double compte pour deux socles (amendement A5) : rien sur l'exemple, +2 disjoncteurs et +53,61 € avec dix doubles de plus ; adoucit aussi le nombre de socles exigés par pièce ;
  - spots par tranche de 300 VA : aucune source trouvée ; −53,60 € avec dix spots au séjour ;
  - un circuit « Volets roulants » 1,5 mm² / 16 A, 8 au plus par circuit : +1 disjoncteur et +20,62 € pour deux volets (correctif prêt) ;
  - boîte DCL murale pour l'applique, au lieu de la boîte de dérivation choisie jadis ?
  - départ dédié quand une bouche de VMC est posée ?
- Un appareil posé sur un mur arrive toujours à 20 cm du coin : le poser plutôt là où le doigt a touché ?
- App fermée pendant un scan : rien n'en reste et rien ne le dit. Afficher « Votre scan a été interrompu » à la relance ?
- Meubles posés à la suite : le suivant va-t-il dans la pièce du précédent, sans redemander ?
- En édition, toucher le nom d'une pièce ouvre deux menus superposés : garder le bandeau seul ?
- Toucher une cote hors édition ne fait rien : afficher une astuce « Pour corriger une cote, passez en Édition » ?
- Fin de scan : retenir le dernier choix de « Électricité proposée aux normes », au lieu de la recocher à chaque scan ?
- Visite : arriver face aux meubles de la pièce plutôt que dans la plus longue perspective ? (On arrive parfois devant un mur nu.)
- Thème sombre : foncer le bleu des boutons pleins, partout, pour mieux lire le blanc ? (Contraste 3,98, et 3,00 en Graphite, pour 4,5 visés.)
- Tracé au doigt : écrire la longueur de chaque mur déjà posé pendant qu'on trace ?
- Une cote saisie à la main qui change parce qu'on corrige la pièce voisine : prévenir l'utilisateur ?
- Un premier PDF complet offert ?
- Scan mis en pause, puis assemblage refusé par l'iPhone : seule la dernière partie est livrée, sans un mot (Swift, `RoomScanManager.swift` vers 1127, 807, 1034, 964 ; sous iOS 16, toute pause). Tout livrer bout à bout avec un avertissement, ou prévenir seulement ?
- Quelques cotes du PDF se lisent à l'axe au lieu du nu sur un relevé bruité (1,46 pour 1,43) : la cause touche au découpage des faces, réglage protégé. Y toucher ?

## À vérifier sur iPhone

- Pincement en 3D, sur la vraie maquette et dans « Décorer ».
- Tout premier coin d'un tracé au doigt, en appui bref puis en glissant un peu.
- « Scanner une autre pièce » ouvre une session neuve : Apple demande un repère commun aux passages. Les pièces ajoutées tombent-elles à leur place ?
- Un étage scanné arrive d'équerre et dans le bon sens ; compléter cet étage le garde en place ; une gaine de 6 à 16 cm reste sur le plan.
- L'écart réel entre les bouts de murs d'un relevé RoomPlan, et s'il rend de petits pans parasites dans les coins.

## Démenti (ne pas resignaler)

- Bouton « Pivoter » d'un meuble au bord du plan, en partie hors cadre : il répond, et la rangée suit le meuble par choix.
- Meuble sur mesure en mètres (« 2,30 ») : le clavier de l'iPhone n'a pas de virgule dans ces champs.
- Pastille « 3D » hors de l'écran à 430 et 440 : écart du banc (à l'iPhone, la rangée déborde à gauche puis se rattrape).
- Bandeau de la couleur de la carte en sombre : règle de toutes les cartes de sélection.
- « Tirer une piece » : jamais affiché.
- Bilan du relevé : le conseil arrive après le scan, c'est voulu.
