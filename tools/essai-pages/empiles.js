// ESSAI SEULEMENT, jamais fusionné : des meubles l'un sur l'autre, dans une cuisine inventée.
const { ouvrir } = require('../essai-web/iphone');
const sortie = process.argv[2];
const G = { '393': { taille: { width: 393, height: 852 } }, '375': { taille: { width: 375, height: 812 } }, se: { taille: { width: 375, height: 667 } }, 'se-gros': { taille: { width: 375, height: 667 }, gros: 2 }, sombre: { taille: { width: 393, height: 852 }, theme: 'dark' }, lu: { taille: { width: 393, height: 852 }, lecteur: true } };
const CUISINE = async (t, scene) => {
  await t.page.evaluate((scene) => {
    const s = window.essai.scan, g = s.getState;
    g().commencerAuClavier(); g().arreterPiece(g().addRoomLibre(3.6, 2.7, 'Cuisine', { auNu: true }));
    const W = g().walls, r = g().rooms[0].id, X = W.flatMap((w) => [w.a.x, w.b.x]), Z = W.flatMap((w) => [w.a.z, w.b.z]), x0 = Math.min(...X), z0 = Math.min(...Z), z1 = Math.max(...Z), sol = Math.min(...W.map((w) => w.yCenter - w.height / 2));
    const m = (id, category, x, width, depth, height, base = 0, sud = false) => ({ id, category, width, depth, height, roomId: r, transform: [sud ? 1 : -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, sud ? 1 : -1, 0, x0 + x, sol + base + height / 2, sud ? z1 - depth / 2 - 0.08 : z0 + depth / 2 + 0.08, 1] });
    const autour = [m('linge', 'washerDryer', 0.83, 0.6, 0.62, 0.85), m('frigo', 'refrigerator', 3.1, 0.62, 0.66, 1.9)];
    const deux = [m('haut', 'storage', 1.6, 1.1, 0.36, 0.72, 1.45), m('bas', 'storage', 1.9, 1.5, 0.6, 0.9)];
    const CHAMBRE = [m('lit', 'bed', 1.8, 1.4, 2, 0.5), { ...m('c1', 'storage', 0.87, 0.45, 0.4, 0.55), modele: 'chevet' }, { ...m('c2', 'storage', 2.73, 0.45, 0.4, 0.55), modele: 'chevet' }];
    if (/chevets|coince/.test(scene)) g().setRoomName(r, 'Chambre');
    s.setState({ screen: 'result', objects: {
      deux: [...deux, ...autour],
      trois: [...deux, ...autour, m('four', 'oven', 1.6, 0.5, 0.4, 0.3, 0.9)],
      chevets: CHAMBRE, coince: [...CHAMBRE, m('arm1', 'storage', 0.37, 0.56, 0.5, 1.9), m('arm2', 'storage', 3.23, 0.56, 0.5, 1.9)],
      sud: [m('haut', 'storage', 1.6, 1.1, 0.36, 0.72, 1.45, true), m('bas', 'storage', 1.9, 1.5, 0.6, 0.9, 0, true), ...autour],
      pareils: [m('haut', 'storage', 1.9, 1.5, 0.6, 0.9), m('bas', 'storage', 1.9, 1.5, 0.6, 0.9), ...autour],
      voisins: [m('haut', 'storage', 1.55, 0.8, 0.36, 0.72, 1.45), m('bas', 'storage', 2.05, 0.8, 0.36, 0.72, 1.45), ...autour],
    }[scene] });
  }, scene);
  await t.attendre(6500); await t.toucher('Édition', 1200);
};
const ou = (t, id, fx, fy) => t.page.evaluate(([id, fx, fy]) => { const r = document.querySelector(`[data-testid="meuble-${id}"]`).getBoundingClientRect(); return [r.x + r.width * fx, r.y + r.height * fy]; }, [id, fx, fy]);
const milieu = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const doigt = async (t) => { const c = await t.page.context().newCDPSession(t.page); return (type, p) => c.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1], id: 0 }] : [] }); };
const mesures = async (t, r) => { if (r === 'se-gros') await t.toucher('Voir les autres gestes', 900); await t.appuiLong(...(await milieu(t.page.getByLabel('Mesures du meuble'))), 150); await t.attendre(1300); };
const TOUT = [];
const scene = (nom, tailles, suite) => { for (const r of tailles) TOUT.push([nom, r, suite]); };
scene('deux', ['393', '375', 'se', 'se-gros', 'sombre'], async (t, r, photo) => {
  await CUISINE(t, 'deux'); await photo('1-plan');
  await t.taper(...(await ou(t, 'haut', 0.5, 0.6)), 1000); await photo('2-quel');
  const d = await doigt(t); const p = await milieu(t.page.getByLabel('Choisir Meuble haut', { exact: true }).last());
  await d('touchStart', p); await t.attendre(600); await photo('3-tenu'); await d('touchEnd'); await t.attendre(1300); await photo('4-choisi');
  await mesures(t, r); await photo('5-mesures'); await t.toucher('Même largeur que le meuble bas', 1300); await photo('6-meme-largeur');
  await t.toucher('Fermer les mesures', 900); await t.toucher('Fermer la sélection', 900).catch(() => {});
  await t.taper(...(await ou(t, 'haut', 0.5, 0.6)), 1000); await t.appuiLong(...(await milieu(t.page.getByLabel('Choisir Meuble bas', { exact: true }).last())), 150); await t.attendre(1300); await photo('7-bas-choisi');
  const de = await ou(t, 'bas', 0.5, 0.5); await d('touchStart', de); for (let i = 1; i <= 12; i++) { await d('touchMove', [de[0], de[1] + i * 7]); await t.attendre(30); } await t.attendre(300); await photo('8-glisse'); await d('touchEnd'); await t.attendre(1500); await photo('9-pose');
});
scene('trois', ['393', 'se-gros', 'sombre'], async (t, r, photo) => {
  await CUISINE(t, 'trois'); await t.taper(...(await ou(t, 'haut', 0.5, 0.6)), 1000); await photo('2-quel');
  await t.appuiLong(...(await milieu(t.page.getByLabel('Choisir Four', { exact: true }).last())), 150); await t.attendre(1300); await photo('4-choisi');
  await mesures(t, r); await t.toucher('Hauteur du meuble', 1300);
  const champ = t.page.locator('input:visible').last(); await champ.fill('0,90'); await champ.press('Enter'); await t.attendre(1300); await photo('6-arrete');
});
scene('chevets', ['393', 'sombre'], async (t, r, photo) => {
  await CUISINE(t, 'chevets'); await t.taper(...(await ou(t, 'lit', 0.5, 0.8)), 1200); await mesures(t, r); await photo('1-avant');
  await t.toucher('Largeur', 1000); const champ = t.page.locator('input:visible').last(); await champ.fill('1,66'); await champ.press('Enter'); await t.attendre(1300); await photo('2-pousses');
  await t.toucher('Annuler', 1500); await photo('3-annule');
});
scene('coince', ['393', 'se-gros', 'sombre', 'lu'], async (t, r, photo) => {
  await CUISINE(t, 'coince'); await t.taper(...(await ou(t, 'lit', 0.5, 0.8)), 1200); await mesures(t, r); await photo('0-avant');
  await t.toucher('Largeur', 1000); const champ = t.page.locator('input:visible').last(); await champ.fill('1,66'); await champ.press('Enter'); await t.attendre(1300); await photo('1-retenu');
  // Le doigt sur la table, le lit encore choisi : elle se glisse du premier coup.
  const d = await doigt(t); const de = await ou(t, 'c1', 0.5, 0.5); const bas = await ou(t, 'lit', 0.5, 1); const dy = bas[1] + 22 - de[1];
  await d('touchStart', de); for (let i = 1; i <= 20; i++) { await d('touchMove', [de[0], de[1] + (i * dy) / 20]); await t.attendre(30); } await t.attendre(300); await photo('2-glisse'); await d('touchEnd'); await t.attendre(1500); await photo('3-pose');
  await t.toucher('Largeur', 1000); const encore = t.page.locator('input:visible').last(); await encore.fill('1,66'); await encore.press('Enter'); await t.attendre(1300); await photo('4-passe');
});
scene('touche', ['393', 'se-gros'], async (t, r, photo) => {
  await CUISINE(t, 'coince'); await t.taper(...(await ou(t, 'lit', 0.5, 0.8)), 1200); await mesures(t, r);
  await t.toucher('Largeur', 1000); const champ = t.page.locator('input:visible').last(); await champ.fill('1,66'); await champ.press('Enter'); await t.attendre(1300);
  await t.taper(...(await ou(t, 'lit', 0.5, 0.8)), 1000); await photo('1-touche');
});
scene('plaque', ['393', 'se-gros', 'sombre'], async (t, r, photo) => {
  await CUISINE(t, 'deux'); await t.toucher('Meuble', 2500); await photo('1-liste');
});
scene('bas', ['393'], async (t, r, photo) => {
  await CUISINE(t, 'deux'); await t.page.evaluate(() => { const s = window.essai.scan; s.setState({ objects: s.getState().objects.filter((o) => o.id !== 'haut') }); }); await t.attendre(500);
  await t.taper(...(await ou(t, 'bas', 0.5, 0.5)), 1200); await photo('1-seul');
});
for (const nom of ['sud', 'pareils', 'voisins']) scene(nom, ['393'], async (t, r, photo) => { await CUISINE(t, nom); await t.taper(...(await ou(t, 'bas', nom === 'voisins' ? 0.1 : 0.4, 0.5)), 1000); await photo('2-quel'); });
// La table et ses chaises : étirée au doigt, annulée, copiée, choisie avec les siennes ; puis face au mur, et les ronds sans mots.
const REPAS = async (t, photo) => {
  await t.page.evaluate(() => {
    const s = window.essai.scan, g = s.getState; g().commencerAuClavier(); g().arreterPiece(g().addRoomLibre(5.2, 5.6, 'Séjour', { auNu: true }));
    const W = g().walls, r = g().rooms[0].id, X = W.flatMap((w) => [w.a.x, w.b.x]), Z = W.flatMap((w) => [w.a.z, w.b.z]), cx = (Math.min(...X) + Math.max(...X)) / 2, z0 = Math.min(...Z), sol = Math.min(...W.map((w) => w.yCenter - w.height / 2));
    const m = (id, modele, category, x, z, width, depth, height, cap = 0, plus = {}) => { const a = (cap * Math.PI) / 180, [c, n] = [Math.cos(a), Math.sin(a)]; return { id, category, ...(modele ? { modele } : {}), width, depth, height, roomId: r, transform: [c, 0, n, 0, 0, 1, 0, 0, -n, 0, c, 0, cx + x, sol + height / 2, z0 + z, 1], ...plus }; };
    s.setState({ screen: 'result', objects: [m('t', 'tableRepas', 'table', 0, 1.9, 1.6, 0.9, 0.75), m('a', 'chaise', 'chair', -0.4, 1.2, 0.45, 0.5, 0.9, 180), m('b', 'chaise', 'chair', 0.4, 1.2, 0.45, 0.5, 0.9, 180), m('c', 'chaise', 'chair', -0.4, 2.6, 0.45, 0.5, 0.9), m('d', 'chaise', 'chair', 0.4, 2.6, 0.45, 0.5, 0.9), m('e', null, 'storage', -1.7, 0.33, 1.2, 0.5, 0.9, 180, { nom: 'Buffet de mamie' }), m('f', null, 'storage', 1.9, 0.38, 1, 0.6, 2, 180)] });
  });
  await t.attendre(6500); if (photo) await photo('0-lecture'); await t.toucher('Édition', 1200);
};
const glisser = async (t, de, dx, dy, photo, nom) => { const d = await doigt(t); await d('touchStart', de); for (let i = 1; i <= 15; i++) { await d('touchMove', [de[0] + (i * dx) / 15, de[1] + (i * dy) / 15]); await t.attendre(30); } await t.attendre(300); await photo(nom); await d('touchEnd'); await t.attendre(1300); };
scene('repas', ['393', 'se-gros', 'sombre'], async (t, r, photo) => {
  await REPAS(t); await photo('0-plan'); await t.taper(...(await ou(t, 't', 0.5, 0.5)), 1200); await photo('1-fiche');
  await t.toucher('Dupliquer le meuble', 1500); await photo('2-copie'); await t.toucher('Annuler', 1200); await photo('3-annule');
  await t.taper(...(await ou(t, 't', 0.5, 0.5)), 1200); await mesures(t, r); const p = await milieu(t.page.getByLabel('Étirer le côté droit').last());
  await glisser(t, p, 40, 0, photo, '4-etire'); await photo('5-pose'); await t.toucher('Annuler', 1200); await photo('6-annule');
  await t.toucher('Largeur', 1000); const champ = t.page.locator('input:visible').last(); await champ.fill('0,70'); await champ.press('Enter'); await t.attendre(1300); await photo('7-serree');
});
scene('plusieurs', ['393', 'sombre'], async (t, r, photo) => {
  await REPAS(t); await t.taper(...(await ou(t, 't', 0.5, 0.5)), 1200); await t.toucher('Choisir plusieurs meubles', 1300); await photo('1-choisis');
  await t.taper(...(await ou(t, 'e', 0.5, 0.5)), 1000); await photo('2-avec-le-buffet');
  await t.taper(...(await ou(t, 'e', 0.5, 0.5)), 1000); await glisser(t, await ou(t, 't', 0.5, 0.5), 0, 90, photo, '3-glisse'); await photo('4-pose'); await t.toucher('Annuler', 1000); await photo('5-annule');
});
scene('ronds', ['393', 'sombre'], async (t, r, photo) => {
  await REPAS(t); await photo('1-barre-edition'); await t.taper(...(await ou(t, 'f', 0.5, 0.5)), 1200); await photo('2-fiche'); await mesures(t, r); await photo('3-mesures-meuble');
  const teindre = (v) => t.page.evaluate((v) => { const s = window.essai.scan; s.setState({ objects: s.getState().objects.map((o) => (o.id === 'f' ? { ...o, teinte: v } : o)) }); }, v); await teindre('#3E6B8F'); await t.attendre(600); await photo('3b-teinte'); await teindre(undefined); await t.attendre(500);
  await t.toucher('Fermer les mesures', 900); await t.toucher('Fermer la sélection', 900).catch(() => {});
  await t.page.evaluate(() => 0); const s = await t.page.evaluate(() => { const c = document.querySelector('[data-testid="meuble-f"]').getBoundingClientRect(); const a = document.querySelector('[data-testid="meuble-e"]').getBoundingClientRect(); return [(c.x + a.x + a.width) / 2, Math.min(a.y, c.y) - 3]; });
await t.taper(...s, 1300); await photo('4-mur'); await t.toucher('Fermer la sélection', 900);
  const ouest = await t.page.evaluate(() => { const a = document.querySelector('[data-testid="meuble-e"]').getBoundingClientRect(); return [a.x - 22, a.y + 230]; }); await t.taper(...ouest, 1300); await photo('4v-mur-debout');
});
// La corbeille nomme ce qui part ; la flèche du mur répond à un appui.
scene('retrait', ['393', 'se-gros', 'sombre'], async (t, r, photo) => {
  const fiche = async (id) => { await t.taper(...(await ou(t, id, 0.5, 0.5)), 1200); };
  const retirer = async () => { if (r === 'se-gros') await t.toucher('Voir les autres gestes', 900); await t.toucher('Retirer le meuble', 900); };
  await REPAS(t); await fiche('e'); await retirer(); await photo('1-buffet'); await t.page.getByText('Annuler', { exact: true }).last().click(); await t.attendre(1000); await photo('2-revenu');
  await fiche('t'); await t.toucher('Choisir plusieurs meubles', 1300); await t.toucher('Retirer les meubles choisis', 900); await photo('3-tablee'); await t.toucher('Annuler', 1000);
  const haut = await t.page.evaluate(() => { const c = document.querySelector('[data-testid="meuble-f"]').getBoundingClientRect(); const a = document.querySelector('[data-testid="meuble-e"]').getBoundingClientRect(); return [(c.x + a.x + a.width) / 2, Math.min(a.y, c.y) - 3]; });
  await t.taper(...haut, 1300); await t.taper(...(await milieu(t.page.getByLabel('Tourner le mur').last())), 700); await photo('4-fleche');
  await t.toucher('Retirer le mur', 900); await photo('5-mur-retire');
});
// Les dessins votés, chacun dans sa fiche : meuble, mur et son panneau, porte, note, pièce.
scene('votes', ['393', 'se-gros', 'sombre'], async (t, r, photo) => {
  await REPAS(t, photo); await photo('1-edition'); await t.taper(...(await ou(t, 'f', 0.5, 0.5)), 1200); await photo('2-fiche'); await mesures(t, r); await photo('3-mesures');
  const teindre = async (v) => { await t.page.evaluate((v) => { const s = window.essai.scan; s.setState({ objects: s.getState().objects.map((o) => (o.id === 'f' ? { ...o, teinte: v } : o)) }); }, v); await t.attendre(600); };
  for (const [n, v] of [['bleu', '#3E6B8F'], ['blanc', '#F4F2EE'], ['noir', '#1F2124']]) { await teindre(v); await photo('3-' + n); }
  await t.toucher('Fermer les mesures', 900); await t.toucher('Fermer la sélection', 900).catch(() => {});
  const P = await t.page.evaluate(() => {
    const s = window.essai.scan, g = s.getState(), W = g.walls, zs = W.flatMap((w) => [w.a.z, w.b.z]), x = W.flatMap((w) => [w.a.x, w.b.x]), z1 = Math.max(...zs), cx = (Math.min(...x) + Math.max(...x)) / 2;
    const sud = W.find((w) => Math.abs(w.a.z - z1) < 0.02 && Math.abs(w.b.z - z1) < 0.02), sol = sud.yCenter - sud.height / 2;
    s.setState({ openings: [{ id: 'porte', type: 'door', wallId: sud.id, a: { x: cx - 0.4, z: z1 }, b: { x: cx + 0.43, z: z1 }, height: 2.04, yCenter: sol + 1.02 }], notes: [{ id: 'n', at: { x: cx - 1.6, z: z1 - 1.2 }, text: 'À revoir' }] });
    const c = document.querySelector('[data-testid="meuble-f"]').getBoundingClientRect(), a = document.querySelector('[data-testid="meuble-e"]').getBoundingClientRect(), T = document.querySelector('[data-testid="meuble-t"]').getBoundingClientRect(), k = T.width / 1.6, tx = T.x + T.width / 2, tz = T.y + T.height / 2, z0 = Math.min(...zs);
    const en = (X, Z) => [tx + (X - cx) * k, tz + (Z - z0 - 1.9) * k];
    return { mur: [(c.x + a.x + a.width) / 2, Math.min(a.y, c.y) - 3], porte: en(cx, z1), note: en(cx - 1.6, z1 - 1.2), sol: en(cx + 1.6, z1 - 1.1) };
  }); await t.attendre(800);
  await t.taper(...P.mur, 1300); await photo('4-mur'); if (r === 'se-gros') await t.toucher('Voir les autres gestes', 900); await t.toucher('Bouger', 1200); await photo('5-bouger'); await t.page.keyboard.press('Escape'); await t.taper(30, 120, 900); await t.toucher('Fermer la sélection', 900).catch(() => {});
  const ouverte = async () => /Fermer la sélection/.test(await t.lire());
  for (const [n, pts] of [['6-porte', [[P.porte[0], P.porte[1] - 30], [P.porte[0] - 18, P.porte[1] - 20], [P.porte[0], P.porte[1]]]], ['7-note', [await milieu(t.page.getByText('À revoir').last())]]]) {
    for (const pt of pts) { await t.taper(...pt, 1500); console.log('essai', n, pt, await ouverte()); if (await ouverte()) break; }
    await photo(n); await t.toucher('Voir les autres gestes', 900).catch(() => {}); await photo(n + '-suite'); await t.toucher('Fermer la sélection', 900).catch(() => {});
  }
  await t.taper(...P.sol, 1300); await photo('8-piece'); await t.toucher('Fermer la sélection', 900).catch(() => {}); await t.toucher('Options du plan', 1300); await photo('9-menu');
});
// Le vrai code : les meubles se décident comme à la fin d'un scan.
const decider = (t) => t.page.evaluate(() => { const s = window.essai.scan, g = s.getState(); s.setState({ objects: window.essai.decider(g.objects, g.walls, g.rooms) }); });
const fermer = (t) => async () => { await t.page.keyboard.press('Escape'); await t.attendre(700); if (/^B Fermer \[/m.test(await t.lire())) await t.toucher('Fermer', 900).catch(() => {}); };
scene('dessins', ['393', 'sombre'], async (t, r, photo) => {
  await REPAS(t); await t.toucher('Options du plan', 1300); await photo('44a'); await fermer(t)();
  await t.page.evaluate(() => {
    const s = window.essai.scan, g = s.getState(), W = g.walls, zs = W.flatMap((w) => [w.a.z, w.b.z]), x = W.flatMap((w) => [w.a.x, w.b.x]), z1 = Math.max(...zs), cx = (Math.min(...x) + Math.max(...x)) / 2;
    const sud = W.find((w) => Math.abs(w.a.z - z1) < 0.02 && Math.abs(w.b.z - z1) < 0.02), sol = sud.yCenter - sud.height / 2;
    s.setState({ openings: [{ id: 'porte', type: 'door', wallId: sud.id, a: { x: cx - 0.4, z: z1 }, b: { x: cx + 0.43, z: z1 }, height: 2.04, yCenter: sol + 1.02 }] });
  }); await t.attendre(700);
  const p = await t.page.evaluate(() => { const W = window.essai.scan.getState().walls, zs = W.flatMap((w) => [w.a.z, w.b.z]), T = document.querySelector('[data-testid="meuble-t"]').getBoundingClientRect(), k = T.width / 1.6; return [T.x + T.width / 2, T.y + T.height / 2 + (Math.max(...zs) - Math.min(...zs) - 1.9) * k]; });
  for (const d of [30, 20, 10, 0]) { await t.taper(p[0] - (d === 20 ? 18 : 0), p[1] - d, 1500); if (/Couleur de la porte|Voir les autres gestes/.test(await t.lire())) break; }
  for (let i = 0; i < 3 && !/Couleur de la porte/.test(await t.lire()); i++) await t.toucher('Voir les autres gestes', 900).catch(() => {});
  await t.page.evaluate(() => { const e = [...document.querySelectorAll('[aria-label="Couleur de la porte"]')].pop(); if (e) e.scrollIntoView({ inline: 'center' }); }); await t.attendre(700); await photo('45'); await t.toucher('Fermer la sélection', 900).catch(() => {}); await t.toucher('Terminer', 1200);
  await t.page.evaluate(() => { const s = window.essai.scan, g = s.getState(); const q = g.rooms[0];
    s.setState({ walls: [...g.walls, ...g.walls.map((w) => ({ ...w, id: w.id + '-1', niveau: 1, roomId: 'et1' }))], rooms: [...g.rooms, { ...q, id: 'et1', name: 'Chambre', niveau: 1, wallIds: (q.wallIds || []).map((i) => i + '-1') }] }); g.allerAuNiveau(1); });
  await t.attendre(1500); await t.page.getByRole('tab').last().click({ force: true }); await t.attendre(1300); await photo('44bc'); await t.toucher('Aligner cet étage', 1500); await photo('44b-barre');
});
scene('modifier', ['393', 'sombre'], async (t, r, photo) => {
  await REPAS(t); await t.toucher('Terminer', 1200);
  await t.page.evaluate(() => { const s = window.essai.scan, g = s.getState(); window.essai.usage.setState({ modeElec: true }); const z = Math.max(...g.walls.flatMap((w) => [w.a.z, w.b.z])); const mur = g.walls.find((w) => Math.abs(w.a.z - z) < 0.02 && Math.abs(w.b.z - z) < 0.02);
    s.setState({ showFixtures: true, fixtures: [1, -1].map((side) => ({ id: 'pr' + side, kind: 'prise', wallId: mur.id, along: Math.hypot(mur.b.x - mur.a.x, mur.b.z - mur.a.z) / 2, height: 0.25, side })) }); }); await t.attendre(1500);
  const p = await t.page.evaluate(() => { const T = document.querySelector('[data-testid="meuble-t"]').getBoundingClientRect(), k = T.width / 1.6; return [T.x + T.width / 2, T.y + T.height / 2 + (5.6 - 1.9) * k]; });
  for (const d of [8, 2, 14, -4]) { await t.taper(p[0], p[1] - d, 1300); if (/Ouvre son mur/.test(await t.lire())) break; } await photo('44d');
});
scene('seule', ['393', 'sombre', 'se-gros'], async (t, r, photo) => {
  await REPAS(t);
  await t.page.evaluate(() => { const s = window.essai.scan, O = s.getState().objects, T = O.find((o) => o.id === 't'); const m = (id, dx, dz) => { const q = [...T.transform]; q[12] += dx; q[14] += dz; return { id, category: 'bed', modele: 'lit160', roomId: T.roomId, width: 1.6, depth: 2, height: 0.5, transform: q }; }; s.setState({ objects: [...O.filter((o) => !/^[ef]$/.test(o.id)), m('l1', -1.7, 2.6), m('l2', 1.7, 2.6), m('l3', 0, 2.6), m('l4', -1.75, 0), { ...m('p1', 1.7, -0.75), width: 0.5, depth: 0.45 , category: 'storage', modele: 'chevet' }, { ...m('p2', 1.7, 0.75), width: 0.5, depth: 0.45, category: 'storage', modele: 'chevet' }] }); }); await t.attendre(800);
  await t.taper(...(await ou(t, 't', 0.5, 0.5)), 1200); if (r === 'se-gros') await t.toucher('Dupliquer le meuble', 700).catch(() => {}); else await t.toucher('Dupliquer le meuble', 700); await photo('1-copie');
});
const VIE = async (t, chambre) => {
  await t.page.evaluate((chambre) => {
    const s = window.essai.scan, g = s.getState; g().commencerAuClavier(); g().arreterPiece(g().addRoomLibre(5, 4.6, chambre ? 'Chambre' : 'Séjour', { auNu: true }));
    const W = g().walls, r = g().rooms[0].id, X = W.flatMap((w) => [w.a.x, w.b.x]), Z = W.flatMap((w) => [w.a.z, w.b.z]), cx = (Math.min(...X) + Math.max(...X)) / 2, z0 = Math.min(...Z), sol = Math.min(...W.map((w) => w.yCenter - w.height / 2));
    const m = (id, category, x, z, width, depth, height, cap = 0, base = 0, attributes) => { const a = (cap * Math.PI) / 180, [c, n] = [Math.cos(a), Math.sin(a)]; return { id, category, ...(attributes ? { attributes } : {}), width, depth, height, roomId: r, transform: [c, 0, n, 0, 0, 1, 0, 0, -n, 0, c, 0, cx + x, sol + base + height / 2, z0 + z, 1] }; };
    s.setState({ screen: 'result', objects: chambre
      ? [m('lit', 'bed', 0, 3.45, 1.6, 2, 0.5), m('commode', 'storage', -1.5, 0.35, 1.3, 0.5, 0.85, 180), m('bureau', 'table', 1.3, 0.42, 1.2, 0.6, 0.75, 180), m('siege', 'chair', 1.3, 1, 0.5, 0.5, 0.9), m('doute', 'storage', -2.2, 2, 0.8, 0.45, 0.6, 90)]
      : [m('tv', 'television', 0, 0.3, 1.2, 0.1, 0.7, 180, 0.7), m('meubletv', 'storage', 0, 0.33, 1.6, 0.45, 0.7, 180), m('buffet', 'storage', -2.15, 2.4, 1.5, 0.45, 0.85, 90), m('fauteuil', 'chair', 1.7, 2, 0.8, 0.85, 0.9, 90), m('canape', 'sofa', 0, 3.3, 2.1, 0.9, 0.8), m('doute', 'storage', 2.15, 0.6, 0.9, 0.45, 1.35, -90)] });
  }, chambre); await t.attendre(6500);
};
scene('noms', ['393', 'sombre'], async (t, r, photo) => {
  for (const chambre of [false, true]) {
    const q = chambre ? 'ch' : 'sej', sujet = chambre ? 'commode' : 'buffet';
    await VIE(t, chambre); await decider(t); await t.attendre(600); await photo(`${q}-0-plan`);
    await t.toucher('Décorer', 2500); await t.toucher('Meubles', 900).catch(() => {}); await photo(`${q}-1-liste`); await fermer(t)();
    await t.toucher('Édition', 1200); await t.taper(...(await ou(t, sujet, 0.5, 0.5)), 1300); await photo(`${q}-2-fiche`); await t.toucher('Fermer la sélection', 900).catch(() => {});
    if (!chambre) { await t.taper(...(await ou(t, 'tv', 0.5, 0.5)), 1300); await photo(`${q}-3-quel`); await t.toucher('Fermer le choix', 700).catch(() => t.taper(200, 700, 800)); }
    const murs = await t.page.evaluate(([id, ch]) => { const b = document.querySelector(`[data-testid="meuble-${id}"]`).getBoundingClientRect(); const h = document.querySelector(`[data-testid="meuble-${ch ? 'bureau' : 'meubletv'}"]`).getBoundingClientRect(); return [ch ? null : [b.x - 5, b.y + b.height + 24], [ch ? h.x - 30 : h.x + h.width + 20, h.y - 4]]; }, [sujet, chambre]);
    for (const [i, m] of murs.entries()) if (m) { await t.taper(...m, 1300); await t.toucher('De face', 2200).catch(async () => { await t.toucher('Voir les autres gestes', 900).catch(() => {}); await t.toucher('De face', 2200).catch(() => {}); }); await photo(`${q}-4-face${i}`); await fermer(t)(); await t.toucher('Fermer la sélection', 900).catch(() => {}); }
    if (!chambre) { // La télé partie, la pièce renommée : rien ne change de nom.
      await t.page.evaluate(() => { const s = window.essai.scan, g = s.getState(); s.setState({ objects: g.objects.filter((o) => o.id !== 'tv') }); g.setRoomName(g.rooms[0].id, 'Cuisine'); }); await t.attendre(900);
      await t.taper(...(await ou(t, 'meubletv', 0.5, 0.5)), 1300); await photo(`${q}-6-sans-tele`); await t.toucher('Mesures du meuble', 1300); await t.toucher('Remplacer', 1500).catch(() => {}); await photo(`${q}-7-remplacer`); await fermer(t)(); await t.toucher('Fermer la sélection', 900).catch(() => {});
    }
    await t.toucher('Terminer', 1000).catch(() => {}); await t.toucher('3D', 7000).catch(() => {}); await photo(`${q}-5-3d`); await t.toucher('2D', 3000).catch(() => {});
  }
});
// Un vrai passage : du bouton « Commencer le scan » à la fiche, sur les relevés simulés du réalisme.
for (const cas of ['sejour', 'entree', 'cuisines']) scene('scan-' + cas, ['393'], async (t, r, photo) => {
  await t.scanner(); await t.attendre(3000); for (const mot of ['Continuer', 'Voir mon plan', 'Plus tard']) await t.toucher(mot, 1500).catch(() => {}); await photo('0-plan');
  console.log('DECIDES ' + cas + ' ' + JSON.stringify(await t.page.evaluate(() => window.essai.scan.getState().objects.filter((o) => /storage|table|chair/.test(o.category)).map((o) => [o.category, +o.width.toFixed(2), +o.depth.toFixed(2), +o.height.toFixed(2), o.devine]))));
  await t.toucher('3D', 7000).catch(() => {}); await photo('1-3d');
});
(async () => {
  const VOULU = { dessins: 0, modifier: 0, 'scan-entree': 0, 'scan-sejour': 0 };
  for (const [nom, r, suite] of TOUT.filter(([n, r]) => n in VOULU && (!VOULU[n] || VOULU[n].includes(r)))) {
    const t = await ouvrir({ sortie, nettete: 2, pro: true, ...(nom.startsWith('scan-') ? { scan: nom.slice(5) } : {}), ...G[r] }); let ici = '';
    const photo = async (n) => { ici = n; await t.page.screenshot({ path: `${sortie}/${nom}-${r}-${n}.png` }); console.log(`\n== ${nom}-${r}-${n}\n${await t.lire()}`); };
    try { await suite(t, r, photo); } catch (e) { console.log(`\n== RATÉ ${nom} ${r} après ${ici} : ${String(e).split('\n')[0]}`); await photo('rate').catch(() => {}); }
    await t.fermer().catch(() => {});
  }
})();
