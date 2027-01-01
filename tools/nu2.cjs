// lance un essai .test.ts sans jest, modules natifs bouchonnés, transpilation en cache
const [, , racine, f] = process.argv; const path=require('path'),fs=require('fs'),M=require('module'),cr=require('crypto');
const ts=require(process.cwd()+'/node_modules/typescript');const C=__dirname+'/cache2/';fs.mkdirSync(C,{recursive:true});
M._extensions['.ts']=M._extensions['.tsx']=(m,n)=>{const s=fs.readFileSync(n,'utf8'),k=C+cr.createHash('md5').update(s).digest('hex')+'.js';let o;if(fs.existsSync(k))o=fs.readFileSync(k,'utf8');else{o=ts.transpileModule(s,{compilerOptions:{module:'commonjs',target:'es2022',esModuleInterop:true,jsx:'react'},fileName:n}).outputText;const t=k+process.pid;fs.writeFileSync(t,o);fs.renameSync(t,k)}m._compile(o,n)};
for(const x of ['.png','.jpg','.svg','.glb','.wav','.mp3'])M._extensions[x]=(m)=>{m.exports=1};
const bouchon=()=>new Proxy(function(){},{get:(t,p)=>p==='__esModule'?false:p==='default'?B:p===Symbol.toPrimitive?()=>'':p==='then'?undefined:p==='OS'?'ios':B,apply:()=>B,construct:()=>B});const B=bouchon();
const vrai=M._load;M._load=function(q,...a){if(/^react-native-room-scan$/.test(q))return vrai.call(this,path.join(racine,'modules/react-native-room-scan/src/index.ts'),...a);
 if(/async-storage/.test(q))return {__esModule:true,default:{getItem:async()=>null,setItem:async()=>{},removeItem:async()=>{}}};if(/^(react-native|@react-native|expo|@shopify)/.test(q))return B;return vrai.call(this,q,...a)};
global.__DEV__=false;global.jest={mock(){},fn:(x)=>x};global.it=(_n,g)=>{const t=Date.now();g();console.log('✓',Date.now()-t)};global.describe=(_,g)=>g();
require(path.resolve(f));if(!process.env.RACINE)setTimeout(()=>process.exit(0),10);
