/**
 * QUI RÉPOND SOUS LE DOIGT, partout sur le plan. « Toucher un mur près d'un nom ne fait rien » (30/12/2026) : chaque nom avait reçu sa
 * feuille `<Svg>` au-dessus des murs, plus large que ses lettres, et le contrôle des gestes ne jugeait que des images. Ici, on touche le
 * milieu et les quarts de CHAQUE tronçon de mur, de chaque baie et de chaque meuble, et le milieu des lettres de chaque nom.
 *
 *   node tools/essai-web/controle-gestes.js --appuis --sortie /dossier [--plan exemple,t2] [--taille 375x812,390x844] [--zoom 1,2,4]
 *
 * Deux juges : le navigateur, et la règle de l'iPhone (`RNSVGSvgView` garde tout appui tombé dans son CADRE, dessiné ou non). Puis de
 * vrais appuis là où un mot est au plus près. Un mur, une baie, un meuble passent toujours avant un nom ou une cote,
 * à une exception que l'app tranche ensuite : la cote plus proche du doigt que la baie touchée (`doigtdunecote`).
 */
/* global window, document, Element, innerWidth, innerHeight, getComputedStyle, DOMPoint, SVGElement */

/** Tourne DANS la page : chaque point visé, ce qui devait répondre, et qui répond. */
function regarder() {
  // L'arbre du MOMENT : la fibre notée sur un élément peut être celle du rendu d'avant, sans son geste.
  const hotes = new Map(), parents = new Map(), fibre = (e) => { for (let n = e; n; n = n.parentElement) if (hotes.has(n)) return hotes.get(n); return null; };
  const remonter = (f, dit) => { for (let p = f; p; p = parents.get(p)) { const r = dit(p); if (r) return r; } return null; };
  const cle = (p, debut) => typeof p.key === 'string' && p.key.startsWith(debut) && p.key.slice(debut.length);
  /** Le nom de ce qui porte cette fibre. */
  const nommer = (f) => remonter(f, (p) => { const m = p.memoizedProps || {}; let k;
    if ((k = cle(p, 'doigt-nom-') || cle(p, 'label-'))) return `nom:${k}`;
    if ((k = cle(p, 'doigt-cote-') || cle(p, 'autour-cote-'))) return `cote:${k}`;
    if ((k = cle(p, 'doigt-arc-'))) return `baie:${k}`;
    if ((k = cle(p, 'prise-'))) return `meuble:${k}`;
    if ((k = cle(p, 'pier-hit-'))) return `mur:${k.replace(/-\d+$/, '')}`;
    if (/^baie-/.test(m.testID || '')) return `baie:${m.testID.slice(5)}`;
    if (m.wall && m.place) return `cote:${m.wall.id}`;
    if (m.wall && m.mapping) return `mur:${m.wall.id}`;
    if (m.objet && m.render) return `meuble:${m.objet.id}`;
    if (typeof m.piece === 'string' && m.t === undefined && !cle(p, 'fond-')) return `sol:${m.piece}`;
    return null; });
  const mots = document.querySelector('[data-testid="mots-du-plan"]');
  const papiers = [...(mots?.querySelectorAll('svg') ?? [])].filter((s) => getComputedStyle(s).pointerEvents !== 'none');
  const plan = [...document.querySelectorAll('svg')].sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0];
  const local = (e, x, y) => new DOMPoint(x, y).matrixTransform(e.getScreenCTM().inverse());
  const dansLePapier = (s, x, y) => { const p = local(s, x, y), v = s.viewBox.baseVal; return p.x >= v.x - 1 && p.x <= v.x + v.width + 1 && p.y >= v.y - 1 && p.y <= v.y + v.height + 1; };
  const repond = (x, y) => {
    if (x < 1 || y < 1 || x > innerWidth - 1 || y > innerHeight - 1) return null;
    const e = document.elementFromPoint(x, y); if (!e) return null;
    const auPlan = plan.contains(e) || mots?.contains(e); if (!auPlan) return null; // sous un bouton : rien à dire
    // L'iPhone : le premier papier dont le cadre tient le point garde l'appui.
    const papier = papiers.findLast((s) => dansLePapier(s, x, y));
    const porteur = remonter(fibre(e), (p) => (typeof p.memoizedProps?.onPress === 'function' ? p : null)); const dedans = papier && porteur && papier.contains(e);
    return { web: porteur ? nommer(porteur) || 'fond' : 'rien', iphone: papier && !dedans ? `papier de ${nommer(fibre(papier))}` : porteur ? nommer(porteur) || 'fond' : 'rien' };
  };
  // Les murs et les baies, dans le repère de leur feuille ; les meubles, par leur cible.
  const murs = new Map(), meubles = new Map(); const baies = window.essai.scan.getState().openings; let repere = null, etat = null;
  const parcourir = (f, parent) => { for (let p = f; p; p = p.sibling) { const m = p.memoizedProps || {}; parents.set(p, parent); if (p.stateNode instanceof Element) hotes.set(p.stateNode, p);
    if (m.wall && m.quad !== undefined && m.mapping && m.sansCorps) { const q = m.quad, mi = (u, v) => ({ x: (u.x + v.x) / 2, z: (u.z + v.z) / 2 }); murs.set(m.wall.id, { ...m.wall, vu: q ? [mi(q.a1, q.a2), mi(q.b1, q.b2)] : [m.wall.a, m.wall.b] }); if (!repere) { let h = p; while (h && !(h.stateNode instanceof SVGElement)) h = h.child; if (h) repere = { px: m.mapping.toPx, e: h.stateNode }; } }
    if (m.onSelectWall && m.onSelectOpening && 'selectedWallId' in m && !etat) etat = m;
    const k = cle(p, 'prise-'); if (k && !meubles.has(k)) { let h = p; while (h && !(h.stateNode instanceof SVGElement)) h = h.child; if (h) meubles.set(k, h.stateNode); }
    if (p.child) parcourir(p.child, p); } };
  let racine = plan[Object.keys(plan).find((k) => k.startsWith('__reactFiber$'))]; while (racine.return) racine = racine.return; parcourir(racine.stateNode.current, null);
  const M = repere.e.getScreenCTM(); const ecran = (p) => { const q = repere.px(p), s = new DOMPoint(q.x, q.y).matrixTransform(M); return { x: s.x, y: s.y }; };
  const entre = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
  const loin = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y); };
  const gros = Math.hypot(ecran({ x: 1, z: 0 }).x - ecran({ x: 0, z: 0 }).x, ecran({ x: 1, z: 0 }).y - ecran({ x: 0, z: 0 }).y);
  /** Tout ce qui est vraiment sous ce point : une chaise sous sa table, deux murs à leur jonction. */
  const dessous = (p) => [
    ...[...murs.values()].filter((w) => Math.min(loin(p, ecran(w.a), ecran(w.b)), loin(p, ...w.vu.map(ecran))) <= Math.max(3, 0.16 * gros)).map((w) => `mur:${w.id}`),
    ...baies.filter((o) => loin(p, ecran(o.a), ecran(o.b)) <= 13).map((o) => `baie:${o.id}`),
    ...[...meubles].filter(([, e]) => { const q = local(e, p.x, p.y), b = e.getBBox(); return q.x >= b.x && q.x <= b.x + b.width && q.y >= b.y && q.y <= b.y + b.height; }).map(([k]) => `meuble:${k}`),
  ];
  const vises = [];
  for (const w of murs.values()) { const l = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) || 1; const t = (p) => ((p.x - w.a.x) * (w.b.x - w.a.x) + (p.z - w.a.z) * (w.b.z - w.a.z)) / (l * l), ecart = (p) => Math.abs((p.x - w.a.x) * (w.b.z - w.a.z) - (p.z - w.a.z) * (w.b.x - w.a.x)) / l;
    const trous = baies.filter((o) => ecart(o.a) < 0.2 && ecart(o.b) < 0.2).map((o) => [t(o.a), t(o.b)].sort((a, b) => a - b)).filter(([a, b]) => b > 0 && a < 1).sort((a, b) => a[0] - b[0]);
    let de = 0; const pleins = []; for (const [a, b] of [...trous, [1, 1]]) { if ((a - de) * l > 0.25) pleins.push([de, a]); de = Math.max(de, b); }
    pleins.forEach(([a, b], n) => [0.25, 0.5, 0.75].forEach((q) => vises.push({ quoi: `mur:${w.id}`, ou: `tronçon ${n + 1}, ${q * 100} %`, ...ecran(entre(...w.vu, a + (b - a) * q)) }))); }
  for (const o of baies) [0.25, 0.5, 0.75].forEach((q) => vises.push({ quoi: `baie:${o.id}`, ou: `${q * 100} %`, ...ecran(entre(o.a, o.b, q)) }));
  for (const [k, e] of meubles) { const b = e.getBBox(), m = e.getScreenCTM(); for (const [u, v] of [[0.5, 0.5], [0.25, 0.5], [0.75, 0.5], [0.5, 0.25], [0.5, 0.75]]) { const s = new DOMPoint(b.x + b.width * u, b.y + b.height * v).matrixTransform(m); vises.push({ quoi: `meuble:${k}`, ou: `${u * 100} × ${v * 100} %`, x: s.x, y: s.y }); } }
  // L'arc d'une porte : partout où l'on voit le vantail balayer. Un mur, un meuble, un nom posé là passent devant ; le sol, jamais.
  for (const e of document.querySelectorAll('[data-testid^="doigt-arc-"]')) { const b = e.getBBox(), m = e.getScreenCTM(), id = e.getAttribute('data-testid').slice(10);
    for (const u of [0.15, 0.4, 0.65, 0.9]) for (const v of [0.15, 0.4, 0.65, 0.9]) { const p = new DOMPoint(b.x + b.width * u, b.y + b.height * v); if (!e.isPointInFill(p)) continue; const s = p.matrixTransform(m); vises.push({ quoi: `baie:${id}`, arc: true, ou: `arc ${u}/${v}`, x: s.x, y: s.y }); } }
  const noms = [...document.querySelectorAll('[data-testid="halo-nom"]')].map((e) => { const r = e.getBoundingClientRect(); return { quoi: nommer(fibre(e)), ou: `« ${e.textContent} »`, x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; });
  const juger = (v) => { const r = repond(v.x, v.y); if (!r) return []; const sous = dessous(v); const bon = [v.quoi, ...(etat?.editable ? sous : [])];
    // Tout près d'un mot : c'est là qu'on enverra un vrai doigt.
    const presDUnMot = [...(mots?.querySelectorAll('svg') ?? [])].some((s) => dansLePapier(s, v.x, v.y));
    const devant = (x) => bon.includes(x) || (v.arc && /^(nom|cote|mur|meuble|baie):/.test(x));
    return [{ ...v, ...r, presDUnMot, ok: devant(r.web) && devant(r.iphone) }]; };
  return { points: [...(etat?.editable ? vises : []), ...noms].flatMap(juger), vus: { murs: murs.size, baies: baies.length, meubles: meubles.size, noms: new Set(noms.map((n) => n.quoi)).size } };
}

