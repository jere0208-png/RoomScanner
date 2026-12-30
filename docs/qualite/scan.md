# Le scan : où l'on en est, où l'on va

Tenu par `specialiste-lidar`, jugé par `juge-scan`. Le patron, 30/12/2026 : « le lidar manque de fluidité, ne voit pas les retours placo, coffres de volets roulants […] améliorations nettes et continues sur cet aspect qui reste le principal ».

## Ce qu'on sait
- RoomPlan rend des murs PLANS. Le relief n'est que dans le maillage d'ARKit (`ARMeshAnchor`).
- Rien dans notre Swift n'ACTIVE ce maillage (`sceneReconstruction` n'y est nulle part) : `RoomScanMaillage.ancresDe` lit ce que la session de RoomPlan veut bien avoir. Apple ne dit nulle part qu'elle l'allume. Sans lui, coffres, tableaux et volume ne trouvent RIEN, et l'app ne le dit pas. AUCUN relevé reçu ne prouve qu'une ancre soit jamais arrivée.
- iOS 17 : une session à nous est acceptée (WWDC23, « Explore enhancements to RoomPlan »). Un développeur rapporte que `run` la reconfigure et retire la profondeur ; il relance sa configuration après `didStart` (forum Apple 763400). Non vérifié pour le maillage.
- Même présent, le maillage n'est lu qu'à « Terminer », et seulement au-dessus et autour des baies : aucun retour de placo, gaine, poteau ou niche n'est cherché le long des murs.

## En cours

## À vérifier sur iPhone

## Les trois suivantes
