# Ce qu'un logement contient, contre ce que le scan rend

Écrit le 31/12/2026 par le contre-expert du scan, sur `tour8/ensemble` (54b7c5f). On part des logements, pas du code.

**À lire avec prudence.** La fréquence est une ESTIMATION du contre-expert, sans statistique derrière. La colonne RoomPlan vient des catégories et des présentations d'Apple ; ce qu'il lisse vraiment n'a été vérifié sur aucun relevé. Le code, lui, a été lu et essayé.

Fréquence : ●●● presque chaque logement · ●● un sur trois environ · ● plus rare.
États : **capté** · **sous conditions** · **perdu** (en silence) · **faux** (le plan dit autre chose).

## Murs et volumes

| Ce qu'on y trouve | Fréq. | RoomPlan | Nous | Au plan, il faudrait | État |
|---|---|---|---|---|---|
| Murs droits, cloisons | ●●● | oui | `scanStore.ts` `planDuReleve` | c'est fait | capté |
| Gaine, poteau, coffre de cheminée, retour | ●●● | souvent lissé | lu (`retours.ts`), pas tracé : `retoursPoses.ts:27` éteint | un décroché | perdu ; capté si RoomPlan le rend |
| Retombée, coffre sur tout le mur | ●● | mur arrêté dessous, ou rien | `hautDeBaie.ts:47` refuse au-delà de 25 cm de débord ; `caisson.ts` attend un maillage | caisson | perdu (en cours, `tour8/coffre-du-mur`) |
| Coffre de volet à la largeur de la baie | ●● | rien | `hautDeBaie.ts` | coffre | sous conditions (haut visé, 5,5 à 30 cm d'avancée) |
| Faux plafond partiel | ●● | rien | aucun lecteur ; `caisson.ts` s'arrête à 1,50 m d'un mur | deux hauteurs | perdu |
| Poutre au milieu | ●● | polygone de mur, au mieux | aucun lecteur | poutre | perdu |
| Rampant, combles | ●● | polygone de mur | non transmis (`RoomScanManager.swift` `surfacesJSON`) ; `fichePiece.ts:87` attend un maillage | pente, surface à 1,80 m | perdu : la surface est annoncée entière |
| Hauteur sous plafond | ●●● | hauteur des murs | reprise des murs | c'est fait | capté, tant que RoomPlan ne s'arrête pas trop bas |
| Mur arrondi, bow-window | ● | courbe et rayon | `curve` non transmis (même fonction) | un arc | faux : coupé tout droit |
| Muret, bar | ●● | mur bas | gardé à sa hauteur | c'est fait | capté |
| Niche, allège creusée | ●● | rien | le mur est lu jusqu'à 40 cm derrière lui, personne ne cherche un creux | niche | perdu |
| Épaisseur d'une façade | ●●● | rien | épaisseur dite seulement entre deux pièces ; la 3D en met une fixe (`poche.ts:649`) | embrasure mesurée | perdu |
| Corniche, moulure | ● | rien | écarté exprès | rien | hors sujet |

## Sols, niveaux, escaliers

| Ce qu'on y trouve | Fréq. | RoomPlan | Nous | Au plan, il faudrait | État |
|---|---|---|---|---|---|
| Marche entre deux pièces | ● (●● dans l'ancien) | un sol par hauteur | `src/geometry/marches.ts` : la hauteur du sol, si le pied des murs, le plafond et la porte commune la confirment ; sols montés en 3D | nez et flèche dans la porte, sans hauteur écrite | capté (au banc), sous conditions |
| Escalier droit | ●● | objet | un rectangle posé | c'est fait | capté ; sens et tournant inconnus |
| Escalier tournant | ●● | objet, un rectangle | le même rectangle | sa forme | sous conditions |
| Trémie | ●● | rien | déduite de l'objet escalier pour l'habitable (`habitable.ts:162`) | un vide | perdu |
| Mezzanine | ● | Apple ne recommande qu'un niveau par scan | un mur à 2,40 m du sol coupe la pièce du dessous en deux (essayé) | un niveau au-dessus | faux |
| Garde-corps | ●● | rien, ou un mur bas | nature donnée par le nom de la pièce (`natureMurs.ts:431`) | garde-corps | perdu, ou muret |

## Ouvertures

| Ce qu'on y trouve | Fréq. | RoomPlan | Nous | Au plan, il faudrait | État |
|---|---|---|---|---|---|
| Porte, fenêtre, passage | ●●● | oui | oui | c'est fait | capté |
| Baie d'angle | ● | deux fenêtres | deux fenêtres (essayé) | c'est fait | capté, sans le poteau absent |
| Verrière intérieure | ●● | fenêtre, ou rien (vitre) | fenêtre entre deux pièces (essayé) | verrière | sous conditions |
| Placard coulissant large | ●●● | porte | sur un mur extérieur, 2,60 m devient une FENÊTRE (essayé, `floorplan.ts:4570`) ; reconnu mais éteint (`coulissants: false`) | placard | faux |
| Placard battant | ●●● | meuble ou porte | meuble | c'est fait | sous conditions |
| Porte à galandage ouverte | ● | un passage | un passage | porte à galandage | sous conditions |
| Porte derrière un meuble, sous-tenture | ● | rien | rien | — | invisible |

## Équipements

| Ce qu'on y trouve | Fréq. | RoomPlan | Nous | Au plan, il faudrait | État |
|---|---|---|---|---|---|
| Radiateur | ●●● | aucune catégorie | un lecteur essayé et refusé (voir `scan.md`) ; il est au catalogue (`catalogue.ts:336`) | radiateur | perdu |
| Tableau électrique | ●●● | aucune catégorie | aucun lecteur | à montrer du doigt | perdu |
| Chauffe-eau, chaudière | ●● | aucune, ou « rangement » | meuble quelconque | à nommer | perdu ou faux |
| Sèche-serviettes, climatiseur | ●● | aucune catégorie | écarté comme doute (`coffreLidar.ts`) | objet | perdu |
| Cheminée | ●● | objet | objet (essayé) | c'est fait | capté ; le conduit suit la ligne « gaine » |
| Meubles de cuisine bas et hauts, électroménager | ●●● | objets | posés à leur hauteur (essayé) | c'est fait | capté |
| Baignoire, WC, lavabo | ●●● | objets | posés | c'est fait | capté |
| Douche, surtout sans receveur | ●●● | aucune catégorie à elle | baignoire au mieux | douche | perdu ou faux |
| Paroi de douche en verre | ●● | rien | rien | — | invisible |

## Les dix manques, éprouvés

`tools/epreuves/inventaire.ts` : une pièce entière filmée, le vrai chemin de l'app, un juge qui ne regarde que le plan fini. Vingt-quatre pièces inventées par case, tailles tirées au sort. « Vus » : points de la chose gardés par la mémoire du natif, au milieu des tirages ; « passés » : ceux qui arrivent au JavaScript.

| La chose | Au plan aujourd'hui, six conditions | Points vus → passés (bon scan) | Avec un plafond parfaitement relevé |
|---|---|---|---|
| Radiateur | 0 sur 144 | 1 276 → 1 276 | 0/24 |
| Gaine, poteau, coffre de cheminée | 0 sur 144 ; tracé allumé : 6 à 12 sur 24 | 4 661 → 4 618 | 0/24 |
| Retombée (un mur, en L, à mi-mur) | 0 sur 144 | 5 995 → 3 094 | 23/24 |
| Faux plafond partiel | 0 sur 144 | 11 117 → 595 | 6/24 |
| Embrasure (épaisseur de façade) | 0 sur 144 | 1 666 → 1 554 | 0/24 |
| Poutre en travers | 0 sur 144 | 3 277 → 1 705 | 0/24 |
| Rampant | 0 sur 144 | 21 848 → 7 547 | 24/24 |
| Niche, allège creusée | 0 sur 144 | 2 610 → 2 599 | 0/24 |
| Marche entre pièces | 0 sur 24 (depuis : lue, voir `scan.md`) | reçue (`sols[].y`) | 0/24 |
| Mur arrondi | 0 sur 24 | connu de RoomPlan, non transmis | 0/24 |

**Ce que ça dit.**

- Rien n'arrive au plan, dans aucune condition ; et pourtant la matière y est dans toutes. Le passage rapide n'en retire qu'un dixième à deux cinquièmes ; ne jamais viser le haut coûte la moitié d'un faux plafond ou d'une poutre.
- Une seule règle perd l'essentiel de ce qui pend : `RoomScanAbords.swift` écarte les surfaces couchées (« un plafond, un dessous »). Le faux plafond y laisse 95 % de ses points.
- Rampants et retombées ont déjà leur lecteur, et il est bon : il lui manque la carte du plafond, qui n'est faite qu'avec le maillage. Aucun relevé reçu n'en avait.

**Ce que ça ne dit pas.** La caméra, son bruit et ce que RoomPlan rend sont supposés. Une matière vue n'est pas une chose reconnue : un lecteur devra encore refuser les pièges. Le tracé allumé, ici, ne compte que les gaines justes, pas les fausses.

## Classé par ce que l'on voit en premier

L'ordre : ce qui saute aux yeux en ouvrant la 3D de son propre logement, pondéré par la fréquence.

| | Le manque | Ce que l'utilisateur voit | Ce qu'il faut |
|---|---|---|---|
| 1 | Retombée, coffre sur tout le mur | un vide en haut du mur | en cours, `tour8/coffre-du-mur` |
| 2 | Gaine, poteau, retour | un angle droit là où il y a une gaine | un vrai relevé, avant d'allumer |
| 3 | Placard coulissant devenu fenêtre | une vitre à la place du placard | lecteur prêt, éteint : un vrai relevé |
| 4 | Radiateur | un mur vide sous la fenêtre | ARRÊTÉ : 19 posés sur 64, voir `scan.md` ; reprendre avec l'image |
| 5 | Rampant | des combles à murs droits, trop de surface | transmettre `polygonCorners` |
| 6 | Faux plafond, poutre | un plafond tout plat | faire la carte du plafond avec la profondeur |
| 7 | Marche entre pièces | FAIT (tour 8), chiffres dans `scan.md` | reste : sous 30 cm, quand le plafond change aussi ou que la porte est au pied de la marche |
| 8 | Niche, allège creusée | un mur plein | un lecteur des creux |
| 9 | Épaisseur de façade | des fenêtres sans embrasure vraie | un lecteur : la matière est passée |
| 10 | Mur arrondi | un pan coupé | transmettre `curve`, tracer un arc |

## Trois paniers

**A. Avec ce que l'iPhone a déjà en main.**
Sans toucher au natif : marche, radiateur, niche, épaisseur de façade. Avec quelques lignes de natif : rampant et mur arrondi (RoomPlan les donne, nous les jetons) ; faux plafond, poutre et hauteur vraie (carreaux de plafond faits avec la mémoire de profondeur, dans la forme que les lecteurs d'aujourd'hui attendent déjà). **Cette carte du plafond est le meilleur rapport : elle sert quatre lignes du classement d'un coup.**

**B. Il faut un vrai relevé avant de décider.**
Allumer les gaines et les placards ; savoir où RoomPlan arrête un mur sous une retombée ; savoir ce qu'il fait d'une mezzanine, d'une verrière, d'un escalier tournant, d'une douche. Le maillage aussi : pourquoi il n'arrive pas.

**C. L'iPhone ne peut pas le voir. Aucun travail n'y changera rien.**

- Ce qu'un meuble, un rideau fermé ou une tenture cache : la porte derrière l'armoire, la prise derrière le canapé, le mur derrière la bibliothèque.
- L'intérieur des murs : conduits, gaines, câbles, porte à galandage rentrée, coffre noyé dans le doublage. Une cloison creuse ressemble à un mur porteur.
- Le verre et les miroirs : parois de douche, vitrages, portes de placard en glace. Apple le dit : « full-height mirrors and glass pose a challenge ». Un miroir peut même inventer une pièce.
- Les surfaces très noires, et les plafonds trop hauts : la mémoire s'arrête à 3,50 m de l'iPhone, son capteur vers 5 m.
- Ce qui est plus mince que le tremblement : une plaque, une moulure, un coffre de moins de 5 cm.
- Ce qu'une chose EST : un tableau électrique, un chauffe-eau et un placard mural sont trois boîtes. Seule l'image ou l'utilisateur les distingue.

Pour ce panier : un geste simple pour l'ajouter, jamais une affirmation qu'il n'y a rien.
