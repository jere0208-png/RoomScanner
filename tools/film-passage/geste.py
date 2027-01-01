"""
LE DOIGT ATTEND-IL ? Chaque geste de la scène `mur`, un par ligne.

  geste.py scene-natif.txt scene-appuis.txt

Du journal de l'app : `doigt n` (le JavaScript reçoit le doigt), `bouge` ou `tenu`
(l'objet est à sa place), `image` (la carte graphique l'a dessiné).
"""
import sys

natif, appuis = sys.argv[1:3]
L = []
for l in open(natif, encoding='utf-8'):
    t, _, q = l.rstrip().partition(' ')
    try:
        L.append((float(t), q))
    except ValueError:
        pass
L.sort(key=lambda l: l[0])
D = [l.split(' ', 2) for l in open(appuis, encoding='utf-8') if l.startswith('DOIGT')]
D = [(float(t), q.strip()) for _, t, q in D]


def dire(v):
    if not v:
        return 'aucun'
    v = sorted(v)
    return f'milieu {v[len(v) // 2]:.0f}, 95 % sous {v[int(len(v) * 0.95) if len(v) > 1 else 0]:.0f}, pire {v[-1]:.0f} ms'


for k, (t0, quoi) in enumerate(D):
    if not quoi.startswith('geste'):
        continue
    t1 = D[k + 1][0] + 0.3
    G = [(t, q) for t, q in L if t0 <= t <= t1]
    doigts = [t for t, q in G if q.startswith('doigt')]
    bouges = [t for t, q in G if q.startswith(('bouge', 'tenu'))]
    images = [t for t, q in G if q.startswith('image')]
    suit = [1000 * (next(i for i in images if i >= b) - b) for b in bouges if images and images[-1] >= b]
    # Du doigt reçu à l'image qui le montre : la première image après la première pose qui le suit.
    bout = []
    for d in doigts:
        b = next((b for b in bouges if b >= d), None)
        i = b and next((i for i in images if i >= b), None)
        if i:
            bout.append(1000 * (i - d))
    ecarts = [1000 * (b - a) for a, b in zip(bouges, bouges[1:])]
    js = [int(q.split()[1]) for _, q in G if q.startswith('js ')]
    print(f'{quoi} : {len(doigts)} doigts, {len(bouges)} places, {len(images)} images')
    print(f'   du doigt à l’image        {dire(bout)}')
    print(f'   de la place à l’image     {dire(suit)}')
    print(f'   entre deux places         {dire(ecarts)}')
    print(f'   JavaScript arrêté (> 50)  {js}')
