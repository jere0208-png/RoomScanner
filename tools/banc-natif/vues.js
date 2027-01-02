// Écrit vues.json : d'où l'on regarde chaque scène (mètres du plan).
const fs = require('fs'); const plein = (2 * Math.atan(Math.tan((34 * Math.PI) / 180) * (844 / 390)) * 180) / Math.PI;
const de = (nom, [x, y, z], [a, b, c], fov = plein) => ({ nom, camera: [x, y, z, Math.atan2(a - x, c - z), Math.atan2(b - y, Math.hypot(a - x, c - z)), fov] });
const orb = (nom, [x, y, z], haut, tour, demi, recul) => { const h = (haut * Math.PI) / 180, t = (tour * Math.PI) / 180, s = Math.sin(t), c = Math.cos(t); return { nom, orbite: [x, y, z, s * Math.cos(h), Math.sin(h), c * Math.cos(h), -s * Math.sin(h), Math.cos(h), -c * Math.sin(h), demi, recul] }; };
const V = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).eau.map((q) => de(...q));
const DANS = [de('sousladouche', [2.3, 1.6, 0.75], [3.2, 1.2, 1.2]), de('dansangle', [1.35, 1.6, 0.55], [0.6, 1.1, 2])];
const scenes = [
  { fichier: 'visite-eau', nom: 'jour', sansFoyers: true, vues: [...V, ...DANS] }, { fichier: 'visite-eau', nom: 'soir', mesurer: false, vues: [...V, ...DANS] },
  { fichier: 'maquette-eau', nom: 'maquette', vues: [orb('petite', [1, 0.8, 1.4], 58, 12, 2, 20), orb('grande', [3.6, 0.8, 1.4], 58, 5, 2.4, 20), orb('foncee', [7, 0.8, 1.4], 58, -8, 2.4, 20), orb('sejour', [11, 0.6, 1.5], 58, 5, 2.6, 20), orb('dessus', [6.7, 0, 1.5], 89.9, 0, 8, 24)] },
];
fs.writeFileSync(__dirname + '/vues.json', JSON.stringify(scenes));
