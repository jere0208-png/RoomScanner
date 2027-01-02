/**
 * LE CONTRÔLE DE DESIGN, AU POINT PRÈS — relevé du patron : « le bouton
 * partager est trop proche de la barre au-dessus, le texte trop proche de la
 * croix ». L'œil d'un agent les avait laissés passer deux fois ; une règle
 * graduée, non. Voir les seuils dans `docs/qualite/trame-design.md`.
 *
 *   node tools/essai-web/controle-design.js --sortie /dossier [--taille 375x667] [--theme dark] [--gros 2] [--max 90] [--depart plan,mur]
 *
 * L'explorateur part de l'accueil, du plan en 2D, en 3D, en édition et du
 * profil, touche CHAQUE bouton, et suit ce qui s'ouvre : aucune liste d'écrans
 * à tenir à jour. Chaque écran neuf est photographié et mesuré, puis mesuré
 * encore une fois défilé. Un chemin qui n'aboutit pas sort en « essai raté »
 * et le programme rend 1 : un écran jamais vu ne passe pas pour un écran sain.
 */
const fs = require('fs'); const path = require('path');

/** Tourne DANS la page : tout ce qui se touche, se coupe ou se colle à l'écran. */
function mesurer() {
  const W = innerWidth, H = innerHeight, fautes = [];
  const bouton = (e) => ['button', 'switch', 'tab'].includes(e.getAttribute('role')) || e.tagName === 'BUTTON' || e.tagName === 'INPUT';
  const dansLEcran = (r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < H && r.right > 0 && r.left < W;
  // Ce qui est couvert (la page sous une fenêtre) ou coupé par un défilement ne se juge pas.
  // Un texte qui laisse passer le doigt (compteur du scan, messages) est invisible à cette question : on le rend touchable le temps de la poser.
  const enHaut = (e, r) => { const passe = getComputedStyle(e).pointerEvents === 'none', avant = e.style.pointerEvents; if (passe) e.style.pointerEvents = 'auto'; const v = document.elementFromPoint(Math.min(W - 1, Math.max(0, r.x + r.width / 2)), Math.min(H - 1, Math.max(0, r.y + r.height / 2))); if (passe) e.style.pointerEvents = avant; return !!v && (v === e || e.contains(v) || v.contains(e)); };
  const rogne = (e, r) => { for (let p = e.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/hidden|auto|scroll/.test(s.overflowX + s.overflowY)) { const q = p.getBoundingClientRect(); if (r.left < q.left - 1 || r.right > q.right + 1 || r.top < q.top - 1 || r.bottom > q.bottom + 1) return true; } } return false; };
  const opaque = (e) => { for (let p = e; p; p = p.parentElement) if (+getComputedStyle(p).opacity < 0.1) return false; return true; };
  // Un bouton sans fond se voit par son mot ou son icône, pas par sa zone de toucher.
  const peint = (e) => { const s = getComputedStyle(e); return !/, 0\)$|transparent/.test(s.backgroundColor) || s.backgroundImage !== 'none' || parseFloat(s.borderTopWidth) > 0; };
  const vu = (e, r) => { if (e.tagName === 'INPUT' || peint(e)) return r; const q = []; for (const d of e.querySelectorAll('*')) { if (d.closest('svg') && d.tagName !== 'svg') continue; if (d.tagName === 'svg' || peint(d)) q.push(d.getBoundingClientRect()); else for (const c of d.childNodes) if (c.nodeType === 3) { const g = document.createRange(); g.selectNode(c); q.push(g.getBoundingClientRect()); } }
    if (!q.length) return r; const o = { left: Math.max(r.left, Math.min(...q.map((x) => x.left))), right: Math.min(r.right, Math.max(...q.map((x) => x.right))), top: Math.max(r.top, Math.min(...q.map((x) => x.top))), bottom: Math.min(r.bottom, Math.max(...q.map((x) => x.bottom))) }; return { ...o, width: o.right - o.left, height: o.bottom - o.top }; };
  const tous = [...document.querySelectorAll('#app *, body > div *')].filter((e) => !e.closest('svg') && !e.closest('[data-apple]'));
  const B = [], T = [];
  for (const e of tous) {
    const r = e.getBoundingClientRect(); if (!dansLEcran(r) || !opaque(e)) continue;
    if (bouton(e)) { if (r.width < W * 0.95 || r.height < H * 0.3) if (enHaut(e, r) && !rogne(e, r)) B.push({ e, r: vu(e, r), zone: r, n: (e.getAttribute('aria-label') || e.placeholder || e.textContent).trim().slice(0, 40) }); continue; }
    const mot = [...e.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('').trim();
    if (!mot || !enHaut(e, r) || rogne(e, r)) continue;
    const g = document.createRange(); g.selectNodeContents(e); const lignes = []; for (const q of g.getClientRects()) { const l = lignes.find((x) => Math.abs(x.y - q.y) < 4); if (l) { l.x = Math.min(l.x, q.x); l.d = Math.max(l.d, q.right); } else lignes.push({ y: q.y, x: q.x, d: q.right, b: q.bottom }); }
    const x = Math.min(...lignes.map((l) => l.x)), d = Math.max(...lignes.map((l) => l.d));
    T.push({ e, n: mot.slice(0, 50), r: { left: x, right: Math.min(d, r.right), top: r.top, bottom: r.bottom, width: d - x, height: r.height }, lignes });
    if (e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 3) fautes.push(['coupé', `« ${mot.slice(0, 60)} »`]);
    const der = lignes[lignes.length - 1];
    // (Le nom d'une tuile, étroite et centrée, a le droit de finir par « 40 ».)
    if (lignes.length > 1 && lignes.length < 5 && r.width > W * 0.3 && der.d - der.x < 0.22 * (d - x) && !/\s/.test(mot.slice(-Math.max(3, Math.round(((der.d - der.x) / (d - x)) * (mot.length / lignes.length)))).trim())) fautes.push(['mot seul à la ligne', `« ${mot.slice(-40)} »`]);
  }
  const ecart = (a, b) => ({ x: Math.max(a.left, b.left) - Math.min(a.right, b.right), y: Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom) });
  const pt = (v) => Math.round(v * 10) / 10;
  // Des tuiles, des lignes d'une même liste ou d'un même sélecteur se joignent exprès.
  const jumeaux = (a, b) => (Math.abs(a.height - b.height) < 2 && Math.abs(a.top - b.top) < 2) || (Math.abs(a.width - b.width) < 2 && Math.abs(a.left - b.left) < 2);
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
    const a = B[i], b = B[j]; if (a.e.contains(b.e) || b.e.contains(a.e) || jumeaux(a.r, b.r)) continue;
    const g = ecart(a.r, b.r), k = Math.max(g.x, g.y);
    if (k < 6) fautes.push([k < 0 ? 'boutons qui se couvrent' : 'boutons collés', `« ${a.n} » et « ${b.n} » : ${pt(k)} pt`]);
  }
  // Le mot d'un bouton appartient à son bouton : ce sont les deux boutons qui se comparent.
  const libres = T.filter((t) => !B.some((b) => b.e.contains(t.e)));
  // LA PASTILLE d'un texte compte aussi, pas seulement ses lettres : le compteur du scan passait sous la croix et l'éclair sans que ses mots y touchent.
  const pastilles = new Set();
  for (const t of libres) for (let p = t.e; p && p.id !== 'app'; p = p.parentElement) { const q = p.getBoundingClientRect(); if (q.width > W * 0.95 || q.height > 60) break; if (peint(p) && q.width > 40) { pastilles.add(p); break; } }
  for (const p of pastilles) for (const b of B) {
    if (p.contains(b.e) || b.e.contains(p)) continue;
    const r = p.getBoundingClientRect(), g = ecart(r, b.r), k = Math.max(g.x, g.y);
    if (k < 4 && g.y < 0) fautes.push(['pastille sous un bouton', `« ${p.textContent.trim().slice(0, 40)} » et « ${b.n} » : ${pt(k)} pt`]);
  }
  for (const t of libres) for (const b of B) {
    if (b.e.contains(t.e) || t.e.contains(b.e)) continue;
    // « cm » contre son champ, le mot centré sous son icône : ils vont ensemble.
    if ((b.e.tagName === 'INPUT' && t.n.length < 4) || (t.r.top >= b.r.bottom - 1 && Math.abs(t.r.left + t.r.right - b.r.left - b.r.right) < 8 && b.n.toLowerCase().includes(t.n.toLowerCase()))) continue;
    const g = ecart(t.r, b.r), seuil = g.x > g.y ? 10 : 4, k = Math.max(g.x, g.y);
    if (k < seuil) fautes.push([k < 0 ? 'texte sous un bouton' : 'texte collé à un bouton', `« ${t.n} » et « ${b.n} » : ${pt(k)} pt`]);
  }
  // CE QU'APPLE DESSINE : l'heure, l'encoche, la barre du bas, la phrase du scan. Rien de nous dessus, ni contre.
  const peinte = (e) => { for (let p = e; p && p !== document.body; p = p.parentElement) { const q = p.getBoundingClientRect(); if (q.width > W * 0.9 && q.height > H * 0.3) break; if (peint(p)) return q; } return null; };
  for (const a of document.querySelectorAll('[data-apple]')) { const p = a.getBoundingClientRect(); if (!p.width) continue;
    for (const c of [...B, ...T]) { const q = B.includes(c) ? c.r : peinte(c.e) || c.r, g = ecart(p, q), k = Math.max(g.x, g.y); if (k < 3) fautes.push([k < 0 ? 'couvre ce qu’Apple écrit' : 'collé à ce qu’Apple écrit', `« ${c.n} » et ${a.dataset.apple} : ${pt(k)} pt`]); } }
  // SOUS LA CROIX, DIX POINTS : une rangée qui défile est « rognée », et sa pastille échappait à tout (« Salle d'eau » à 4 pt de la croix, 02/01/2027). On juge ce qui s'en voit.
  const visible = (e) => { const r = e.getBoundingClientRect(), v = { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; for (let p = e.parentElement; p; p = p.parentElement) if (/hidden|auto|scroll/.test(getComputedStyle(p).overflowX + getComputedStyle(p).overflowY)) { const q = p.getBoundingClientRect(); v.left = Math.max(v.left, q.left); v.right = Math.min(v.right, q.right); v.top = Math.max(v.top, q.top); v.bottom = Math.min(v.bottom, q.bottom); } return v; };
  for (const x of B.filter((b) => b.n === 'Fermer' && b.zone.width < 60)) for (const e of tous) {
    if (!bouton(e) || e === x.e || !peint(e) || !opaque(e)) continue;
    const v = visible(e); if (v.right - v.left < 8 || v.bottom - v.top < 8 || v.left > W || v.top > H) continue;
    const dessus = document.elementFromPoint(Math.min(W - 1, (v.left + v.right) / 2), Math.min(H - 1, (v.top + v.bottom) / 2)); if (!dessus || !(e.contains(dessus) || dessus.contains(e))) continue;
    const g = ecart(v, x.r), k = Math.max(g.x, g.y); if (g.x < 0 && g.y >= 0 && k < 10) fautes.push(['pastille collée sous la croix', `« ${(e.getAttribute('aria-label') || e.textContent).trim().slice(0, 40)} » : ${pt(k)} pt`]);
  }
  const poignees = [...document.querySelectorAll('[data-testid="poignee-feuille"] > *')].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.width < 60);
  for (const p of poignees) for (const c of [...B, ...T]) { const g = ecart(p, c.r), k = Math.max(g.x, g.y); if (k < 8) fautes.push(['collé à la barre de la fenêtre', `« ${c.n} » : ${pt(k)} pt`]); }
  for (const b of B) {
    if (b.e.getAttribute('role') !== 'switch' && Math.min(b.zone.width, b.zone.height) < (b.zone.width > 100 ? 24 : 28)) fautes.push(['bouton minuscule', `« ${b.n} » : ${pt(b.zone.width)} × ${pt(b.zone.height)}`]);
  }
  for (const c of [...B, ...T]) if (c.r.width < W * 0.94 && (c.r.left < 8 || c.r.right > W - 8)) fautes.push(['collé au bord de l’écran', `« ${c.n} » : ${pt(Math.min(c.r.left, W - c.r.right))} pt`]);
  // Deux fois le même mot : lequel toucher ? (À partir de trois, c'est une liste.)
  for (const n of new Set(B.map((b) => b.n))) if (n && B.filter((b) => b.n === n).length === 2) fautes.push(['deux boutons du même nom', `« ${n} »`]);
  // L'alignement : ronds et titre d'une même barre à la même hauteur, bords gauche et droit égaux.
  const milieu = (q) => (q.top + q.bottom) / 2;
  const ronds = B.filter((b) => b.zone.width > 30 && b.zone.width < 56 && Math.abs(b.zone.width - b.zone.height) < 2);
  for (const a of ronds) {
    for (const b of ronds) { const k = Math.abs(milieu(a.zone) - milieu(b.zone)); if (a.zone.left < b.zone.left - 60 && k > 1 && k < 10) fautes.push(['pas à la même hauteur', `« ${a.n} » et « ${b.n} » : ${pt(k)} pt`]); }
    for (const t of libres) { if (t.lignes.length > 1 || t.r.height < 20 || Math.min(Math.abs(t.r.left - a.zone.right), Math.abs(a.zone.left - t.r.right)) > W * 0.6) continue;
      // Un titre et sa ligne du dessous se centrent ensemble, ou le titre seul.
      const sous = libres.find((u) => u !== t && Math.abs(u.r.left - t.r.left) < 3 && u.r.top >= t.r.bottom - 2 && u.r.top < t.r.bottom + 8);
      const k = Math.min(Math.abs(milieu(t.r) - milieu(a.zone)), sous ? Math.abs((t.r.top + sous.r.bottom) / 2 - milieu(a.zone)) : 99); if (k > 3 && k < 10) fautes.push(['pas à la même hauteur', `« ${t.n} » et « ${a.n} » : ${pt(k)} pt`]); }
  }
  for (const b of B) { const k = Math.abs(b.r.left - (W - b.r.right)); if (b.r.width > W * 0.8 && k > 2) fautes.push(['bords inégaux', `« ${b.n} » : ${pt(b.r.left)} à gauche, ${pt(W - b.r.right)} à droite`]); }
  return [...new Set(fautes.map((f) => f.join(' | ')))];
}

