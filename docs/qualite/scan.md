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

  Flou d'un pixel et dérive de ±2 cm, avant puis après : panneau 0,47 et 0,03 ; façade 0,40 et 0 ; d'un mur à l'autre 0,23 et 0 ; voilage 0,38 et 0 ; porte 0,07 et 0,07 ; rideau 0,05 et 0,03 ; colonne 0,85 et 0,88 ; meuble 0,88 et 0,88 ; vrais retours inchangés (gaine 27, saillie 33, doublage 38). Bout de cloison et niche, après : pas mesurés, coupés à 90 minutes.

  Vrais retours trouvés sur 40, à 3 cm, avant et après. Net : gaine 27 et 27, saillie 35 et 35, doublage 36 et 35, bout de cloison 34 et 35, niche 40 et 40. Scan court : 20 et 20, 22 et 21, 37 et 36, 17 et 24, 38 et 38. Perdus : un doublage dans chaque cas, une saillie en scan court. Restent la colonne et le meuble jusqu'au plafond, seulement si RoomPlan ne les déclare pas : l'interrupteur reste éteint.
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
- CE QU'ELLE DEVIENT (`RETOURS_LUS.coulissants`, éteint, à part des retours) : la porte de RoomPlan que le LiDAR a vue coulisser d'un bout à l'autre devient un placard à ses panneaux, ou une double porte coulissante si une pièce relevée est derrière. Aucun mur ne bouge. Aujourd'hui, un dressing fermé de 1,70 m sans rien de relevé derrière devient une baie vitrée. Une façade lue où RoomPlan n'a pas vu de porte, ou un bout de façade, se compte au diagnostic et ne se dessine pas.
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

## LE COFFRE QUI COURT SUR TOUT LE MUR (31/12/2026)
Le patron, sur son iPhone : le coffre en placo n'est pas détecté, la 3D « laisse juste un vide ». Il va d'un angle à l'autre, des rideaux pendent dessous. RoomPlan avait arrêté le mur de la fenêtre au bas du coffre, et son voisin au plafond. Nos coffres se cherchaient baie par baie, à la largeur de la fenêtre.

**Deux décisions séparées, sans question.**
1. LE MUR MONTE au plafond, coffre ou non (`mursAuPlafond`, `geometry/hautDesMurs.ts`). Preuves dans l'ordre : la profondeur, la carte du plafond, les voisins jusqu'à l'angle. Restent bas : garde-corps, paroi de douche, double hauteur, les deux pieds d'un comble, un haut lu en pente.
2. LE COFFRE SE POSE s'il est mesuré (lecteur remplacé le 02/01/2027, voir plus bas) : face plane, dessous plein sur sa longueur (`lireLeDessus`). Sinon, le mur seul. Jamais d'avancée supposée : au banc les vrais vont de 12 à 45 cm, une valeur courante serait une cote fausse, et des rideaux sans coffre en feraient naître une.

UNE CANTONNIÈRE N'EST PAS UN COFFRE. Vue floue, elle rend une face plane et un faux dessous. Ce qui les sépare : le dessous d'un coffre est de niveau, sur toute sa longueur, et rend autant de points que sa face à surface égale ; le bord d'une cantonnière, deux à trois fois moins. Compter les points DANS le volume ne sépare rien.

TROP FLOU POUR LE DIRE. À flou de deux pixels ce faux dessous devient plein et de niveau : 178 cantonnières sur 600 passaient. Mais il bouge d'un regard à l'autre, de 5 mm au moins ; un vrai, de 1 à 2 mm. Au-delà de 3,5 mm, sous 26 cm d'avancée, rien ne se pose et le mur monte. Sauf si le plafond tremble autant (l'iPhone a glissé d'un passage à l'autre) et que l'avancée dépasse 16 cm. Prix : à ce flou, presque aucun coffre de moins de 26 cm ne se pose. Les chiffres du vrai iPhone (`tremble`, `deTrop`) partent au diagnostic.

LE COFFRE LU ÉTAIT ÉTEINT du 01 au 02/01/2027 : des placards au-dessus d'un passage large passaient pour des coffres. RALLUMÉ le 02/01 pour un seul lecteur, voir « Le coffre de la chambre » juste après. Éteint, aucun chemin ne pose de boîte ; un coffre réglé à la main n'en dépend pas ; le verdict est calculé quand même et part au diagnostic. `relire` le rejoue. Épreuve `coffreeteint`.

VOIR UN PLAFOND NE SUFFIT PAS À MONTER UN MUR (`monteeDuMur`). Une cloison de dressing, un claustra, une tête de lit s'arrêtent exprès sous lui, et montaient de 72 à 85 cm. Il faut voir quelque chose DEBOUT entre le haut du mur et le plafond, le mur lui-même ou ce qui le cache (face d'un coffre, rideaux), sur la moitié au moins des tranches de 10 cm où le plafond se voit devant. Ouvert : le mur garde la hauteur de RoomPlan, et ne fait monter personne. Pas assez vu : aux voisins de répondre. Sous une pente douce, le mur prend la hauteur du plafond AU MUR. Un coffre au-dessus de rideaux passe parfois pour une pente : sa face, d'aplomb sur toute sa hauteur, le dit.

### Le coffre de la chambre (02/01/2027) : le premier relevé d'un vrai iPhone
Le patron, pour la troisième fois : « le coffre de volet roulant n'a pas été détecté encore une fois ». Ses points étaient enfin au diagnostic. TROIS CAUSES, une seule suffisait.
1. RoomPlan avait mené le mur de la fenêtre AU-DESSUS du plafond. Le lecteur cherchait le plafond plus haut que le mur, ne trouvait rien et se taisait (« pasVu »).
2. Les gardes étaient réglées sur des scènes propres. Un vrai relevé a chaque surface en deux ou trois exemplaires à quelques centimètres (le suivi glisse), un flou que l'iPhone n'a pas su mesurer, et des rideaux pendus DEVANT le coffre. Chacune suffisait à tout refuser.
3. Même lu, il n'était pas posé : l'interrupteur était éteint.

UN MUR NE TRAVERSE PAS SON PLAFOND (`plafondSousLeHaut`, `mursTropHauts`). Le plafond vu sous le haut du mur, sur sa longueur, et rien au-dessus : le mur y descend, à la hauteur exacte de ses voisins s'ils s'y arrêtent aussi. Pas vu devant lui : un voisin d'angle l'a vu à plat et tous les autres s'arrêtent là. Restent hauts : pignon (voisins en pente), double hauteur, faux plafond partiel. Côté natif, les murs menés trop haut se relisent les premiers (`malHauts`) : avant, c'étaient tous les AUTRES qui passaient pour trop bas et prenaient les places.

LE COFFRE SE CHERCHE COMME UNE BOÎTE ENTIÈRE (`geometry/coffreDuMur.ts`) : une face qui monte au plafond, un dessous de niveau du mur jusqu'à elle, une place au-dessus d'une baie. Chaque refus a un mot, qui part au diagnostic (`boite.refus`). Ce qui sépare :
- CANTONNIÈRE, BANDEAU : creux, leur faux dessous REMONTE vers le mur. Le compte des points ne sépare rien.
- CLIMATISEUR : du jour au-dessus de lui, moins de 1,15 m, et il ne couvre pas sa baie.
- PLACARD : 28 cm d'avancée au plus sans fenêtre, 33 sur une fenêtre ; davantage seulement très plat ou d'un angle à l'autre.
- RIDEAU, ARMOIRE : la face descend, ou pas de dessous.

