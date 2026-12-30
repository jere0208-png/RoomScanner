# Le scan : où l'on en est, où l'on va

Tenu par `specialiste-lidar`, jugé par `juge-scan`. Le patron, 30/12/2026 : « le lidar manque de fluidité, ne voit pas les retours placo, coffres de volets roulants […] améliorations nettes et continues sur cet aspect qui reste le principal ».

## Ce qu'on sait
PROUVÉ
- RoomPlan rend des murs PLANS. Le relief n'est que dans le maillage d'ARKit (`ARMeshAnchor`) ou dans la profondeur de chaque image (`sceneDepth`).
- Avant le 30/12/2026, rien dans notre Swift n'ALLUMAIT ce maillage.
- La profondeur, elle, arrivait : un relevé réel du 18/10/2026 (iOS 26.7.1) porte des murs aux couleurs variées, et une couleur ne se garde que si la profondeur confirme le point.
- Le même relevé, une pièce entière aux murs bien vus, n'a rendu AUCUNE hauteur de plafond. Elle ne se lit que dans le maillage : quatre carreaux de 25 cm auraient suffi.
- Les API employées existent et compilent dans le SDK (Xcode 26.3, travail « SDK Apple (scan) ») : `didStartWith` du protocole, `run(_:options:)` qui garde suivi et ancres sans option, `supportsSceneReconstruction`, et, si un jour il le faut, `RoomCaptureView(frame:arSession:)` et `stop(pauseARSession:)`.
SUPPOSÉ
- Donc le maillage n'arrivait pas. Fort, pas prouvé : le plafond a pu ne pas être visé, ou le maillage arriver sans classes.
- Une session FOURNIE par nous perd la profondeur dès que RoomPlan démarre (deux développeurs, forum Apple 763400 et 808834). C'est pourquoi on ne la fournit pas : on ajoute le maillage à la configuration de RoomPlan, après son départ.
- Apple écrit qu'ARKit APLATIT le maillage là où il reconnaît un plan. RoomPlan peut dépendre de cette reconnaissance : on la note, on ne la coupe pas. Conséquence : un mur aplati a peu de sommets, or `profilsAuDessus` ne lit que des sommets.
- iOS 27 : plusieurs développeurs rapportent des arrêts de RoomPlan lui-même (forum 848389, 855198) ; iOS 26 : tracé d'Apple saccadé (809725). Une saccade n'est donc pas forcément à nous : c'est ce que les comptes doivent départager.

## Fait le 30/12/2026
1. LE RELIEF DEMANDÉ (`RoomScanRelief.swift`, règle pure dans `RoomScanReliefRegle.swift`). Dès iOS 17, à chaque départ de RoomPlan (début, reprise, pièce de plus), sans réinitialiser le suivi. Trois relances au plus pour tout le relevé. Retour au scan d'avant : iPhone chaud, moins de 300 Mo de mémoire deux secondes de suite, suivi jamais revenu en 15 s, caméra sous 20 images/s trois mesures de suite, session tombée, app fermée pendant un scan. Le maillage déjà relevé est gardé.
2. DEUX MATIÈRES COMPARÉES (`RoomScanLecture.swift`). La profondeur « très sûre » s'accumule deux fois par seconde, dans l'image que le releveur de couleurs tient déjà : pas un lecteur de plus. À la fin, sur les mêmes carreaux de 10 cm, on compte ceux que chaque matière voit de 6 à 35 cm devant leur mur, dont ceux au haut des baies. Et par baie, l'avancée médiane (mm) par tranche de 5 cm, de 30 cm sous son haut à 60 au-dessus : c'est elle qui se compare au mètre.
3. DES COMPTES (`mesures`, `geometry/reliefs.ts`) : qui a allumé le maillage, première ancre, `planeDetection` en cours, finesse des triangles, images affichées et perdues, pire arrêt, cadence de la caméra, notre part du fil principal, chaleur, mémoire, coffres vus et raison des autres. Ils se lisent au Diagnostic du profil et partent avec le bouton rouge et le diagnostic du plan. Aucune géométrie. « Aucun coffre vu » n'est jamais « pas de coffre » ; sans maillage, le bilan dit « reliefs non lus ».
4. UN COFFRE POSÉ EST UN COFFRE (`coffreLidar.ts`, épreuve `coffrepieges`). Le maillage allumé réveillait un lecteur jamais éprouvé. Il ne pose plus rien si l'avancée descend devant la baie, si plus de 2 cm de mur nu l'en séparent, au-delà de 30 cm d'avancée, ou sous 14 cm de haut. Sur 100, à 350 puis 900 points/m² (simulation du contre-expert) :

