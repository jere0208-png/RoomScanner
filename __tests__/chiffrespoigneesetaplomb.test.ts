/**
 * AU MUR, LE CHIFFRE NE PREND PAS LA POIGNÉE, ET LE TRAIT DE LA HAUTEUR SE VOIT —
 * superviseur, 02/01/2027 : en gros caractères sur un petit iPhone, « 1,97 m » mordait la
 * poignée droite ; de près au-dessus d'un lit, le trait passait derrière le bord de
 * l'écran et son chiffre restait seul.
 */
import { cotesDuMur, type Cadre } from '../src/geometry/cotesDuMur';
import { ecartEnClair } from '../src/geometry/floorplan';
import { distancesDuMur, type FaceDePose, type Pose, type Repere } from '../src/geometry/poserAuMur';

const face = (len: number): FaceDePose => ({ mur: 'm', murs: ['m'], A: { x: 0, z: 0 }, ux: 1, uz: 0, nx: 0, nz: 1, len, plafond: [{ x: 0, h: 2.5 }, { x: len, h: 2.5 }] });
const meuble = (id: string, x0: number, x1: number, y1: number): Repere => ({ id, nom: id, genre: 'meuble', x0, x1, y0: 0, y1, z0: 0, z1: 0.6 });
const croise = (a: Cadre, b: Cadre) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;

function cotes(len: number, p: Pose, reperes: Repere[], W: number, H: number, ech: number, grossi: number) {
  const gauche = Math.min(16, Math.max(W - 16 - len * ech, W / 2 - p.x * ech));
  const versLEcran = (q: { x: number; y: number }) => ({ sx: gauche + q.x * ech, sy: 84 + (2.5 - q.y) * ech });
  const h = versLEcran({ x: p.x - p.w / 2, y: p.y + p.h });
  const objet = { x: h.sx, y: h.sy, w: p.w * ech, h: p.h * ech };
  const prises = [objet.x, objet.x + objet.w].map((q) => ({ x: q - 12, y: objet.y + objet.h / 2 - 12, w: 24, h: 24 }));
  const out = cotesDuMur({ face: face(len), pose: p, reperes, distances: distancesDuMur(face(len), p, reperes, { longueur: true }), versLEcran, objet, prises, zone: { x0: 0, x1: W, y0: 72, y1: H - 106 }, ecrire: ecartEnClair, grossi });
  return { out, prises };
}

test('aucun chiffre sur une poignée, toutes largeurs, places et tailles de texte', () => {
  const rates: string[] = [];
  let vus = 0;
  for (const [W, H, ech] of [[375, 667, 137], [393, 852, 147], [440, 956, 175]]) for (const grossi of [1, 1.3, 1.6]) {
    for (const w of [0.6, 1, 1.4]) for (const y of [1, 1.5, 1.9, 2.19]) for (let x = w / 2; x <= 4.93 - w / 2; x += 0.11) {
      const { out, prises } = cotes(4.93, { x, y, w, h: 0.25, d: 0.22 }, [], W, H, ech, grossi);
      vus++;
      for (const k of out) if (prises.some((p) => croise(k.etiquette, p))) rates.push(`${W} g${grossi} w${w} x${x.toFixed(2)} y${y} : ${k.cle}`);
    }
  }
  expect(vus).toBeGreaterThan(1000);
  expect([rates.length, rates.slice(0, 5)]).toEqual([0, []]);
});

test('au-dessus d’un lit et de ses chevets, le trait de la hauteur est à l’écran avec son chiffre', () => {
  const lit = [meuble('chevet', 0.55, 1, 0.5), meuble('lit', 1, 2.6, 1), meuble('chevet2', 2.6, 3.05, 0.5)];
  for (const [W, H, ech] of [[375, 667, 145], [393, 852, 147], [440, 956, 160]]) for (const x of [1.5, 1.6, 1.8, 2, 2.1]) {
    const sol = cotes(4, { x, y: 1.51, w: 1, h: 0.25, d: 0.22 }, lit, W, H, ech, 1).out.find((k) => k.cle === 'sol')!;
    expect(sol.de.sx).toBeGreaterThan(16);
    expect(sol.de.sx).toBeLessThan(W - 16);
    const e = sol.etiquette;
    expect(Math.max(0, e.x - sol.de.sx, sol.de.sx - e.x - e.w)).toBeLessThanOrEqual(16);
  }
});