POSÉ D'OFFICE, sans question, sous le nom « Coffre de volet roulant » : c'est un caisson de plafond comme un autre, au plan, en 3D, en visite et au dossier ; la baie s'arrête dessous. Il se règle et se retire d'un geste ; retiré, il ne revient à aucun passage (`PlanRendu.coffres`).
QUASI CERTAIN MAIS MAL MESURÉ : rien ne se pose, une cote inventée est pire ; le mur rejoint le plafond. Pendant le scan, l'app demande de viser le dessous si elle voit la face au-dessus d'une baie et pas lui.
LES DEUX AUTRES LECTEURS RESTENT ÉTEINTS : `parLaBaie` (le profil d'une fenêtre) et `parLaCarte` (le caisson de la carte du plafond).

LE BANC (`tools/epreuves/scenesDesCoffres.ts`) a son bruit : deux pixels de flou, surfaces en double, murs mal hauts dans les deux sens, nuit, peu regardé. Un tirage jamais vu pendant les réglages, dix scènes par famille ; « justes » : 5 cm près en avancée et en hauteur, 15 aux bouts. AVANT, RIEN N'ÉTAIT POSÉ, ni vrai ni faux.

| Famille | Justes | Mal mesurés | Ratés |
|---|---|---|---|
| Pleine largeur ; contre un angle ; sur une porte-fenêtre | 27 sur 30 | 0 | 3 |
| Court ; débordant ; baie pas vue | 23 sur 30 | 2 | 5 |
| Sur une fenêtre ; sur une baie vitrée | 14 sur 20 | 6 | 0 |
| Rideaux dessous ; tringle dessous | 15 sur 20 | 2 | 3 |
| Rideaux devant, du plafond | 5 sur 10 | 5 | 0 |
| Baie nommée « porte » | 5 sur 10 | 1 | 4 |
| Poutre le long du mur | 8 sur 10 | 0 | 2 |
| Retombée de plafond | 3 sur 10 | 0 | 7 |
| Mur visible entre le coffre et le plafond | 0 sur 10 | 0 | 10 |

Pièges, 190 scènes : 8 inventés. Cantonnières 5 sur 20, climatiseur sur une fenêtre 2 sur 10, rampant 1 sur 10. Aucun sur les 150 autres : placards, meubles hauts, armoire, hotte, rideaux, voilage, store, corniche, poutre en travers, faux plafonds, mur nu. Neuf coffres posés sur dix ont leur avancée et leur dessous à 3 cm près. Son relevé à lui reste lu avec un quart de ses points, et avec un centimètre et demi de tremblement en plus.

RESTE FAUX, connu et voulu :
- une cantonnière de tissu tendu, collée au plafond et vue floue, a les mêmes points qu'un coffre : une sur quatre se pose. Elle se retire d'un geste ;
- un climatiseur collé au plafond et aussi large que sa fenêtre aussi ;
- un coffre qui laisse voir du mur au-dessus de lui est refusé, comme un climatiseur ;
- une avancée de plus de 28 cm au-dessus d'une « porte », ou sans baie, est refusée, comme un placard.
Épreuves : `coffrevrai`, `coffredumur`, `coffreeteint`.

### Le relais (01/01/2027, midi) : où en est le haut des murs
Tout vient de pièces simulées. Le flou du vrai iPhone reste inconnu jusqu'au prochain diagnostic du patron : c'est lui qui décide de la suite.
- LE MUR SEUL (`db07232`) : accepté avec réserve, réuni. Cloisons basses nues : 0 montée sur 288 pièces. Vrais murs coupés : 1 resté bas sur 720. Sur le relevé du patron, reconstitué en partie, le mur monte de 33 cm.
- SA RÉSERVE EST LEVÉE sur `tour8/cloison-habillee`, jugée, puis finie sur `tour8/cloison-finie` (voir plus bas) : une cloison de 1,95 à 2,10 m HABILLÉE, ou voisine d'un mur, montait à tort. `tour8/mur-doute` la tenait basse mais rendait le vide du patron : elle est remplacée, à ne pas réunir.
- LA BOÎTE DU COFFRE (`300a2c3`) : refusée, éteinte. Placards au-dessus d'un passage de 1,20 m et plus, 8 à 9 faux sur 10 ; et un flou lu trop net si les meubles sont nets et le bandeau flou (2 px lu 0,65).
- `tour8/coffre-suite`, pas jugée : seule une vraie fenêtre excuse un volume profond ; sans elle, 25 cm au-dessus d'une porte, 30 ailleurs. 0 faux sur 480 pièces pièges, dont 192 à placard ou meuble haut ; 57 vrais coffres posés sur 144. Prix, mur par mur : une baie que RoomPlan nomme « porte » perd 42 % de ses coffres, les plus profonds ; celui du patron, 22 cm, se pose.
- LE FLOU : deux arêtes d'accord ne suffisent pas, elles peuvent se tromper de sujet. Porte ouverte, flou égal partout : 120 lus sur 120, pire écart 0,25 px. Piste prête, pas mesurée : ne juger un dessous que vu d'assez près (`tour8/banc-pres`).
- LE RECALAGE (`tour8/recalage`) : REFUSÉ POUR L'INSTANT, sans défaut connu. La cause du rouge : redire la hauteur passait pour un nouveau saut et faisait oublier les murs. Swift vert, un décalage de 5,2 cm ramené à 0,2 cm au plus en médiane, huit bruits sur huit, un seul plafond en mémoire. Mais les pièces n'y gagnent rien : 57 coffres sans lui, 56 avec ; 3 mal cotés, puis 0 ; 6 pièces avec un mur bas, puis 8. Les 96 → 111 d'avant ne se retrouvent pas. Suite complète pas jouée. À reprendre si le diagnostic montre des surfaces en double.
- PIÈCE VIDE (`tour8/piece-vide`) : reprendre le flou de la pièce d'avant est retiré (173 faux sur 6 720 à 2 px). CARTE DU PLAFOND (`tour8/carte-plafond`) : inventaire à rejouer, son tirage a été coupé.
- POUR REJOUER un diagnostic reçu : `relire` (`tools/epreuves/relire.ts`). Les bancs tournent sur `tour/lidar-bancs`, la suite sur `tour/lidar-essais`, à écraser sans crainte.

### La cloison habillée (01/01/2027, après-midi)
Tout est simulé, par pièce entière, sauf une ligne. Épreuve `cloisonhabillee`, rouge sur l'ancien code.
- LA RÈGLE, en trois temps (`monteeDuMur`). Le mur LUI-MÊME se suit-il de la coupe au plafond, sur un dixième de sa longueur ? Il monte. Sinon, le plafond se voit-il DERRIÈRE lui, sans rien qui le touche ? C'est ouvert. Sinon, ce qui le dépasse s'arrête-t-il à plus de 9 cm du plafond ? `doute`.
- LE DOUTE SE TRANCHE PAR LA PLACE DU MUR (`dansLaPiece`). Au pourtour, c'est un mur et son armoire : il monte, comme avant. Au milieu (la pièce des deux côtés), c'est une cloison : elle reste basse. Resserré depuis, voir « La cloison finie ».
- NE COMPTENT PLUS : le mur d'en face d'un passage étroit, et les douze centimètres de chaque bout, où l'on voit le mur d'à côté.
- AU POURTOUR, trois lectures ne se croient plus, les voisins répondent : « ouvert » sous une baie (une vitre ne rend rien), un plafond plus bas que le mur (le dessous d'un coffre), une hauteur lue sur trop peu de plafond.
- GRAINES NEUVES, 256 pièces par cas (dont 64 où l’on longe aussi la cloison), quatre façons de filmer, avant puis après. CLOISONS MONTÉES À TORT : armoire adossée 156, 1 ; plantes dessus 147, 19 ; passage étroit 66, 0 ; dressing d'angle 103, 4.
- VRAIS MURS RESTÉS BAS, mêmes graines : coffre et rideaux 1, 0 ; coffre en L 9, 8 ; coffre en U 28, 12 ; retombée 1, 0 ; poutre contre le mur 1, 0 ; poutre à distance 20, 20 ; rampant 0, 0 ; rampant doux 12, 11 ; baie presque au plafond 53, 0. Avec `tour8/mur-doute`, le coffre en U en laissait 48 et le rampant doux 43.
- RÉEL : sur le relevé du patron, reconstitué en partie, son mur monte toujours de 33 cm, sans doute, 40 tirages sur 40.
- CE QUI CÈDE : des plantes ou une armoire à moins de 12 cm du plafond passent encore pour un mur (armoire : 61 sur 256, contre 158). Un coffre en U ou une poutre à distance gardent leurs restes.
- LE PRIX : un vrai mur ENTRE DEUX PIÈCES, coupé trop bas et jamais longé, reste bas 72 fois sur 768, contre 38 avant ; surtout quand le haut est peu visé. Longé des deux côtés : 0 sur 256, contre 8.
- POUR REJOUER : branche jetable `essai/cloison-corpus` (`tools/corpus.ts` filme une fois, `tools/rejouer.ts` rejoue une version en cinq minutes).

### La cloison finie (01/01/2027, soir) : un doute ne laisse plus un vrai mur bas
`tour8/cloison-finie`. Le juge avait accepté la cloison habillée avec une réserve : au moindre `doute`, le deuxième mur du patron restait à 2,17 m, et la carte du plafond se taisait. Épreuve `cloisonhabillee`, « un doute, mur par mur » : 9 rouges sur 15 avec l'ancien code.
- UN DOUTE NE RETIENT QU'UNE CLOISON (`basse`) : au milieu de la pièce, sans porte, 2,25 m au plus. Un bout dans le vide ne dit « au milieu » que s'il y a des murs des deux côtés, sur sa longueur.
- COUPÉS D'UN MÊME TRAIT (`memeTrait`) : deux murs en angle arrêtés au même centimètre, l'un vu monter, l'autre le suit, même en doute, même la cuisine relevée derrière. Chez le patron, les deux hauteurs sont égales au centième de millimètre.
- LE DESSOUS D'UN COFFRE N'EST PAS UN PLAFOND (`profond`) : lu au haut même du mur, un plafond ne se croit que s'il va à plus de 60 cm du mur. Sinon, les voisins et la carte répondent.
- LE MUR SE SUIT AU-DESSUS DE SA COUPE (`suit`), dans son propre plan, sur 15 cm : ce n'est pas le bord d'une cloison. Lui, et un mur de plus de 2,30 m, montent même avec un bout libre.

SIMULÉ. Quatre tirages de 540 vrais murs et 296 cloisons ou murs bas à raison. Le dernier n'a été ouvert qu'une fois tout fini.
| | Avant 9d511da | 9d511da | Fini |
|---|---|---|---|
| Vrais murs restés bas, quatre tirages | 32, 33, 27, 31 | 24, 40, 30, 23 | 10, 19, 15, **14** |
| Les mêmes, avec la carte du plafond | 16, 12, 11, 10 | 19, 25, 19, 15 | 6, 9, 7, **6** |
| Cloisons montées à tort, sans carte, puis avec | 59, 56, 43, 63 ; 92, 79, 73, 87 | 2, 3, 3, 2 ; 12, 9, 17, 9 | les mêmes que 9d511da |
| Mur à bout libre, coffre en L, cuisine relevée, scan pressé (72) | 52 bas | 42 bas | 27 bas |

RÉEL, reconstitué en partie : les deux murs du patron montent 40 fois sur 40, dans les quarante situations essayées (le deuxième mur lu, en doute, plafond pas vu, les deux en doute ; avec et sans carte ; seul, ou avec une cuisine dessinée derrière lui de trois façons). Avec 9d511da, 0 sur 40 dès qu'il y a doute, sauf une cuisine en retrait. Sans aucune lecture ni carte, le deuxième reste bas : rien ne le dit.

CE QUI CÈDE ENCORE
- Scan pressé, sans carte : un mur en épi dont on n'a rien vu au-dessus ; un rampant lu à tort (`pente`) ; un refend derrière une bibliothèque. C'est l'essentiel des 14.
- JUGÉE le 01/01/2027, tirage neuf et 13 pièges : acceptée avec deux retouches, faites. (1) Le bas d'une PENTE DOUCE passait pour le dessous d'un coffre : la règle ne vaut plus que pour un plafond lu à plat (18 murs de pied montés sur 36 en scan pressé, 11 ensuite). (2) Un mur de 90 cm sous un faux plafond à son ras montait : on n'ôte plus 40 cm à chaque bout d'un petit mur (36 sur 72, puis 31). Bilan pressé, sans carte puis avec : vrais murs restés bas 78 et 22 sur 540 (9d511da 144 et 81) ; murs bas montés à tort 76 et 75 sur 480 (9d511da 49 et 24, avant lui 84 et 131). « Les mêmes que 9d511da » ne vaut donc que pour les familles du tableau ci-dessus, pas pour les pièges.
- À faire un jour : « Hauteur » sur un mur plein ; une cloison montée à tort, sans porte ni fenêtre, ne se baisse pas seule.
- LE PRIX, en scan pressé et avec la carte (36 pièces par ligne) : cloison de 2,10 à 2,25 m qui porte une porte, 15 montées (9d511da 2, avant lui 15) ; cloison au bord du relevé, rien derrière elle, 22 (1, puis 23). Rien ne les distingue d'un vrai mur coupé.
- Sans carte : un mur en épi de plus de 2,30 m sous un faux plafond à peine regardé monte 8 fois sur 36 (0 avec 9d511da). Avec la carte, jamais.
- PAS ESSAYÉ : un vrai iPhone ; deux passages réunis, où « le même centimètre » peut se perdre.

UN MEUBLE HAUT DE CUISINE a la forme d'un coffre. RoomPlan le déclare souvent : ce qui est déjà un meuble n'est pas un coffre. À défaut, sans fenêtre ni porte-fenêtre (1,10 m au moins) dessous, il lui faut des cotes de coffre (moins de 30 cm d'avancée ou 32 de haut) et pas de cuisine sous lui.

ARRÊTÉ AILLEURS : RoomPlan s'arrête aussi DANS la face, jusqu'à 17 cm au-dessus du dessous : le coffre se pose. Plus loin (`decale`), le mur monte, rien ne se pose.

LE PREMIER VRAI RELEVÉ (01/01/2027) a montré que nos scènes étaient trop propres, et que le lecteur d'alors y aurait refusé le coffre quarante fois sur quarante. Le suivi glisse d'un passage à l'autre : plafond et face existent en DEUX EXEMPLAIRES, à cinq centimètres l'un de l'autre, et un mur nu tremble de 12 à 22 mm. Condition `vrai relevé` du banc. Le lecteur s'y mesure maintenant au plafond : plat, ce qu'il s'étale dit de combien on a glissé, et chaque tolérance s'ouvre d'autant. Un rampant ne s'étale pas, il monte : c'est la pente qui le dit, là où ses points s'entassent.

FLOU, et plus encore glissé, un bandeau creux fait un dessous de coffre presque parfait : 202 faux sur 1 984 pièges. Le flou se mesure donc dans les images (`mesurerLesAretes`, `RoomScanMemoire.swift`) : ce qu'une arête franche déborde, en pixels. Jusqu'à 1,1 pixel, le coffre se pose. Au-delà, ou si l'on n'a pas pu mesurer, rien ne se pose sous 32 cm d'avancée : le mur monte seul (`NET`). Demander d'autres preuves à la place a été essayé trois fois ; chaque tirage neuf a retrouvé des bandeaux (7 lames creuses sur 192 au dernier).
TIRAGE NEUF, condition `vrai relevé`, 560 coffres et 1 456 pièges par ligne : flou 1, 460 posés ; flou 1,2, 165 ; aucun faux. Flou 2 (160 et 416) : 36, aucun faux. Avancée à 1,1 cm près en médiane, 2,8 neuf fois sur dix, 5 au pire. Accepté à tort, le flou de 1,2 ferait 6 faux. Jamais mesuré à ce jour : ce que vaut le vrai iPhone. La forme seule (d'un angle à l'autre, 20 cm d'avancée, 35 de haut) ne prouve rien : un bandeau sur quatre de cette forme passait aussi. Que RoomPlan arrête son mur au dessous non plus : dans la même pièce il en a arrêté un autre aussi bas, où aucun dessous ne se lit.

LE DIAGNOSTIC rejoue le haut des six premiers murs arrêtés trop bas (`hautsDesMurs`, points compacts, aucune photo) ; `tools/epreuves/relire.ts` les relit. Le relevé brut dit en plus où regarde chaque point (`sens`).

HAUTEUR DES MURS, 200 pièces tirées par ligne (simulées) : combien sont justes, avant puis après.
| Pièce | Avant | Après |
|---|---|---|
| Un mur arrêté trop bas, ou deux en angle ; plafond pas vu | 0 | 200 |
| Trois murs trop bas, ou deux face à face ; plafond pas vu | 0 | 0 : rien ne les distingue des deux pieds d'un comble |
| Comble à deux pieds, garde-corps, paroi de douche, double hauteur, couloir ou pièce au plafond plus bas | 200 | 200 |
| Rampant à un seul pied, vu | 200 | 200 |
| Rampant à un seul pied, jamais vu | 200 | 2 : le mur monte à tort, de 60 cm au pire |

Les deux lignes fausses ont le même remède : viser le haut d'un seul de ces murs. La profondeur tranche alors, dans un sens ou dans l'autre (200 sur 200).

PENDANT LE SCAN : la même lecture (`geometry/hautEnDirect.ts`) répond « sûr », « à voir, ici » ou « rien ». Sûr après deux lectures qui s'accordent, et plus jamais repris. Un endroit regardé sans rien rendre ne se réclame plus.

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

## LA PIÈCE S'ALLUME (31/12/2026, « fais le B »)
Le patron a choisi la proposition B : l'image reste nue, ce qui est reconnu s'allume une fois, un seul endroit à voir à la fois, entre quatre coins. Règles déroulées en Swift sur Linux, dessin vu sur l'iPhone simulé avec une pièce inventée.

| Quoi | Où | Règle |
|---|---|---|
| Ce qui se décide | `RoomScanHabillageRegle.swift`, `RoomScanEndroits.swift`, `RoomScanLectureEnDirect.swift` | sans UIKit ni RoomPlan, déroulé par `tools/essais-swift` |
| Ce qui se dessine | `RoomScanHabillage.swift`, `RoomScanHabillageCoins.swift` | des formes dessinées une fois, que la carte graphique déplace ; l'horloge dort quand rien ne brille |
| Le scan inventé | `RoomScanHabillageEssai.swift` | simulateur seul, `-essai-habillage YES` ; film par le travail « Film du scan » |

- **S'allume ce que le compteur compte**, et rien d'autre : ni ce qu'on voit par une porte, ni ce dont RoomPlan doute. Deux lectures de suite, et sous les yeux. Renommé, coupé en deux, retrouvé après une pause : c'est le même, il ne se rallume pas.
- **Un nom** pour chaque meuble dont RoomPlan est sûr, le même qu'au plan, une fois par nom ; et pour placard et coffre de volet. Ni une chaise, ni un mur, une porte, une fenêtre : le compteur les dit.
- **Une vibration par vague**, une seconde au moins entre deux ; le compteur se tait pendant ce temps-là.
- **Les coins** se remplissent de la mémoire de profondeur, colonne par colonne. Dessus des fenêtres et des grandes baies (RoomPlan rend une baie en porte la nuit), jusqu'au plafond de la pièce et non au haut de leur mur, qui s'arrête sous une retombée ; puis le mur qui manque ; puis angles ; plafond en dernier, contour fermé ou une minute passée. Cinq secondes sans progrès, ils partent, et ne reviennent pas au même endroit ; deux refus de suite, trente secondes de silence. Un miroir ne se reconnaît pas d'avance : rien n'y progresse, c'est tout ce qu'on sait.
- **Le coffre** ne dit pas sa cote : celle du plan vient de la lecture de fin de scan. Un retour ne s'annonce pas.
- **Il se retire seul**, pour tout le relevé, et l'écran d'Apple reste nu : trois secondes sur quatre sous 24 images (« ecran ») ; trois de ses quatre dernières secondes à moins des trois quarts de ce que l'écran tient sans lui (« couche ») ; caméra lente ; iPhone chaud (« serious » chez Apple). Une panne ne se rattrape pas : si l'app s'arrête net pendant qu'il dessine, le relevé suivant part sans lui ; deux fois sans relevé réussi entre les deux, cette version ne l'allume plus. Une place qui n'est pas un nombre arrêterait l'app : ces formes-là sont écartées. Le diagnostic dit la cadence avec et sans lui (`mesures.habillage`) : c'est la première chose à lire au prochain relevé du patron.
- **La lueur** garde le bord, un tiers plus douce que sur la planche : elle couvrait l'heure et le compteur. Quand le bord coupe l'endroit, une lueur légère et sans chevron dit le côté qui reste à lire ; rien s'il est lu.
- **Le mur qui manque** : la lueur seule, sans coins, du côté du trou du contour. Jamais avant vingt secondes, ni sous un passage reconnu. Il passe avant les angles, et le long silence ne vaut pas pour lui : à qui ignore tout, il se disait à 63 s, il se dit à 27 (moins de trente aussi en marchant) ; un mur arrivé tard laisse un trou, et son angle l'attend. Se tourner vers lui relance les cinq secondes : au film (53102611349), la lueur s'éteignait à mi-chemin ; au suivant (53107852809), elle sort à 32 s et tient jusqu'à ce qu'on y soit. Quand il est relevé, CE mur brille en bleu, une fois, dès qu'on l'a sous les yeux (`celuiQuiManquait`, `venir`) ; il avait souvent brillé à moitié au début, et complété il restait muet. Scène `tour:nu` du film : sans placard, lui seul peut répondre. Resté ouvert, c'est un passage : on n'en reparle plus du relevé.
- **Après un appel, ce qui manque** (`Reperes.absence`, `ui/interruption.ts`) : « une pièce » seulement pour un tour de murs fermé qui n'en rappelle aucune au plan ; « peut-être » si elle en rappelle une, car ce peut être la même ; sinon « une partie ». Ce que l'iPhone ne réunit toujours pas se pose à 1,80 m, et les pièces d'un même passage glissent d'un bloc jusqu'à l'accroche.
- **La pièce accrochée garde ses cotes** (`geometry/accroche.ts`) : elle se place à une épaisseur de cloison, et le mur gardé ne bouge pas. Entre deux voisines, la seconde cloison prend l'écart s'il fait de 5 à 30 cm ; sinon elle ne s'accroche que d'un côté, à ses cotes.
- **La cote tapée est tenue, et les voisines gardent les leurs** (`geometry/retailler.ts`) : « Mesures » reste offert à un rectangle dont un côté compte plusieurs murs. Le bord qui bouge pousse la voisine d'un bloc, avec celles de derrière et tout ce qu'elles contiennent ; si tout ne peut rester jointif, il reste un vide, jamais une cote rognée. Seule exception : la pièce découpée dans une autre, où c'est la cloison qui bouge. Accolée, une pièce fait sa largeur à 6 mm près (avant, 3,80 contre un mur de 4,00 donnait 4,00).
- **Tant qu'une pièce attend** (`piecesAPlacer`, champ facultatif `aPlacer`) : « Une pièce à placer » en titre, aucune cote totale (page de fin, Lecture, PDF, image), et « Plan provisoire » en gris sur la feuille et sur l'image. Accrochée, tout revient. Un garage laissé à part : la croix du message dit « c'est sa place », pour de bon ; « Annuler » le défait. Le DXF n'a ni titre ni cote totale.
- **Les photos de mur attendent que la main s'arrête** (`GuetDuCalme`) : la caméra seule, regardée toutes les 40 ms, et la photo au premier instant calme. On ne demande jamais de ralentir.
- **La maquette d'Apple** : 148 points de large et 156 au-dessus de la marge du bas, mesurés sur une vraie capture ; on réserve 190 sur 178. Ni étiquette ni fil dessus. Le voile bleu d'un mur la teinte un instant : nos calques sont au-dessus de la vue d'Apple.
- **Vu dans le film, pas dans les règles** : un nom qui restait sans ce qu'il nomme, un plafond en bandes, « Terminer » et « Mettre en pause » sans rôle de bouton (VoiceOver ne les disait pas). Le doigt d'essai les cherche par ce rôle : il l'aurait dit plus tôt.
- **Film du 31/12** (essai 53050523542, iPhone simulé) : 60 images par seconde avec et sans l'habillage ; pause, reprise et « Terminer » entendus à travers la couche.
- **Premier vrai relevé** (iPhone 15 Pro, 01/01/2027) : 60 images par seconde avec et sans, 0,14 ms par image, 7 perdues sur 8 717, téléphone frais. Mais 37 secondes de dessin sur 148, un seul nom pour onze meubles, trois endroits dont deux lus : de là viennent les règles ci-dessus. Le diagnostic dit maintenant les noms, ce que chaque endroit est devenu (`suites`) et la durée de pose des photos.
- **App tuée pendant qu'il dessine** (film 53087065179, iPhone simulé) : rouverte, l'écran d'Apple reste nu, le scan tient 60 images par seconde.
- **Après un appel** : l'iPhone réunit quand même des passages qu'Apple dit incompatibles. `Reperes.defaut` relit ce qu'il rend ; une pièce en travers, une cloison vue deux fois de biais, deux pièces l'une sur l'autre, et l'on garde les passages sûrs. Jamais pour un scan sans interruption. Simulé seulement : ce que l'iPhone fait pour de bon se lira au diagnostic (`mesures.reprises`), que la personne envoie elle-même ; le signalement d'une panne ne l'emporte pas.
- **Le relevé ne change pas** : `tools/essais-swift/direct` compare trois cents pièces, à l'octet près, à ce qu'envoyait le code d'avant. Si l'on change exprès ce que le direct envoie, le témoin se réécrit avec.

À vérifier sur un vrai iPhone, et nulle part ailleurs : que nos formes tombent sur les traits d'Apple (on suppose qu'il remplit l'écran comme nous), le tremblement quand on tourne vite, et si les photos sont plus nettes.

## LE LOGEMENT PIÈCE PAR PIÈCE : UNE SEULE ORIGINE (01/01/2027, nuit)
**Lu** (doc Apple et notre Swift). `StructureBuilder` ne réunit que des scans de même origine : « otherwise, the function fails with an error ». « Terminer » arrête ARKit et rend la vue ; « Scanner une autre pièce » ouvrait une session neuve, donc une origine neuve. L'erreur d'Apple était avalée, et la pièce se posait À CÔTÉ du plan, à glisser à la main : aucune cloison partagée, et plus aucune réunion possible ensuite.
**Supposé**, faute d'iPhone : qu'ARKit se reconnaît en moins de cinq secondes, et que RoomPlan garde l'origine en démarrant.

**Ce que fait l'app.** En terminant, elle garde en mémoire la carte du monde d'ARKit (jamais sur le disque, jamais envoyée, sans ses ancres). La pièce suivante la lui rend, attend qu'il s'y reconnaisse, puis lance RoomPlan (`RoomScanRaccord.swift`). Si Apple refuse encore alors que l'origine est la même, les passages se livrent ensemble et le plan les réunit.
Puis chaque scan est remis d'un bloc sur les précédents (`geometry/passagesRecales.ts`) : murs remis parallèles, porte commune face à face, mur revu sur lui-même. Sans preuve, rien ne bouge ; 30 cm et 6° au plus. Le plafond, le chemin et les noms d'Apple suivent leur pièce.

**Jamais pire qu'à côté** (01/01/2027, après le juge). Au moindre doute, la pièce se pose à côté, comme avant :
- **L'origine est guettée** image par image (`SuiteDuMonde`, `GuetDuMonde`), depuis l'instant d'avant RoomPlan jusqu'à « Terminer ». D'une image à la suivante, un saut de plus de 10 cm (25 après cinq secondes) ou un tour de plus de 6°, trois secondes sans image, ARKit reparti de zéro : ce scan a son monde à lui, et l'on ne demande même pas à Apple de le réunir. Un trou d'images pendant que la main bougeait, un écart de 10 à 25 cm : **doute**. La pièce ne se réunit que si une porte vue des deux côtés et un mur revu, ou deux murs revus, se croisent (`placeProuvee`) ; sinon à côté.
- **L'étage** (`Reperes.autreEtage`) : deux sols à plus de 1,90 m, ou à plus de 1,20 m l'un au-dessus de l'autre. Les marches et le demi-niveau voisin restent réunis.
- **Une pièce perdue** (`geometry/reunionSure.ts`) : chaque pièce fermée d'un scan doit se retrouver au plan ; sinon on referme le coin, puis on se passe de la remise en place, puis à côté.
- **L'iPhone réunit lui-même, et un mur disparaît** (fondu dans celui d'en face) : on repart des scans tels qu'ils ont vu (`scans`), car la cloison y perdait son épaisseur, et la petite pièce restait parfois ouverte. Ce qu'Apple fait vraiment de ces murs se lira sur l'iPhone.
- **Nos propres relances d'ARKit** attendent que la main se pose, tant que l'origine est guettée ; maillage et profondeur partent ensemble. Trop chaud, on éteint sans attendre.
- **Corrigé à la main** : un mur retiré, une pièce dessinée qui disparaîtrait : à côté. Un mur déplacé ou une cote retapée : le plan ne bouge pas, la pièce neuve suit le mur corrigé et s'y accroche (`poserContreLeMurCorrige`) ; un mur ou une surface qui bougerait, et elle va à côté.
- **Même origine**, la relecture ne dit « biais » qu'à partir de 6° : en deçà c'est la dérive d'ARKit, et le plan la reprend.

| Cas | Ce qui se passe | Vérifié par |
|---|---|---|
| Une seule pièce, pause et reprise | le chemin d'avant, inchangé | épreuves, compilation |
| Autre pièce tout de suite, reconnue | même origine | essai Swift ; iPhone à faire |
| Pas reconnue en 5 s, noir, aucune image, ARKit reparti de zéro | vue neuve, scan d'avant, pièce à côté | essais Swift |
| Pendant la recherche | « Visez la porte de la pièce d'avant », compteurs pâles ; à la fin, vibration et « Scannez la pièce à ajouter » | `gain-scan` |
| Arrière-plan ou pause pendant la recherche | on reprend à neuf | lecture ; iPhone à faire |
| « Terminer » ou quitter pendant la recherche | « Aucune pièce ajoutée », plan intact | lecture ; iPhone à faire |
| Lendemain, app relancée, mémoire basse, autre étage | pas de carte : le scan d'avant | lecture |
| RoomPlan déplace l'origine en partant, ou ARKit repart de zéro | vu d'une image à l'autre : pièce à côté | essais Swift ; iPhone à faire |
| On monte d'un étage sans le dire | pièce à côté | essai Swift, `pieceparpiece` |
| Deux ou trois marches, demi-niveau voisin | réunis | essai Swift, `pieceparpiece` |
| Mur déplacé ou cote retapée avant la pièce suivante | rien ne bouge, pièce accrochée au mur corrigé ; à côté si un éclat de cloison en naîtrait, ou s'il y a plus de 30 cm entre les deux | `pieceparpiece` |
| Mur retiré, pièce dessinée au même endroit | rien ne bouge, pièce à côté | `pieceparpiece` |
| Des images manquent pendant que la main bouge (moins de 3 s) | deux preuves qui se croisent, ou à côté | essais Swift, `pieceparpiece` ; iPhone à faire |
| Porte vue d'un seul côté, aucun mur revu, origine douteuse | à côté | `pieceparpiece` |
| Apple rebaptise murs et baies en les fondant | on repart des scans ; une baie qui ne retrouve pas la sienne, et son plan passe d'abord | `pieceparpiece`, `traversee` |
| Interrompu, puis repris | ce scan a son monde à lui : pièce à côté | lecture ; iPhone à faire |
| Apple refuse, même origine | livrés ensemble, le plan réunit | lecture ; iPhone à faire |

**Mesuré** sur des scans simulés (bruit 1 cm ; cinq logements : côte à côte, couloir, coin, carré de quatre, ancien de travers), tirage neuf (graine 1910000, 300 logements par case), **avec la relecture de l'iPhone** (`tools/epreuves/relecture.ts`), que le premier tableau sautait : une pièce refusée se pose à côté, et ce logement ne compte pas comme juste. Juste = toutes les pièces, surfaces à 5 %, une cloison par mur partagé, chaque porte une fois. L'épaisseur est l'erreur de neuf cloisons sur dix.

| Dérive d'un scan à l'autre (écart type) | Sans remise en place | Avec | Posés à côté | Réunis et faux |
|---|---|---|---|---|
| aucune | 300, 10 mm | 300, 11 mm | 0 | 0 |
| 1,5 cm, 0,3° | 299, 28 mm | 300, 14 mm | 0 | 0 |
| 3 cm, 0,8° | 287, 59 mm | 299, 14 mm | 0 | 1 |
| 6 cm, 1,5° | 243, 99 mm | 299, 16 mm | 2 | 0 |
| 10 cm, 3° | 151, 119 mm | 221, 67 mm | 80 | 4 |

La relecture d'hier (trois degrés et demi) posait à côté 33 logements à 6 cm et 1,5° (267 justes), et 148 à 10 cm et 3° (166 justes).

Ce tableau suppose que la personne montre un coin de la pièce d'avant en entrant, ce que la reconnaissance d'ARKit demande de toute façon. Sans cela (le mur d'avant revu une fois sur deux), les pièces tiennent encore, l'épaisseur beaucoup moins : à 3 cm et 0,8°, 293 → 300 justes et 56 → 52 mm ; à 6 cm et 1,5°, 276 → 293 et 97 → 82 mm ; à 10 cm et 3°, 185 → 216 et 143 → 132 mm. **Limite** : sans un mur revu, rien ne sépare la dérive de l'épaisseur ; elle reste à mesurer.
À refaire : `PIECES=60 GRAINE=… nice npx jest --maxWorkers=1 pieceparpiece -t "grand tableau"`.

## L’essai unique sur l’iPhone du patron : ce que son diagnostic doit dire
Un seul scan : la baie et son dessus d’abord, trente secondes dans une autre app au milieu, retour au même endroit, puis la pièce voisine. Puis, à l’accueil, les options de ce plan › « Diagnostiquer le plan », **avant tout autre scan** : le suivant efface ces nombres. Tout est sous `journal.dernierScan` ; `__tests__/essaiunique.test.tsx` vérifie que chacun y arrive.
1. **Flou réel** (`mesures.photos`) : `file` de chaque photo, en pixels (médiane au 01/01 : 11), face à `prises`, `filees`, `calmes`. Une `pose` longue accuse la nuit ; courte, la main.
2. **Retour après une autre app** (`mesures.reprises.retours`) : `absence`, chaque changement d’`etat` d’ARKit, `retrouve`, et `saut` : quelques centimètres, l’origine a tenu ; des mètres, elle est repartie.
3. **Ce que l’iPhone a réuni** (`mesures.reprises`) : `interrompu` doit être vrai, sinon l’essai ne répond pas ; `reunion` dit gardée, refusée ou écartée ; `commun` (mètres de mur) et `travers` (%) disent si l’on a eu raison.
4. **Ouvertures** (`mesures.reprises.passages`) : `memes` et `contraires`. Des contraires sur une réunion juste, et la règle ne doit jamais rien écarter.
5. **Coffre** (`reliefs.hauts.mesures`) : `etat`, `avance` et `hauteur` (mm), à comparer au mètre ; `champ` et `lent` disent si la baie a été regardée ; `profondeur` (`mesures.lecture.baies`) montre la matière, tranche par tranche.
6. **La pièce suivante** (`mesures.reprises`) : « Scanner une autre pièce » aussitôt après « Terminer », en restant d’abord devant la porte. `raccord` donne `issue` (« retrouve » : ça marche ; « saut » : l’origine a bougé, et `raison` dit comment), `attente` en secondes, `points` de la carte. Son `origine` donne le pire écart d’une image à la suivante : `saut` (cm), `tour` (degrés), `trou` (secondes sans image). `doute` : la caméra a manqué des images pendant que la main bougeait, la place a dû se prouver par deux murs ou portes revus. `faits` date chaque événement : `quoi` (« relief », « profondeur », « retrait » : nos relances d’ARKit ; « trou », « saut », « tour »), à quelle seconde (`a`), et combien (`vaut` : dixièmes de seconde, cm, degrés). Un trou qui suit toujours une relance, et c’est nous qui le causons. `mondes` doit valoir 1. `erreur` nomme le refus d’Apple, `ensemble` dit qu’on s’en est passé, `reconnus` (%) si ses murs gardent leur nom : à zéro, rien ne se remet en place. **Le nombre qui tranche** : `porte`, de combien la porte commune a glissé (cm), puis l’épaisseur lue.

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
3. Les coffres dans les questions de fin de scan.
Une seule origine par logement : écrite le 01/01/2027, à prouver sur iPhone (voir « Le logement pièce par pièce »).

## LA MÊME ORIGINE D'UNE PIÈCE À L'AUTRE, JUGÉE (02/01/2027)
Refusée puis acceptée : une cote reprise au mètre de 3 cm ou moins s'effaçait au scan suivant (`mursDeplaces`, seuils 0,5 cm et 2 mm désormais). Ses quatre restes, repris le même jour (`tour8/scan-sans-trou`), mesurés sur des tirages neufs (graines 6100000 à 6300000, 4500000, 940000 et 950000), **en simulation** :
1. **Murs rebaptisés** (420 logements) : pire pièce fausse de 19,7 % avant, 4,9 % après, comme sans rebaptême. Reliefs, encadrements, photos et hauts de murs suivent (`geometry/nomsDesScans.ts`). Au passage : ce qu'on avait aperçu par la porte revenait avec les scans ; il est trié pareil.
2. **Images qui manquent.** Le seuil de 6° ne se desserre pas : en suivant le geste des deux côtés du trou, les sauts non vus passaient de 4 à 11 %. Ce qui a marché : ne plus condamner, demander une preuve. Main vive, relance du relief qui fige 0,3 s : 91 % à côté avant ; après, 70 % réunies sans condition, 30 % sur preuve. Un gel de 0,5 s en plein scan : 90 % à côté avant, 99 % sur preuve après. Un saut de 30 à 60 cm caché dans un gel : 1 à 8 % ne se voyaient pas, plus aucun. Un tour de 8 à 20° : 2 à 32 %, 0 à 3 % désormais ; de 6 à 10°, 3 à 46 %, 0 à 8 % désormais. Mesuré sur la règle recopiée en TypeScript ; la vraie, en Swift, n'a que ses essais.
3. **Ce que vaut la preuve** : 12 200 pièces décalées (4 200 de 0 à 1,50 m et 40° au plus, 8 000 de 25 cm à 5 m et 100°), 3 réunies à plus de 15 cm, la pire à 18 ce jour-là : ces logements-là n'avaient ni deux portes pareilles côte à côte, ni placard près de la porte ; avec eux, jusqu'à 98 cm pour deux portes voisines et trois mètres pour deux chambres jumelles (voir « Après le juge ») ; sans elle, à 10-25 cm et porte vue d'un seul côté, 138 sur 240. Elle coûte : quand rien n'a bougé et qu'un coin est revu, deux pièces sur trois passent (239 sur 360) ; porte vue d'un seul côté ou grande baie sans mur de travers, aucune. Sol, plafond, façade alignée, épaisseur courante ne prouvent rien : un décalage de 10 cm y ressemble.
4. **Mur corrigé** (598 corrections de 1 à 5 cm) : 0 réunie avant, 367 après ; aucun mur ni aucune surface du plan ne bouge d'un millimètre, aucune pièce fausse.
Un scan d'une seule pièce : 650 plans identiques à l'octet près, avant et après.

**Après le juge (02/01/2027).** 35 gestes croisés avec 14 corrections, puis mélangés, tirage neuf (graine 70000), avant → après :

| Défaut | Avant | Après | Comment |
|---|---|---|---|
| Porte glissée de 30 ou 80 cm : la pièce neuve la suivait | 312 sur 312 | 0 | `suiteDuMurCorrige` ignore la porte qui n'a gardé sa distance à aucun bout de son mur |
| Porte changée en passage ou fenêtre : deux baies l'une sur l'autre ; retirée : elle revenait | 312 ; 162 | 0 ; 0 | `memeBaie` sans type, comparée aussi à ce que l'iPhone avait rendu, à sa largeur d'alors |
| Canapé revu par la porte : doublé | toujours | jamais | un meuble qui tombe dans une pièce du plan n'entre pas |
| Un mur dessiné deux fois, à moins de 6 cm | 14 logements | 0 | `memeTrait` : à côté ; de même à moins de 25 cm d'un mur du plan (cloison coupée, un seul morceau poussé) |
| Prise poussée là où le mur neuf arrive | 1 à 11 cm | 0 | `prisesTenues` |
| 598 mélanges de 3 à 5 gestes | 473 réunis, dont 177 avec une faute | 480 réunis, aucune faute | |

**La preuve, sans rivale.** Une porte seule qui tire la pièce de plus de 10 cm, sans mur revu pour le dire aussi, ne compte plus : à côté, même sans saut ni doute (`recaler`). Et sous le doute, la pièce glissée d'une porte du plan à l'autre ne doit pas s'y prouver aussi bien (`sansRivale`). Sans doute : placard près de la porte, 22 sur 60 de travers de 15 à 30 cm avant, 0 après ; les autres logements, 595 réunis sur 599 contre 600 sur 600. Le grand tableau (graine 2710000) : 300, 300 et 299 justes inchangés jusqu'à 3 cm et 0,8°, 290 → 287 à 6 cm et 1,5°, 217 → 208 à 10 cm et 3°. CES 287 FLATTAIENT : ce tableau montre un coin de la pièce d'avant à chaque entrée, et ne compte que des logements simples. Les vrais chiffres à 6 cm et 1,5° sont juste dessous. Sous le doute, 8 000 pièces : 57 fausses → 12 ; décalées juste d'une porte : 102 fausses sur 600 → 6. Ce que cela coûte : rien n'a bougé, 1 153 bonnes réunions → 1 082 sur 2 000 ; saut de 10 à 25 cm, 912 → 761.
Un scan d'une seule pièce : 2 640 plans identiques, avant et après.
**Ne se voit toujours pas** : un saut qui compense juste l'écart entre le placard et la porte, et une porte voisine jamais scannée du couloir. Une cloison poussée après qu'on a dessiné une pièce contre elle (les façades se coupent et changent de nom) : `mursDeplaces` ne la voit pas, et le scan suivant la remet où il l'a lue (1 cas sur 6 384).

**LES VRAIS CHIFFRES, ET UN REFUS QUI N'ARRÊTE PLUS LE LOGEMENT** (02/01/2027, soir). Onze familles de logements entiers (T3 de six pièces, enfilade, pièces jumelles, en L, placards…), aucun mur revu exprès, relecture de l'iPhone comprise ; 250 logements par famille, graine 9230000. Logements entiers sur 2 750, pièces justes sur 4 500, à côté, de travers (centre à plus de 15 cm) :

| Dérive | Avant | Après | Après, la porte passée à pied en scannant |
|---|---|---|---|
| 1,5 cm, 0,3° | 2 483 ; 4 233 ; 267 ; 0 | pareil | pareil |
| 3 cm, 0,8° | 2 480 ; 4 225 ; 273 ; 2 | 2 480 ; 4 229 ; 269 ; 2 | 2 498 ; 4 248 ; 250 ; 2 |
| 6 cm, 1,5° | 2 189 ; 3 700 ; 735 ; 65 | 2 189 ; 3 856 ; 579 ; 65 | 2 390 ; 4 125 ; 310 ; 65 |
| dont T3, à 6 cm | 123 sur 250 ; 938 sur 1 250 ; 311 ; 1 | 123 ; 1 056 ; 193 ; 1 | 224 ; 1 210 ; 39 ; 1 |

- **Un refus n'arrête plus rien** (`passagesNatifs.ecartes`) : la pièce refusée attend à côté, entière, et l'iPhone continue ; les suivantes se réunissent sans elle. Si le plan s'agrandit jusque sur elle, elle se range à droite de tout le reste, celles qui attendent comprises. Approchée à la main dans le creux d'un plan en L, elle y reste (`seTouchent`, vrais contours). Mise en place à la main, elle est du plan : plus rien ne bouge. Après un refus, l'iPhone dérive : une pièce ne se réunit que si sa porte laisse une cloison de 3 à 20 cm, ou si sa place est prouvée. Refusée APRÈS UN SAUT VU, l'origine reste décalée pour toutes les suivantes : la preuve entière, rien d'autre (`Memoire.doute`).
- **Plan corrigé, pièce neuve là où une refusée attendait** : celle qui attend se lève le temps de la pose et revient après (`poserContreLeMurCorrige`). Sinon la neuve y perdait ses meubles, et les murs des deux, sur la même ligne, se soudaient : la refusée passait pour placée.
- **Passer la porte à pied** (`franchie`), ÉTEINTE le 02/01/2027 au soir. Le chemin du scan traverse la porte d'un trait, avec toute l'épaisseur du mur : c'est donc la même porte, et elle replaçait la pièce même à plus de 10 cm. Juste sans saut ; mais après un saut que le guet n'a pas vu, elle ne corrige que le long du mur. Elle ne réunit plus rien ; ce qu'elle aurait fait s'écrit au diagnostic (`raccord.plan.franchie`). À rallumer seulement si de vrais relevés montrent qu'elle a raison. La colonne « passée à pied » et les 207 et 586 ci-dessous sont ceux d'avant l'extinction.
- **LA RÈGLE DU PLACARD, RETIRÉE. NE PAS LA RETENTER.** Elle disait : une porte seule, à plus de 20 cm, pièce pas tournée, rien n'a troublé ARKit (« calme ») ; c'en est donc une autre, et la pièce reste où l'iPhone l'a mise. Elle réunissait près d'un logement à placard sur quatre de plus. Mais un saut que le guet n'a pas vu donne EXACTEMENT la même image : porte décalée, pièce droite, rien de signalé. Le silence du guet ne prouve pas qu'il n'y a rien eu. Mesuré par le juge, saut non vu de 10 à 25 cm : 217 → 272 pièces de travers sur 2 100, un quart de plus ; de 25 à 60 cm, 422 → 495 sur 1 500 ; rien que les placards, 50 → 61 et 88 → 119 sur 280. Une pièce à côté se voit et se glisse ; une pièce de travers de 20 cm ne se voit pas. Pour y revenir, il faut une preuve de plus (un mur revu, la porte passée à pied), pas un silence.
- **Ce que cela coûte** (tirage neuf, graines 9421000 à 9441000, 2 040 pièces par ligne, contre `3e64ae1`) : saut non vu, 178 et 561 de travers à 10-25 et 25-60 cm, comme avant. SI L'ON PASSE LA PORTE À PIED dans ce scan-là, 178 → 207 et 561 → 586 : `franchie` remet la pièce le long du mur, pas à travers ; en face, 202 et 24 pièces justes de plus. Saut vu : 0 de travers, et 1 à 6 cm de dérive, comme avant. Sans saut, comme avant aussi (3 à 3 cm de dérive, 21 à 6 cm), hors deux familles de placards où ce banc fait marcher à travers le placard, ce que personne ne fait (0 → 54, 6 → 56).
- **Grand placard sans porte** (1,30 m) à 28 cm de la porte de la chambre, après une correction : il effaçait cette porte ; ce que l'iPhone a mesuré se reconnaît maintenant aussi à sa largeur, à 15 cm près.

**Reste** : 0. Une pièce refusée par l'iPhone lui-même (`Reperes.defaut`, 17 des 2 750 logements à 6 cm) arrête encore les suivantes : c'est dans le Swift. Les 65 de travers y étaient déjà : dans l'épaisseur d'un mur vu d'un seul côté, rien ne mesure la dérive. 1. Lire `raccord.origine.faits` au prochain relevé du patron : si chaque `trou` suit un `relief`, c'est nous, et la durée dit quoi régler. 2. Grande baie sans porte : trouver la preuve de travers qui lui manque. 3. Façades décalées de 4 à 10 cm : la cloison corrigée ne se coupe pas d'un éclat, la pièce va à côté.

## LIRE LE PREMIER VRAI SCAN À DEUX PIÈCES (02/01/2027)
`node tools/diagnostics/raccord.js <fichier.json ou dossier du rapport>` : vingt lignes au plus, en français, pour un diagnostic reçu par courriel ou filmé. Le natif écrit `mesures.reprises.raccord` ; l'app y ajoute `plan` (`RaccordDuPlan`, dans `geometry/reunionSure.ts`), après la pose :
- `issue`, `pourquoi`, `refus` : réunie, posée contre le mur corrigé ou à côté, et quelle règle ; `choix` : remise en place ou laissée telle quelle ;
- `vu` : la remise en place demandée (cm, degrés), portes et murs qui la disent, la porte seule (son rang dans le scan, de combien elle tire, la cloison qui resterait, passée à pied ou non) ; `franchie` : réunie ou à côté, toutes les autres règles jouées ;
- `ecarts` : chaque cloison vue des deux côtés (épaisseur, travers, longueur commune), chaque porte et mur revus ; `rebaptises` ; `corriges` : combien, et de combien la pire a bougé (mm).
- Et dans `origine.faits`, pour chaque trou et chaque saut, `cm` et `deg` : ce que la main n'explique pas. AU PIRE : au-delà de 0,3 s sans image, elle a pu s'arrêter ou continuer, et marcher compte aussi ; cinquante centimètres en une demi-seconde, c'est peut-être un pas.
Que des nombres et des mots à nous ; ni nom de mur, ni place, ni nom de pièce. Comme le reste de `reprises`, rien n'en part avec une panne automatique. `__tests__/raccorddiagnostic.test.tsx` le tient ; `DIAG=<dossier>` y écrit des diagnostics simulés pour essayer l'outil.
**`franchie` éteinte, mesuré** contre `3e64ae1`, chemin à pied à travers la porte compris, tirages neufs, en simulation. Onze familles, 150 logements chacune (graine 9470000), pièces justes sur 2 700 et de travers : 1,5 cm, 2 569 et 0, pareil ; 3 cm, 2 537 → 2 553 et 1 → 1 ; 6 cm, 2 203 → 2 303 et 39 → 39. Saut non vu (graines 9451000 et 9461000, douze familles, 4 080 pièces par ligne) : 772 de travers à 10-25 cm et 2 429 à 25-60 cm, les mêmes qu'avant ; la règle allumée en donnait 776 et 2 449. Saut vu : 7 et 2 sur 1 943, pareil. Le juge, à graines neuves, en trouve deux de plus sur 31 160 pièces (4 987 → 4 989, 106 justes de plus) : deux plans en L, à 17 et 15 cm, 2e pièce refusée et 3e, décalée du même saut, réunie ; c'est le prix de « un refus n'arrête plus le logement ». Placards seuls (graine 5250000) : aucune de travers sur 1 200, pareil. Ce banc pose plus de pièces de travers que le précédent : il compte aussi les pièces revues et les reprises ; seul l'écart entre deux colonnes se compare.

**À CHAQUE PLAN SON SCAN** (02/01/2027, épreuve `diagnosticdeceplan`, 7 rouges sur 7 avant). Le diagnostic d'un plan emportait le dernier scan de l'iPhone, même celui d'un autre logement ; le haut des murs aussi, si l'on avait retouché l'ancien plan depuis. Un fil (`FilDuScan`, `ui/journalPannes.ts`) dit maintenant à quels plans est ce scan : posé à « Terminer », il suit le plan renommé, enregistré, copié, rouvert après relance. Il reste sur l'iPhone, rien de lui ne part. Les trois envois le consultent (courriel, filmé, panne automatique) ; sinon `dernierScan` est vide, et `sansScan` le dit dans le dossier, dans le courrier et sur la page. La copie d'un plan dont la pièce ajoutée n'est pas encore enregistrée n'a pas cette pièce, donc pas ce scan. Scan abandonné, ou sans un mur : à aucun plan. D'avant cette version : au seul plan né dans les trente secondes. CE QUE CELA COÛTE : deux logements scannés, le diagnostic du premier part sans mesures ; en garder un par plan serait facile, sans rien envoyer de plus par diagnostic.
**La suite d'un saut reste datée.** Un saut franc arrêtait le guet. Il continue, sans plus rien juger : ni la raison, ni le doute, ni les pires écarts ne changent, seuls les `faits` s'ajoutent, toujours vingt-quatre au plus. Quand ARKit s'est cherché, on repart de la place retrouvée : ce n'est pas un saut de plus. `duree` est maintenant celle de tout le scan.
**L'UN AU-DESSUS DE L'AUTRE, CE SONT DEUX MEUBLES** (02/01/2027, épreuve `meublesdoubles`, 9 rouges sur 14 avant ; pièces meublées au hasard, `tools/epreuves/meublesDuScan.ts`). Le tri des doublons ne regardait que le sol : deux meubles de même nature empilés, un disparaissait. Et la petite boîte d'un meuble revu en partie restait, chassée à travers le mur. Maintenant un doublon partage aussi la hauteur, et le bout aux trois quarts dans le grand s'efface. Sur 600 pièces par cas (11 cas, 6 600 pièces), plans justes avant puis après :

| Ce que RoomPlan rend | Avant | Après |
|---|---|---|
| Lits superposés | 0 | 593 |
| Sèche-linge sur lave-linge | 0 | 582 |
| Vitrine au-dessus du buffet | 109 | 572 |
| Étagère au-dessus de la commode | 397 | 575 |
| Deux étagères au même mur | 73 | 591 |
| Un bout de meuble revu | 0 | 490 |
| Le même meuble vu deux fois | 572 | 573 |
| Sans défaut ; bureau et étagère ; meuble et télévision | 591 ; 582 ; 584 | pareil |
| Le même meuble sous deux natures | 40 | 40 |

Aucune pièce juste avant n'est fausse après. Les relevés réels gardés (cinq listes de meubles) ne changent pas : aucun n'a ce défaut, donc rien ne le prouve encore sur un vrai scan. LIMITES : les défauts sont supposés, on ne sait pas à quelle fréquence RoomPlan les fait. Le bout revu qui dépasse de plus d'un quart reste un meuble de plus. Le même meuble sous deux natures (lit et canapé, rangement et réfrigérateur) n'est pas traité : laquelle est la bonne, seul un vrai scan le dira.

**LES MEUBLES REBAPTISÉS NE REVIENNENT PAS** (02/01/2027, épreuve `meublesrebaptises`, 5 rouges sur 8 avant). L'iPhone relivre à chaque scan les pièces refusées ; `sansLesLots` n'écartait leurs meubles que par leur nom, et s'il en change en réunissant, le lit revenait hors de toute pièce alors qu'il attendait déjà à côté. Chaque scan laisse maintenant la nature, la taille et la place de ses meubles (`geometry/meublesDesScans.ts`, dans `passagesNatifs`, sur l'iPhone seulement : rien ne part). Le tri va du nom à la boîte, puis à la pièce où il est. Un meuble, une boîte : le jumeau derrière la cloison reste. Sur 75 logements tirés au hasard dont une pièce est refusée, tous les noms changés : meubles justes 63 fois avant, 75 après ; une partie changée, 63 puis 75 ; noms gardés, 75 et 75. LIMITE : la pièce refusée, scannée de nouveau, dont l'iPhone fond les deux lits en un : le lit est à côté, pas au plan, comme quand il garde les noms.

**Ce qui manque encore.** Le diagnostic ne garde que le DERNIER scan : les relances de la première pièce sont perdues, et à trois pièces on ne lit que la dernière. Il s'envoie donc après chaque pièce ajoutée. Refusée par l'iPhone lui-même, la pièce n'a que `passages.porte` pour dire l'écart. `ecarts` se mesure sur les scans posés, avant la soudure des murs ; l'épaisseur finale est dans le plan joint au courriel, pas dans le rapport filmé. Les garder tous ferait partir plus qu'aujourd'hui : à décider avec le patron.

## LE MUR, LE MEUBLE, ET LE TROU DERRIÈRE LUI (02/01/2027)
Le patron, sa chambre scannée : « les murs sont mal construits et l'armoire dépasse d'un plan de mur ». RoomPlan cesse de tracer un mur là où un meuble le cache ; l'angle derrière l'armoire manquait, la pièce restait ouverte, l'armoire sortait par le trou. Et rien, chez nous, ne regardait murs et meubles ENSEMBLE. Épreuve `piecemasquee` (11 rouges sur 16 avant), pièces tirées au hasard par `tools/epreuves/pieceMasquee.ts`. Une seule porte, à l'arrivée du relevé (`segmentsDuReleve`) : premier scan, pièce de plus, étage, reconstruction.

**QUI A RAISON ?** Le mur : un plan mesuré sur des milliers de points ; un meuble est une boîte, juste à quelques centimètres près. Sauf si le « mur » n'existe qu'à la hauteur du meuble.
1. **Le flanc d'un meuble n'est pas un mur** (`flancsDeMeubles`). Ni la place, ni la longueur, ni la couleur ne séparent le flanc de l'armoire du vrai bout de cloison où elle s'appuie ; c'est la HAUTEUR. `HautDeMur.tranches` dit, tous les dix centimètres sous le haut du mur, la part de sa longueur où l'iPhone a vu une face dans son plan. Vue au-dessus du meuble : un mur. Regardé, et rien : un flanc. Pas regardé : LE MUR RESTE, un vrai mur perdu coûte une pièce. (Un bout de mur à une trentaine de centimètres d'une armoire se prend facilement pour son flanc à l'œil nu : lire `tranches` avant de conclure.)
2. **Le trou qu'un meuble cache se ferme seul** (`fermerDerriereLesMeubles`). Les murs se prolongent derrière lui jusqu'à leur rencontre, sinon d'équerre ; la façon la plus courte qui remet chaque meuble dans une pièce fermée. Jamais là où l'iPhone est passé (`trajet`), ni plus d'un mètre derrière un meuble bas : on voit par-dessus un lit. Un mur vu garde sa ligne, seul son bout avance. Les murs ajoutés (`…-d0`, `…-e7`) sont de vrais murs : ils se déplacent, se retirent, s'enregistrent, et rien ne les recalcule.
3. **Le meuble tient dans ses murs** (`meublesEnPlace`) : d'aplomb à cinq degrés près, glissé hors du mur par le plus court, posé contre celui dont moins de huit centimètres le séparent, et rogné (vingt centimètres au plus) s'il est pris entre deux murs. Deux meubles ne se mêlent pas.
4. **Après un geste aussi** : mur déplacé ou épaissi, le meuble rattrapé en sort (`sortisDesMurs`) ; cote tapée ou côté tiré, il s'arrête au mur d'en face et l'app le dit.
5. **Dessiné où il est rangé** (`clampFootprint`, au plan, au PDF et en 3D). Pris entre deux murs, le meuble se recentrait entre leurs TRAITS et non entre leurs NUS : 3,5 cm dans la joue d'une niche, bien rangé et mal dessiné. Et un mur ne pousse plus que ce qui est devant lui, pas ce qui croise sa droite deux mètres plus loin.
6. **Vue de dehors, pas de jour à l'angle** (`facadesEpaisses`, épreuve `facadefermee`) : les façades s'épaississent, un mur d'épaisseur dite non ; leur coin se défaisait de 10 cm et l'armoire se voyait au travers. Il file maintenant jusqu'au nu de la façade. Vaut aussi pour toute épaisseur réglée à la main.

Pièces justes sur 300 par famille (graines 20000 et 40000, revues pendant le réglage ; une fois tout fini, la graine 80000, jamais vue : 2 620 sur 2 700, 71 flancs sans preuve et 9 autres) : fermée, aucun faux mur, aucun vrai mur perdu, aucune cote vue changée de plus de 2 cm, tout meuble dedans, contre son mur, et dessiné où il est rangé (ce dernier point ne compte pas dans « Avant »). « Relevé très mauvais » : chaque bout caché manque de 30 cm à 1,10 m, six flancs sur dix pris pour des murs, boîtes fausses jusqu'à 13 cm ; sur 60.

| Famille | Avant | Après | Faux, flanc sans preuve | Faux, autres | Relevé très mauvais |
|---|---|---|---|---|---|
| Armoire dans une niche | 4 | 300 | 0 | 0 | 0 → 54 |
| Armoire derrière une vraie joue de niche | 0 | 296 | 0 | 4 | 0 → 56 |
| Armoire en angle | 9 | 292 | 7 | 1 | 0 → 54 |
| Armoire en bout de mur | 14 | 290 | 10 | 0 | 0 → 54 |
| Armoire à cheval sur un décroché | 5 | 289 | 11 | 0 | 0 → 54 |
| Deux armoires côte à côte | 3 | 288 | 11 | 1 | 0 → 55 |
| Dressing, trois murs de rangements | 12 | 275 | 23 | 2 | 0 → 53 |
| Bibliothèque qui sépare la pièce | 22 | 289 | 11 | 0 | 0 → 51 |
| Colonne de cuisine et frigo | 9 | 291 | 9 | 0 | 0 → 52 |
| Frigo dans sa niche | 94 | 299 | 0 | 1 | 6 → 56 |
| Lit en alcôve | 30 | 300 | 0 | 0 | 1 → 59 |
| Pièce en L | 0 | 286 | 14 | 0 | 0 → 49 |
| Pièce en U | 3 | 294 | 5 | 1 | 0 → 53 |
| Gaine technique, armoire contre elle | 11 | 291 | 7 | 2 | 0 → 54 |
| Vrais retours et refends, nus | 300 | 300 | 0 | 0 | 60 → 60 |
| Vrai refend, meuble appuyé contre lui | 41 | 300 | 0 | 0 | 1 → 59 |
| Porte près de l'angle, armoire à côté | 5 | 286 | 14 | 0 | 0 → 52 |
| Plusieurs pièces, une armoire dans chaque angle | 1 | 278 | 22 | 0 | 0 → 44 |
| **Total** | **563 sur 5 400** | **5 244** | **144** | **12** | **68 → 968 sur 1 080** |

**CE QUI RESTE FAUX.** Le flanc dont l'iPhone n'a pas regardé le haut reste un mur : le générateur en tire un sur dix, on ne sait pas combien un vrai scan en a. Le flanc d'un meuble de 1,75 m au plus, accroché à un vrai mur, reste aussi (rien à comparer plus bas). Un meuble à huit ou neuf centimètres de son mur n'y est pas ramené. Une joue refermée de quelques degrés de biais, et l'armoire dessinée 1 à 2 cm à côté. Un meuble TOURNÉ d'un quart dans son voisin le chevauche encore, en rouge : « tourner n'est pas déplacer » (31/12/2026) ; lâché dans une pièce pleine, parfois aussi. SUPPOSÉ : tout le bruit ; un seul vrai relevé a servi à vérifier la règle de la hauteur.
