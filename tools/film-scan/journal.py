"""
CE QUE LE SCAN D'ESSAI A NOTÉ : la cadence, seconde par seconde, ce qui s'est
allumé, et si chaque bouton touché a bien été entendu par l'app.

    journal.py scene.txt
"""
import os
import statistics
import sys

nom = os.path.basename(sys.argv[1])
lignes = [l.rstrip().split(' ', 1) for l in open(sys.argv[1], encoding='utf-8') if ' ' in l]
lignes = [(float(t), q) for t, q in lignes]
secondes = [int(q.split()[2]) for _, q in lignes if q.startswith('seconde ')]
allumes = [(q.split()[1], q.split()[2]) for _, q in lignes if q.startswith('allume ')]
fautes = []
if secondes:
    # Celle où l'app s'installe ne juge personne.
    s = secondes[2:] or secondes
    print(f"  images par seconde : médiane {statistics.median(s):.0f}, pire {min(s)}, sur {len(s)} secondes")
else:
    fautes.append("aucune image comptée")
print("  allumés :", ', '.join(f'{n} à {t} s' for t, n in allumes) or 'rien')
for _, q in lignes:
    if q.startswith('mesures'):
        print('  ', q)
if nom.startswith('boutons'):
    for appui, attendu in (('Mettre en pause', 'pause'), ('Reprendre', 'reprise'), ('Terminer', 'terminer')):
        quand = next((t for t, q in lignes if q == f'appui {appui}'), None)
        vu = quand is not None and any(q == attendu and 0 <= t - quand < 1.5 for t, q in lignes)
        print(f"  « {appui} » : {'entendu' if vu else 'PAS ENTENDU'}")
        if not vu:
            fautes.append(f'« {appui} » touché, et rien')
# L'interrupteur de secours : parti à temps, pour la bonne raison, et le scan, lui, continue.
RAISONS = {'lent': 'couche', 'chaud': 'chaleur', 'panne': 'panne'}
option = nom.removesuffix('.txt').partition('-')[2]
secours = option in RAISONS
if secours:
    quand, pourquoi = next(((t, q.split()[2]) for t, q in lignes if q.startswith('retire ')), (None, None))
    if pourquoi != RAISONS[option]:
        fautes.append(f'retiré pour « {pourquoi} », attendu « {RAISONS[option]} »')
    else:
        apres = [int(q.split()[2]) for t, q in lignes if q.startswith('seconde ') and t > quand + 1]
        tard = [q for t, q in lignes if t > quand + 0.1 and (q.startswith('allume ') or q.startswith('nom '))]
        print(f'  retiré : {pourquoi} ; ensuite {len(apres)} secondes de scan, médiane {statistics.median(apres or [0]):.0f} images')
        if len(apres) < 10 or statistics.median(apres) < 55:
            fautes.append("le scan ne reprend pas sa cadence une fois l'habillage parti")
        if tard:
            fautes.append(f'il dessine encore après son départ : {tard[0]}')
if option in ('trou', 'nu'):
    fins = [q.split()[1:3] for _, q in lignes if q.startswith('endroit ')]
    print('  endroits :', ', '.join(' '.join(f) for f in fins) or 'aucun')
    if sum(f[0] == 'trou' for f in fins) != 1:
        fautes.append('le mur qui manque doit se montrer une fois, et une seule')
if option == 'nu':
    # Complété à la quarantième seconde, lu une seconde plus tard : il répond alors, lui seul, et une fois.
    venu = [(t, int(n)) for t, n in allumes if float(t) >= 40]
    if sum(n for _, n in venu) != 1 or float(venu[0][0]) > 43:
        fautes.append(f'le mur cherché doit briller une fois à son arrivée : {venu or "rien"}')
if '-sans' in nom and allumes:
    fautes.append('coupé, et pourtant quelque chose s’est allumé')
if nom.startswith('tour') and '-sans' not in nom and not secours and sum(int(n) for _, n in allumes) < 8:
    fautes.append('moins de huit éléments allumés sur dix')
if nom.startswith('tour') and '-sans' not in nom and not secours:
    noms = [q[4:] for _, q in lignes if q.startswith('nom ')]
    print('  noms dits :', ', '.join(noms) or 'aucun')
    for n in ('Coffre de volet', 'Canapé') + (() if option == 'nu' else ('Placard',)):
        if n not in noms:
            fautes.append(f'« {n} » n’a jamais été dit')
if any(q == 'maquette couverte' for _, q in lignes):
    fautes.append('une étiquette passe sur la maquette d’Apple')
for f in fautes:
    print('  <<<', f)
sys.exit(1 if fautes else 0)
