# Les ouvertures d'un vrai logement

L'inventaire du `specialiste-ouvertures`. **Scan** : reconnue toute seule. **Choix** : au catalogue, ou d'un appui dans la barre. **Dessin** : juste au plan, en 3D, en visite, de face, au PDF, au DXF, et gardée à l'enregistrement. « non » est un manque ; « — » ne s'applique pas. Relevé dans le code et au banc le 31/12/2026.

## Portes intérieures
| Élément | Scan | Choix | Dessin | À savoir |
|---|---|---|---|---|
| Porte battante, 63 à 93 | oui | oui | oui | jusqu'à 1,05 m mesuré, huisserie comprise |
| Porte double battante | oui, dès 1,05 m | oui | oui | deux vantaux, qu'elle soit ouverte ou fermée au scan |
| Coulissante le long du mur | non | oui | oui | le scan ne voit pas la différence avec une battante |
| **Double coulissante** | oui | oui (« Coulisse ») | oui | deux panneaux qui s'écartent ; dressing, ou 1,80 m et plus entre deux pièces |
| À galandage, un ou deux vantaux | non | oui | oui | le caisson choisit le côté libre, et s'arrête au refend ou à la fenêtre voisine |
| Vitrée, un ou deux vantaux | non | oui | oui | deux dès 1,05 m, comme la porte d'entrée |
| Porte d'entrée | non | oui | oui | même symbole au plan qu'une battante, c'est la convention |
| Tiercée (un grand vantail, un petit) | non | non | non | 1,05 à 1,30 m ; dessinée en deux moitiés égales |
| Pliante, accordéon | non | non | non | |
| Porte à deux battants vers la cuisine (va-et-vient) | non | non | non | rare |
| Affleurante, sans chambranle | non | non | non | le neuf haut de gamme |
| Sous pente, d'angle | non | non | non | |

## Placards et dressings
| Élément | Scan | Choix | Dessin | À savoir |
|---|---|---|---|---|
| Façade coulissante, 2, 3 ou 4 panneaux | oui | oui | oui | 1,30 m au plus par panneau ; pleine ; bandeau et profilés |
| La même, mesurée sous son bandeau | oui | — | oui | 21 cm du plafond au plus, si la pièce a son jour ailleurs |
| Un panneau en miroir | non | oui, un appui | oui | jamais deviné |
| Placard à portes battantes | non | oui (« Coulisse ») | oui | reconnu en façade coulissante ; portes de 65 cm au plus, par deux |
| Placard à portes pliantes | non | non | non | idem |
| Dressing ouvert, sans porte | oui, en passage | oui | oui | garde son numéro |
| La pièce derrière | « Dressing » | — | — | une seule porte, à deux vantaux ou façade de placard ; ni fenêtre ni autre meuble ; 8 m² vide, 12 m² rangée |

## Fenêtres et baies
| Élément | Scan | Choix | Dessin | À savoir |
|---|---|---|---|---|
| Un, deux battants | oui | oui | oui | |
| Trois vantaux | non | non | non | dessinée à deux |
| Porte-fenêtre | oui | oui | oui | |
| Baie coulissante, 2 ou 3 panneaux | oui | oui | oui | même prise pour une porte par RoomPlan |
| Hublot | non | oui | oui | |
| Fixe, sans ouvrant | non | non | non | dessinée avec sa crémone |
| Oscillo-battante, à soufflet | non | non | non | même allure que « un battant » : à ne nommer que si on le demande |
| Imposte au-dessus d'une porte | non | non | non | l'ancien |
| Verrière d'atelier, cloison vitrée | non | non | non | courante depuis dix ans |
| Fenêtre de toit | non | non | non | RoomPlan ne la rend pas |
| Bow-window | en trois fenêtres | non | — | |
| Fenêtre au milieu du logement | gardée | — | oui | peut-être un miroir : `fenetresDouteuses`, le seul doute |

## Passages et autres
| Élément | Scan | Choix | Dessin | À savoir |
|---|---|---|---|---|
| Passage libre | oui | oui | oui | rien vu dedans : il reste libre, sans question |
| Arche | non | non | non | l'ancien |
| Porte de garage | oui | oui | oui | |
| Portillon dans la porte de garage | non | non | non | rare |
| Porte de service vitrée | non | « Porte vitrée » | oui | |

## Comment l'app décide (`src/geometry/grandesPortes.ts`, `logique.ts`, `floorplan.ts`)
Dans cet ordre, sur ce que RoomPlan appelle « porte » : façade de placard (du plafond au sol), deux vantaux (plus de 1,05 m), double coulissante, baie vitrée. Un choix à la main (`choisie`) n'est jamais repris. Épreuves : `facadedeuxpanneaux`, `grandesportes` (16 largeurs, 4 hauteurs, ouverte et fermée, 4 fonds : 512 portes).

## Lire les panneaux sur la photo du mur : étudié, pas branché
Le scan redresse déjà une photo de chaque mur (1 280 points de large ; un montant de 2 cm y fait 5 à 8 points). Essai du 31/12/2026 sur 120 images de synthèse par cas, 2 à 4 panneaux :
| Cas | Compte juste | Compte faux | Se tait |
|---|---|---|---|
| Net, blanc sur blanc, flou, sombre, poignées, bandeaux | 100 % | 0 | 0 |
| Redressement faux de 3 cm par mètre | 91 % | 0 | 9 % |
| Un lit devant, sur 45 % de la hauteur | 52 % | 0 | 48 % |
| Une ombre verticale ; un panneau en miroir | 25 % | 0 | 75 % |
| Décor bois à fil vertical | 0 | 0 | 100 % |

Il ne se trompe pas, il se tait : la largeur décide alors, comme aujourd'hui. **Le miroir n'est pas fiable** : un lit devant en fait inventer un, une fois sur deux. Une vraie photo fera moins bien. Avant de brancher : cinq vraies façades, et la lecture dans le module natif (JavaScript ne sait pas ouvrir une photo).

## Les trois suivants
1. Verrière d'atelier, la cloison vitrée entre cuisine et séjour.
2. Fenêtre à trois vantaux.
3. Porte tiercée, un grand vantail et un petit.
