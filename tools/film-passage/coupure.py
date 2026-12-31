"""
LA COUPURE, MESURÉE SUR LE FILM.

Un passage fluide s'éloigne du plan et n'y revient pas : image après image, on
s'écarte de celle d'où l'on vient. Une coupure est un ALLER-RETOUR : une ou
plusieurs images loin de leurs deux voisines, alors que ces voisines se
ressemblent. Un saut est un grand écart isolé, sans mouvement avant ni après.

  coupure.py film.mov appuis.txt heure_du_debut sortie

Écrit `sortie.json`, une planche de chaque passage (toutes les images, dans
l'ordre) et sort en erreur si un aller-retour dépasse SEUIL_COUPURE.
"""
import json
import os
import subprocess
import sys

import numpy as np

film, appuis, debut, sortie = sys.argv[1], sys.argv[2], float(sys.argv[3]), sys.argv[4]
SEUIL = float(os.environ.get('SEUIL_COUPURE', '0.8'))
SEUIL_SAUT = float(os.environ.get('SEUIL_SAUT', '6'))
L = 200  # largeur d'analyse, en pixels
PORTEE = 10  # une coupure dure au plus dix images

sonde = json.loads(subprocess.check_output(
    ['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
     'stream=width,height:frame=best_effort_timestamp_time', '-of', 'json', film]))
w0, h0 = sonde['streams'][0]['width'], sonde['streams'][0]['height']
temps = np.array([float(f['best_effort_timestamp_time']) for f in sonde['frames']])
H = int(round(L * h0 / w0 / 2) * 2)
brut = subprocess.check_output(
    ['ffmpeg', '-v', 'error', '-i', film, '-vf', f'scale={L}:{H}:flags=area', '-fps_mode', 'passthrough',
     '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])
images = np.frombuffer(brut, np.uint8).reshape(-1, H, L, 3)
n = min(len(images), len(temps))
# Le plan seul : ni l'en-tête et ses messages, ni la barre du bas.
zone = images[:n, int(H * 0.17):int(H * 0.72)].astype(np.float32)


def ecart(a, b):
    return float(np.abs(zone[a] - zone[b]).mean())


lignes = [l.split(' ', 2) for l in open(appuis, encoding='utf-8').read().splitlines() if l.startswith('DOIGT')]
moments = [(float(t) - debut, quoi) for _, t, quoi in lignes]
bilan = []
for k, (t, quoi) in enumerate(moments):
    if not quoi.startswith('appui'):
        continue
    fin = moments[k + 1][0] if k + 1 < len(moments) else t + 3
    fin = min(fin, t + 8)
    idx = [i for i in range(n) if t - 0.3 <= temps[i] <= fin - 0.05]
    if len(idx) < 3:
        bilan.append(dict(appui=quoi, t=round(t, 2), images=len(idx)))
        continue
    # Les images qui se répètent ne disent rien du mouvement.
    nets = [idx[0]]
    for i in idx[1:]:
        if ecart(nets[-1], i) > 0.12:
            nets.append(i)
    pas = [ecart(a, b) for a, b in zip(nets, nets[1:])]
    pire, ou = 0.0, None
    for a in range(len(nets)):
        for b in range(a + 2, min(len(nets), a + 2 + PORTEE)):
            d = ecart(nets[a], nets[b])
            m, q = max((min(ecart(nets[a], nets[c]), ecart(nets[c], nets[b])), c) for c in range(a + 1, b))
            if m - d > pire:
                pire, ou = m - d, (nets[a], nets[q], nets[b])
    saut, ou_saut = 0.0, None
    for j in range(1, len(pas) - 1):
        s = pas[j] - 3 * max(pas[j - 1], pas[j + 1])
        if s > saut:
            saut, ou_saut = s, nets[j + 1]
    ref = nets[0]
    bouge = [i for i in nets if temps[i] >= t and ecart(ref, i) > 0.5]
    arret = [b for (a, b), p in zip(zip(nets, nets[1:]), pas) if p > 0.3]
    fiche = dict(
        appui=quoi, t=round(t, 2), images=len(idx), distinctes=len(nets),
        premier_mouvement_ms=round((temps[bouge[0]] - t) * 1000) if bouge else None,
        dernier_mouvement_ms=round((temps[arret[-1]] - t) * 1000) if arret else None,
        plus_long_trou_ms=round(max((temps[b] - temps[a]) for a, b in zip(nets, nets[1:])) * 1000) if len(nets) > 1 else None,
        coupure=round(pire, 2), coupure_ms=[round((temps[i] - t) * 1000) for i in ou] if ou else None,
        saut=round(saut, 2), saut_ms=round((temps[ou_saut] - t) * 1000) if ou_saut else None,
        pas=[[round((temps[b] - t) * 1000), round(p, 2)] for b, p in zip(nets[1:], pas)],
    )
    bilan.append(fiche)
    # Toutes les images distinctes du passage, dans l'ordre, l'heure en marge.
    choix = nets[:64]
    cond = '+'.join(f'eq(n\\,{i})' for i in choix)
    rang = -(-len(choix) // 8)
    nom = f'{sortie}-{len(bilan):02d}-{quoi.split()[-1].lower()}.jpg'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', film, '-vf',
                    f"select='{cond}',scale=260:-2,tile=8x{rang}:padding=4", '-fps_mode', 'passthrough',
                    '-frames:v', '1', '-q:v', '4', nom], check=False)
    if ou:
        a, _, b = ou
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', film, '-vf',
                        f"select='between(n\\,{a}\\,{b})',scale=520:-2,tile={min(12, b - a + 1)}x1:padding=6",
                        '-fps_mode', 'passthrough', '-frames:v', '1', '-q:v', '3',
                        nom.replace('.jpg', '-pire.jpg')], check=False)

json.dump(bilan, open(f'{sortie}.json', 'w'), ensure_ascii=False, indent=1)
mauvais = 0
print(f'{os.path.basename(sortie)} : {n} images')
for f in bilan:
    if 'coupure' not in f:
        print('  ', f)
        continue
    rate = f['coupure'] > SEUIL or f['saut'] > SEUIL_SAUT
    mauvais += rate
    print(f"  {f['appui']} à {f['t']} s : 1er mouvement {f['premier_mouvement_ms']} ms, fini {f['dernier_mouvement_ms']} ms, "
          f"{f['distinctes']} images, coupure {f['coupure']} {f['coupure_ms']}, saut {f['saut']} {f['saut_ms']}"
          f"{'  <<<' if rate else ''}")
sys.exit(1 if mauvais else 0)
