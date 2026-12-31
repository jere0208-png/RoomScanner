// ESSAI SEULEMENT, jamais fusionné : le mode électricité au banc, relu image par image.
const { ouvrir } = require('../essai-web/iphone'); const { mesurer } = require('../essai-web/controle-design'); const { commeIphone } = require('../essai-web/comme-iphone');
const { execFileSync } = require('child_process'); const fs = require('fs');
const [, , sortie, theme, t0, seuls] = process.argv; const [width, height] = t0.split('x').map(Number);
/** Appelle le geste d'un composant (`onTapTableau`, `setShowVolumes`…) : le banc n'a pas à viser au pixel. */
const appeler = (t, nom, ...args) => t.page.evaluate(([n, a]) => {
  const svg = document.querySelector('#app *'); let e = svg, r; while (e && !(r = e[Object.keys(e).find((k) => k.startsWith('__reactFiber$'))])) e = e.firstElementChild;
  while (r.return) r = r.return; const pile = [r.stateNode.current]; let trouve;
  while (pile.length) { const f = pile.pop(); if (f.memoizedProps && typeof f.memoizedProps[n] === 'function') { trouve = f.memoizedProps[n]; break; } if (f.sibling) pile.push(f.sibling); if (f.child) pile.push(f.child); }
  if (!trouve) throw new Error('pas de « ' + n + ' » à l’écran'); trouve(...a); }, [nom, args]);
/** Ce que l'exemple n'a pas : chauffe-eau, poussoir (télérupteur), chauffage, double RJ45 et RJ45 + prise. */
const equiper = (t) => t.page.evaluate(() => { const s = window.essai.scan.getState(), m = s.fixtures.find((f) => f.kind === 'prise') || s.fixtures[0]; const un = (id, kind, along, height, plus) => ({ ...m, id, kind, along, height, commands: undefined, usage: undefined, ...plus });
  s.poserDAuto([un('e-cu', 'sortieCable', 0.3, 1.2, { usage: 'CU' }), un('e-ch', 'sortieCable', 0.6, 0.2, { usage: 'CH' }), un('e-po', 'poussoir', 0.9, 1.1), un('e-rj', 'rj2', 1.2, 0.3), un('e-rp', 'rjPrise', 1.5, 0.3)], [], s.ceiling.slice(0, 1).map((c) => ({ ceilingId: c.id, commandeId: 'e-po' }))); });
/** Fait défiler la plus grande liste visible, d'un demi-écran. */
const derouler = (t) => t.page.evaluate(() => { const l = [...document.querySelectorAll('#app *, body > div *')].filter((e) => e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.getBoundingClientRect().height > 100).pop(); if (l) l.scrollTop += innerHeight * 0.5; }).then(() => t.attendre(500));
const ECRANS = {
  plan: async (t, p) => { await t.toucher('2D', 1500); await p('plan'); await t.toucher('Édition', 1200); await p('plan-edition'); },
  volumes: async (t, p) => { await t.toucher('3D', 2500); await appeler(t, 'setShowVolumes', true); await t.attendre(1500); await p('volumes-3d'); await t.pincer(width * 0.77, height * 0.57, 90, 260); await t.attendre(800); await p('volumes-3d-pres'); await t.glisser(width / 2, height * 0.62, width / 2, height * 0.42, 400); await t.attendre(1200); await p('volumes-3d-incline'); await t.toucher('2D', 1800); await p('volumes-2d'); },
  manettes: async (t, p) => { await equiper(t); await t.page.evaluate(() => { const s = window.essai.scan; s.setState({ fixtures: s.getState().fixtures.map((f) => (f.kind === 'tableau' ? { ...f, height: 1.75 } : f)) }); });
    await t.toucher('2D', 1200); await t.toucher('Édition', 1200); const f = await t.etat('scan', (s) => { const x = s.fixtures.find((q) => q.kind === 'tableau'); return [x.id, x.wallId]; }); await appeler(t, 'onSelectFixture', ...f); await t.attendre(1800); await p('manettes-au-mur'); },
  tableau: async (t, p) => { await equiper(t); await t.toucher('3D', 2500); await appeler(t, 'onTapTableau'); await t.attendre(1800); await p('tableau-dessine'); for (let i = 1; i < 4; i++) { await derouler(t); await p('tableau-legende-' + i); } },
  rj45: async (t, p) => { await equiper(t); await t.toucher('2D', 1200); await t.toucher('Édition', 1200); await appeler(t, 'onSelectFixture', 'e-rj', await t.etat('scan', (s) => s.fixtures.find((q) => q.id === 'e-rj').wallId)); await t.attendre(1800); await p('rj45-au-mur'); await appeler(t, 'onFixture').catch(() => {}); await t.attendre(1200); await p('catalogue'); await derouler(t); await p('catalogue-2'); await derouler(t); await p('catalogue-3'); },
  papiers: async (t, p) => { await equiper(t); await t.page.evaluate(() => { const s = window.essai.scan; s.getState().ecrireLesReperes(); s.getState().removeFixture(s.getState().fixtures.find((f) => f.kind === 'prise20').id); s.getState().poserDAuto([{ ...s.getState().fixtures.find((f) => f.kind === 'prise20'), id: 'e-ll', usage: 'SL' }], []); }); await t.attendre(900); await t.toucher('2D', 1200); await p('repere-ajoute');
    const feuille = () => t.toucher('Exporter ou imprimer le plan', 1800);
    await feuille(); await p('feuille-export'); await appeler(t, 'onCsv'); await t.attendre(3500); await feuille(); await appeler(t, 'onMaterial'); await t.attendre(3500);
    await feuille(); await appeler(t, 'onPdf'); await t.attendre(3000); await p('export-dossier'); await t.toucher('Exporter le PDF', 9000).catch((e) => console.log('   ' + e)); await p('export-fini');
    const partis = await t.fichiers(`${sortie}/papiers`); console.log('   fichiers ' + partis.join(', '));
    for (const f of partis) { if (f.endsWith('.csv')) console.log(fs.readFileSync(f, 'utf8')); if (f.endsWith('.pdf')) execFileSync('pdftoppm', ['-png', '-r', '65', '-l', '30', f, f.replace(/\.pdf$/, '')]); } },
};
(async () => {
  let rates = 0; fs.mkdirSync(sortie, { recursive: true });
  for (const [nom, f] of Object.entries(ECRANS)) {
    if (seuls && !seuls.split(',').includes(nom)) continue; let t;
    try { t = await ouvrir({ sortie: `${sortie}/${nom}`, taille: { width, height }, theme, nettete: 2, exemple: true, elec: true, pro: true });
      await f(t, async (n) => { await t.photo(n); console.log(`\n== ${theme} ${t0} ${n}`); for (const x of new Set([...(await t.page.evaluate(mesurer)), ...(await commeIphone(t.page))])) console.log('   ' + x); console.log((await t.lire()).split('\n').map((l) => '      ' + l).join('\n')); });
    } catch (x) { rates++; console.log(`\n== ${nom} RATÉ : ${String(x).split('\n')[0]}`); if (t) { await t.photo('rate-' + nom).catch(() => {}); console.log(await t.lire().catch(() => '')); } } finally { if (t) await t.fermer().catch(() => {}); }
  }
  console.log(`\n${rates} raté(s)`);
})();