| | Avant | Après |
|---|---|---|
| Vrais coffres (14 × 24, 22 × 24, 8 × 18 cm) | 78 à 91, puis 100 | 100, puis 100 |
| Rideau tiré (trois largeurs) | 74 à 87, puis 98 à 100 | 0 à 1, puis 0 |
| Cantonnière | 88, puis 100 | 0, puis 0 |
| Store enrouleur | 29, puis 99 | 0, puis 0 |
| Meuble haut | 94, puis 100 | 0, puis 0 |
| Climatiseur | 98, puis 100 | 0, puis 0 |

   Ce qui reste faux, mesuré : une cantonnière dont le bas tombe à moins de 2 cm du haut de la baie passe pour un coffre (100 sur 100). Et un vrai coffre se perd, compté comme doute, si RoomPlan cadre la fenêtre 4 cm trop haut, ou 4 cm trop bas avec une menuiserie au nu du mur. Le lecteur neuf devra lire les plis et les joues.
5. CHAQUE PIÈCE AVEC SON MAILLAGE (`RoomScanReperes.swift`). Chaque « Scanner une autre pièce » a sa propre origine (Apple, WWDC23 10192). Le maillage, la profondeur, le plafond et le chemin ne se comparent plus qu'aux murs du même scan, puis suivent la pièce dans le plan. Pièce impossible à placer : rien n'est lu, le bilan dit « reliefs lus en partie ». Au passage, les coffres et plafonds des pièces déjà scannées ne se perdent plus au scan suivant.
6. LE TEMPS : de « Terminer » au relevé, puis au plan ; la seconde qui suit chaque relance, à part. Le maillage se range avant d'être mesuré ; arrivé trop tard, il se dit.

Épreuves : `tools/essais-swift` déroule le VRAI Swift sur Linux, à chaque changement ; l'ancien chemin y tourne à côté du neuf et DOIT se tromper (faux coffre à la première pièce, plafond de la seconde). `reliefeteint` monte l'écran, touche « Terminer » et lit ce que le bouton rouge envoie : il échoue sur l'ancien code.

### Relecture en contradicteur
| Question | Trouvé | Vérifié comment |
|---|---|---|
| Fil des compteurs | tout sur le fil principal ; le numéro du maillage s'écrivait hors du verrou, corrigé | lu |
| Mémoire après « Terminer » | le maillage gardé à chaud, et celui d'un scan quitté pendant l'assemblage, restaient jusqu'au scan suivant ; rendus | lu, branchement tenu par `reliefmesure` |
| Pause, reprise | le relief se rallume si RoomPlan l'a retiré, trois fois au plus | déroulé (règle) |
| Appel | la même image d'une seconde à l'autre : aucun ordre, aucune conclusion. Avant, un appel vidéo de 15 s faisait renoncer pour « caméra lente » | règle déroulée ; la détection, lue |
| App fermée par iOS pendant un appel | passait pour un plantage et privait le scan suivant de relief ; corrigé | lu |
| Écran quitté pendant la relance | plus d'ordre dès que la vue n'est plus à l'écran ; la croix arrête le gardien avant ARKit | lu |
| Pause longue | ARKit reste chaud, maillage compris, sans que le gardien surveille la chaleur | lu, NON corrigé |

## À vérifier sur iPhone
Un scan court, sans filmer l'écran, RIDEAUX OUVERTS, d'une pièce avec un coffre qui dépasse ; avancée ET hauteur du coffre au mètre, dans la note. Puis bouton rouge, une note, envoyer. Les nombres disent :
| Ce qu'on lit | Ce que ça veut dire |
|---|---|
| par = roomplan | l'hypothèse n° 1 était fausse : le maillage était déjà là, la faute est à notre lecture |
| par = echoplan, ancres > 0 | elle était juste, et c'est réglé |
| par = echoplan, aucune ancre ; ou éteint = ecrase | RoomPlan refuse le maillage : la profondeur devient la matière |
| dans `lecture.baies`, la profondeur donne l'avancée du mètre, pas le maillage | le maillage est aplati : on bâtit sur la profondeur |
| ni l'une ni l'autre, coffre présent | ni l'un ni l'autre ne le voit à cette distance : revoir la promesse |

## PROPOSITION pour les étapes 4 à 6 (jugée le 30/12/2026, corrigée)

**D'ABORD LE COFFRE DE VOLET SEUL, de bout en bout** : viser le haut de la fenêtre, lire « Coffre de volet · 14 cm », retrouver la même cote sur le plan. Le lecteur neuf REMPLACE `lireLeProfil`. Les autres reliefs attendent qu'il tienne ses seuils.

