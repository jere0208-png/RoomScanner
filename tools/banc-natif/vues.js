// Écrit vues.json : d'où l'on regarde chaque scène (mètres du plan).
const fs = require('fs'); const plein = (2 * Math.atan(Math.tan((34 * Math.PI) / 180) * (844 / 390)) * 180) / Math.PI;
const de = (nom, [x, y, z], [a, b, c], fov = plein) => ({ nom, camera: [x, y, z, Math.atan2(a - x, c - z), Math.atan2(b - y, Math.hypot(a - x, c - z)), fov] });
const orb = (nom, [x, y, z], haut, tour, demi, recul) => { const h = (haut * Math.PI) / 180, t = (tour * Math.PI) / 180, s = Math.sin(t), c = Math.cos(t); return { nom, orbite: [x, y, z, s * Math.cos(h), Math.sin(h), c * Math.cos(h), -s * Math.sin(h), Math.cos(h), -c * Math.sin(h), demi, recul] }; };
const T3 = [orb('dessus', [4, 0, 3], 89.9, 0, 9, 24), orb('penchee', [4, 0.6, 3], 52, 25, 7, 24), orb('couchee', [4, 0.8, 3], 24, -35, 6, 24), orb('pres', [2, 0.5, 1.6], 45, 15, 3, 18)];
const VIS = [de('cuisine', [2.4, 1.6, 2.9], [0.9, 0.95, 0.3]), de('salon', [1.2, 1.6, 3.2], [4.4, 0.8, 1.2]), de('chambre', [5.5, 1.6, 2.9], [7, 0.7, 1]), de('sde', [6.3, 1.6, 5.5], [6.15, 0.9, 3.7]), de('entree', [3.8, 1.6, 4.6], [3.7, 1.2, 6])];
const decor = JSON.parse(fs.readFileSync(__dirname + '/decor.json', 'utf8'));
const V = (c) => JSON.parse(fs.readFileSync(__dirname + '/vues-' + c + '.json', 'utf8')).map(([n, o, v]) => de('p' + n, o, v)); const [VT3, VST] = [V('t3'), V('studio')];
const scenes = [
  { fichier: 'maquette-light', vues: T3 }, { fichier: 'maquette-t3', vues: [T3[1]] },
  { fichier: 'visite-light', nom: 'visite-jour', sansFoyers: true, vues: VIS }, { fichier: 'visite-light', nom: 'visite-soir', mesurer: false, vues: VIS },
  { fichier: 'visite-t3', vues: VT3 }, { fichier: 'visite-studio', vues: VST },
];
fs.writeFileSync(__dirname + '/vues.json', JSON.stringify(scenes));