/** CE QUI PASSE EN TROIS SECONDES SE JUGE AUSSI : aucun bouton n'y mène, et personne ne les photographiait (30/12/2026). */
const MESSAGES = {
  court: { texte: 'Plan enregistré', icone: 'save' },
  bouton: { texte: 'Modifications non enregistrées', icone: 'save', action: 'Enregistrer' },
  // Le vrai message le plus à l'étroit de l'app (`scanStore.ts`, « Recoin fermé ») : le garder à jour.
  long: { texte: 'Recoin fermé sans porte : compté comme une gaine, en noir.', icone: 'save', action: 'C’est un placard' },
};
const DEPARTS = {
  accueil: { o: {}, chemin: [] },
  plan: { o: { exemple: true }, chemin: ['2D'] },
  maquette: { o: { exemple: true }, chemin: ['3D', 1500] },
  edition: { o: { exemple: true }, chemin: ['2D', 'Édition'] },
  elec: { o: { exemple: true, elec: true }, chemin: ['2D', 'Édition'] },
  profil: { o: {}, chemin: ['Mon compte'] },
  mesplans: { o: {}, chemin: ['Mes plans'] },
  premier: { o: { vierge: true }, chemin: [] },
  dessiner: { o: {}, chemin: ['Dessiner un plan sans scanner'] },
  // On touche le plan près d'un point, jusqu'à ce que l'écran nomme le bon objet. Le repère est le plan
  // lui-même, à toute taille : zéro au mot « Chambre », un en descendant jusqu'à « Salle d’eau ».
  piece: { o: { exemple: true }, chemin: ['2D', 'Édition', { pres: [0.03, 0.02], voir: /Renommer la pièce/ }] },
  mur: { o: { exemple: true }, chemin: ['2D', 'Édition', { pres: [0.26, 0.72], voir: /Retirer le mur/ }] },
  meuble: { o: { exemple: true }, chemin: ['2D', 'Édition', { pres: [-1.2, 0.37], voir: /Retirer le meuble/ }] },
  // Les feuilles où le superviseur design a trouvé des noms coupés et une pastille sous la croix (02/01/2027).
  idees: { o: { exemple: true }, chemin: ['2D', 'Meubler', 1200, 'Des idées pour toute la pièce', 1800], seul: true },
  lampes: { o: { exemple: true }, chemin: ['2D', 'Décorer', 2500, 'Lampes', 1500], seul: true },
  murdeface: { o: { exemple: true }, chemin: ['2D', 'Décorer', 2500, 'Un mur', 1200, 'Poser un objet', 2500], seul: true },
  tracer: { o: { exemple: true }, chemin: ['2D', 'Options du plan', 'Tracer des murs', 1200], seul: true },
  note: { o: { exemple: true }, chemin: ['2D', 'Édition', 'Note', 1000], seul: true },
  surmesure: { o: { exemple: true }, chemin: ['2D', 'Édition', 'Pièce', 1200, 'Sur mesure', 1000], seul: true },
  scan: { o: {}, chemin: ['Commencer le scan', 2500] },
  'scan-plein': { o: { scan: 'plein' }, chemin: ['Commencer le scan', 2500], seul: true },
  fin: { o: {}, chemin: ['Commencer le scan', 7500, 'Terminer', 2500] },
  'fin-incomplet': { o: { scan: 'ouvert' }, chemin: ['Commencer le scan', 7500, 'Terminer', 2500], seul: true },
  'fin-vide': { o: { scan: 'vide' }, chemin: ['Commencer le scan', 2500, 'Terminer', 2500], seul: true },
  'message-court': { o: {}, chemin: [{ message: 'court' }], seul: true },
  'message-bouton': { o: {}, chemin: [{ message: 'bouton' }], seul: true },
  'message-long': { o: { exemple: true }, chemin: ['2D', { message: 'long' }], seul: true },
};
/** Ces boutons ne mènent à aucun écran, ou en sortent. */
const SANS_SUITE = /^(Retour|Fermer|Annuler|Rétablir|2D|3D|Terminer|Zoom|Recentrer|Continuer sans|Mètre|Enregistrer$)|, Modifié /; // (Ce dernier porte l'heure : la minute d'après, il a changé de nom.)

