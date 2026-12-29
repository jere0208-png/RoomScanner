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

Tour 2, vague 1 (simplicité, novice, scan) : essais en cours, sur `main` 56157d7. On cherche d'abord ce qu'on peut ENLEVER ou simplifier, et rendre plus ludique (demande du patron du 29/12/2026). Rien à corriger avant contradiction. Ensuite : plan 2D, 3D, finitions, concurrence, puis électricien, documents, robustesse.

- Scan, rapport reçu, À CONTREDIRE (images dans le dossier `tour2/scan`, hors dépôt). Aucune régression du retrait de la pose. 1) « Scanner une autre pièce » s'ouvre « Scan en pause » si le précédent a fini depuis la pause (`useRoomScan.ts` ~99) ; 2) un WC fermé de moins de 1 m² fait dire « contour ouvert » (`bilan.ts` ~169) ; 3) le nom du plan ne suit pas une pièce raccordée (`finalizeMerge`) ; 4) mode électricité : trois fenêtres entre « Terminer » et le plan ; 5) le bilan compte les morceaux de murs, « 1 murs » (`bilan.ts` ~208) ; 6) « Scanner une pièce » n'existe pas (`energie.ts` ~52), « Premier relevé » fêté sur un seul mur.
- Novice, rapport reçu, À CONTREDIRE : 1) « Touchez-la pour la nommer » pose un mur (`scanStore.ts` ~6939, `ResultScreen.tsx` ~1672) ; 2) Décorer : couleurs des meubles sous l'écran, palette des murs qui descend de 47 points (`DecorSheet.tsx` ~937, ~1100) ; 3) « Réduire les animations » ignoré par `BilanDuReleve.tsx` ; 4) premier mur tiré au doigt perdu (`CalqueTrace.tsx` ~210) ; 5) porte : 7e geste, mot « Ouvrir », phrase périmée (`ChoixOuverture.tsx` ~211) ; 6) « chiffrer les travaux » au premier lancement (`PremierLancement.tsx` ~55, `LibraryScreen.tsx` ~1352).
- Plaisirs à petit prix proposés : note du bilan révélée avec les étoiles ; attente « 6 murs, 2 portes : votre plan arrive… » (`ScanScreen.tsx` ~585) ; « Surprise » au lieu de « Libre » (`DecorSheet.tsx` ~878) ; une phrase de trop dans `RoomNameSheet.tsx` ~45.
- Simplicité, rapport reçu, À CONTREDIRE : A1) « Enregistrer » clignote alors que le plan s'enregistre seul, et l'exemple dit à tort « Enregistrement automatique » (`ResultScreen.tsx` ~5862, ~2497) ; A2) question avant de retirer un mur ou plusieurs meubles alors qu'« Annuler » suffit (~3953, ~6655) ; A3) « Nouveau scan » dans les options (~5024) ; A4) exemple proposé deux fois à l'accueil (`HomeScreen.tsx` ~757) ; A5) deux « Débloquer le PDF » (`ApercuDuDossier.tsx` ~249) ; A6) carte « Plan coté, toujours inclus » (`ExportScreen.tsx` ~1304) ; A7) chiffres en double au bilan (`BilanDuReleve.tsx` ~439) ; A8) « Pour les électriciens. » (`ProfilScreen.tsx` ~418).
- Étape suivante : contradiction en cours (deux contradicteurs : scan et novice ; simplicité).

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

## À décider par le patron

- Alléger, fonctions entières (oui ou non, 29/12/2026) :
  - « Laser » (DISTO) réservé au mode Électricité ?
  - Retirer « Ajouter un mur » du menu, garder « Tracer des murs » ? On perd les poses bleues au bout des murs, demandées par le patron.
  - Retirer « Recalculer les pièces » ? Il ne sert plus guère qu'aux anciens plans.
  - Retirer « Personnaliser les vues » de l'écran PDF ? On perd l'angle des vues 3D et les calques propres au PDF.
- Le relevé quotidien des prix (`.github/workflows/releve-prix.yml`) ne sert plus qu'aux versions déjà installées : l'arrêter ?
- Électricité, effet mesuré sur l'exemple avant le retrait du devis (3 827,66 € TTC, 9 circuits) :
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

## À nettoyer un jour

- `RoomScanTarifPro.swift` et sa déclaration dans `RoomScan.m` ne sont plus appelés (tarif du professionnel, parti avec le devis).

## À vérifier sur iPhone

- Le scan sans la pose : caméra et guides dès l'ouverture, pause, reprise, abandon, « Terminer », étage. Le « +2 » du bandeau « mur à revoir » passe-t-il à la ligne ?
- Poser une prise au doigt sur un mur de cuisine chargé, près d'une porte et près d'un angle ; glisser et pincer pendant l'attente.
- Un vrai appel pendant un tracé de murs, puis le glissé de retour pendant un tracé : les coins, puis les murs, sont-ils là ?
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
