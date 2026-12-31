p='src/components/FloorplanEditor.tsx'; s=open(p).read()
a="    for (const [id, p] of trouvees) poses.set(id, porterLaPlace(p, m, mMots));\n    return { m, poses, ecarts:"
assert a in s
s=s.replace(a,"""    if (zoom > 3.5 && detail) for (const e of items) if (!poses.has(e.id) && /c1#1|c4|c0#1|m0/.test(e.id)) {
      const nb = prises.length; const tous = [...prises, ...boites, ...encombrants];
      console.log('BLOQUE', e.id, zoom.toFixed(2), e.places.map((p) => { const b = autourDe(p, e.taille); return p.nom + '<' + tous.map((o, i) => (b.x > o.x + o.w + 3 || o.x > b.x + b.w + 3 || b.y > o.y + o.h + 3 || o.y > b.y + b.h + 3 ? '' : (i < nb ? 'nom' : i < nb + boites.length ? 'cote' : 'enc') + i)).filter(Boolean).join(',') + '>'; }).join(' '));
    }
"""+a); open(p,'w').write(s)
