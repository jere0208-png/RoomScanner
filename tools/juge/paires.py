import json,sys,os,math
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from juge import un,aire
D=sys.argv[1];VS=['base','facade','lidar4','doublage','patch'];ex=[]
def ch(v,f):return json.load(open(f'{D}/s-{v}/{f}.json'))
for f in ['F1','N0','V3','P5']:
    try: B={v:ch(v,f) for v in VS}
    except Exception as e: print('ABSENT',f,e);continue
    M={v:{k:[un(x) for x in l] for k,l in B[v].items()} for v in VS}
    for a,b in zip(VS,VS[1:]):
        print(f'\n##### {f} : {a} -> {b}');tot={}
        for k in M[a]:
            c={}
            for i,(x,y) in enumerate(zip(M[a][k],M[b][k])):
                if x['sig']==y['sig']: continue
                c.setdefault('chg',[]).append(i)
                for q in ('perdue','plus','petits','miettes','baie','fauxla'):
                    if y[q]>x[q]: c.setdefault('+'+q,[]).append(i)
                    if y[q]<x[q]: c.setdefault('-'+q,[]).append(i)
                for q in ('juste','forme','reduit','bout'):
                    if y[q]<x[q]: c.setdefault('PERD_'+q,[]).append(i)
                    if y[q]>x[q]: c.setdefault('gagne_'+q,[]).append(i)
            for q,l in c.items(): tot[q]=tot.get(q,0)+len(l)
            if c: print(k,f'n{len(M[a][k])}',' '.join(f'{q}:{len(l)}{l[:3] if q!="chg" else ""}' for q,l in c.items()))
            for q in ('+perdue','PERD_reduit','+baie','+petits','PERD_forme'):
                for i in c.get(q,[])[:1]: ex.append({'de':a,'a':b,'cas':k,'i':i,'quoi':q,'x':B[a][k][i],'y':B[b][k][i]})
        print('TOTAL',len(M[a]),'cas',sum(map(len,M[a].values())),'logements',tot)
    if f=='V3':
        print('\n##### reduits gardes, par fond (cm) et mode');T={}
        for k in M['base']:
            if not k.startswith('V3'):continue
            for i,x in enumerate(B['base'][k]):
                r=[v for v in x['v'] if v['n']=='reduit'][0]['c'];e=[math.dist(r[j],r[(j+1)%len(r)]) for j in range(len(r))];d=min(e)
                if 'escalier' in k: continue
                q=('dedans' if 'vu dedans' in k else 'pas entre',int(d*20)*5)
                t=T.setdefault(q,[0]*6);t[0]+=1
                for j,v in enumerate(VS):t[j+1]+=M[v][k][i]['reduit']
        for q in sorted(T):print(q,T[q])
print('\n##### bancs casse')
for f in ['casse','casse15','casse2','casse3']:
    try:B={v:ch(v,f) for v in VS}
    except Exception as e: print('ABSENT',f,e);continue
    g=lambda r:sum(1 for x in r['a'] if x>0)
    ok=lambda r:len(r['a'])==len(r['v']) and all(abs(x-y)<=max(.1,.02*y) for x,y in zip(r['a'],r['v']))
    print(f,'n',sum(len(l) for k,l in B['base'].items() if k!='_ms'))
    for v in VS:
        L=[r for k,l in B[v].items() if k!='_ms' for r in l]
        print('  ',v,'perdus',sum(g(r)<len(r['v']) for r in L),'inventes',sum(g(r)>len(r['v']) for r in L),'justes',sum(map(ok,L)),'ms',B[v]['_ms'])
    for a,b in zip(VS,VS[1:]):
        for k in B[a]:
            if k=='_ms':continue
            d=p=v=jm=jp=0;I=[]
            for i,(x,y) in enumerate(zip(B[a][k],B[b][k])):
                if (x['a'],x['n'],x['o'],x.get('m'))==(y['a'],y['n'],y['o'],y.get('m')):continue
                n=len(x['v']);d+=1;pp=g(y)<n<=g(x);p+=pp;vv=g(y)>n>=g(x);v+=vv;jm+=ok(x)>ok(y);jp+=ok(y)>ok(x)
                if pp or vv or ok(x)>ok(y):I.append(i)
            if d:print(f'     {a}->{b} | {k} : changes {d}, pieces perdues +{p}, inventees +{v}, justes -{jm} +{jp} {I[:4]}')
json.dump(ex,open(sys.argv[2],'w'),separators=(',',':'))
