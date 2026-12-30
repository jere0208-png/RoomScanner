# Le registre de l'équipe

Tenu par `intendant` à la fin de chaque tour. « Laissé passer » : un défaut trouvé par quelqu'un d'autre dans un domaine que l'agent avait accepté.

| Superviseur | Spécialistes | Dernier passage | Confirmés | Démentis | Laissés passer |
|---|---|---|---|---|---|
| superviseur-design | testeur-finitions | — | | | |
| superviseur-fonction | specialiste-lidar, specialiste-plan-2d (permanents, à chaque tour), testeur-scan, -plan-2d, -3d, -documents, -electricien, -robustesse | — | | | |
| superviseur-comprehension | testeur-novice, testeur-simplicite | — | | | |
| superviseur-fluidite | gardien-fluidite, modeleur-realisme | — | | | |
| superviseur-modernite | veilleur-concurrence | — | | | |

`contradicteur` et `correcteur` servent à tous. `intendant` contrôle tout le monde.

## Les fautes de l'équipe, et ce qui les rend impossibles

- 30/12/2026, trouvé par le patron : page d'erreur au glissé dans « Dessiner ». Les épreuves étaient vertes, car elles ne vidaient pas l'évènement tactile comme le fait l'iPhone. → `placeDuDoigt`, les épreuves de glissé vident leur évènement, une épreuve interdit de garder un évènement (`evenementsgardes.test.ts`), les pannes arrivent toutes seules.
- 30/12/2026, trouvé par le patron : croix trop petites et sans rond, malgré plusieurs passages design. → `BoutonRond`, `CroixFermer`, épreuve `memescroix`.
- 30/12/2026, trouvé par le patron sur des images que l'orchestrateur venait de juger bonnes : « Partager » collé à la barre, sous-titre collé à la croix. Regardé en vignettes. → distances mesurées par `controle-design.js`, images ouvertes une par une.
