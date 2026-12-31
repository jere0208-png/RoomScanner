// faux par logement : D=<build> N=40 G=90001 C='net' node pieges.cjs
const D='./'+process.env.D+'/',N=+(process.env.N||20),G=+(process.env.G||90001);
const L=require(D+'tools/epreuves/logementFilme.js'),M=require(D+'tools/epreuves/scenesDesMurs.js'),{hasard}=require(D+'tools/epreuves/scenesDuScan.js');
for(const c of (process.env.C||'net;flou 1 px, dérive ±2 cm;scan court').split(';'))for(const declares of (process.env.DE||'0,1').split(',').map(Number))for(const enPlus of [undefined,...M.PIEGES_DU_JUGE,...M.RETOURS].filter((_,i)=>!process.env.PART||i%4===+process.env.PART)){
 const t0=Date.now();const t=L.mesurerLesLogements(hasard(G),N,{enPlus,declares,reglages:M.CONDITIONS_MUR[c]});
 console.log(c.padEnd(24),declares?'tous ':'aucun',(enPlus??'rien').padEnd(15),'faux/logement',t.parLogement.toFixed(2),'touchés',t.avecFaux+'/'+N,'justes',t.justes,'posés',t.poses,'doutes',t.doutes,JSON.stringify(t.fauxPar),((Date.now()-t0)/1000).toFixed(0)+' s')}
