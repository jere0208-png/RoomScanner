"""
CE QUE LA CARTE GRAPHIQUE A DESSINÉ, image par image (journal de l'app, voir
`JournalDuPassage` dans RoomScanVisite.swift).

  journal.py scene-natif.txt scene-appuis.txt

Un passage est refusé si la maquette sort de la fenêtre, si la hauteur du
logement revient en arrière, si elle bouge hors d'un passage, ou s'il n'y a pas
eu de passage du tout. Les délais sont donnés, pas jugés : ils sont ceux du Mac.
"""
import os
import sys

natif, appuis = sys.argv[1:3]
if not os.path.exists(natif):
    sys.exit(f"{natif} : l'app n'a rien écrit")
lignes = [l.rstrip().split(' ', 1) for l in open(natif, encoding='utf-8') if ' ' in l]
lignes = sorted(((float(t), q) for t, q in lignes), key=lambda l: l[0])
doigts = [l.split(' ', 2) for l in open(appuis, encoding='utf-8') if l.startswith('DOIGT')]
doigts = [(float(t), q.strip()) for _, t, q in doigts if q.startswith('appui')]
JEU = 0.02
# « Réduire les animations » : la maquette se remet à plat d'un coup, sous le plan déjà revenu.
calme = '-calme' in os.path.basename(natif)
fautes, delais, durees, images, secours = [], [], [], [], 0
if not doigts:
    sys.exit("aucun appui")
debut = doigts[0][0]
k, vers, depart, vues, trou, avant = None, None, 0.0, 0, 0.0, 0.0
for t, q in lignes:
    mots = q.split()
    quand = f'{t - debut:.2f} s'
    if q == 'hors fenetre' and t > debut:
        fautes.append(f'{quand} : la maquette sort de la fenêtre')
    elif mots[0] == 'passer':
        vers, depart, vues, trou, avant = float(mots[1]), t, 0, 0.0, t
        appui = max((d for d, _ in doigts if d <= t), default=None)
        if appui is not None:
            delais.append(round((t - appui) * 1000))
    elif mots[0] == 'fini':
        durees.append(round((t - depart) * 1000))
        images.append((vues, round(trou * 1000)))
        secours += mots[2] == 'secours'
        k, vers = float(mots[1]), None
    elif mots[0] == 'image':
        ici = float(mots[1])
        if vers is None:
            if k is not None and abs(ici - k) > JEU and t > debut and not calme:
                fautes.append(f'{quand} : hors passage, la hauteur saute de {k:.2f} à {ici:.2f}')
        else:
            vues, trou, avant = vues + 1, max(trou, t - avant), t
            if k is not None and (ici - k) * (1 if vers > 0.5 else -1) < -JEU:
                fautes.append(f'{quand} : en route vers {vers:.0f}, la hauteur recule de {k:.2f} à {ici:.2f}')
        k = ici
if not durees:
    fautes.append('aucun passage mené à son terme')
print(f"  carte graphique : {len(durees)} passages ; de l'appui à l'ordre {delais} ms ; durée {durees} ms ; "
      f"(images, plus long trou en ms) {images} ; finis par le secours {secours}")
for f in fautes:
    print('  <<<', f)
sys.exit(1 if fautes else 0)
