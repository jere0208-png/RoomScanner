// ESSAI SEULEMENT, jamais fusionné : 1) les messages qui remplacent les questions ; 2) les planches (ronds, date, « Scanner ») ; 3) les pages à faire lire.
const { ouvrir } = require('../essai-web/iphone');
const [sortie, quoi] = process.argv.slice(2);
const G = { '393': { taille: { width: 393, height: 852 } }, '375': { taille: { width: 375, height: 812 } }, se: { taille: { width: 375, height: 667 } }, 'se-gros': { taille: { width: 375, height: 667 }, gros: 2 }, sombre: { taille: { width: 393, height: 852 }, theme: 'dark' } };
const D = require('./dessins.json');
const pres = async (t, dx, dy, voir) => {
  const mot = async (n) => { const b = await t.page.getByText(n).last().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const [ox, oy] = await mot(/^(Chambre|Ch\.)( ·|$)/), un = (await mot(/^(Salle d’eau|SdE)( ·|$)/))[1] - oy;
  for (const [ex, ey] of [[0, 0], [0, -0.06], [0, 0.06], [-0.08, 0], [0.08, 0], [-0.05, -0.12], [-0.05, 0.12], [0, -0.14], [0, 0.14]]) { await t.taper(ox + (dx + ex) * un, oy + (dy + ey) * un, 900); if (voir.test(await t.lire())) return; }
  throw new Error('rien sous le doigt : ' + voir);
};
const TABLE = (t) => pres(t, -1.2, 0.37, /Retirer le meuble/);
const MUR = (t) => pres(t, 0.26, 0.72, /Retirer le mur/);
const PORTE = (t) => pres(t, -0.2, 0.52, /Sens d’ouverture/);
const FENETRE = (t) => pres(t, 0, -0.29, /Bas de fenêtre/);
/** Un placard fermé sans porte, dans l'angle d'une chambre dessinée. */
const RECOIN = async (t) => {
  await t.page.evaluate(() => { const s = window.essai.scan, g = s.getState; g().commencerAuClavier(); g().arreterPiece(g().addRoomLibre(3.4, 3.0, 'Chambre', { auNu: true }));
    const W = g().walls; const x0 = Math.min(...W.flatMap((w) => [w.a.x, w.b.x])), z0 = Math.min(...W.flatMap((w) => [w.a.z, w.b.z]));
    const id = g().addWallBetween({ x: x0, z: z0 + 1.24 }, { x: x0 + 0.7, z: z0 + 1.24 }, { epaisseur: 0.07 }); const m = g().walls.find((w) => w.id === id); const b = m.a.x > m.b.x ? m.a : m.b;
    g().addWallBetween({ x: b.x, z: b.z }, { x: b.x, z: z0 }, { epaisseur: 0.07, depuis: id }); s.setState({ screen: 'result' }); });
  await t.attendre(6500); await t.toucher('Édition', 1200);
};
const NOIR = async (t) => {
  const c = await t.page.evaluate(() => [...document.querySelectorAll('svg path, svg polygon')].map((e) => ({ f: e.getAttribute('fill'), b: e.getBoundingClientRect() })).filter(({ f, b }) => f && f !== 'none' && b.width > 14 && b.height > 14 && b.width < 140 && b.height < 200 && b.y > 120 && b.y < 640).map(({ f, b }) => [b.x + b.width / 2, b.y + b.height / 2, f, Math.round(b.width), Math.round(b.height)]));
  console.log('formes', JSON.stringify(c.slice(0, 20)));
  for (const [x, y] of c) { await t.taper(x, y, 500); if (/placard/.test(await t.lire())) return; }
  throw new Error('recoin introuvable');
};
const AIDE = `const feuilles = () => [...document.querySelectorAll('#app *, body > div *')].filter((e) => !e.closest('[data-apple]') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  const bouton = (nom) => { const e = [...document.querySelectorAll('[aria-label]')].filter((x) => x.getAttribute('aria-label') === nom && x.getBoundingClientRect().width > 0).pop(); if (!e) throw new Error('absent : ' + nom); return e; };
  const dater = () => { let n = 0; for (const e of feuilles()) for (const k of e.childNodes) if (k.nodeType === 3 && / · (\\d\\d)\\/(\\d\\d)(?!\\d)/.test(k.textContent)) { n++; k.textContent = k.textContent.replace(/ · (\\d\\d)\\/(\\d\\d)/, (_, j, m) => ' du ' + (+j) + ' ' + ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'][m - 1]); } if (!n) throw new Error('aucune date'); };
  const path = (nom, d) => { const p = bouton(nom).querySelector('svg path'); p.setAttribute('d', d); };
  const D = ${JSON.stringify(D)};`;
const dessiner = (geste) => async (t) => { await t.page.evaluate(`(() => { ${AIDE} ${geste} })()`); await t.attendre(250); };
const SCAN = ['Commencer le scan', 7500, 'Terminer', 2500, 'Continuer avec ce plan', 8000];
const T = { width: 393 };
/** Un mot = on le touche ; un nombre = on attend ; [nom] = on photographie ; une fonction = on la fait. */
const LOTS = {
  messages: [
    ['393 375 se se-gros sombre', 'normes', { exemple: true, elec: true }, ['2D', 1200, async (t) => t.page.evaluate(() => window.essai.scan.setState({ fixtures: [], ceiling: [] })), 600, 'Options du plan', 900, 'Normes auto', 900, ['fait'], 'Annuler', 900, ['annule']]],
    ['393 se se-gros sombre', 'recoin', {}, [RECOIN, ['avant'], NOIR, ['fait'], 'Annuler', 900, ['annule']]],
    ['393 se-gros', 'refaire', {}, [async (t) => t.page.evaluate(() => window.essai.scan.setState({ screen: 'result', supported: true, planVierge: false, walls: [], rooms: [] })), 1200, ['vide'], 'Refaire un scan', 1500, ['fait']]],
  ],
  planches: [
    ['393 375 sombre', 'ronds', { exemple: true }, ['2D', 1200, 'Édition', 1200, TABLE, ['0'], dessiner(`path('Dupliquer le meuble', D.dupA); path('Sélectionner plusieurs meubles', D.selA);`), ['A'], dessiner(`path('Dupliquer le meuble', D.dupB); path('Sélectionner plusieurs meubles', D.selC);`), ['B']]],
    ['393 375 se-gros', 'date', { scan: 't2' }, [...SCAN, ['plan-0'], dessiner('dater()'), ['plan-1'], 'Retour', 2500, ['accueil-0'], dessiner(`dater(); path('Commencer le scan', D.scan);`), ['accueil-1'], 'Mes plans', 1500, ['liste-0'], dessiner('dater()'), ['liste-1']]],
    ['393 sombre', 'scanner', {}, [1500, ['0'], dessiner(`path('Commencer le scan', D.scan)`), ['1']]],
  ],
  lire: [
    ['393', 'p40', { exemple: true }, ['2D', 1200, 'Édition', 1200, MUR, 'Porte', 1500, ['p40']]],
    ['393', 'p41', { exemple: true }, ['2D', 1200, 'Édition', 1200, PORTE, 900, ['p41']]],
    ['393', 'p42', { exemple: true }, ['2D', 1200, 'Édition', 1200, FENETRE, 900, ['p42']]],
    ['393', 'p43', { exemple: true }, ['2D', 1200, 'Édition', 1200, MUR, 'Porte', 1500, async (t) => { const l = t.page.getByLabel(/coulissant/i).first(); const b = await l.boundingBox(); await t.taper(b.x + b.width / 2, b.y + b.height / 2, 900); }, ['p43']]],
    ['393', 'p44', { exemple: true }, ['2D', 1200, 'Édition', 1200, 'Meuble', 1500, ['p44'], async (t) => { const l = t.page.getByLabel(/^Canapé/).first(); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(); await t.taper(b.x + b.width / 2, b.y + b.height / 2, 1500); }, ['p45']]],
    ['393', 'p46', { exemple: true }, ['2D', 1200, 'Édition', 1200, TABLE, 900, ['p46']]],
    ['393', 'p48', { exemple: true, sansPro: true }, ['2D', 1200, 'Exporter ou imprimer le plan', 1500, ['p48'], 'Autres formats', 900, ['p49']]],
    ['393', 'p50', { exemple: true }, ['2D', 1200, 'Exporter ou imprimer le plan', 1500, 'Plan PDF', 6000, ['p50']]],
    ['393', 'p51', { exemple: true, sansPro: true }, ['2D', 1200, 'Exporter ou imprimer le plan', 1500, 'Plan PDF', 3000, ['p51']]],
    ['393', 'p52', { scan: 't2' }, [...SCAN, 'Retour', 2500, ['p52'], 'Mes plans', 1500, ['p53'], async (t) => { const b = await t.page.getByLabel(/^Options de /).first().boundingBox(); await t.taper(b.x + b.width / 2, b.y + b.height / 2, 1200); }, ['p54']]],
    ['393', 'p55', {}, ['Mes plans', 1500, ['p55']]],
    ['393', 'p56', { sansPro: true }, ['Mon compte', 1500, ['p56'], async (t) => { await t.glisser(196, 700, 196, 250); await t.attendre(1200); }, ['p57'], async (t) => { await t.glisser(196, 700, 196, 250); await t.attendre(1200); }, ['p58']]],
    ['393', 'p59', { sansPro: true }, ['Mon compte', 1500, 'Poser une question', 1500, ['p59']]],
  ],
};
(async () => { for (const [reglages, nom, { sansPro, ...o }, pas] of LOTS[quoi]) for (const r of reglages.split(' ')) {
  const t = await ouvrir({ sortie, nettete: 2, pro: !sansPro, ...G[r], ...o }); let ou = '';
  const photo = async (n) => { const f = quoi === 'lire' ? n : `${nom}-${r}-${n}`; await t.page.screenshot({ path: `${sortie}/${f}.png` }); console.log(`\n== ${f}\n${await t.lire()}`); };
  try { for (const p of pas) { ou = String(p).slice(0, 60); await (Array.isArray(p) ? photo(p[0]) : typeof p === 'number' ? t.attendre(p) : typeof p === 'function' ? p(t) : t.toucher(p, 500)); } }
  catch (e) { console.log(`\n== RATÉ ${nom} ${r} à « ${ou} » : ${String(e).split('\n')[0]}`); await photo('rate-' + nom).catch(() => {}); }
  await t.fermer().catch(() => {});
} })();
