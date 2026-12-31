// ESSAI SEULEMENT, jamais fusionné : les plus longues astuces de l'app, comptées en lignes à 375 points.
const { ouvrir } = require('../essai-web/iphone');
const P = [
  ['AVANT Le scan demande un iPhone Pro (capteur LiDAR) : dessinez le plan avec vos mesures.'], ['Sans capteur LiDAR ici : dessinez votre plan.'],
  ['AVANT 3 pièces : 42,10 m². Pour les nommer, touchez la coche bleue, puis une pièce.'], ['12 pièces : 142,10 m². Pour les nommer : la coche, puis une pièce.'],
  ['AVANT Pièce tracée : 12,00 m². Touchez la coche, puis la pièce pour la nommer.'], ['Pièce tracée : 112,00 m². Pour la nommer : la coche, puis la pièce.'],
  ['AVANT Vous êtes dans « Maison des Tilleuls — version 2 ». « Maison des Tilleuls » n’a pas bougé.'], ['Vous êtes dans « Maison des Tilleuls — version 2 ». L’original n’a pas bougé.'],
  ['AVANT 24 murs ont reçu une nature devinée — touchez-en un pour corriger.', 'Annuler'], ['Nature devinée sur 24 murs. Pour corriger : touchez-en un.', 'Annuler'],
  ['Plus rien à corriger. Une alimentation reste à prévoir : voir le contrôle.'], ['Une version plus récente était en ligne. Vos retouches sont à côté.'],
  ['Ce scan a remesuré les murs que vous aviez corrigés. Vérifiez-les.'], ['Sur la vue 3D, touchez cet interrupteur : ce qu’il commande s’allume.'],
  ['Pièce posée à côté du plan. En Édition : touchez, puis glissez.'], ['Rien à deviner : épaisseurs inconnues, ou natures déjà choisies.'],
  ['Plus de place sur ce mur : déplacez ou réduisez une ouverture.'], ['Pas de copie : votre offre ne permet pas un plan de plus.'],
  ['Recoin fermé sans porte : compté comme une gaine, en noir.', 'C’est un placard'], ['Étage d’avant remplacé. 182 appareils posés.', 'Annuler'], ['Plan d’avant à la corbeille. 182 appareils posés.', 'Annuler'],
  ['Choisissez votre messagerie, et envoyez le fichier à support@exemple-echoplan.fr.'], ['Canapé d’angle ne rentre pas : la chambre 2 n\'offre que 2,10 × 3,05 m.'],
];
(async () => { for (const gros of [1, 1.6]) {
  const t = await ouvrir({ sortie: 'sortie/phrases', taille: { width: 375, height: 667 }, nettete: 2, gros, exemple: true, pro: true });
  try { await t.toucher('2D', 1500);
    for (const [brut, action] of P) { const texte = brut.replace(/^AVANT /, '');
      const r = await t.page.evaluate(async ([texte, action]) => { const a = window.essai.astuce; a.setState({ courante: null, file: [] }); await new Promise((q) => setTimeout(q, 350)); a.getState().poser({ texte, icone: 'rooms', ...(action ? { action: { label: action, faire() {} } } : {}) }); await new Promise((q) => setTimeout(q, 700));
        const net = (x) => x.replace(/\u00a0/g, ' '); const e = [...document.querySelectorAll('div,span')].filter((x) => [...x.childNodes].some((c) => c.nodeType === 3) && net(x.textContent) === net(texte)).at(-1); if (!e) return null;
        const g = document.createRange(); g.selectNodeContents(e); return new Set([...g.getClientRects()].map((q) => Math.round(q.top))).size; }, [texte, action]);
      console.log(`== phrase x${gros} ${r} ligne(s) : ${brut}${action ? ` [${action}]` : ''}`); }
    await t.photo('derniere'); } finally { await t.fermer(); } } })();
