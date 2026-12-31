// ESSAI SEULEMENT, jamais fusionné : de vraies ouvertures au toucher, dans les deux modes, relues une par une.
const { ouvrir } = require('../essai-web/iphone'); const { regarder } = require('../essai-web/appuis');
const sortie = process.argv[2]; const [w, h] = (process.argv[3] || '402x874').split('x').map(Number);
let rates = 0; const dit = (ok, mot) => { if (!ok) rates++; console.log(`${ok ? '      ' : 'RATÉ  '}${mot}`); };
(async () => {
  for (const elec of [false, true]) for (const theme of ['light', 'dark']) {
    const cle = `${elec ? 'elec' : 'plan'}-${theme}`; console.log(`\n== ${cle}`);
    const t = await ouvrir({ sortie: `${sortie}/${cle}`, taille: { width: w, height: h }, nettete: 2, exemple: true, elec, theme });
    try {
      const ou = async () => { await t.toucher('Édition', 1000); const r = await t.page.evaluate(`(${regarder})()`); await t.toucher('Terminer', 1000); return r; };
      const etat = async () => { const m = await t.lire(); return { m, edition: /B Terminer/.test(m), fiche: /B Fermer la sélection/.test(m) }; };
      const taper = async (p, pause = 900) => t.taper(p.x, p.y, pause);
      const vide = { x: w / 2, y: h * 0.24 };
      await t.toucher('2D', 1200); await t.photo('lecture'); const r = await ou(); const pt = (quoi, part = '50 %') => r.points.find((q) => q.quoi === quoi && q.ou === part);
      const ids = [...new Set(r.points.map((q) => q.quoi).filter((q) => /^baie:/.test(q)))]; console.log('   ' + ids.join(' '));
      // Chaque porte et chaque fenêtre, en trois points.
      for (const id of process.argv[4] ? [] : ids) for (const part of ['25 %', '50 %', '75 %']) { const p = pt(id, part); if (!p) continue; await taper(p); const e = await etat();
        if (part === '50 %' && /porte-chambre|porte-sde|fenetre-chambre/.test(id)) await t.photo(id.slice(5));
        dit(e.fiche || /Quel|Lequel/i.test(e.m), `${id} ${part} (${p.x.toFixed(0)},${p.y.toFixed(0)}) : ${e.fiche ? 'fiche' : 'autre chose'}`);
        if (e.fiche) { await t.toucher('Fermer la sélection', 900); const f = await etat(); if (f.edition) dit(false, `${id} : l’Édition est restée`); }
        else { await t.photo('autre-' + id.slice(5) + part.slice(0, 2)); throw new Error(`${id} ${part} n’ouvre pas sa fiche`); } }
      // Un meuble, puis le vide.
      const lit = r.points.find((q) => /^meuble:/.test(q.quoi) && q.web === q.quoi && q.x > w * 0.62 && q.y < h * 0.5); if (lit) { await taper(lit); await t.photo('meuble'); dit(/Retirer le meuble|Pivoter|Tourner/.test((await etat()).m), 'meuble ' + lit.quoi); await taper(vide); const e = await etat(); dit(!e.edition, 'le vide rend la lecture'); await t.photo('meuble-referme'); }
      // Une retouche, la fiche fermée, « Annuler ».
      const porte = pt('baie:porte-chambre'); const avant = await t.etat('scan', (s) => JSON.stringify(s.openings));
      await taper(porte); await t.toucher('Charnière', 700); await t.photo('retouche'); dit(avant !== (await t.etat('scan', (s) => JSON.stringify(s.openings))), 'la charnière a changé de côté'); await t.toucher('Fermer la sélection', 500); await t.photo('retouche-fermee');
      const m = await etat(); dit(!m.edition && /Plan modifié/.test(m.m) && /Annuler/.test(m.m), 'le message est là, en lecture'); await t.toucher('Annuler', 900); await t.photo('retouche-annulee');
      dit(avant === (await t.etat('scan', (s) => JSON.stringify(s.openings))), 'la porte est revenue');
      // L'interrupteur de la salle d'eau, sous sa porte : sa fiche, sans quitter la lecture.
      if (elec) { await t.taper(pt('baie:porte-sde').x + 9, pt('baie:porte-sde').y + 22, 900); await t.photo('interrupteur'); const e = await etat(); dit(!e.edition && !e.fiche && e.m !== m.m, 'l’interrupteur ouvre sa fiche, en lecture'); await t.toucher('Fermer', 900).catch(() => {}); if (/Fermer/.test((await etat()).m)) await taper({ x: w / 2, y: 90 }); }
      // Un glissé et un pincement partis d'une porte.
      await t.glisser(porte.x, porte.y, porte.x + 60, porte.y + 30); dit(!(await etat()).edition, 'un glissé n’ouvre rien'); await t.pincer(porte.x, porte.y, 60, 120); dit(!(await etat()).edition, 'un pincement n’ouvre rien'); await t.photo('apres-gestes');
    } catch (x) { dit(false, String(x).split('\n')[0]); await t.photo('rate').catch(() => {}); } finally { t.reseau.length = 0; await t.fermer(); }
  }
  // Trente pièces : la porte vue de loin, sans appareil posé près d'elle, puis l'interrupteur de l'exemple au plus petit zoom.
  const t = await ouvrir({ sortie: `${sortie}/loin`, taille: { width: w, height: h }, nettete: 2, exemple: true, elec: true });
  try { await t.toucher('2D', 1200); await t.pincer(w / 2, h * 0.48, 260, 110); await t.attendre(900); await t.photo('loin'); await t.toucher('Édition', 1000); const r = await t.page.evaluate(`(${regarder})()`); await t.toucher('Terminer', 1000);
    for (const id of ['baie:porte-chambre', 'baie:porte-sde', 'baie:porte-bureau']) for (const part of ['25 %', '50 %', '75 %']) { const p = r.points.find((q) => q.quoi === id && q.ou === part); await t.taper(p.x, p.y, 900); const m = await t.lire(); const f = /B Fermer la sélection/.test(m); dit(f, `loin ${id} ${part} (${p.x.toFixed(0)},${p.y.toFixed(0)})`); if (!f) { await t.photo('loin-' + id.slice(5) + part.slice(0, 2)); break; } await t.toucher('Fermer la sélection', 700); }
  } catch (x) { dit(false, String(x).split('\n')[0]); } finally { t.reseau.length = 0; await t.fermer(); }
  console.log(`\n${rates} raté(s)`);
})();