async function explorer({ sortie, taille = { width: 390, height: 844 }, theme = 'light', gros, max = 90, depart, ouvriers = 3 }) {
  const { ouvrir } = require('./iphone'); const { commeIphone } = require('./comme-iphone'); const { batirSiBesoin } = require('./batir'); await batirSiBesoin();
  fs.mkdirSync(sortie, { recursive: true });
  for (const n of depart ? depart.split(',') : []) if (!DEPARTS[n]) throw new Error(`départ inconnu : « ${n} » (${Object.keys(DEPARTS).join(', ')})`);
  const file = Object.entries(DEPARTS).filter(([n]) => !depart || depart.split(',').includes(n)).map(([n, d]) => ({ depart: n, o: d.o, chemin: d.chemin, prof: 0 }));
  const vus = new Set(), suivis = new Set(), rapport = []; let faits = 0, actifs = 0;
  const boutons = (t) => t.page.evaluate(() => [...document.querySelectorAll('[role=button],[role=tab],button')].filter((e) => { const r = e.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight || (r.width > innerWidth * 0.95 && r.height > innerHeight * 0.3)) return false; const v = document.elementFromPoint(r.x + r.width / 2, Math.min(innerHeight - 1, r.y + r.height / 2)); return v && (e.contains(v) || v.contains(e)) && e.getAttribute('aria-disabled') !== 'true'; }).map((e) => e.getAttribute('aria-label') || e.textContent.trim()).filter(Boolean));
  // « Murs : Craie », « Murs : Lin »… : une seule teinte suffit. Un bouton déjà suivi ailleurs aussi.
  const famille = (b) => b.replace(/[\d,.]+/g, '#').split(/ : |, /)[0];
  const poserMessage = async (t, nom) => { await t.page.evaluate((m) => { const { astuce } = window.essai; astuce.setState({ courante: null, file: [] }); astuce.getState().poser({ ...m, action: m.action && { label: m.action, faire() {} } }); }, MESSAGES[nom]); await t.attendre(700); };
  const viser = async (t, { pres: [x, y], voir }) => {
    const mot = async (n) => { const b = await t.page.getByText(n).last().boundingBox({ timeout: 4000 }); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const [ox, oy] = await mot(/^(Chambre|Ch\.)( ·|$)/), un = (await mot(/^(Salle d’eau|SdE)( ·|$)/))[1] - oy; // Sur petit écran, le plan abrège.
    for (const [dx, dy] of [[0, 0], [0, -0.06], [0, 0.06], [-0.08, 0], [0.08, 0], [0, -0.14], [0, 0.14]]) { await t.taper(ox + (x + dx) * un, oy + (y + dy) * un, 900); if (voir.test(await t.lire())) return; }
    throw new Error(`rien ne répond à ${voir} près de ${x}, ${y}`);
  };
  /** La même page défilée : ce qui passe sous la croix, et le bas qu'on n'avait pas vu. */
  const defiler = async (t) => {
    const f = [];
    for (const part of [0.15, 0.5, 1]) {
      const bouge = await t.page.evaluate((k) => { let n = 0; for (const e of document.querySelectorAll('#app *, body > div *')) if (/auto|scroll/.test(getComputedStyle(e).overflowY) && e.clientHeight > 120 && e.scrollHeight > e.clientHeight + 20) { e.scrollTop = k * (e.scrollHeight - e.clientHeight); n++; } return n; }, part);
      if (!bouge) break; await t.attendre(250); f.push(...(await t.page.evaluate(mesurer)).filter((x) => /^(coupé|mot seul|bouton minuscule|collé au bord)|« Fermer »/.test(x)));
    }
    return f;
  };
  const visiter = async (v) => {
    let t;
    try {
      t = await ouvrir({ sortie, taille, theme, gros, pro: true, ...v.o });
      for (const l of v.chemin) await (l.message ? poserMessage(t, l.message) : l.voir ? viser(t, l) : typeof l === 'number' ? t.attendre(l) : t.toucher(l, 900));
      const bs = [...new Set(await boutons(t))]; const cle = bs.map((b) => b.replace(/[\d,.]+/g, '#')).sort().join('|');
      if (vus.has(cle)) return; vus.add(cle);
      const nom = [v.depart, ...v.chemin.slice(DEPARTS[v.depart].chemin.length)].join('--').replace(/[^\p{L}\d-]+/gu, '_').slice(0, 90);
      const f = path.join(sortie, `${nom}.png`); await t.page.screenshot({ path: f });
      const fautes = [...(await t.page.evaluate(mesurer)), ...(await commeIphone(t.page))];
      rapport.push({ ecran: [v.depart, ...v.chemin.filter((l) => typeof l === 'string')].join(' > '), image: f, fautes: [...new Set([...fautes, ...(await defiler(t))])], pannes: t.erreurs.filter((e) => /^PANNE/.test(e)) });
      let n = 0;
      if (v.prof < 2 && !DEPARTS[v.depart].seul) for (const b of bs) if (!SANS_SUITE.test(b) && !suivis.has(famille(b)) && n++ < 24) suivis.add(famille(b)) && file.push({ ...v, chemin: [...v.chemin, b], prof: v.prof + 1 });
    } catch (e) {
      // Une seconde chance ; puis le chemin est dit raté, et le même bouton reste à suivre ailleurs.
      if (!v.redite) file.push({ ...v, redite: true });
      else { if (v.prof) suivis.delete(famille(v.chemin.at(-1))); rapport.push({ ecran: [v.depart, ...v.chemin.filter((l) => typeof l === 'string')].join(' > '), rate: true, fautes: [], pannes: ['essai raté | ' + String(e).split('\n')[0].slice(0, 160)] }); }
    } finally { if (t) { t.erreurs.length = 0; t.reseau.length = 0; await t.fermer().catch(() => {}); } }
  };
  const ouvrier = async () => { while (faits < max) { file.sort((a, b) => a.prof - b.prof); const v = file.shift(); if (!v) { if (!actifs) return; await new Promise((r) => setTimeout(r, 300)); continue; } faits++; actifs++; await visiter(v); actifs--; } };
  await Promise.all(Array.from({ length: ouvriers }, ouvrier));
  fs.writeFileSync(path.join(sortie, 'rapport.json'), JSON.stringify(rapport, null, 1));
  return { rapport, faits, reste: file.length };
}

