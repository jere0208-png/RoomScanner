// ESSAI SEULEMENT, jamais fusionné : les lampes pour tous, au banc.
const { ouvrir } = require('../essai-web/iphone'); const { mesurer } = require('../essai-web/controle-design'); const { commeIphone } = require('../essai-web/comme-iphone');
const fs = require('fs');
const [, , sortie, theme, t0, gros] = process.argv; const [width, height] = t0.split('x').map(Number);
const appeler = (t, nom, ...args) => t.page.evaluate(([n, a]) => {
  const svg = document.querySelector('#app *'); let e = svg, r; while (e && !(r = e[Object.keys(e).find((k) => k.startsWith('__reactFiber$'))])) e = e.firstElementChild;
  while (r.return) r = r.return; const pile = [r.stateNode.current]; let trouve;
  while (pile.length) { const f = pile.pop(); if (f.memoizedProps && typeof f.memoizedProps[n] === 'function') { trouve = f.memoizedProps[n]; break; } if (f.sibling) pile.push(f.sibling); if (f.child) pile.push(f.child); }
  if (!trouve) throw new Error('pas de « ' + n + ' » à l’écran'); trouve(...a); }, [nom, args]);
const derouler = (t) => t.page.evaluate(() => { const l = [...document.querySelectorAll('#app *, body > div *')].filter((e) => e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.getBoundingClientRect().height > 60).pop(); if (l) l.scrollTop += l.clientHeight * 0.85; }).then(() => t.attendre(500));

const PARCOURS = {
  // Le grand public : « Décorer », une belle lampe dans le salon, et le retour.
  decorer: { elec: false, faire: async (t, p) => {
    await p('plan'); await t.toucher('3D', 2500); await p('maquette');
    await t.toucher('Décorer', 2500); await p('decorer');
    await t.toucher('Lampes', 3500); await p('idees');
    await t.toucher((await t.lire()).includes('Remplacer les lampes') ? 'Remplacer les lampes' : 'Poser ces lampes', 3500); await p('retour');
    await t.toucher('Murs', 1200); await p('retour-murs');
  } },
  // La lampe se touche sur le plan : modèle, centrer, retirer.
  toucher: { elec: false, faire: async (t, p) => {
    await t.toucher('2D', 1200);
    const id = await t.page.evaluate(() => window.essai.scan.getState().ceiling.find((c) => c.kind === 'dcl').id);
    await appeler(t, 'onSelectCeiling', id); await t.attendre(1200); await p('lampe');
    await t.toucher('Modèle', 2600); await p('modele');
  } },
  visite: { elec: false, faire: async (t, p) => { await t.page.evaluate(() => window.essai.scan.setState({})); await t.toucher('3D', 2000); await t.toucher('Visiter', 5000); await p('visite'); } },
  // L'électricien : ses symboles, et le nom du modèle devant le point DCL.
  electricien: { elec: true, faire: async (t, p) => {
    await t.toucher('2D', 1200); await p('plan');
    await t.toucher('Édition', 1000);
    const id = await t.page.evaluate(() => window.essai.scan.getState().ceiling.find((c) => c.kind === 'dcl').id);
    await appeler(t, 'onSelectCeiling', id); await t.attendre(1200); await p('barre');
  } },
};
(async () => {
  let rates = 0; fs.mkdirSync(sortie, { recursive: true });
  for (const [nom, { elec, faire }] of Object.entries(PARCOURS)) {
    let t; const p = async (n) => { await t.photo(n); console.log(`\n== ${theme} ${t0} ${nom} ${n}`); for (const x of new Set([...(await t.page.evaluate(mesurer)), ...(await commeIphone(t.page))])) console.log('   ' + x); console.log((await t.lire()).split('\n').map((l) => '      ' + l).join('\n')); };
    try {
      t = await ouvrir({ sortie: `${sortie}/${nom}`, taille: { width, height }, theme, nettete: 2, exemple: true, elec, pro: true, ...(gros ? { gros: Number(gros) } : {}) });
      await faire(t, p);
    } catch (x) { rates++; console.log(`\n== ${nom} RATÉ : ${String(x).split('\n')[0]}`); if (t) { await t.photo('rate-' + nom).catch(() => {}); console.log(await t.lire().catch(() => '')); } } finally { if (t) await t.fermer().catch(() => {}); }
  }
  console.log(`\n${rates} raté(s)`);
})();
