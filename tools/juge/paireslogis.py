"""paires.py AVANT_DIR APRES_DIR : par cas, ce qui change d'une version à l'autre, et les premiers logements abîmés."""
import json,sys,os,glob
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from jugelogis import un
G=('erreur','perdue','fondue','coupee','enTrop','porteAbsente','porteMal');T=G+('sansSol','fausse','murFaux','murManque','porteLoin','porteDouble','nomFaux','nomCourt','metreOubli','metreTrop')
n1,n2=sys.argv[1:3];R={}
for f in sorted(glob.glob(n1+'/*.json')):
    g=os.path.basename(f);A=json.load(open(f));B=json.load(open(n2+'/'+g)) if os.path.exists(n2+'/'+g) else {}
    for k in A:
        for i,(a,b) in enumerate(zip(A[k],B.get(k,[]))):
            r=R.setdefault(k,{'n':0,'ch':0,'q':{},'ex':[]});r['n']+=1
            if json.dumps({z:a.get(z) for z in'rwo'})!=json.dumps({z:b.get(z) for z in'rwo'}): r['ch']+=1
            u,v=un(a),un(b)
            for q in T:
                z=r['q'].setdefault(q,[0,0,0,0]);z[0]+=q in u;z[1]+=q in v;z[2]+=(q in u and q not in v);z[3]+=(q in v and q not in u)
            pire=[q for q in T if q in v and q not in u]
            if any(q in G or q in('fausse','murFaux','murManque','sansSol') for q in pire): r['ex'].append((g[:-5]+f"#{i}",pire,v['d'][:230]))
for k,r in R.items():
    print(f"{k} | n{r['n']} change {r['ch']} | "+'  '.join(f"{q} {z[0]}->{z[1]} (-{z[2]} +{z[3]})" for q,z in r['q'].items() if z[0] or z[1]))
    for e in r['ex'][:3]: print('      ABIME',*e)
