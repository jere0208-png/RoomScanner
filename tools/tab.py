# tab.py motif A.json B.json ... : par cas (et par condition avec -c), vide/trop de chaque
import json,sys,re
args=sys.argv[1:]; par=False
if args[0]=='-c': par=True; args=args[1:]
T=[]; 
for f in args:
    d={}
    for l in (x for x in open(f) if x.strip()):
        o=json.loads(l); d[(o['nom'],o['cond'],o['dit'],o['g'])]=o
    T.append(d)
ks=sorted({(k[0],k[1] if par else '') for d in T for k in d})
tot=[[0,0] for _ in T]
print('%-44s %5s  '%('cas','n')+'  '.join('%-11s'%('v/t '+a.split('/')[-1][:7]) for a in args))
for c,co in ks:
    row=[]
    for i,d in enumerate(T):
        s=[o for k,o in d.items() if k[0]==c and (not par or k[1]==co)]
        v,t=sum(o['vide'] for o in s),sum(o['trop'] for o in s); tot[i][0]+=v; tot[i][1]+=t
        n=len(s); row.append('%-11s'%('%d / %d'%(v,t)))
    print('%-44s %5d  '%((c+' '+co)[:44],n)+'  '.join(row))
print('TOTAL',tot)
