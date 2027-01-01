// ESSAI SEULEMENT, jamais fusionné : 1) les messages qui remplacent les questions ; 2) les planches (ronds, date, « Scanner ») ; 3) les pages à faire lire.
const { ouvrir } = require('../essai-web/iphone');
const [sortie, quoi] = process.argv.slice(2);
const G = { '402': { taille: { width: 402, height: 874 } }, '430': { taille: { width: 430, height: 932 } }, '393': { taille: { width: 393, height: 852 } }, '375': { taille: { width: 375, height: 812 } }, se: { taille: { width: 375, height: 667 } }, 'se-gros': { taille: { width: 375, height: 667 }, gros: 2 }, sombre: { taille: { width: 393, height: 852 }, theme: 'dark' } };
const D = require('./dessins.json'), { poser } = require('./proto');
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
  for (const [x, y] of c) { await t.taper(x, y, 500); if (/Placard ajouté/.test(await t.lire())) return; }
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
/** Une seule prise sur le plan d'exemple : `faux` la met à 2 cm du sol. */
const UNE = (faux) => async (t) => { await t.page.evaluate((faux) => { const s = window.essai.scan, f = s.getState().fixtures.find((x) => x.kind === 'prise'); s.setState({ fixtures: [{ ...f, height: faux ? 0.02 : 0.3 }], ceiling: [] }); }, faux); await t.attendre(1200); };
const CONTROLE = async (t) => { const b = await t.page.getByLabel(/^Contrôle/).first().boundingBox(); await t.taper(b.x + b.width / 2, b.y + b.height / 2, 1500); };
/** Le bouclier proposé : gris sans compte s'il ne fait que manquer des choses, rouge et compté s'il y en a une de fausse. */
const BOUCLIER = (faux) => `const b = [...document.querySelectorAll('[aria-label]')].find((e) => /^Contrôle/.test(e.getAttribute('aria-label'))); const n = document.querySelector('[data-testid="compte-alertes"]');
  if (${faux}) n.querySelectorAll('*').forEach((e) => { if (/^\\d+$/.test(e.textContent.trim()) && !e.children.length) e.textContent = '${faux}'; }), (n.children.length ? 0 : (n.textContent = '${faux}'));
  else { n.style.visibility = 'hidden'; const sombre = matchMedia('(prefers-color-scheme: dark)').matches, g = sombre ? '#949EAB' : '#5F6873'; b.style.borderColor = g; b.querySelector('path').setAttribute('fill', g); for (const o of b.parentElement.children) if (o !== b && o !== n) o.style.visibility = 'hidden'; }`;
/** Où est ce meuble à l'écran : son dessin même, pas une supposition. */
const lieu = (t, modele, n = 0) => t.page.evaluate(([m, n]) => { const o = window.essai.scan.getState().objects.filter((x) => x.modele === m)[n]; const e = document.querySelector(`[data-testid="meuble-${o.id}"]`); const r = e.getBoundingClientRect(); return [r.x + r.width * (/^tableRepas$/.test(m) ? 0.2 : 0.5), r.y + r.height / 2]; }, [modele, n]);
const PRENDRE = (modele, n) => async (t) => { const [x, y] = await lieu(t, modele, n); await t.taper(x, y, 1100); console.log('pris', modele, x | 0, y | 0); };
/** Le plan poussé du doigt, avant l'Édition. */
const POUSSER = (dx, dy) => async (t) => { await t.glisser(300, 300, 300 + dx, 300 + dy); await t.attendre(700); };
/** Un vrai glissé, photographié en route : le doigt reste posé entre les images. */
const TIRER = (modele, n, pas, nom, fin = true) => async (t) => {
  const c = await t.page.context().newCDPSession(t.page), doigt = (type, q) => c.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q[0], y: q[1], id: 0 }] : [] });
  let [x, y] = await lieu(t, modele, n); await doigt('touchStart', [x, y]); await t.attendre(120); let i = 0;
  for (const [dx, dy] of pas) { for (let k = 1; k <= 12; k++) { await doigt('touchMove', [x + (dx * k) / 12, y + (dy * k) / 12]); await t.attendre(16); } x += dx; y += dy; await t.attendre(250); await t.photographier(`${nom}-${++i}-en-vol`); }
  if (fin) { await doigt('touchEnd'); await t.attendre(1100); await t.photographier(`${nom}-lache`); }
  console.log(nom, JSON.stringify(await t.page.evaluate(() => window.essai.scan.getState().objects.filter((o) => /^(tableRepas|chaise|bureau|fauteuilBureau)$/.test(o.modele)).map((o) => [o.modele, +o.transform[12].toFixed(2), +o.transform[14].toFixed(2)]))));
};
/** La pièce choisie comme l'éditeur la choisit (le banc touche trop facilement un meuble). */
const PIECE = (nom) => async (t) => { await t.page.evaluate((nom) => {
  const plan = [...document.querySelectorAll('svg')].sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0]; let f = plan[Object.keys(plan).find((k) => k.startsWith('__reactFiber$'))]; while (f.return) f = f.return;
  const chercher = (n) => { for (let p = n; p; p = p.sibling) { const m = p.memoizedProps || {}; if (m.onSelectWall && m.onSelectOpening && 'selectedWallId' in m) return m; const r = p.child && chercher(p.child); if (r) return r; } return null; };
  chercher(f.stateNode.current).onSelectRoom(window.essai.scan.getState().rooms.find((r) => r.name === nom).id); }, nom); await t.attendre(1100); };
