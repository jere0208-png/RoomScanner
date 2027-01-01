// ESSAI SEULEMENT, jamais fusionné : un scan simulé, puis « Normes auto » par les vrais boutons.
const { ouvrir } = require('../essai-web/iphone');
const [, , sortie, theme, t0] = process.argv;
const [width, height] = t0.split('x').map(Number);
(async () => {
  for (const scan of ['cuisine', 'bains', 't2']) {
    const t = await ouvrir({ sortie: `${sortie}/releve-${scan}`, taille: { width, height }, theme, nettete: 3, scan, elec: true, pro: true });
    try {
      await t.scanner(); await t.toucher('Continuer avec ce plan', 1500); await t.toucher('2D', 1500);
      console.log(scan, 'avant', await t.etat('scan', (s) => s.fixtures.length));
      await t.toucher('Options du plan', 1200); await t.toucher('Normes auto', 1000); await t.photo('pose');
      console.log((await t.lire()).split('\n').filter((l) => !/^B /.test(l)).join(' / '));
      await t.attendre(5000); await t.page.evaluate(() => window.essai.astuce.setState({ courante: null, file: [] })); await t.attendre(700);
      await t.photo('plan');
      const l = await t.etat('scan', (s) => s.fixtures.map((f) => [f.id, f.usage || '', f.along.toFixed(2)].join(' ')));
      console.log(scan, l.length, new Set(l.map((x) => x.split(' ')[0])).size, l.join(' | '));
    } catch (e) { console.log('ESSAI RATE', scan, String(e), await t.lire()); await t.photo('rate'); }
    await t.fermer();
  }
})();
