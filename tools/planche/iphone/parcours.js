// Écrit le parcours Maestro des vues : node parcours.js <fichier>
const VUES = require('../banc/vues.json'); const fs = require('fs');
const w = (ms) => `- waitForAnimationToEnd:\n    timeout: ${ms}\n`; let s = 'appId: ${APP_ID}\nname: Planche\n---\n- launchApp\n- runFlow: commun/vers-accueil.yaml\n- runFlow: commun/ouvrir-exemple.yaml\n';
s += '- tapOn: "3D"\n' + w(10000) + '- takeScreenshot: maquette\n- tapOn: "2D"\n' + w(5000);
s += '- tapOn: "Visiter"\n- extendedWaitUntil:\n    visible: "Terminer.*"\n    timeout: 30000\n' + w(9000) + '- takeScreenshot: entree\n';
for (const nom of Object.keys(VUES)) s += '- tapOn:\n    text: "Aller dans : Chambre"\n' + w(5000) + '- extendedWaitUntil:\n    notVisible: "Jamais à l’écran"\n    timeout: 3000\n' + w(4000) + `- takeScreenshot: ${nom}\n`;
s += '- tapOn: "Terminer.*"\n' + w(5000) + '- tapOn: "Meubler"\n' + w(8000) + '- takeScreenshot: vignettes\n';
fs.writeFileSync(process.argv[2], s);
// Second lot sous les lampes.
