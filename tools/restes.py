import json,sys
v=sys.argv[1]
for l in ('regler','voir'):
    for x in open(f'o/{v}.{l}.json'):
        o=json.loads(x)
        if (o['trop'] and not o['nom'].startswith(('faux','rampant'))): print('R',l,'TROP',o['nom'],o['cond'][13:],o['dit'],o['g'],o['e'],json.dumps(o['hauts']))
    for x in open(f'o/{v}.{l}.json'):
        o=json.loads(x)
        if l=='regler' and o['vide']: print('R',l,'VIDE',o['nom'],o['cond'][13:],o['dit'],o['g'],o['e'],json.dumps(o['hauts']))
