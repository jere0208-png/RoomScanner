// ESSAI SEULEMENT, jamais fusionné : la fiche du mur en grand, pour les lecteurs et la planche.
const { ouvrir } = require('../essai-web/iphone');
const [sortie, nom] = process.argv.slice(2);
(async () => { for (const width of [393, 375]) {
  const t = await ouvrir({ sortie, taille: { width, height: width === 393 ? 852 : 667 }, nettete: 2, exemple: true, pro: true });
  for (const p of ['2D', 'Édition']) await t.toucher(p, 1200);
  const mot = async (n) => { const b = await t.page.getByText(n).last().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const [ox, oy] = await mot(/^(Chambre|Ch\.)( ·|$)/), un = (await mot(/^(Salle d’eau|SdE)( ·|$)/))[1] - oy;
  for (const [dx, dy] of [[0, 0], [0, -0.06], [0, 0.06], [-0.08, 0], [0.08, 0], [0, -0.14], [0, 0.14]]) { await t.taper(ox + (0.26 + dx) * un, oy + (0.72 + dy) * un, 900); if (/Retirer le mur/.test(await t.lire())) break; }
  await t.page.screenshot({ path: `${sortie}/${nom}-${width}.png` }); console.log(`== ${nom}-${width}\n${await t.lire()}`);
  if (nom === 'actuel' && width === 393) { await t.toucher('Bouger', 1200); await t.page.screenshot({ path: `${sortie}/bouger-menu.png` }); }
  await t.fermer().catch(() => {});
} })();
