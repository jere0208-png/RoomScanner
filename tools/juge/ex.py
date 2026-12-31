import json,sys,math
sys.path.insert(0,'.')
from juge import un,aire
X=json.load(open('../depot/resultats/exemples.json'))
def L(w):return round(math.hypot(w[2]-w[0],w[3]-w[1]),2)
for e in X:
    if any(s in e['cas'] for s in sys.argv[2:]) and (sys.argv[1]==e['quoi']):
        x,y=e['x'],e['y'];print('\n',e['de'],'->',e['a'],e['cas'],e['i'])
        print('  vrai',[(v['n'],round(aire(v['c']),2)) for v in x['v']],x['vo'][:1])
        for z in(x,y):
            print('  pieces',[r['a'] for r in z['r']],'murs<.5',[(L(w),w[4]) for w in z['w'] if L(w)<.5],'baies loin',[round(min(math.dist(((b[1]+b[3])/2,(b[2]+b[4])/2),((o[0]+o[2])/2,(o[1]+o[3])/2)) for o in z['o']),2) for b in z['vo']])
