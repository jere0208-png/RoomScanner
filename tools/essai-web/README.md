# L'iPhone des agents

La VRAIE app (mêmes sources, mêmes écrans, mêmes gestes) dans un navigateur au format iPhone, sans Mac ni simulateur. Rien de ce dossier n'entre dans l'app livrée.

```
cd tools/essai-web && npm ci --ignore-scripts     # une fois
```

```js
const { ouvrir } = require('<dépôt>/tools/essai-web/iphone');
(async () => {
  const t = await ouvrir({ sortie: '/mon/dossier', exemple: true });
  try {
    await t.toucher('Édition');
    await t.photo('edition');
    console.log(await t.lire());   // textes et boutons (B), avec leur place [x,y,largeur,hauteur]
  } finally { await t.fermer(); }  // imprime les erreurs de console
})();
```

**Options** : `exemple` (ouvre l'appartement exemple), `vierge` (toute première ouverture), `elec` (mode électricité), `pro` (abonné), `theme: 'dark'`, `taille: { width: 375, height: 667 }` (l'iPhone SE, avec ses vraies marges), `gros: 2` (textes à 200 %, plafonds respectés), `lecteur` (VoiceOver allumé), `nettete: 2`, `scan: 't2' | 'studio' | 'l' | 'cuisine' | 'exemple' | 'trente' | 'ouvert' | 'bout' | 'vide' | 'perdus' | 'partie' | 'doute' | 'absent' | 'refus' | 'echec'`.

**Gestes** : `toucher(nom)`, `taper(x,y)`, `appuiLong(x,y)`, `glisser(x1,y1,x2,y2)`, `pincer(x,y,de,a,ms,pouceFixe)`, `ecrire(champ,texte)`, `scanner()` (relevé simulé complet). **Regarder** : `photo(nom)`, `lire()`, `etat('scan' | 'compte' | 'usage', s => …)`, `fichiers(dossier)` (ce qui est parti au partage), `page` (la page Playwright).

L'app se rebâtit seule quand les sources changent. Internet est coupé et l'adresse du serveur vidée : aucun essai ne touche les vrais comptes.

## Le contrôle de design

`node tools/essai-web/controle-design.js --sortie /dossier [--taille 375x667] [--theme dark] [--gros 2] [--depart mur,meuble] [--max 90]` : touche chaque bouton, photographie et mesure chaque écran (distances, textes coupés, hauteurs, bords, doublons), puis le mesure encore défilé. Rend 1 si un chemin est « essai raté », si l'app tombe en panne ou si un texte est écrasé sur l'iPhone ; les défauts de design, eux, se lisent et se jugent sur l'image.

Trois mesures y sont jointes : la place refaite par le moteur de l'iPhone (`comme-iphone.js` : « écrasé sur l’iPhone » est un vrai défaut, même si l'image est belle) ; ce qu'Apple dessine (l'heure, l'encoche, la barre du bas, la phrase du scan) ; les messages de trois secondes (départs `message-*`).

## Le film des gestes, et l'attente

`node tools/essai-web/controle-gestes.js --sortie /dossier [--geste zoom,coin]` : fait le geste, le tient, le lâche, et mesure ce qui change sans que personne ne touche (épaisseur, place, taille, apparitions). Trois images par geste : sous les doigts, au lâcher, après. `--attente` : de chaque appui à la première image, le meilleur de trois essais (ne vaut que machine au repos ; `uptime` sous 3). Un geste de plus : une ligne dans `GESTES`.

`node tools/essai-web/cote-a-cote.js --sortie /dossier` : les captures de l'iPhone simulé par paires (maquette et visite, inclinée et couchée…), avec leur âge.

## Ce que le banc ne voit pas, et où le vérifier

| Angle mort | Où le vérifier |
|---|---|
| Lumière, ombres, matières de la 3D et de la visite (SceneKit) | captures de l'iPhone simulé (`.maestro/02`, `06`), ouvertes par paires avec `cote-a-cote.js` |
| Ce qui change PENDANT qu'on tourne ou incline la 3D | captures `15`, `15b`, `15c` : trois positions seulement. Le chemin entre elles : une vidéo du simulateur, sinon le patron |
| Temps de la 3D, images par seconde, chaleur, mémoire | `--attente` ne voit que l'attente de notre code. Le reste : le diagnostic filmé, sinon le patron |
| `<Pattern>` (interdit : posé droit à l'écran sur iPhone), attribut retiré d'un dessin (gardé sur iPhone) | épreuves (`solquitourne`, `attributsGardes`) ; le banc les montre justes |
| Mise en page Yoga | vérifiée ici (`comme-iphone.js`) : même moteur, même version que l'app |
| Coupe des mots et largeur des lettres (police d'Apple) | captures de l'iPhone simulé ; ici, 2 à 3 % d'écart |
| Le verre, les flous, les alertes et fenêtres d'iOS | captures de l'iPhone simulé |
| Vrai clavier : hauteur, suggestions, pavé des chiffres | captures de l'iPhone simulé (aucun parcours n'en ouvre encore) |
| Scan : caméra, phrases d'Apple dans l'ordre réel, justesse, pièces assemblées | seulement le patron, ou un rapport filmé (`tools/diagnostics/lire.js`). Le simulateur n'a pas de LiDAR |
| Réalité augmentée, vibrations, laser, boussole, photos | seulement le patron |
| Achats, connexion Apple ou Google | seulement le patron |
| Évènement tactile vidé, geste coupé par un appel | épreuves (`evenementsgardes`, `gestesdutrace`) |

## Écarts connus avec l'iPhone — ne pas les signaler

- 3D et visite : WebGL, pas SceneKit. Le jour de la visite est le vrai calcul de l'iPhone (`RoomScanJour.m`, compilé par `jour.js` ; il faut `cc` ou `clang`), relu par `doublures/rendu-visite.js` ; les matières des meubles, le liseré et le verre sont approchés. Beauté et fluidité : se jugent sur l'iPhone (tableau ci-dessus).
- Police voisine de celle d'Apple : largeurs différentes de 2 à 3 %. Un texte coupé d'un cheveu se revérifie.
- Avant d'accuser un bouton ou un élément du plan qui « ne répond pas », refaire l'essai avec `appuiLong(x, y, 150)`.
- Une rangée ancrée à droite et trop large déborde à droite au banc, à gauche sur l'iPhone, et `onLayout` n'y voit pas sa vraie largeur.
- Un meuble tiré du catalogue juste après son ouverture reste figé en l'air : `Keyboard.dismiss()` retire la main au doigt. Toucher d'abord une famille, ou neutraliser `blur`.
- Abonnement : le prix s'affiche « EchoP », car deux dessins SVG de la page portent le même identifiant (sur l'iPhone, chaque dessin garde les siens).
- Pose armée (« Note », « Plafond ») : toucher un nom de pièce ouvre ici le menu de la pièce. `pointerEvents="none"` posé sur un groupe coupe aussi ses enfants sur l'iPhone, pas dans le navigateur.
- Caméra du scan : fond uni. Réalité augmentée, vibrations, laser, boussole, photos : absents.
- Clavier : un simple rectangle gris de la bonne hauteur.
- Achats, connexion Apple ou Google, lecture d'un plan papier, compte en ligne : non branchés.
- Aperçus du dossier PDF : parfois remplacés par le sommaire dessiné. Le PDF, lui, est le vrai (`t.fichiers`).
- Image du plan : fichier vide (la capture d'écran est native).
