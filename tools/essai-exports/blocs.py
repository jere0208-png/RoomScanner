"""ESSAI SEULEMENT : une même porte en traits et en bloc (R12), relue par des lecteurs libres, anciens compris."""
import math, os, shlex, subprocess, sys
d = sys.argv[1]; os.makedirs(d, exist_ok=True)
P = lambda *kv: ''.join(f'{a}\n{b}\n' for a, b in zip(kv[::2], kv[1::2]))
C = 'ECHOPLAN-PORTES'
arc = [(830 * math.cos(math.pi / 2 * i / 8), 830 * math.sin(math.pi / 2 * i / 8)) for i in range(9)]
def porte(calque, f=lambda x, y: (x, y)):
    L = lambda a, b: P(0, 'LINE', 8, calque, 10, a[0], 20, a[1], 30, 0.0, 11, b[0], 21, b[1], 31, 0.0)
    pl = P(0, 'POLYLINE', 8, calque, 66, 1, 70, 0, 10, 0.0, 20, 0.0, 30, 0.0) + ''.join(P(0, 'VERTEX', 8, calque, 10, a[0], 20, a[1], 30, 0.0) for a in (f(*q) for q in arc)) + P(0, 'SEQEND', 8, calque)
    return L(f(0, 0), f(830, 0)) + L(f(0, 0), f(0, 830)) + pl
def fichier(nom, blocs, ents):
    t = P(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 0, 'ENDSEC')
    t += P(0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LTYPE', 70, 1, 0, 'LTYPE', 2, 'CONTINUOUS', 70, 0, 3, 'Solid', 72, 65, 73, 0, 40, 0.0, 0, 'ENDTAB')
    t += P(0, 'TABLE', 2, 'LAYER', 70, 2) + ''.join(P(0, 'LAYER', 2, n, 70, 0, 62, 5, 6, 'CONTINUOUS') for n in ('ECHOPLAN-MURS', C)) + P(0, 'ENDTAB', 0, 'ENDSEC')
    if blocs: t += P(0, 'SECTION', 2, 'BLOCKS') + blocs + P(0, 'ENDSEC')
    mur = P(0, 'LINE', 8, 'ECHOPLAN-MURS', 10, 0.0, 20, 0.0, 30, 0.0, 11, 4000.0, 21, 0.0, 31, 0.0)
    open(os.path.join(d, nom), 'w').write(t + P(0, 'SECTION', 2, 'ENTITIES') + mur + ents + P(0, 'ENDSEC', 0, 'EOF'))
tourne = lambda x, y: (3000 - y, 1000 + x)
fichier('traits.dxf', '', porte(C, lambda x, y: (x + 1000, y)) + porte(C, tourne))
bloc = P(0, 'BLOCK', 8, C, 2, 'ECHOPLAN-PORTE-83', 70, 0, 10, 0.0, 20, 0.0, 30, 0.0, 3, 'ECHOPLAN-PORTE-83', 1, '') + porte(C) + P(0, 'ENDBLK', 8, C)
ins = lambda x, y, r: P(0, 'INSERT', 8, C, 2, 'ECHOPLAN-PORTE-83', 10, x, 20, y, 30, 0.0, 41, 1.0, 42, 1.0, 43, 1.0, 50, r)
fichier('blocs.dxf', bloc, ins(1000.0, 0.0, 0.0) + ins(3000.0, 1000.0, 90.0))
def lance(titre, cmd):
    r = subprocess.run('timeout 60 sh -c ' + shlex.quote(cmd), shell=True, capture_output=True, text=True, cwd=d)
    print('----', titre, '->', r.returncode); print((r.stdout + r.stderr)[-1800:])
for n in ('traits', 'blocs'):
    print('=========', n)
    lance('ezdxf', f"""python3 -c "import ezdxf;from ezdxf import bbox;d=ezdxf.readfile('{n}.dxf');m=d.modelspace();print([e.dxftype() for e in m],bbox.extents(m),d.audit().errors)" """)
    lance('GDAL', f'ogrinfo -al -geom=SUMMARY {n}.dxf | grep -E "Extent|Feature Count|LINESTRING|Layer |MULTI|COLLECTION"')
    lance('GRASS (lecteur des annees 1990)', f'grass --tmp-location XY --exec sh -c "v.in.dxf input={n}.dxf output=x --o; v.info -t x; v.info -g x"')
    lance('LibreCAD', f'xvfb-run -a librecad dxf2svg -o {n}-librecad.svg {n}.dxf; grep -c "<path\\|<line" {n}-librecad.svg')
    lance('LibreOffice Draw', f'soffice --headless --convert-to svg --outdir lo {n}.dxf; grep -c "<path" lo/{n}.svg')
    lance('OpenSCAD', f'echo "linear_extrude(1) import(\\"{n}.dxf\\");" > {n}.scad; openscad -o {n}.csg {n}.scad; openscad -o {n}.stl {n}.scad')
    lance('Inkscape', f'inkscape --export-type=svg -o {n}-ink.svg {n}.dxf; grep -c "<path" {n}-ink.svg')
