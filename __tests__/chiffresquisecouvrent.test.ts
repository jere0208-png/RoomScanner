/**
 * DEUX CHIFFRES NE SE COUVRENT JAMAIS, même serrés : un meuble haut doublé près du coin,
 * sous le plafond. « 10 cm » passait sous « 40 cm » (essai au banc, 02/01/2027).
 */
import { cotesDuMur, type Cadre } from '../src/geometry/cotesDuMur';
import { distancesDuMur, type FaceDePose, type Pose, type Repere } from '../src/geometry/poserAuMur';
import { ecartEnClair } from '../src/geometry/floorplan';

const LEN = 3.53;
const face: FaceDePose = { mur: 'm', murs: ['m'], A: { x: 0, z: 0 }, ux: 1, uz: 0, nx: 0, nz: 1, len: LEN, plafond: [{ x: 0, h: 2.5 }, { x: LEN, h: 2.5 }] };
const voisin = (p: Pose): Repere => ({ id: 'voisin', nom: 'voisin', genre: 'meuble', x0: p.x - p.w / 2, x1: p.x + p.w / 2, y0: p.y, y1: p.y + p.h, z0: 0, z1: p.d });
const croise = (a: Cadre, b: Cadre) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;

const objets: [string, { w: number; h: number; d: number }][] = [
  ['meuble haut', { w: 0.4, h: 0.7, d: 0.35 }],
  ['cadre', { w: 0.5, h: 0.7, d: 0.03 }],
  ['miroir', { w: 0.8, h: 0.6, d: 0.03 }],
  ['tableau blanc', { w: 1.2, h: 0.9, d: 0.03 }],
];
test.each(objets)('%s et sa copie, partout sur le mur', (_n, c) => {
  const rates: string[] = [];
  let vus = 0;
  for (const [W, H, ech] of [[375, 667, 130], [393, 852, 161], [440, 956, 175]]) for (const grossi of [1, 1.6]) for (const cote of [-1, 1]) {
    for (let y = 0.6; y <= 2.5 - c.h; y += 0.2) for (let x = c.w / 2; x <= LEN - c.w / 2 + 1e-9; x += 0.07) {
      const p: Pose = { ...c, x, y };
      const v = voisin({ ...p, x: x + cote * (c.w + 0.1) });
      if (v.x0 < 0 || v.x1 > LEN) continue;
      const gauche = Math.min(16, Math.max(W - 16 - LEN * ech, W / 2 - x * ech));
      const versLEcran = (q: { x: number; y: number }) => ({ sx: gauche + q.x * ech, sy: 148 + (2.5 - q.y) * ech });
      const h = versLEcran({ x: x - c.w / 2, y: y + c.h });
      const objet = { x: h.sx, y: h.sy, w: c.w * ech, h: c.h * ech };
      const prises = [objet.x, objet.x + objet.w].map((q) => ({ x: q - 12, y: objet.y + objet.h / 2 - 12, w: 24, h: 24 }));
      const cotes = cotesDuMur({ face, pose: p, reperes: [v], distances: distancesDuMur(face, p, [v], { longueur: true }), versLEcran, objet, prises, zone: { x0: 0, x1: W, y0: 111, y1: H - 106 }, ecrire: ecartEnClair, grossi });
      vus++;
      cotes.forEach((a, i) => cotes.slice(i + 1).forEach((b) => { if (croise(a.etiquette, b.etiquette)) rates.push(`${W} g${grossi} x${x.toFixed(2)} y${y.toFixed(1)} ${cote} : ${a.cle} sur ${b.cle}`); }));
      for (const a of cotes) if (croise(a.etiquette, objet)) rates.push(`${W} g${grossi} x${x.toFixed(2)} y${y.toFixed(1)} ${cote} : ${a.cle} sur l’objet`);
    }
  }
  expect(vus).toBeGreaterThan(200);
  expect([rates.length, rates.slice(0, 6)]).toEqual([0, []]);
});
