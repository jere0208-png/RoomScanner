# Verdict : REFUSÉ

Aucun fichier du dépôt n'est modifié. Les valeurs « → » sont calculées sur image et code, **pas essayées** : à revoir en image après correction.

Images :
- `C/` = `/tmp/claude-0/s/439721385326/scratchpad/t5/ctl/` (dossiers `390`, `375`, `sombre`)
- `D/` = `/tmp/claude-0/s/439721385326/scratchpad/t5/design3/img/`

Code : chemins sous `/home/user/wt/elec/src/`. **B** = bloquant, **G** = gênant.

**À faire d'abord, car cela touche le plus d'écrans : `Sheet.tsx`, puis `StripBar.tsx`, puis `DecorSheet.tsx`.**

---

## 1. Défauts confirmés, par fichier

### `components/Sheet.tsx` (toutes les fenêtres de choix et de saisie)
- **B – sous-titre sous la croix.** La 2e ligne entre de 2 pt sous la croix (x 336-372, bas y 361). `D/sel/03`, `menu/04`, `elev/04`, `piece2/03`, `piece2/05`, `murs/01`, `murs/04`. → l.939 `title` et l.940 `subtitle` : ajouter `paddingRight: 48`, et raccourcir les phrases (voir `ResultScreen`).
- **B – titre et contenu défilent sous la croix.** `D/menu/02-options-bas` (« à imprimer. » est dessous). l.535-552 : la croix est fixe, l'en-tête est dans la ScrollView. → prop `entete` rendue avant la ScrollView, employée par `ActionSheet` (l.639-643).
- **B – aides coupées** par `numberOfLines={1}` (l.708). Garder la règle « une ligne », raccourcir les phrases (voir `natureMurs.ts` et `ResultScreen`).
- **G – ligne à dessin (`node`, l.681).** « Ligne de spots » : titre à x=68 contre 82 pour les lignes voisines, hauteur 44 contre 59. `D/elev/04`. → envelopper `a.node` dans une boîte de 48 de large, centrée, et `minHeight: 59` sur ces lignes.
- **G – sept tailles pour les titres de fenêtre.** → 18/600/-0,3 partout, à x=18 :

| Fichier | Ligne | Aujourd'hui |
|---|---|---|
| `components/CalquesSheet.tsx` | 213 | 20/800, à x=22 |
| `components/MurNeufSheet.tsx` | 349 | 20/700 |
| `components/DiagnosticSheet.tsx` | 420 | 20/800 |
| `components/DecorSheet.tsx` | 1121 | 24/800 |
| `screens/result/styles.ts` | 1134 | 17/600 |

### `components/StripBar.tsx` et `screens/result/styles.ts` (mur, fenêtre, pièce, Mesurer)
- **B – croix hors modèle.** 26×26, à 9 pt du texte. `D/sel/01`, `C/390/maquette--Mesurer`. → `StripBar.tsx` l.381-397 : `CroixFermer` (36). `styles.ts` l.499 `gap: 9 → 12`, et l.463 `bandeauFermer` à retirer.
- **B – flèche « › » trop haute.** Centre y 761 contre 776 pour les ronds ; elle mord le bouton. `D/sel/01`, `D/g-sel/01`. → l.360-365 : `top: 22`, `width: 28`, `height: 28`, `borderRadius: 14`.
- **G – bandeau Mesurer.** Un filet sans rien dessous et un vide en bas. → l.468 : ne rendre `RangeeDActions` que si `actions.length > 0`.
- **G à 200 %.** Consigne et note du mur coupées (`D/g-plan/05`, `D/g-sel/01`). → l.460 : enlever `numberOfLines` quand `agrandi`.

### `screens/ResultScreen.tsx`
- **B – mot coupé « Bas de fen… »**, fenêtre choisie. → l.7133 : ajouter `mot: 'Allège'`.
- **B – sous-titres à réduire à une ligne :**

| Ligne | Nouveau sous-titre |
|---|---|
| 3500 | supprimer « Ce qu'on peut faire de cette pièce. » (n'apprend rien) |
| 3581 | « Ce que la pièce a déjà reste en place. » |
| 3871 | « La cloison reste dessinée. » |
| 4041 | « Cote intérieure : le bout de gauche reste. » / « Cote à l'axe : le bout de gauche reste. » |
| 4955 | « Un seul dossier, un onglet par niveau. » |
| 7489 | « Devinée : touchez la bonne pour confirmer. » / « Change le dessin du plan et du PDF. » |
| 7573 | « Les murs qui le tiennent suivent. » |