const VOIR = (nom) => async (t) => { await t.page.getByLabel(nom, { exact: true }).last().scrollIntoViewIfNeeded({ timeout: 5000 }); await t.attendre(700); };
/** À plusieurs : on choisit, on tire l'ensemble. */
/** Ce que le doigt rencontre à l'endroit d'un bouton, et si l'appui lui est coupé en route. */
const SOUS = (nom) => async (t) => { const b = await t.page.getByLabel(nom, { exact: true }).last().boundingBox(); console.log('sous', nom, JSON.stringify(b), await t.page.evaluate(([x, y]) => { for (const e of ['touchstart', 'touchend', 'touchcancel', 'scroll', 'click']) document.addEventListener(e, (v) => console.log('EVT', e, v.target.getAttribute && v.target.getAttribute('aria-label'), v.target.scrollLeft), true); return document.elementsFromPoint(x, y).slice(0, 6).map((e) => e.tagName + ':' + (e.getAttribute('aria-label') || '') + ':' + getComputedStyle(e).pointerEvents).join(' > '); }, [b.x + b.width / 2, b.y + b.height / 2])); t.page.on('console', (m) => /^EVT/.test(m.text()) && console.log(m.text())); };
const LOTS = {
  neuf: [
    ['375 393 402 430 se-gros sombre', 'plan', { exemple: true }, ['2D', 2500, ['plan']]],
    ['402', 'bloc', { exemple: true }, ['2D', 1200, 'Édition', 1200, PRENDRE('tableRepas'), 'Choisir plusieurs meubles', 900, PRENDRE('chaise', 0), PRENDRE('chaise', 1), PRENDRE('chaise', 2), PRENDRE('chaise', 3), TIRER('tableRepas', 0, [[-50, 0], [-40, 0], [0, 50], [0, 50]], 'coin')]],
    ['se-gros 393', 'mesures', { exemple: true }, ['2D', 1200, 'Édition', 1200, PRENDRE('frigo'), async (t) => { await t.toucher('Voir les autres gestes', 1200).catch(() => {}); const b = await t.page.getByLabel('Mesures du meuble', { exact: true }).last().boundingBox(); await t.appuiLong(b.x + 17, b.y + 17, 150); await t.attendre(1100); }, ['frigo'], 'Fermer les mesures', 1200, PRENDRE('tableRepas'), async (t) => { await t.toucher('Voir les autres gestes', 1200).catch(() => {}); const b = await t.page.getByLabel('Mesures du meuble', { exact: true }).last().boundingBox(); await t.appuiLong(b.x + 17, b.y + 17, 150); await t.attendre(1100); }, ['table']]],
  ],
  meuble: [
    ['393 375 se se-gros sombre', 'table', { exemple: true }, ['2D', 1200, 'Édition', 1200, PRENDRE('tableRepas'), ['fiche'], VOIR('Mesures du meuble'), 'Mesures du meuble', 1200, ['mesures'], 'Fermer les mesures', 1200, ['revenu'], 'Choisir plusieurs meubles', 1200, PRENDRE('canape2'), ['plusieurs']]],
    ['se-gros', 'bas', { exemple: true }, ['2D', 1200, POUSSER(0, 190), 'Édition', 1200, ['avant'], PRENDRE('ll'), ['fiche'], VOIR('Mesures du meuble'), 'Mesures du meuble', 1200, ['mesures'], 'Fermer les mesures', 1200, 'Fermer la sélection', 900, ['ferme']]],
    ['393', 'sortes', { exemple: true }, ['2D', 1200, 'Édition', 1200, PRENDRE('chaise'), ['chaise'], PRENDRE('lit140'), ['lit'], PRENDRE('wc'), ['wc'], PRENDRE('frigo'), ['frigo'], PRENDRE('biblio'), ['biblio']]],
    ['se-gros', 'fleche', { exemple: true }, ['2D', 1200, 'Édition', 1200, PRENDRE('tableRepas'), 'Voir les autres gestes', 1200, ['suite'], SOUS('Mesures du meuble'), 'Mesures du meuble', 1200, ['mesures-1'], async (t) => { const b = await t.page.getByLabel('Mesures du meuble', { exact: true }).last().boundingBox(); await t.appuiLong(b.x + 17, b.y + 17, 200); }, 900, ['mesures-2'], async (t) => { const b = await t.page.getByLabel('Mesures du meuble', { exact: true }).last().boundingBox(); await t.taper(b.x + 17, b.y + 17, 900); }, ['mesures-3']]],
    ['se-gros', 'murfleche', { exemple: true }, ['2D', 1200, 'Édition', 1200, MUR, 'Voir les autres gestes', 1200, ['suite'], async (t) => { const n = await t.page.evaluate(() => { const g = document.querySelector('[aria-label="Revenir aux premiers gestes"]').parentElement.parentElement; return [...g.querySelectorAll('[aria-label]')].map((e) => [e.getAttribute('aria-label'), e.getBoundingClientRect().x, e.getBoundingClientRect().y]); }); console.log('rangee', JSON.stringify(n)); const v = n.filter(([l, x]) => x > 60 && x < 230 && !/Voir|Revenir/.test(l))[0]; await t.taper(v[1] + 17, v[2] + 17, 1200); }, ['apres']]],
    ['393 se-gros sombre', 'fige', { exemple: true }, ['2D', 1200, 'Édition', 1200, async (t) => { await t.page.evaluate(() => { const g = window.essai.scan.getState(); g.verrouillerMeuble(g.objects.find((o) => o.modele === 'tableRepas').id, true); }); await t.attendre(500); }, PRENDRE('tableRepas'), ['verrouille']]],
  ],
  geste: [
    ['393', 'ensemble', { exemple: true }, ['2D', 1200, 'Édition', 1200, PRENDRE('tableRepas'), 'Choisir plusieurs meubles', 900, PRENDRE('chaise', 0), PRENDRE('chaise', 1), PRENDRE('chaise', 2), PRENDRE('chaise', 3), ['choisis'], TIRER('tableRepas', 0, [[-40, 0], [0, 50]], 'coin'), 'Annuler', 900, ['annule']]],
    ['393', 'glisse', { exemple: true }, ['2D', 1200, 'Édition', 1200, PRENDRE('tableRepas'), TIRER('tableRepas', 0, [[25, 20], [30, 5]], 'libre'), 'Annuler', 900, ['annule'], PRENDRE('chaise', 1), TIRER('chaise', 1, [[60, 70]], 'chaise-seule'), PRENDRE('tableRepas'), TIRER('tableRepas', 0, [[-20, 15]], 'sans-elle')]],
    ['393 se-gros', 'mur', { exemple: true }, ['2D', 1200, 'Édition', 1200, PRENDRE('tableRepas'), TIRER('tableRepas', 0, [[-30, 0], [-20, 0], [0, 45], [0, 40]], 'mur')]],
    ['393 sombre', 'alertes', { exemple: true }, ['2D', 1200, 'Édition', 1200, PRENDRE('tableRepas'), TIRER('tableRepas', 0, [[95, 0], [30, 0], [-50, 0]], 'alerte')]],
    ['393', 'tourne', { exemple: true }, ['2D', 1200, 'Édition', 1200, PRENDRE('tableRepas'), 'Tourner le meuble', 1100, ['quart'], 'Annuler', 900, ['annule'], PRENDRE('bureau'), ['bureau-touche'], TIRER('bureau', 0, [[40, 0]], 'bureau')]],
  ],
  pages4: [
    ['393 375 se-gros sombre', 'murvide', { exemple: true, elec: true }, ['2D', 1200, async (t) => { await t.page.evaluate(() => window.essai.scan.setState({ fixtures: [], ceiling: [] })); await t.attendre(1200); }, 'Édition', 1200, MUR, 'Élec', 1800, ['0-rien'], async (t) => { await t.page.evaluate(() => { const s = window.essai.scan; const w = s.getState().walls; const ici = s.getState().rooms.map((r) => r.id); s.setState({ fixtures: w.filter((x) => x.type === 'wall').slice(0, 1).map((x) => ({ id: 'loin', kind: 'prise', wallId: x.id, along: 0.6, height: 0.3, side: 1 })) }); }); await t.attendre(900); }, ['1-loin']]],
    ['375 se-gros sombre', 'galandage', { exemple: true }, ['2D', 1200, 'Édition', 1200, MUR, 'Porte', 1500, async (t) => { const l = t.page.getByLabel(/galandage/i).first(); await l.scrollIntoViewIfNeeded(); await t.attendre(700); }, ['vu'], async (t) => { const b = await t.page.getByLabel(/galandage/i).first().boundingBox(); await t.taper(b.x + b.width / 2, b.y + b.height / 2, 900); }, ['pris']]],
    ['393 375 se-gros sombre', 'piece', { exemple: true }, ['2D', 1200, 'Édition', 1200, async (t) => { await pres(t, 0, 0.35, /Peindre|Fusionner|Dupliquer/); await t.attendre(900); }, ['barre'], async (t) => { const l = t.page.getByLabel('Mesures de la pièce').first(); await l.scrollIntoViewIfNeeded(); await t.attendre(600); }, ['mesures'], 'Mesures de la pièce', 1500, ['ouvert']]],
  ],
  verifs: [
    ['393 375 se se-gros sombre', 'murvide', { exemple: true, elec: true }, ['2D', 1200, async (t) => { await t.page.evaluate(() => window.essai.scan.setState({ fixtures: [], ceiling: [] })); await t.attendre(1200); }, 'Édition', 1200, MUR, 'Élec', 1800, ['0']]],
    ['393 375 se-gros sombre', 'piece', { exemple: true }, ['2D', 1200, 'Édition', 1200, async (t) => { for (const [mot, dx, dy] of [[/^Chambre$/, 27, 95], [/^Chambre$/, -45, 40], [/^(Bureau)/, -5, -30], [/^(Salle d’eau|SdE)/, -20, 28], [/^Entr/, 0, 12]]) { const b = await t.page.getByText(mot).last().boundingBox(); await t.taper(b.x + b.width / 2 + dx, b.y + b.height / 2 + dy, 1500); console.log('essai', mot, await t.page.getByLabel('Mesures de la pièce').count()); if (await t.page.getByLabel('Mesures de la pièce').count()) return; if (await t.page.getByLabel('Fermer la sélection').count()) await t.toucher('Fermer la sélection', 900); } }, ['barre'], async (t) => { const l = t.page.getByLabel('Mesures de la pièce').first(); await l.scrollIntoViewIfNeeded({ timeout: 5000 }); await t.attendre(600); }, ['mesures'], 'Mesures de la pièce', 1500, ['ouvert']]],
    ['393 se-gros sombre', 'profil', { sansPro: true }, ['Mon compte', 1500, async (t) => { await t.page.getByLabel('Restaurer l’achat').first().scrollIntoViewIfNeeded(); await t.attendre(900); }, ['restaurer']]],
    ['393 se-gros sombre', 'pdf', { exemple: true, sansPro: true }, ['2D', 1200, 'Exporter ou imprimer le plan', 1500, 'Plan PDF', 3000, async (t) => { await t.page.getByText('Toutes les mesures en tableau').first().scrollIntoViewIfNeeded(); await t.attendre(900); }, ['metre']]],
  ],
  fiche: [
    ['393', 'ronds', { exemple: true }, ['2D', 1200, 'Édition', 1200, TABLE, ['0'], dessiner(`path('Dupliquer le meuble', D.dupA); path('Sélectionner plusieurs meubles', D.selA);`), ['A']]],
    ['393 375 se-gros sombre', 'ficheC', { exemple: true, proto: 'ficheC' }, ['2D', 1200, 'Édition', 1200, TABLE, 900, ['C'], 'Dupliquer le meuble', 1500, ['duplique'], VOIR('Mesures du meuble'), 'Mesures du meuble', 1200, ['mesures']]],
    ['393', 'ficheCsuite', { exemple: true, proto: 'ficheC' }, ['2D', 1200, 'Édition', 1200, TABLE, 900, 'Sélectionner plusieurs meubles', 1200, ['plusieurs']]],
  ],
  decor: ['', 'decorA', 'decorB'].flatMap((proto) => [
    [proto ? '393 375 se-gros sombre' : '393 se-gros', 'decor' + (proto.slice(5) || '0'), { exemple: true, proto }, ['2D', 1500, 'Décorer', 3500, 'Murs', 900, ['murs']]],
    ['393', 'style' + (proto.slice(5) || '0'), { exemple: true, proto }, ['2D', 1500, 'Décorer', 3500, { '': 'Ambiance', decorA: 'Style', decorB: 'Palettes' }[proto], 1200, ['ouvert']]],
  ]),
  noms: ['', 'nomA', 'nomB'].map((proto) => [proto ? '393 375 se-gros sombre' : '393', 'nom' + (proto.slice(3) || '0'), { scan: 't2', proto }, [...SCAN, 'Retour', 2500, async (t) => { await t.page.evaluate(() => { const s = window.essai.scan, l = s.getState().saves; s.setState({ saves: [...l, { ...l[0], id: 'autre', name: 'Appartement de Léa', updatedAt: l[0].updatedAt - 9e8, createdAt: l[0].createdAt - 9e8 }] }); }); }, 'Mes plans', 1500, ['liste'], ...(proto ? ['Donner un nom', 900, ['champ'], async (t) => { await t.page.keyboard.type('Maman'); await t.attendre(400); }, ['ecrit']] : [])]]),
  familles: ['', 'familles'].map((proto) => [proto ? '393 375 se-gros sombre' : '393', 'familles' + (proto ? '1' : '0'), { exemple: true, proto }, ['2D', 1200, 'Édition', 1200, 'Meuble', 1500, ['choix']]]),
  mots: [
    ['375 se-gros sombre', 'portes', { exemple: true }, ['2D', 1200, 'Édition', 1200, MUR, 'Porte', 1500, ['choix'], async (t) => { const b = await t.page.getByLabel(/galandage/i).first().boundingBox(); await t.taper(b.x + b.width / 2, b.y + b.height / 2, 900); }, ['pris']]],
    ['375 se-gros', 'meuble', { exemple: true }, ['2D', 1200, 'Édition', 1200, 'Meuble', 1500, ['choix']]],
    ['375 se-gros', 'export', { exemple: true, sansPro: true }, ['2D', 1200, 'Exporter ou imprimer le plan', 1500, ['choix']]],
    ['393 se-gros', 'piece', { exemple: true }, ['2D', 1200, 'Édition', 1200, async (t) => { const b = await t.page.getByText(/^Chambre$/).last().boundingBox(); await t.taper(b.x + b.width / 2, b.y + b.height / 2, 1200); }, ['barre']]],
  ],
  norme: [
    ['393 se-gros sombre', 'juste', { exemple: true, elec: true }, ['2D', 1200, UNE(false), ['plan-0'], dessiner(BOUCLIER(0)), ['plan-1'], CONTROLE, ['feuille-0'], async (t) => { const [n, m] = (await t.lire()).match(/B À corriger · (\d+)/) || []; console.log('manques', n, m); await dessiner(`const N = '${m || '?'}'; const rouge = getComputedStyle([...document.querySelectorAll('[data-testid="jauge-controle"] *')].filter((e) => e.textContent.trim() === N).pop() || document.body).color; const ROUGES = ['rgb(229, 72, 77)', 'rgb(240, 87, 92)', rouge]; const B = '#1F5BFF';
      const ici = [...document.querySelectorAll('body *')].filter((e) => !e.closest('[data-testid="compte-alertes"]') && !/^Contrôle/.test(e.getAttribute('aria-label') || ''));
      for (const e of ici) { const c = getComputedStyle(e); if (ROUGES.includes(c.color)) e.style.color = B; const f = c.backgroundColor; if (ROUGES.includes(f)) e.style.backgroundColor = B; else if (/^rgba\\((229, 72, 77|240, 87, 92)/.test(f)) e.style.backgroundColor = '#E8EEFF';
        for (const a of ['fill', 'stroke']) if (/^#(E5484D|F0575C)$/i.test(e.getAttribute(a) || '')) e.setAttribute(a, B);
        for (const k of e.childNodes) if (k.nodeType === 3) { k.textContent = k.textContent.replace(/^(\\d+) à corriger$/, '$1 à compléter').replace(/^À corriger$/, 'À compléter'); } }`)(t); }, ['feuille-1']]],
    ['393', 'faux', { exemple: true, elec: true }, ['2D', 1200, UNE(true), ['plan-0'], dessiner(BOUCLIER(1)), ['plan-1'], CONTROLE, ['feuille-0']]],
    ['393', 'mur', { exemple: true, elec: true }, ['2D', 1200, UNE(false), 'Édition', 1200, MUR, 'Élec', 1800, ['1-prise'], async (t) => { await t.page.evaluate(() => window.essai.scan.setState({ fixtures: [] })); await t.attendre(900); }, ['0-prise']]],
    ['393', 'plans', { scan: 't2', elec: true }, [...SCAN, 'Retour', 2500, async (t) => { await t.page.evaluate(() => { const s = window.essai.scan; s.setState({ saves: s.getState().saves.map((x) => ({ ...x, fixtures: [{ id: 'p1', kind: 'prise', wallId: x.walls.find((w) => w.type === 'wall').id, along: 1, height: 0.3, side: 1 }] })) }); }); }, 'Mes plans', 1500, ['0'], async (t) => { await t.page.evaluate(() => document.querySelectorAll('svg *').forEach((l) => { for (const a of ['stroke', 'fill']) if (/8E1B1B/i.test(l.getAttribute(a) || '')) l.setAttribute(a, '#0B0D12'); })); }, ['1']]],
  ],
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
LOTS.doute.push(...LOTS.meuble.filter((x) => /fleche/.test(x[1])), ...LOTS.geste.filter((x) => x[1] === 'tourne'));
let enPlace = '';
(async () => { for (const [reglages, nom, { sansPro, proto = '', ...o }, pas] of LOTS[quoi]) for (const r of reglages.split(' ')) {
  if (proto !== enPlace) { poser(proto); enPlace = proto; }
  const t = await ouvrir({ sortie, nettete: 2, pro: !sansPro, ...G[r], ...o }); let ou = '';
  const photo = async (n) => { const f = quoi === 'lire' ? n : `${nom}-${r}-${n}`; await t.page.screenshot({ path: `${sortie}/${f}.png` }); console.log(`\n== ${f}\n${await t.lire()}`); };
  t.photographier = photo;
  try { for (const p of pas) { ou = String(p).slice(0, 60); await (Array.isArray(p) ? photo(p[0]) : typeof p === 'number' ? t.attendre(p) : typeof p === 'function' ? p(t) : t.toucher(p, 500)); } }
  catch (e) { console.log(`\n== RATÉ ${nom} ${r} à « ${ou} » : ${String(e).split('\n')[0]}`); await photo('rate-' + nom).catch(() => {}); }
  await t.fermer().catch(() => {});
} })();
