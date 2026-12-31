// ESSAI SEULEMENT, jamais fusionné : ce que fait l'app dans chaque trou après « Continuer ».
const { ouvrir } = require('../essai-web/iphone');
(async () => {
  for (const [scan, elec] of [['exemple', true], ['exemple', false]]) {
    const t = await ouvrir({ sortie: 'sortie/profil', taille: { width: 375, height: 667 }, pro: true, elec, scan });
    try {
      await t.scanner(); await t.attendre(1500);
      const cdp = await t.page.context().newCDPSession(t.page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); await cdp.send('Profiler.start');
      await t.toucher('Continuer avec ce plan', 5000);
      const { profile } = await cdp.send('Profiler.stop');
      const n = new Map(profile.nodes.map((x) => [x.id, x])); for (const x of profile.nodes) for (const c of x.children || []) n.get(c).parent = x.id;
      let quand = profile.startTime; const s = profile.samples.map((id, i) => { quand += profile.timeDeltas[i]; return { id, a: quand, d: profile.timeDeltas[i + 1] || 0 }; });
      // Un morceau occupé : des échantillons à la file sans « (idle) » ni « (program) » de plus de 12 ms.
      const occ = []; let cur = null, vide = 0;
      for (const x of s) { const f = n.get(x.id).callFrame.functionName; if (f === '(idle)') { vide += x.d; if (vide > 12000) cur = null; continue; } vide = 0; if (!cur) occ.push((cur = [])); cur.push(x); }
      for (const o of occ) {
        const total = o.reduce((q, x) => q + x.d, 0) / 1000; if (total < 60) continue;
        const inc = new Map(), soi = new Map();
        for (const x of o) { const vus = new Set(); let k = x.id; const f0 = n.get(k).callFrame; const c0 = `${f0.functionName || '?'}:${f0.lineNumber}`; soi.set(c0, (soi.get(c0) || 0) + x.d);
          while (k) { const f = n.get(k).callFrame; const c = `${f.functionName || '?'}:${f.lineNumber}`; if (!vus.has(c)) { vus.add(c); inc.set(c, (inc.get(c) || 0) + x.d); } k = n.get(k).parent; } }
        const top = (m, q) => [...m].sort((a, b) => b[1] - a[1]).slice(0, q).map(([k, v]) => `${k}=${Math.round(v / 1000)}`).join(' ');
        console.log(`\n== ${scan} ${elec ? 'elec' : 'public'} à ${Math.round((o[0].a - profile.startTime) / 1000)} ms, ${Math.round(total)} ms\n   INCLUS ${top(inc, 90)}\n   PROPRE ${top(soi, 25)}`);
      }
    } finally { await t.fermer(); }
  }
})();
