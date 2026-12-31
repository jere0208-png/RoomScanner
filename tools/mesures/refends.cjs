// Le bout de cloison : que devient-il au plan ? D=<build> N=200 node refends.cjs
const D='./'+process.env.D+'/',N=+(process.env.N||200),G0=+(process.env.G||70000);
const F=require(D+'src/geometry/floorplan.js'),G=require(D+'src/geometry/logique.js'),R=require(D+'src/geometry/retoursPoses.js'),M=require(D+'tools/epreuves/retoursDeRoomPlan.js'),{hasard}=require(D+'tools/epreuves/scenesDuScan.js');
const pieces=w=>F.detectRooms(F.souderLesMurs(w)).map(p=>p.area);
const refend=([L,l],e,b,x)=>[[0,0],[x,0],[x,b],[x+e,b],[x+e,0],[L,0],[L,l],[0,l]];
const juger=(surfaces,retours,v)=>{
  let segs=surfaces.map(s=>F.toSegment(s));let poses=null,ecartes='';
  if(retours){const r=R.poserLesRetours(segs,retours,pieces);poses=r.poses;ecartes=Object.keys(r.ecartes).join();segs=r.murs}
  const w=G.releveSoude(segs,[]).walls;const d=F.detectRooms(w,undefined,[]);
  const p=F.roomParts(w,d.map((x,i)=>({id:'r'+i,name:'',wallIds:x.wallIds})));
  const s=p.length===1&&p[0].surface?p[0].surface:null;
  const contour=refend(v.taille,v.e,v.b,v.x);
  // Le mur mort : ni un bord de la pièce, ni un mur du tour.
  const [L,l]=v.taille;const dedans=w.filter(o=>{const m={x:(o.a.x+o.b.x)/2,z:(o.a.z+o.b.z)/2};return m.x>.25&&m.x<L-.25&&m.z>.04&&m.z<l-.25&&Math.abs(o.b.z-o.a.z)>Math.abs(o.b.x-o.a.x)});
  const un=dedans.length===1?dedans[0]:null;const long=un&&Math.hypot(un.b.x-un.a.x,un.b.z-un.a.z);const axe=un&&(un.a.x+un.b.x)/2;const bout=un&&Math.max(un.a.z,un.b.z);const pied=un&&Math.min(un.a.z,un.b.z);
  return {n:p.length,exact:!!s?.exact,contour:!!s&&M.contourTenu(contour,s.pts),contourLarge:!!s&&M.contourTenu(contour,s.pts,.08),aire:s?s.area-(L*l-v.e*v.b):null,traits:dedans.length,axe:un?axe-(v.x+v.e/2):null,bout:un?bout-v.b:null,pied,ep:un?(un.epaisseur??0)-v.e:null,deux:!!un?.deuxFaces,poses,ecartes,pts:s?.pts.length,murs:w}};
