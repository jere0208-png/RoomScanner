"""coulissant.py nom=dossier ... : additionne les lots, une ligne par famille et condition, versions côte à côte."""
import glob,json,sys
T={}
V=[]
for a in sys.argv[1:]:
    v,d=a.split('=');V.append(v)
    for f in glob.glob(d+'/g*.json'):
        for k,x in json.load(open(f)).items():
            t=T.setdefault(k,{}).setdefault(v,dict(n=0,lues=0,marquees=0,panneaux=0,faux=0,juste=0))
            for q in t: t[q]+=x[q]
S={}
for k,vs in T.items():
    fam=k.split(' | ')[0]
    for v,t in vs.items():
        s=S.setdefault(fam,{}).setdefault(v,dict.fromkeys(t,0))
        for q in t: s[q]+=t[q]
for nom,D in (('PAR FAMILLE, toutes conditions',S),('DETAIL',T)):
    print('#####',nom)
    for k,vs in D.items(): print(k,'|',' || '.join(f"{v} n{t['n']} "+' '.join(f'{q}:{t[q]}' for q in t if q!='n' and t[q]) for v,t in vs.items()))
