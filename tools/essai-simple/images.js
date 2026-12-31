// ESSAI SEULEMENT, jamais fusionné : le message double après « Continuer », mesuré et photographié ; et le temps de la pose.
const { ouvrir } = require('../essai-web/iphone');
const [, , sortie, reglage] = process.argv;
/** Lignes de chaque texte du message, sa place, et les boutons qu'il recouvre. */
const mesurer = () => {
  const s = window.essai.astuce.getState().courante; if (!s) return { absent: true };
  const net = (x) => x.replace(/\u00a0/g, ' ');
  const feuilles = [...document.querySelectorAll('div,span')].filter((e) => [...e.childNodes].some((c) => c.nodeType === 3) && net(e.textContent) === net(s.texte));
  const e = feuilles.at(-1); if (!e) return { texte: s.texte, introuvable: true };
  const g = document.createRange(); g.selectNodeContents(e); const ys = new Set([...g.getClientRects()].map((r) => Math.round(r.top)));
  let c = e; while (c.parentElement && parseFloat(getComputedStyle(c).borderRadius) < 12) c = c.parentElement;
  const r = c.getBoundingClientRect(); const couverts = [];
  for (const b of document.querySelectorAll('[role=button],[role=tab],[role=switch]')) { if (c.contains(b)) continue; const q = b.getBoundingClientRect(); if (!q.width || !q.height) continue; const dx = Math.min(q.right, r.right) - Math.max(q.left, r.left), dy = Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top);
    if (dx > 1 && dy > 1 && q.width * q.height < 60000) couverts.push(`${b.getAttribute('aria-label') || b.textContent} (${Math.round(dx)}x${Math.round(dy)})`); }
  return { texte: s.texte, lignes: ys.size, police: getComputedStyle(e).fontSize, coupe: e.scrollHeight > e.clientHeight + 1, place: [r.x, r.y, r.width, r.height].map(Math.round), couverts };
};
const refaire = async (t) => { await t.toucher('Refaire le scan', 800); await t.attendre(7500); await t.toucher('Terminer'); await t.attendre(2500); };
const dire = (nom, x) => console.log(`== ${nom} ${JSON.stringify(x)}`);
async function image(gros, theme) {
  for (const elec of [true, false]) for (const scan of ['exemple', 't2']) {
    const nom = `${gros}-${theme}-${elec ? 'elec' : 'public'}-${scan}`;
    const t = await ouvrir({ sortie: `${sortie}/${nom}`, taille: { width: 375, height: 667 }, nettete: 2, gros, theme, pro: true, elec, scan });
    try {
      await t.scanner(); await t.photo('fin');
      await refaire(t); await t.photo('fin-refaite');
      await t.toucher('Continuer avec ce plan', 1100); dire(`${nom} double`, await t.page.evaluate(mesurer)); await t.photo('double');
      console.log(await t.lire());
      await t.attendre(5600); await t.photo('apres');
    } catch (e) { dire(`${nom} RATÉ`, String(e).split('\n')[0]); await t.photo('rate').catch(() => {}); console.log(await t.lire().catch(() => '')); process.exitCode = 1; } finally { await t.fermer(); }
  }
}
/** Après « Continuer » : le trou le plus long entre deux images, et la durée du calcul. Le meilleur et le pire de trois. */
async function temps() {
  for (const scan of ['t2', 'exemple', 'trente']) for (const elec of [true, false]) for (let k = 0; k < 3; k++) {
    const t = await ouvrir({ sortie: `${sortie}/temps`, taille: { width: 375, height: 667 }, pro: true, elec, scan });
    try {
      await t.scanner(); await t.attendre(1500);
      const cdp = await t.page.context().newCDPSession(t.page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await t.page.evaluate(() => { window.__i = []; window.__pose = window.__pose || []; let a = performance.now(); const f = (n) => { window.__i.push([a, performance.now()]); a = performance.now(); window.__fin || requestAnimationFrame(f); }; requestAnimationFrame(f); window.__t0 = performance.now(); window.__journal = []; for (const [n, m] of Object.entries(window.essai)) m && m.subscribe && m.subscribe((a, b) => window.__journal.push([performance.now(), 'MAGASIN ' + n + ' ' + Object.keys(a).filter((k) => a[k] !== b[k]).join(',')])); });
      await t.toucher('Continuer avec ce plan', 4500);
      const r = await t.page.evaluate(() => { window.__fin = 1; const trous = window.__i.map(([a, b]) => [Math.round(a - window.__t0), Math.round(b - a)]).filter(([, d]) => d > 60); return { trous, pose: window.__pose, message: window.essai.astuce.getState().courante?.texte }; });
      if (k === 0 && scan !== 't2') console.log((await t.page.evaluate(() => window.__journal.map(([q, m]) => `   ${Math.round(q - window.__t0)} ${m}`))).join('\n'));
      dire(`temps ${scan} ${elec ? 'elec' : 'public'} ${k}`, r);
    } catch (e) { dire(`temps ${scan} RATÉ`, String(e).split('\n')[0]); process.exitCode = 1; } finally { await t.fermer(); }
  }
}
(async () => { if (reglage === 'temps') await temps(); else { const [g, th] = reglage.split(':'); await image(+g, th); } })();
