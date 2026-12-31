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
if '-sans' in nom and allumes:
    fautes.append('coupé, et pourtant quelque chose s’est allumé')
if nom.startswith('tour') and '-sans' not in nom and sum(int(n) for _, n in allumes) < 8:
    fautes.append('moins de huit éléments allumés sur dix')
if nom.startswith('tour') and '-sans' not in nom:
    noms = [q[4:] for _, q in lignes if q.startswith('nom ')]
    print('  noms dits :', ', '.join(noms) or 'aucun')
    for n in ('Coffre de volet', 'Canapé', 'Placard'):
        if n not in noms:
            fautes.append(f'« {n} » n’a jamais été dit')
if any(q == 'maquette couverte' for _, q in lignes):
    fautes.append('une étiquette passe sur la maquette d’Apple')
for f in fautes:
    print('  <<<', f)
sys.exit(1 if fautes else 0)
