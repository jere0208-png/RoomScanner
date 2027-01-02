/**
 * LES VIGNETTES DES LOGEMENTS TOUT PRÊTS (« Dessiner ») — la maquette de chacun,
 * telle que l'app la montre, sans son fond, toutes à la même échelle.
 *
 *   node tools/essai-web/vignettes-logements.js
 *
 * À relancer quand `src/data/logements.ts` ou `exemple.ts` change : les épreuves `logements` et `exempledepuisdessiner` comparent
 * l'empreinte rangée ici à celle des logements.
 */
const { execFileSync } = require('child_process');
const { createHash } = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { ouvrir } = require('./iphone');

const SORTIE = path.join(__dirname, '../../src/assets/logements');
const PYTHON = `
import sys, json
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
src, dst, large = sys.argv[1], sys.argv[2], int(sys.argv[3])
im = Image.open(src).convert('RGB').crop((0, 420, 1170, 2050))
fond = im.getpixel((5, 5))
marque = (255, 0, 255)
vu = im.copy()
for p in [(5, 5), (im.width - 6, 5), (5, im.height - 6), (im.width - 6, im.height - 6)]:
    if vu.getpixel(p) != marque: ImageDraw.floodfill(vu, p, marque, thresh=26)
a = np.asarray(vu).astype(int)
plein = ~((a == marque).all(axis=2))
m = Image.fromarray((plein * 255).astype('uint8')).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
im.putalpha(m)
im = im.crop(m.point(lambda v: 255 if v > 40 else 0).getbbox())
for k, nom in ((1, ''), (2, '@2x'), (3, '@3x')):
    w = large * k
    im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).quantize(200, method=Image.Quantize.FASTOCTREE).save(dst + nom + '.png', optimize=True)
`;
const TUILES = [
  ['studio', /^Studio/, 6.1, 5],
  ['t2', /^T2/, 8, 6],
  ['t3', /^T3/, 10.2, 6.6],
  ['exemple', /^Appartement exemple/, 8, 6],
];
// La largeur d'un logement vu de trois quarts, comme la maquette s'ouvre : toutes à la même échelle.
const vuDeBiais = (l, p) => l * 0.84 + p * 0.54;
const LARGEUR = 62;

(async () => {
  fs.mkdirSync(SORTIE, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vignettes-'));
  const empreintes = {};
  for (const theme of ['light', 'dark']) {
    const t = await ouvrir({ sortie: path.join(tmp, theme), vierge: true, theme, nettete: 3 });
    try {
      await t.toucher('Essayer sans compte');
      await t.toucher('Mesurer et meubler');
      for (const [cle, nom, l, p] of TUILES) {
        await t.toucher('Dessiner', 1500);
        await t.page.getByLabel(nom).first().click();
        await t.attendre(8000);
        await t.photo(cle);
        const plan = await t.etat('scan', (s) => JSON.stringify([s.walls, s.openings, s.objects]));
        empreintes[cle] = createHash('sha1').update(plan).digest('hex').slice(0, 12);
        const photo = fs.readdirSync(path.join(tmp, theme)).find((f) => f.endsWith(`-${cle}.png`));
        execFileSync('python3', ['-c', PYTHON, path.join(tmp, theme, photo), path.join(SORTIE, `${cle}-${theme === 'dark' ? 'sombre' : 'clair'}`), String(Math.round((LARGEUR * vuDeBiais(l, p)) / vuDeBiais(10.2, 6.6)))]);
        await t.toucher('Retour', 1200);
      }
    } finally {
      await t.fermer();
    }
  }
  fs.writeFileSync(path.join(SORTIE, 'empreintes.json'), `${JSON.stringify(empreintes, null, 2)}\n`);
  fs.rmSync(tmp, { recursive: true, force: true });
})();
