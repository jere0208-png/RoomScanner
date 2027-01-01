const [,,sortie,quoi]=process.argv;const VUES=require('../banc/vues-'+quoi+'.json'),fs=require('fs');const w=(ms)=>`- waitForAnimationToEnd:\n    timeout: ${ms}\n`;
let s='appId: ${APP_ID}\nname: Planche\n---\n- launchApp\n- runFlow: commun/vers-accueil.yaml\n- runFlow: commun/ouvrir-exemple.yaml\n- tapOn: "Visiter"\n- extendedWaitUntil:\n    visible: "Retour au plan"\n    timeout: 60000\n'+w(6000);
Object.keys(VUES).forEach((n)=>{s+=`- tapOn:\n    text: "Aller dans : ${quoi==='entree'?'Pièce 1':'Cuisine'}"\n`+w(6000)+`- takeScreenshot: ${n}\n`;});fs.writeFileSync(sortie,s);
