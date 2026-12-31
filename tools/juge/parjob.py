"""parjob.py DOSSIER SORTIE.json paire paire… : DOSSIER/<version>/<banc>.json ; paire = avant:apres."""
import json,sys,os,glob
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import jugelogis,juge
from multiprocessing import Pool
MAL=('erreur','perdue','fondue','coupee','enTrop','porteAbsente','porteMal','sansSol','fausse','murFaux','murManque','porteLoin')
def drap(b,x):
    if b[0]=='l':
        u=jugelogis.un(x);return sorted(q for q in u if q!='d'),u['d'][:200]
    if 'err' in x and not x.get('v'): return ['erreur'],''
    u=juge.un(x);f=[q for q in('perdue','plus','petits','miettes','baie','fauxla') if u[q]]+['pas_'+q for q in('juste','forme','reduit','bout') if not u[q]]
    return sorted(f),''
def un(a):
    b,k,x=a;return k,drap(b,x),json.dumps([x.get(z) for z in 'rwo'])
def lire(a):
    d,v,b=a;J=json.load(open(f'{d}/{v}/{b}.json'));R={}
    for k,l in J.items(): R[k]=[un((b,k,x))[1:] for x in l]
    return (v,b),R
if __name__=='__main__':
    d,s=sys.argv[1:3];P=[p.split(':') for p in sys.argv[3:]]
    V=sorted({v for p in P for v in p});B=sorted({os.path.basename(f)[:-5] for f in glob.glob(d+'/*/*.json')})
    with Pool(4) as p: T=dict(p.map(lire,[(d,v,b) for v in V for b in B if os.path.exists(f'{d}/{v}/{b}.json')],1))
    O={}
    for a,z in P:
        for b in B:
            if (a,b) not in T or (z,b) not in T: continue
            for k,l in T[a,b].items():
                r=O.setdefault(f'{a}:{z}',{}).setdefault(b[0]+' '+k,{'n':0,'ch':0,'q':{},'abime':[],'pire':[],'gueri':0,'sain':0})
                for i,((f,_),j) in enumerate(l):
                    (g,det),m=T[z,b][k][i];r['n']+=1;r['ch']+=j!=m
                    for q in set(f)|set(g):
                        c=r['q'].setdefault(q,[0,0,0]);c[0]+=q in f;c[1]+=q in g;c[2]+=q in g and q not in f
                    F,G=[[q for q in e if b[0]!='l' or q in MAL] for e in(f,g)]
                    r['sain']+=not F
                    if not F and G: r['abime'].append([f'{b}#{i}',G,det])
                    elif set(G)-set(F) and {'perdue','fondue','coupee','plus','enTrop'}&(set(G)-set(F)): r['pire'].append([f'{b}#{i}',F,G,det])
                    r['gueri']+=bool(F and not G)
    json.dump(O,open(s,'w'))
