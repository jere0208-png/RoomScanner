// ESSAI SEULEMENT, jamais fusionné : autour de chaque cote, qui répond sous un doigt mal posé ; puis la cote, le mur, sa longueur.
const { ouvrir } = require('../essai-web/iphone');
const [sortie, nom] = process.argv.slice(2);
/* Dans la page : chaque cote écrite, et qui prend l'appui à r points, dans huit directions. */
function autour(rayons) {
  const fibreDe = (e) => { for (let n = e; n; n = n.parentElement) { const k = Object.keys(n).find((x) => x.startsWith('__reactFiber$')); if (k) return n[k]; } return null; };
  const qui = (x, y) => { const e = document.elementFromPoint(x, y); if (!e) return 'hors'; let presse = false;
    for (let p = fibreDe(e); p; p = p.return) { const m = p.memoizedProps || {}, k = String(p.key ?? ''); if (typeof m.onPress === 'function') presse = true; if (!presse) continue;
      let r; if ((r = /^(?:doigt|autour)-cote-(.*)/.exec(k))) return `mur:${r[1]}`; if ((r = /^doigt-nom-(.*)/.exec(k))) return 'nom'; if (/^doigt-arc-/.test(k) || /^baie-/.test(m.testID || '')) return 'baie'; if (/^prise-/.test(k)) return 'meuble';
      if ((r = /^pier-hit-(.*)-\d+$/.exec(k))) return `mur:${r[1]}`; if ((r = /^halo-(.*)/.exec(k)) && !m.wall) return `mur:${r[1]}`; if (m.wall && m.mapping) return `mur:${m.wall.id}`; if (m.objet) return 'meuble'; if (m.accessibilityLabel) return `bouton ${m.accessibilityLabel}`; if (typeof m.piece === 'string') return 'sol'; }
    return presse ? '?' : 'rien'; };
  const vues = [];
  for (const s of document.querySelectorAll('[data-testid="mots-du-plan"] svg')) { const texte = s.textContent.trim(); if (!/^\d+,\d\d( m)?$/.test(texte)) continue;
    let mur = null; for (let p = fibreDe(s); p && !mur; p = p.return) if (p.memoizedProps?.wall && p.memoizedProps?.place) mur = p.memoizedProps.wall.id; if (!mur) continue;
    const b = (s.querySelector('text') || s).getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2; if (vues.some((v) => v.mur === mur)) continue;
    const debout = b.height > b.width; const o = {};
    for (const r of rayons) o[r] = (debout ? [[-r, 0], [r, 0]] : [[0, -r], [0, r]]).map(([dx, dy]) => qui(x + dx, y + dy)).map((q) => (q === `mur:${mur}` ? 'oui' : q.replace(/^mur:.*/, 'autre mur')));
    vues.push({ mur, texte, x, y, debout, l: Math.round(b.width), h: Math.round(b.height), o }); }
  return vues;
}
(async () => { for (const width of [393, 375]) {
  const t = await ouvrir({ sortie, taille: { width, height: width === 393 ? 852 : 667 }, nettete: 2, exemple: true, pro: true });
  const photo = async (n) => { await t.page.screenshot({ path: `${sortie}/${nom}-${width}-${n}.png` }); console.log(`== ${nom}-${width}-${n}\n${await t.lire()}`); };
  for (const p of ['2D', 'Édition']) await t.toucher(p, 1200);
  const rayons = [0, 4, 8, 12, 16]; const vues = await t.page.evaluate(`(${autour})(${JSON.stringify(rayons)})`);
  console.log(`## ${nom} ${width} : ${vues.length} cotes`); for (const v of vues) console.log(`   ${v.texte} ${v.debout ? 'debout' : 'couchée'} ${v.l}x${v.h} | ${rayons.map((r) => `${r}: ${v.o[r].join('/')}`).join(' | ')}`);
  for (const r of rayons) { const c = vues.flatMap((v) => v.o[r]); const n = {}; c.forEach((x) => (n[x] = (n[x] || 0) + 1)); console.log(`   à ${r} points : ${JSON.stringify(n)}`); }
  // De vrais doigts, sur les cotes, à 0 puis à 8 points, chaque côté.
  let bons = 0, total = 0;
  for (const v of vues.slice(0, 6)) for (const d of [0, -8, 8]) { await t.taper(v.x + (v.debout ? d : 0), v.y + (v.debout ? 0 : d), 700); const l = await t.lire(); const ok = /Retirer le mur/.test(l); total++; if (ok) bons++; else console.log(`   vrai doigt ${v.texte} à ${d} : ${(l.match(/B (Retirer|Fermer)[^\[]*/g) || ['rien']).join(', ')}`); if (/B Fermer la sélection/.test(l)) await t.toucher('Fermer la sélection', 500); }
  console.log(`   vrais doigts : ${bons} sur ${total}`);
  // Le chemin entier, sur la cote que les lecteurs ont touchée.
  await photo('1-plan');
  const c = vues.find((v) => /^4,(93|13)/.test(v.texte)) || vues[0];
  await t.taper(c.x, c.y, 900); await photo('2-cote-touchee');
  await t.toucher('Mesures', 1100); await photo('3-mesures');
  await t.page.keyboard.press('Escape'); await t.fermer().catch(() => {});
  const u = await ouvrir({ sortie, taille: { width, height: width === 393 ? 852 : 667 }, nettete: 2, exemple: true, pro: true });
  const photo2 = async (n) => { await u.page.screenshot({ path: `${sortie}/${nom}-${width}-${n}.png` }); console.log(`== ${nom}-${width}-${n}\n${await u.lire()}`); };
  for (const p of ['2D', 'Édition']) await u.toucher(p, 1200);
  // Un meuble au milieu, choisi : la flèche qui tourne, à côté d'« Annuler ».
  const m = await u.page.evaluate(() => { const s = window.essai.scan.getState(); const o = s.objects.find((x) => /bed|sofa|table/i.test(x.category || x.type || '')) || s.objects[0]; s.moveObject?.(o.id, 0.01, 0); return o.id; });
  await u.attendre(500);
  const place = await u.page.evaluate((id) => { for (const e of document.querySelectorAll('svg *')) { const k = Object.keys(e).find((x) => x.startsWith('__reactFiber$')); for (let p = e[k], i = 0; p && i < 6; p = p.return, i++) if (p.key === `prise-${id}`) { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; } } return null; }, m);
  if (place) await u.taper(place[0], place[1], 1000); await photo2('4-meuble');
  await u.fermer().catch(() => {});
} })().catch((e) => { console.log('ARRET', e.stack); process.exitCode = 1; });