### 4. Lire le relief le long de chaque mur
**Matière.** Celle que le relevé du patron désigne ; à défaut de réponse, la profondeur, qui n'est pas aplatie. Le lecteur prend des points et ne sait pas d'où ils viennent. Il lit la SURFACE des triangles, plus les seuls sommets.
**Où.** Le Swift pur trouve des candidats (déroulé sur Linux) ; le JavaScript décide et pose (déroulé au banc). Un candidat : mur, début, fin, bas, haut, avancée, régularité de la face, joues VUES, accroches, points, nombre d'endroits d'où on l'a vu.
**Comment.** Par mur : carreaux de 10 cm (à 350 points/m², un carreau de 5 cm n'en reçoit que 0,9), écart médian, moins le décalage du mur entier (la dérive déplace tout le mur, elle ne fait jamais un relief). Un plateau d'au moins 15 cm de large, 6 cm d'avancée, face régulière à 1,5 cm près.
**On trace seulement si** : face plane ET une joue d'équerre vue ET une accroche (sol et plafond, plafond, ou baie avec un dessous) ET vu de deux endroits à 50 cm l'un de l'autre. Aujourd'hui rien ne l'enregistre : à noter par carreau dans l'accumulation de profondeur, sinon la condition est fictive. Un placard toute hauteur (sol au plafond, 35 à 65 cm de profondeur) est TOUJOURS une question. S'il manque UNE condition, c'est une question ; deux, rien, mais compté avec sa raison. Entre 3 et 6 cm : jamais tracé. Zone peu vue : dite non vue.
**Ce que ça devient, sans objet nouveau :**
| Relief | Élément existant |
|---|---|
| Coffre au-dessus d'une baie | `coffre` et `coffreSaillie` de la baie |
| Retombée, poutre coffrée | caisson sous plafond (`objetCaisson`) |
| Gaine, colonne, poteau, sol au plafond | murs courts qui décrochent le contour : surface, cotes et PDF suivent |
| Bout de cloison, retour | mur court |
| Joue de fenêtre | `avecLesBordsDuLidar` ; sa profondeur, notée |
| Niche du sol au plafond | décroché du contour ; joues et fond exigés |
| Niche à mi-hauteur | aucun élément : comptée, ni dessinée ni demandée |
**Ordre.** Coffres ; puis gaines et bouts de cloison ; puis retombées ; niches en dernier. Une famille ne sort qu'une fois ses seuils tenus. Un élément posé à la main n'est jamais remplacé.
**Risque.** Un décroché change la topologie des pièces : la famille « gaines » passe derrière les épreuves de pièces fermées, et s'abstient si une pièce cesse de se fermer.

### 5. La fluidité
Ce qu'on a lu : aucun de nos lecteurs ne garde une `ARFrame`, mais deux gardent son IMAGE pendant leur travail (couleurs, 5 fois par seconde ; photo de mur, le temps du redressement et du JPEG). Un tampon retenu manque à ARKit comme une prise entière. Et cinq lecteurs relisent la session chacun à son rythme, dont la boussole sur le fil principal sans rendre sa prise aussitôt.
Proposé, dans cet ordre : (a) un SEUL lecteur, cinq fois par seconde, qui distribue ; un client occupé saute son tour, jamais de file d'attente ; (b) la photo de mur travaille sur une copie réduite, l'image repart avant le redressement ; (c) couleurs à 2,5 fois par seconde dès que chaque case a ses 24 relevés ; (d) rien de neuf tant que les comptes du patron n'ont pas dit si la perte vient de nous (`nousParImage`), de la caméra (`camera`) ou du tracé d'Apple. (b), et la boussole qui rend sa prise aussitôt, sont confirmés, après l'essai. (a) attend les comptes. Le seuil devient : aucun arrêt causé par nous, et pas plus avec le relief que sans, même pièce.

### 6. Sembler intelligente
**Dire ce qu'elle comprend**, quand les quatre conditions sont réunies, une fois, deux secondes, léger retour au doigt : « Coffre de volet · 20 cm », « Gaine · 60 × 25 cm », « Retour de mur · 12 cm ». Jamais annoncé puis retiré : le candidat doit tenir trois secondes avant d'être dit, et si le calcul final le contredit, il devient une question : il ne reste pas sur le plan.
**Demander UNE chose** quand une baie n'a pas été vue au-dessus : « Visez le haut de la fenêtre ». Elle part dès que c'est vu. Trois par pièce au plus.
**Le doute, après, sur le plan** : « Avancée de 22 cm : mur ou meuble ? ». Sans réponse, pointillé, hors des surfaces. Trois au plus.
**Quand rien n'a été lu** : « Reliefs non lus sur ce scan. Ajoutez-les sur le plan. »
Une seule file de messages, celle qui existe (mur douteux, chaleur, mur manquant) : chaleur, puis mur manquant, puis demande, puis annonce. Rien pendant une phrase d'Apple, rien de 40 à 88 points sous la marge haute. Lecture en direct : hors du fil principal, une fois toutes les deux secondes, seulement les murs dont les points ont changé.

L'étiquette d'abord ; le tracé sur l'image de la caméra, une fois la fluidité mesurée.

## La barre du contre-expert (l'essentiel)
**Promesse** : une avancée ou un creux d'au moins 6 cm, large d'au moins 15 cm, balayé à moins de 2,50 m, à 3 cm près neuf fois sur dix. De 3 à 6 cm, ne rien dessiner ; sous 3 cm, c'est du bruit. Jamais « cloison de 72 » ou « de 98 ».
**Ne jamais dessiner** : plinthe, corniche, plaque ajoutée de 13 mm.
**Le coffre qui affleure le doublage est invisible.** « Aucun coffre vu » n'est jamais « pas de coffre ».

| Piège | Ce qui le trahit |
|---|---|
| Rideau, cantonnière | ondule de plus de 2 cm, pas d'arête droite ; exiger une face plane ET un dessous |
| Bibliothèque, placard | s'arrête sous le plafond, face creuse ; toute hauteur : on demande |
| Radiateur, climatiseur, meuble haut | ne touche ni sol, ni plafond, ni dessus de baie |
| Plinthe | 1 à 2 cm, au sol |
| Porte ouverte | 4 cm, large comme la baie voisine, part de ses gonds, vide derrière |
| Miroir, vitre | creux profond sans joues ; une niche exige joues et fond |
| Cartons | partent du sol, s'arrêtent à mi-hauteur |
| Dérive | tout le mur se dédouble, sans joue |

| | Essai (bruit 1 cm, 350 points/m² au plus, arêtes arrondies de 2 cm, 20 % de trous, dérive 2 cm) | Seuil |
|---|---|---|
| 1 | Maillage reçu, iPhone, 3 scans | 3 sur 3, 80 % des murs visibles couverts |
| 2 | 40 coffres de 6 à 25 cm | 36 trouvés |
| 3 | 60 retours, gaines, poteaux, retombées, niches de 6 cm et plus | 51 ; 6 sur 10 entre 6 et 8 cm |
| 4 | 100 pièces piégées sans relief | 1 inventé, 15 questions au plus |
| 5 | 100 murs nus, coffres affleurants, reliefs de 2 à 4 cm | 0 inventé |
| 6 | Cotes | avancée : médiane 1,5 cm, 9 sur 10 sous 3 cm ; place : 9 sur 10 sous 5 cm |
| 7 | 30 scans bâclés | 0 inventé ; la zone non vue est dite |
| 8 | Même pièce, 5 scans | même liste 4 fois sur 5, 3 cm d'écart au plus |
| 9 | Sans relief, plan identique ; avec | surface à 1 % près, épreuves vertes |
| 10 | 2D, élévation, 3D, PDF, 10 pièces | même cote partout, aucun texte ne se touche |
| 11 | Fluidité, iPhone, 5 min | médiane 55 images/s, aucun arrêt causé par nous, pas plus avec le relief que sans, 3 perdues/s au plus, 2 ms par image à nous |
| 12 | Vraie pièce au mètre, 10 reliefs | 8 trouvés, 0 inventé, dit en 2 s, « Terminer » + 1 s, + 100 Mo au plus |

Les 4, 5 et 7 ne se négocient pas. Tant que 1, 11 et 12 ne sont pas mesurés sur iPhone, personne ne dit au patron « le LiDAR voit les coffres ».

## Les trois suivantes
1. Lire la réponse du relevé du patron, et choisir la matière.
2. Le coffre de volet, de bout en bout, avec un lecteur neuf qui voit les plis d'une cantonnière et les joues d'un coffre.
3. La photo de mur sur copie, la boussole qui rend sa prise.
Ensuite : une seule origine pour toutes les pièces d'un logement. Apple la demande pour réunir des scans ; aujourd'hui chacune a la sienne, cause probable des réunions refusées. La couleur du sol et la rose des vents d'un plan à plusieurs pièces souffrent du même défaut (lu, pas corrigé).
