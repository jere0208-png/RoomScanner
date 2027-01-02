# Ce que l'équipe a appris

À lire AVANT de travailler. Chaque défaut trouvé par le patron, ou par une panne, devient ici une façon de penser : ce qu'on a cru, ce qu'il faut penser désormais, ce qui le contrôle.
**Dix leçons au plus.** Pour en ajouter une onzième : fusionner deux leçons proches, ou retirer celle que son contrôle automatique garde déjà seul. Une leçon démentie se corrige. Pour TON travail du jour, demande-toi de chacune : « où est-ce vrai aussi, ici ? »

1. **Notre outil n'est pas le téléphone.** On a cru : « affiché au banc, donc affiché sur l'iPhone ». Démenti cinq fois : un message vide, un nom flou après un zoom, un trait resté en tirets (l'iPhone GARDE un attribut retiré), des lames en miettes (il pose un motif droit à l'écran), une fenêtre sourde. Penser : laquelle de SES règles diffère ici ? Écrire la valeur de repos, jamais « rien » ; lire le code natif ; essayer le geste sur l'iPhone simulé, image à sa vraie taille (tableau de `tools/essai-web/README.md`).
   Contrôle : `__tests__/flexquipesezero.test.ts` ; `comme-iphone.js` ; `__tests__/nomsnets.test.tsx` ; `tools/epreuves/attributsGardes.js` ; `__tests__/solquitourne.test.tsx` ; `tools/epreuves/doigtDansLaToile.ts`.
2. **Le défaut est entre deux images.** On a cru : « avant est beau, après est beau » ; entre les deux, les traits sautaient. Penser : ce qu'on voit sous le doigt est une promesse ; regarder sous le doigt, au lâcher, une seconde après.
   Contrôle : `controle-gestes.js`.
3. **Ce qui varie se parcourt.** On a cru : « juste dans deux positions, donc partout » ; l'ombre s'éteignait en inclinant. Penser : angle, zoom, taille, nombre d'éléments, heure : trouver où le code change d'avis (un seuil, un `if`), et regarder juste avant, dessus, juste après.
   Contrôle : `controle-gestes.js` (2D) ; captures `15`, `15b`, `15c` de l'iPhone simulé, ouvertes l'une contre l'autre (3D).
4. **Attendre est un défaut.** On a cru : « l'écran arrive, donc ça marche » ; le patron regardait un temps mort. Penser : de l'appui à la première image, compter ; au-delà de trois dixièmes de seconde, préparer avant ou montrer quelque chose.
   Contrôle : `controle-gestes.js --attente`.
5. **Ce qui montre la même chose se juge côte à côte.** On a cru : « la visite est belle, la 3D est belle » ; la visite faisait pauvre à côté. Penser : quel autre écran montre la même pièce, le même chiffre, le même bouton ? Les poser l'un contre l'autre, et nommer l'écart.
   Contrôle : `cote-a-cote.js` fabrique les paires ; `superviseur-fluidite` les ouvre.
6. **L'écran n'est pas qu'à nous.** On a cru : « rien de nous ne se touche » ; la phrase d'Apple touchait notre compteur. Penser : heure, encoche, barre du bas, clavier, consignes du scan, fenêtres d'iOS : qui d'autre écrit ici ?
   Contrôle : le banc dessine l'heure, l'encoche, la barre du bas et la phrase du scan ; `controle-design.js` mesure la distance.
7. **Vert ne veut pas dire bon.** On a cru : « une épreuve porte sur la pastille, elle est verte » ; elle regardait l'appui, pas le texte. Penser : que verrait-elle si l'écran était vide ? Une épreuve n'existe qu'après avoir échoué sur le VRAI ancien code (`git show`), pas sur un exemple écrit pour elle ; un geste qui ne bouge rien est un essai raté.
   Contrôle : l'échec se cite dans le message du commit ; `controle-gestes.js` refuse un geste sans effet.
8. **Ce qui passe vite n'a pas été regardé.** On a cru : « tous les écrans sont photographiés » ; le message de trois secondes, jamais. Penser : messages, attentes, vides, erreurs, première fois : ce qu'aucun bouton n'ouvre se provoque.
   Contrôle : départs `message-court`, `message-bouton`, `message-long` de `controle-design.js`.
9. **Ce qui manque ne se voit pas.** On a cru : « tout ce qui est à l'écran est juste, donc la pièce est juste » ; il n'y avait de plinthe nulle part, et vingt agents ont regardé ces murs. Penser : fermer l'app, énumérer le vrai du sol au plafond, puis rouvrir et cocher. Vaut aussi pour un écran, un document, un geste : qu'attendrait-on ici qui n'y est pas ?
   Contrôle : l'inventaire `docs/qualite/logement.md`, tenu par `specialiste-logement`.
10. **Le banc décrit le logement, pas notre lecteur.** On a cru : « les coffres se lisent, 84 sur 120 » ; tous avaient la largeur de leur fenêtre, comme notre lecteur les cherche. Celui du patron allait d'un angle à l'autre : zéro. Penser : avant de compter, énumérer les formes d'une chose dans de vrais logements (où elle commence, où elle finit, ce qui pend devant, ce qu'elle cache), et les tirer sans regarder le lecteur.
   Contrôle : `tools/epreuves/scenesDesRetombees.ts`, et un inventaire du logement écrit par un autre agent que celui du lecteur.
   Et le bruit aussi se copie sur le réel, pas sur ce qu'on imagine : « 1 096 coffres sur 1 200 » au banc, zéro sur quarante sur les vrais points. Une grandeur dont tout dépend (le flou) se mesure dans l'app avant qu'on s'appuie dessus.
