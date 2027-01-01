/** La vue d'un mur, en face : voir `geometry/vueDuMur`. */
import { cameraOrbite, projeterParLaCamera } from '../src/geometry/maquette3d';
import { faceDePose, pointDuMur, rayonDuDoigt, toucherLeMur } from '../src/geometry/poserAuMur';
import { adosse, cacheLeMur, mursDEnFace, vueDePres, vueDuMur } from '../src/geometry/vueDuMur';
import type { WallSeg } from '../src/geometry/floorplan';

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg =>
  ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as WallSeg;
const piece = (L: number, P: number) => [mur('n', 0, 0, L, 0), mur('e', L, 0, L, P), mur('s', L, P, 0, P), mur('o', 0, P, 0, 0)];
const ecrans = { se: { w: 375, h: 667 }, pro: { w: 402, h: 874 }, max: { w: 440, h: 956 } };

describe.each(Object.entries(ecrans))('sur %s', (_nom, layout) => {
  test.each([1.2, 2.5, 3.6, 5])('un mur de %s m tient entier, son haut où on l’a demandé', (L) => {
    for (const id of ['n', 'e', 's', 'o']) {
      const face = faceDePose(piece(L, L), id, { x: L / 2, z: L / 2 })!;
      const v = vueDuMur(face, layout, { haut: 130, bas: 260 });
      const cam = cameraOrbite(v.vue, v.cadre.centre, v.cadre.rayon, layout, 2.5);
      const p = (x: number, y: number) => projeterParLaCamera(cam, pointDuMur(face, x, y), layout);
      if (face.len * 72 < layout.w - 32) {
        expect(v.entier).toBe(true);
        expect(p(0, 2.5).sx).toBeGreaterThanOrEqual(15);
        expect(p(face.len, 2.5).sx).toBeLessThanOrEqual(layout.w - 15);
      }
      // La gauche du mur est à gauche de l'écran : on le regarde depuis la pièce.
      expect(p(0, 1).sx).toBeLessThan(p(face.len, 1).sx);
      expect(p(face.len / 2, 2.5).sy).toBeCloseTo(130, 0);
      expect(p(face.len / 2, 0).sy).toBeLessThan(layout.h - 200);
      // L'œil est dans la hauteur de la pièce : au-dessus du sol, sous le plafond.
      const oeil = cam[1] + cam[4] * cam[10];
      expect(oeil).toBeGreaterThan(0.9);
      expect(oeil).toBeLessThan(2.45);
      // Et le doigt retombe sur le mur, au même endroit.
      const q = toucherLeMur(rayonDuDoigt(cam, p(0.4, 1.3), layout), face)!;
      expect(q.x).toBeCloseTo(0.4, 3);
      expect(q.y).toBeCloseTo(1.3, 3);
    }
  });
});

/* « Le mur vient à vous » (vote 51) : entier pour choisir, proche pour placer. */
describe.each(Object.entries(ecrans))('le mur vient à vous, %s', (nom, layout) => {
  const haut = nom === 'se' ? 84 : 127;
  const bas = Math.min(290, layout.h * 0.4);
  const pres = Math.min(260, layout.h * 0.4);
  const deux = (L: number, x: number, w = 1, H = 2.5) => {
    const murs = piece(L, 4).map((m) => ({ ...m, height: H }));
    const face = faceDePose(murs, 'n', { x: L / 2, z: 2 })!;
    const e = vueDuMur(face, layout, { haut, bas });
    const v = vueDePres(face, layout, { haut, bas: pres, entier: e.echelle }, { x, w });
    const cam = v && cameraOrbite(v.vue, v.cadre.centre, v.cadre.rayon, layout, H);
    return { e, v, face, p: (px: number, y: number) => projeterParLaCamera(cam!, pointDuMur(face, px, y), layout) };
  };
  test.each([3.6, 5, 7, 9, 10])('un mur de %s m : entier au choix, puis l’objet grand, centré, sans rien de couvert', (L) => {
    for (const x of [0.5, L / 2, L - 0.5]) {
      const { e, v, face, p } = deux(L, x);
      expect(e.entier).toBe(true);
      expect(v).not.toBeNull();
      expect(v!.echelle).toBeGreaterThanOrEqual(e.echelle * 1.2);
      expect(v!.echelle).toBeGreaterThan(125);
      // L'objet et la place de ses deux chiffres, ou le bout du mur.
      const [g, d] = [p(x - 0.5, 1.4).sx, p(x + 0.5, 1.4).sx];
      expect(g).toBeGreaterThanOrEqual(x - 0.5 > 0.7 ? 80 : 14);
      expect(d).toBeLessThanOrEqual(layout.w - 15);
      expect(p(0, 1).sx).toBeLessThanOrEqual(26);
      expect(p(face.len, 1).sx).toBeGreaterThanOrEqual(layout.w - 26);
      // Du plafond au sol, entre les boutons et ce qui s'ouvre en bas.
      expect(p(x, 2.5).sy).toBeGreaterThanOrEqual(haut - 1);
      expect(p(x, 0).sy).toBeLessThanOrEqual(layout.h - pres + 12);
    }
  });
  test.each([0.6, 1.2, 2, 2.6])('un mur de %s m est déjà assez grand : il ne bouge pas', (L) => expect(deux(L, L / 2, 0.5).v).toBeNull());
  test('une étagère de trois mètres sur un mur de cinq ne s’approche pas ; sur neuf, si, et tient entière', () => {
    expect(deux(5, 2.5, 3).v).toBeNull();
    const { v, p } = deux(9, 4.5, 3);
    expect(v).not.toBeNull();
    expect(p(3, 1).sx).toBeGreaterThan(24);
    expect(p(6, 1).sx).toBeLessThan(layout.w - 24);
  });
});

