// ESSAI SEULEMENT, jamais fusionné : chaque export, tel que le reçoit le destinataire, pour quatre logements inventés.
const { ouvrir } = require('../essai-web/iphone'); const fs = require('fs'); const path = require('path');
const [, , sortie, plan, mode] = process.argv; const elec = mode === 'elec';
const NOMS = { exemple: null, studio: 'Studio rue des Lilas', maison: 'Maison à étage', trente: 'Résidence de trente pièces' };
// L'exemple, chargé : la proposition d'éclairage la plus fournie de chaque pièce, volets, thermostats, notes, mesure, nord.
const CHARGER = () => {
  const E = window.essai, g = () => E.scan.getState(), dits = [];
  g().renameCurrent('Appartement chargé'); E.scan.setState({ screen: 'result' });
  for (const r of g().rooms) {
    const st = g(); const parts = E.roomParts(st.walls, st.rooms);
    const plan = { walls: st.walls, openings: st.openings, rooms: st.rooms, parts, objects: st.objects, fixtures: st.fixtures, ceiling: st.ceiling, trame: E.planFrameAngle(st.walls) };
    const piece = E.aEclairer.lirePieceAEclairer(plan, r.id); if (!piece) { dits.push(r.name + ' ?'); continue; }
    const p = E.proposerEclairage(piece, {}).sort((a, b) => b.points.length - a.points.length)[0]; if (!p) { dits.push(r.name + ' sans idée'); continue; }
    g().poserEclairage(E.aEclairer.poseDeLaProposition(plan, r.id, p)); dits.push(r.name + ' : ' + p.nom + ' ' + p.points.length);
  }
  for (const o of g().openings.filter((o) => o.type === 'window')) { try { g().setVolet([o.id], 'roulant'); } catch (e) { dits.push('volet ' + e); } }
  g().setNorth(35); const c = g().ceiling[0]?.at ?? { x: 0, z: 0 };
  g().addNote('Prévoir une trappe', { x: c.x + 0.6, z: c.z + 0.6 }); g().addMesure({ x: c.x - 1, z: c.z }, { x: c.x + 1, z: c.z });
  return dits.join(' | ');
};
(async () => {
  const dossier = path.join(sortie, `${plan}-${mode}`); fs.mkdirSync(dossier, { recursive: true });
  const t = await ouvrir({ sortie: path.join(dossier, 'ecrans'), exemple: plan === 'exemple' || plan === 'charge', pro: true, elec, nettete: 3, scan: ['maison', 'exemple', 'charge'].includes(plan) ? 't2' : plan });
  const p = t.page; let photoNom = 'image';
  await p.exposeFunction('__saisir', async (r) => { await p.screenshot({ path: path.join(dossier, `${photoNom}.png`), clip: r }); });
  let rate = 0;
  const pas = async (nom, f) => { const t0 = Date.now(); try { await f(); console.log(`== ${plan}-${mode} ${nom} ${Date.now() - t0} ms`); } catch (e) { rate++; console.log(`== ${plan}-${mode} ${nom} RATÉ ${String(e).split('\n')[0]}`); await t.photo('rate-' + nom).catch(() => {}); console.log((await t.lire().catch(() => '')).slice(0, 4000)); } };
  try {
    if (plan === 'charge') await pas('chargement', async () => { console.log(await p.evaluate(CHARGER)); await t.attendre(1500); });
    else if (plan !== 'exemple') await pas('relevé', async () => {
      await p.evaluate(async ({ plan, nom }) => {
        const S = window.essai.scan, N = window.essai.natifs.RoomScanModule;
        const lire = async (cas) => { window.essai.prochain = cas; await N.startRoomScan(); return N.stopRoomScan(); };
        S.getState().reset(); S.getState().finalize(await lire(plan === 'maison' ? 't2' : plan));
        if (plan === 'maison') {
          // Des identifiants à lui, comme un second scan.
          const r = JSON.parse(JSON.stringify(await lire('studio')).replace(/([ABC])0000000/g, '$11000000'));
          S.getState().finalizeEtage(r, 1); S.getState().allerAuNiveau(0);
        }
        S.getState().renameCurrent(nom); S.setState({ screen: 'result' });
      }, { plan, nom: NOMS[plan] }); await t.attendre(1500);
    });
    if (elec && plan !== 'exemple' && plan !== 'charge') await pas('appareils', async () => { await p.evaluate(() => {
      const S = window.essai.scan; const g = () => S.getState(); let tableau = false;
      for (const w of g().walls) { const L = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z); if (L < 1.2) continue;
        if (!tableau) { g().addFixture('tableau', w.id, 0.4); tableau = true; } g().addFixture('prise', w.id, L * 0.3); if (L > 2) g().addFixture('prise2', w.id, L * 0.8); }
    }); await t.attendre(800); });
    await p.evaluate(() => window.essai.scan.getState().setClientInfo('Mme Durand', '12 rue des Lilas, 69003 Lyon'));
    const niveaux = plan === 'maison' ? [0, 1] : [0];
    const partis = () => p.evaluate(() => window.essai.sorties.length);
    const ouvrirFeuille = async () => { await t.toucher('Exporter ou imprimer', 900); if (!elec) await t.toucher('Autres formats', 500).catch(() => {}); };
    await t.photo('plan');
    for (const n of niveaux) {
      if (plan === 'maison') { await p.evaluate((n) => window.essai.scan.getState().allerAuNiveau(n), n); await t.attendre(900); }
      for (const quoi of ['Plan DXF', elec ? 'Métré CSV' : 'Tableau des surfaces', ...(n === 0 ? ['Modèle 3D'] : []), ...(elec && n === 0 ? ['Liste du matériel'] : []), 'Image du plan'])
        await pas(`${quoi} ${n}`, async () => { photoNom = `image-niveau-${n}`; const avant = await partis(); await ouvrirFeuille(); if (quoi === 'Plan DXF' && n === 0) await t.photo('feuille'); await t.toucher(quoi, 600); for (let i = 0; i < 60 && (await partis()) === avant; i++) await t.attendre(500); if ((await partis()) === avant) throw new Error('rien n’est parti'); await t.attendre(400); });
    }
    if (plan === 'maison') await p.evaluate(() => window.essai.scan.getState().allerAuNiveau(0));
    await pas('Image de la 3D', async () => { photoNom = 'image-3d'; await p.evaluate(() => 0); await t.toucher('3D', 3500); const avant = await partis(); await ouvrirFeuille(); await t.toucher('Image du plan', 600); for (let i = 0; i < 60 && (await partis()) === avant; i++) await t.attendre(500); await t.attendre(400); await t.toucher('2D', 1500); });
    await pas('PDF', async () => { const avant = await partis(); await ouvrirFeuille(); await t.toucher('Plan PDF', 3000); for (let i = 0; i < 8; i++) await t.attendre(1000); await t.photo('ecran-export'); await t.toucher('Exporter le PDF', 1000); for (let i = 0; i < 240 && (await partis()) === avant; i++) await t.attendre(500); if ((await partis()) === avant) throw new Error('rien n’est parti'); });
    console.log((await t.fichiers(dossier)).join('\n'));
  } finally { await t.fermer(); }
  process.exitCode = rate ? 1 : 0;
})();