/** Un plan, une taille : à chaque zoom, on promène le plan pour tout voir. */
async function essayer({ plan, taille, zooms, sortie }) {
  const { ouvrir } = require('./iphone'); const t = await ouvrir({ exemple: plan === 'exemple', scan: plan === 'exemple' ? undefined : plan, pro: true, sortie, taille }); const { width: W, height: H } = taille;
  const lire = () => t.page.evaluate(`(${regarder})()`); const lignes = []; let fautes = 0;
  const juger = async (nom, vues) => { const tous = new Map(); let bilan;
    for (let i = 0; i < vues.length + 1; i++) { bilan = await lire(); for (const p of bilan.points) { const k = `${p.quoi} ${p.ou}`; if (!tous.has(k) || !p.ok) tous.set(k, p); } if (vues[i]) await t.glisser(...vues[i]); }
    const l = [...tous.values()], rates = l.filter((p) => !p.ok); fautes += rates.length; const n = (g) => new Set(l.filter((p) => p.quoi.startsWith(g)).map((p) => p.quoi)).size;
    lignes.push(`${rates.length ? 'SOURD ' : '      '}${nom} | ${l.length} appuis, ${rates.length} ratés | murs ${n('mur:')}/${bilan.vus.murs}, baies ${n('baie:')}/${bilan.vus.baies}, meubles ${n('meuble:')}/${bilan.vus.meubles}, noms ${n('nom:')}/${bilan.vus.noms}`);
    for (const p of rates.slice(0, 12)) lignes.push(`        ${p.quoi} (${p.ou}) en ${p.x.toFixed(0)},${p.y.toFixed(0)} : ${p.web === p.iphone ? p.web : `navigateur ${p.web}, iPhone ${p.iphone}`}`);
    return l; };
  /** De vrais doigts, là où un mot est au plus près : un par élément. Choisir, c'est ouvrir sa barre. */
  const doigts = async (nom, l) => { const vrais = [...new Map(l.filter((p) => p.presDUnMot && /^(mur|baie|meuble):/.test(p.quoi)).map((p) => [p.quoi, p])).values()].slice(0, 6); let bons = 0;
    for (const v of vrais) { const p = (await lire()).points.find((q) => q.quoi === v.quoi && q.ou === v.ou); if (!p) continue; await t.taper(p.x, p.y, 700); const mots = await t.lire(); if (mots.includes('B Fermer la sélection')) bons++; else { fautes++; lignes.push(`        vrai doigt : ${p.quoi} en ${p.x.toFixed(0)},${p.y.toFixed(0)} ne choisit rien`); }
      if (mots.includes('B Fermer la sélection')) await t.toucher('Fermer la sélection', 500); }
    lignes.push(`      ${nom} vrais doigts près d’un mot : ${bons} sur ${vrais.length}`); };
  try {
    if (plan === 'exemple') await t.toucher('2D', 1200); else { await t.scanner(); await t.toucher('Continuer avec ce plan', 1500); }
    const ici = `${plan} ${W}×${H}`; await juger(`${ici} lecture ×1`, []);
    await t.toucher('Édition', 1000); const l = await juger(`${ici} édition ×1`, []);
    await doigts(ici, l); let z = 1;
    for (const vise of zooms.filter((v) => v > 1)) { await t.pincer(W / 2, H * 0.48, 90, (90 * vise) / z); z = vise; const g = W * 0.72, h = H * 0.34, x0 = W * 0.14, x1 = x0 + g, y0 = H * 0.3, y1 = y0 + h; const m = (a, b, c, d) => [a, b, c, d, 260];
      const vues = vise < 3 ? [m(x0, y0, x1, y0), m(x1, y0, x0, y0), m(x1, y0, x0, y0), m(x0, y0, x1, y0)] : [m(x0, y0, x1, y1), m(x0, y0, x1, y1), ...[0, 1, 2, 3].flatMap((k) => [...Array(4).fill(k % 2 ? m(x0, y0, x1, y0) : m(x1, y0, x0, y0)), m(x0, y1, x0, y0)])];
      await juger(`${ici} édition ×${vise}`, vues); }
    await t.photo(`appuis-${plan}-${W}`);
  } finally { t.erreurs.length = 0; t.reseau.length = 0; await t.fermer(); }
  return { lignes, fautes };
}
module.exports = { essayer, regarder };
