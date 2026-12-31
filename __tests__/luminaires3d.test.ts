/**
 * LES LUMINAIRES EN VRAI — demande du patron (31/12/2026) : « refais le modélisme 3D de l'éclairage […] réaliste.
 * Plus d'ampoules qui tombent, mais un large choix de suspensions ».
 * Chaque modèle du catalogue se fabrique ici, à ses deux tailles extrêmes, et se mesure.
 */
import { fabriquerAppareil, type PoseDAppareil } from '../src/geometry/appareils3d';
import { foyersDuLuminaire } from '../src/geometry/lumieres';
import { LUMINAIRES, bornes, hauteurDuCorps, luminaireDe, type LuminaireComplet, type ModeleDeLuminaire } from '../src/geometry/luminaires';
import { fabriquerLuminaire } from '../src/geometry/luminaires3d';
import { luminaireDeFace } from '../src/geometry/luminairesDeFace';
import { empriseDeFace } from '../src/components/AppareilDeFace';
import { PAR_SOMMET, type ModeleLocal } from '../src/geometry/modeles3d';

const TRACE = { points: [{ x: 0, z: 0 }, { x: 3, z: 0 }, { x: 3, z: 2 }], ferme: false };
const complet = (m: ModeleDeLuminaire, plus: object = {}): LuminaireComplet => luminaireDe({ modele: m.id, ...plus }, m.points[0], { hauteur: 2.5 });
const faire = (l: LuminaireComplet, m: ModeleDeLuminaire) => fabriquerLuminaire(l, m.pose === 'ruban' ? TRACE : undefined);
const boite = (o: ModeleLocal) => {
  const b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9];
  for (const g of o.groupes) for (let k = 0; k < g.v.length; k += PAR_SOMMET) for (let a = 0; a < 3; a++) {
    b[a * 2] = Math.min(b[a * 2], g.v[k + a]); b[a * 2 + 1] = Math.max(b[a * 2 + 1], g.v[k + a]);
  }
  return b;
};

/** Ceux dont on regarde le contour de près, à hauteur d'œil. */
const RONDS = ['abat-jour', 'globe-opalin', 'dome', 'cloche', 'papier', 'verre-souffle', 'plafonnier-tissu', 'plafonnier-dome', 'plafonnier-globe', 'trois-globes',
  'trois-alignes', 'disque-suspendu', 'plafonnier-disque', 'anneau'];

