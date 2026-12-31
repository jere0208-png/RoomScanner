// ESSAI SEULEMENT, jamais fusionné : les idées d'éclairage au banc.
const { ouvrir } = require('../essai-web/iphone'); const { mesurer } = require('../essai-web/controle-design'); const { commeIphone } = require('../essai-web/comme-iphone');
const fs = require('fs');
const [, , sortie, theme, t0, gros] = process.argv; const [width, height] = t0.split('x').map(Number);
const appeler = (t, nom, ...args) => t.page.evaluate(([n, a]) => {
  const svg = document.querySelector('#app *'); let e = svg, r; while (e && !(r = e[Object.keys(e).find((k) => k.startsWith('__reactFiber$'))])) e = e.firstElementChild;
  while (r.return) r = r.return; const pile = [r.stateNode.current]; let trouve;
  while (pile.length) { const f = pile.pop(); if (f.memoizedProps && typeof f.memoizedProps[n] === 'function') { trouve = f.memoizedProps[n]; break; } if (f.sibling) pile.push(f.sibling); if (f.child) pile.push(f.child); }
  if (!trouve) throw new Error('pas de « ' + n + ' » à l’écran'); trouve(...a); }, [nom, args]);
const derouler = (t) => t.page.evaluate(() => { const l = [...document.querySelectorAll('#app *, body > div *')].filter((e) => e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.getBoundingClientRect().height > 60).pop(); if (l) l.scrollTop += l.clientHeight * 0.85; }).then(() => t.attendre(500));
/** Ouvre les idées d'une pièce, par le vrai chemin : Édition, Plafond, Idées, puis la pièce. */
const ouvrirPiece = async (t, p, motif, premier) => {
  await t.toucher('2D', 1200); await t.toucher('Édition', 1000); await t.toucher('Plafond', 1200); if (premier) await p('menu-plafond');
  await t.toucher('Idées d’éclairage', 1200); if (premier) await p('toucher-la-piece');
  const at = await t.page.evaluate((m) => { const s = window.essai.scan.getState(); const r = s.rooms.find((x) => new RegExp(m, 'i').test(x.name)); if (!r) return s.rooms.map((x) => x.name).join(); const w = s.walls.filter((x) => (r.wallIds || []).includes(x.id)); const q = w.flatMap((x) => [x.a, x.b]); return { x: q.reduce((k, a) => k + a.x, 0) / q.length, z: q.reduce((k, a) => k + a.z, 0) / q.length }; }, motif);
  if (typeof at === 'string') throw new Error('pièces : ' + at);
  await appeler(t, 'onPlaceAt', at); await t.attendre(2600);
};
const PIECES = { sejour: 's[ée]jour|salon', cuisine: 'cuisine', chambre: 'chambre', eau: 'bain|douche|eau' };
(async () => {
  let rates = 0; fs.mkdirSync(sortie, { recursive: true });
  for (const [nom, motif] of Object.entries(PIECES)) {
    let t; const p = async (n) => { await t.photo(n); console.log(`\n== ${theme} ${t0} ${nom} ${n}`); for (const x of new Set([...(await t.page.evaluate(mesurer)), ...(await commeIphone(t.page))])) console.log('   ' + x); console.log((await t.lire()).split('\n').map((l) => '      ' + l).join('\n')); };
    try {
      t = await ouvrir({ sortie: `${sortie}/${nom}`, taille: { width, height }, theme, nettete: 2, exemple: true, elec: true, pro: true, ...(gros ? { gros: Number(gros) } : {}) });
      if (nom === 'cuisine') { await t.page.evaluate((x) => window.essai.scan.setState(x), JSON.parse(fs.readFileSync(__dirname + '/cuisine.json', 'utf8'))); await t.attendre(1500); }
      await ouvrirPiece(t, p, motif, nom === 'sejour');
      await p('idees');
      await derouler(t); await p('idees-suite');
      const autres = await t.page.evaluate(() => [...document.querySelectorAll('[role=button]')].filter((e) => { const r = e.getBoundingClientRect(); return r.height > 120 && r.top > innerHeight * 0.45 && r.bottom < innerHeight * 0.9; }).map((e) => e.getAttribute('aria-label')));
      if (autres[1]) { await t.toucher(autres[1], 1800); await p('autre-idee'); }
      await t.toucher('Voir d’en haut', 900); await p('en-plan'); await t.toucher('Voir en 3D', 1500);
      await t.toucher('Style naturel', 1800); await p('style-naturel');
      await t.toucher('Style industriel', 1800); await p('style-industriel');
      await t.toucher((await t.lire()).includes('Remplacer les lampes') ? 'Remplacer les lampes' : 'Poser ces lampes', 1500); await p('posee');
      const id = await t.page.evaluate((m) => { const s = window.essai.scan.getState(); const r = s.rooms.find((x) => new RegExp(m, 'i').test(x.name)); const l = s.ceiling.filter((c) => c.roomId === r.id && ['dcl', 'spot', 'led', 'applique'].includes(c.kind)); return (l.find((c) => c.kind === 'dcl') || l[0]).id; }, motif);
      await appeler(t, 'onSelectCeiling', id); await t.attendre(900); await p('luminaire-touche');
      await t.toucher((await t.lire()).includes('Choisir le modèle') ? 'Choisir le modèle' : 'Modèle', 2600); await p('reglages'); await derouler(t); await p('reglages-suite');
    } catch (x) { rates++; console.log(`\n== ${nom} RATÉ : ${String(x).split('\n')[0]}`); if (t) { await t.photo('rate-' + nom).catch(() => {}); console.log(await t.lire().catch(() => '')); } } finally { if (t) await t.fermer().catch(() => {}); }
  }
  // MAQUETTE D'UNE PROPOSITION : le chemin sans le mode Électricité.
  let d; try {
    d = await ouvrir({ sortie: `${sortie}/decorer`, taille: { width, height }, theme, nettete: 2, exemple: true, pro: true, ...(gros ? { gros: Number(gros) } : {}) });
    await d.toucher('3D', 2500); await d.photo('maquette'); await d.toucher('Décorer', 2500); await d.photo('decorer'); await d.toucher('Lampes', 3500); await d.photo('idees');
  } catch (x) { rates++; console.log('décorer RATÉ : ' + String(x).split('\n')[0]); if (d) { await d.photo('rate').catch(() => {}); console.log(await d.lire().catch(() => '')); } } finally { if (d) await d.fermer().catch(() => {}); }
  console.log(`\n${rates} raté(s)`);
})();
