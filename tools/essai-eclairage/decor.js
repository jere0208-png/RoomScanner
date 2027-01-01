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
  // Une ambiance accorde toute la pièce.
  styles: { elec: false, faire: async (t, p) => {
    await t.toucher('3D', 2500); await t.toucher('Décorer', 2500); await t.toucher('Style', 1500); await p('0-avant');
    for (const n of ['Scandinave', 'Nature', 'Douceur', 'Terre cuite', 'Bord de mer', 'Minéral', 'Chic']) { await t.toucher('Style : ' + n, 1800); await p('style-' + n.replace(/ /g, '-')); }
    await t.toucher('Meubles', 1500); await p('meubles');
    await t.toucher('Style', 1200); await t.toucher('Style : D’origine', 1800); await p('z-origine');
  } },
  visite: { elec: false, faire: async (t, p) => {
    await t.page.evaluate(() => { const s = window.essai.scan.getState(); s.appliquerAmbiance(s.rooms.map((r) => r.id), 'sauge', 'chene'); });
    await t.toucher('3D', 2500); await p('maquette'); await t.toucher('Visiter', 6000); await p('visite');
  } },
  // Le deux-pièces tel que scanné : où l'on arrive, avec une lampe choisie qui pend.
  arrivee: { scan: 't2', elec: false, faire: async (t, p) => {
    await t.scanner();
    await t.page.evaluate(() => { const s = window.essai.scan.getState(); const r = s.rooms.find((x) => x.name === 'Salon') || s.rooms[0]; window.essai.scan.setState({ ceiling: [{ id: 'lampe', kind: 'dcl', roomId: r.id, at: { x: 2.94, z: 2.7 }, luminaire: { modele: 'abat-jour' } }] }); });
    await t.attendre(800); await t.toucher('Continuer avec ce plan', 3000); await p('plan'); await t.toucher('3D', 2500); await t.toucher('Visiter', 6000); await p('visite');
  } },
};
(async () => {
  let rates = 0; fs.mkdirSync(sortie, { recursive: true });
  for (const [nom, { elec, faire, scan }] of Object.entries(PARCOURS).filter(([n]) => !process.env.SEULS || process.env.SEULS.split(',').includes(n))) {
    let t; const p = async (n) => { await t.photo(n); console.log(`\n== ${theme} ${t0} ${nom} ${n}`); for (const x of new Set([...(await t.page.evaluate(mesurer)), ...(await commeIphone(t.page))])) console.log('   ' + x); console.log((await t.lire()).split('\n').map((l) => '      ' + l).join('\n')); };
    try {
      t = await ouvrir({ sortie: `${sortie}/${nom}`, taille: { width, height }, theme, nettete: 2, ...(scan ? { scan } : { exemple: true }), elec, pro: true, ...(gros ? { gros: Number(gros) } : {}) });
      await faire(t, p);
    } catch (x) { rates++; console.log(`\n== ${nom} RATÉ : ${String(x).split('\n')[0]}`); if (t) { await t.photo('rate-' + nom).catch(() => {}); console.log(await t.lire().catch(() => '')); } } finally { if (t) await t.fermer().catch(() => {}); }
  }
  console.log(`\n${rates} raté(s)`);
})();
