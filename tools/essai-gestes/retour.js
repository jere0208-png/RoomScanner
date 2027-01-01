// ESSAI SEULEMENT : « Recadrer », image par image, l'heure tenue à la main.
const { ouvrir } = require('../essai-web/iphone'); const sortie = process.argv[2];
(async () => {
  const t = await ouvrir({ sortie, taille: { width: 402, height: 874 }, exemple: true });
  try {
    await t.toucher('2D', 1200);
    for (const [nom, geste] of [
      ['a', async () => { await t.glisser(201, 420, 211, 610); }],
      ['b', async () => { await t.pincer(201, 420, 60, 200); await t.glisser(201, 420, 150, 500); }],
      ['c', async () => { await t.page.evaluate(() => 0); const c = await t.page.context().newCDPSession(t.page); const d = (a, r) => [-1, 1].map((s, id) => ({ x: 201 + s * r * Math.cos(a), y: 420 + s * r * Math.sin(a), id }));
        await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: d(0.3, 70) }); for (let i = 1; i <= 30; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: d(0.3 + i * 0.033, 70 + i) }); await t.attendre(16); } await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }],
    ]) {
      await geste(); await t.attendre(1200); await t.photo(`${nom}-0`);
      if (nom === 'a') { await t.page.clock.install(); }
      await t.page.clock.pauseAt(new Date(Date.now() + 86400000 * (nom.charCodeAt(0) - 96)));
      const b = t.page.getByLabel('Recadrer', { exact: true }).last(); await b.dispatchEvent('click').catch(() => {}); const r = await b.boundingBox().catch(() => null); if (r) await t.page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
      for (let i = 1; i <= 11; i++) { await t.page.clock.runFor(40); await t.page.screenshot({ path: `${sortie}/${nom}-${String(i).padStart(2, '0')}.png` }); }
      await t.page.clock.resume(); await t.attendre(1000); await t.photo(`${nom}-fin`);
    }
  } finally { t.reseau.length = 0; await t.fermer(); }
})().catch((e) => { console.error(e); process.exit(1); });