// Demande du patron, sur les images de l'iPhone simulé : la boule en papier se voyait en polygone.
describe.each(RONDS)('%s : un contour rond, même de près', (id) => {
  const m = LUMINAIRES.find((x) => x.id === id)!;
  it.each(['min', 'defaut', 'max'] as const)('à sa taille %s, moins d’un demi-millimètre entre deux sommets et le vrai cercle', (t) => {
    const o = faire(complet(m, { taille: m.taille[t] }), m);
    // Chaque arête à plat, entre deux sommets d'un même cercle : sa corde et le tour que font ses
    // normales donnent le rayon et la flèche, où que soit l'axe (les trois globes en ont trois).
    const aretes: { r: number; fleche: number }[] = [];
    for (const g of o.groupes) for (let c = 0; c < g.i.length; c++) {
      const [p, q] = [g.i[c], g.i[c % 3 === 2 ? c - 2 : c + 1]].map((k) => k * PAR_SOMMET);
      if (Math.abs(g.v[p + 1] - g.v[q + 1]) > 1e-3) continue;
      if (m.pose === 'suspendu' && g.v[p + 1] > -4) continue; // le pavillon, au plafond
      const corde = Math.hypot(g.v[p] - g.v[q], g.v[p + 2] - g.v[q + 2]);
      const [np, nq] = [Math.hypot(g.v[p + 3], g.v[p + 5]), Math.hypot(g.v[q + 3], g.v[q + 5])];
      if (corde < 0.05 || np < 0.2 || nq < 0.2) continue;
      const tour = Math.acos(Math.min(1, (g.v[p + 3] * g.v[q + 3] + g.v[p + 5] * g.v[q + 5]) / np / nq));
      if (tour > 0.01) aretes.push({ r: corde / 2 / Math.sin(tour / 2), fleche: (corde / 2) * Math.tan(tour / 4) });
    }
    const R = Math.max(...aretes.map((a) => a.r));
    expect(R).toBeGreaterThan(4);
    expect(Math.max(...aretes.filter((a) => a.r > R * 0.9).map((a) => a.fleche))).toBeLessThan(0.05);
  });
  it('sa courbe non plus n’a pas d’angle : une quinzaine de degrés au plus d’un anneau à l’autre', () => {
    if (!['globe-opalin', 'dome', 'papier', 'plafonnier-globe', 'plafonnier-dome'].includes(id)) return;
    const c = complet(m);
    const R = c.taille * 50;
    const g = faire(c, m).groupes.filter((x) => x.mat === (id === 'dome' ? 'laque' : 'lumiere'));
    // Les anneaux du corps, vus de profil (sommets de l'axe des x), de bas en haut.
    const profil = new Map<string, [number, number]>();
    for (const x of g) for (let k = 0; k < x.v.length; k += PAR_SOMMET) {
      const [r, y] = [x.v[k], x.v[k + 1]];
      if (Math.abs(x.v[k + 2]) < 1e-6 && r > R * 0.45) profil.set(`${r.toFixed(2)}/${y.toFixed(2)}`, [r, y]);
    }
    const pts = [...profil.values()].sort((a, b) => a[1] - b[1]).filter(([r]) => r > R * 0.45);
    const larges = pts.filter(([r, y], i) => !pts.some(([r2, y2], j) => j !== i && Math.abs(y2 - y) < 0.4 && r2 > r + 0.2));
    let pire = 0;
    for (let i = 1; i + 1 < larges.length; i++) {
      const [a, b, d] = [larges[i - 1], larges[i], larges[i + 1]];
      // Le bord droit du dôme rejoint sa courbe ; le papier, lui, a ses plis : on enjambe un cerceau sur deux.
      const t = Math.abs(Math.atan2(d[1] - b[1], d[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]));
      if (id !== 'papier') pire = Math.max(pire, (t * 180) / Math.PI);
    }
    expect(larges.length).toBeGreaterThan(id === 'papier' ? 16 : 5);
    expect(pire).toBeLessThan(16);
  });
});

describe.each(LUMINAIRES.map((m) => [m.id, m] as const))('%s', (_id, m) => {
  const b = bornes(m, 2.5);
  const l = complet(m);

  it('tient dans le budget : 3 400 triangles pour une grande forme ronde, 1 200 pour une autre suspension, 1 100 au mur, 500 pour un spot', () => {
    const plafond = RONDS.includes(m.id) ? 3400 : m.points.includes('dcl') || m.points.includes('applique') ? 1200 : m.pose === 'mural' ? 1100 : 500;
    for (const taille of [b.taille.min, l.taille, b.taille.max]) {
      expect(faire(complet(m, { taille }), m).triangles).toBeLessThanOrEqual(plafond);
    }
  });

  it('a la taille et la descente demandées, et reste du bon côté du plafond ou du mur', () => {
    for (const taille of [b.taille.min, b.taille.max]) {
      const c = complet(m, { taille });
      const [x0, x1, y0, y1, z0] = boite(faire(c, m));
      if (m.pose === 'mural') { expect(z0).toBeGreaterThanOrEqual(-0.01); }
      else expect(y1).toBeLessThanOrEqual(0.01);
      if (m.pose === 'suspendu') {
        // Au centimètre et demi près : le bas du corps est la descente annoncée.
        expect(Math.abs(-y0 - c.descente! * 100)).toBeLessThan(1.5);
        expect(y1).toBeGreaterThan(-0.5);
      }
      if (m.pose === 'plafond') expect(Math.abs(-y0 - hauteurDuCorps(m, taille) * 100)).toBeLessThan(1.5);
      // Un petit cylindre est plus étroit que son pavillon.
      if (m.pose === 'plafond' || (m.pose === 'suspendu' && m.id !== 'cylindre')) expect(Math.abs(x1 - x0 - c.taille * 100)).toBeLessThan(c.taille * 100 * 0.08 + 1);
    }
  });

  it('aucune face à l’envers, des normales unitaires, et un diffuseur', () => {
    const o = faire(l, m);
    expect(o.groupes.some((g) => g.mat === 'lumiere')).toBe(true);
    for (const g of o.groupes) {
      for (let k = 0; k < g.v.length; k += PAR_SOMMET) {
        expect(Math.abs(Math.hypot(g.v[k + 3], g.v[k + 4], g.v[k + 5]) - 1)).toBeLessThan(0.02);
        expect(Number.isFinite(g.v[k + 6])).toBe(true);
      }
      let envers = 0;
      for (let t = 0; t < g.i.length; t += 3) {
        const [p, q, r] = [0, 1, 2].map((k) => g.i[t + k] * PAR_SOMMET).map((s) => [g.v[s], g.v[s + 1], g.v[s + 2], g.v[s + 3], g.v[s + 4], g.v[s + 5]]);
        const [e, f] = [[q[0] - p[0], q[1] - p[1], q[2] - p[2]], [r[0] - p[0], r[1] - p[1], r[2] - p[2]]];
        const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
        const aire = Math.hypot(...n);
        if (aire < 1e-6) continue;
        const accord = (n[0] * (p[3] + q[3] + r[3]) + n[1] * (p[4] + q[4] + r[4]) + n[2] * (p[5] + q[5] + r[5])) / aire;
        if (accord < -0.05) envers++;
      }
      expect({ mat: g.mat, envers }).toEqual({ mat: g.mat, envers: 0 });
    }
  });

  it('sa lumière part de son diffuseur, du bon côté, et suit l’intensité', () => {
    const f = foyersDuLuminaire(l, m.pose === 'ruban' ? TRACE : undefined);
    expect(f.length).toBeGreaterThan(0);
    for (const x of f) {
      expect(Math.hypot(x.dx, x.dy, x.dz)).toBeCloseTo(1, 3);
      expect(x.cd).toBeGreaterThan(0);
      expect(x.dehors).toBeLessThan(x.dedans);
      if (m.pose === 'mural') expect(x.z).toBeGreaterThan(0.05); else expect(x.y).toBeLessThanOrEqual(-0.05);
      if (m.pose === 'suspendu') expect(-x.y).toBeLessThanOrEqual(l.descente! + 0.03);
    }
    const demi = foyersDuLuminaire({ ...l, intensite: l.intensite / 2 }, m.pose === 'ruban' ? TRACE : undefined);
    expect(demi[0].cd / f[0].cd).toBeCloseTo(0.5, 2);
  });
});

