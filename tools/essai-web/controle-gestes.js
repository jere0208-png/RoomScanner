/**
 * CE QUI CHANGE ENTRE DEUX IMAGES. « Le zoom au relâché, les traits changent de clarté » (relevé du patron, 30/12/2026) : on jugeait
 * des images fixes, et chacune était belle. Ici on filme l'écran image par image, du dernier mouvement du doigt à une seconde après
 * le lâcher, et l'on mesure ce qui bouge SANS que personne ne touche : épaisseur des traits, place et taille des mots, transparence,
 * apparitions. Et pour chaque appui, le temps mort avant la première image.
 *
 *   node tools/essai-web/controle-gestes.js --sortie /dossier [--geste zoom,meuble] [--taille 375x667] [--theme dark] [--elec]
 *   node tools/essai-web/controle-gestes.js --attente [--appui 3D,visite]      de l'appui à la première image, le meilleur de trois essais
 *
 * Les gestes `zoom-x…` parcourent tout le zoom, aller et retour : le contrôle s'arrêtait à ×2,2, et le plan sautait à partir de ×2,4.
 *   node tools/essai-web/controle-gestes.js --appuis --sortie /dossier   qui répond sous le doigt, partout sur le plan (voir `appuis.js`)
 *   node tools/essai-web/controle-gestes.js --chiffres --sortie /dossier   cotes, distances et noms jugés les uns contre les autres (voir `chiffres.js`)
 *
 * Rend 1 si quelque chose saute (seuils : `SEUILS`). Images : sous les doigts, au lâcher, une seconde après.
 */
/* global SVGElement, DOMPoint */
const fs = require('fs'); const path = require('path');
/** Ce que l'œil ne voit pas : un dixième d'épaisseur, un point et demi, un dixième de transparence. */
const SEUILS = { trait: 1.12, mot: 1.5, dessin: 2.5, corps: 1.08, voile: 0.12, attente: 300 };

/** Tourne DANS la page : `cinema.debut()`, puis `cinema.fin()` rend une photo chiffrée par image affichée. */
function poserLeCinema() {
  const ids = new WeakMap(); let n = 0, marche = false, films = [];
  const id = (e) => { if (!ids.has(e)) ids.set(e, ++n); return ids.get(e); };
  const voile = (e) => { let o = 1; for (let p = e; p && p !== document.body; p = p.parentElement) o *= +getComputedStyle(p).opacity; return o; };
  // Le corps écrit, pas la hauteur du cadre : le navigateur l'arrondit au point, et 12 pour 13 passait pour un saut.
  const corps = (e, r) => { const m = e.tagName === 'text' && e.getScreenCTM(); return m ? parseFloat(getComputedStyle(e).fontSize) * Math.hypot(m.a, m.b) : r.height; };
  const photo = () => {
    const traits = {}, mots = {}, W = innerWidth, H = innerHeight;
    for (const e of document.querySelectorAll('svg line, svg path, svg polyline, svg polygon, svg rect, svg circle, svg text, #app [dir="auto"]')) {
      const r = e.getBoundingClientRect(); if (r.right < 0 || r.left > W || r.bottom < 0 || r.top > H || (!r.width && !r.height)) continue;
      const svg = e.ownerSVGElement;
      if (!svg || e.tagName === 'text') { const t = e.textContent.trim(); if (t) mots[id(e)] = { t: t.slice(0, 40), x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2, h: corps(e, r), o: voile(e) }; continue; }
      if (svg.getBoundingClientRect().width < W * 0.6) continue; // les icônes n'ont rien à dire ici
      const s = getComputedStyle(e); const trace = s.stroke !== 'none' && parseFloat(s.strokeWidth); const c = trace ? s.stroke : s.fill, o = voile(e) * +(trace ? s.strokeOpacity : s.fillOpacity); if (c === 'none' || /, 0\)$/.test(c) || o < 0.03) continue; // (Un mur est un aplat, sans trait.)
      const m = e.getScreenCTM(); if (!m) continue; const k = s.vectorEffect === 'non-scaling-stroke' ? 1 : Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
      traits[id(e)] = { e: trace ? parseFloat(s.strokeWidth) * k : 0, c, o, l: Math.hypot(r.width, r.height), x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
    }
    return { t: performance.now(), W, traits, mots };
  };
  window.cinema = {
    debut() { films = []; marche = true; const tour = () => { if (!marche) return; films.push(photo()); requestAnimationFrame(tour); }; requestAnimationFrame(tour); },
    marque(nom) { films.push({ ...photo(), nom }); },
    fin() { marche = false; return films; },
  };
}

