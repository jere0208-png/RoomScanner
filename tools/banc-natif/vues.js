// Écrit vues.json : d'où l'on regarde chaque scène (mètres du plan).
const fs = require('fs'); const plein = (2 * Math.atan(Math.tan((34 * Math.PI) / 180) * (844 / 390)) * 180) / Math.PI;
const de = (nom, [x, y, z], [a, b, c], fov = plein) => ({ nom, camera: [x, y, z, Math.atan2(a - x, c - z), Math.atan2(b - y, Math.hypot(a - x, c - z)), fov] });
const orb = (nom, [x, y, z], haut, tour, demi, recul) => { const h = (haut * Math.PI) / 180, t = (tour * Math.PI) / 180, s = Math.sin(t), c = Math.cos(t); return { nom, orbite: [x, y, z, s * Math.cos(h), Math.sin(h), c * Math.cos(h), -s * Math.sin(h), Math.cos(h), -c * Math.sin(h), demi, recul] }; };
const T3 = [orb('dessus', [4, 0, 3], 89.9, 0, 9, 24), orb('penchee', [4, 0.6, 3], 52, 25, 7, 24), orb('couchee', [4, 0.8, 3], 24, -35, 6, 24), orb('pres', [2, 0.5, 1.6], 45, 15, 3, 18)];
const VIS = [de('cuisine', [2.4, 1.6, 2.9], [0.9, 0.95, 0.3]), de('salon', [1.2, 1.6, 3.2], [4.4, 0.8, 1.2]), de('chambre', [5.5, 1.6, 2.9], [7, 0.7, 1]), de('sde', [6.3, 1.6, 5.5], [6.15, 0.9, 3.7]), de('entree', [3.8, 1.6, 4.6], [3.7, 1.2, 6])];
const decor = JSON.parse(fs.readFileSync(__dirname + '/decor.json', 'utf8'));
const scenes = [
  { fichier: 'maquette-light', vues: T3 }, { fichier: 'maquette-dark', mesurer: false, vues: T3.slice(1, 3) },
  { fichier: 'decorer-light', ouverte: true, taille: [354, 245], vues: [{ nom: 'face', orbite: decor }, orb('tourne', [2.465, 1.25, 2.065], 40, 140, 3.69, 16.95)] }, { fichier: 'decorer-dark', ouverte: true, mesurer: false, taille: [354, 245], vues: [{ nom: 'face', orbite: decor }] },
  { fichier: 'visite-light', nom: 'visite-jour', sansFoyers: true, vues: VIS }, { fichier: 'visite-light', nom: 'visite-soir', mesurer: false, vues: VIS }, { fichier: 'visite-dark', mesurer: false, vues: VIS.slice(0, 1) },
  { fichier: 'visite-cuisines', vues: [de('evier', [3.3, 1.6, 1.7], [3.6, 1.2, 0.25]), de('angle', [3.2, 1.6, 1.9], [4.5, 1.15, 0.5]), de('plaque', [3.1, 1.6, 2.2], [4.6, 1.25, 1.7]), de('ligne', [6.5, 1.6, 3.0], [6.5, 1.15, 0.2]), de('colonne', [1.9, 1.6, 2.6], [0.9, 1.15, 0.2]), de('robinet', [3.0, 1.5, 1.2], [3.25, 1.0, 0.2], 50), de('hotte', [3.4, 1.55, 1.9], [4.7, 1.7, 1.7], 60), de('poignees', [2.2, 1.3, 1.6], [1.9, 0.75, 0.6], 45)] },
  { fichier: 'maquette-cuisines', vues: [orb('penchee', [4, 0.6, 2.1], 45, 25, 5.5, 20)] },
  { fichier: 'visite-sejour', vues: [de('tele', [6.6, 1.6, 2.9], [6.6, 0.8, 0.2]), de('etageres', [7.4, 1.6, 2.3], [9.3, 1.0, 1.4]), de('armoire', [1.9, 1.6, 3.0], [2.85, 0.95, 0.2]), de('commode', [2.3, 1.6, 2.3], [1.35, 0.55, 3.9])] },
  { fichier: 'visite-bains', vues: [de('lavabo', [1.6, 1.6, 1.0], [0.6, 0.9, 2.2]), de('baignoire', [0.9, 1.6, 1.6], [2.2, 0.8, 0.4]), de('deux', [4.9, 1.6, 1.7], [5.5, 0.9, 0.2]), de('robinet', [0.9, 1.45, 1.3], [0.64, 0.95, 2.2], 50)] },
  { fichier: 'maquette-light', nom: 'tenu', vues: ['tenir', 'bouger', 'estomper', 'effacer', 'revenir', 'lacher'].map((geste) => ({ ...orb(geste, [4, 0.5, 3.4], 45, 25, 3.2, 18), geste })) },
  { fichier: 'visite-poses', vues: [de('commode', [5.9, 1.55, 1.9], [5.5, 1.0, 0.3], 62), de('tele', [6.6, 1.5, 1.9], [7.1, 0.6, 0.3], 62), de('chevet', [8.1, 1.45, 1.5], [8.6, 0.6, 0.3], 62), de('bureau', [1.6, 1.5, 1.7], [1.3, 0.8, 0.3], 62), de('microondes', [2.5, 1.55, 1.7], [3.05, 1.0, 0.3], 62)] },
  { fichier: 'visite-entree', vues: [de('entree', [0.8, 1.6, 1.4], [2.4, 1.0, 0.3]), de('buanderie', [4.9, 1.6, 1.8], [4.6, 1.0, 0.3])] },
];
fs.writeFileSync(__dirname + '/vues.json', JSON.stringify(scenes));
