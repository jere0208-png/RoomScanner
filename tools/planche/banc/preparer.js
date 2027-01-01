// ESSAI SEULEMENT : le séjour de l'exemple reçoit la cuisine, une table et deux chaises.
const fs=require('fs');const f=process.argv[2]+'/src/data/exemple.ts';let s=fs.readFileSync(f,'utf8');const i=s.indexOf("  meuble('frigo',"),j=s.indexOf("  // Chambre — le lit");if(i<0||j<0)throw 1;
const L=[['ll',.4,3.83,0,{color:'#6E685C'}],['evier',1.0,3.83,0,{width:.59}],['evier',1.95,3.83,0],['evierDouble',3.35,3.83,0]];
s=s.slice(0,i)+L.map(([k,x,z,q,o],a)=>`  { ...meuble('${k}', ${x}, ${z}, ${q}), id: '${k}-e${a}', ...(${JSON.stringify(o||{})}) },\n`).join('')+s.slice(j);fs.writeFileSync(f,s);

const g=process.argv[2]+'/src/store/scanStore.ts';const t=fs.readFileSync(g,'utf8');if(!t.includes('showTextures: false'))throw 2;fs.writeFileSync(g,t.replaceAll('showTextures: false','showTextures: true'));
