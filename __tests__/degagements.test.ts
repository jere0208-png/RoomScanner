/**
 * LES DISTANCES D'UN MEUBLE SE LISENT — « 59 cm » se lisait « 59 m », la
 * poignée posée dessus ; « 1,13 m » passait sous un bouton.
 */
import { placesDesDegagements, plaqueDuDegagement, type Degagement } from '../src/geometry/degagements';
import type { Boite } from '../src/geometry/cotes';

/** Un meuble de `w` × `h` points, à ces distances (points) du mur : droite, gauche, bas, haut. */
function cas(w: number, h: number, vides: [number, number, number, number]) {
  const [d, g, b, ha] = vides;
  const list: Degagement[] = (
    [
      [{ x: w / 2, y: 0 }, { x: 1, y: 0 }, d],
      [{ x: -w / 2, y: 0 }, { x: -1, y: 0 }, g],
      [{ x: 0, y: h / 2 }, { x: 0, y: 1 }, b],
      [{ x: 0, y: -h / 2 }, { x: 0, y: -1 }, ha],
    ] as const
  )
    .filter(([, , l]) => l >= 18)
    .map(([a, u, l]) => ({ a, b: { x: a.x + u.x * l, y: a.y + u.y * l }, texte: l < 55 ? '59 cm' : '1,13 m' }));
  const meuble = { x: -w / 2, y: -h / 2, w, h };
  const commandes = { x: -101, y: -h / 2 - 10 - 44 - 17, w: 202, h: 34 };
  return { list, meuble, commandes };
}
const croise = (p: Boite, q: Boite) => p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h;

it.each([
  ['le canapé du relevé', 54, 126, [181, 0, 32, 62]],
  ['une chaise au milieu', 30, 30, [90, 90, 90, 90]],
  ['une chaise dans un coin', 30, 30, [20, 200, 20, 200]],
  ['un lit serré', 90, 110, [30, 30, 25, 60]],
  ['un meuble au large', 60, 40, [220, 150, 180, 240]],
  // Refus du design, 31/12/2026 : « 63 cm » à gauche s'écrivait sur le trait du bas, et se lisait comme lui.
  ['une chaise près du mur de gauche', 22, 26, [200, 24, 95, 60]],
  // Refus de la compréhension, 31/12/2026 : « 65 cm » à droite du lave-linge s'écrivait au-dessus de lui.
  ['un lave-linge dans une salle d’eau', 22, 22, [23, 34, 0, 60]],
  ['un fauteuil près du mur de droite', 34, 34, [28, 130, 60, 110]],
] as [string, number, number, [number, number, number, number]][])('%s : aucun chiffre sous une poignée, un bouton, un autre chiffre, ni sur le trait d’un autre', (_, w, h, vides) => {
  for (const encre of [1, 1.25]) {
    const { list, meuble, commandes } = cas(w, h, vides);
    const poses = placesDesDegagements(list, meuble, commandes, true, encre);
    expect(poses).toHaveLength(list.length);
    // Un chiffre sans place ne s'écrit pas : ici, il y en a pour tous.
    expect(poses.filter((p) => !p)).toHaveLength(0);
    const boites = poses.map((pose, i) => {
      if (!pose) return null;
      const { t, dx, dy } = pose;
      const { a, b, texte } = list[i];
      const p = plaqueDuDegagement(texte);
      const x = a.x + (b.x - a.x) * t + dx;
      const y = a.y + (b.y - a.y) * t + dy;
      // Il reste à côté de son trait.
      expect(t).toBeGreaterThanOrEqual(0);
      expect(t).toBeLessThanOrEqual(1);
      expect(Math.hypot(dx, dy)).toBeLessThan(80);
      // Vu du meuble, il est du côté qu'il mesure : plus loin dans ce sens qu'en travers.
      const debout = a.x === b.x;
      const [avance, travers] = debout ? [Math.abs(y) - h / 2, Math.abs(x) - w / 2] : [Math.abs(x) - w / 2, Math.abs(y) - h / 2];
      expect(avance).toBeGreaterThan(travers);
      expect(debout ? Math.sign(y) === Math.sign(b.y - a.y) : Math.sign(x) === Math.sign(b.x - a.x)).toBe(true);
      return { x: x - (p.w * encre) / 2, y: y - (p.h * encre) / 2, w: p.w * encre, h: p.h * encre };
    });
    const poignees = list.map(({ a, b }) => {
      const debout = a.x === b.x;
      const k = 12 / Math.hypot(b.x - a.x, b.y - a.y);
      const m = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      return debout ? { x: m.x - 15, y: m.y - 3.5, w: 30, h: 7 } : { x: m.x - 3.5, y: m.y - 15, w: 7, h: 30 };
    });
    boites.forEach((b, i) => {
      if (!b) return;
      list.forEach(({ a, b: fin }, j) => {
        if (j === i) return;
        const trait = { x: Math.min(a.x, fin.x) - 1, y: Math.min(a.y, fin.y) - 1, w: Math.abs(fin.x - a.x) + 2, h: Math.abs(fin.y - a.y) + 2 };
        expect({ chiffre: list[i].texte, sur: croise(b, trait) }).toEqual({ chiffre: list[i].texte, sur: false });
      });
      for (const o of [...poignees, commandes]) expect(croise(b, o)).toBe(false);
      for (const o of boites.slice(i + 1)) if (o) expect(croise(b, o)).toBe(false);
    });
  }
});
