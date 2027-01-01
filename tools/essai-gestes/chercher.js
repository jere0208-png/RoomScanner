// ESSAI SEULEMENT : dans tout src/, chaque attribut gardé par l'iPhone dont le type admet « rien ».
const ts = require('typescript'); const path = require('path'); const { GARDES } = require('../epreuves/attributsGardes');
const ecrits = new Set([...GARDES, 'transform', 'rotation', 'scale', 'translateX', 'translateY', 'originX', 'originY', 'fontFamily', 'letterSpacing', 'textAnchor']);
const racine = path.resolve(__dirname, '../..'); const lu = ts.parseJsonConfigFileContent(ts.readConfigFile(path.join(racine, 'tsconfig.json'), ts.sys.readFile).config, ts.sys, racine);
const prog = ts.createProgram(lu.fileNames.filter((f) => /\/(src|App)/.test(f) && !/__tests__/.test(f)), { ...lu.options, noEmit: true }); const k = prog.getTypeChecker();
const vide = (t) => !!(t.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null)) || (t.isUnion && t.isUnion() && t.types.some(vide));
let n = 0, vus = 0;
for (const f of prog.getSourceFiles()) { if (!f.fileName.startsWith(racine + '/src')) continue;
  const dessins = new Set(); f.forEachChild((x) => { if (ts.isImportDeclaration(x) && x.moduleSpecifier.text === 'react-native-svg' && x.importClause) { if (x.importClause.name) dessins.add(x.importClause.name.text); const b = x.importClause.namedBindings; if (b && b.elements) b.elements.forEach((e) => dessins.add(e.name.text)); } });
  ['AnimatedCircle', 'AnimatedG', 'AnimatedPolyline', 'RectAnime', 'LigneAViser', 'SousLeMot', 'MotEnVol'].forEach((x) => dessins.add(x));
  const dire = (noeud, mot) => { n++; const { line } = f.getLineAndCharacterOfPosition(noeud.getStart()); console.log(`TROUVE ${path.relative(racine, f.fileName)}:${line + 1} ${mot}`); };
  (function aller(x) { if ((ts.isJsxOpeningElement(x) || ts.isJsxSelfClosingElement(x)) && dessins.has(x.tagName.getText())) { vus++;
      for (const a of x.attributes.properties) { if (ts.isJsxSpreadAttribute(a)) { const t = k.getTypeAtLocation(a.expression); const parts = t.isUnion() ? t.types : [t];
            const noms = new Set(parts.flatMap((p) => p.getProperties().map((q) => q.name)).filter((q) => ecrits.has(q)));
            for (const q of noms) { const la = parts.map((p) => p.getProperty(q)); if (la.some((s) => !s || (s.flags & ts.SymbolFlags.Optional) || vide(k.getTypeOfSymbolAtLocation(s, a)))) dire(a, `<${x.tagName.getText()} {...${a.expression.getText().slice(0, 60)}}> ${q}`); } }
        else if (ecrits.has(a.name.getText()) && a.initializer && ts.isJsxExpression(a.initializer) && vide(k.getTypeAtLocation(a.initializer.expression))) dire(a, `<${x.tagName.getText()} ${a.getText().replace(/\s+/g, ' ').slice(0, 120)}>`); } }
    ts.forEachChild(x, aller); })(f); }
console.log(`TROUVE en tout ${n}, sur ${vus} dessins lus`);
