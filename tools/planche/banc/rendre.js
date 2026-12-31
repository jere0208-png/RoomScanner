// Les vues d'un dépôt : node rendre.js <dépôt> <sortie> [points]
const path = require('path'); const fs = require('fs');
const depot = path.resolve(process.argv[2]), sortie = path.resolve(process.argv[3]);
const { ouvrir } = require(path.join(depot, 'tools/essai-web/iphone')); const VUES = require('./vues.json');
const HAUT = 1.6, FOV = (2 * Math.atan(Math.tan((34 * Math.PI) / 180) * (844 / 390)) * 180) / Math.PI;
const camera = ({ de: [x, z], vers: [a, b, c] }) => [x, HAUT, z, Math.atan2(a - x, c - z), Math.atan2(b - HAUT, Math.hypot(a - x, c - z)), FOV];
const essayer = async (nom, f) => { try { await f(); } catch (e) { console.log('RATE', nom, String(e).split('\n')[0]); } };
(async () => {
  fs.mkdirSync(sortie, { recursive: true });
  const t = await ouvrir({ sortie, exemple: true, nettete: 2 }); const p = t.page;
  const image = async (nom) => { const b = await p.evaluate(() => window.essai.vue3d.r.domElement.toDataURL('image/png')); fs.writeFileSync(path.join(sortie, nom + '.png'), Buffer.from(b.split(',')[1], 'base64')); };
  await essayer('maquette', async () => { await t.toucher('3D', 5000); await image('maquette'); await t.photo('app-3d');
    console.log('maquette', await p.evaluate(() => { const d = window.essai.vue3d.donnees(); return Object.entries(d).filter(([, v]) => v && v.length).map(([k, v]) => `${k} ${v.length}`).join(', '); }));
    await t.toucher('2D', 2500); });
  await t.toucher('Visiter', 9000); await t.attendre(6000); await t.photo('app-visite');
  console.log('visite', await p.evaluate(() => { const d = window.essai.vue3d.donnees(); const r = window.essai.vue3d.r.info.render; return `bati ${d.maillage.length / 12} triangles, dessin ${r.triangles} triangles en ${r.calls} appels, jour ${window.essai.jour}`; }));
  for (const [nom, v] of Object.entries(VUES)) await essayer(nom, async () => { await p.evaluate((c) => window.essai.vue3d.camera(c), camera(v)); await t.attendre(1200); await image(nom); });
  if (process.argv[4] === 'points') await essayer('points', async () => {
    // Un pixel seul de son avis au milieu d'une plage unie : c'est cela, un point.
    await p.evaluate(() => { window.points = () => { const c = window.essai.vue3d.r.domElement; const t = document.createElement('canvas'); t.width = c.width; t.height = c.height; const x = t.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0); const d = x.getImageData(0, 0, t.width, t.height).data, W = t.width; const l = []; const g = (a, b) => { const k = (b * W + a) * 4; return d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11; };
        for (let b = 1; b < t.height - 1; b++) for (let a = 1; a < W - 1; a++) { let mi = 255, ma = 0; for (const [q, r] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) { const v = g(a + q, b + r); if (v < mi) mi = v; if (v > ma) ma = v; } if (ma - mi > 6) continue; const v = g(a, b); if (v < mi - 7 || v > ma + 7) l.push([a, b, Math.round(v - (mi + ma) / 2)]); } return l; }; });
    const regler = (src) => p.evaluate((q) => { const g = window.essai.vue3d.scene; g.traverse((m) => { if (m.__v !== undefined) m.visible = m.__v; else m.__v = m.visible; }); (0, eval)(`(${q})`)(g); }, src.toString());
    const voir = async (c) => { await p.evaluate((x) => window.essai.vue3d.camera(x), c); await t.attendre(350); return p.evaluate(() => window.points()); };
    const tel = () => {}; await regler(tel); const l = [];
    const vite = (c) => p.evaluate((x) => new Promise((ok) => { window.essai.vue3d.camera(x); requestAnimationFrame(() => requestAnimationFrame(() => ok(window.points()))); }), c);
    for (const x of [5.6, 5.9, 6.2, 6.5]) for (const z of [1.5, 1.8, 2.1, 2.4, 2.7]) for (const lac of [1.4, 1.55, 1.7, 1.85, 2]) for (const tan of [-0.12, -0.2, -0.3]) { const c = [x, 1.6, z, lac, tan, FOV]; const q = await vite(c); l.push([q.length, c, q]); }
    l.sort((a, b) => b[0] - a[0]); console.log('points par vue', l.map((q) => q[0]).join(' '));
    for (const [k, [n, c, q]] of l.slice(0, 5).entries()) { if (!n) break; await regler(tel); const r = await voir(c); await image('points-vue' + k); console.log('vue', k, JSON.stringify(c), n, r.length, JSON.stringify(q.slice(0, 30)));
      // Quel maillage, une fois retiré, emporte ces points ?
      const noms = await p.evaluate(() => { const l = []; window.essai.vue3d.scene.traverse((m) => { if (m.isMesh || m.isLineSegments) { m.__n = l.length; const c = m.material.color; l.push(`${m.type} ${m.renderOrder} ${c ? c.getHexString() : m.material.type} ${m.geometry.index ? m.geometry.index.count / 3 : m.geometry.attributes.position.count / 3}`); } }); return l; });
      for (let m = 0; m < noms.length; m++) { await p.evaluate((m) => window.essai.vue3d.scene.traverse((o) => { if (o.__n === m) o.visible = false; }), m); const s = await voir(c); await p.evaluate((m) => window.essai.vue3d.scene.traverse((o) => { if (o.__n === m) o.visible = true; }), m); const reste = r.filter(([a, b]) => s.some(([e, f]) => e === a && f === b)).length; if (reste < r.length) console.log('   sans', noms[m], ': il en reste', reste, 'sur', r.length, 'total', s.length); } }
    await regler(tel);
  });
  await essayer('fin de visite', () => t.toucher('Terminer la visite', 2500));
  await t.fermer();
  for (const theme of ['light', 'dark']) await essayer('vignettes ' + theme, async () => { const u = await ouvrir({ sortie: path.join(sortie, theme), exemple: true, nettete: 2, theme }); await u.toucher('Meubler', 3500);
    for (const fam of ['Tout', 'Cuisine', 'Salle d’eau']) await essayer(fam, async () => { await u.toucher('Famille ' + fam, 2500); await u.photo('vignettes-' + fam.replace(/\W/g, '')); }); fs.writeFileSync(path.join(sortie, theme, 'ecran.txt'), await u.lire()); await u.fermer(); });
})().catch((e) => { console.error(e); process.exit(1); });
