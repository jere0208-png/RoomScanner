"""ESSAI SEULEMENT : le DXF relu par ezdxf (libre), l'OBJ dessiné, un bilan par fichier."""
import sys, os, glob, collections
import ezdxf
from ezdxf import recover, bbox
from ezdxf.addons.drawing import matplotlib as dm
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
racine = sys.argv[1]
for f in sorted(glob.glob(racine + '/**/*.dxf', recursive=True)):
    print('==', os.path.relpath(f, racine), os.path.getsize(f))
    try: ezdxf.readfile(f); print('   lecture stricte : oui')
    except Exception as e: print('   lecture stricte : NON', e)
    doc, a = recover.readfile(f)
    print('   version', doc.dxfversion, 'unités', doc.header.get('$INSUNITS'), 'fautes', [str(e.message) for e in a.errors][:5], 'corrigées', [str(e.message) for e in a.fixes][:5])
    ms = doc.modelspace(); b = bbox.extents(ms); print('   étendue (m)', [round(v / 1000, 2) for v in b.size][:2])
    c = collections.Counter((e.dxf.layer, e.dxftype()) for e in ms)
    for k, v in sorted(c.items()): print('   ', *k, v)
    print('    ouvertes sur MURS :', sum(1 for e in ms if e.dxftype() == 'POLYLINE' and e.dxf.layer == 'ECHOPLAN-MURS' and not e.is_closed))
    for i in ms.query('INSERT'): print('    bloc', i.dxf.name, 'en', [round(x) for x in i.dxf.insert][:2], 'tourné', round(i.dxf.rotation, 1))
    dm.qsave(ms, f[:-4] + '.dxf.png', dpi=170, bg='#FFFFFF')
for f in sorted(glob.glob(racine + '/**/*.obj', recursive=True)):
    v, col, faces, g = [], [], [], collections.Counter(); grp = '?'; ordre = []
    for l in open(f, encoding='utf8'):
        m = l.split()
        if not m: continue
        if m[0] == 'v': v.append([float(x) for x in m[1:4]]); col.append([float(x) for x in m[4:7]])
        elif m[0] == 'g': grp = l[2:].strip()
        elif m[0] == 'f': idx = [int(x.split('/')[0]) - 1 for x in m[1:]]; faces.append(idx); g[grp] += 1
    mn = [min(p[i] for p in v) for i in range(3)]; mx = [max(p[i] for p in v) for i in range(3)]
    print('==', os.path.relpath(f, racine), len(v), 'sommets', len(faces), 'faces ; de', [round(x, 2) for x in mn], 'à', [round(x, 2) for x in mx]); print('   ', dict(g)); print(''.join(open(f, encoding='utf8').readlines()[:3]))
    fig = plt.figure(figsize=(9, 7)); ax = fig.add_subplot(111, projection='3d')
    ax.add_collection3d(Poly3DCollection([[(v[i][0], -v[i][2], v[i][1]) for i in q] for q in faces], facecolors=[col[q[0]] for q in faces], edgecolors='#00000030', linewidths=.2))
    ax.set_xlim(mn[0], mx[0]); ax.set_ylim(-mx[2], -mn[2]); ax.set_zlim(mn[1], mx[1]); ax.set_box_aspect([mx[0] - mn[0], mx[2] - mn[2], mx[1] - mn[1]]); ax.view_init(55, -65)
    fig.savefig(f + '.png', dpi=110); plt.close(fig)