module.exports = { mesurer, explorer };
if (require.main === module) {
  const a = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((x) => { const [k, ...v] = x.trim().split(' '); return [k, v.join(' ')]; }));
  const [width, height] = (a.taille || '390x844').split('x').map(Number);
  explorer({ sortie: path.resolve(a.sortie || 'controle'), taille: { width, height }, theme: a.theme, gros: +a.gros || 1, max: +(a.max || 90), depart: a.depart }).then(({ rapport, faits, reste }) => {
    for (const r of rapport) if (r.fautes.length || r.pannes.length) console.log(`\n${r.ecran}\n` + [...r.pannes, ...r.fautes].map((x) => '  ' + x).join('\n'));
    const rates = rapport.filter((r) => r.rate).length, pannes = rapport.filter((r) => !r.rate && r.pannes.length).length;
    console.log(`\n${rapport.length - rates} écrans différents, ${faits} chemins suivis, ${reste} non suivis (--max), ${rates} essai(s) raté(s), ${pannes} écran(s) en panne.`);
    const ecrases = rapport.filter((r) => r.fautes.some((f) => /^écrasé/.test(f))).length; if (ecrases) console.log(`${ecrases} écran(s) avec un texte écrasé sur l’iPhone.`);
    process.exit(rates || pannes || ecrases || rapport.length === 0 ? 1 : 0);
  }).catch((e) => { console.error('essai raté : ' + e.message); process.exit(1); });
}
