// ESSAI SEULEMENT : « Aller dans : Chambre » passe d'une vue de la planche à la suivante.
const fs = require('fs'); const path = require('path'); const VUES = require('../banc/vues.json');
const f = path.join(process.argv[2], 'src/components/Exploration.tsx'); let s = fs.readFileSync(f, 'utf8');
const de = 'pose.current = { x: d.at.x, z: d.at.z, lacet: Math.PI / 2 - d.yaw, tangage: TANGAGE_DEPART };';
if (!s.includes(de)) throw new Error('introuvable');
const l = Object.values(VUES).map(({ de: [x, z], vers: [a, b, c] }) => ({ x, z, lacet: Math.atan2(a - x, c - z), tangage: Math.atan2(b - 1.6, Math.hypot(a - x, c - z)) }));
s = s.replace(de, `const VUES_D_ESSAI = ${JSON.stringify(l)}; const suite = globalThis as unknown as { rangDeVue?: number }; suite.rangDeVue = ((suite.rangDeVue ?? -1) + 1) % VUES_D_ESSAI.length;\n      pose.current = VUES_D_ESSAI[suite.rangDeVue];`);
fs.writeFileSync(f, s);
