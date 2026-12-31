# Les ouvertures d'un vrai logement

L'inventaire du `specialiste-ouvertures`. **Scan** : reconnue toute seule. **Choix** : au catalogue, ou d'un appui dans la barre. **Dessin** : juste au plan, en 3D, en visite, de face, au PDF, au DXF, et gardée à l'enregistrement. « non » est un manque ; « — » ne s'applique pas. Relevé dans le code et au banc le 31/12/2026.

## Portes intérieures
| Élément | Scan | Choix | Dessin | À savoir |
|---|---|---|---|---|
| Porte battante, 63 à 93 | oui | oui | oui | jusqu'à 1,05 m mesuré, huisserie comprise |
| Porte double battante | oui, dès 1,05 m | oui | oui | deux vantaux, qu'elle soit ouverte ou fermée au scan |
| Coulissante le long du mur | non | oui | oui | le scan ne voit pas la différence avec une battante |
| **Double coulissante** | oui | oui (« Coulisse ») | oui | deux panneaux qui s'écartent ; dressing, ou 1,80 m et plus entre deux pièces |
| À galandage, un ou deux vantaux | non | oui | oui | caisson raccourci ou retourné s'il sortirait du mur : **manque** |
| Vitrée (verrière) | non | oui | oui | à deux vantaux, elle redevient pleine : **manque** |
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
| Placard à portes battantes | non | non | non | reconnu en façade coulissante |
| Placard à portes pliantes | non | non | non | idem |
| Dressing ouvert, sans porte | oui, en passage | oui | oui | |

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

## Les trois suivants
1. Porte vitrée à deux vantaux, et la verrière d'atelier.
2. Placard à portes battantes, à la place des panneaux.
3. Fenêtre à trois vantaux.
