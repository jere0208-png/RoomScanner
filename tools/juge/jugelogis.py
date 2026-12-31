"""Pièces perdues, fondues, coupées, fausses ; portes absentes ou au mauvais mur. Une ligne par famille."""
import json,sys,math
def A(p): return abs(sum(p[i][0]*p[(i+1)%len(p)][1]-p[(i+1)%len(p)][0]*p[i][1] for i in range(len(p))))/2 if len(p)>2 else 0
def dans(q,p):
    r=False;j=len(p)-1
    for i in range(len(p)):
        a,b=p[i],p[j]
        if (a[1]>q[1])!=(b[1]>q[1]) and q[0]<(b[0]-a[0])*(q[1]-a[1])/(b[1]-a[1])+a[0]: r=not r
        j=i
    return r
def un(x):
    if 'err' in x: return {'erreur':1,'d':x['err']}
    o={};V=x['v'];R=[dict(r,i=i) for i,r in enumerate(x['r']) if len(r['p'])>2];det=[]
    ch=[[k for k,r in enumerate(R) if dans(v['d'],r['p'])] for v in V]
    # une pièce posée au milieu d'une autre : la plus petite qui contient le point est la sienne
    mine=[min(c,key=lambda k:A(R[k]['p'])) if c else None for c in ch]
    for i,v in enumerate(V):
        if mine[i] is None: det.append(f"{v['n']} perdue ({A(v['c']):.1f})")
    if any(m is None for m in mine): o['perdue']=1
    g={}
    for i,m in enumerate(mine):
        if m is not None: g.setdefault(m,[]).append(V[i]['n'])
    if any(len(l)>1 for l in g.values()): o['fondue']=1;det+=['+'.join(l) for l in g.values() if len(l)>1]
    for k,r in enumerate(R):
        if k in g: continue
        # morceau de pièce, ou vide de mur pris pour une pièce
        c=[sum(q[0] for q in r['p'])/len(r['p']),sum(q[1] for q in r['p'])/len(r['p'])]
        t='coupee' if any(dans(c,v['c']) and not (v.get('t') and dans(c,v.get('t'))) for v in V) else 'enTrop'
        if any(dans(c,l) for l in x['l']): t='enTrop'
        o[t]=1;det.append(f"{t} {r['a']}")
    if len(x['r'])>len(R) or any(not r['x'] for r in x['r']): o['sansSol']=1
    lib=sum(map(A,x['l']))
    for i,v in enumerate(V):
        m=mine[i]
        if m is None or len(g[m])>1: continue
        t=A(v['c'])-(A(v.get('t')) if v.get('t') else 0);a=R[m]['a'];tol=max(.3,.04*t)
        if min(abs(a-t),abs(a-t+lib) if i==0 else 9)>tol: o['fausse']=1;det.append(f"{v['n']} {a} au lieu de {t:.2f}")
    sain=not any(q in o for q in('perdue','fondue','coupee'))
    nom={m:l[0] for m,l in g.items()}
    for p in x['p']:
        q=[w for w in x['o'] if w[0] in p['ids']]
        if not q: o['porteAbsente']=1;det.append(f"{p['t']} {p['s']} absente");continue
        w=q[0];c=((w[1]+w[3])/2,(w[2]+w[4])/2);L=math.hypot(w[3]-w[1],w[4]-w[2]) or 1;u=((w[3]-w[1])/L,(w[4]-w[2])/L)
        if len(q)>1: o['porteDouble']=1
        lo=abs((c[0]-p['m'][0])*p['u'][0]+(c[1]-p['m'][1])*p['u'][1])
        if lo>.15 or abs(u[0]*p['u'][0]+u[1]*p['u'][1])<.9: o['porteLoin']=1;det.append(f"{p['t']} {p['s']} glisse {lo:.2f}")
        if not sain: continue
        vrais={n for n in p['s'] if n};idx={R[m]['i']:l for m,l in nom.items()}
        dit={idx.get(i,'rien') for i in w[5:7] if i>=0}
        if dit-vrais: o['nomFaux']=1;det.append(f"{p['t']} {p['s']} nommee {sorted(dit)}")
        elif vrais-dit: o['nomCourt']=1
        met={idx.get(i,'rien') for i in w[7]}
        if vrais-met: o['metreOubli']=1;det.append(f"{p['t']} {p['s']} au metre de {sorted(met)}")
        if met-vrais: o['metreTrop']=1;det.append(f"{p['t']} {p['s']} au metre de {sorted(met)}")
        H=[]
        for k in(1,-1):
            h=[]
            for j in range(1,18):
                e=(c[0]-k*u[1]*.05*j,c[1]+k*u[0]*.05*j);z=[m for m in range(len(R)) if dans(e,R[m]['p'])]
                h.append(nom.get(min(z,key=lambda m:A(R[m]['p'])),'rien') if z else None)
            H.append(h)
        n1,n2=p['s'];va=lambda h,n:any(q==n for q in h[7:])
        if not((va(H[0],n1) and va(H[1],n2)) or (va(H[0],n2) and va(H[1],n1))): o['porteMal']=1;det.append(f"{p['t']} {p['s']} -> {[sorted(set(map(str,h[7:]))) for h in H]}")
        elif {q for h in H for q in h if q}-{n1,n2}: o['bande']=1
    # murs dessinés où il n'y en a pas, murs vrais non dessinés
    def ds(p,a,b):
        dx,dz=b[0]-a[0],b[1]-a[1];l=dx*dx+dz*dz or 1e-12;s=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/l));return math.hypot(p[0]-a[0]-s*dx,p[1]-a[1]-s*dz)
    VF=[(c[i],c[(i+1)%len(c)]) for v in V for c in([v['c']]+([v['t']] if v.get('t') else []))for i in range(len(c))]+[(c[i],c[(i+1)%len(c)]) for c in x['l'] for i in range(len(c))]
    RF=[(w[:2],w[2:4],w[4]/2) for w in x['w'] if w[0] is not None]
    faux=0
    for a,b,_ in RF:
        L=math.hypot(b[0]-a[0],b[1]-a[1]);n=max(1,int(L/.12))
        for j in range(n):
            q=[a[0]+(b[0]-a[0])*(j+.5)/n,a[1]+(b[1]-a[1])*(j+.5)/n]
            if any(dans(q,v['c']) for v in V) and min(ds(q,*f) for f in VF)>.2: faux+=L/n
    if faux>.25: o['murFaux']=1;det.append(f"mur faux {faux:.2f} m")
    man=0
    for a,b in VF:
        L=math.hypot(b[0]-a[0],b[1]-a[1]);n=max(1,int(L/.12))
        for j in range(n):
            q=[a[0]+(b[0]-a[0])*(j+.5)/n,a[1]+(b[1]-a[1])*(j+.5)/n]
            if min((ds(q,c,d)-e for c,d,e in RF),default=9)>.12+(.3 if any(z[4]>.2 for z in x['w']) and not x['l'] else 0): man+=L/n
    if man>.4: o['murManque']=1;det.append(f"mur manque {man:.2f} m")
    if x.get('bouge'): o['basBouge']=1
    if 'haut' in x and (x['haut']['n']!=x['seul']['n'] or x['haut']['o']!=x['seul']['o'] or any(abs(a-b)>.05 for a,b in zip(sorted(x['haut']['a']),sorted(x['seul']['a'])))): o['etageDiffere']=1;det.append(str((x['haut'],x['seul'])))
    o['d']='; '.join(det);return o
CL=['erreur','perdue','fondue','coupee','enTrop','sansSol','fausse','murFaux','murManque','porteAbsente','porteMal','porteLoin','porteDouble','nomFaux','nomCourt','metreOubli','metreTrop','bande','basBouge','etageDiffere']
if __name__=='__main__':
    ex=int(sys.argv[1]);J={}
    for f in sys.argv[2:]:
        for k,l in json.load(open(f)).items(): J.setdefault(k,[]).extend((x,f"{f.split('/')[-1][:-5]}#{i}") for i,x in enumerate(l))
    for k,l in J.items():
        U=[un(x) for x,_ in l];c={q:sum(q in u for u in U) for q in CL}
        grave=sum(any(q in u for q in('erreur','perdue','fondue','coupee','porteMal','porteAbsente')) for u in U)
        print(f"{k} | n{len(l)} | GRAVE {grave} | "+' '.join(f'{q}:{v}' for q,v in c.items() if v))
        vu=set()
        for q in CL:
            I=[i for i,u in enumerate(U) if q in u and i not in vu][:ex]
            for i in I: vu.add(i);print(f"      {l[i][1]} {q} : {U[i]['d'][:230]}")
