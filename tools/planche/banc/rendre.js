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
    await p.evaluate(() => { const v = window.essai.vue3d, o = v.camera; v.camera = function (c) { window.derniere = c; return o.call(this, c); }; });
    await t.toucher('Aller dans : Chambre', 3000); const cam = await p.evaluate(() => window.derniere); console.log('chambre', JSON.stringify(cam));
    const poser = async (nom, f, c = cam) => { await p.evaluate(([src]) => { const g = window.essai.vue3d.scene; g.traverse((m) => { if (m.__v !== undefined) m.visible = m.__v; else m.__v = m.visible; }); (0, eval)(`(${src})`)(g); }, [f.toString()]); await p.evaluate((x) => window.essai.vue3d.camera(x), c); await t.attendre(900); await image('points-' + nom); };
    await poser('0-tel-quel', () => {});
    await poser('1-sans-aretes', (g) => g.traverse((m) => { if (m.isLineSegments) m.visible = false; }));
    await poser('2-sans-ombres', (g) => g.traverse((m) => { if (m.renderOrder === 5) m.visible = false; }));
    await poser('3-sans-verre', (g) => g.traverse((m) => { if (m.renderOrder >= 6) m.visible = false; }));
    await poser('4-un-cran', () => {}, cam.map((x, i) => (i === 3 ? x + 0.02 : x)));
    await poser('5-tissus-seuls', (g) => g.traverse((m) => { if (m.isMesh && !(m.material.isMeshStandardMaterial && !m.material.map)) m.visible = false; if (m.isLineSegments) m.visible = false; }));
    console.log('fond', await p.evaluate(() => { const g = window.essai.vue3d.scene; g.background = null; return String(g.children.length); }));
    await poser('6-sans-fond', () => {});
  });
  await essayer('fin de visite', () => t.toucher('Terminer la visite', 2500));
  await t.fermer();
  for (const theme of ['light', 'dark']) await essayer('vignettes ' + theme, async () => { const u = await ouvrir({ sortie: path.join(sortie, theme), exemple: true, nettete: 2, theme }); await u.toucher('Meubler', 3500);
    for (const fam of ['Tout', 'Cuisine', 'Rangements', 'Assises', 'Salle d’eau']) await essayer(fam, async () => { await u.toucher('Famille ' + fam, 2500); await u.photo('vignettes-' + fam.replace(/\W/g, '')); }); fs.writeFileSync(path.join(sortie, theme, 'ecran.txt'), await u.lire()); await u.fermer(); });
})().catch((e) => { console.error(e); process.exit(1); });
