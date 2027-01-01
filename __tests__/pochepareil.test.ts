/**
 * LE MOTEUR DU POCHÉ, RÉÉCRIT, REND LE MÊME NOIR AU BIT PRÈS (01/01/2027). À chaque
 * image d'un coin tiré, il refait la maçonnerie des murs qui bougent : ses points se
 * nomment par des nombres, ses bords ne regardent que les corps proches. Le moteur
 * d'avant est gardé ici, tel quel : mille noirs tirés au hasard, puis ceux des logements.
 */
import { aireSignee, pocheDesMurs, regionSure } from '../src/geometry/poche';
import { wallQuadsOf, type Pt } from '../src/geometry/floorplan';
import { appartementExemple } from '../src/data/exemple';
import { logementPret } from '../src/data/logements';

type Poly = Pt[];
const cross = (ax: number, az: number, bx: number, bz: number) => ax * bz - az * bx;
function dansPoly(pt: Pt, poly: Poly): boolean {
  let dedans = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.z > pt.z !== b.z > pt.z && pt.x < ((b.x - a.x) * (pt.z - a.z)) / (b.z - a.z) + a.x) dedans = !dedans;
  }
  return dedans;
}
interface Boite {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}
const boiteDe = (pts: Pt[]): Boite => ({
  x0: Math.min(...pts.map((p) => p.x)),
  x1: Math.max(...pts.map((p) => p.x)),
  z0: Math.min(...pts.map((p) => p.z)),
  z1: Math.max(...pts.map((p) => p.z)),
});
function simplifier(p: Poly): Poly {
  let pts = p.slice();
  let change = true;
  while (change && pts.length >= 3) {
    change = false;
    const out: Pt[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[(i - 1 + pts.length) % pts.length];
      const b = pts[i];
      const c = pts[(i + 1) % pts.length];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const bcx = c.x - b.x;
      const bcz = c.z - b.z;
      const lab = Math.hypot(abx, abz);
      const lbc = Math.hypot(bcx, bcz);
      if (lab < 1e-7) {
        change = true;
        continue;
      }
      if (lbc > 1e-7 && Math.abs(cross(abx, abz, bcx, bcz)) / (lab * lbc) < 1e-7 && abx * bcx + abz * bcz > 0) {
        change = true;
        continue;
      }
      out.push(b);
    }
    pts = out;
  }
  return pts;
}
function ancien(A: Poly[], B: Poly[], eps: number): { contours: Poly[]; manque: boolean } {
  const polys = [...A, ...B].filter((p) => p.length >= 3);
  const boitesA = A.map(boiteDe);
  const boitesB = B.map(boiteDe);
  const dansA = (p: Pt) => A.some((q, i) => p.x >= boitesA[i].x0 && p.x <= boitesA[i].x1 && p.z >= boitesA[i].z0 && p.z <= boitesA[i].z1 && dansPoly(p, q));
  const dansB = (p: Pt) => B.some((q, i) => p.x >= boitesB[i].x0 && p.x <= boitesB[i].x1 && p.z >= boitesB[i].z0 && p.z <= boitesB[i].z1 && dansPoly(p, q));
  const dansR = (p: Pt) => dansA(p) && !dansB(p);

  const aretes: { a: Pt; b: Pt; boite: Boite }[] = [];
  for (const p of polys) {
    for (let i = 0; i < p.length; i++) {
      const a = p[i];
      const b = p[(i + 1) % p.length];
      if (Math.hypot(b.x - a.x, b.z - a.z) < 1e-9) continue;
      aretes.push({ a, b, boite: boiteDe([a, b]) });
    }
  }

  const grille = new Map<string, Pt>();
  const rangs = new Map<Pt, number>();
  const Q = 1e-6;
  const canon = (p: Pt): Pt => {
    const ix = Math.round(p.x / Q);
    const iz = Math.round(p.z / Q);
    const ici = grille.get(`${ix}:${iz}`);
    if (ici) return ici;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const deja = grille.get(`${ix + dx}:${iz + dz}`);
        if (deja && Math.abs(deja.x - p.x) <= 1.5 * Q && Math.abs(deja.z - p.z) <= 1.5 * Q) return deja;
      }
    }
    grille.set(`${ix}:${iz}`, p);
    rangs.set(p, rangs.size);
    return p;
  };
  const cle = (p: Pt): number => rangs.get(p)!;

  const coupes: number[][] = aretes.map(() => [0, 1]);
  const ordre = aretes.map((_, i) => i).sort((i, j) => aretes[i].boite.x0 - aretes[j].boite.x0);
  for (let oi = 0; oi < ordre.length; oi++) {
    const i = ordre[oi];
    const e = aretes[i];
    const ex = e.b.x - e.a.x;
    const ez = e.b.z - e.a.z;
    const l2e = ex * ex + ez * ez;
    for (let oj = oi + 1; oj < ordre.length; oj++) {
      const j = ordre[oj];
      const f = aretes[j];
      if (f.boite.x0 > e.boite.x1 + 1e-7) break;
      if (f.boite.z0 > e.boite.z1 + 1e-7 || e.boite.z0 > f.boite.z1 + 1e-7) continue;
      const fx = f.b.x - f.a.x;
      const fz = f.b.z - f.a.z;
      const l2f = fx * fx + fz * fz;
      const d = cross(ex, ez, fx, fz);
      const wx = f.a.x - e.a.x;
      const wz = f.a.z - e.a.z;
      if (Math.abs(d) > 1e-12 * Math.sqrt(l2e * l2f)) {
        const t = cross(wx, wz, fx, fz) / d;
        const u = cross(wx, wz, ex, ez) / d;
        if (t > -1e-9 && t < 1 + 1e-9 && u > -1e-9 && u < 1 + 1e-9) {
          coupes[i].push(Math.min(1, Math.max(0, t)));
          coupes[j].push(Math.min(1, Math.max(0, u)));
        }
      } else if (Math.abs(cross(wx, wz, ex, ez)) / Math.sqrt(l2e) < 1e-7) {
        for (const q of [f.a, f.b]) {
          const t = ((q.x - e.a.x) * ex + (q.z - e.a.z) * ez) / l2e;
          if (t > 1e-9 && t < 1 - 1e-9) coupes[i].push(t);
        }
        for (const q of [e.a, e.b]) {
          const u = ((q.x - f.a.x) * fx + (q.z - f.a.z) * fz) / l2f;
          if (u > 1e-9 && u < 1 - 1e-9) coupes[j].push(u);
        }
      }
    }
  }

  const morceaux: { a: Pt; b: Pt }[] = [];
  for (let i = 0; i < aretes.length; i++) {
    const e = aretes[i];
    const ex = e.b.x - e.a.x;
    const ez = e.b.z - e.a.z;
    const ts = coupes[i];
    ts.sort((x, y) => x - y);
    let prec = 0;
    for (let k = 1; k < ts.length; k++) {
      const t = ts[k];
      if (t - prec < 1e-9) continue;
      const a = { x: e.a.x + ex * prec, z: e.a.z + ez * prec };
      const b = { x: e.a.x + ex * t, z: e.a.z + ez * t };
      prec = t;
      const mx = (a.x + b.x) / 2;
      const mz = (a.z + b.z) / 2;
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L < 1e-8) continue;
      const nx = -(b.z - a.z) / L;
      const nz = (b.x - a.x) / L;
      const gauche = dansR({ x: mx + nx * eps, z: mz + nz * eps });
      const droite = dansR({ x: mx - nx * eps, z: mz - nz * eps });
      if (gauche === droite) continue;
      morceaux.push(gauche ? { a: canon(a), b: canon(b) } : { a: canon(b), b: canon(a) });
    }
  }

  const vus = new Set<number>();
  const uniques = morceaux.filter((m) => {
    const k = cle(m.a) * rangs.size + cle(m.b);
    if (vus.has(k) || cle(m.a) === cle(m.b)) return false;
    vus.add(k);
    return true;
  });

  const partants = new Map<number, number[]>();
  uniques.forEach((m, i) => {
    const k = cle(m.a);
    const l = partants.get(k) ?? [];
    l.push(i);
    partants.set(k, l);
  });
  const pris = new Array(uniques.length).fill(false);
  const contours: Poly[] = [];
  const ouvertes: Pt[][] = [];
  for (let i = 0; i < uniques.length; i++) {
    if (pris[i]) continue;
    const depart = cle(uniques[i].a);
    const pts: Pt[] = [uniques[i].a];
    let cour = i;
    let ferme = false;
    for (let garde = 0; garde < uniques.length + 2; garde++) {
      pris[cour] = true;
      const fin = uniques[cour].b;
      if (cle(fin) === depart) {
        ferme = true;
        break;
      }
      pts.push(fin);
      const suite = (partants.get(cle(fin)) ?? []).find((j) => !pris[j]);
      if (suite === undefined) break;
      cour = suite;
    }
    if (!ferme) {
      ouvertes.push(pts);
      continue;
    }
    const simple = simplifier(pts);
    if (simple.length >= 3 && Math.abs(aireSignee(simple)) > 1e-8) contours.push(simple);
  }
  const touche = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z) < 1e-3;
  for (let recousu = true; recousu && ouvertes.length > 0; ) {
    recousu = false;
    for (let i = 0; i < ouvertes.length && !recousu; i++) {
      const c = ouvertes[i];
      if (c.length >= 3 && touche(c[c.length - 1], c[0])) {
        ouvertes.splice(i, 1);
        const simple = simplifier(c);
        if (simple.length >= 3 && Math.abs(aireSignee(simple)) > 1e-8) contours.push(simple);
        recousu = true;
        break;
      }
      const j = ouvertes.findIndex((d, k) => k !== i && touche(c[c.length - 1], d[0]));
      if (j >= 0) {
        const suite = ouvertes[j];
        ouvertes[i] = [...c, ...suite.slice(1)];
        ouvertes.splice(j, 1);
        recousu = true;
      }
    }
  }
  const manque = ouvertes.some((c) => c.some((p) => !touche(p, c[0])));
  return { contours, manque };
}

