// ESSAI SEULEMENT, jamais fusionné : les écrans du lot « restes », à 375×667, relus un par un.
const { ouvrir } = require('../essai-web/iphone'); const { mesurer } = require('../essai-web/controle-design'); const { commeIphone } = require('../essai-web/comme-iphone');
const sortie = process.argv[2]; const taille = { width: 375, height: 667 };
const viser = async (t, [x, y], voir) => {
  const mot = async (n) => { const b = await t.page.getByText(n).last().boundingBox({ timeout: 4000 }); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const [ox, oy] = await mot(/^(Chambre|Ch\.)( ·|$)/), un = (await mot(/^(Salle d’eau|SdE)( ·|$)/))[1] - oy;
  for (const [dx, dy] of [[0, 0], [0, -0.06], [0, 0.06], [-0.08, 0], [0.08, 0], [0, -0.14], [0, 0.14]]) { await t.taper(ox + (x + dx) * un, oy + (y + dy) * un, 900); if (voir.test(await t.lire())) return; }
  throw new Error('rien ne répond à ' + voir);
};
const edition = async (t) => { await t.toucher('2D'); await t.toucher('Édition', 900); };
const mur = async (t) => { await edition(t); await viser(t, [0.26, 0.72], /Retirer le mur/); };
const piece = async (t) => { await edition(t); await viser(t, [0.03, 0.02], /Renommer la pièce/); };
const present = async (t, nom) => (await t.page.getByLabel(nom, { exact: true }).count()) + (await t.page.getByText(nom, { exact: true }).count());
/** Tirer un en-tête par son titre, et dire si la feuille est partie. */
const tirer = async (t, nom) => { const b = await t.page.locator('[data-testid="entete-feuille"]').last().boundingBox(); await t.glisser(b.x + 60, b.y + b.height / 2, b.x + 60, Math.min(660, b.y + 380), 300); await t.attendre(700);
  console.log(`   en-tête tiré « ${nom} » : ${(await t.page.locator('[data-testid="entete-feuille"]').count()) ? 'RESTE' : 'fermée'}`); };
const ECRANS = {
  meuble: { o: { exemple: true }, f: async (t, p) => { await edition(t); await viser(t, [-1.2, 0.37], /Retirer le meuble/); await p('meuble'); await t.toucher('Mesures du meuble', 1200); await p('meuble-carte'); } },
  accueil: { o: { scan: 'exemple' }, f: async (t, p) => { await t.scanner(); await p('fin'); await t.page.evaluate(() => window.essai.scan.getState().setScreen('home')); await t.attendre(1500); await p('accueil');
    await t.page.evaluate(() => { for (const e of document.querySelectorAll('#app *')) if (/auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = 9999; }); await t.attendre(300); await p('accueil-bas'); } },
  piece: { o: { exemple: true }, f: async (t, p) => { await piece(t); await p('piece'); await t.toucher('Couper la pièce', 1200); await p('couper');
    await tirer(t, 'Couper la pièce').catch((e) => console.log('   ' + String(e).split('\n')[0])); } },
  nom: { o: { exemple: true }, f: async (t, p) => { await piece(t); await t.toucher('Renommer', 1200); await p('nom-de-piece'); await tirer(t, 'Nom de la pièce'); } },
  murT: { o: { exemple: true }, f: async (t, p) => { await mur(t); await p('mur'); await t.toucher('Cloison en T', 1200); await p('fantomes');
    const b = await t.page.locator('line[stroke-opacity="0.28"]').first().boundingBox(); await t.taper(b.x + b.width / 2, b.y + b.height / 2, 1300); await p('nouveau-mur-T'); await t.page.evaluate(() => document.activeElement.blur()); await t.attendre(900); await p('nouveau-mur-sans-clavier'); } },
  peindre: { o: { exemple: true }, f: async (t, p) => { await mur(t); await t.toucher('Peindre', 1300); await p('peindre-menu'); if (await t.page.getByText(/^Côté /).count()) await t.toucher(await t.page.getByText(/^Côté /).first().innerText(), 1300); await p('peindre'); await tirer(t, 'Peindre'); } },
  photo: { o: { exemple: true }, f: async (t, p) => { await mur(t); await t.page.evaluate(() => { const s = window.essai.scan; s.setState({ photos: s.getState().walls.map((w) => ({ id: 'ph-' + w.id, wallId: w.id, along: 1, path: '/docs/x.jpg', at: 1 })) }); }); await t.attendre(500); await t.toucher('Photo', 1300); await p('photo'); } },
  visite: { o: { exemple: true }, f: async (t, p) => { await t.page.evaluate(() => { const s = window.essai.scan, w = s.getState().walls; s.setState({ walls: w.map((x, i) => (i === 0 ? { ...x, nature: 'gardecorps' } : x)) }); }); await t.toucher('Visiter', 4000); await p('visite');
    const c = await t.page.locator('[data-testid="pieces-de-la-visite"]').boundingBox(); await t.page.locator('[data-testid="pieces-de-la-visite"]').evaluate((e) => { e.scrollTop = 22; }); await t.attendre(400); await p('visite-defilee'); console.log('   colonne ' + JSON.stringify(c)); } },
  spot: { o: { exemple: true, elec: true }, f: async (t, p) => { await edition(t); await p('elec'); await t.toucher('Appareil', 1200); await p('elec-appareil'); await t.toucher('Fermer', 900); await t.toucher('Plafond', 1200); await t.toucher('Point lumineux DCL', 1200); await p('spot'); } },
  scan: { o: { scan: 'plein' }, f: async (t, p) => { await t.toucher('Commencer le scan', 1500); for (let i = 0; i < 5; i++) { await t.attendre(400); await p('scan-' + i); } } },
  aide: { o: {}, f: async (t, p) => { await t.toucher('Mon compte', 1200); await p('compte'); const n = (await present(t, 'Aide')) ? 'Aide' : 'Poser une question'; await t.toucher(n, 1200); await p('aide'); await tirer(t, n); } },
};
const REGLAGES = process.argv[3].split(',').map((x) => { const [g, th] = x.split(':'); return { gros: +g, theme: th }; });
const seuls = process.argv[4] && process.argv[4].split(',');
(async () => {
  let rates = 0;
  for (const r of REGLAGES) for (const [nom, e] of Object.entries(ECRANS)) {
    if (seuls && !seuls.includes(nom)) continue;
    const cle = `${r.gros}-${r.theme}`; let t; let dernier;
    for (let essai = 0; essai < 2; essai++) {
      try {
        t = await ouvrir({ sortie: `${sortie}/${cle}`, taille, ...r, nettete: 2, ...e.o });
        await e.f(t, async (n) => { await t.photo(n); console.log(`\n== ${cle} ${n}`); for (const f of new Set([...(await t.page.evaluate(mesurer)), ...(await commeIphone(t.page))])) console.log('   ' + f); if (/^(couper|nouveau-mur|nouveau|meuble|photo|elec|spot)/.test(n)) console.log((await t.lire()).split('\n').map((l) => '      ' + l).join('\n')); });
        dernier = null; break;
      } catch (x) { dernier = String(x).split('\n')[0]; if (t) { await t.photo('rate-' + nom).catch(() => {}); if (essai) console.log((await t.lire().catch(() => ''))); } } finally { if (t) await t.fermer().catch(() => {}); t = null; }
    }
    if (dernier) { rates++; console.log(`\n== ${cle} ${nom} RATÉ : ${dernier}`); }
  }
  console.log(`\n${rates} raté(s)`);
})();
