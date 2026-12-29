# Carnet de qualité

Tenu par les agents (voir `.claude/skills/tour-qualite`). Une ligne par sujet. Dépôt public : ni nom, ni secret, ni plan de client.

## Ligne du patron

- Garder l'app telle qu'elle est ; de petites améliorations, pas de refonte (28/12/2026 : trois directions visuelles refusées).
- L'app doit être simple à utiliser et à comprendre, pas surchargée, aider l'utilisateur dans sa logique et s'adapter à lui intelligemment (28/12/2026).
- Amélioration continue : reprendre là où le crédit a coupé, et enchaîner les tours complets (28/12/2026).
- Alléger l'app et la rendre plus ludique (29/12/2026) : supprimer le DEVIS (écran, magasin, gammes, prix, pastille, PDF) et la pose d'appareils électriques PENDANT le scan. La liste du matériel, la liste d'achats et le mode électricité restent.
- Priorité : scan, plan 2D, maquette 3D.
- Réglages à ne pas toucher : voir `docs/reprise-contexte.md`.

## Tour en cours

**À faire à la demande du patron**, avant toute autre nouveauté : lot `scan-leger` (plus de pose pendant le scan), puis, une fois les lots `travail`, `electricite` et `documents` réunis, lot `sans-devis`. Les données de devis déjà enregistrées dans les plans se conservent sans être montrées.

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

- Documents et simplicité, contredits, EN CORRECTION :
  - lot `documents` (`pdf.ts`, `dxf.ts`, `HomeScreen.tsx`, `avantEnvoi.ts`) : total au-dessus des signatures seules, adresse entière au devis, noms longs, légende et vue 3D des petits logements, surface du DXF tourné, date lisible à l'accueil, vrais noms des pièces sans nom.
  - lot `electricite`, en plus : la liste du matériel couvre toute la maison, par la même fonction que le devis (un seul tableau) ; « Scinder » devient « Couper » avec ses réglages ; arrière-cuisine.
  - lot `travail`, en plus : le nom automatique (« T4 ») suit les pièces qu'on nomme.
- Vu, sans correctif : sur un plan très chargé au 1:75, le repère d'une porte s'imprime sur le nom d'un WC de 1,2 m² (essai de pénalité sans effet).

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
- « Où poser ? » alors qu'une pièce est choisie : en lecture, la pièce choisie ne se voit pas à l'écran. La montrer et y poser directement, ou garder la question ?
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

## Démenti

- 29/12/2026 : « Au plan » qui ne désigne rien (le texte dit quoi toucher) ; titre du cartouche serré contre « FEUILLE » (déjà débattu). (ne pas resignaler)

- Bouton « Pivoter » d'un meuble au bord du plan, en partie hors cadre : il répond, et la rangée suit le meuble par choix.
- Meuble sur mesure en mètres (« 2,30 ») : le clavier de l'iPhone n'a pas de virgule dans ces champs.
- Pastille « 3D » hors de l'écran à 430 et 440 : écart du banc (à l'iPhone, la rangée déborde à gauche puis se rattrape).
- Bandeau de la couleur de la carte en sombre : règle de toutes les cartes de sélection.
- « Tirer une piece » : jamais affiché.
- Bilan du relevé : le conseil arrive après le scan, c'est voulu.
