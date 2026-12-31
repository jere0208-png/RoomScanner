# Ce que chaque lâcher a coûté, d'après les relevés image par image.
import glob, re, statistics as st
for f in sorted(glob.glob('/tmp/flou/images-*.txt')):
    l = [y for y in (x.split() for x in open(f)) if len(y) > 1]; lev = [i for i, x in enumerate(l) if x[1] == 'LEVER']; print('==', f)
    R = []
    for a, i in enumerate(lev):
        t0 = float(l[i][0]); fin = lev[a + 1] if a + 1 < len(lev) else len(l)
        w = [x for x in l[i + 1:fin] if len(x) > 5 and x[2] == 'leve' and float(x[0]) - t0 < 1.5]
        g = lambda x, k: float(next(y for y in x if y.startswith(k + '=')).split('=')[1])
        r = [(float(x[0]) - t0) * 1000 for x in w if x[-1] == 'REACT']
        longues = [float(x[1]) for x in w if float(x[1]) > 20]
        d = dict(pose=r[0] if r else -1, dernier=r[-1] if r else -1, rendus=len(r), pire=max([float(x[1]) for x in w] or [0]), longues=len(longues), perdues=sum(longues), saut=max([g(x, 'saut') for x in w] or [0]), taille=max([g(x, 'taille') for x in w] or [1]), mots=(g(w[0], 'n'), g(w[-1], 'n')) if w else None)
        
        if r: R.append(d)
        print(' '.join(f'{k}={v:.2f}' if isinstance(v, float) else f'{k}={v}' for k, v in d.items()))
    for k in ('pose', 'dernier', 'pire', 'perdues', 'saut', 'taille'): print('  médiane', k, round(st.median([d[k] for d in R]), 2) if R else None)
