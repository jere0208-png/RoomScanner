// ESSAI SEULEMENT, jamais fusionné : « Normes auto » dans la vraie app, logement par logement.
const { ouvrir } = require('../essai-web/iphone');
const { mesurer } = require('../essai-web/controle-design');
const fs = require('fs');
const [, , sortie, theme, t0, plans, seuls] = process.argv;
const [width, height] = t0.split('x').map(Number);
const appeler = (t, nom, ...args) => t.page.evaluate(([n, a]) => {
  const svg = document.querySelector('#app *'); let e = svg, r; while (e && !(r = e[Object.keys(e).find((k) => k.startsWith('__reactFiber$'))])) e = e.firstElementChild;
  while (r.return) r = r.return; const pile = [r.stateNode.current]; let trouve;
  while (pile.length) { const f = pile.pop(); if (f.memoizedProps && typeof f.memoizedProps[n] === 'function') { trouve = f.memoizedProps[n]; break; } if (f.sibling) pile.push(f.sibling); if (f.child) pile.push(f.child); }
  if (!trouve) throw new Error('pas de « ' + n + ' » à l’écran'); trouve(...a); }, [nom, args]);
const net = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-');
(async () => {
  let rates = 0; fs.mkdirSync(sortie, { recursive: true });
  for (const { nom, plan } of JSON.parse(fs.readFileSync(plans, 'utf8'))) {
    if (seuls && !new RegExp(seuls).test(nom)) continue;
    const n = net(nom); let t;
    const photo = async (m) => { await t.photo(m); console.log(`\n== ${theme} ${t0} ${nom} ${m}`); for (const x of new Set(await t.page.evaluate(mesurer))) console.log('   ' + x); console.log((await t.lire()).split('\n').map((l) => '      ' + l).join('\n')); };
    try {
      t = await ouvrir({ sortie: `${sortie}/${n}`, taille: { width, height }, theme, nettete: 2, exemple: true, elec: true, pro: true });
      await t.page.evaluate((p) => { window.essai.scan.setState({ walls: p.walls, openings: p.openings, rooms: p.rooms, objects: p.objects, fixtures: p.fixtures, ceiling: [], notes: [], mesures: [], photos: [], reperes: undefined, scanName: 'Essai' }); }, plan);
      await t.attendre(800); await t.toucher('2D', 1800); await photo('1-avant');
      await t.toucher('Options du plan', 1200); await t.toucher('Normes auto', 1000); await photo('2-pose');
      await t.attendre(4500); await photo('3-apres');
      await t.pincer(width / 2, height * 0.5, 90, 230); await t.attendre(900); await photo('4-pres');
      // La crédence, face au mur : le premier mur qui en porte une.
      const f = await t.etat('scan', (s) => { const x = s.fixtures.find((q) => /prise[23]/.test(q.kind) && q.height > 0.95) || s.fixtures.find((q) => /prise[23]/.test(q.kind)) || s.fixtures[0]; return [x.id, x.wallId]; });
      await t.toucher('Édition', 1200); await appeler(t, 'onSelectFixture', ...f); await t.attendre(1800); await photo('5-face-au-mur');
      // Le mur du réfrigérateur, quand ce n'est pas celui de la crédence.
      const g = await t.etat('scan', (st) => { const x = st.fixtures.find((q) => q.usage === 'FRI'); return x ? [x.id, x.wallId] : null; });
      if (g) { await appeler(t, 'onSelectFixture', ...g).catch(() => {}); await t.attendre(1800); await photo('6-mur-du-frigo'); }
    } catch (x) { rates++; console.log(`\n== ${nom} RATÉ : ${String(x).split('\n')[0]}`); if (t) { await t.photo('rate').catch(() => {}); console.log(await t.lire().catch(() => '')); } } finally { if (t) await t.fermer().catch(() => {}); }
  }
  console.log(`\n${rates} raté(s)`);
})();
