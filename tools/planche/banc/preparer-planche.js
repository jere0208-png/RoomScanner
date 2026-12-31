const fs=require('fs');const f=process.argv[2]+'/src/data/exemple.ts';let s=fs.readFileSync(f,'utf8');
const i=s.indexOf("  meuble('frigo',"), j=s.indexOf("  // Chambre — le lit");
if(i<0||j<0) throw 1;
s=s.slice(0,i)+`  meuble('biblio', 0.45, 4.2 - NU - 0.142),
  { ...meuble('biblio', 1.3, 4.2 - NU - 0.142), teinte: '#4B3527' },
  { ...meuble('biblio', 2.5, 4.2 - NU - 0.222), id: 'large', width: 1.5, depth: 0.44 },
  meuble('casiers4', 0.197, 1.9, 1),
  meuble('etagereBureau', 0.127, 3.15, 1),
  meuble('etagereFlottante', 0.112, 0.6, 1),
`+s.slice(j);
fs.writeFileSync(f,s);