/** Du film aux sauts : entre l'image sous les doigts et chaque image d'après. */
function sauts(films, choisi) {
  const i0 = films.findIndex((f) => f.nom === 'doigts'); const ref = films[i0], suite = films.slice(i0 + 1), out = []; if (!suite.length) return out;
  const depuis = (f) => Math.round(f.t - films.find((x) => x.nom === 'lacher').t); const fin = suite.at(-1);
  // L'épaisseur : le rapport le plus partagé, pas un trait choisi (la surbrillance) qui change exprès.
  const communs = Object.keys(ref.traits).filter((k) => fin.traits[k] && ref.traits[k].c === fin.traits[k].c && ref.traits[k].l > 8);
  const rapports = communs.filter((k) => ref.traits[k].e && fin.traits[k].e).map((k) => fin.traits[k].e / ref.traits[k].e).sort((a, b) => a - b);
  if (rapports.length) { const q = (p) => rapports[Math.floor(p * (rapports.length - 1))]; const pire = q(0.1) < 1 / q(0.9) ? q(0.1) : q(0.9), n = rapports.filter((r) => Math.max(r, 1 / r) > SEUILS.trait).length;
    if (Math.max(pire, 1 / pire) > SEUILS.trait) { const k = communs.find((c) => Math.abs(fin.traits[c].e / ref.traits[c].e - pire) < 0.02); const quand = k && suite.find((f) => f.traits[k] && Math.abs(f.traits[k].e / ref.traits[k].e - 1) > SEUILS.trait - 1);
      out.push(`trait qui change d’épaisseur | ${n} traits sur ${rapports.length}, × ${pire.toFixed(2)}${!quand ? '' : depuis(quand) > 0 ? `, ${depuis(quand)} ms après le lâcher` : ', le doigt encore posé'}`); } }
  const voiles = communs.filter((k) => Math.abs(fin.traits[k].o - ref.traits[k].o) > SEUILS.voile); if (voiles.length > 2) out.push(`trait qui change de clarté | ${voiles.length} traits`);
  // (Le même tracé peut servir à un autre mur l'image d'après : on ne compare que ce qui a gardé sa taille.)
  const ecarts = communs.filter((k) => Math.abs(fin.traits[k].l / ref.traits[k].l - 1) < 0.08).map((k) => Math.hypot(fin.traits[k].x - ref.traits[k].x, fin.traits[k].y - ref.traits[k].y)).filter((d) => d > SEUILS.dessin); if (ecarts.length) out.push(`dessin qui se déplace | ${ecarts.length} traits, jusqu’à ${Math.max(...ecarts).toFixed(0)} pt`);
  // (Un nom est écrit deux fois : son halo, puis lui.)
  const mots = (f) => Object.values(f.mots).filter((m, i, l) => l.findIndex((x) => x.t === m.t && Math.hypot(x.x - m.x, x.y - m.y) < 1) === i); let partis = [], venus = [], bouges = [], grossis = [];
  // Un mot qui vient ou s'en va EN FONDU ne saute pas : une image au moins l'a montré à demi.
  const fond = (m) => suite.some((f) => Object.values(f.mots).some((x) => x.t === m.t && x.o > 0.05 && x.o < 0.9 && Math.hypot(x.x - m.x, x.y - m.y) < 60));
  // Celui qui glisse ou grandit de l'un à l'autre non plus : une image l'a montré entre les deux. On le dit à part, on ne le tait pas.
  const doux = (out.doux = []); const entre = (a, x, b) => (x - a) / (b - a) > 0.08 && (x - a) / (b - a) < 0.92;
  const coule = (m, c, d) => suite.some((f) => Object.values(f.mots).some((x) => x.t === m.t && (d > SEUILS.mot ? Math.hypot(x.x - m.x, x.y - m.y) > d * 0.08 && Math.hypot(x.x - c.x, x.y - c.y) > d * 0.08 && Math.hypot(x.x - m.x, x.y - m.y) < d * 1.1 && Math.hypot(x.x - c.x, x.y - c.y) < d * 1.1 : entre(m.h, x.h, c.h))));
  // À cheval sur le bord de l'écran, un mot entre ou sort pour un rien.
  const auBord = (m) => m.x < 24 || m.x > ref.W - 24;
  const redit = (m) => mots(fin).some((x) => x.t !== m.t && x.t.includes(m.t) && Math.hypot(x.x - m.x, x.y - m.y) < 60 && fond(x));
  // Deux « 0,43 » sur le plan : celui qui reste n'est pas celui qui s'en va.
  const loin = (x, m) => Math.hypot(x.x - m.x, x.y - m.y); const pris = (x, m) => mots(ref).some((o) => o.t === m.t && o !== m && loin(x, o) < loin(x, m) - 1);
  // Venu du bord en glissant : on l'a vu entrer.
  const entre2 = (m) => suite.some((f) => Object.values(f.mots).some((x) => x.t === m.t && auBord(x) && loin(x, m) > 3 && loin(x, m) < 80));
  for (const m of mots(ref)) { const c = mots(fin).filter((x) => x.t === m.t && !pris(x, m)).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0];
    if (!c) { if (redit(m)) doux.push(`« ${m.t} » se redit autrement`); else if (!fond(m) && !auBord(m)) partis.push(m.t); continue; } const d = Math.hypot(c.x - m.x, c.y - m.y), sage = coule(m, c, d); if (d > SEUILS.mot) (sage ? doux : bouges).push(`« ${m.t} » ${d.toFixed(1)} pt`); const k = c.h / m.h; if (Math.max(k, 1 / k) > SEUILS.corps) (sage ? doux : grossis).push(`« ${m.t} » × ${k.toFixed(2)}`); }
  for (const m of mots(fin)) if (!mots(ref).some((x) => x.t === m.t) && !fond(m) && !auBord(m) && !entre2(m)) venus.push(m.t);
  const dire = (nom, l) => l.length && out.push(`${nom} | ${l.length} : ${l.slice(0, 6).join(', ')}`);
  dire('mot qui se déplace', bouges); dire('mot qui change de taille', grossis); dire('mot qui disparaît', partis); dire('mot qui apparaît', venus);
  // Un aller-retour : le nombre de mots ou de traits qui tombe, puis revient.
  const min = Math.min(...suite.map((f) => Object.keys(f.traits).length)); const bas = Math.min(Object.keys(ref.traits).length, Object.keys(fin.traits).length); if (bas > 20 && min < bas * 0.7) out.push(`clignote | de ${bas} à ${min} traits, puis retour`);
  // (Le mur, la pièce, le meuble qu'on tient a sa mesure en gros : c'est elle qu'on lit.)
  if (!choisi) for (const f of [ref, fin]) { const h = hierarchie(f); if (h) out.push(h); }
  return out;
}
/** On cherche d'abord où l'on est : aucune cote n'est plus grosse que le nom d'une pièce de plus de 8 m² (`CORPS_DES_COTES`). */
function hierarchie(film) {
  const mots = Object.values(film.mots); const cotes = mots.filter((m) => /^\d+,\d\d( m)?$/.test(m.t));
  const noms = mots.filter((m) => /m²$/.test(m.t) && parseFloat((m.t.match(/([\d,]+) m²$/) || [])[1]?.replace(',', '.')) >= 8).map((a) => (a.t.includes('·') ? a : mots.filter((m) => m !== a && !/\d m²?$/.test(m.t) && Math.abs(m.x - a.x) < 12 && a.y - m.y > 4 && a.y - m.y < 34).sort((p, q) => q.y - p.y)[0])).filter(Boolean);
  if (!cotes.length || !noms.length) return null; const c = cotes.sort((a, b) => b.h - a.h)[0], n = noms.sort((a, b) => a.h - b.h)[0];
  return c.h > n.h + 0.05 ? `cote plus grosse qu’un nom | « ${c.t} » ${c.h.toFixed(1)} pt, « ${n.t} » ${n.h.toFixed(1)} pt` : null;
}

