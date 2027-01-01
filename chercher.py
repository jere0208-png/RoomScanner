import json,urllib.request,urllib.parse,os
UA={'User-Agent':'image-classification-test/1.0'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=40).read()
for d,q in {'plaque':'induction cooktop kitchen counter','vitro':'ceramic glass hob worktop','plan':'empty kitchen countertop granite','evier':'kitchen sink countertop stainless','buffet':'sideboard living room furniture'}.items():
    os.makedirs('img/'+d,exist_ok=True)
    u='https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode({'action':'query','format':'json','generator':'search','gsrnamespace':6,'gsrlimit':10,'gsrsearch':q+' filetype:bitmap','prop':'imageinfo','iiprop':'url','iiurlwidth':800})
    try: p=json.loads(get(u))['query']['pages'].values()
    except Exception as e: print('RIEN',d,e); continue
    for k,x in enumerate(p):
        try:
            b=get(x['imageinfo'][0]['thumburl']); open(f'img/{d}/{k}.jpg','wb').write(b); print('TITRE',d,k,x['title'])
        except Exception as e: print('raté',d,k,e)