const med=(xs)=>{const t=xs.filter(x=>x!==null&&x!==undefined).map(Math.abs).sort((a,b)=>a-b);const f=q=>t.length?(t[Math.min(t.length-1,Math.floor(q*t.length))]*100).toFixed(1):'-';return f(.5)+'/'+f(.95)+'/'+f(1)};
for(const bruit of [.004,.008,.015])for(const [ne,e0,e1] of [['5-10 cm',.05,.1],['10-20 cm',.1,.2]])for(const [nb,b0,b1] of [['20-40 cm',.2,.4],['40-65 cm',.4,.65],['65-120 cm',.65,1.2]])for(const mode of ['trois faces','sans le bout','un trait','lu et posé']){
  const T=[];for(let i=0;i<N;i++){const h=hasard(G0+i);const v={taille:[h.entre(3.6,5),h.entre(2.8,4)],e:h.entre(e0,e1),b:h.entre(b0,b1)};v.x=h.entre(1,v.taille[0]-1.4);
    let r;if(mode==='lu et posé'){const q=M.lissee('refend',v.taille,0,v.b,v.x,h,bruit);const a=q.retours[0].retours[0],L=v.taille[0];/* lissee suppose 10 cm */ if(q.retours[0].cote===1)a.a+=v.e-.1;else a.de-=v.e-.1;r=juger(q.surfaces,q.retours,v)}
    else if(mode==='un trait'){const tour=M.mursDe([[0,0],[v.taille[0],0],v.taille,[0,v.taille[1]]],h,bruit);const seul=M.mursDe([[v.x+v.e/2,0],[v.x+v.e/2,v.b]],h,bruit)[0];r=juger([...tour,{...seul,id:'00000001'+seul.id.slice(8)}],null,v)}
    else r=juger(M.mursDe(refend(v.taille,v.e,v.b,v.x),h,bruit,mode==='sans le bout'?e1+.02:0),null,v);T.push({...r,v,i})}
  const c=f=>T.filter(f).length;
  const [vu]=[r=>r.contourLarge];const bon=r=>r.n===1&&r.exact&&(vu(r)&&r.traits===2)||r.n===1&&r.exact&&r.traits===1&&Math.abs(r.axe)<.03&&Math.abs(r.bout)<.05&&(mode==='un trait'||Math.abs(r.ep)<.03)&&r.pied<.12;
  console.log(String(bruit*1000).padStart(2)+' mm',ne,nb.padEnd(9),mode.padEnd(12),'/'+N,'| bon',c(bon),'| contour exact',c(r=>r.contour),'| pièce fermée',c(r=>r.exact&&r.n===1),'| traits 0/1/2+',c(r=>r.traits===0)+'/'+c(r=>r.traits===1)+'/'+c(r=>r.traits>1),'| cm méd/95e/pire axe',med(T.map(r=>r.axe)),'bout',med(T.map(r=>r.bout)),'ép',med(T.map(r=>r.ep)),'| aire dm² (x100)',med(T.map(r=>r.aire)),mode==='lu et posé'?'| posés '+c(r=>r.poses>0)+' '+[...new Set(T.map(r=>r.ecartes))].join():'');
  if(process.env.X)for(const r of T.filter(r=>!bon(r)).slice(0,+process.env.X))console.log('   ',G0+r.i,JSON.stringify({e:+r.v.e.toFixed(3),b:+r.v.b.toFixed(3),x:+r.v.x.toFixed(2),n:r.n,ex:r.exact,t:r.traits,axe:r.axe?.toFixed(3),bout:r.bout?.toFixed(3),pied:r.pied?.toFixed(3),ep:r.ep?.toFixed(3),aire:r.aire?.toFixed(3),pts:r.pts}),r.murs.filter(w=>Math.abs(w.a.z)<1.3&&Math.abs(w.b.z)<1.3).map(w=>[w.a.x,w.a.z,w.b.x,w.b.z].map(q=>q.toFixed(2)).join(',')+(w.deuxFaces?' e'+w.epaisseur.toFixed(2):'')).join(' ; '))}

if(process.env.TRACE)for(const g of process.env.TRACE.split(',').map(Number)){const h=hasard(g);const v={taille:[h.entre(3.6,5),h.entre(2.8,4)],e:h.entre(.05,.1),b:h.entre(.2,.4)};v.x=h.entre(1,v.taille[0]-1.4);const tour=M.mursDe([[0,0],[v.taille[0],0],v.taille,[0,v.taille[1]]],h,.008);const seul=M.mursDe([[v.x+v.e/2,0],[v.x+v.e/2,v.b]],h,.008)[0];
 let w=[...tour,{...seul,id:'00000001'+seul.id.slice(8)}].map(s=>F.toSegment(s));console.log('TRACE',g,JSON.stringify(v));for(const e of ['preEquerrage','fusionnerMursDoubles','weldCorners','epaisseursAccordees','joindreLesCoins','prolongerLesBouts','splitAtJunctions','mergeColinear']){if(!F[e]){console.log(e,'non exporte');continue}w=F[e](w);console.log('  ',e,w.map(x=>[x.a.x,x.a.z,x.b.x,x.b.z].map(q=>q.toFixed(3)).join(',')).join(' ; '))}}
