import sys, os
from PIL import Image, ImageChops
a, b = sys.argv[1:3]
for d, _, fs in os.walk(a):
    for f in sorted(fs):
        if not f.endswith('.png'): continue
        p = os.path.join(d, f); q = p.replace(a, b, 1)
        if not os.path.exists(q): print('ABSENT', q); continue
        i, j = Image.open(p).convert('RGB'), Image.open(q).convert('RGB')
        if i.size != j.size: print('TAILLE', f); continue
        e = ImageChops.difference(i, j).convert('L')
        n = sum(1 for v in e.getdata() if v > 24)
        print(f, 'pixels', n, 'max', e.getextrema()[1], 'cadre', e.point(lambda v: 255 if v > 24 else 0).getbbox())