const plan = async (t) => { const mot = async (n) => { const b = await t.page.getByText(n).last().boundingBox({ timeout: 4000 }); return [b.x + b.width / 2, b.y + b.height / 2]; }; const [ox, oy] = await mot(/^(Chambre|Ch\.)( ·|$)/), un = (await mot(/^(Salle d’eau|SdE)( ·|$)/))[1] - oy; return (x, y) => [ox + x * un, oy + y * un]; };
/** Un point du plan, en mètres, là où il est à l'écran : lu sur le dessin des murs. Visé depuis les noms, le coin tombait sur la douche dès qu'un nom changeait de place. */
const aLEcran = (t, points) => t.page.evaluate((pts) => {
  const hote = document.querySelector('svg'); let racine = hote[Object.keys(hote).find((k) => k.startsWith('__reactFiber$'))]; while (racine.return) racine = racine.return;
  const chercher = (f) => { for (let p = f; p; p = p.sibling) { const m = p.memoizedProps || {}; if (m.wall && m.quad !== undefined && m.mapping && m.sansCorps) { let h = p; while (h && !(h.stateNode instanceof SVGElement)) h = h.child; if (h) return { px: m.mapping.toPx, e: h.stateNode }; } const r = p.child && chercher(p.child); if (r) return r; } return null; };
  const ici = chercher(racine.stateNode.current); if (!ici) return null; const M = ici.e.getScreenCTM();
  return pts.map(([x, z]) => { const q = ici.px({ x, z }), s = new DOMPoint(q.x, q.y).matrixTransform(M); return [s.x, s.y]; });
}, points);
/** Ce qu'un geste peut saisir, tel que le plan le garde. */
const aSaisir = (t) => t.etat('scan', (s) => ({ mur: JSON.stringify(s.walls.map((w) => [w.id, w.a, w.b])), meuble: JSON.stringify(s.objects.map((o) => [o.id, o.transform])) }));
/** `null` : il a pris ce qu'il visait. Sinon ce qu'il a fait à la place : un film sans saut ne prouve rien s'il filme autre chose. */
function rienSaisi(nom, vise, avant, apres) {
  if (!vise || avant[vise] !== apres[vise]) return null;
  const [autre, dit] = vise === 'mur' ? ['meuble', 'un meuble, pas un mur'] : ['mur', 'un mur, pas un meuble'];
  return avant[autre] !== apres[autre] ? `le geste « ${nom} » a pris ${dit}` : `le geste « ${nom} » n’a rien saisi : le plan est le même après qu’avant`;
}
const pince = (x, y, de, a) => [[x, y - de / 2], [x, y + de / 2], [x, y - a / 2], [x, y + a / 2]];
/** `vers(t)` rend le geste : un doigt [départ, arrivée], ou deux [départ 1, départ 2, arrivée 1, arrivée 2]. Les gestes libres ne jugent que les traits et les mots. */
const GESTES = {
  zoom: { chemin: ['2D'], vers: async () => pince(195, 420, 90, 200) },
  dezoom: { chemin: ['2D'], vers: async () => pince(195, 420, 220, 120) },
  glisse: { chemin: ['2D'], vers: async () => [[250, 450], [170, 380]] },
  'zoom-edition': { chemin: ['2D', 'Édition'], vers: async () => pince(195, 420, 90, 200) },
  // (Lâché SUR un autre meuble ou dans un mur, il se range à côté : choix du patron. On le lâche donc à une place libre.)
  meuble: { chemin: ['2D', 'Édition'], saisit: 'meuble', choisir: [-1.2, 0.37], vers: async (t, p) => [p(-1.2, 0.37), p(-1.09, 0.37)] },
  // Le coin du séjour et du bureau, en façade : on touche le mur, puis on tire sa poignée de soixante centimètres.
  coin: { chemin: ['2D', 'Édition'], saisit: 'mur', choisir: [0, 2.1], metres: true, vers: async (t, p) => [p(0, 4.2), p(0.6, 3.6)] },
  piece: { chemin: ['2D', 'Édition'], saisit: 'mur', choisir: [0.03, 0.02], vers: async (t, p) => [p(-0.05, 0.2), p(0.4, -0.2)] },
};
/** De zoom en zoom : ce qui précède est lâché sans être jugé, le dernier pincement l'est. */
const ZOOMS = [1, 1.3, 2, 2.4, 3, 5], pinceDe = (k) => (k > 1 ? pince(195, 420, 110, 110 * k) : pince(195, 420, 220, 220 * k));
ZOOMS.slice(1).forEach((z, i) => {
  GESTES[`zoom-x${z}`] = { chemin: ['2D'], avant: ZOOMS.slice(1, i + 1).map((y, j) => pinceDe(y / ZOOMS[j])), vers: async () => pinceDe(z / ZOOMS[i]) };
  GESTES[`retour-x${ZOOMS[i]}`] = { chemin: ['2D'], avant: [...ZOOMS.slice(1, i + 2).map((y, j) => pinceDe(y / ZOOMS[j]))], vers: async () => pinceDe(ZOOMS[i] / z) };
});

