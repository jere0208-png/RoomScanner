"""sommer.py f.json… : additionne les travaux ; un tableau par paire."""
import json,sys
O={}
for f in sys.argv[1:]:
    for p,D in json.load(open(f)).items():
        for k,r in D.items():
            t=O.setdefault(p,{}).setdefault(k,{'n':0,'ch':0,'q':{},'abime':[],'pire':[],'gueri':0,'sain':0})
            for z in('n','ch','gueri','sain','abime','pire'): t[z]+=r[z]
            for q,c in r['q'].items(): t['q'][q]=[x+y for x,y in zip(t['q'].get(q,[0,0,0]),c)]
for p,D in O.items():
    for fam,nom in (('l','LOGEMENTS ORDINAIRES ET CROIX'),('s','ANCIEN BANC')):
        E={k:r for k,r in D.items() if k[0]==fam}
        if not E: continue
        print(f"\n######## {p} {nom} : {sum(r['n'] for r in E.values())} logements, {sum(r['ch'] for r in E.values())} changes, sains avant {sum(r['sain'] for r in E.values())}, SAINS ABIMES {sum(len(r['abime']) for r in E.values())}, gueris {sum(r['gueri'] for r in E.values())}, deja malades et plus graves {sum(len(r['pire']) for r in E.values())}")
        for k,r in E.items():
            if not r['ch']: continue
            print(f"{k} | n{r['n']} ch{r['ch']} sains{r['sain']} abimes{len(r['abime'])} gueris{r['gueri']} pires{len(r['pire'])} | "+' '.join(f'{q}:{c[0]}>{c[1]}' for q,c in sorted(r['q'].items()) if c[0]!=c[1]))
            for e in r['abime'][:3]: print('      ABIME',*e)
            for e in r['pire'][:2]: print('      PIRE',*e)
# l'état de la dernière version