- **B – aides coupées.** → l.3575 « Mêmes appareils, mêmes orientations. » ; l.3618 « Les murs et les meubles restent. » ; l.7513 « Le mur redevient noir. » ; l.7526 « D'après l'épaisseur. Vos choix restent. »
- **G – note du mur**, mot seul « d'épaisseur ». → l.7360 : `… · 14 cm`.
- **G – titre du plan à 375 en mode électricité.** Le banc montre « exe… ». L'iPhone réduit le texte, mais le calcul tombe juste à la limite de 0,85. → l.5240 `minimumFontScale={0.75}`.
- **G – menu.** l.5110 « Dupliquer pour essayer une autre / version » → « Dupliquer le plan ».

### `components/ControlePastille.tsx`
- **G – badge « 1 »** à 3 pt de la capsule Partager (276-293 contre 296). `C/375/bilan--Voir_en_3D`. → l.179 `right: -5 → 0`.

### `geometry/natureMurs.ts` l.47-49 (**B**, 3 aides coupées, `D/sel/03`)
- « Béton, parpaing, brique, pierre » ; « Placo sur ossature » ; « Isolant contre un mur ». Le dessin à gauche montre déjà la trame.

### `components/DecorSheet.tsx`
- **B – pastille « Cette pièce » / « Tout le logement »** à 1,5 pt des couleurs et des ambiances ; titre de section à 3,2 pt. `C/390/accueil--Décorer` et `--Ambiance`. → l.1239 `ligneTitre` : `marginTop: 12, marginBottom: 10`. Dans cette ligne, `section` sans marges (l.1240). l.1252 `portee.marginTop: 0`.
- **B – tuile « Sol » décalée.** « Selon la / pièce » prend deux lignes et remonte le rond de 6 pt (489 contre 495). Même mot sur deux lignes sous la première couleur. → `ui/habillage.ts` l.35 : `nom: 'D'origine'`.
- **G – alignements.** Titre à x=20, contenu à 18 → l.1119 `paddingLeft: 0`. Centre du titre 109, ronds 103 → à recaler avec la nouvelle taille.
- **G à 200 %.** « LES MURS : … » et « Appartement exem… » coupés, « Cette pièce » remplit sa pastille de 30. `D/g-plan/06`. → `maxFontSizeMultiplier={PLAFOND_BARRE}` sur `section`, `porteeTexte`, `sousTitre`.

### `components/RoomBar.tsx`
- **G – mesures sur deux lignes**, avec un « · » pendu au bout. → l.163 : retirer `· H 2,50 m` (déjà dans la fiche ; le bouton Hauteur est à côté).

### `screens/result/ElecSheet.tsx`
- **B – phrase sous la croix** (8 pt), trois lignes, mot seul « cote. ». → l.129-132 : « Puis touchez le mur qui le reçoit. » avec `titreSousCroix`.

### `screens/result/ResultToolbar.tsx`
- **B** l.347 → « Choisissez, puis touchez la pièce. »
- **B** l.358 (lu dans le code, fenêtre non ouverte) → « Ils se répartissent tout seuls. »
- **G** l.627 : apostrophe droite « n'est » → « Rien n'est supprimé. » avec apostrophe courbe.
- **G** l.635 et 637 : mots seuls « bleu » et « édition. » → « Portes en ambre, fenêtres en bleu » ; « P1, F1, B1…, comme dans le PDF ».

### `components/WallElevation.tsx` (Face au mur)
- **B – sous-titre coupé** « Côté Chambre · 3,53 × 2,50 … ». → l.1363 : garder `Côté ${roomName}` seul ; les cotes sont sur le dessin.
- **G – flèches noires** parmi des icônes bleues. → l.2623 `fill={c.blue}`.
- **B à 200 %.** « Fac… », « Côté S… » ; les noms du bas se touchent (« RépéterAutre faceAutre mur ») ; « cm » recouvre le chiffre ; les noms sur le dessin se chevauchent. `D/g-sel/02`. → `maxFontSizeMultiplier={PLAFOND_BARRE}` (1,2) sur l.1359, 1362, 2821, les champs et « Enregistrer ».

