const Module=require('module'),fs=require('fs'),zlib=require('zlib'),path=require('path');
const W=path.resolve(__dirname,'../..');
const ts=require(W+'/node_modules/typescript');
for(const e of ['.ts','.tsx'])require.extensions[e]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:'commonjs',target:'es2022',jsx:'react',esModuleInterop:true}}).outputText,f);
const R=require(W+'/src/geometry/radiateurs.ts'),B=require(W+'/tools/epreuves/radiateurs.ts');
const dir=process.argv[2], detail=process.argv[3], filtre=process.argv[4];
const ord=[...Object.keys(B.VRAIS),...Object.keys(B.PIEGES)];
const T={};let ms=0,murs=0,pire=0;
for(const f of fs.readdirSync(dir).filter(x=>x.endsWith('.gz'))){
 for(const l of zlib.gunzipSync(fs.readFileSync(dir+'/'+f)).toString().split('\n')){
  if(filtre&&!l.startsWith('{"nom":"'+filtre))continue;
  const s=JSON.parse(l);
  const t0=performance.now();const t=R.avecLesRadiateursLus(s.brut);const dt=performance.now()-t0;ms+=dt;murs+=s.brut.devants.length;pire=Math.max(pire,dt);
  const c=Math.cos(s.cap),n=Math.sin(s.cap);
  const o=(t.objects??[]).map(o=>({...o,c:[o.transform[12]*c+o.transform[14]*n,o.transform[13]+1.4,o.transform[14]*c-o.transform[12]*n],large:o.width,haut:o.height,profond:o.depth,cap:0}));
  const q=B.comparer({objets:o},s.lui);
  const k=s.nom+'|'+s.b;const e=T[k]??={v:0,f:0,n:0,r:{},ec:[]};
  e.v+=q.vrais;e.f+=q.faux;e.n++;
  if(q.ecarts)e.ec.push(q.ecarts);
  for(const x of t.radiateurs??[]){const w=x.raison??'POSÉ';e.r[w]=(e.r[w]??0)+1;}
  if(!(t.radiateurs??[]).length&&s.lui)e.r.VIDE=(e.r.VIDE??0)+1;
  if(detail&&(detail==='tout'||(s.lui?!q.vrais||q.faux:q.faux)))console.log(s.nom,'|',s.b,s.i,'lui',s.lui&&[s.lui.x,s.lui.y,s.lui.z].flat().map(x=>+x.toFixed(2)).join(' '),'P',s.piece.L.toFixed(2),s.piece.P.toFixed(2),'f',s.piece.creux[0].u.concat(s.piece.creux[0].v).map(x=>x.toFixed(2)).join(' '),JSON.stringify((t.radiateurs??[]).map(x=>[x.raison??'POSÉ',x.mur.slice(-1),...['de','a','bas','haut','avance'].map(k=>+x[k].toFixed(2))])),s.lui?'':JSON.stringify(s.piece.pleins.slice(0,3).map(b=>[b.x,b.y,b.z].flat().map(x=>+x.toFixed(2)))));
 }}
const br=[...new Set(Object.keys(T).map(k=>k.split('|')[1]))].sort((a,b)=>B.BRUITS.indexOf(a)-B.BRUITS.indexOf(b));
const tot={};
for(const g of [Object.keys(B.VRAIS),Object.keys(B.PIEGES)]){for(const nom of g){let l=nom.padEnd(32);for(const b of br){const e=T[nom+'|'+b];if(!e){l+=' - |';continue}l+=` ${e.v}v ${e.f}f /${e.n} |`;const z=tot[(g[0]===Object.keys(B.VRAIS)[0]?'V':'P')+b]??={v:0,f:0,n:0};z.v+=e.v;z.f+=e.f;z.n+=e.n;}
 l+=' '+br.map(b=>JSON.stringify(T[nom+'|'+b]?.r??{}).replace(/"/g,'')).join(' ');console.log(l);}}
console.log(JSON.stringify(tot));
const ec=Object.values(T).flatMap(e=>e.ec);['place','largeur','avance','bas','haut'].forEach((q,i)=>{const x=ec.map(e=>100*e[i]).sort((a,b)=>a-b);if(x.length)console.log(q,'p5 med p95',[.05,.5,.95].map(p=>x[Math.floor(p*x.length)].toFixed(1)).join(' '),'cm')});
console.log('ms/mur',(ms/murs).toFixed(1),'pire relevé',pire.toFixed(0));
