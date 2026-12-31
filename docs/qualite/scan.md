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

## LA PREMIÈRE RÉPONSE D'UN VRAI IPHONE (iPhone 15 Pro, iOS 26.7.1, version 97919b1)
« 12 s, reliefs NON LUS », iPhone frais ; 2 murs, une pièce de 1,2 m² non fermée. Le diagnostic complet n'est pas encore arrivé. Il reste dans l'iPhone tant qu'aucun autre scan ne l'a remplacé : le bouton rouge l'envoie SANS rescanner.

Cette phrase seule n'élimine presque rien : elle s'affichait pour chacun des cas ci-dessous.
| Cas | Ce que porte le diagnostic de cette version | Mot de la version suivante (`mesures.relief.fil.raison`) |
|---|---|---|
| Notre délégué `ARSession` ne reçoit pas les ancres | IMPOSSIBLE : on n'en a pas, on lit `currentFrame.anchors` | |
| L'iPhone chauffait | ÉCARTÉ par « iPhone frais » | `chaleur` |
| Suivi jamais revenu (15 s), caméra lente (15 s) | ÉCARTÉS par la durée | `suivi`, `images` |
| Relance jamais partie : RoomPlan n'a pas dit « je pars » | `secondes: 0`, `par: personne`, profondeur 0 % | `depart` |
| Relance jamais partie : configuration illisible | `eteint: inconnue` | `inconnue`, `sorte` donne son nom |
| Renoncé d'avance : app fermée pendant un scan précédent | `eteint: plantage` | `plantage` |
| Moins de 300 Mo libres | `eteint: memoire`, `memoireLibreMin` | `memoire` |
| RoomPlan reprend sa configuration à chaque fois | `eteint: ecrase`, `relances: 3` | `ecrase`, `pertes: 3` |
| ARKit n'applique pas la demande | le même `ecrase` : indiscernable | `refuse`, sans `temps.prise` |
| Repris au dernier moment | `par: echoplan`, sans `eteint` : indiscernable | `repris` |
| RoomPlan se dit allumé sans rien rendre | `par: roomplan`, `ancresMax: 0` | `muetRoomPlan` ; demandé quand même au bout de 3 s |
| Trop court | `par: echoplan`, sans `eteint`, `ancresMax: 0` | `court` (moins de 5 s demandé et suivi bon : `laisse`) |
| Demandé, gardé, suivi bon, et rien | le même : indiscernable du précédent | `muet` |
| Ancres vues, disparues à la fin | `ancresMax` > 0 | `perdu`, ou `fin` si l'image manquait |

SUPPOSÉ : reprise par RoomPlan, ou demande partie trop tôt. La nôtre partait à l'instant de `didStartWith`, avant toute image ; un développeur a vu RoomPlan remettre la position à zéro juste APRÈS cet appel. Elle attend désormais la première image.

### Maillage ou profondeur : ce que disent les sources
- Apple (WWDC23 10192) cite « la géométrie de la scène » comme usage d'une session fournie. Rien sur la profondeur, rien sur une relance.
- Forum 728601 : la session de `RoomCaptureView`, la NÔTRE, porte `sceneDepth` sans rien demander ; une `RoomCaptureSession` seule, non. Un développeur, sans réponse d'Apple.
- Forum 763400 : avec une session fournie, la profondeur disparaît ; elle revient en relançant la configuration après `didStart`. Rien sur le maillage.
- Chez nous, relevé du 18/10/2026 : des couleurs, donc de la profondeur, SANS relance.
- Un projet public écrit « vérifié sur l'appareil » : le maillage s'ajoute à la configuration de RoomPlan, qui continue. Il redemande toutes les demi-secondes, sans limite, et fournit sa propre session. Parole d'un inconnu, pas une preuve.

| | Maillage | Profondeur de chaque image |
|---|---|---|
| Demande une relance | oui, trois au plus | non |
| Preuve sur nos iPhone | aucune, un échec | des couleurs de mur ; à confirmer par `profondeurAvant` |
| Aplati sur les plans | oui, dit Apple | non |
| Bruit | déjà lissé | 1 cm par point environ (supposé) : accumuler, prendre la médiane |
| Dérive | suivie par ARKit, qui déplace les ancres | nos points posés ne bougent plus |
| Coût | mémoire et chaleur, à mesurer | déjà payé pour les couleurs |
| Plafond et sol nommés | oui | non, à déduire |

Avis : la PROFONDEUR devient la voie principale à prouver, le maillage un renfort. Au banc, le lecteur actuel lui trouve 22 coffres sur 40 et en invente 24 sur 100 : la matière ne suffit pas, il faut le lecteur neuf.
Défaut corrigé au passage : après une pause, sans maillage, la profondeur était jetée aussi.

### Sans l'un ni l'autre
Murs, baies et meubles de RoomPlan ; les réglages à la main (coffre, retour, plinthes) ; une question sur la baie, photo à l'appui, sans cote annoncée. Pas de coffre deviné : « reliefs non lus », jamais « pas de coffre ».

### CE QUE LE PROCHAIN ESSAI DOIT PROUVER, EN UN SEUL SCAN
Trente secondes, une pièce avec une fenêtre à coffre, rideaux ouverts, viser le haut de la fenêtre dix secondes ; avancée et hauteur au mètre dans la note ; bouton rouge.
1. `fil.raison` : un seul mot, et `fil.temps` qui le prouve.
2. `fil.avant.profondeur` et `temps.profondeurAvant` : la profondeur vient-elle sans notre demande ? Si oui, elle tient même si le maillage échoue.
3. `lecture.profondeur.points` et `lecture.baies` : l'avancée du mètre, à 3 cm près, au-dessus de la baie. C'est LA question.
4. `ancresMax` et la même ligne côté maillage.
Si 2 et 3 sont bons : lecteur neuf sur la profondeur. Si 2 est bon et 3 faux : viser plus près, puis revoir la promesse. Si 2 est faux : la demander, et recommencer. Un scan de dix secondes suffit pour 1 et 2, pas pour 3.

## LES RETOURS DE PLACO, ET UNE SEULE MÉMOIRE (tour 8, 31/12/2026)
Gaine dans un angle, poteau, doublage qui s'arrête, niche toute hauteur, bout de cloison. Rien n'a encore tourné sur un iPhone : tout est simulé, sauf mention.

**1. Ceux que RoomPlan rend, l'app les effaçait.** Les deux joues d'une saillie passaient pour les deux faces d'un mur ; la joue trop courte que RoomPlan saute laissait la pièce ouverte. 120 pièces par ligne, graines 11 à 13 :

