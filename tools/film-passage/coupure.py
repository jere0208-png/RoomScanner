"""
LA COUPURE, MESURÉE SUR LE FILM — sans horloge : l'heure du film et celle du
doigt s'écartent d'une seconde sur un Mac chargé.

  coupure.py film.mov sortie

La maquette se pose sur le plan au pixel près, vue du dessus : du premier plan
affiché à la dernière image, LA MAISON GARDE SA LARGEUR. Sur l'ancien code, elle
passait à la fin de 158 à 134, ou à rien, puis revenait. Les scènes qui agrandissent ou
tournent (`zoom`, `tournee`) ne se jugent qu'au journal de la carte graphique.

Écrit `sortie.json` et une planche des images où quelque chose change ; sort en
erreur si la largeur varie de plus de SEUIL_LARGEUR.
"""
import json
import os
import subprocess
import sys

import numpy as np

film, sortie = sys.argv[1:3]
SEUIL = float(os.environ.get('SEUIL_LARGEUR', '0.03'))
L = 402
scene = os.path.basename(sortie)
sonde = json.loads(subprocess.check_output(
    ['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
     'stream=width,height:frame=best_effort_timestamp_time', '-of', 'json', film]))
w0, h0 = sonde['streams'][0]['width'], sonde['streams'][0]['height']
temps = [float(f['best_effort_timestamp_time']) for f in sonde['frames']]
H = int(round(L * h0 / w0 / 2) * 2)
lecteur = subprocess.Popen(
    ['ffmpeg', '-v', 'fatal', '-i', film, '-vf', f'scale={L}:{H}:flags=area', '-fps_mode', 'passthrough',
     '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], stdout=subprocess.PIPE)

largeurs, change, avant = [], [], None
while True:
    brut = lecteur.stdout.read(L * H)
    if len(brut) < L * H:
        break
    i = len(largeurs)
    im = np.frombuffer(brut, np.uint8).reshape(H, L)
    zone = im[int(H * 0.2):int(H * 0.65)]
    clair = np.median(zone[:, :8]) > 128
    # Le noir des murs, ou leur blanc en sombre : des colonnes entières, pas du texte.
    pris = np.where((zone < 70 if clair else zone > 225).sum(0) > H * 0.055)[0]
    largeurs.append(int(pris[-1] - pris[0]) if len(pris) else 0)
    z = zone.astype(np.int16)
    if avant is None or np.abs(z - avant).mean() > 0.4:
        change.append(i)
        avant = z
n = len(largeurs)
# Le plan : la dernière largeur, celle du repos. Tout commence à sa première apparition durable.
plan = largeurs[-1] if n else 0
premier = next((i for i in range(n - 2) if plan and all(abs(x - plan) <= 2 for x in largeurs[i:i + 3])), None)
bilan = dict(images=n, largeur=plan, ecarts=[])
if premier is not None:
    for i in range(premier, n):
        e = abs(largeurs[i] - plan) / plan
        if e > SEUIL:
            bilan['ecarts'].append([round(temps[i], 2), largeurs[i]])
jugee = not scene.startswith(('zoom', 'tournee'))
rate = jugee and (premier is None or bool(bilan['ecarts']))
bilan['jugee'] = jugee
json.dump(bilan, open(f'{sortie}.json', 'w'), ensure_ascii=False)
if premier is not None:
    choix = [i for i in change if i >= premier - 1][:64]
    if choix:
        cond = '+'.join(f'eq(n\\,{i})' for i in choix)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', film, '-vf',
                        f"select='{cond}',scale=240:-2,tile=8x{-(-len(choix) // 8)}:padding=4", '-fps_mode', 'passthrough',
                        '-frames:v', '1', '-q:v', '4', f'{sortie}.jpg'], check=False)
print(f"  film {scene} : {n} images, maison large de {plan} ; "
      + ('largeur non jugée (vue agrandie ou tournée)' if not jugee else f"écarts {bilan['ecarts'][:8] or 'aucun'}")
      + ('  <<<' if rate else ''))
sys.exit(1 if rate else 0)
