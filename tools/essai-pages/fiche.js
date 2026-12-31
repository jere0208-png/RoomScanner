// ESSAI SEULEMENT, jamais fusionné : la fiche part avec ce qu'elle décrit, vu par les vrais boutons.
const { ouvrir } = require('../essai-web/iphone');
const [sortie, nom] = process.argv.slice(2);
(async () => { for (const width of [393, 375]) {
  const t = await ouvrir({ sortie, taille: { width, height: width === 393 ? 852 : 667 }, nettete: 2, exemple: true, pro: true });
  const photo = async (n) => { await t.page.screenshot({ path: `${sortie}/${nom}-${width}-${n}.png` }); console.log(`== ${nom}-${width}-${n}\n${await t.lire()}`); };
  for (const p of ['2D', 'Édition']) await t.toucher(p, 1200);
  const mot = async (n) => { const b = await t.page.getByText(n).last().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const [ox, oy] = await mot(/^(Chambre|Ch\.)( ·|$)/), un = (await mot(/^(Salle d’eau|SdE)( ·|$)/))[1] - oy;
  for (const [dx, dy] of [[0, 0], [0, -0.06], [0, 0.06], [-0.08, 0], [0.08, 0], [0, -0.14], [0, 0.14]]) { await t.taper(ox + (0.26 + dx) * un, oy + (0.72 + dy) * un, 900); if (/Retirer le mur/.test(await t.lire())) break; }
  await photo('1-choisi');
  await t.toucher('Retirer le mur', 0); await photo('2-aussitot');
  await t.attendre(250); await photo('3-un-quart');
  await t.attendre(1200); await photo('4-pose');
  await t.toucher('Annuler', 1200); await photo('5-annule');
  // Une note posée, choisie, puis « Annuler » : elle part, sa fiche aussi.
  await t.page.evaluate(() => { const s = window.essai.scan.getState(); const w = s.rooms.find((r) => /Séjour|Salon/.test(r.name)); const m = s.walls.filter((x) => w.wallIds.includes(x.id)).flatMap((x) => [x.a, x.b]); const moy = (k) => (Math.min(...m.map((q) => q[k])) + Math.max(...m.map((q) => q[k]))) / 2; s.addNote('Colonne', { x: moy('x'), z: moy('z') + 0.9 }); });
  await t.attendre(700);
  const [nx, ny] = await mot(/^Colonne$/); await t.taper(nx, ny, 1000); await photo('6-note');
  await t.toucher('Annuler', 1200); await photo('7-note-annulee');
  await t.fermer().catch(() => {});
} })().catch((e) => { console.log('ARRET', e.message); process.exitCode = 1; });
