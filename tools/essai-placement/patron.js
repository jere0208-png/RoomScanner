// ESSAI SEULEMENT, jamais fusionné : une pièce par image, sans bandeau, après « Normes auto ».
const { ouvrir } = require('../essai-web/iphone');
const fs = require('fs');
const [, , sortie, theme, t0, plans] = process.argv;
const [width, height] = t0.split('x').map(Number);
// Le point fixe du pincement est calculé pour amener la pièce au milieu de l'écran.
const VUES = [['04', 'studio'], ['05', 'chambre', 137, 494, 60, 156], ['05', 'salle-d-eau', 299, 462, 60, 150], ['05', 'sigles-de-pres', 286, 459, 50, 160], ['lampes', 'deux-groupes', 137, 494, 60, 156], ['lampes', 'deux-groupes-sejour', 200, 400, 60, 130]];
(async () => {
  const tous = [...JSON.parse(fs.readFileSync(plans, 'utf8')), ...JSON.parse(fs.readFileSync('lampes.json', 'utf8'))];
  for (const [no, nom, x, y, de, a] of VUES) {
    const { plan } = tous.find((q) => q.nom.startsWith(no));
    const t = await ouvrir({ sortie: `${sortie}/patron-${nom}`, taille: { width, height }, theme, nettete: 3, exemple: true, elec: true, pro: true });
    await t.page.evaluate((p) => { window.essai.scan.setState({ walls: p.walls, openings: p.openings, rooms: p.rooms, objects: p.objects, fixtures: p.fixtures, ceiling: p.ceiling || [], notes: [], mesures: [], photos: [], reperes: undefined, scanName: 'Essai' }); }, plan);
    await t.attendre(800); await t.toucher('2D', 1800);
    await t.toucher('Options du plan', 1200); await t.toucher('Normes auto', 1000); await t.photo('pose');
    await t.attendre(5000);
    await t.page.evaluate(() => window.essai.astuce.setState({ courante: null, file: [] })); await t.attendre(700);
    if (x) { await t.pincer(x, y, de, a); await t.attendre(1000); }
    await t.photo(nom); await t.fermer();
  }
})();
