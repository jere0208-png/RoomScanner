// Écrit le parcours Maestro des vues : node parcours.js <fichier>
const VUES = require('../banc/vues.json'); const fs = require('fs');
const w = (ms) => `- waitForAnimationToEnd:\n    timeout: ${ms}\n`; let s = 'appId: ${APP_ID}\nname: Planche\n---\n- launchApp\n- runFlow: commun/vers-accueil.yaml\n- runFlow: commun/ouvrir-exemple.yaml\n';
s += '- tapOn: "Visiter"\n- extendedWaitUntil:\n    visible: "Terminer.*"\n    timeout: 60000\n' + w(6000);
s += '- tapOn:\n    text: "Aller dans : Chambre"\n' + w(4000);
// L'app se mesure toute seule, toutes les neuf secondes.
for (let k = 0; k < 6; k++) s += '- extendedWaitUntil:\n    visible: "Jamais à l’écran"\n    timeout: 10000\n    optional: true\n';
s += '- takeScreenshot: trois\n- tapOn: "Terminer.*"\n';
fs.writeFileSync(process.argv[2], s);
