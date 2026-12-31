# Le registre de l'équipe

Tenu par `intendant` à la fin de chaque tour. « Laissé passer » : un défaut trouvé par quelqu'un d'autre dans un domaine que l'agent tenait. Relevé du 30/12/2026, d'après le carnet : un passage sans verdict ni liste d'écrans écrits compte pour « jamais ».

| Superviseur | Spécialistes | Dernier passage | Confirmés | Démentis | Laissés passer |
|---|---|---|---|---|---|
| superviseur-design | testeur-finitions | 30/12, cinquième passage, ACCEPTÉ (1e082a1) ; les quatre premiers REFUSÉS | au moins 15 bloquants | non noté | 2 : message du haut sans texte, phrase d'Apple sur le compteur |
| superviseur-comprehension | testeur-novice, testeur-simplicite | 30/12, troisième passage, ACCEPTÉ (1e082a1) ; les deux premiers REFUSÉS | 3 bloquants | non noté | 0 (le message vide n'était pas visible au banc) |
| superviseur-fonction | specialiste-lidar et son contre-expert juge-scan (en continu), specialiste-plan-2d, specialiste-logement, specialiste-ouvertures, specialiste-meubles (permanents), testeur-scan, -plan-2d, -3d, -documents, -electricien, -robustesse | JAMAIS ; testeurs scan, 3D, documents, électricien au tour 5 | — | — | 2 : saut des traits au lâcher du zoom, phrase d'Apple |
| superviseur-fluidite | gardien-fluidite, modeleur-realisme | JAMAIS ; spécialistes le 29 et le 30/12, sans verdict | — | — | 3 : ombre qui s'éteint, attente avant la 3D, visite plus pauvre que la 3D |
| superviseur-modernite | veilleur-concurrence | JAMAIS | — | — | — |
| intendant | — | 30/12, premier passage | 6 fautes sur 6 expliquées | — | — |

`contradicteur` et `correcteur` servent à tous. À noter désormais à chaque passage : confirmés ET démentis ; sans les démentis, on ne sait pas qui invente.

## Les fautes de l'équipe, et ce qui les rend impossibles

Ce qu'on en a appris est dans `lecons.md` ; ici, seulement qui et comment.

- 30/12/2026, page d'erreur au glissé dans « Dessiner » (patron) → `placeDuDoigt`, `evenementsgardes.test.ts`, pannes signalées toutes seules.
- 30/12/2026, croix trop petites et sans rond (patron) → `BoutonRond`, `CroixFermer`, `memescroix`.
- 30/12/2026, « Partager » collé à la barre, jugé en vignettes (patron) → `controle-design.js`, images ouvertes une par une.
- 30/12/2026, message du haut sans texte (patron) : personne n'a photographié un message, et le banc l'affichait → `flexquipesezero`, `comme-iphone.js`, départs `message-*`.
- 30/12/2026, ombre 3D qui s'éteint en inclinant (patron) : deux positions photographiées → captures `15b` et `15c`, paires de `cote-a-cote.js`. Rien d'automatique : il faut les ouvrir.
- 30/12/2026, attente avant la 3D (patron) : le budget était écrit dans la fiche de `superviseur-fluidite`, jamais lancé → `controle-gestes.js --attente`.
- 30/12/2026, visite plus pauvre que la 3D (patron) : les deux images étaient dans la branche `captures` depuis 7 h 39, jamais ouvertes ensemble → `cote-a-cote.js`.
- 30/12/2026, phrase d'Apple sur le compteur (patron) : invisible au banc → le banc la dessine, `controle-design.js` la mesure.
- 30/12/2026, traits et noms qui sautent au zoom (patron) : `pincerrelacher` ne suit que la place de quatre repères → `controle-gestes.js`.

- 30/12/2026, retours de placo et coffres jamais vus au scan (patron) : la détection des coffres était « faite » et testée sur des profils inventés, sans qu'on ait jamais vérifié que l'iPhone fournisse la matière qu'elle lit → `docs/qualite/scan.md`, `juge-scan`, et l'app doit compter ce que le capteur donne.

## Les fautes de l'orchestrateur

- 30/12/2026 : version d'essai donnée au patron avec DEUX verdicts sur cinq (design, compréhension). Le passage en 3D et la lumière avaient changé, et la fiche exigeait `superviseur-fluidite` ; trois des six défauts étaient dans son domaine. → la règle de livraison compte désormais la version d'essai.
- 30/12/2026 : la version livrée à midi (6317dcd) a été publiée AVANT le passage de `superviseur-design`, qui l'a refusée ensuite.
- 30/12/2026 : 3D, lumière et mobilier refaits l'après-midi, captures de l'iPhone simulé restées à 7 h 39. → `cote-a-cote.js` affiche l'âge des captures et rend une erreur s'il en manque.
- 30/12/2026 : le registre et la rotation étaient vides ou périmés : personne ne pouvait voir que trois superviseurs n'avaient jamais travaillé.
