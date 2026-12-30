/**
 * LE CONTRÔLE DE DESIGN, AU POINT PRÈS — relevé du patron : « le bouton
 * partager est trop proche de la barre au-dessus, le texte trop proche de la
 * croix ». L'œil d'un agent les avait laissés passer deux fois ; une règle
 * graduée, non. Voir les seuils dans `docs/qualite/trame-design.md`.
 *
 *   node tools/essai-web/controle-design.js --sortie /dossier [--taille 375x667] [--theme dark] [--max 90] [--depart plan]
 *
 * L'explorateur part de l'accueil, du plan en 2D, en 3D, en édition et du
 * profil, touche CHAQUE bouton, et suit ce qui s'ouvre : aucune liste d'écrans
 * à tenir à jour. Chaque écran neuf est photographié et mesuré.
 */
const fs = require('fs'); const path = require('path');

/** Tourne DANS la page : tout ce qui se touche, se coupe ou se colle à l'écran. */
function mesurer() {
  const W = innerWidth, H = innerHeight, fautes = [];
  const bouton = (e) => ['button', 'switch', 'tab'].includes(e.getAttribute('role')) || e.tagName === 'BUTTON' || e.tagName === 'INPUT';
  const dansLEcran = (r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < H && r.right > 0 && r.left < W;
  // Ce qui est couvert (la page sous une fenêtre) ou coupé par un défilement ne se juge pas.
  const enHaut = (e, r) => { const v = document.elementFromPoint(Math.min(W - 1, Math.max(0, r.x + r.width / 2)), Math.min(H - 1, Math.max(0, r.y + r.height / 2))); return !!v && (v === e || e.contains(v) || v.contains(e)); };
  const rogne = (e, r) => { for (let p = e.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/hidden|auto|scroll/.test(s.overflowX + s.overflowY)) { const q = p.getBoundingClientRect(); if (r.left < q.left - 1 || r.right > q.right + 1 || r.top < q.top - 1 || r.bottom > q.bottom + 1) return true; } } return false; };
  const opaque = (e) => { for (let p = e; p; p = p.parentElement) if (+getComputedStyle(p).opacity < 0.1) return false; return true; };
  const tous = [...document.querySelectorAll('#app *, body > div *')].filter((e) => !e.closest('svg'));
  const B = [], T = [];
  for (const e of tous) {
    const r = e.getBoundingClientRect(); if (!dansLEcran(r) || !opaque(e)) continue;
    if (bouton(e)) { if (r.width < W * 0.95 || r.height < H * 0.3) if (enHaut(e, r) && !rogne(e, r)) B.push({ e, r, n: (e.getAttribute('aria-label') || e.placeholder || e.textContent).trim().slice(0, 40) }); continue; }
    const mot = [...e.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('').trim();
    if (!mot || !enHaut(e, r) || rogne(e, r)) continue;
    const g = document.createRange(); g.selectNodeContents(e); const lignes = []; for (const q of g.getClientRects()) { const l = lignes.find((x) => Math.abs(x.y - q.y) < 4); if (l) { l.x = Math.min(l.x, q.x); l.d = Math.max(l.d, q.right); } else lignes.push({ y: q.y, x: q.x, d: q.right, b: q.bottom }); }
    const x = Math.min(...lignes.map((l) => l.x)), d = Math.max(...lignes.map((l) => l.d));
    T.push({ e, n: mot.slice(0, 50), r: { left: x, right: Math.min(d, r.right), top: r.top, bottom: r.bottom, width: d - x, height: r.height }, lignes });
    if (e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 3) fautes.push(['coupé', `« ${mot.slice(0, 60)} »`]);
    const der = lignes[lignes.length - 1];
    if (lignes.length > 1 && lignes.length < 5 && der.d - der.x < 0.22 * (d - x) && !/\s/.test(mot.slice(-Math.max(3, Math.round(((der.d - der.x) / (d - x)) * (mot.length / lignes.length)))).trim())) fautes.push(['mot seul à la ligne', `« ${mot.slice(-40)} »`]);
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
  for (const t of libres) for (const b of B) {
    if (b.e.contains(t.e) || t.e.contains(b.e)) continue;
    const g = ecart(t.r, b.r), seuil = g.x > g.y ? 10 : 4, k = Math.max(g.x, g.y);
    if (k < seuil) fautes.push([k < 0 ? 'texte sous un bouton' : 'texte collé à un bouton', `« ${t.n} » et « ${b.n} » : ${pt(k)} pt`]);
  }
  const poignees = [...document.querySelectorAll('[data-testid="poignee-feuille"] > *')].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.width < 60);
  for (const p of poignees) for (const c of [...B, ...T]) { const g = ecart(p, c.r), k = Math.max(g.x, g.y); if (k < 8) fautes.push(['collé à la barre de la fenêtre', `« ${c.n} » : ${pt(k)} pt`]); }
  for (const b of B) {
    if (Math.min(b.r.width, b.r.height) < 28) fautes.push(['bouton minuscule', `« ${b.n} » : ${pt(b.r.width)} × ${pt(b.r.height)}`]);
  }
  for (const c of [...B, ...T]) if (c.r.width < W * 0.94 && (c.r.left < 8 || c.r.right > W - 8)) fautes.push(['collé au bord de l’écran', `« ${c.n} » : ${pt(Math.min(c.r.left, W - c.r.right))} pt`]);
  return [...new Set(fautes.map((f) => f.join(' | ')))];
}

const DEPARTS = {
  accueil: { o: {}, chemin: [] },
  plan: { o: { exemple: true }, chemin: ['2D'] },
  maquette: { o: { exemple: true }, chemin: [] },
  edition: { o: { exemple: true }, chemin: ['2D', 'Édition'] },
  elec: { o: { exemple: true, elec: true }, chemin: ['2D', 'Édition'] },
  profil: { o: {}, chemin: ['Mon compte'] },
  mesplans: { o: {}, chemin: ['Mes plans'] },
  premier: { o: { vierge: true }, chemin: [] },
  dessiner: { o: {}, chemin: ['Dessiner un plan sans scanner'] },
  // Un point `[x, y]` touche le plan lui-même (en fractions de l'écran).
  piece: { o: { exemple: true }, chemin: ['2D', 'Édition', [0.76, 0.375]] },
  mur: { o: { exemple: true }, chemin: ['2D', 'Édition', [0.843, 0.45]] },
  meuble: { o: { exemple: true }, chemin: ['2D', 'Édition', [0.8, 0.43]] },
  scan: { o: {}, chemin: ['Commencer le scan', 2500] },
  bilan: { o: {}, chemin: ['Commencer le scan', 7500, 'Terminer', 2500] },
};
/** Ces boutons ne mènent à aucun écran, ou en sortent. */
const SANS_SUITE = /^(Retour|Fermer|Annuler|Refaire|2D|3D|Terminer|Zoom|Recentrer|Continuer sans|Mètre|Enregistrer$)/;

async function explorer({ sortie, taille = { width: 390, height: 844 }, theme = 'light', max = 90, depart, ouvriers = 3 }) {
  const { ouvrir } = require('./iphone'); const { batirSiBesoin } = require('./batir'); await batirSiBesoin();
  fs.mkdirSync(sortie, { recursive: true });
  const file = Object.entries(DEPARTS).filter(([n]) => !depart || depart.split(',').includes(n)).map(([n, d]) => ({ depart: n, o: d.o, chemin: d.chemin, prof: 0 }));
  const vus = new Set(), suivis = new Set(), rapport = []; let faits = 0, actifs = 0;
  const boutons = (t) => t.page.evaluate(() => [...document.querySelectorAll('[role=button],[role=tab],button')].filter((e) => { const r = e.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight || (r.width > innerWidth * 0.95 && r.height > innerHeight * 0.3)) return false; const v = document.elementFromPoint(r.x + r.width / 2, Math.min(innerHeight - 1, r.y + r.height / 2)); return v && (e.contains(v) || v.contains(e)) && e.getAttribute('aria-disabled') !== 'true'; }).map((e) => e.getAttribute('aria-label') || e.textContent.trim()).filter(Boolean));
  const visiter = async (v) => {
    const t = await ouvrir({ sortie, taille, theme, pro: true, ...v.o }); 
    try {
      for (const l of v.chemin) await (Array.isArray(l) ? t.taper(l[0] * taille.width, l[1] * taille.height, 900) : typeof l === 'number' ? t.attendre(l) : t.toucher(l, 900));
      const bs = [...new Set(await boutons(t))]; const cle = bs.map((b) => b.replace(/[\d,.]+/g, '#')).sort().join('|');
      if (vus.has(cle)) return; vus.add(cle);
      const nom = [v.depart, ...v.chemin.slice(DEPARTS[v.depart].chemin.length)].join('--').replace(/[^\p{L}\d-]+/gu, '_').slice(0, 90);
      const f = path.join(sortie, `${nom}.png`); await t.page.screenshot({ path: f });
      rapport.push({ ecran: [v.depart, ...v.chemin].join(' > '), image: f, fautes: await t.page.evaluate(mesurer), pannes: t.erreurs.filter((e) => /^PANNE/.test(e)) });
      // « Murs : Craie », « Murs : Lin »… : une seule teinte suffit. Un bouton déjà suivi ailleurs aussi.
      const famille = (b) => b.replace(/[\d,.]+/g, '#').split(/ : |, /)[0];
      let n = 0;
      if (v.prof < 2) for (const b of bs) if (!SANS_SUITE.test(b) && !suivis.has(famille(b)) && n++ < 24) suivis.add(famille(b)) && file.push({ ...v, chemin: [...v.chemin, b], prof: v.prof + 1 });
    } catch (e) { if (!/Introuvable/.test(String(e))) rapport.push({ ecran: v.chemin.join(' > '), fautes: [], pannes: ['essai : ' + String(e).slice(0, 160)] }); }
    finally { t.erreurs.length = 0; t.reseau.length = 0; await t.fermer().catch(() => {}); }
  };
  const ouvrier = async () => { while (faits < max) { file.sort((a, b) => a.prof - b.prof); const v = file.shift(); if (!v) { if (!actifs) return; await new Promise((r) => setTimeout(r, 300)); continue; } faits++; actifs++; await visiter(v).catch(() => {}); actifs--; } };
  await Promise.all(Array.from({ length: ouvriers }, ouvrier));
  fs.writeFileSync(path.join(sortie, 'rapport.json'), JSON.stringify(rapport, null, 1));
  return { rapport, faits, reste: file.length };
}

module.exports = { mesurer, explorer };
if (require.main === module) {
  const a = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((x) => { const [k, ...v] = x.trim().split(' '); return [k, v.join(' ')]; }));
  const [width, height] = (a.taille || '390x844').split('x').map(Number);
  explorer({ sortie: path.resolve(a.sortie || 'controle'), taille: { width, height }, theme: a.theme, max: +(a.max || 90), depart: a.depart }).then(({ rapport, faits, reste }) => {
    for (const r of rapport) if (r.fautes.length || r.pannes.length) console.log(`\n${r.ecran}\n` + [...r.pannes, ...r.fautes].map((x) => '  ' + x).join('\n'));
    console.log(`\n${rapport.length} écrans différents, ${faits} chemins suivis, ${reste} non suivis (--max).`);
    process.exit(0);
  });
}
