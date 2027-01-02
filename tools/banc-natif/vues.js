// Écrit vues.json : d'où l'on regarde chaque scène (mètres du plan).
const fs = require('fs'); const plein = (2 * Math.atan(Math.tan((34 * Math.PI) / 180) * (844 / 390)) * 180) / Math.PI;
const de = (nom, [x, y, z], [a, b, c], fov = plein) => ({ nom, camera: [x, y, z, Math.atan2(a - x, c - z), Math.atan2(b - y, Math.hypot(a - x, c - z)), fov] });
const orb = (nom, [x, y, z], haut, tour, demi, recul) => { const h = (haut * Math.PI) / 180, t = (tour * Math.PI) / 180, s = Math.sin(t), c = Math.cos(t); return { nom, orbite: [x, y, z, s * Math.cos(h), Math.sin(h), c * Math.cos(h), -s * Math.sin(h), Math.cos(h), -c * Math.sin(h), demi, recul] }; };
const L = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const de3 = (c) => L[c].map((q) => de(...q));
const M = { meuble: [orb('tout', [4.9, 0.6, 3.3], 52, 4, 5.4, 24), orb('sejour', [2.9, 0.6, 1.9], 52, 10, 2.9, 20)], eau: [orb('grande', [3.6, 0.8, 1.4], 58, 5, 2.4, 20), orb('sejour', [11, 0.6, 1.5], 58, 5, 2.6, 20)] };
const scenes = ['meuble', 'eau'].flatMap((c) => [
  { fichier: `visite-${c}`, nom: `${c}-jour`, vues: de3(c) }, { fichier: `visite-${c}`, nom: `${c}-soir`, soir: true, vues: de3(c) },
  { fichier: `maquette-${c}`, nom: `${c}-maquette`, vues: M[c] }, { fichier: `maquettesoir-${c}`, nom: `${c}-maquettesoir`, soir: true, vues: M[c] },
]);
fs.writeFileSync(__dirname + '/vues.json', JSON.stringify(scenes));
