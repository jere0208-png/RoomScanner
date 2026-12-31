import json,sys
R=[]
for p in sys.argv[1:]:
    r=json.load(open(p)); R.append(r)
print('ms',[r.pop('_ms') for r in R])
ok=lambda r: len(r['a'])==len(r['v']) and all(abs(x-y)<=max(.1,.02*y) for x,y in zip(r['a'],r['v']))
bad=lambda r:sum(x>0 for x in r['a'])<len(r['v'])
inv=lambda r:len(r['a'])>len(r['v'])
gr=lambda r: bad(r) or inv(r)
T=[[0]*len(R) for _ in range(3)]
for k in R[-1]:
    v=[[sum(f(r) for r in X[k]) for X in R] for f in (bad,inv,ok)]
    for t,x in zip(T,v):
        for i in range(len(R)): t[i]+=x[i]
    nv=[i for i,(a,b) in enumerate(zip(R[0][k],R[-1][k])) if gr(b) and not gr(a)]
    pj=sum(ok(a) and not ok(b) for a,b in zip(R[0][k],R[-1][k]))
    same=sum(a['a']==b['a'] and a['n']==b['n'] and a['o']==b['o'] for a,b in zip(R[0][k],R[-1][k]))
    print(f"{k:50} n{len(R[-1][k])} perdues {v[0]} inventees {v[1]} justes {v[2]} | identiques {same} justes perdus {pj} nouveaux graves {nv[:8]} | plein {[round(sum(r['m'] for r in X[k]),1) for X in R]}")
print('TOTAL perdues',T[0],'inventees',T[1],'justes',T[2])
