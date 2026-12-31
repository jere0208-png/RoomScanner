import json,sys,math,re
def aire(p): return abs(sum(p[i][0]*p[(i+1)%len(p)][1]-p[(i+1)%len(p)][0]*p[i][1] for i in range(len(p))))/2 if len(p)>2 else 0
def dans(q,p):
    r=False;j=len(p)-1
    for i in range(len(p)):
        a,b=p[i],p[j]
        if (a[1]>q[1])!=(b[1]>q[1]) and q[0]<(b[0]-a[0])*(q[1]-a[1])/(b[1]-a[1])+a[0]: r=not r
        j=i
    return r
def dseg(p,a,b):
    dx,dz=b[0]-a[0],b[1]-a[1];l=dx*dx+dz*dz or 1e-12;t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/l));return math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz)
def simple(p,eps=.05):
    p=[q for i,q in enumerate(p) if math.dist(q,p[i-1])>.03]
    ch=True
    while ch and len(p)>3:
        ch=False
        for i in range(len(p)):
            if dseg(p[i],p[i-1],p[(i+1)%len(p)])<eps: p=p[:i]+p[i+1:];ch=True;break
    return len(p)
def un(x):
    R=x['r'];o={};V=x['v']
    ou=[[k for k,r in enumerate(R) if len(r['p'])>2 and dans(v['d'],r['p'])] for v in V]
    red=[i for i,v in enumerate(V) if v['n'] in('reduit','Dr')]
    pr=[i for i in range(len(V)) if V[i]['n']!='reduit']
    bon=lambda i:bool(ou[i]) and not any(set(ou[i])&set(ou[j]) for j in range(len(V)) if j!=i and (V[j]['n']!='reduit' or i==j))
    o['perdue']=sum(not bon(i) for i in pr)
    e=[]
    for i in pr:
        if bon(i): e.append(abs(R[ou[i][0]]['a']-aire(V[i]['c'])))
    o['err']=max(e,default=9)
    o['juste']=int(o['perdue']==0 and all(abs(R[ou[i][0]]['a']-aire(V[i]['c']))<=max(.1,.015*aire(V[i]['c'])) for i in pr))
    o['forme']=int(o['perdue']==0 and all(simple(R[ou[i][0]]['p'])==simple(V[i]['c']) for i in pr))
    o['plus']=sum(not any(k in q for q in ou) for k in range(len(R)))
    o['reduit']=int(all(bon(i) and ou[i] and .5<R[ou[i][0]]['a']/aire(V[i]['c'])<2 for i in red)) if red else 1
    ar=[(v['c'][k],v['c'][(k+1)%len(v['c'])]) for v in V for k in range(len(v['c']))]+[((b[0],b[1]),(b[2],b[3])) for b in x['b']]
    pt=0;mi=0
    for w in x['w']:
        L=math.hypot(w[2]-w[0],w[3]-w[1])
        if L<.07: mi+=1
        if L<.45:
            m=((w[0]+w[2])/2,(w[1]+w[3])/2)
            if not any(abs(math.dist(a,b)-L)<.13 and math.dist(m,((a[0]+b[0])/2,(a[1]+b[1])/2))<.25 for a,b in ar): pt+=1
    o['petits']=pt;o['miettes']=mi
    o['baie']=0
    for b in x['vo']:
        c=((b[1]+b[3])/2,(b[2]+b[4])/2);d=min([math.dist(c,((w[0]+w[2])/2,(w[1]+w[3])/2)) for w in x['o']] or [9])
        if d>.3:o['baie']+=1
    o['bout']=1
    for b in x['b']:
        L=math.hypot(b[2]-b[0],b[3]-b[1]);u=((b[2]-b[0])/L,(b[3]-b[1])/L);iv=[]
        for w in x['w']:
            M=math.hypot(w[2]-w[0],w[3]-w[1])
            if M<.03 or abs((w[2]-w[0])*u[0]+(w[3]-w[1])*u[1])<.97*M: continue
            f=lambda p,q:((p-b[0])*u[0]+(q-b[1])*u[1],abs((p-b[0])*u[1]-(q-b[1])*u[0]))
            (t0,d0),(t1,d1)=f(w[0],w[1]),f(w[2],w[3])
            if max(d0,d1)<.04: iv.append((min(t0,t1),max(t0,t1)))
        ok=any(t0<.15 and abs(t1-L)<.05 for t0,t1 in iv); o['bout']=int(ok)
    # faux trait encore debout, en l'air ou de travers
    o['fauxla']=0
    for a in x['f']:
        L=math.hypot(a[2]-a[0],a[3]-a[1]);u=((a[2]-a[0])/L,(a[3]-a[1])/L);tip=(a[0]+u[0]*L*.8,a[1]+u[1]*L*.8)
        o['fauxla']+=any(dseg(tip,w[:2],w[2:4])<.03 and abs((w[2]-w[0])*u[0]+(w[3]-w[1])*u[1])>.9*math.hypot(w[2]-w[0],w[3]-w[1]) for w in x['w'])
    o['n']=len(x['w']);o['err_']=int('err' in x)
    o['sig']=json.dumps([x['w'],x['o'],[r['a'] for r in R],x['m']])
    return o
CL=['perdue','plus','juste','forme','reduit','petits','miettes','baie','bout','fauxla']
def lire(f):
    return {k:[un(x) for x in l] for k,l in json.load(open(f)).items()}
if __name__=='__main__':
    noms=[f.split('/')[-1].replace('.json','') for f in sys.argv[1:]]
    T=[lire(f) for f in sys.argv[1:]]
    print('versions',noms)
    for k in T[0]:
        n=len(T[0][k]);print(f'{k} | n{n}',end='')
        for c in CL:
            v=[sum(min(x[c],1) if c in('perdue','plus') else x[c] for x in t[k]) for t in T]
            if any(a!=(n if c in('juste','forme','reduit','bout') else 0) for a in v): print(f' | {c}',*v,end='')
        d=[sum(a['sig']!=b['sig'] for a,b in zip(T[i][k],T[i+1][k])) for i in range(len(T)-1)]
        print(' | differents',*d,' erreurs',*[sum(x['err_'] for x in t[k]) for t in T])