/** Un hasard qui se rejoue. */
let graine = 1;
const hasard = () => (graine = (graine * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const rect = (x: number, z: number, w: number, h: number, t: number): Poly =>
  [[0, 0], [w, 0], [w, h], [0, h]].map(([p, q]) => ({ x: x + p * Math.cos(t) - q * Math.sin(t), z: z + p * Math.sin(t) + q * Math.cos(t) }));

it('mille noirs au hasard : calés au quart de mètre, à un dixième de millimètre près, ou n’importe où', () => {
  let traits = 0;
  for (let i = 0; i < 1000; i++) {
    const ou = () => {
      const v = hasard() * 6;
      return i % 3 === 2 ? v : Math.round(v * 4) / 4 + (i % 3 ? (hasard() - 0.5) * 1e-4 : 0);
    };
    const tour = i % 5 ? 0 : hasard() * 7;
    const tirer = (n: number) =>
      Array.from({ length: n }, () => rect(ou(), ou(), [0.14, 0.1, 2, 3][Math.floor(hasard() * 4)], [0.14, 0.1, 2, 3][Math.floor(hasard() * 4)], tour + (hasard() < 0.1 ? hasard() * 0.001 : 0)));
    const [pleins, vides] = [tirer(1 + Math.floor(hasard() * 9)), tirer(Math.floor(hasard() * 3))];
    const neuf = regionSure(pleins, vides);
    traits += neuf.contours.flat().length;
    expect([i, neuf]).toEqual([i, regionSure(pleins, vides, ancien)]);
  }
  expect(traits).toBeGreaterThan(5000);
});

it.each([['exemple', appartementExemple], ['studio', () => logementPret('studio')], ['T2', () => logementPret('t2')], ['T3', () => logementPret('t3')]] as const)('les murs du logement, un coin tiré au hasard : %s', (_, plan) => {
  const { walls, openings, rooms } = plan();
  expect(pocheDesMurs(walls, openings, rooms).contours.length).toBeGreaterThan(0);
  for (let i = 0; i < 25; i++) {
    const coin = walls[Math.floor(hasard() * walls.length)].a;
    const [dx, dz] = i ? [hasard() - 0.5, hasard() - 0.5] : [0, 0];
    const tire = (p: Pt) => (Math.hypot(p.x - coin.x, p.z - coin.z) < 0.02 ? { x: p.x + dx, z: p.z + dz } : p);
    const corps = wallQuadsOf(walls.map((w) => ({ ...w, a: tire(w.a), b: tire(w.b) })));
    const murs: Poly[] = [...corps.values()].map((q) => [q.a1, q.b1, q.b2, q.a2]);
    expect([i, regionSure(murs)]).toEqual([i, regionSure(murs, [], ancien)]);
  }
});
