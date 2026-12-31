"""Range les artefacts d'un duel et écrit resultats/duel-*.txt."""
import glob,os,shutil,subprocess,sys
V=[l.split()[0] for l in open('tools/juge/duel') if l.strip()];T='/tmp/duel'
for v in V:
    for g in 'nlsc':
        os.makedirs(f'{T}/{v}/{g}',exist_ok=True)
        for f in glob.glob(f'a/d-{v}-*/{g}[0-9].json'): shutil.copy(f,f'{T}/{v}/{g}/')
def ecrire(nom,*c):
    with open(f'resultats/{nom}.txt','w') as f: subprocess.run([sys.executable,*c],stdout=f,stderr=subprocess.STDOUT)
for f in glob.glob('resultats/duel-*'): os.remove(f)
for v in V:
    for g in 'nl': ecrire(f'duel-{v}-{g}','tools/juge/jugelogis.py','3',*sorted(glob.glob(f'{T}/{v}/{g}/*.json')))
for a,b in zip(V,V[1:]):
    for g in 'nl': ecrire(f'duel-paires-{a}-{b}-{g}','tools/juge/paireslogis.py',f'{T}/{a}/{g}',f'{T}/{b}/{g}')
for g,s in (('s','juge'),('c','bilancasse')):
    with open(f'resultats/duel-{s}.txt','w') as o:
        for n in sorted({os.path.basename(f) for v in V for f in glob.glob(f'{T}/{v}/{g}/*.json')}):
            L=[]
            for v in V:
                if os.path.exists(f'{T}/{v}/{g}/{n}'): shutil.copy(f'{T}/{v}/{g}/{n}',f'{T}/{n[:-5]}_{v}.json');L.append(f'{T}/{n[:-5]}_{v}.json')
            o.write(f'=== {n}\n');o.flush();subprocess.run([sys.executable,f'tools/juge/{s}.py',*L],stdout=o,stderr=subprocess.STDOUT)
with open('resultats/rates.txt','w') as o:
    for f in glob.glob('a/*/*.log'):
        t=open(f).read()
        if '✓' not in t: o.write(f+'\n'+t[-600:]+'\n')
