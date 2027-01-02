/* global Buffer */
/**
 * LES PLANCHES DE RÉALISME, sans app ni simulateur : chaque article dans une pièce, de près et à distance de visite ; les logements
 * à hauteur d'œil, jour et soir. Mêmes nombres que l'app, jour cuit par le vrai `RoomScanJour.m`, matières de `doublures/rendu-visite.js`.
 *   node tools/rendu3d/banc.js --sortie /dossier [--app /autre/copie] articles [cle,cle…]
 *   … --vues pres,loin,soir,maquette,vignette articles [cle,cle…] : le même article sous tous ses jours
 *   node tools/rendu3d/banc.js --sortie /dossier logements t3,studio   (vues : VUES, plus bas)
 *   … --regards vues.json logements eau : d'autres points de vue, `{ logement: [[nom, oeil, visé]…], maquettes: { logement: […] } }`
 *   node tools/rendu3d/banc.js --sortie /dossier scenes t3,studio      (les nombres, pour le banc natif)
 */
const fs = require('fs'); const path = require('path'); const os = require('os'); const { execFileSync } = require('child_process');
const arg = (n, d) => { const k = process.argv.indexOf(n); if (k < 0) return d; const v = process.argv[k + 1]; process.argv.splice(k, 2); return v; };
const SORTIE = path.resolve(arg('--sortie', '.')); const APP = path.resolve(arg('--app', path.join(__dirname, '../..'))); const TAILLE = arg('--taille', '300x300').split('x').map(Number);
const AUTRES_VUES = path.resolve(arg('--regards', path.join(__dirname, 'vues.json')));
const VUES_ARTICLE = arg('--vues', 'pres,loin').split(',');
const [quoi = 'articles', liste = ''] = process.argv.slice(2); const MODULES = path.join(__dirname, '../essai-web/node_modules');
const esbuild = require(path.join(MODULES, 'esbuild')); const { chromium } = (() => { try { return require(path.join(MODULES, 'playwright')); } catch { return require(path.join(execFileSync('npm', ['root', '-g']).toString().trim(), 'playwright')); } })(); const { cuire } = require(path.join(APP, 'tools/essai-web/jour.js'));
const plein = (2 * Math.atan(Math.tan((34 * Math.PI) / 180) * (844 / 390)) * 180) / Math.PI;
/** D'où l'on regarde : l'œil, ce qu'il regarde. */
const VUES = {
  exemple: [['cuisine', [2.4, 1.6, 2.9], [0.9, 0.95, 0.3]], ['sejour', [1.2, 1.6, 3.2], [4.4, 0.8, 1.2]], ['chambre', [5.5, 1.6, 2.9], [7, 0.7, 1]], ['bains', [6.3, 1.6, 5.5], [6.15, 0.9, 3.7]]],
  cas: [['vitre', [4.6, 1.6, 2.4], [1.2, 1, 0.9]], ['fonce', [5.4, 1.6, 3.5], [7.6, 0.9, 0.8]], ['vif', [9, 1.6, 3.6], [10.9, 1, 0.8]], ['sansfenetre', [13.2, 1.6, 3.6], [12.4, 0.9, 0.4]]],
  eau: [['petite', [0.75, 1.6, 2.75], [1.25, 1.05, 0.2]], ['vasque', [1.6, 1.6, 2.5], [0.2, 1.0, 0.9]], ['dedans', [1.45, 1.6, 0.3], [0.9, 1.1, 3]], ['grande', [4.3, 1.6, 2.6], [2.6, 0.95, 0.3]], ['bain', [2.3, 1.6, 2.3], [5, 0.7, 0.6]], ['double', [4.4, 1.6, 0.7], [2.9, 0.9, 3]], ['foncee', [6.2, 1.6, 2.6], [8.1, 0.95, 0.4]], ['fonceeBain', [8, 1.6, 2.2], [5.8, 0.7, 0.5]], ['vitrine', [10.9, 1.6, 0.6], [9.5, 1, 3]], ['tables', [9.1, 1.55, 2.3], [11.6, 0.55, 1.3]]],
  ...(fs.existsSync(AUTRES_VUES) ? JSON.parse(fs.readFileSync(AUTRES_VUES, 'utf8')) : {}),
};
/** La maquette, vue d'en haut et de biais, comme dans « Décorer ». */
const PENCHEES = { eau: [['petite', [1.6, 6.4, 3.6], [0.95, 0.4, 1.3]], ['grande', [3.9, 6.6, 3.8], [3.6, 0.3, 1.3]], ['foncee', [6.7, 6.6, 3.8], [7, 0.3, 1.3]], ['sejour', [11.4, 7, 4], [11, 0.3, 1.4]]], t3: [['tout', [4.5, 15, 14], [4.5, 0.2, 3.6]]], ...VUES.maquettes };
(async () => {
  fs.mkdirSync(SORTIE, { recursive: true }); const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rendu3d-'));
  const vide = { name: 'vide', setup(b) { b.onResolve({ filter: /^(react-native.*|@react-native.*|expo.*)$/ }, (a) => ({ path: a.path, namespace: 'vide' })); b.onLoad({ filter: /.*/, namespace: 'vide' }, () => ({ contents: 'module.exports=new Proxy(function(){},{get:(t,k)=>k==="__esModule"?false:module.exports,apply:()=>module.exports});', loader: 'js' })); } };
  // Le fichier des scènes se lit toujours ici, les sources de l'app dans la copie demandée.
  const ici = fs.readFileSync(path.join(__dirname, 'scenes.ts'), 'utf8').replaceAll("'../../src/", `'${APP}/src/`); fs.writeFileSync(path.join(tmp, 'scenes.ts'), ici);
  await esbuild.build({ entryPoints: [path.join(tmp, 'scenes.ts')], bundle: true, platform: 'node', outfile: path.join(tmp, 'scenes.cjs'), plugins: [vide], logLevel: 'error', define: { __DEV__: 'false' }, loader: { '.png': 'empty' } });
  fs.writeFileSync(path.join(tmp, 'page.js'), fs.readFileSync(path.join(__dirname, 'page.js'), 'utf8').replace('ICI_DOUBLURES', path.join(APP, 'tools/essai-web/doublures')));
  await esbuild.build({ entryPoints: [path.join(tmp, 'page.js')], bundle: true, format: 'iife', outfile: path.join(tmp, 'p.js'), nodePaths: [MODULES], logLevel: 'error' });
  const S = require(path.join(tmp, 'scenes.cjs'));
  if (quoi === 'scenes') { for (const c of liste.split(',')) { const p = S.logement(c), nom = path.basename(c, '.json'); fs.writeFileSync(path.join(SORTIE, `vues-${nom}.json`), JSON.stringify(S.vues(c))); for (const [n, f] of [['visite', S.visite], ['maquette', S.maquette], ['maquettesoir', (q) => S.maquette(q, true)]]) fs.writeFileSync(path.join(SORTIE, `${n}-${nom}.json`), JSON.stringify(f(p), (k, v) => (typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v))); } return; }
  const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await nav.newPage(); p.on('pageerror', (e) => console.log('ERREUR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 400)));
  await p.setContent('<body style="margin:0"></body>'); await p.addScriptTag({ path: path.join(tmp, 'p.js') });
  const b64 = (x) => Buffer.from(x.buffer, x.byteOffset, x.byteLength).toString('base64');
  const poser = async (sc, soir, maquette = false) => { if (maquette && !soir) { await p.evaluate((q) => window.poser(q, null, true), sc); return; } const baies = Array.from(sc.baies || []).slice(1); const q = soir ? { ...sc, soir: true } : { ...sc, foyers: [] }; const j = cuire({ ...q, baies, maillage: [sc.maillage, sc.orientes, sc.ecorche, sc.legers].flatMap((x) => Array.from(x || [])) }); await p.evaluate(([q, c, m]) => window.poser(q, c, m), [q, j && { largeur: j.largeur, hauteur: j.hauteur, pixels: b64(j.pixels), uvMaillage: b64(j.uvMaillage), uvSols: b64(j.uvSols), meubles: b64(j.meubles), ambres: b64(j.ambres), salles: b64(j.salles), reflets: j.reflets.map((r) => ({ cadre: Array.from(r.cadre), lieux: Array.from(r.lieux), pixels: b64(r.pixels) })) }, maquette]); };
  const photo = async (nom, oeil, vers, fov, w, h) => { const u = await p.evaluate((a) => window.voir(...a), [oeil, vers, fov, w, h]); const f = path.join(SORTIE, `${nom}.jpg`); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); return f; };
  if (quoi === 'articles') {
    const tous = S.articles(); const choisis = liste ? liste.split(',').map((c) => { const a = tous.find((q) => q.cle === c.split(/[@+]/)[0]); return a && { ...a, cle: c }; }).map((a, k) => a || console.log('inconnu', liste.split(',')[k])).filter(Boolean) : tous; const mesures = {}; const faits = [];
    for (const a of choisis) { const s = S.articleSeul(a.cle); const [x, y, z] = s.centre; const [w, h, d] = s.taille; mesures[a.cle] = [s.triangles, s.lots]; await poser(s.scene, false);
      const grand = Math.max(w, h * 0.9, d * 0.8); const dir = [0.62, 0.78]; const vue = async (suffixe, recul, oeilY) => { const ox = Math.min(s.piece[0] - 0.25, x + dir[0] * recul), oz = Math.min(s.piece[1] - 0.25, z + dir[1] * recul); return photo(`${a.cle}-${suffixe}`, [ox, oeilY, oz], [x, y, z], 42, TAILLE[0], TAILLE[1]); };
      const faire = { pres: () => vue('pres', 0.35 + d / 2 + grand * 1.05, Math.max(1.25, Math.min(1.6, y + 0.75))), loin: () => vue('loin', 1.5 + grand * 1.25, 1.6), soir: async () => { await poser(s.soir(), true); return vue('soir', 1 + grand * 1.15, 1.55); }, maquette: async () => { await poser(s.maquette(), false, true); const k = 2.2 + grand * 1.6; return photo(`${a.cle}-maquette`, [x + 0.55 * k, y + 0.85 * k, z + 0.75 * k], [x, y, z], 30, TAILLE[0], TAILLE[1]); },
        vignette: async () => { const v = s.vignette(TAILLE[0], TAILLE[1]); const f = path.join(SORTIE, `${a.cle}-vignette.jpg`); execFileSync('convert', ['-size', `${v.largeur}x${v.hauteur}`, '-depth', '8', 'rgba:-', '-background', '#F2F3F5', '-flatten', f], { input: Buffer.from(v.pixels) }); return f; } };
      const images = []; for (const q of VUES_ARTICLE) images.push(await faire[q]()); faits.push([a, ...images]); }
    fs.writeFileSync(path.join(SORTIE, 'mesures.json'), JSON.stringify(mesures));
    const N = 24; for (let k = 0; k * N < faits.length; k++) { const l = faits.slice(k * N, k * N + N); execFileSync('montage', [...l.flatMap(([a, f, ...g]) => ['-label', `${a.cle} ${mesures[a.cle].join('/')}`, f, '-label', ' ', ...g]), '-tile', `${VUES_ARTICLE.length * Math.max(1, Math.floor(8 / VUES_ARTICLE.length))}x`, '-geometry', '+3+3', '-font', 'DejaVu-Sans', '-pointsize', '15', path.join(SORTIE, `planche-${String(k).padStart(2, '0')}.jpg`)]); }
  } else for (const c of liste.split(',')) for (const [soir, suite] of [[false, 'jour'], [true, 'soir']]) { await poser(S.visite(S.logement(c)), soir); for (const [n, o, v] of VUES[c] && VUES[c].length ? VUES[c] : S.vues(c)) await photo(`${path.basename(c, ".json")}-${n}-${suite}`, o, v, plein, 390, 844); }
  if (quoi !== 'articles') for (const c of liste.split(',').filter((q) => PENCHEES[q])) for (const soir of [false, true]) { await poser(S.maquette(S.logement(c), soir), soir, true); for (const [n, o, v] of PENCHEES[c]) await photo(`${path.basename(c, ".json")}-${n}-maquette${soir ? '-soir' : ''}`, o, v, 34, 600, 600); }
  await nav.close();
})().catch((e) => { console.error(e); process.exit(1); });