async function filmer(nom, o, sortie) {
  const { ouvrir } = require('./iphone'); const g = GESTES[nom]; const t = await ouvrir({ exemple: true, pro: true, sortie, ...o });
  try {
    for (const l of g.chemin) await t.toucher(l, 900);
    const p = g.metres ? await (async () => { const [o, x, z] = await aLEcran(t, [[0, 0], [1, 0], [0, 1]]); return (a, b) => [0, 1].map((c) => o[c] + (x[c] - o[c]) * a + (z[c] - o[c]) * b); })() : await plan(t); if (g.choisir) await t.taper(...p(...g.choisir), 900); if (g.fermer) await t.toucher(g.fermer, 900); for (const l of g.puis || []) await t.toucher(l, 1200);
    const avant = await aSaisir(t); const pts = await g.vers(t, p), n = pts.length / 2, de = pts.slice(0, n), a = pts.slice(n); await t.page.evaluate(`(${poserLeCinema})()`);
    const cdp = await t.page.context().newCDPSession(t.page); const doigts = (type, q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q.map(([x, y], id) => ({ x, y, id })) });
    for (const q of g.avant || []) { await doigts('touchStart', q.slice(0, 2)); for (let i = 1; i <= 8; i++) { await t.attendre(25); await doigts('touchMove', [0, 1].map((j) => q[j].map((v, c) => v + ((q[j + 2][c] - v) * i) / 8))); } await doigts('touchEnd', []); await t.attendre(700); }
    await t.page.evaluate(() => { cinema.debut(); cinema.marque('repos'); }); await doigts('touchStart', de); if (g.choisir) await t.attendre(350);
    for (let i = 1; i <= 16; i++) { await t.attendre(25); await doigts('touchMove', de.map(([x, y], j) => [x + ((a[j][0] - x) * i) / 16, y + ((a[j][1] - y) * i) / 16])); }
    // Le doigt s'arrête sans se lever : ce qu'on voit là est la promesse.
    for (let i = 0; i < 4; i++) { await t.attendre(60); await doigts('touchMove', a); }
    await t.photo(`${nom}-1-doigts`); await t.page.evaluate(() => cinema.marque('doigts'));
    await doigts('touchEnd', []); await t.page.evaluate(() => cinema.marque('lacher')); await t.attendre(60); await t.photo(`${nom}-2-lacher`); await t.attendre(1300);
    const films = await t.page.evaluate(() => cinema.fin()); await t.photo(`${nom}-3-apres`);
    // Un geste qui n'a rien bougé ne prouve rien : c'est un essai raté, pas un écran sain.
    const [repos, tenu] = ['repos', 'doigts'].map((n) => films.find((f) => f.nom === n)); const bouge = ['traits', 'mots'].some((q) => Object.keys(tenu[q]).some((k) => repos[q][k] && Math.hypot(tenu[q][k].x - repos[q][k].x, tenu[q][k].y - repos[q][k].y) > 3));
    if (!bouge) throw new Error(`le geste « ${nom} » n’a rien bougé`);
    const rate = rienSaisi(nom, g.saisit, avant, await aSaisir(t)); if (rate) throw new Error(rate);
    return { nom, images: films.length, fautes: sauts(films, !!g.choisir) };
  } finally { t.erreurs.length = 0; t.reseau.length = 0; await t.fermer(); }
}
/** Le temps mort : de l'appui à la première image nouvelle, et à la dernière. Le chemin y mène, le dernier mot est l'appui jugé. */
const APPUIS = { exemple: [{}, 'Voir un exemple'], '3D': [{ exemple: true }, '2D', 3000, '3D'], '2D': [{ exemple: true }, '3D', 3000, '2D'], edition: [{ exemple: true }, '2D', 1500, 'Édition'], visite: [{ exemple: true }, '2D', 2500, 'Visiter'], decorer: [{ exemple: true }, '2D', 1500, 'Décorer'], meubler: [{ exemple: true }, '2D', 1500, 'Meubler'], options: [{ exemple: true }, '2D', 1500, 'Options du plan'], exporter: [{ exemple: true }, '2D', 1500, 'Exporter ou imprimer le plan'], plans: [{}, 'Mes plans'], compte: [{}, 'Mon compte'], dessiner: [{}, 'Dessiner un plan sans scanner'], retour: [{ exemple: true }, 'Retour'] };
async function attendre1(nom, sortie, o) {
  const { ouvrir } = require('./iphone'); const [opt, ...chemin] = APPUIS[nom], vise = chemin.pop(); const t = await ouvrir({ pro: true, sortie, ...opt, ...o });
  try {
    for (const l of chemin) await (typeof l === 'number' ? t.attendre(l) : t.toucher(l, 900));
    const cdp = await t.page.context().newCDPSession(t.page), vues = []; cdp.on('Page.screencastFrame', (f) => { vues.push({ t: f.metadata.timestamp * 1000, d: f.data }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 60, maxWidth: 195, maxHeight: 422, everyNthFrame: 1 }); await t.attendre(400);
    // Le doigt se lève : c'est de là que l'on compte. (Le bouton qui s'enfonce ne compte pas pour une image.)
    let leve = 0; const taper = t.taper; t.taper = async (x, y) => { const c2 = await t.page.context().newCDPSession(t.page); await c2.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await t.attendre(110); leve = Date.now(); await c2.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    await t.toucher(vise); t.taper = taper; await t.attendre(2600); await cdp.send('Page.stopScreencast');
    const avant = vues.filter((v) => v.t <= leve - 120).at(-1) || vues[0], suite = vues.filter((v) => v.t > leve - 100);
    const juge = await t.page.context().newPage(); const parts = await juge.evaluate(async (imgs) => { const lire = async (d) => { const i = new Image(); i.src = 'data:image/jpeg;base64,' + d; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data; };
      const ecart = (a, b) => { let n = 0; for (let k = 0; k < a.length; k += 4) if (Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]) > 45) n++; return n / (a.length / 4); };
      const ref = await lire(imgs[0]); let avant = ref; const out = []; for (const d of imgs.slice(1)) { const x = await lire(d); out.push({ depart: ecart(ref, x), pas: ecart(avant, x) }); avant = x; } return out; }, [avant.d, ...suite.map((v) => v.d)]);
    const i = parts.findIndex((p) => p.depart > 0.03); if (i < 0) throw new Error(`rien n’a changé après « ${vise} »`); const fin = parts.findLastIndex((p) => p.pas > 0.003);
    return { nom, premiere: Math.max(0, Math.round(suite[i].t - leve)), finie: Math.max(0, Math.round(suite[Math.max(i, fin)].t - leve)) };
  } finally { t.erreurs.length = 0; t.reseau.length = 0; await t.fermer(); }
}
module.exports = { filmer, attendre1, rienSaisi, sauts, hierarchie, poserLeCinema, GESTES };
if (require.main === module) {
  const a = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((x) => { const [k, ...v] = x.trim().split(' '); return [k, v.join(' ') || true]; }));
  const [width, height] = (a.taille || '390x844').split('x').map(Number); const sortie = path.resolve(a.sortie || 'gestes'); fs.mkdirSync(sortie, { recursive: true });
  (async () => { let fautes = 0;
    if (a.appuis) { for (const plan of (typeof a.plan === 'string' ? a.plan : 'exemple,t2').split(',')) for (const t of (a.taille || '375x812,390x844').split(',')) { const [w, h] = t.split('x').map(Number);
      const r = await require('./appuis').essayer({ plan, taille: { width: w, height: h }, zooms: String(a.zoom || '1,2,4').split(',').map(Number), sortie }); fautes += r.fautes; console.log(r.lignes.join('\n')); } process.exit(fautes ? 1 : 0); }
    if (a.chiffres) { for (const plan of (typeof a.plan === 'string' ? a.plan : 'exemple').split(',')) for (const t of (a.taille || '375x667,390x844,402x874').split(',')) { const [w, h] = t.split('x').map(Number);
      const r = await require('./chiffres').essayer({ plan, taille: { width: w, height: h }, sortie, theme: a.theme, gros: +a.gros || 1 }); fautes += r.fautes; console.log(r.lignes.join('\n')); } process.exit(fautes ? 1 : 0); }
    if (a.attente) { for (const nom of typeof a.appui === 'string' ? a.appui.split(',') : Object.keys(APPUIS)) { let r; for (let k = 0; k < (+a.essais || 3); k++) { const x = await attendre1(nom, sortie, { taille: { width, height } }); if (!r || x.premiere < r.premiere) r = x; } const lent = r.premiere > SEUILS.attente; fautes += lent; console.log(`${lent ? 'LENT ' : '     '}${nom} | première image ${r.premiere} ms, posée ${r.finie} ms`); } process.exit(fautes ? 1 : 0); }
    for (const nom of (a.geste || Object.keys(GESTES).join(',')).split(',')) { if (!GESTES[nom]) throw new Error(`geste inconnu : « ${nom} » (${Object.keys(GESTES).join(', ')})`);
    const r = await filmer(nom, { taille: { width, height }, theme: a.theme, elec: !!a.elec }, sortie); fautes += r.fautes.length; console.log(`\n${nom} (${r.images} images)\n` + (r.fautes.map((f) => '  ' + f).join('\n') || '  rien ne saute') + (r.fautes.doux?.length ? `\n  (en douceur : ${r.fautes.doux.join(', ')})` : '')); }
    process.exit(fautes ? 1 : 0); })().catch((e) => { console.error('essai raté : ' + e.message); process.exit(1); });
}
