/**
 * LES CHIFFRES DU PLAN, JUGÉS ENSEMBLE. Refus du design, 31/12/2026 : « rien ne se chevauche », disait le banc, qui comparait chaque
 * famille de cotes à elle-même. Les distances du meuble qu'on règle recouvraient les cotes des murs, et une façade se lisait sur deux
 * hauteurs. Ici, tout ce qui s'écrit se compare à tout ce qui s'écrit.
 *
 *   node tools/essai-web/controle-gestes.js --chiffres --sortie /dossier [--plan exemple,t2] [--taille 375x667,390x844] [--theme dark] [--gros 2]
 *
 * 1. Chaque meuble réglé, « Cotes du meuble » allumé : une distance ou une poignée sur une cote, un nom, une autre distance ou son trait.
 * 2. De ×1 à ×4 : deux cotes d'une même façade à moins de neuf points de hauteur l'une de l'autre, et un nom qui glisse sur le plan.
 */
/* global document, getComputedStyle, innerWidth, innerHeight */

/** Tourne DANS la page : ce qui est écrit, et où. */
function relever() {
  const voile = (e) => { let o = 1; for (let p = e; p && p !== document.body; p = p.parentElement) o *= +getComputedStyle(p).opacity; return o; };
  const boite = (e, t) => { const r = e.getBoundingClientRect(); return { t: t ?? e.textContent.trim(), x0: r.left, y0: r.top, x1: r.right, y1: r.bottom }; };
  const ici = (b) => b.x1 > 0 && b.x0 < innerWidth && b.y1 > 0 && b.y0 < innerHeight && b.x1 > b.x0; const de = (q, dit) => [...document.querySelectorAll(q)].filter((e) => voile(e) > 0.1).map((e) => boite(e, dit?.(e))).filter(ici);
  return { cotes: de('[data-testid="plaque-de-cote"]', (e) => e.nextElementSibling?.textContent.trim()), noms: de('[data-testid="halo-nom"]'), distances: de('[data-testid="degagement"]'), traits: [...document.querySelectorAll('[data-testid="trait-degagement"]')].map((e) => boite(e, '')) };
}
/** Appelle l'éditeur du plan : on juge ce qui s'écrit, pas si le doigt tombe juste (voir `appuis.js`). */
function commander([quoi, id]) {
  const plan = [...document.querySelectorAll('svg')].sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0]; let f = plan[Object.keys(plan).find((k) => k.startsWith('__reactFiber$'))]; while (f.return) f = f.return;
  const chercher = (n) => { for (let p = n; p; p = p.sibling) { const m = p.memoizedProps || {}; if (m.onSelectWall && m.onSelectOpening && 'selectedWallId' in m) return m; const r = p.child && chercher(p.child); if (r) return r; } return null; };
  const m = chercher(f.stateNode.current); if (quoi === 'cotes') { if (!m.showObjectDims) document.querySelector('[aria-label="Mesures du meuble"]').click(); return true; } m.onSelectObject(id); return true;
}
const mord = (a, b) => { const x = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), y = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0); return x > 1 && y > 1 ? `${x.toFixed(0)} × ${y.toFixed(0)} pt` : null; };

