import json,sys
V=open('tools/versions').read().split(); a,b=V[0],V[-1]
def lire(v,l): return {(o['nom'],o['cond'],o['dit'],o['g']):o for o in map(json.loads,(x for x in open(f'o/{v}.{l}.json') if x.strip()))}
n=[0,0]
for l in ('regler','voir'):
    A,B=lire(a,l),lire(b,l)
    for k in B:
        x,y=A[k],B[k]
        pire=(y['vide'] and not x['vide']) or (y['trop'] and not x['trop'])
        mieux=(x['vide'] and not y['vide'])
        n[0]+=pire; n[1]+=mieux
        if pire or (y['vide'] or (y['trop'] and not k[0].startswith('faux'))): print('R','PIRE' if pire else 'reste',l,*k,'AVANT',x['e'],json.dumps(x['hauts']),'APRES',y['e'],json.dumps(y['hauts']))
print('R bilan : pires',n[0],'vides gueris',n[1])
