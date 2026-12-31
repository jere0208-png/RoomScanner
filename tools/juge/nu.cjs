// Lance un essai .test.ts hors de jest, bien plus vite : node nu.cjs <racine> <fichier>
const [, , racine, f] = process.argv; const path = require('path'), fs = require('fs'), M = require('module');
const ts = require(path.join(racine, 'node_modules/typescript'));
M._extensions['.ts'] = M._extensions['.tsx'] = (m, n) => m._compile(ts.transpileModule(fs.readFileSync(n, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2022', esModuleInterop: true, jsx: 'react' } }).outputText, n);
global.jest = { mock() {}, fn: (x) => x }; global.it = (_n, g) => { const t = Date.now(); g(); console.log('✓', Date.now() - t); };
require(path.resolve(f));
