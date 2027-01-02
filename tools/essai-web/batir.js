/** Assemble l'app pour le navigateur : node tools/essai-web/batir.js */
const path = require('path'); const fs = require('fs'); const esbuild = require('esbuild');
const ICI = __dirname, APP = path.resolve(ICI, '../..'), D = (f) => path.join(ICI, 'doublures', f);
const alias = { 'react-native': D('react-native.js'), 'react-native-view-shot': D('view-shot.js'),
  'react-native-safe-area-context': D('marges.js'),
  'react-native-room-scan': path.join(APP, 'modules/react-native-room-scan/src/index.ts') };
const greffe = { name: 'echoplan', setup(b) {
  b.onResolve({ filter: /^react-native(-view-shot|-room-scan|-safe-area-context)?$/ }, (a) => ({ path: alias[a.path] }));
  b.onResolve({ filter: /^react-native\/Libraries\// }, () => ({ path: D('vide.js') }));
  // Un tracé devenu touchable après sa création (portes et fenêtres à l'entrée en édition) : l'iPhone le voit, la version web non.
  b.onLoad({ filter: /react-native-svg\/.*\/web\/WebShape\.(js|ts)$/ }, (a) => ({ contents: fs.readFileSync(a.path, 'utf8').replace('if (hasTouchableProperty(props))', 'if (true)'), loader: a.path.endsWith('ts') ? 'ts' : 'js' }));
  // Sur l'iPhone, « none » sur un groupe ne fait pas taire ses enfants (voir `GROUPE_MUET`) ; dans une page web, si : tout le plan était sourd.
  b.onLoad({ filter: /react-native-svg\/.*\/elements\.web\.(js|ts)$/ }, (a) => ({ contents: fs.readFileSync(a.path, 'utf8').replace(/(class G extends WebShape[\s\S]*?)return rest;/, "$1if (rest.pointerEvents === 'none') delete rest.pointerEvents;\n    return rest;"), loader: a.path.endsWith('ts') ? 'ts' : 'js' }));
  // À l'inverse, une VUE muette l'est tout entière sur l'iPhone (`RCTViewComponentView.hitTest` rend nil), dessins compris ; la page web rendait la voix à ses petits-enfants,
  // et le plan caché derrière la 3D prenait les boutons de « Poser sur ce mur ». Si la ligne visée change de forme, on s'arrête : un banc sourd sans le dire fait accuser l'app.
  b.onLoad({ filter: /react-native-web\/.*\/StyleSheet\/compiler\/index\.js$/ }, (a) => { const s = fs.readFileSync(a.path, 'utf8'), vu = /(finalValue = 'none!important';\s*var (\w+) = createDeclarationBlock\(\{\s*pointerEvents: )'none'(\s*\}\);\s*rules\.push\()selector \+ ">\* "/;
    if (!vu.test(s)) throw new Error('react-native-web a changé : la vue muette du banc est à reprendre (batir.js)');
    return { contents: s.replace(vu, `$1'none!important'$3selector + selector + " *"`), loader: 'js' }; });
  // Une image : ce que Metro rend, avec sa vraie taille.
  b.onLoad({ filter: /\.(png|jpg)$/ }, (a) => {
    const x = fs.readFileSync(a.path); let w = 0, h = 0;
    if (a.path.endsWith('png')) { w = x.readUInt32BE(16); h = x.readUInt32BE(20); }
    else for (let i = 2; i < x.length;) { const m = x[i + 1], l = x.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) { h = x.readUInt16BE(i + 5); w = x.readUInt16BE(i + 7); break; } i += 2 + l; }
    return { contents: `module.exports={uri:"data:image/${a.path.endsWith('png') ? 'png' : 'jpeg'};base64,${x.toString('base64')}",width:${w},height:${h}}`, loader: 'js' };
  });
} };
/** La plus récente des sources : on ne rebâtit que si l'app a changé. */
const recent = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((m, e) => Math.max(m, e.isDirectory() ? recent(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).mtimeMs), 0);
async function batirSiBesoin() {
  const js = path.join(ICI, 'dist', 'app.js');
  const sources = Math.max(recent(path.join(APP, 'src')), recent(path.join(ICI, 'doublures')), fs.statSync(path.join(APP, 'App.tsx')).mtimeMs, fs.statSync(__filename).mtimeMs);
  if (!fs.existsSync(js) || fs.statSync(js).mtimeMs < sources) await batir();
}
async function batir() {
  const sortie = path.join(ICI, 'dist'); fs.mkdirSync(sortie, { recursive: true });
  if (!fs.existsSync(D('vide.js'))) fs.writeFileSync(D('vide.js'), 'export default {};\n');
  const r = await esbuild.build({ entryPoints: [D('entree.js')], outfile: path.join(sortie, 'app.js'), write: false, bundle: true, format: 'iife', platform: 'browser',
    jsx: 'automatic', sourcemap: 'linked', keepNames: true, logLevel: 'error', plugins: [greffe], mainFields: ['browser', 'module', 'main'], conditions: ['browser', 'import'],
    resolveExtensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.jsx', '.js', '.mjs', '.json'], loader: { '.js': 'jsx' },
    nodePaths: [path.join(ICI, 'node_modules'), path.join(APP, 'node_modules')], alias: { react: path.join(APP, 'node_modules/react') },
    define: { __DEV__: 'true', 'process.env.NODE_ENV': '"development"', 'process.env.ECHOPLAN_PDF_BRUT': 'undefined', global: 'window' } });
  // Écrit à côté puis renommé : un autre agent peut être en train de lire.
  for (const f of r.outputFiles) { const t = `${f.path}.${process.pid}`; fs.writeFileSync(t, f.contents); fs.renameSync(t, f.path); }
  fs.writeFileSync(path.join(sortie, 'index.html'), `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><title>EchoPlan (essai)</title>
<style>html,body,#app{height:100%;margin:0}body{overflow:hidden;font-family:-apple-system,Inter,sans-serif}#app{display:flex}input,textarea{min-width:0;outline:none}svg{flex-shrink:0;position:relative}*{touch-action:pan-x pan-y}[data-toile],svg,svg *{touch-action:none}</style></head><body><div id="app"></div><script src="app.js"></script></body></html>`);
  return r;
}
module.exports = { batir, batirSiBesoin, DIST: path.join(ICI, 'dist') };
if (require.main === module) batir().then(() => console.log('prêt : tools/essai-web/dist')).catch(() => process.exit(1));