### `components/MurNeufSheet.tsx` (Couper la pièce, Nouveau mur)
- **B – six épaisseurs sur une ligne.** « Doublage » et « Mur épais » à 2 pt du bord, « Mur ancien » sur deux lignes, texte de 10,5. → l.388 `epaisseurs: { flexWrap: 'wrap', gap: 8 }`, et sur ces cases `flexBasis: '30%', flexGrow: 1` ; l.389 `fontSize: 13`.

### `components/ObjectBar.tsx`
- **G** l.423 : rond « Couleur du meuble » 24×24, à 9 pt du nom → 28×28, écart 12.

### `components/AstuceHote.tsx`
- **G** l.234 : croix nue 16×16 → croix commune, 28 vus au minimum.

### `screens/NotificationsScreen.tsx`
- **B – texte de la carte coupé** (« des astuces pour … »). → l.516 : montrer un résumé court (champ `resume` dans `data/nouveautes.ts` l.21 : « Nouveautés, astuces et annonces. »).
- **B à 200 %.** « Tout lire » recouvre le titre de 27,6 pt, « Bienven… » coupé. `D/g-accueil/02`. → l.207 `maxFontSizeMultiplier={1.2}` ; l.511 `numberOfLines={2}`. Et `components/EnTetePage.tsx` l.42 : `1.6 → 1.3`.
- **G** l.207 : « Tout lire » 58×19 → `minHeight: 28`.
- **G** l.596 : détail à 24, ronds à 20 → `paddingHorizontal: 20`.

### `screens/result/FurnitureSheet.tsx` et `styles.ts`
- **B à 200 %.** « Ajouter un m… » coupé, et boîte du titre sous la croix (32 pt). `D/g-plan/07`. → l.668 `maxFontSizeMultiplier={1.3}` et `numberOfLines={2}`.
- **G – alignement à droite.** Grille à 337, champ à 342, croix à 344. → `styles.ts` l.1242 : largeur calculée `(largeur − 16) / 3` au lieu de `31%`, et croix à 20 du bord.

### `screens/SignInScreen.tsx`
- **B sur iPhone SE** (vraies marges, e-mail ouvert) : 0 pt entre l'accroche et « Continuer avec Apple », 0 pt entre « Recevoir un code » et « Découvrir sans compte », phrase du bas collée. `D/se-premier/02-mail`. → sous 700 de haut, formulaire ouvert : cacher l'accroche (l.382) et la phrase du bas (l.350), l.369 `marginTop: 36 → 8`, et `gap: 12` sur `colonne` (l.361).

### `components/PremierLancement.tsx`
- **G – « Passer » touche la boîte du titre à 375** (0 pt). → l.176 `paddingTop: 12`.
- **G – marges.** Cartes à 25, page à 20 → l.176 `paddingHorizontal: 0`.
- **G – ombre coupée net.** → mettre l'ombre sur une vue autour, sans `overflow: 'hidden'` (l.200).

### `screens/ScanScreen.tsx`
- **B à 375.** Compteurs collés à la croix et à la torche (0 pt ; 6 pt à 390). `C/375/scan--Allumer_la_torche`. → `stat.paddingHorizontal: 9 → 6`, soit 11 pt à 375 et 18 à 390.
- **G – bas à 22, haut à 16.** → `bottomHud` : `left: 16, right: 16`.
- **G – pause.** « Terminer » deux fois, reprise deux fois, mot seul « continuer. ». `D/alertes/02`. → l.482 : cacher la barre du bas quand `paused`. l.540 : « Visez un mur déjà relevé, l'iPhone s'y recale. »

### `components/Exploration.tsx` (visite)
- **B en sombre.** Nom de la pièce en cours presque noir sur bleu. `C/sombre/maquette--Visiter`. → l.1444 `pieceTexteIci: { color: '#FFFFFF' }`.
- **G** l.1363 : consigne sur deux lignes → « Gauche : marcher · droite : regarder ».

### `screens/result/PlanViergePage.tsx` et `ResultScreen.tsx` (page Dessiner)
- **B – bouton retour hors modèle.** 38 pt à x=12, y=58, contre 40 à x=20 ailleurs. `C/390/dessiner`. → `EnTetePage` quand `planVierge`.
- **B à 200 %.** Le retour touche « Plan vierge » ; « Cha… », « Déga… » et les cotes sont coupés. `D/g-dessin/01`. → `PLAFOND_BARRE` sur les tuiles (`components/RoomChoice.tsx` l.126-160) et 1,3 sur le titre (l.41).

