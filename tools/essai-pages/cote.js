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
/* Dans la page : le mur choisi, lu dans le plan. */
const CHOISI = `(() => { const s = [...document.querySelectorAll('svg')].sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0]; let p = s[Object.keys(s).find((k) => k.startsWith('__reactFiber$'))]; let r = p; while (r.return) r = r.return; const voir = (f) => { for (let q = f; q; q = q.sibling) { const m = q.memoizedProps || {}; if (m.onSelectWall && 'selectedWallId' in m) return { mur: m.selectedWallId, baie: m.selectedOpeningId ?? null, meuble: m.selectedObjectId ?? null }; const x = q.child && voir(q.child); if (x) return x; } return null; }; return voir(r.stateNode.current); })()`;
/* Dans la page : à combien de points du doigt est la baie DESSINÉE (ses traits visibles), et le chiffre. */
const ECART = `(id, x, y, v) => { const d = (a) => Math.hypot(Math.max(a.left - x, 0, x - a.right), Math.max(a.top - y, 0, y - a.bottom)); const traits = [...document.querySelectorAll('[data-testid="baie-' + id + '"] *, [data-testid="baie-' + id + '"]')].filter((e) => { const s = getComputedStyle(e); const vu = (c) => c && c !== 'none' && c !== 'transparent' && !/, 0\\)$/.test(c); return !e.children.length && (vu(s.fill) || vu(s.stroke)); }); const m = traits.map((e) => d(e.getBoundingClientRect())); return { baie: m.length ? +Math.min(...m).toFixed(1) : null, chiffre: +Math.hypot(Math.max(0, Math.abs(x - v.x) - v.l / 2), Math.max(0, Math.abs(y - v.y) - v.h / 2)).toFixed(1) }; }`;
const rayons = [0, 4, 8, 12, 16];
async function balayer(t, titre) { const vues = await t.page.evaluate(`(${autour})(${JSON.stringify(rayons)})`); console.log(`## ${titre} : ${vues.length} cotes`);
  for (const r of rayons) { const n = {}; vues.flatMap((v) => v.o[r]).forEach((x) => (n[x] = (n[x] || 0) + 1)); console.log(`   à ${r} points : ${JSON.stringify(n)}`); } return vues; }
const lacher = async (t) => { if (/B Fermer la sélection/.test(await t.lire())) await t.toucher('Fermer la sélection', 500); };
const dit = (c, mur) => (c.mur === mur ? 'son mur' : c.mur ? 'AUTRE MUR' : c.baie ? 'baie' : c.meuble ? 'meuble' : 'rien');
async function gestes(t, vues, titre) { let faux = 0;
  for (const v of vues.slice(0, 6)) { await t.glisser(v.x, v.y, v.x + (v.x > 190 ? -45 : 45), v.y + 30); let c = await t.page.evaluate(CHOISI); if (c.mur || c.baie || c.meuble) { faux++; console.log(`   GLISSER depuis ${v.texte} choisit ${dit(c, v.mur)}`); } await lacher(t); await t.glisser(v.x + (v.x > 190 ? -45 : 45), v.y + 30, v.x, v.y);
    await lacher(t); await t.pincer(v.x + 30, v.y, 60, 72, 300); c = await t.page.evaluate(CHOISI); if (c.mur || c.baie || c.meuble) { faux++; console.log(`   PINCER depuis ${v.texte} choisit ${dit(c, v.mur)}`); } await lacher(t); await t.pincer(v.x + 30, v.y, 72, 60, 300); await lacher(t); }
  console.log(`   ${titre} : 12 glissés et pincés depuis une cote, ${faux} choisissent quelque chose`); }
/* Deux chiffres voisins : entre les deux, chacun de son côté. */
async function voisins(t, vues, titre) { let bons = 0, n = 0; const autres = {};
  const loin = (v, x, y) => { const [w, h] = [v.l / 2, v.h / 2]; return Math.hypot(Math.max(0, Math.abs(x - v.x) - w), Math.max(0, Math.abs(y - v.y) - h)); };
  const paires = vues.flatMap((a, i) => vues.slice(i + 1).map((b) => [a, b])).filter(([a, b]) => Math.hypot(a.x - b.x, a.y - b.y) < 55).slice(0, 10);
  for (const [a, b] of paires) for (const k of [0.4, 0.6]) { const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k; const proche = [...vues].sort((p, q) => loin(p, x, y) - loin(q, x, y))[0]; if (loin(proche, x, y) > 11) continue;
    await t.taper(x, y, 600); const c = await t.page.evaluate(CHOISI); n++; const r = dit(c, proche.mur); if (r === 'son mur') bons++; else { autres[r] = (autres[r] || 0) + 1; if (r === 'AUTRE MUR') console.log(`   VOLÉ : entre ${a.texte} et ${b.texte}, ${proche.texte} attendu`); } await lacher(t); }
  console.log(`   ${titre} : ${paires.length} paires voisines, ${n} appuis entre deux, ${bons} choisissent la plus proche, ${JSON.stringify(autres)}`); }
