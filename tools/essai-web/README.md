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

**Options** : `exemple` (ouvre l'appartement exemple), `vierge` (toute première ouverture), `elec` (mode électricité), `pro` (abonné), `theme: 'dark'`, `taille: { width: 375, height: 667 }` (l'iPhone SE, avec ses vraies marges), `gros: 2` (textes à 200 %, plafonds respectés), `nettete: 2`, `scan: 't2' | 'studio' | 'l' | 'absent' | 'refus' | 'echec'`.

**Gestes** : `toucher(nom)`, `taper(x,y)`, `appuiLong(x,y)`, `glisser(x1,y1,x2,y2)`, `pincer(x,y,de,a,ms,pouceFixe)`, `ecrire(champ,texte)`, `scanner()` (relevé simulé complet). **Regarder** : `photo(nom)`, `lire()`, `etat('scan' | 'compte' | 'usage', s => …)`, `fichiers(dossier)` (ce qui est parti au partage), `page` (la page Playwright).

L'app se rebâtit seule quand les sources changent. Internet est coupé et l'adresse du serveur vidée : aucun essai ne touche les vrais comptes.

## Le contrôle de design

`node tools/essai-web/controle-design.js --sortie /dossier [--taille 375x667] [--theme dark] [--gros 2] [--depart mur,meuble] [--max 90]` : touche chaque bouton, photographie et mesure chaque écran (distances, textes coupés, hauteurs, bords, doublons), puis le mesure encore défilé. Rend 1 si un chemin est « essai raté » ou si l'app tombe en panne ; les défauts de design, eux, se lisent et se jugent sur l'image.

## Écarts connus avec l'iPhone — ne pas les signaler

- 3D et visite : WebGL, pas SceneKit. Le jour de la visite est le vrai calcul de l'iPhone (`RoomScanJour.m`, compilé par `jour.js` ; il faut `cc` ou `clang`), relu par `doublures/rendu-visite.js` ; les matières des meubles, le liseré et le verre sont approchés. Fluidité : injugeable ici.
- Police voisine de celle d'Apple : largeurs différentes de 2 à 3 %. Un texte coupé d'un cheveu se revérifie.
- Avant d'accuser un bouton ou un élément du plan qui « ne répond pas », refaire l'essai avec `appuiLong(x, y, 150)`.
- Une rangée ancrée à droite et trop large déborde à droite au banc, à gauche sur l'iPhone, et `onLayout` n'y voit pas sa vraie largeur.
- Un meuble tiré du catalogue juste après son ouverture reste figé en l'air : `Keyboard.dismiss()` retire la main au doigt. Toucher d'abord une famille, ou neutraliser `blur`.
- Abonnement : le prix s'affiche « EchoP », car deux dessins SVG de la page portent le même identifiant (sur l'iPhone, chaque dessin garde les siens).
- La barre du bas peut manquer en 3D juste après « Meubler ».
- Caméra du scan : fond uni. Réalité augmentée, vibrations, laser, boussole, photos : absents.
- Clavier : un simple rectangle gris de la bonne hauteur.
- Achats, connexion Apple ou Google, lecture d'un plan papier, compte en ligne : non branchés.
- Aperçus du dossier PDF : parfois remplacés par le sommaire dessiné. Le PDF, lui, est le vrai (`t.fichiers`).
- Image du plan : fichier vide (la capture d'écran est native).
