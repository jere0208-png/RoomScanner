// gaines d'angle lues juste, dans les cinq pièces d'un logement : posées ? et le plan est-il bon ?
const m=require('./log.cjs');const D='./'+process.env.D+'/';const R=require(D+'src/geometry/retoursPoses.js');const N=+(process.env.N||40),G=+(process.env.G||900);
const pieces=w=>m.F.detectRooms(m.F.souderLesMurs(w)).map(p=>p.area);const area=(w,b)=>{const r=m.G.releveSoude(w,b);const d=m.F.detectRooms(r.walls,undefined,r.openings);return m.F.roomParts(r.walls,d.map((x,i)=>({id:'r'+i,name:'',wallIds:x.wallIds}))).map(p=>p.surface?.exact?p.surface:null)};
const V={'7-10':{cloison:[.07,.1]},'15-20':{cloison:[.15,.2]},'un trait':{unTrait:true},'15 mm':{bruit:.015},'dérive 2':{derive:.02},'milieu 7-10':{cloison:[.07,.1],mil:1},'milieu un trait':{unTrait:true,mil:1}};
for(const [nom,p] of Object.entries(V)){if(process.env.V&&!nom.includes(process.env.V))continue;let n=0,po=0,ok=0,casse=0;const ec={},mal=[];for(let i=0;i<N;i++){const h=m.hasard(G+i),{mil,...q}=p;const l=m.L.logement(h,'rien',q);const segs=l.surfaces.map(s=>m.F.toSegment(s));const baies=segs.filter(s=>s.type!=='wall');
 for(let k=0;k<5;k++){const c=l.pieces[k];const e=Math.floor(h.nu()*4),bout=h.nu()<.5;const [A,B]=[c[e],c[(e+1)%4]];const L0=Math.hypot(B[0]-A[0],B[1]-A[1]);const u=[(B[0]-A[0])/L0,(B[1]-A[1])/L0];
  const la=h.entre(.3,.6),av=h.entre(.12,.35);if(L0<la+.8)continue;const g0=mil?h.entre(.35,L0-la-.35):bout?0:L0-la;
  // le mur du relevé qui porte cette face
  const M=[(A[0]+B[0])/2,(A[1]+B[1])/2];const w=segs.filter(s=>s.type==='wall').map(s=>{const L=Math.hypot(s.b.x-s.a.x,s.b.z-s.a.z),v=[(s.b.x-s.a.x)/L,(s.b.z-s.a.z)/L];const par=Math.abs(v[0]*u[0]+v[1]*u[1]);const t=(M[0]-s.a.x)*v[0]+(M[1]-s.a.z)*v[1];const d=Math.abs((M[1]-s.a.z)*v[0]-(M[0]-s.a.x)*v[1]);return{s,L,v,par,t,d}}).filter(x=>x.par>.95&&x.t>0&&x.t<x.L&&x.d<.12&&(p.unTrait||s0(x.s,k))).sort((a,b)=>a.d-b.d)[0];
  function s0(s,k){return s.id.slice(7,8)===String(k)}
  if(!w)continue;const pr=q=>(q[0]-w.s.a.x)*w.v[0]+(q[1]-w.s.a.z)*w.v[1];const pt=t=>[A[0]+u[0]*t,A[1]+u[1]*t];const [d0,d1]=[pr(pt(g0)),pr(pt(g0+la))].sort((a,b)=>a-b);
  const inN=[-u[1],u[0]];const cote=Math.sign(inN[0]*-w.v[1]+inN[1]*w.v[0]);
  // une baie dessus : on passe
  const B0=pt(g0),B1=pt(g0+la);if(baies.some(b=>{const f=q=>(q[0]-A[0])*u[0]+(q[1]-A[1])*u[1];const x=[f([b.a.x,b.a.z]),f([b.b.x,b.b.z])].sort((a,b)=>a-b);const d=Math.abs((b.a.x-A[0])*inN[0]+(b.a.z-A[1])*inN[1]);const d2=Math.abs((b.b.x-A[0])*inN[0]+(b.b.z-A[1])*inN[1]);return (d<.3||d2<.3)&&x[1]>g0-.1&&x[0]<g0+la+.1}))continue;
  n++;const lu=[{mur:w.s.id,etat:'retour',vu:1,longueur:w.L,cote,place:[(w.s.a.x+w.s.b.x)/2,(w.s.a.z+w.s.b.z)/2,...w.v],retours:[{type:'saillie',de:Math.max(0,d0),a:Math.min(w.L,d1),avance:av}],doutes:[]}];
  const r=R.poserLesRetours(segs,lu,pieces);if(!r.poses){for(const x in r.ecartes)ec[x]=(ec[x]??0)+1;if(mal.length<6)mal.push([G+i,k,e,bout?0:1,Object.keys(r.ecartes)[0]].join(':'));continue}po++;
  const av0=area(segs.filter(s=>s.type==='wall'),baies),ap=area(r.murs.filter(s=>s.type==='wall'),baies);const cx=c.reduce((s,q)=>s+q[0],0)/4,cz=c.reduce((s,q)=>s+q[1],0)/4;
  const S=(x)=>x.filter(Boolean).map(s=>s.area).sort((a,b)=>a-b);const dt=S(av0).reduce((a,b)=>a+b,0)-S(ap).reduce((a,b)=>a+b,0);
  const pip=(P)=>{let r=false;for(let i=0,j=P.length-1;i<P.length;j=i++){if((P[i].z>cz)!==(P[j].z>cz)&&cx<(P[j].x-P[i].x)*(cz-P[i].z)/(P[j].z-P[i].z)+P[i].x)r=!r}return r};const sienne=ap.filter(Boolean).find(s=>pip(s.pts)&&Math.abs(s.area-(m.aire(c)-la*av))<(p.derive?.5:.3));
  if(S(ap).length<S(av0).length)casse++;if(S(ap).length===S(av0).length&&Math.abs(dt-la*av)<.06&&sienne)ok++;else if(mal.length<6)mal.push([G+i,k,e,bout?0:1,'faux',dt.toFixed(2),(la*av).toFixed(2)].join(':'))}}
 console.log(process.env.D,nom.padEnd(16),n,'gaines, posées',po,'| plan juste',ok,'| pièce perdue',casse,JSON.stringify(ec),mal.join(' '))}