(async () => {
  const t = await ouvrir({ sortie, taille: { width: 393, height: 852 }, nettete: 2, exemple: true, pro: true });
  for (const p of ['2D', 'Édition']) await t.toucher(p, 1200);
  const vues = await balayer(t, `${nom} exemple 393`);
  let bons = 0, total = 0; for (const v of vues.slice(0, 6)) for (const d of [0, -8, 8]) { await t.taper(v.x + (v.debout ? d : 0), v.y + (v.debout ? 0 : d), 700); const c = await t.page.evaluate(CHOISI); total++; if (c.mur === v.mur) bons++; else { const mes = c.baie ? await t.page.evaluate(`(${ECART})(${JSON.stringify(c.baie)}, ${v.x + (v.debout ? d : 0)}, ${v.y + (v.debout ? 0 : d)}, ${JSON.stringify(v)})`) : null; console.log(`   ${v.texte} à ${d} : ${dit(c, v.mur)} ${mes ? JSON.stringify(mes) : ''}`); if (!c.baie) { await t.page.screenshot({ path: `${sortie}/${nom}-ni-l-un-ni-l-autre.png` }); console.log((await t.lire()).split('\n').filter((l) => /^B/.test(l)).join(' | ')); } } await lacher(t); }
  console.log(`   LES MÊMES 18 APPUIS : ${bons} sur ${total}`);
  await gestes(t, vues, 'exemple');
  await t.toucher('2D', 600); const c = vues.find((v) => /^4,93/.test(v.texte)) || vues[0];
  await t.taper(c.x, c.y - 8, 900); await t.page.screenshot({ path: `${sortie}/${nom}-mur-choisi.png` }); await t.fermer().catch(() => {});
  for (const [titre, o, zoom] of [['exemple 375, au plus petit', { exemple: true }, 0.35], ['trente 375', { scan: 'trente' }, 1], ['trente 375, au plus petit', { scan: 'trente' }, 0.35], ['trente 375, deux fois', { scan: 'trente' }, 2]]) {
    const u = await ouvrir({ sortie, taille: { width: 375, height: 812 }, nettete: 2, pro: true, ...o });
    try { if (o.exemple) await u.toucher('2D', 1200); else { await u.scanner(); await u.toucher('Continuer avec ce plan', 2500); }
      await u.toucher('Édition', 1500); if (zoom < 1) await u.pincer(187, 400, 220, 60); if (zoom > 1) await u.pincer(187, 400, 80, 80 * zoom); await u.attendre(500);
      await u.page.screenshot({ path: `${sortie}/${nom}-${titre.replace(/[^a-z0-9]+/gi, '-')}.png` });
      const w = await balayer(u, `${nom} ${titre}`); let ok = 0, n = 0; const non = {}; for (const v of w.filter((q) => q.x > 20 && q.x < 355 && q.y > 130 && q.y < 620).slice(0, 8)) for (const d of [0, -8, 8]) { await u.taper(v.x + (v.debout ? d : 0), v.y + (v.debout ? 0 : d), 600); const c2 = await u.page.evaluate(CHOISI); n++; const r = dit(c2, v.mur); if (r === 'son mur') ok++; else non[r] = (non[r] || 0) + 1; await lacher(u); }
      console.log(`   vrais doigts : ${ok} sur ${n}, sinon ${JSON.stringify(non)}`); await voisins(u, w.filter((q) => q.x > 20 && q.x < 355 && q.y > 130 && q.y < 620), titre); await gestes(u, w.filter((q) => q.x > 60 && q.x < 315 && q.y > 150 && q.y < 560), titre);
    } catch (e) { console.log('RATÉ', titre, String(e.stack).split('\n').slice(0, 2).join(' ')); } await u.fermer().catch(() => {}); }
})().catch((e) => { console.log('ARRET', e.stack); process.exitCode = 1; });
