// Les triangles de chaque article du catalogue, avant et après : node compter.js <avant> <après> <sortie>
const path = require('path'); const fs = require('fs'); const os = require('os');
const [avant, apres, sortie] = process.argv.slice(2);
const esbuild = require(path.resolve(apres, 'tools/essai-web/node_modules/esbuild'));
function lire(depot) {
  const d = path.resolve(depot); const f = path.join(os.tmpdir(), 'compte-' + path.basename(d) + '.js');
  esbuild.buildSync({ stdin: { contents: `export { fabriquer, maillageDesMeubles } from './src/geometry/modeles3d'; export { CATALOG_ITEMS } from './src/geometry/catalogue';`, resolveDir: d, loader: 'ts' }, bundle: true, platform: 'node', format: 'cjs', outfile: f, logLevel: 'error', external: ['react-native', 'react-native-room-scan'] });
  const m = require(f); const r = {};
  const un = (cle, cat, modele, W, D, H) => { const x = m.fabriquer(cat, { W, D, H }, { modele, attributs: [], hasard: () => 0.5 }); const f = m.maillageDesMeubles([{ id: cle, category: cat, modele, width: W, depth: D, height: H, cx: 0, cz: 0, yaw: 0, yb: 0 }]); const u = f[0] === 9 ? f[14] : NaN; r[cle] = [x.triangles, x.groupes.length, f[0] !== 9 ? 'sans' : u === 0 ? 'franche' : Math.pow((1 - Math.abs(2 * u - 1)) / 0.25, 1.6).toFixed(2)]; };
  for (const c of m.CATALOG_ITEMS) un(c.key, c.category, c.key, c.w, c.d, c.h);
  un('* baignoire 1,70 x 0,75 x 0,56', 'bathtub', 'baignoire', 1.7, 0.75, 0.56); un('* lavabo 0,60', 'sink', 'lavabo', 0.6, 0.45, 0.85);
  un('* meubleBas120', 'storage', 'meubleBas120', 1.2, 0.6, 0.9); un('* evier relevé', 'sink', '', 1.2, 0.6, 0.9); un('* armoire 1,50', 'storage', 'armoire', 1.5, 0.6, 2.1);
  un('* chaise 0,45 x 0,50 x 0,85', 'chair', 'chaise', 0.45, 0.5, 0.85); un('* fauteuilBureau 0,62 x 1,10', 'chair', 'fauteuilBureau', 0.62, 0.62, 1.1); un('* meubleVasque 0,80', 'sink', 'meubleVasque', 0.8, 0.5, 0.85);
  return r;
}
const a = lire(avant), b = lire(apres); const l = ['article | triangles avant | après | matières avant | après'];
for (const k of Object.keys(b)) if (!a[k] || a[k][0] !== b[k][0] || a[k][1] !== b[k][1] || k[0] === '*') l.push([k, a[k] && a[k][0], b[k][0], a[k] && a[k][1], b[k][1]].join(' | '));
l.push('', 'ombres au sol qui changent :'); for (const k of Object.keys(b)) if (a[k] && a[k][2] !== b[k][2]) l.push(`${k} | ${a[k][2]} | ${b[k][2]}`); l.push('');
const cat = (x) => Object.entries(x).filter(([k]) => k[0] !== '*'); const s = (x, i) => cat(x).reduce((n, [, v]) => n + v[i], 0);
l.push(`catalogue entier : ${cat(b).length} articles, triangles ${s(a, 0)} -> ${s(b, 0)} (moyenne ${(s(a, 0) / cat(a).length).toFixed(0)} -> ${(s(b, 0) / cat(b).length).toFixed(0)}), matières ${s(a, 1)} -> ${s(b, 1)}`);
fs.mkdirSync(sortie, { recursive: true }); fs.writeFileSync(path.join(sortie, 'comptes.txt'), l.join('\n') + '\n'); console.log(l.join('\n'));
