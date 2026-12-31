// ESSAI SEULEMENT : le séjour de l'exemple reçoit la cuisine, une table et deux chaises.
const fs=require('fs');const f=process.argv[2]+'/src/data/exemple.ts';let s=fs.readFileSync(f,'utf8');const i=s.indexOf("  meuble('frigo',"),j=s.indexOf("  // Chambre — le lit");if(i<0||j<0)throw 1;
const L=[['colonneFour',.4,3.83,0],['meubleBas',1.0,3.83,0],['evier',1.7,3.83,0],['lv',2.4,3.83,0],['plaque',3.0,3.83,0],['meubleBas80',3.7,3.83,0],['meubleHaut',1.1,3.95,0],['hotteInclinee',3.0,3.93,0],['meubleHaut',3.9,3.95,0],['tableRepas',1.1,.8,2],['chaise',2.45,1.2,2],['chaise',3.5,1.0,3],['tableRonde',4.1,2.1,0]];
s=s.slice(0,i)+L.map(([k,x,z,q],a)=>`  { ...meuble('${k}', ${x}, ${z}, ${q}), id: '${k}-e${a}' },\n`).join('')+s.slice(j);fs.writeFileSync(f,s);