it('un point posé rend le modèle choisi, et un autre choix ne sort pas du cache', () => {
  const pose = (modele: string): PoseDAppareil => ({ id: modele, genre: 'plafond', plafond: 'dcl', x: 0, y: 2.5, z: 0, nx: 0, nz: 1, luminaire: luminaireDe({ modele }, 'dcl', { hauteur: 2.5 }) });
  const [a, b] = ['globe-opalin', 'anneau'].map((m) => fabriquerAppareil(pose(m)));
  expect(a.triangles).not.toBe(b.triangles);
});

it('de face au mur, chaque applique garde sa taille et peu de tracés', () => {
  for (const m of LUMINAIRES.filter((x) => x.pose === 'mural')) {
    const l = complet(m);
    const d = luminaireDeFace(l);
    const [x0, x1, y0, y1] = boite(fabriquerLuminaire(l));
    expect([d.x0, d.x1, d.y0, d.y1].map((v, k) => Math.abs(v - [x0, x1, y0, y1][k]) < 0.6)).toEqual([true, true, true, true]);
    expect(d.aplats.length).toBeLessThan(130);
    expect(empriseDeFace({ id: 'a', genre: 'applique', x: 0, y: 0, z: 0, nx: 0, nz: 1, luminaire: l }).w).toBeGreaterThanOrEqual(d.x1 - d.x0 - 0.01);
  }
});

it('un dôme noir n’est pas un trou : un reflet à l’épaule, d’où qu’on le regarde', () => {
  const l = complet(LUMINAIRES.find((m) => m.id === 'dome')!);
  const g = fabriquerLuminaire({ ...l, finition: 'noir' }).groupes.filter((x) => x.mat === 'laque');
  for (let t = 0; t < 6; t++) {
    let vif = 0;
    for (const x of g) for (let k = 0; k < x.v.length; k += PAR_SOMMET) if (x.v[k + 3] * Math.cos(t) + x.v[k + 5] * Math.sin(t) > 0.35) vif = Math.max(vif, x.v[k + 6]);
    expect(vif).toBeGreaterThan(1.9);
  }
});
