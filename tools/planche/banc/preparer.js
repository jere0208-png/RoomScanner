// ESSAI SEULEMENT : l'exemple devient le scan simulé (`?scan=cuisines`, `?scan=entree`), rangée par le code de chaque version.
const fs=require('fs');const d=process.argv[2];const n=d.startsWith('sejour')?'sejour':'cuisine';fs.copyFileSync(__dirname+'/plan-'+n+'.json',d+'/src/data/bains.json');
const f=d+'/src/data/exemple.ts';let s=fs.readFileSync(f,'utf8');const fin='  return { walls: WALLS, openings, rooms, objects, fixtures: FIXTURES_EXEMPLE, ceiling };';if(!s.includes(fin))throw 1;
s=s.replace(fin,"  void openings; void rooms; void objects; void ceiling; return require('./bains.json') as any;");fs.writeFileSync(f,s);
const g=d+'/src/store/scanStore.ts';const t=fs.readFileSync(g,'utf8');if(!t.includes('showTextures: false'))throw 2;fs.writeFileSync(g,t.replaceAll('showTextures: false','showTextures: true'));
