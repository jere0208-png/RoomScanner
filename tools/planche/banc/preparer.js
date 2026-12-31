// ESSAI SEULEMENT : trois bibliothèques dans le séjour (ou aucune), pour mesurer ce qu'elles coûtent.
const fs=require('fs');const [,,d,sans]=process.argv;const f=d+'/src/data/exemple.ts';let s=fs.readFileSync(f,'utf8');
const i=s.indexOf("  meuble('frigo',"), j=s.indexOf("  // Chambre — le lit");
if(i<0||j<0) throw 1;
s=s.slice(0,i)+(sans?'':[0.45,1.3,2.15].map((x,k)=>`  { ...meuble('biblio', ${x}, 4.2 - NU - 0.142), id: 'biblio-t${k}' },\n`).join(''))+s.slice(j);
fs.writeFileSync(f,s);