| | Avant | Après |
|---|---|---|
| Saillie ou niche de 31 à 60 cm, 20 à 40 d'avancée | 53 justes | 120 |
| Saillie, sans ses joues (12 à 20 d'avancée) | 0 juste, 83 pièces sans sol | 120, 0 |
| Doublage, sans sa joue | 0 juste, 68 sans sol | 120, 0 |
| Gaine, sans sa joue | 0 juste, 67 sans sol | 120, 0 |
| Saillie de 10 à 30 cm de large | 0 à 13 | 25 à 71 |
| La face elle-même manque | 0 | 0 (RoomPlan ne l'a pas rendue) |

**1 bis. Dans un logement entier** (`tools/epreuves/logements` : cinq pièces, chacune relevée sur ses propres faces ; graines 20000 à 20199, tirées une fois le réglage fini). LA CAUSE : la face d'un décroché, à 30 cm de la cloison, passait pour l'autre face de cette cloison (`fusionnerMursDoubles` réunit jusqu'à 45 cm). Le décroché s'effaçait ; dans un angle de façade, sa joue emportait le coin, et la pièce avec. Corrigé : ce qu'une joue d'équerre relie à un mur avance DEVANT lui, ce n'est pas son autre face.

| Sur 200 logements, bruit 7 mm | Cinq pièces, avant | après | Séjour à son contour, avant | après |
|---|---|---|---|---|
| Gaine, angle de façade et cloison | 167 | 200 | 142 | 200 |
| Gaine, angle de deux cloisons | 200 | 200 | 0 | 200 |
| Poteau de façade | 198 | 200 | 198 | 200 |
| Poteau sur cloison | 200 | 200 | 0 | 200 |
| Doublage arrêté sur cloison | 200 | 200 | 0 | 200 |
| Sans décroché | 200 | 200 | 200 | 200 |

- Poteaux de 15 à 40 cm, RoomPlan ayant sauté tout mur de moins de 35 cm : la façade restait trouée et le séjour perdait son sol 126 fois sur 200 ; avec une gaine d'angle, 76 fois. Il n'en reste aucun : le mur se referme droit, sans le poteau.
- Le vide derrière un poteau ou un doublage contre une cloison restait blanc ; il se dessine plein s'il a la taille d'une gaine (80 cm et un quart de m² au plus, ou 20 cm de fond). Plus grand, ce peut être un placard dont RoomPlan a raté la porte : il reste clair.
- UN DÉCROCHÉ NE COÛTE PLUS UNE PIÈCE. La contre-expertise : une plaque sur rail de 7 à 13 cm perdait une pièce une fois sur trois (264 sur 1 600 sur ce banc), une gaine de façade de 3 à 7 cm 117 fois sur 1 600. Deux murs parallèles qui finissent côte à côte sur le même mur se soudaient en un seul coin ; et un bout refusé au coin restait en l'air. Corrigé à la cause. Par-dessus, un filet : les murs se soudent aussi sans les règles des décrochés, et l'on garde ce plan-là si elles perdent une pièce ou un sol, ou en inventent une petite. Plus aucune perte sur 11 200 logements (cloisons de 5 à 20 cm, gaines et doublages de 3 à 13 cm, bruit de 7 et 15 mm ; graines 88000 et suivantes).
- LE FILET JUGE LE PLAN FINI, une fois les murs redressés : sur 12 000 cloisons en baïonnette, redresser recroisait les murs 11 fois et les deux pièces s'ouvraient ; plus aucune. IL COÛTE, jusqu'au plan redressé, une seconde soudure sans décroché (88 murs : 7 ms au lieu de 4 sur Node, 31 au lieu de 16 sans compilateur), et les sols recomptés dès qu'il y en a un (108 murs : 12 au lieu de 6, 52 au lieu de 27 ; 28 et 203 avant de laisser de côté la place des noms).
- UNE PORTE DANS UN DOUBLAGE faisait du vide derrière lui une « pièce » : le filet se passait alors du décroché (118 des 120 plans qu'il écarte), et la cloison entière glissait en travers de 10 à 22 cm, une fois sur sept. La porte, elle, garde sa place le long du mur (2,4 cm près au pire, 799 baies). CORRECTION ÉCRITE, PAS ENCORE DÉROULÉE (`geometry/doublages`, épreuve `doublages`) : personne n'ouvre une porte sur un vide de 15 cm, elle traverse les deux ; doublage, vide et cloison deviennent UN mur épais, la porte dedans, le reste de la cloison ne bouge plus. Seulement si le vide a 20 cm de fond au plus et 50 cm de plus que sa porte : au-delà, c'est peut-être un placard peu profond ; en deçà, une gaine technique. Dans ces cas-là, comme avant. Elle ne sert que si un décroché change le plan, et le filet juge toujours après elle. Ce qu'elle coûte : la photo de la cloison, côté voisine, sur la longueur du doublage.
- LA FAÇADE DÉCALÉE D'UNE PIÈCE À L'AUTRE (un doublage d'un seul côté) garde ses deux coins, dès 10 cm ; ils se soudaient en un seul, de biais, et chaque pièce y gagnait ou y perdait la moitié du décalage. La dérive y ressemble, mais elle déplace la pièce ENTIÈRE : on compare les deux bouts de la cloison, et seulement si elle a ses deux faces. Séjour juste (300 logements) : à 12 cm, 99 % à 7 mm de bruit, 83 à 15 mm, 66 à ±2 cm de dérive ; presque aucun avant. À 10 cm, 40 %. À 15 cm, 98 % et plus, contre la moitié.
- CE QUE CETTE LIGNE LAISSAIT CROIRE ET QUI ÉTAIT FAUX : elle ne valait que pour deux pièces aussi profondes l'une que l'autre. Autour d'un DRESSING ou d'un placard, moins profond que sa voisine, rien ne changeait (contre-expertise : aucun plan sur 4 000), et c'est le cas du patron. LA CAUSE : pour écarter une dérive, on compare l'autre bout de la cloison ; au fond d'un dressing, il n'y a personne en vis-à-vis. Corrigé : la cloison du fond le dit aussi, elle aurait épaissi ou maigri d'autant si la pièce avait glissé d'un bloc. Et un placard que son doublage rapetisse passait pour un recoin inventé, ce qui annulait tout. 200 logements par ligne, façade du dressing décalée de 12 cm :

| Justes sur 200 | Avant | Après |
|---|---|---|
| Dressing de 1,4 à 2 m, bruit 7 mm, vers la pièce / vers la rue | 1 / 0 | 200 / 200 |
| Placard de 60 cm, bruit 7 mm | 0 / 0 | 200 / 200 |
| Placard de 60 cm, bruit 15 mm | 3 / 0 | 196 / 166 |
| Cloisons d'épaisseurs différentes (6 à 10 et 12 à 20), dressing, 7 mm | 0 / 0 | 200 / 103 |

  Banc du contre-expert, plan fini, 100 logements par ligne, dressing puis placard : décalés de 12 cm, à 7 mm de bruit, 400 justes sur 400 au lieu de 1 ; à 15 mm, 366 au lieu de 23. SON COÛT : sur 3 750 logements sans aucun décroché, 12 en gagnent un faux, et 5 y perdent leur surface juste (échelle fausse de 1 %, ou un mur mal placé de 5 cm). Aucune pièce perdue. RESTE : un dressing jamais ouvert pendant le scan n'a pas de murs relevés à l'intérieur ; sa façade ne peut pas se savoir.
- SON COÛT EN FAUX DÉCROCHÉS (sur 900 logements sans aucun) : aucun de plus quand les pièces dérivent, même de ±4 cm (42 avant, 42 après). Un mur mal placé tout seul de 3 cm : aucun si les faces de la cloison ne le suivent pas. Si elles le suivent, coins refermés, 19 au lieu de 1 : rien dans le relevé ne distingue alors une façade fausse d'une façade décalée ; à 2 cm, un seul.
- La taille d'une gaine se mesure sur son vide, sans la demi-épaisseur des murs : entre deux murs de 40 cm, une gaine de 56 × 20 restait blanche.
- Un trou se ferme jusqu'à 40 cm, sur une même ligne ou vers un angle. Une cloison arrêtée à 31 cm et plus d'un mur, en plein milieu, s'arrête là.
- Restent : doublage de 7 à 10 cm, un sur trois fondu dans la cloison (de 10 à 13 : 1 sur 100) ; vide de doublage de plus de 20 cm de fond, rempli comme avant quand deux pièces le bordent ; façade décalée au bout d'une cloison relevée d'un seul trait, ou qui longe deux pièces d'un côté : recollée en biais comme avant.

**1 ter. Une porte devant un vide de 30 à 60 cm : on n'y passe pas de temps.** Dans les diagnostics réels reçus, quatre plans et neuf portes : aucune n'a de mur parallèle derrière elle à moins de 90 cm. C'est peu, mais rien ne presse. Au banc, 600 logements tirés avec ce vide : de 45 à 60 cm, 102 sur 110 rendent les cinq pièces justes et le placard à sa taille ; de 30 à 45, 57 sur 88, et dans 28 autres le séjour avale le placard (0,3 à 0,5 m² de trop). Ce vide EST un placard : le compter comme une faute était notre erreur. À reprendre si un vrai plan le montre.

**1 quater. Quatre pièces autour d'une croix de murs épais** (contre-expertise). Dès 20 cm d'épaisseur, deux pièces en diagonale n'en faisaient plus qu'une. DÉJÀ DANS LA VERSION PUBLIÉE (6317dcd), mêmes chiffres. LA CAUSE : les quatre bouts de mur s'arrêtent à une demi-épaisseur du centre ; trop loin pour se souder ensemble, ils se joignaient deux à deux, et les deux coins formés restaient à quelques millimètres l'un de l'autre. Par ce fil, les deux pièces communiquaient. Deux coins formés à portée de soudure sont maintenant le même. Deuxième cause, même effet : un refend épais qui s'arrête au ras d'un séjour ouvert laissait dans le mur d'en travers un vide de son épaisseur, que la cloison d'en face visait sans rien trouver. Pièces perdues sur 100 logements tournés au hasard, bruit 7 mm (`releveSoude` seul) :

| Épaisseur | Croix, avant → après | Croix de six pièces | Séjour ouvert, deux chambres | Cloisons en baïonnette |
|---|---|---|---|---|
| 7 à 20 cm | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| 20 à 25 | 59 → 0 | 74 → 0 | 59 → 0 | 6 → 0 |
| 25 à 30 | 98 → 0 | 100 → 0 | 96 → 0 | 20 → 0 |
| 30 à 40 | 99 → 0 | 100 → 0 | 100 → 0 | 30 → 5 |
| 40 à 50 | 29 → 1 | 37 → 0 | 33 → 0 | 5 → 2 |

  Ensuite (`tour/scan-suite-2`), un refend en baïonnette garde son axe et se continue dans l'épaisseur de celui qu'il croise : de 30 à 40 cm, 5 perdues sur 100 → 0 (à 15 mm de bruit, 6 → 0) ; de 40 à 50 cm, 2 → 2 (6 → 7). LA CROIX DE PLUS DE 41 CM : 4 perdues sur 100 à 15 mm, 10 à 30 mm. Elles le resteront : à 45 cm, deux faces peuvent être un placard, et réunir plus large en mangerait.

  En T, en L, couloir de 85 à 110 cm entre deux murs épais, de 7 à 50 cm : aucune pièce perdue ni coupée, avant comme après. À 15 et 30 mm de bruit, restent 1 à 8 croix sur 40 au-delà de 40 cm. Épreuve : `croixdemursepais` (7 échecs sur 11 avant).

  Sur le banc du contre-expert, plan fini, graines neuves (35 570 logements, comparés un à un) : croix de 20 à 40 cm, 900 justes sur 900 au lieu de 110 ; ailleurs, 546 logements retrouvent une pièce perdue, dont 463 à cloisons MINCES dont les pièces avaient dérivé ou tourné. Aucune pièce perdue ni coupée en échange ; quatre petits traits de trop. Un plan déjà fait avec ce défaut se répare : « Recalculer les pièces » en rend 100 sur 100 (essai sur la version publiée).

**2. Une seule mémoire de profondeur** (`RoomScanMemoire.swift`), dès la première image, un pixel sur quatre, sans attendre la fenêtre. Elle remplace le nuage général (plein à 250 000 grains) et les abords des baies. Mesuré sur Linux, avec le vrai Swift : 0,5 ms par image (99 sur 100 sous 0,75 ; pire 10, quand elle double), 18,2 Mo au plus, 1 Mo au départ. Relire, mémoire pleine : 5 ms par baie, 10 ms par mur. Elle note où regarde chaque surface, si l'iPhone en était sûr, et si on l'a vue de deux endroits à 50 cm.

**CE QUI EST LIVRÉ** : les retours rendus par RoomPlan, et la mémoire de profondeur. CEUX QUE NOUS LISONS NE SE TRACENT PAS (`RETOURS_LUS.tracer`, un seul interrupteur) : ils se comptent. Le contre-essai confirme 60 à 65 justes sur 70, mais trouve 14 à 37 faux sur 336 pièges, dans six familles absentes de notre banc : colonne de 20 à 31 cm au plafond, meuble de 28 à 32 cm de fond au plafond, porte de 2,40 m ouverte contre le mur, placard coulissant toute hauteur, voilage tendu sans fenêtre déclarée, rideau poussé loin d'une fenêtre. On rallumera sur un relevé réel.

**3. Ceux que RoomPlan lisse se lisent dans la profondeur** (`geometry/retours`), mur par mur, APRÈS l'affichage du plan (`native/lireApresLePlan`). Du sol au plafond, 6 cm au moins, face plane, pas de mur nu derrière, joues droites, vu de deux endroits. Dernier réglage figé, puis graines 95 et 96, jamais vues ; 70 retours et 98 pièges difficiles par ligne :

| | Justes à 5 cm | Doute ou rien | Faux |
|---|---|---|---|
| Net | 65 | 5 | 0 |
| Flou de 1 pixel | 62 | 8 | 0 |
| Flou de 2 pixels | 63 | 7 | 0 |
| Dérive ±2 cm | 60 | 10 | 0 |
| Flou 1, dérive ±2 | 65 | 5 | 1 |
| Flou 2, dérive ±2 | 60, et 1 à moins de 10 cm | 9 | 2 |

- Avancée juste à 1,4 cm près au pire. Presque tous les doutes : plus de 32 cm d'avancée ET de large, un placard jusqu'au plafond a la même forme.
- Les trois faux : des rideaux poussés sur le côté, dont le flou efface les plis. Dans l'app, une fenêtre à moins de 30 cm en fait un doute ; le banc n'a pas de fenêtre, cette garde n'est tenue que par une épreuve à la main.
- LES SIX FAMILLES ABSENTES sont au banc (`PIEGES_DU_JUGE`, définitions à nous), et un logement entier se filme mur par mur (`logementFilme` : vingt murs meublés au hasard, le vrai lecteur) pour compter les faux PAR LOGEMENT. `MESURER_LOGEMENTS=tableau.txt N=40 npx jest --runTestsByPath __tests__/logementfilme.test.ts`, dix secondes par logement. Il ne dit pas tout : chaque mur est filmé seul, et la fréquence des meubles est estimée.
- LES FAUX PAR LOGEMENT (graine 91001, 40 logements par ligne, RoomPlan ne déclare rien ; avant, puis après la règle des plis et des rails). Un logement meublé, sans piège : AUCUN, dans tous les cas mesurés. Un piège ajouté :

| | Net, avant | après | Scan court, avant | après |
|---|---|---|---|---|
| Panneau coulissant seul | 0,25 | 0 | 0,45 | 0,03 |
| Façade de placard | 0,35 | 0,03 | 0,47 | 0,03 |
| Façade d'un mur à l'autre | 0,15 | 0 | 0,07 | 0 |
| Voilage | 0,45 | 0 | 0,55 | 0,03 |
| Porte haute ouverte | 0,17 | 0,07 | 0,10 | 0,10 |
| Rideau loin d'une fenêtre | 0 | 0 | 0,10 | 0,05 |
| Colonne étroite | 0,82 | 0,82 | 0,45 | 0,47 |
| Meuble mince | 0,95 | 0,95 | 0,72 | 0,72 |

  Flou d'un pixel et dérive de ±2 cm, avant puis après : panneau 0,47 et 0,03 ; façade 0,40 et 0 ; d'un mur à l'autre 0,23 et 0 ; voilage 0,38 et 0 ; porte 0,07 et 0,07 ; rideau 0,05 et 0,03 ; colonne 0,85 et 0,88 ; meuble 0,88 et 0,88 ; vrais retours inchangés (gaine 27, saillie 33, doublage 38). Bout de cloison, avant et après : 30 et 34 (graine 91001), 34 et 36 (95001) ; niche : 40 et 40, 39 et 39 ; aucun faux ailleurs.

  Vrais retours trouvés sur 40, à 3 cm, avant et après. Net : gaine 27 et 27, saillie 35 et 35, doublage 36 et 35, bout de cloison 34 et 35, niche 40 et 40. Scan court : 20 et 20, 22 et 21, 37 et 36, 17 et 24, 38 et 38. Perdus : un doublage dans chaque cas, une saillie en scan court. Restent la colonne et le meuble jusqu'au plafond, seulement si RoomPlan ne les déclare pas : l'interrupteur reste éteint.
- LA COLONNE ÉTROITE ET LE MEUBLE MINCE JUSQU'AU PLAFOND, et ce que coûte de les écarter (31/12/2026). Leur forme est exactement celle d'une gaine ; seule leur profondeur les range : un meuble fait 30 cm et plus. Tout ce qui avance de plus de 27 cm devient donc un doute, quelle que soit sa largeur (avant : plus de 32 cm d'avancée ET de large). 50 murs par case, avant → après, en net ; flou d'un pixel avec dérive : les mêmes à un près ; entre parenthèses, scan court :

| | Colonne, faux | Meuble mince, faux | Gaine, justes | Saillie, justes | Doublage, niche, bout de cloison |
|---|---|---|---|---|---|
| Sur 50 | 47 → 1 (26 → 0) | 47 → 0 (46 → 0) | 37 → 20 (24 → 13) | 46 → 39 (44 → 38) | rien de changé |

  Dans un logement entier, 40 par case : colonne 0 à 0,05 faux par logement (0,45 à 0,88 avant), meuble mince 0. LE PRIX : près d'une gaine lue sur deux, les profondes, se tait. C'est le sens voulu, un doute ne dessine rien ; il pèsera le jour où l'on voudra tracer, et seule la couleur (voir plus bas) pourrait les rendre. Aucun effet sur le plan aujourd'hui : l'interrupteur des retours est éteint.
- COULISSANT, VOILAGE, PORTE OUVERTE : CE QUI LES TRAHIT (31/12/2026). Ni leur épaisseur ni leur ondulation « en gros », mais quatre choses qu'aucune plaque ne fait :
  1. LE RAIL. Au-delà du bord d'un panneau, au ras du plafond, quelque chose continue dans son plan. Au-delà d'un doublage, rien.
  2. LARGE ET MINCE. Au milieu d'un mur, plus de 60 cm de large et moins de 10 d'avancée : un panneau, jamais une gaine. (Un vrai coffrage de cette forme se taira : le banc n'en tire pas, la perte n'est pas mesurée.)
  3. LES PLIS TOMBENT. Un voilage garde le même creux à la même place en haut et en bas ; le bruit d'une plaque, non.
  4. LE BORD LIBRE. Une plaque finit sur une arête et cache le mur ; un rideau finit sur un pli, une porte ouverte laisse voir le mur derrière elle.

| Faux, sur 300 à 450 murs par famille, trois conditions mêlées | Avant | Après | Autres graines, après |
|---|---|---|---|
| Panneau coulissant seul | 202 sur 450 | 1 | 5 sur 450 |
| Façade à deux ou trois panneaux | 198 sur 450 | 11 | 11 sur 450 |
| Façade d'un mur à l'autre | 58 sur 450 | 0 | 0 sur 450 |
| Voilage tendu | 195 sur 450 | 4 | 3 sur 450 |
| Porte haute ouverte contre le mur | 58 sur 450 | 36 | 22 sur 300 |
| Rideau loin d'une fenêtre | 9 sur 450 | 0 | 5 sur 300 |

  Aucun vrai retour perdu sur les premiers films (les mêmes gaines, saillies, doublages, niches) ; sur les autres, deux passent en doute, une saillie et une gaine. La règle 4 a été choisie en voyant les deux tirages ; les trois premières, le premier seulement.
- UNE FAÇADE COULISSANTE SE RECONNAÎT À SA MÉCANIQUE : des panneaux de même largeur, deux plans à 2,5 à 7 cm l'un de l'autre, et le rail de devant qui court au-dessus de celui de derrière. Les trois, ou rien. Reconnue 327 fois sur 450, et 391 sur 450 d'un mur à l'autre ; bords à 4 cm près huit fois sur dix, mais une façade à trois panneaux n'en montre parfois que deux. Un seul faux, un mur bossu, sur 13 260 autres murs : le seuil du rail a été relevé depuis, il n'y en a plus. UN MIROIR N'EST PAS SIMULÉ : la profondeur y lit la pièce d'en face, la règle se taira sans doute.
- CE QU'ELLE DEVIENT (`RETOURS_LUS.coulissants`, éteint, à part des retours) : la porte de RoomPlan que le LiDAR a vue coulisser d'un bout à l'autre devient un placard à ses panneaux, ou une double porte coulissante si une pièce relevée est derrière. Aucun mur ne bouge. Une façade lue où RoomPlan n'a pas vu de porte, ou un bout de façade, se compte au diagnostic et ne se dessine pas.
- LE DRESSING FERMÉ, JAMAIS OUVERT (31/12/2026) : c'est le cas du patron, et il devenait une « baie vitrée ». CE QUI TRANCHE : le laser traverse le verre et s'arrête sur un panneau. On lit donc si la baie est PLEINE : des points sûrs au nu du mur, sur huit bandes de hauteur sur dix, d'un bout à l'autre, le panneau de derrière jusqu'à 10 cm en retrait. Il faut aussi que ce soit une cloison INTÉRIEURE : une autre pièce est juste derrière ce vide, ou la pièce a son jour ailleurs, ou c'est une entrée ; aucune fenêtre sur la même ligne. Les deux, dès 1,60 m, et rien de relevé derrière : un placard coulissant. Un seul qui manque : comme avant. CETTE RÈGLE EST ALLUMÉE dans la branche, le plan change. Porte de 1,20 à 1,60 m : rien ne change.
  Au banc, net, 100 baies par famille : au nu du mur 100 pleines, en retrait 90, un panneau sur deux en miroir 39 (les autres se taisent). FAUX sur vitre, vitre qui renvoie, volet baissé, store, store devant, rideaux, voilage, demi-rideau : 0 sur 800. Un volet baissé derrière une vitre est loin du nu ; un store à 5 cm derrière aussi se tait. Les mêmes 800 pièges en flou de 1 et de 2 pixels avec dérive, en scan court, et le haut du mur jamais visé : 0 sur 4 000 en tout ; au nu du mur 500 pleines sur 500, en retrait 437 sur 500, à demi en miroir 197 sur 500.
  DE BOUT EN BOUT (500 logements de trois pièces et un couloir, façade de 1,60 à 2,80 m au fond de la chambre ou contre la voisine, pièces décalées de 3 cm au plus), une fois la façade lue pleine : 496 placards sur 500 ; les autres font moins de 1,60 m une fois mesurées. Sans lecture : 496 baies vitrées, comme avant. DANS UN LOGEMENT VIDE, un chantier, il n'y en avait que 228 : au-delà de 2,20 m et sans meuble, elle passait pour une porte de garage possible. Une pièce relevée à moins de 2,50 m derrière, sur toute la largeur, dit que ce vide est DANS le logement : cela suffit maintenant. LA LIMITE : si le laser se trompait et lisait pleine une vraie baie sur un pignon, le plan en ferait un placard une fois sur deux dans un logement vide, presque toujours dans un logement meublé. Tout repose sur la lecture.
  LE MIROIR : le laser y « voit » la pièce derrière le mur. On replie ces points ; s'ils retombent sur la pièce une fois sur deux, c'est un miroir. Au simulateur 72 sur 100 y retombent, contre 0 sur 100 pour un balcon ; le seuil a été réglé là-dessus, pas sur un iPhone.
  PAS UTILISÉS : la couleur et la texture (un panneau blanc et un store blanc ont la même), la hauteur jusqu'au plafond (une baie vitrée récente y monte aussi), le rail (caché quand la façade est au nu du mur). AUCUN VRAI DRESSING FERMÉ dans les relevés reçus : le diagnostic écrit maintenant, pour chaque grande baie, « pleine » ou non, et de combien.
- Avant ce dernier réglage (graines 71 et 72, 238 pièges, les 17 familles) : 0, 0, 1, 0, 1, 1 faux, dans le même ordre ; scan court, 54 sur 70 et 0 faux ; haut des murs jamais visé, 17 sur 70 et 0 faux.
- Quarante murs denses, d'un trait : 0,8 s sur Node, 2,3 s sans compilateur (1,2 à 2 s et 4,5 à 6 s au contre-essai). Le plan ne les attend plus. Par étapes, la main n'est jamais tenue plus de 33 ms sans compilateur, et le doigt garde la moitié du temps. Un autre scan part : la lecture s'arrête.
- LES COFFRES RESTENT À L'ARRIVÉE : dix baies, 0,05 s sur Node, 0,2 s sans compilateur. Un coffre peut remonter sa fenêtre : arrivé après coup, il bougerait une cote.

**4. Posés en vrais murs** (`geometry/retoursPoses`) : à blanc pour l'instant. Interrupteur allumé, avant tout le reste : surface, pièces et meubles suivent. Chacun s'essaie seul ; si une pièce ne se referme plus, ou si la surface ne bouge pas de ce qu'il prend, il n'est pas posé. 120 pièces par ligne, à 5 cm près : gaines et doublages, 119 à 120 ; saillies et niches de 31 cm et plus, 120 ; de moins de 30 cm, 113 jusqu'à 20 cm d'avancée, puis 36 à 71 (elles deviennent un mur épais, la surface reste à 0,2 m² près). Aucune pièce sans sol. DANS UN LOGEMENT, la gaine d'angle se posait 10 fois sur 32 : l'autre face de la cloison part du même coin, et on ne choisissait pas. Le mur d'angle est celui qui part vers la pièce, au plus près. Une cloison rendue d'un seul trait borde aussi la voisine : le mur reste alors derrière la gaine, qui s'y adosse. Cinq pièces, 200 logements, lecture supposée juste (posées, puis plan juste à 6 dm² près, sur le nombre de gaines) : cloisons de 7 à 10 cm, 921 et 920 sur 921 (196 avant) ; de 15 à 20 cm, 919 et 918 ; d'un seul trait, 924 et 923 sur 924 ; bruit de 15 mm, 921 et 855 ; dérive de 2 cm, 934 et 908 sur 935. En plein mur, toutes. Aucune pièce perdue.

**4 bis. Un bout de cloison qui finit dans la pièce** est UN trait et son épaisseur : le comparer au contour exact donnait toujours zéro, c'était le juge qui se trompait. À l'axe, au bout et à l'épaisseur (200 par ligne, 5 à 20 cm d'épaisseur, 20 à 120 de long) : vu de ses trois faces, son bout retombait sur l'axe en une miette de 2 à 5 cm, 46 à 115 fois sur 200 à 4 et 8 mm de bruit ; justes maintenant, 193 à 200 (175 à 182 à 15 mm). À 8 mm : axe à 0,3 cm, bout à 0,6, épaisseur à 0,6 (95 sur 100 sous 0,8, 1,7 et 1,8). De 18 à 24 cm, le bout se couchait sur le mur dont il part. Vu de ses deux faces, il reste debout (piste du contre-expert) : de 20 à 24 cm, 263 à 292 sur 300 au lieu de 20 à 43 à 7 mm de bruit, 174 à 201 au lieu de 57 à 63 à 15 mm. D'un seul trait, rien ne change, exprès : RoomPlan en invente. Banc du contre-expert : 349 bouts debout sur 400 au lieu de 84 ; en échange, une saillie de 18 à 26 cm dont RoomPlan n'a rendu que les deux joues laisse un petit trait 71 fois sur 200. Restent perdus : sans son bout, de 10 à 20 cm d'épaisseur et de 20 à 40 de long, 16 sur 200. La surface de la pièce ne retire pas son emprise : 0,2 m² au plus.

**4 ter. Le bout de cloison dans un passage rapide : ce n'était pas l'image, c'était notre garde.** Un retour doit être vu de deux endroits, à 50 cm l'un de l'autre ; on l'exigeait de CHAQUE joue. Or deux joues dos à dos ne se voient jamais du même endroit : qui a vu les deux est passé d'un côté, puis de l'autre. La garde ne vaut plus que pour un bout vu d'un seul côté. 100 bouts par ligne, à 3 cm près, aucun faux de plus sur les autres familles :

| Regards sur le mur | 8 | 12 | 16 | 20 | 28 |
|---|---|---|---|---|---|
| Net, avant | 36 | 63 | 74 | 84 | 97 |
| Net, après | 54 | 79 | 92 | 93 | 100 |
| Flou de 1 pixel, après | 60 | 84 | 95 | 96 | 100 |

- LA DISTANCE : le nez sur le mur (0,8 à 1,3 m), 50 sur 100 à 12 regards et 79 à 20 ; au large (1,9 à 2,6 m), 84 et 95. LE FLOU n'y fait rien. L'ANGLE : ce qui reste se tait parce qu'on n'a vu qu'un côté.
- EN VRAI : l'iPhone regarde jusqu'à cinq fois par seconde, tant qu'il bouge. Douze regards, c'est un mur traversé en deux ou trois secondes. Il faut du recul et passer des deux côtés, pas de la patience.
- UN GUIDAGE ? Pas nécessaire pour ça : la correction rend plus que la moitié de ce qui manquait. Ce qui aiderait le reste, sans mot ni question : sur le petit plan qui se dessine déjà, le trait d'un mur se remplit quand on l'a vu de deux endroits. Décision du patron ; rien n'est codé.

**5. Coffres, sur la mémoire neuve** (graine 841, 20 par ligne) :

| | Net | Flou 1 | Flou 2 | Dérive ±2 | Flou 1, dérive ±2 |
|---|---|---|---|---|---|
| Coffre | 17 | 7 | 1 | 9 | 4 |
| Coffre jusqu'au plafond | 16 | 5 | 0 | 14 | 2 |
| Coffre, rideaux ouverts | 18 | 15 | 9 | 9 | 14 |
| FAUX : poutre | 0 | 0 | 0 | 0 | 0 |
| FAUX : linteau épais | 13 | 1 | 0 | 11 | 0 |
| FAUX : store bateau remonté | 8 | 0 | 0 | 5 | 0 |
| FAUX : cantonnière rigide | 0 | 4 | 0 | 0 | 2 |
| FAUX : climatiseur, petite baie | 3 | 4 | 0 | 1 | 0 |

Mur nu, rideau fermé, faux plafond, retombée, fenêtre au plafond : aucun faux. Linteau et store attendent la règle « avancée de moins de 12 cm », que seul un vrai relevé peut régler. LE FLOU DES ARÊTES DÉCIDE ENCORE DES COFFRES, plus des retours.

**6. Les points « moyens ».** Sur les murs, ils comptent : à neuf points moyens sur dix, 35 retours sur 40 au lieu de 27 ; à un sur deux, 35 et 35. Aucun faux sur 40 pièges, dans les deux cas. Au-dessus d'une baie, non : mêlés aux sûrs, on passe de 5 ou 6 coffres sur 8 à 0 ou 1. Ils n'y servent que si l'iPhone n'a rien eu de sûr, et ne posent un coffre que si le maillage le voit aussi.

**Ce que seul un iPhone dira** : le vrai flou des arêtes (`marche` par baie), la part de points sûrs, le tremblement d'un mur nu, et si un vrai doublage donne bien ces formes. Premier relevé : une pièce avec une gaine ou un poteau, sa largeur et son avancée au mètre.

**Au diagnostic** : `reliefs.retours` (lus, raisons, largeur et avancée, tremblement du mur, jamais leur place ; `poses` et `ecartes`, ce que le plan en aurait pris et pourquoi pas le reste ; `calcul` et `pire`, le temps que ça a coûté), `lecture.memoire` (cases, octets, part sûre, moyenne et douteuse).

## PROPOSITIONS : UN SCAN PLUS SÛR ET PLUS FLUIDE (lecture du Swift, 31/12/2026)
Rien n'est codé ni mesuré : ce sont des lectures. Aucune ne pose de question. Dans l'ordre où je les ferais.

| | Ce que dit le code | Proposition | Risque |
|---|---|---|---|
| 1 | Une image tournée à plus d'un quart de tour par seconde se jette (`TROP_VITE`), et personne ne le compte. Elle prend quand même la place de « dernière pose lue » (`RoomColorSampler.tick`) : si l'on s'arrête net à moins de 2 cm et 1° de là, le regard POSÉ ne se lit pas | ne pas retenir la pose d'une image jetée ; compter les jetées dans `bilan()` | **FAIT** (`PoseLue`, `rapides` au diagnostic ; essai Swift : 60 arrêts sur 60 laissent leur image, 1 sur 60 avant). Jamais essayé sur un iPhone. Le compte s'affiche dans Profil › Diagnostic |
| 2 | La vitesse se mesure entre deux coups d'œil à 0,2 s, avec l'heure du téléphone, pas celle de l'image. Un geste vif au milieu condamne les deux bouts | **FAIT** (`Allure`) : deux coups d'œil à la pose, à 40 ms, à l'heure de l'image, juste avant de la prendre. Gestes vifs simulés : images gardées en pleine rotation, 74 sur 2 468 au lieu de 885 sur 3 372 ; chaque arrêt d'une demi-seconde garde la sienne, 1 581 sur 1 581 | Une seconde lecture de la pose, hors du fil principal ; l'image n'est plus prise quand le téléphone est immobile. Jamais essayé sur un iPhone |
| 3 | Un point lu à 3,4 m vaut un point lu à 1 m, alors que l'erreur grandit avec le carré de la distance | le proche chasse le lointain, comme le « sûr » chasse déjà le « moyen ». Il reste deux bits libres dans `etats` | Moyen : une case vue de près sur un bord seulement perdrait ses points lointains. Au banc d'abord |
| 4 | Cinq points par case de 5 cm. L'avancée en sort juste ; les bords des retours, c'est eux qui flottent | mesurer 8 points au banc avant de toucher au Swift | Mémoire : 18 Mo deviennent 24 environ. Refuser si les bords ne gagnent pas 3 mm |
| 5 | « Terminer » relit toute la table pour chaque mur (10 ms) et chaque baie (6 ms) : 0,2 à 0,3 s pour vingt murs | une seule passe, qui range chaque case chez ses murs | Moyen : c'est le cœur de la lecture. `essais-swift` doit rendre les mêmes cases, une à une, avant et après |
| 6 | L'aperçu se recalcule deux fois par seconde même si RoomPlan n'a pas bougé un mur : il croise chaque mur avec tous les autres | ne recalculer que si un mur, ou le chemin, a changé | Faible : la flèche du mur douteux suit la caméra, elle doit continuer |
| 7 | À chaque lecture, la couleur de TOUS les murs et meubles se cherche, même à l'autre bout du logement, l'image d'ARKit retenue pendant ce temps | ne chercher que les murs devant la caméra, à portée. En mesurer d'abord la durée : elle ne se compte pas aujourd'hui | Faible : un mur jamais « devant » n'aurait pas de couleur ; il n'en a déjà pas |
| 8 | Cinq lecteurs prennent chacun l'image courante à leur rythme (couleur, photos, boussole, relief, RoomPlan) | un seul lecteur, qui distribue | Fort : cinq fichiers à la fois. Seulement si l'iPhone montre des images perdues qui viennent de nous |
| 9 | Quand ARKit corrige sa position, nos points restent où ils étaient : tout le mur se dédouble | mesurer au relevé l'écart entre les deux passages devant chaque mur, et l'envoyer au diagnostic ; corriger ensuite, chiffres en main | Nul pour la mesure |

DÉCISION DU PATRON, rien n'est commencé : dire PENDANT le scan ce qui n'a pas été vu. On sait déjà, par la mémoire de profondeur, quelle part de chaque mur l'a été ; la fin du scan l'écrit « pas regardé » quand il est trop tard. Trois formes, de la plus discrète à la plus visible : le mur bien vu se remplit sur le petit plan ; une vibration légère quand la pièce est complète ; une phrase « Levez l'iPhone : le haut de ce mur n'est pas vu ». Risque : la même chose que les « 6 murs mal vus » d'avant, un voyant toujours allumé. Je proposerais la première seule, essayée sur un vrai relevé.

Déjà là, à ne pas refaire : la torche qui s'allume seule, le mur douteux le plus proche, le trou du contour à « Terminer », la chaleur dite à temps, le relief qui s'éteint quand il gêne.

## CE QUE LE LIDAR ET LES IMAGES DONNERAIENT DE PLUS QUE ROOMPLAN (réflexion, 31/12/2026)
Rien n'est codé. Le gain est une attente, pas une mesure, sauf mention. Aucune idée ne pose de question ; la 7 est la seule qui se verrait pendant le scan.

| | Ce que l'utilisateur y gagne | Ce qu'on a déjà | Première preuve à faire | Risque |
|---|---|---|---|---|
| 1. LE MUR À SA VRAIE PLACE : la face que le LiDAR a vue, au lieu de celle que RoomPlan arrondit | des cotes plus justes sur TOUS les plans, et des cloisons à leur vraie épaisseur | `nuDuMur` calcule déjà l'écart et la pente entre le mur de RoomPlan et ses points, puis les jette | les écrire au diagnostic (deux nombres par mur), et les lire sur un relevé avec un mur mesuré au mètre | nul pour la mesure ; déplacer un mur demande que ses quatre coins suivent |
| 2. PLUSIEURS PASSAGES : quand ARKit corrige sa position, le mur se dédouble | moins de murs doubles et de pièces décalées. La dérive a causé presque toutes les pièces perdues de nos bancs | la mémoire garde les points, pas l'heure à laquelle ils sont entrés | compter les murs dont les points font deux nappes parallèles sur toute leur longueur ; ensuite seulement, recaler un passage sur l'autre | moyen : un doublage fait aussi deux nappes, mais jamais sur tout le mur avec ses angles |
| 3. LE FAUX PLAFOND ET LA RETOMBÉE | où poser des spots, où passer une gaine : le métier même | le maillage donne déjà la hauteur par carreau ; la mémoire de profondeur, elle, écarte ce qui est couché | retrouver au banc une retombée de 10 cm, carreau par carreau | faible, si un doute garde un plafond plat |
| 4. LE MUR VU À DEUX DISTANCES : un point pris à 1 m vaut mieux qu'un point pris à 3,4 m | les bords des gaines et des coffres, qui flottent encore | la case ne sait pas d'où elle a été vue ; il reste deux bits | au banc : le proche chasse le lointain. Refuser si les bords ne gagnent pas 3 mm | une case vue de près sur un bord perd ses points lointains |
| 5. LA COULEUR AVEC LA PROFONDEUR | départager une gaine peinte comme le mur et une colonne de rangement : le reste que la forme ne tranche pas | la couleur de chaque mur est déjà cherchée ; pas celle de ce qui avance | sur un vrai relevé, comparer la teinte de l'avancée à celle du mur, sous la même lumière | fort : un meuble blanc devant un mur blanc, une ombre d'angle. Un indice pour SE TAIRE, jamais pour tracer |
| 6. LES PRISES ET INTERRUPTEURS DANS LES IMAGES | l'existant posé tout seul : sans doute le plus grand gain pour un électricien | les images et leur pose | aucune sans un modèle appris, donc des centaines de photos étiquetées | hors de nos règles d'aujourd'hui (ni bibliothèque, ni image réelle dans le dépôt). DÉCISION DU PATRON |
| 7. LE MUR VU SEULEMENT DE BIAIS OU DE LOIN | revenir dessus pendant qu'on y est, au lieu de l'apprendre à la fin | on sait la part vue de chaque mur, et si elle l'a été de deux endroits | aucune à coder : le trait du mur qui se remplit sur le petit plan, sans mot | c'est de l'écran pendant le scan. DÉCISION DU PATRON |

L'ORDRE : la mesure de 1 et de 2 d'abord, dans la même version, parce qu'elles ne changent rien au plan et qu'un seul relevé répond aux deux. Puis 3. Les 4 et 5 attendent ce relevé : le banc ne sait pas à quel point un vrai mur tremble.

## LE SCAN TRANCHE SEUL (31/12/2026)
Le patron : « si rien de détecté autour d'une fenêtre, ça doit être sûrement qu'il n'y a rien à détecter si le scan a bien fait son travail ». Rien n'a encore tourné sur un iPhone : tout ce qui suit est simulé, sauf mention.

**Quatre états par baie**, du natif au plan (`hautVu`) et au diagnostic (`reliefs.hauts`) :
| État | Ce qu'on en fait |
|---|---|
| coffre | posé, sans rien demander |
| rien | regardé, et il n'y a rien |
| doute | quelque chose avance, sans preuve suffisante : ni dessin ni question, un compte |
| pas regardé | ni dessin ni question, un compte et sa cause : jamais dans l'image, de trop loin (3,50 m), trop vite (90° par seconde), rien de sûr |

La seule question possible : une boîte de 30 à 50 cm, au ras de la baie et de sa largeur (`coffrePropose`, `questions-scan.md`).

**Trois défauts qui rendaient la profondeur muette, corrigés.**
1. Aucun coffre ne se lisait dans la profondeur : `profilsAuDessus` ne reçoit que les sommets du maillage. Sans maillage, comme sur l'iPhone du patron, il n'y avait rien à attendre.
2. Le nuage général prend un pixel sur trente-six et jette ce qu'il n'a vu qu'une fois. Autour des baies, `RoomScanAbords.swift` en prend un sur quatre (deux secondes devant une fenêtre, Swift déroulé sur Linux : 473 points sur la face du coffre au lieu de 60).
3. Notre filtre d'arêtes (3 % entre voisins) jetait le DESSOUS des coffres, vu de biais. C'est la seule preuve qu'une boîte n'est pas un tissu. Près des baies, une pente régulière passe pour une surface.

**Le lecteur** (`geometry/hautDeBaie.ts`) : face plane, dessous vu, au ras de la baie, de sa largeur (il mesure la largeur). Le maillage ne conclut jamais « rien » : aplati, il l'aurait dit 154 fois sur 160 devant un vrai coffre. Il ne fait que confirmer. Un meuble haut que RoomPlan a vu là l'emporte.

**Avant et après.** 120 coffres (6 à 25 cm), 294 pièges (rideaux, cantonnières, tissus tendus, stores, climatiseurs, meubles hauts), 90 murs nus ; tirages 501 à 503, jamais vus pendant le réglage.
| Conditions | Coffres posés | Doutes | Pas regardés | « Rien » à tort | FAUX coffres sur 294 |
|---|---|---|---|---|---|
| AVANT, sans maillage (l'iPhone du patron) | 0 | 0 | 120 | 0 | 0 |
| AVANT, maillage fin | 94 | – | – | – | **86** |
| AVANT, maillage aplati | 0 | – | – | 120 | 2 |
| Bon scan, profondeur seule | 84 | 31 | 3 | 2 | 2 |
| Bon scan, plus un maillage fin | 94 | 21 | 3 | 2 | 2 |
| Scan court (un passage) | 78 | 33 | 7 | 2 | 0 |
| Scan court, sans les corrections 2 et 3 | 1 | 84 | 26 | 9 | 0 |
| Bon scan, sans la correction 3 | 38 | 78 | 2 | 2 | 0 |
| Bruit doublé (2 cm) | 32 | 80 | 3 | 5 | 2 |
| Profondeur lissée sur 2 cm | 18 | 97 | 0 | 5 | 4 |
| Dessous illisible * | 0 | 116 | 1 | 3 | 0 |
| Haut jamais visé * | 0 | 0 | 120 | 0 | 0 |

\* Tirages 401 à 403 ; le lecteur a été durci ensuite. Sur les murs nus, aucun faux coffre ; dix doutes sur 90 à bruit doublé, aucun sinon. La ligne « maillage aplati » d'avant vient des tirages 401 à 403.

- L'ÉPAISSEUR COMMANDE. Au bon scan, 65 coffres sur 77 se posent à partir de 12 cm d'avancée ; 19 sur 43 en dessous. Un dessous de 8 cm donne trop peu de points.
- LA BOÎTE PROFONDE : 22 vraies sur 42 posent la question, aucun meuble qui déborde de la fenêtre sur 42 ; 5 pièges sur 294 la posent (des meubles hauts de la largeur de la baie).
- L'HYPOTHÈSE QUI DÉCIDE DE TOUT : la profondeur de l'iPhone est-elle lissée sur les arêtes ? Si oui, il restera surtout des doutes silencieux. `pente`, `dessous` et `plis` de chaque baie partent au diagnostic pour le savoir.

**La photo redressée ne tranche pas : écartée.** Mesuré en lui prêtant un œil PARFAIT (elle voit toujours un bord bas droit, de la largeur de la baie, avec son ombre). Tirages 401 et 402, bon scan : 13 coffres douteux deviennent certains, et 28 faux apparaissent sur 196 pièges, dont 27 tissus tendus. Un tissu tendu a le même bord et la même ombre. Elle pourrait au mieux ÉCARTER un rideau, que la profondeur écarte déjà.

**Moins de « pas regardé », sans corvée : à trancher avant de coder.**
1. Invisible, FAIT au tour 8 : la profondeur du haut des murs est gardée AVANT que RoomPlan n'annonce la fenêtre.
2. Visible, sans un mot : sur le plan qui se dessine pendant le scan, le trait d'une fenêtre se remplit quand son dessus a été vu. Rien ne clignote, rien ne bloque.
3. Écarté : « Visez le haut de la fenêtre ». C'est une corvée.

**Ce que le prochain scan dira** (`reliefs.hauts.mesures`, une ligne par baie, sans place ni nom) : `regard` (dans l'image, de près, lentement), `faibles` (pixels dont l'iPhone doute), `vu`, `avance`, `dessous`, `pente`, `plis`. À surveiller : le temps du plan (`attentePlan`) ; lire une baie prend 11 ms sur Node, davantage sur l'iPhone.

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
| RoomPlan ferme l'app en plein scan (iOS 27.0 à 27.2, signalé sur le forum d'Apple, fil 855198) | un seul plantage coupait le relief du scan suivant ; sous ces versions il en faut deux de suite (`renonceApresPlantage`). Et le scan coupé revient : copie de secours toutes les dix secondes (`RoomScanSecours.swift`), rendue par « Reprendre » | règle et fichier déroulés par `essais-swift` ; sur l'iPhone, à voir |
| Écran quitté pendant la relance | plus d'ordre dès que la vue n'est plus à l'écran ; la croix arrête le gardien avant ARKit | lu |
| Pause longue | ARKit reste chaud, maillage compris ; le gardien veille maintenant toutes les cinq secondes et ne fait que retirer | déroulé (règle) ; l'arrêt réel, lu |

### Le même jour, ensuite
- PHOTO DE MUR : elle travaille sur une copie réduite. L'image d'ARKit se rend après la copie, plus après le redressement et le JPEG. Sur un Mac : 130 ms retenus deviennent 17, puis 93 deviennent 6. Un défaut ancien s'est montré : un mur coupé par le bord de l'image était étiré (jusqu'à 266 pixels d'écart) ; corrigé, l'épreuve Mac attend une machine.
- CE QUE VAUT CHAQUE PHOTO DE MUR (`RoomScanVue.swift`), pour les questions de fin de scan : `vu` (le plus grand rectangle du mur entièrement dans l'image, y depuis le HAUT), `lumiere` (0 à 1, sur le mur seul), `file` (pixels de la photo de 1280 : la caméra relue un instant après, vitesse × pose). Ils suivent la photo jusqu'au plan et partent au diagnostic (`mesures.photos.vues`, quarante au plus, sans mur ni image). Seuils à régler sur de vrais scans.
- LE HAUT DU MUR MANQUAIT SANS QU'ON LE SACHE. La note ne regardait que l'intérieur du mur : sans ses vingt centimètres du haut, une photo restait « parfaite » et rien ne la remplaçait. Les bords comptent, le haut double. Et une photo prise quand RoomPlan ne connaissait qu'un bout du mur s'étirait sur le mur fini : elle perd sa note tant que le mur grandit, et à la livraison elle reprend sa place, le reste en gris. Une vue filée se refait.
- BOUSSOLE : elle rendait l'image d'ARKit à la fin du tour du fil principal ; aussitôt, désormais.
- PLUSIEURS PIÈCES : couleurs, sol et nord se posent là où leur scan est posé, une couleur de sol par pièce.
- TROIS SCANS : meubles déplacés, portes retirées et réglages tenaient au deuxième scan, pas au troisième. Corrigé (`retouchestroisscans`).
- BANC DU FUTUR LECTEUR (`tools/epreuves/scenesDuScan.ts`), sans le lecteur. Dispersion de la face en profondeur : plis 13 mm, coffre 7, tissu tendu 7 : la face seule ne sépare pas un tissu tendu d'un coffre.
- 300 Mo de mémoire minimale : un choix, à régler sur `memoireLibreMin` du relevé du patron.
- RÈGLE (remplacée le 31/12, voir « Le scan tranche seul ») : un coffre reconnu devient UNE question. Rien n'est dessiné ni compté sans « Oui » ; « Non » ne se redemande jamais. La branche `tour/coffre-question` porte ces réponses (`coffrePropose`, `coffreRefuse`, `repondreAuCoffre`) ; sa bulle est remplacée par les pages de fin de scan (`questions-scan.md`).

## LE SEUL RELEVÉ À DEMANDER AU PATRON (31/12/2026)
Une pièce : celle du dressing, avec une fenêtre à coffre et, si possible, une gaine ou un bout de cloison. Avec une version qui porte « ce que le LiDAR a vu part avec » (le relevé brut ne disait jusque-là que nos conclusions : on ne pouvait pas le rejouer).

1. SCANNER. Portes du dressing fermées, rideaux ouverts. Un tour le long des murs, à un mètre et demi, deux au plus, le haut des murs et le dessus de la fenêtre compris. Une à deux minutes.
2. MESURER AU MÈTRE, quatre choses : le coffre (ce qu'il avance, sa hauteur) ; la gaine ou le bout de cloison (sa largeur, ce qu'il avance) ; la façade du dressing (sa largeur, le nombre de panneaux, l'écart de l'un à l'autre) ; un mur entier, d'angle à angle.
3. ENVOYER. Profil › Diagnostic › « Envoyer le relevé brut » du haut de la liste, les quatre mesures dans le message. Avant tout autre scan : les points ne se gardent que pour le dernier.

Ce qu'il prouverait. On le relit au banc autant de fois qu'il faut (`tools/epreuves/relire`), sans rien lui redemander.

| On lit | Si c'est bon | Sinon |
|---|---|---|
| des points devant les murs | la profondeur arrive sur un vrai iPhone : tout ce qui est simulé ici peut commencer à compter | rien de la lecture ne peut servir ; on cherche pourquoi, dans `fil` |
| `sûrs`, `de deux endroits` | la garde « vu de deux endroits » est tenable à un pas normal | trop sévère : la moitié des bouts de cloison se tait, comme au scan court |
| `en l'air aux bords`, `marche` | LE CHIFFRE QUI MANQUE : l'arête est franche, et les coffres se lisent (17 à 18 sur 20 au banc) | floue de deux pixels : 0 à 9 sur 20, il faut un autre lecteur pour les coffres |
| `tremble` | un mur nu à 1 cm près, comme au banc | les seuils de 5,5 cm et de 3 cm remontent |
| la gaine, à 3 cm de son mètre | un vrai retour est lu ; avec aucun faux ailleurs dans la pièce, on peut parler d'allumer | on sait lequel des critères l'a refusée |
| le dressing | deux panneaux sur deux rails, à l'écart du mètre : façade de placard, sûre | un miroir, un rail plus mince, un écart de moins de 2,5 cm : la règle reste muette, elle ne se trompe pas |
| un mur entier, au mètre | l'échelle du relevé | la dérive, en vrai |

Un relevé ne prouve pas l'absence de faux dans les autres logements : il règle les seuils et dit si le banc ressemble à l'iPhone. Le fichier reste hors du dépôt, qui est public.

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
(Écarté le 31/12.) **Demander UNE chose** quand une baie n'a pas été vue au-dessus : « Visez le haut de la fenêtre ». Elle part dès que c'est vu. Trois par pièce au plus.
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

## La pièce perdue derrière un refend épais (31/12/2026)
Trouvée par le contre-expert. Une pièce au-dessus d'un refend de 25 à 45 cm, deux au-dessous, dont la seconde dépasse le bout du refend. Trois murs se réunissaient sur l'axe du refend ; la façade de la seconde, qui continue seule, restait à sa place, et la cloison à deux faces restait avec elle, à une demi-épaisseur de l'axe. La première pièce n'avait plus de coin : elle disparaissait. Un trait relie maintenant la cloison à l'axe, dans l'épaisseur du mur (`lienA`, `fusionnerMursDoubles`).

Pièces tournées, en miroir, chacune décalée de 2 cm au plus, bruit de 12 mm ; 400 logements par case, combien perdent une pièce, avant puis après :

| Refend | une pièce dessus, deux dessous | deux dessus | dépassé aux deux bouts | trois dessous |
|---|---|---|---|---|
| 7 à 15 cm | 1 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| 15 à 25 cm | 6 → 0 | 0 → 0 | 0 → 0 | 19 → 0 |
| 25 à 35 cm | 20 → 0 | 0 → 0 | 0 → 0 | 24 → 0 |
| 35 à 45 cm | 27 → 0 | 19 → 7 | 34 → 0 | 40 → 0 |

Les 7 qui restent : deux cloisons presque en face l'une de l'autre, de part et d'autre de plus de 40 cm de mur. Au-delà de 45 cm, deux faces ne sont toujours pas un seul mur : c'est la profondeur d'un placard. LE PLACARD DONT LA PORTE MANQUE a failli y perdre : son devant, à 25 cm de la façade, passait déjà pour l'autre face d'un mur, et le trait y ajoutait un décroché de 9 cm (400 plans sur 4 100 au banc du contre-expert, 1,6 % de surface). La cloison doit partir de sa face vers dehors, pas traverser l'épaisseur. LE PLACARD À 40 CM DE LA FAÇADE, de même : un trait de 25 cm le reliait à elle (8 plans sur 4 500). La façade restée seule doit dépasser le bout du refend, ou faire plus de 1,20 m. Croix, T, L, couloirs, passages, baïonnettes de 7 à 50 cm (4 800 plans, à 7 puis 15 mm de bruit) et les quatre plans réels : aucun changement.

## Les trois suivantes
1. Lire la réponse du relevé du patron, et choisir la matière.
2. Le coffre de volet, de bout en bout, avec un lecteur neuf qui voit les plis d'une cantonnière et les joues d'un coffre.
3. Les coffres dans les questions de fin de scan.
Ensuite : une seule origine pour toutes les pièces d'un logement. Apple la demande pour réunir des scans ; aujourd'hui chacune a la sienne, cause probable des réunions refusées.