### `components/TraceMursBar.tsx`
- **G – à 375, « Tracer des / murs »** ; 28 pt de vide sous le titre. Les deux boutons cachés gardent leur place. → l.125 : ne les rendre qu'à partir de `coins >= 1`.

### `screens/CameraScreen.tsx`
- **G** l.67 : retour 38 à x=24 → `EnTetePage`.
- **G** l.80-99 : apostrophes droites et trois paragraphes → garder « Le scan se fait avec la caméra. Aucune image n'est envoyée. », puis, si refusé, « Autorisez-la dans les Réglages. ». Supprimer « Passez de pièce en pièce… ».

### `screens/result/ExportSheet.tsx`
- **G – mots seuls.** → l.140 « À envoyer ou à imprimer. » ; l.141 « Gratuite, avec le logo EchoPlan. » seulement si le badge ne le dit plus, sinon « Avec le logo EchoPlan. » ; l.113 « Pour Excel ou Numbers. » ; l.257 « 3D, DXF, tableau ».

### `screens/PaywallScreen.tsx`
- **G** l.367 : mot seul « voulez. », et répète « Résiliable à tout moment. » → ne rien afficher en mensuel.
- **G** l.396 : « sans limite. » seul → « Scanner, mesurer, meubler, visiter : gratuits. »
- **G** l.443, 474, 502, 513 : liens de 16 pt de haut → `paddingVertical: 6` ; l.708 `gap: 8 → 12`.

### `screens/ProfilScreen.tsx`
- **G** l.287 → « Débloqué par code » ; l.423 → « En tête de vos dossiers. »
- **B à 200 %.** « Gratui / t » et « Le Pro ajoute… » coupés. `D/g-accueil/03`. → passer « Voir l'offre » sous le texte quand le texte est agrandi.

### Petites retouches (toutes **G**)
- `components/BilanDuReleve.tsx` l.559 : sur SE, la ligne batterie est coupée en bas (`D/se-*`) → la cacher sous 700 de haut.
- `components/ChoixOuverture.tsx` l.187 : deux lignes contre une → « …, bas à 95 ».
- `screens/result/FichePieceSheet.tsx` : l.109 « Pour le chauffage » ; l.94 « Hors moins de 1,80 m » ; l.138 supprimer la phrase sur le nord.
- `screens/ConfidentialiteScreen.tsx` : l.34 « Vos photos restent sur votre appareil » ; l.44, 47 et 68, espace insécable dans « EchoPlan ».
- `components/DiagnosticSheet.tsx` l.270-274 : cacher un filtre à zéro, et toute la rangée s'il n'y a qu'une sorte.
- « Poser une question » à 200 % : titre à 1,3 pt de la croix (`D/g-accueil/05`) → `components/SupportSheet.tsx`, `paddingRight: 48` et plafond 1,3.
- « Afficher » à 200 % : « Grille, repères, notes, p… » coupé (`D/g-plan/04`) → plafond 1,2.
- `screens/ExportScreen.tsx` à 200 % : le titre du dossier est coupé en hauteur, « 1 · Page d… » (`D/g-pdf/01`) → `minHeight` au lieu d'une hauteur fixe, plafond 1,2 sur la légende.
- Abonnement à 200 % : « 2 mois offerts » touche le bord de sa pastille (`D/g-abo/01`) → plafond 1,2.

---

## 2. Épure

### (a) Sans risque, tout de suite
1. **Décorer** : « LES MURS : D'ORIGINE » répète la tuile et la couleur cochée → « Couleur des murs ». Retirer le badge de l'ambiance sur l'image (l.843) et les phrases l.936, 969 et 1002. « Une ambiance, en un appui » → « Ambiances ».
2. **Dessiner** : la même consigne est dite trois fois. Garder le bouton seul, puis « Ou partez d'une pièce toute faite » au-dessus des tuiles.
3. **Tracer** : « Tirez un mur du doigt » (centre) double la consigne du bas. N'en garder qu'une.
4. **Plan PDF** : le nombre de feuilles est dit trois fois. Garder le résumé et le bouton.
5. **Face au mur** : « Hauteur type 25 cm » + « Type · 25 » + le champ → retirer la ligne l.2515 quand la hauteur est bonne.
6. **Notifications** : retirer l'étiquette « Information ».
7. **Afficher, autres repères** : ne pas montrer Notes et Photos quand il n'y en a pas ; retirer le titre « Repères », seul de sa sorte.
8. **Tableau existant** : retirer la phrase l.529, qui répète les réglages juste à côté.
9. **Couper la pièce** : retirer la phrase l.572-574.