/** Les cotes au-delà des murs, côté par côté : une ligne, puis la suivante, jamais deux hauteurs voisines. */
function facades(cotes, murs) {
  const [xs, ys] = ['x', 'y'].map((k) => murs.map((m) => m[k])); const bord = { gauche: Math.min(...xs), droite: Math.max(...xs), haut: Math.min(...ys), bas: Math.max(...ys) }; const out = [];
  for (const [cote, dehors, axe] of [['gauche', (x) => x < bord.gauche, 0], ['droite', (x) => x > bord.droite, 0], ['haut', (x, y) => y < bord.haut, 1], ['bas', (x, y) => y > bord.bas, 1]]) {
    const l = cotes.map((c) => ({ t: c.t, p: [(c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2] })).filter((c) => dehors(...c.p)).sort((a, b) => a.p[axe] - b.p[axe]);
    for (let i = 1; i < l.length; i++) { const e = l[i].p[axe] - l[i - 1].p[axe]; if (e > 1 && e < 9) out.push(`façade ${cote} : « ${l[i - 1].t} » et « ${l[i].t} » à ${e.toFixed(1)} pt de hauteur`); }
  }
  return out;
}

async function essayer({ plan, taille, sortie, theme, gros }) {
  const { ouvrir } = require('./iphone'); const { regarder } = require('./appuis'); const t = await ouvrir({ exemple: plan === 'exemple', scan: plan === 'exemple' ? undefined : plan, pro: true, sortie, taille, theme, gros }); const { width: W, height: H } = taille;
  const lire = () => t.page.evaluate(`(${relever})()`), dire = (...a) => t.page.evaluate(`(${commander})(${JSON.stringify(a)})`), lignes = []; let fautes = 0; const ici = `${plan} ${W}×${H}${theme === 'dark' ? ' sombre' : ''}${gros > 1 ? ` ×${gros * 100} %` : ''}`;
  const juger = (nom, l, vus) => { fautes += l.length; lignes.push(`${l.length ? 'FAUTE ' : '      '}${ici} ${nom} | ${vus}${l.length ? `, ${l.length} fautes` : ''}`, ...l.slice(0, 12).map((x) => `        ${x}`)); };
  try {
    if (plan === 'exemple') await t.toucher('2D', 1200); else { await t.scanner(); await t.toucher('Continuer avec ce plan', 1500); }
    await t.toucher('Édition', 1000); const depart = await lire();
    const murs = async () => (await t.page.evaluate(`(${regarder})()`)).points.filter((p) => p.quoi.startsWith('mur:')); const m0 = await murs(); const reperes = new Map(m0.map((p) => [`${p.quoi} ${p.ou}`, p]));
    let z = 1; const glisses = [], hauteurs = facades(depart.cotes, m0); let lues = depart.cotes.length;
    for (const vise of [1.3, 1.7, 2.5, 4]) { await t.pincer(W / 2, H * 0.48, 90, (90 * vise) / z); z = vise; await t.attendre(700); const r = await lire(), m = await murs(); lues += r.cotes.length; if (sortie) await t.photo(`chiffres-${plan}-${W}-x${vise}`);
      // Deux points de mur retrouvés disent où le plan est passé ; ce que l'écran a perdu de ses murs ne dit rien des façades.
      const c = m.map((p) => [reperes.get(`${p.quoi} ${p.ou}`), p]).filter(([a]) => a); const [p, q] = [c[0], c.slice(1).sort((u, v) => Math.hypot(v[0].x - c[0][0].x, v[0].y - c[0][0].y) - Math.hypot(u[0].x - c[0][0].x, u[0].y - c[0][0].y))[0]]; if (!q) continue;
      const k = Math.hypot(q[1].x - p[1].x, q[1].y - p[1].y) / Math.hypot(q[0].x - p[0].x, q[0].y - p[0].y), mene = (a) => ({ x: p[1].x + (a.x - p[0].x) * k, y: p[1].y + (a.y - p[0].y) * k });
      hauteurs.push(...facades(r.cotes, m0.map(mene)).map((x) => `×${vise} ${x}`));
      for (const n of r.noms.filter((x) => /^\D/.test(x.t))) { const a = depart.noms.find((x) => x.t === n.t); if (!a || n.x0 < 2 || n.x1 > W - 2) continue; const v = mene({ x: (a.x0 + a.x1) / 2, y: (a.y0 + a.y1) / 2 }), d = Math.hypot((n.x0 + n.x1) / 2 - v.x, (n.y0 + n.y1) / 2 - v.y); if (d > 1.5) glisses.push(`×${vise} « ${n.t} » glisse de ${d.toFixed(1)} pt`); } }
    juger('façades de ×1 à ×4', hauteurs, `${lues} cotes`); juger('noms fixes de ×1 à ×4', glisses, `${new Set(depart.noms.map((n) => n.t)).size} mots`);
    await t.pincer(W / 2, H * 0.48, 200, 50); await t.attendre(700); const objets = await t.page.evaluate(() => window.essai.scan.getState().objects.map((o) => [o.id, o.nom || o.category])); const chocs = [], lus = []; let distances = 0, tus = 0;
    for (const [id, nom] of objets) { await dire('meuble', id); await dire('cotes'); await t.attendre(350); const r = await lire(); distances += r.distances.length;
      r.distances.forEach((d, i) => { for (const [l, dit] of [[r.cotes, 'la cote'], [r.noms, 'le nom'], [r.distances.slice(i + 1), 'la distance']]) for (const x of l) { const c = mord(d, x); if (c) chocs.push(`${nom} : « ${d.t} » sur ${dit} « ${x.t} », ${c}`); } });
      // Un chiffre sur le trait d'un autre se lit comme le sien : les traits et les chiffres vont dans le même ordre.
      r.distances.forEach((d, i) => r.traits.forEach((x, j) => { if (i !== j && r.traits.length === r.distances.length && mord(d, { x0: x.x0 - 1.5, y0: x.y0 - 1.5, x1: x.x1 + 1.5, y1: x.y1 + 1.5 })) chocs.push(`${nom} : « ${d.t} » sur le trait de « ${r.distances[j].t} »`); }));
      // On lit un chiffre pour la distance du trait le plus proche : à l'échelle du plan, ce trait doit bien faire cette longueur.
      const long = (x) => Math.max(x.x1 - x.x0, x.y1 - x.y0), cm = (d) => parseFloat(d.t.replace(',', '.')) * (/cm/.test(d.t) ? 1 : 100), ecartA = (d, x) => Math.hypot(Math.max(x.x0 - d.x1, d.x0 - x.x1, 0), Math.max(x.y0 - d.y1, d.y0 - x.y1, 0));
      tus += r.traits.length - r.distances.length;
      for (const d of r.distances) { const x = [...r.traits].sort((u, v) => ecartA(d, u) - ecartA(d, v))[0]; if (x) lus.push({ nom, t: d.t, k: long(x) / cm(d) }); }
      if (sortie && (process.env.TOUT || /lit|canape|fauteuil/i.test(`${id} ${nom}`))) await t.photo(`chiffres-${plan}-${W}-${id.replace(/\W/g, '')}`); }
    const k = lus.map((x) => x.k).sort((a, b) => a - b)[lus.length >> 1]; for (const x of lus) if (Math.abs(x.k / k - 1) > 0.12) chocs.push(`${x.nom} : « ${x.t} » se lit sur un trait de ${Math.round((parseFloat(x.t.replace(',', '.')) * (/cm/.test(x.t) ? 1 : 100) * x.k) / k)} cm`);
    juger('meubles réglés', chocs, `${objets.length} meubles, ${distances} distances, ${tus} sans place`);
  } finally { t.erreurs.length = 0; t.reseau.length = 0; await t.fermer(); }
  return { lignes, fautes };
}
module.exports = { essayer, facades, mord };
