// ESSAI SEULEMENT : « Recadrer » un plan tourné : à l'heure vraie (simple et double appui, doigt qui suit), puis l'heure tenue à la main.
const { ouvrir } = require('../essai-web/iphone'); const sortie = process.argv[2];
(async () => {
  for (const cas of ['vrai', 'double', 'doigt', 'horloge']) {
    const t = await ouvrir({ sortie: `${sortie}/${cas}`, taille: { width: 402, height: 874 }, exemple: true });
    try {
      await t.toucher('2D', 1200); await t.photo('0');
      const c = await t.page.context().newCDPSession(t.page); const d = (a, r) => [-1, 1].map((s, id) => ({ x: 201 + s * r * Math.cos(a), y: 420 + s * r * Math.sin(a), id }));
      const voir = async (q) => console.log(cas, q, await t.page.evaluate(() => { const g = [...document.querySelectorAll('svg g')].map((x) => x.getAttribute('transform')).filter((x) => /^matrix/.test(x || ''))[0]; return g; }), 'pastille', await t.page.getByLabel('Recadrer', { exact: true }).count());
      for (let n = 0; n < (cas === 'horloge' ? 1 : 4); n++) {
        await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: d(0.3, 70) }); for (let i = 1; i <= 30; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: d(0.3 + i * 0.033, 70 + i) }); await t.attendre(16); } await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await t.attendre(1200); await voir('tourné');
        if (cas === 'horloge') { await t.page.clock.install(); await t.page.clock.pauseAt(new Date(Date.now() + 86400000)); }
        const b = t.page.getByLabel('Recadrer', { exact: true }).last(); const r = await b.boundingBox(); const tap = () => t.page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
        await tap(); if (cas === 'double') await tap(); if (cas === 'doigt') { await t.attendre(60); await t.page.touchscreen.tap(201, 420); }
        if (cas === 'horloge') { for (let i = 1; i <= 11; i++) { await t.page.clock.runFor(40); await t.page.screenshot({ path: `${sortie}/${cas}/c-${String(i).padStart(2, '0')}.png` }); } await t.page.clock.resume(); }
        await t.attendre(1000); await voir('recadré'); await t.photo(`fin-${n}`);
        if (cas === 'doigt') { await t.toucher('Recadrer', 1000).catch(() => {}); await voir('encore'); }
      }
    } catch (e) { console.log(cas, 'PANNE', e); } finally { t.reseau.length = 0; await t.fermer(); }
  }
})().catch((e) => { console.error(e); process.exit(1); });
