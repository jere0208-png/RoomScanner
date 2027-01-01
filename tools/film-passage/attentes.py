"""
CE QU'ON ATTEND APRÈS UN SCAN, lu au journal de l'app (voir `atelier.js`).

  attentes.py scene-natif.txt scene-appuis.txt

Chaque attente va du doigt levé, à l'heure du doigt, à ce que l'écran montre. Les
délais sont ceux du Mac de GitHub : on compare avant et après, on ne les lit pas
comme ceux d'un iPhone.
"""
import json
import os
import sys

natif, appuis = sys.argv[1:3]
fiche = os.path.basename(natif)[:-len('-natif.txt')]
if not os.path.exists(natif):
    sys.exit(f'{fiche} : l’app n’a rien écrit')
L = [l.rstrip('\n').split(' ', 1) for l in open(natif, encoding='utf-8') if ' ' in l]
L = sorted(((float(t), q) for t, q in L), key=lambda l: l[0])
A = [l.rstrip('\n').split(' ', 2) for l in open(appuis, encoding='utf-8') if l.startswith('DOIGT')]
A = [(float(t), q[6:]) for _, t, q in A if q.startswith('appui ')]


def premier(debut, t0=0.0):
    return next((t for t, q in L if t >= t0 and q.startswith(debut)), None)


def ms(a, b):
    return None if a is None or b is None else round((b - a) * 1000)


def blocs(genre, a, b):
    """Les arrêts d'un fil qui touchent [a, b] : l'heure notée est celle de la reprise."""
    sortie = []
    for t, q in L:
        if q.startswith(genre + ' '):
            d = int(q.split()[1])
            if t > a and t - d / 1000 < b:
                sortie.append(d)
    return sortie


bilan = dict(scene=fiche)
t0 = premier('releve')
if t0:
    bilan['page'] = ms(t0, premier('vu enFin=true', t0))
    bilan['maquette commandee'] = ms(t0, premier('etat maquette=true', t0))
    bilan['maquette accrochee'] = ms(t0, premier('accrochee maquette', t0))
    bilan['maquette prete'] = ms(t0, premier('prete maquette', t0))
    bilan['visite prete'] = ms(t0, premier('prete visite', t0))
glisses = dict(js=[], principal=[], doigts=0)
for t, quoi in A:
    pose = premier('doigt pose', t - 0.05)
    if pose is None:
        bilan[quoi] = 'doigt perdu'
        continue
    leve = premier('doigt leve', pose) or pose
    if quoi == '3D':
        p = premier('passer 1', pose)
        bilan['3D : ordre'] = ms(leve, p)
        bilan['3D : fini'] = ms(leve, premier('fini 1', p)) if p else None
        # Depuis le relevé : l'écran figé retarde aussi l'appui, et le cacherait.
        bilan['total : 3D'] = ms(t0 or L[0][0], premier('fini 1', p)) if p else None
    elif quoi == 'Visiter':
        # Déjà prête avant l'appui : la première image visible suffit.
        ouvert = premier('vu explorant=true', pose)
        # Préparée derrière le plan, elle s'annonce par la porte ; sinon par elle-même.
        pret = premier('prete porte', pose) or premier('prete visite', pose)
        bilan['visite : ouverte'] = ms(leve, ouvert)
        bilan['visite : image'] = ms(leve, max(pret, ouvert)) if pret and ouvert else None
        bilan['total : visite'] = ms(t0 or L[0][0], max(pret, ouvert)) if pret and ouvert else None
        # Zéro : la vue préparée a servi telle quelle, ni maillage ni lumière à refaire.
        bilan['visite : envois a l appui'] = sum(1 for t, q in L if pose <= t < pose + 12 and q.startswith('commandee visite'))
        voile = premier('vu voile=leve', pose)
        if voile:
            bilan['visite : voile leve'] = ms(leve, voile)
        mont = premier('commandee visite', pose)
        if ouvert and mont:
            # Douze secondes : le délai de secours aurait joué.
            bilan['visite : attend la maquette'] = ms(ouvert, mont)
    elif quoi == 'Retour au plan':
        bilan['retour : plan revu'] = ms(leve, premier('vu explorant=false', pose))
        bilan['retour : pendant le voile'] = not any(q == 'vu voile=leve' for t, q in L if t < pose)
    elif quoi == 'Meuble':
        bilan['meuble : fiche'] = ms(leve, premier('vu choix=meuble', pose))
    elif quoi == 'Retour':
        bilan['quitter : arrets ecran'] = blocs('principal', pose, leve + 6)
    elif quoi == 'zoom':
        bilan['zoom : arrets js'] = blocs('js', pose, leve + 0.6)
        bilan['zoom : arrets ecran'] = blocs('principal', pose, leve + 0.6)
    elif quoi == 'glisse':
        glisses['doigts'] += 1
        glisses['js'] += blocs('js', pose, leve)
        glisses['principal'] += blocs('principal', pose, leve)
if glisses['doigts']:
    bilan['glisse : arrets js sous le doigt'] = glisses['js']
    bilan['glisse : arrets ecran sous le doigt'] = glisses['principal']
calculs = {}
for t, q in L:
    if q.startswith('calcul '):
        _, nom, *d = q.split()
        calculs.setdefault(nom, []).append(' '.join(d))
bilan['calculs'] = calculs
fin = L[-1][0]
bilan['memoire'] = max((int(q.split()[1]) for _, q in L if q.startswith('memoire ')), default=None)
bilan['plus longs arrets js'] = sorted(blocs('js', t0 or L[0][0], fin), reverse=True)[:6]
bilan['plus longs arrets ecran'] = sorted(blocs('principal', t0 or L[0][0], fin), reverse=True)[:6]
print(f'== {fiche}')
for cle, val in bilan.items():
    if cle != 'scene':
        print(f'   {cle:36} {val}')
json.dump(bilan, open(natif.replace('-natif.txt', '-attentes.json'), 'w'), ensure_ascii=False)