test('ce qui pend et ce qui est haut cachent le mur ; le canapé, la table et l’armoire du mur, non', () => {
  const face = faceDePose(piece(5, 4), 'n', { x: 2.5, z: 2 })!;
  const layout = ecrans.pro;
  const v = vueDuMur(face, layout, { haut: 130, bas: 260 });
  const cam = cameraOrbite(v.vue, v.cadre.centre, v.cadre.rayon, layout, 2.5);
  const b = (o: object) => cacheLeMur(face, cam, { id: 'x', cx: 2.5, cz: 2, w: 0.5, d: 0.5, yaw: 0, y0: 0, y1: 0.8, ...o });
  expect(b({ y0: 1.6, y1: 2.5 })).toBe(true); // une suspension au milieu
  expect(b({ y1: 1.9 })).toBe(true); // une plante haute
  expect(b({ w: 2, d: 0.9, cz: 0.5, y1: 0.85 })).toBe(false); // le canapé
  expect(b({ w: 1.6, d: 0.9, y1: 0.75 })).toBe(false); // la table
  expect(b({ w: 1, d: 0.6, cz: 0.3, y1: 2 })).toBe(false); // l'armoire de ce mur
  expect(b({ cx: 7, y1: 1.9 })).toBe(false); // à côté
});

/* Le mur du séjour touché : l'œil, hors de la pièce, avait le comptoir et les fenêtres d'en face devant lui. */
test('les murs d’en face, et ce qui s’y adosse, ne se mettent pas entre l’œil et le mur', () => {
  const murs = piece(5, 4);
  const faces = ['n', 'e', 's', 'o'].map((id) => faceDePose(murs, id, { x: 2.5, z: 2 })!);
  const [n, e, s, o] = faces;
  expect(mursDEnFace(s, faces)).toEqual([n]);
  expect(mursDEnFace(o, faces)).toEqual([e]);
  const b = (x: object) => ({ id: 'x', cx: 2.5, cz: 0.35, w: 2.4, d: 0.6, yaw: 0, y0: 0, y1: 0.9, ...x });
  expect(adosse([n], b({}))).toBe(true); // le comptoir d'en face
  expect(adosse([n], b({ cz: 2 }))).toBe(false); // la table au milieu
  expect(adosse([n], b({ cz: 3.65 }))).toBe(false); // le canapé du mur regardé
  // Dans un L, le décroché regarde du même côté que le mur : il n'est pas en face.
  const l = [mur('a', 0, 0, 5, 0), mur('b', 5, 0, 5, 4), mur('c', 5, 4, 3, 4), mur('d', 3, 4, 3, 2.5), mur('f', 3, 2.5, 0, 2.5), mur('g', 0, 2.5, 0, 0)];
  const fl = ['a', 'b', 'c', 'd', 'f', 'g'].map((id) => faceDePose(l, id, id === 'c' || id === 'd' ? { x: 4, z: 3 } : { x: 2, z: 1 })!);
  expect(mursDEnFace(fl[2], fl).map((f) => f.mur)).toEqual(['a']);
  expect(mursDEnFace(fl[0], fl).map((f) => f.mur)).toEqual(['c', 'f']);
});
