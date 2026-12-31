const VUES=require('../banc/vues.json'),fs=require('fs');const w=(ms)=>`- waitForAnimationToEnd:\n    timeout: ${ms}\n`;
let s='appId: ${APP_ID}\nname: Planche\n---\n- launchApp\n- runFlow: commun/vers-accueil.yaml\n- runFlow: commun/ouvrir-exemple.yaml\n- tapOn: "Visiter"\n- extendedWaitUntil:\n    visible: "Retour au plan"\n    timeout: 60000\n'+w(6000);
if(process.argv[3]){s+='- takeScreenshot: tot\n- extendedWaitUntil:\n    visible: "Jamais à l’écran"\n    timeout: 15000\n    optional: true\n- takeScreenshot: tard\n';fs.writeFileSync(process.argv[2],s);process.exit(0);}
Object.keys(VUES).forEach((n)=>{s+='- tapOn:\n    text: "Aller dans : Chambre"\n'+w(6000)+`- takeScreenshot: ${n}\n`;});fs.writeFileSync(process.argv[2],s);