### (b) À demander au patron
1. Annuler et refaire gris : les cacher tant qu'il n'y a rien à défaire ?
2. « Exporter ou imprimer » dans « … » alors que Partager est juste à côté ?
3. Croix rouge pour retirer un meuble : elle ressemble à « fermer ». Il l'a demandée pour le mur ; et pour le meuble ?
4. Accueil : tuiles à 12 du bord, titre et bas à 20 (c'est son modèle).
5. « Terminer » deux fois quand plusieurs meubles sont choisis.
6. « Annuler » et la croix ensemble dans les fenêtres de saisie.
7. Bilan : note, étoiles et « Excellent » disent la même chose.
8. Afficher, autres repères : le bouton « Valider » (les bascules n'agissent qu'après lui, donc **ne pas** le retirer d'office).
9. Une seule carte pour les lignes du Profil ?

---

## 3. Écrans vus et non vus

**Vus, image par image :**
- 390 clair : les 44 images.
- 375 : 39 sur 43. Non ouvertes : Continuer sur le plan, Tout marquer comme lu, Aimant, Famille Cuisine.
- Sombre : 28 sur 36. Pas de faute propre au sombre, sauf le nom de pièce de la visite.
- 200 % : les 17 images (accueil, notifications, profil, plans, question, plan, export, menu, afficher, mesurer, décorer, meubler, mur, face au mur, dessiner, PDF, abonnement).
- iPhone SE avec ses vraies marges : premier lancement, connexion, scan, bilan.
- Hors outil : mur, fenêtre, prise, meuble et ses cotes, plusieurs meubles, pièce, fiche de pièce, face au mur, tableau, menus du plan, PDF, abonnement, contrôle, caméra refusée, pause.

**Non vus :**
- porte choisie et point lumineux choisi (impossibles à toucher au banc)
- alerte « Arrêter le scan »
- « Combien de spots ? »
- « Normes auto » (l'essai a échoué)
- menu et retrait d'un plan dans Mes plans
- « Remplacer » un meuble, écrire une note
- édition et face au mur sur SE

---

## 4. L'outil `tools/essai-web/controle-design.js`

**Faux signalements :**
- **Textes « … » dont le code porte `adjustsFontSizeToFit`** : le web ne réduit pas le texte, l'iPhone si. À écarter : « Ambian… » (Décorer à 375), « fenêtr… » et « Réalité augment… » (bilan à 375), « Appartement exem… » à 390.
- Icônes absentes de « Voir en 3D » et « Sur la table » : elles sont dans le code (`BilanDuReleve.tsx` l.514 et 531), sans doute couvertes par le fond dégradé au banc seulement. **À vérifier sur iPhone.**
- Cinquième pièce coupée dans la visite : voulue (la moitié montre que la liste défile).
- `Switch` 40×20 ; « Grille, repères… » à 4 pt ; titre du plan 224×26 ; « cm » à 0 pt de son champ ; « Appartement exemple / Options » à 0 pt ; « Meuble haut 40 ».

**À affiner :**
1. À 375×667, employer les marges 20/0 d'un SE, pas 59/34.
2. Appliquer la réduction de `adjustsFontSizeToFit`, ou ne pas signaler ces textes.
3. Faire défiler les fenêtres : ce qui passe sous la croix lui échappe.
4. Ajouter une option « gros texte ».
5. Comparer les hauteurs de centre (flèche et ronds, titre et ronds) et les bords gauche et droit.
6. Visiter la 3D : `SANS_SUITE` l'exclut, et « maquette » ouvre la 2D.
7. Départ « mur » : il touche le lit. Le départ « meuble » manque.
8. Ne pas noter « suivi » un essai qui a échoué.
9. Signaler deux boutons de même nom sur un écran (« Terminer » en pause).
