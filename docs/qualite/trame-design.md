# La trame de design

Une seule grammaire pour toute l'app, demandée par le patron : « une trame logique et continue d'un design commun : modernité et professionnel ». Tenue par `superviseur-design`, mesurée par `tools/essai-web/controle-design.js`.

## Les distances minimales (points)

| Entre | Minimum | |
|---|---|---|
| la barre grise d'une fenêtre et tout le reste | 8 | bloquant |
| un texte et un bouton côte à côte | 10 | bloquant |
| un texte et un bouton l'un sous l'autre | 4 | bloquant |
| deux boutons différents | 6, viser 10 | bloquant |
| le contenu et le bord de l'écran | 8, viser 16 à 18 | bloquant |
| un bouton : ce qu'on voit / ce qu'on touche | 28 / 44 | bloquant |
| deux groupes sans rapport | 16 | gênant |

Aucun texte coupé. Aucun mot seul sur sa dernière ligne : raccourcir la phrase.

## Les pièces communes : on s'en sert, on n'en redessine pas
- **Rond** : `BoutonRond` (36 dans une fenêtre ; 44 en haut d'une page, comme « Retour », sur la caméra ou une photo).
- **Fermer** : `CroixFermer`, en haut à droite, à la hauteur du titre, au bord droit du contenu.
- **Fenêtre** : `SheetShell`. Titre, puis au plus UNE ligne d'explication, qui s'arrête avant la croix (48).
- **Barre du plan, dock, verre** : ceux de la page du plan. **Couleurs et ombres** : `src/theme.ts`, jamais en dur.
- Sur une ligne de ronds, le centre de chacun est à la même hauteur, au point près.

## Les dix questions, devant chaque image
1. Sait-on en une seconde où l'on est et quoi toucher ?
2. Y a-t-il UNE action principale, et une seule ?
3. Quelque chose touche-t-il presque autre chose ?
4. Les bords gauches et droits tombent-ils sur les mêmes lignes ? Les ronds et les titres sont-ils à la même hauteur ?
5. Un mot, un sous-titre ou un bouton peut-il partir sans rien faire perdre ?
6. Un bouton éteint pourrait-il ne pas être là ?
7. Un texte est-il coupé, ou un mot seul à la ligne ?
8. Lit-on tout d'un bras tendu, au soleil, en clair comme en sombre ?
9. Une icône est-elle ambiguë sans son mot, ou un mot inutile sous une icône que tout le monde connaît ?
10. Montrée à côté de Plans, Photos ou Réglages d'Apple, cette page fait-elle amateur ? Pourquoi ?
