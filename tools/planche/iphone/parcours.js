// Écrit le parcours Maestro des vues : node parcours.js <fichier> 
const VUES = require(process.env.PLANCHE ? '../banc/vues-planche.json' : '../banc/vues.json'); const fs = require('fs');
const w = (ms) => `- waitForAnimationToEnd:\n    timeout: ${ms}\n`; let s = 'appId: ${APP_ID}\nname: Planche\n---\n- launchApp\n- runFlow: commun/vers-accueil.yaml\n- runFlow: commun/ouvrir-exemple.yaml\n';
s += '- tapOn: "Visiter"\n- extendedWaitUntil:\n    visible: "Retour au plan"\n    timeout: 60000\n' + w(6000);
s += '- tapOn:\n    text: "Aller dans : Chambre"\n' + w(4000);
if (process.env.PLANCHE) {
  Object.keys(VUES).forEach((nom, k) => { if (k) s += '- tapOn:\n    text: "Aller dans : Chambre"\n' + w(6000); s += `- takeScreenshot: ${nom}\n`; });
  fs.writeFileSync(process.argv[2], s); process.exit(0);
}
// L'app se mesure toute seule, toutes les neuf secondes.
const pause = '- extendedWaitUntil:\n    visible: "Jamais à l’écran"\n    timeout: 9000\n    optional: true\n';
s += '- takeScreenshot: trois-a\n' + pause + pause + '- takeScreenshot: trois-b\n';
for (let k = 0; k < 7; k++) s += pause;
s += '- takeScreenshot: trois-c\n';
fs.writeFileSync(process.argv[2], s);
