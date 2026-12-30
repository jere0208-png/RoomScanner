# Le doute après un scan : presque jamais

Tenu par `specialiste-ux`, 31/12/2026. Croquis : `croquis/signe-sur-le-plan.png`.

**REFUSÉ par le patron, ne pas le reproposer** : des pages de questions entre la fin du scan et le plan (une par élément, ou une page de cartes numérotées), et montrer les fenêtres voisines « au cas où ».
**Pourquoi** : « des éléments intempestifs et néfastes », qui retardent le plan qu'on attend. L'effort va au scan, pas aux questions.

## La règle
1. **Rien entre « Continuer avec ce plan » et le plan.** Ni page, ni bulle, ni message « il reste à préciser ».
2. **L'app décide.** Rien de détecté : rien. Relief non lu : rien, et rien ne le dit sur le plan (le Diagnostic le compte).
3. **Un doute** demande les trois à la fois : quelque chose a été VU ; deux preuves se contredisent ; la réponse change ce que le plan ou la 3D dessine. Même là, l'app a déjà choisi, et le plan est complet.

## Ce que l'app décide seule
| Vu | Décision |
|---|---|
| Boîte régulière de 6 à 30 cm au haut de la fenêtre (`coffreDuProfil`) | coffre posé, sans rien demander |
| Ce qui descend devant la fenêtre, ce qu'un pan de mur en sépare, ce qui est irrégulier | rideau, climatiseur, meuble : pas de coffre |
| Boîte de plus de 30 cm, avec un meuble haut relevé, ou qui déborde de la fenêtre de plus de 25 cm d'un côté | meuble : pas de coffre |
| Façade de placard | panneaux d'après la largeur, sans miroir |
| Porte à un passage, ouverture libre à l'autre | porte : on prend souvent une porte ouverte pour un passage, rarement l'inverse |

## Les deux seuls doutes
| | Une preuve | L'autre | En attendant | « Est-ce… » |
|---|---|---|---|---|
| **Boîte profonde** (`profond`) | au ras de la fenêtre, et de sa largeur : un coffre | 30 à 50 cm d'avancée : un meuble haut | rien n'est posé | « Est-ce un coffre de volet ? » |
| **Fenêtre au milieu du logement** | le scan voit une fenêtre | une autre pièce relevée est juste derrière : un miroir, un cadre, une télé | la fenêtre reste | « Est-ce une fenêtre ? » |

En ajouter un troisième demande un vrai relevé où l'app s'est trompée ; d'abord chercher la mesure qui le trancherait. La largeur de la boîte n'est pas mesurée aujourd'hui : le premier doute ne s'allume qu'une fois qu'elle l'est. Visée : quatre scans sur cinq sans aucun signe. Le Diagnostic compte les signes montrés, un nombre seulement.

## Le signe
Un petit rond blanc à bord bleu, « ? » bleu, 16 points, **posé sur l'élément**, dans l'épaisseur du mur : il ne couvre ni nom ni cote. Zone d'appui : 44.
- Il vit sur la feuille du plan, comme les traits : rien ne se recalcule sous le doigt.
- Il ne bouge pas, ne clignote pas, ne compte pas. Ni rouge, ni orange, ni pastille, ni ligne de menu.
- Plan 2D seulement, hors Édition. Jamais en 3D, en visite, sur l'image, le PDF ou la vignette.
- **Deux au plus** par plan, les plus larges d'abord. Les autres : la décision de l'app tient, on ne les met pas en attente.
- **Il s'efface pour toujours** dès qu'on répond, qu'on règle l'élément à la main, qu'on exporte le plan, ou à la troisième ouverture du plan. Un nouveau scan ne le ramène pas.

## On le touche, si l'on veut
Une fenêtre basse (`SheetShell`) : la question, la photo du mur avec l'élément encadré (trait bleu, liseré blanc, le reste voilé d'un quart), **Oui**, **Non**. La réponse ferme et se voit sur le plan ; « Annuler » la défait. La croix, ou toucher à côté : rien ne change.
- Deux boutons de même poids, aucun choisi d'avance. Total : deux appuis.
- « Laquelle ? » ne se pose pas : on vient de la toucher.
- **Photo** seulement si l'élément y est en entier : le natif doit le dire (`vu`, la part du mur visible dans l'image). Sans ce champ, sans photo, ou plan ouvert sur un autre appareil : la fenêtre n'a que la question et ses boutons. Pas de dessin de remplacement.
- Oui à la boîte : `repondreAuCoffre(o, true)`. Non : `coffreRefuse`. Non à la fenêtre : elle part, le mur redevient plein.
- VoiceOver : « Fenêtre de la chambre, à préciser, facultatif ». 200 % : la photo rétrécit, les boutons restent.

## Se corriger
Toucher l'élément sur le plan, comme aujourd'hui. Rien de plus à apprendre.

## Pour le code
Retirer la bulle de `tour7/coffre-question` (`questionsDuPlan.ts`, `refus` de l'astuce, `BaieDemandee`, ses 12 secondes) : un coffre net se pose, il ne se demande plus. Garder `coffreRefuse` et `repondreAuCoffre` ; `coffrePropose` ne sert plus qu'à la boîte profonde.
Épreuves : fin de scan, un seul appui jusqu'au plan, avec 0, 1 et 6 fenêtres douteuses ; jamais plus de deux signes ; aucun sur l'image exportée ; troisième ouverture, plus rien ; relief non lu, aucun signe.
