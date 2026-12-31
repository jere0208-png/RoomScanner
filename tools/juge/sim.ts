// Simulateur du contre-expert pour un mur entier. Portage de verser/ajouter/devant (Swift f1013d4).
export type V3 = [number, number, number];
export function hasard(g: number) { let e = g >>> 0; const nu = () => { e = (e + 0x6d2b79f5) >>> 0; let t = Math.imul(e ^ (e >>> 15), 1 | e); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { nu, entre: (a: number, b: number) => a + nu() * (b - a), bruit: (s: number) => Math.sqrt(-2 * Math.log(nu() + 1e-12)) * Math.cos(2 * Math.PI * nu()) * s }; }
export type Hz = ReturnType<typeof hasard>;
export interface Boite { u: [number, number]; v: [number, number]; w: [number, number] }
export interface Scene { L: number; H: number; P: number; b: Boite[]; t: { u: [number, number]; v: [number, number]; w: number; pli: number; onde: number }[]; c: { u: number; w: number; r: number; v: [number, number] }[];
  pente?: { v0: number; w0: number; tan: number }; // plafond rampant : v = v0 + (w-w0)*tan
  arc?: { r: number }; miroir?: Boite; vitre?: Boite; creux?: Boite;
  baies: [number, number][]; meubles: [number, number][]; vrai?: { de: number; a: number; av: number; type: string };
  cadre: { dw: number; an: number; d0: number; d1: number }; zone?: ((p: number) => [number, number]) }
export interface Reg { images: number; passages: number; flou: number; lent: number; fixe: number; grain: number; derive: number; haut: number; bas: number }
export const BASE: Reg = { images: 28, passages: 2, flou: 1, lent: 0.005, fixe: 0.003, grain: 0.002, derive: 0.01, haut: 2.2, bas: 0.4 };
export const vide = (h: Hz, L = h.entre(2.6, 4.6), H = h.entre(2.4, 2.6)): Scene => ({ L, H, P: h.entre(2.6, 4), b: [], t: [], c: [], baies: [], meubles: [], cadre: { dw: h.bruit(0.01), an: h.bruit(0.004), d0: h.bruit(0.01), d1: h.bruit(0.01) } });
function toucher(s: Scene, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, prof = 0): number {
  let t = Infinity; const G = (k: number) => { if (k > 1e-6 && k < t) t = k; };
  for (const b of s.b) { let x = (b.u[0] - ox) / dx, y = (b.u[1] - ox) / dx; let de = Math.min(x, y), a = Math.max(x, y); x = (b.v[0] - oy) / dy; y = (b.v[1] - oy) / dy; de = Math.max(de, Math.min(x, y)); a = Math.min(a, Math.max(x, y)); x = (b.w[0] - oz) / dz; y = (b.w[1] - oz) / dz; de = Math.max(de, Math.min(x, y)); a = Math.min(a, Math.max(x, y)); if (de <= a && de > 0) G(de); }
  for (const f of s.t) { let k = (f.w - oz) / dz; for (let i = 0; i < 6; i++) k = (f.w + f.pli * Math.sin((ox + dx * k) * f.onde) - oz) / dz; const u = ox + dx * k, v = oy + dy * k; if (u > f.u[0] && u < f.u[1] && v > f.v[0] && v < f.v[1]) G(k); }
  for (const c of s.c) { const x = ox - c.u, z = oz - c.w, a = dx * dx + dz * dz, b = x * dx + z * dz, q = x * x + z * z - c.r * c.r, D = b * b - a * q; if (D > 0) G((-b - Math.sqrt(D)) / a); }
  G(dy < 0 ? -oy / dy : (s.H - oy) / dy); G(dx < 0 ? -ox / dx : (s.L - ox) / dx); if (dz > 0) G((s.P - oz) / dz);
  if (s.pente) { const p = s.pente; const den = dy - dz * p.tan; const k = (p.v0 + (oz - p.w0) * p.tan - oy) / den; const w = oz + dz * k; if (den !== 0 && w < p.w0 + 3) G(k); }
  if (dz < 0 && s.arc) { // mur bombe vers la piece : cylindre de rayon r, tangent a w=0 aux extremites
    const r = s.arc.r, fl = r - Math.sqrt(r * r - s.L * s.L / 4), cw = fl - r; const x = ox - s.L / 2, z = oz - cw, a = dx * dx + dz * dz, b = x * dx + z * dz, q = x * x + z * z - r * r, D = b * b - a * q; if (D > 0) G((-b - Math.sqrt(D)) / a); }
  if (dz < 0) { const k = -oz / dz, u = ox + dx * k, v = oy + dy * k; const dans = (b?: Boite) => !!b && u > b.u[0] && u < b.u[1] && v > b.v[0] && v < b.v[1];
    if (k <= t) { if (dans(s.vitre)) return NaN; if (dans(s.miroir) && prof === 0) return k + toucher(s, u, v, 1e-4, dx, dy, -dz, 1);
      const c = s.creux; if (c && dans(c)) return Math.min((c.w[0] - oz) / dz, ((dx > 0 ? c.u[1] : c.u[0]) - ox) / dx, dy > 0 ? (c.v[1] - oy) / dy : (c.v[0] - oy) / dy); G(k); } }
  return t; }
const L = 192, H = 256, F = 193;
function flouter(z: Float32Array, s: number) { if (s <= 0) return z; const R = Math.ceil(2.5 * s), w = Array.from({ length: 2 * R + 1 }, (_, a) => Math.exp(-((a - R) ** 2) / (2 * s * s)));
  const P = (src: Float32Array, dx: number, dy: number) => { const o = new Float32Array(L * H).fill(NaN); for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) { if (!(src[j * L + i] > 0)) continue; let a = 0, b = 0; for (let e = -R; e <= R; e++) { const ii = i + e * dx, jj = j + e * dy; if (ii < 0 || jj < 0 || ii >= L || jj >= H) continue; const y = src[jj * L + ii]; if (y > 0) { a += w[e + R] / y; b += w[e + R]; } } o[j * L + i] = b / a; } return o; }; return P(P(z, 1, 0), 0, 1); }
export function memoire(s: Scene, h: Hz, r: Reg) {
  const yaw = h.entre(0, Math.PI), cy = Math.cos(yaw), sy = Math.sin(yaw), ph = [h.nu() * 9, h.nu(), h.nu() * 9];
  const cases = new Map<number, { n: number; x0: number; z0: number; deux: boolean; lot: number[][] }>();
  const fg = Array.from({ length: 900 }, () => h.bruit(r.fixe)); const sens = h.nu() < 0.5 ? 1 : -1; const lots = Math.max(1, Math.ceil(r.images / r.passages));
  for (let n = 0, gl = [0, 0, 0]; n < r.images; n++) {
    const pas = Math.floor(n / lots); if (n % lots === 0) gl = [0, 1, 2].map(() => (pas === 0 && !s.zone ? 0 : h.entre(-r.derive, r.derive)));
    const k = ((n % lots) + h.nu()) / lots; const zu = s.zone ? s.zone(pas) : [0.4, s.L - 0.4];
    const o: V3 = [Math.min(s.L - 0.35, Math.max(0.35, zu[0] + (zu[1] - zu[0]) * ((pas % 2 ? -sens : sens) > 0 ? k : 1 - k))), h.entre(1.35, 1.55), Math.min(s.P - 0.3, h.entre(1.4, 2.4))];
    for (const b of s.b) if (o[0] > b.u[0] - 0.2 && o[0] < b.u[1] + 0.2 && b.w[1] > o[2] - 0.3) o[2] = Math.min(s.P - 0.2, b.w[1] + 0.4);
    const vis: V3 = [o[0] + h.entre(-0.9, 0.9), r.bas + (r.haut - r.bas) * (0.5 + 0.5 * Math.sin(n * 1.9 + sens)), 0];
    let f = [vis[0] - o[0], vis[1] - o[1], -o[2]]; const nf = Math.hypot(f[0], f[1], f[2]); f = f.map((x) => x / nf); let d = [-f[2], 0, f[0]]; const nd = Math.hypot(d[0], d[2]); d = d.map((x) => x / nd);
    const c = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]];
    const D = (i: number, j: number): V3 => { const x = (i + 0.5 - L / 2) / F, y = -(j + 0.5 - H / 2) / F; return [f[0] + d[0] * x + c[0] * y, f[1] + d[1] * x + c[1] * y, f[2] + d[2] * x + c[2] * y]; };
    const z0 = new Float32Array(L * H); const pp = r.flou > 0 ? 1 : 2, i0 = pp === 1 ? 0 : 1 - (n % 2), j0 = pp === 1 ? 0 : 1 - ((n >> 1) % 2);
    for (let j = j0; j < H; j += pp) for (let i = i0; i < L; i += pp) { const e = D(i, j); z0[j * L + i] = toucher(s, o[0], o[1], o[2], e[0], e[1], e[2]); }
    const z = flouter(z0, r.flou);
    const [A, B] = [Math.ceil(L / 9) + 2, Math.ceil(H / 9) + 2], g = Float32Array.from({ length: A * B }, () => h.bruit(r.lent));
    for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) { const x = i / 9, y = j / 9, a = x | 0, b = y | 0, fx = x - a, fy = y - b; z[j * L + i] += (g[b * A + a] * (1 - fx) + g[b * A + a + 1] * fx) * (1 - fy) + (g[(b + 1) * A + a] * (1 - fx) + g[(b + 1) * A + a + 1] * fx) * fy + h.bruit(r.grain); }
    for (let j = 3 + ((n >> 1) % 2); j < H - 3; j += 2) for (let i = 3 + (n % 2); i < L - 3; i += 2) { const m = j * L + i, y = z[m]; if (!(y > 0.3 && y < 3.5)) continue; const a = z[m + 2], b = z[m - 2], bb = z[m + 2 * L], hh = z[m - 2 * L];
      if (!(Math.abs(a + b - 2 * y) < 0.015 * y && Math.abs(bb + hh - 2 * y) < 0.015 * y && Math.abs(a - y) < 0.08 * y && Math.abs(bb - y) < 0.08 * y)) continue;
      const e = D(i, j), P = (ii: number, jj: number, q: number) => { const w = D(ii, jj); return [w[0] * q, w[1] * q, w[2] * q]; }; const q0 = P(i + 2, j, a), q1 = P(i - 2, j, b), q2 = P(i, j - 2, hh), q3 = P(i, j + 2, bb);
      const x = [q0[0] - q1[0], q0[1] - q1[1], q0[2] - q1[2]], w = [q2[0] - q3[0], q2[1] - q3[1], q2[2] - q3[2]]; const N = [x[1] * w[2] - x[2] * w[1], x[2] * w[0] - x[0] * w[2], x[0] * w[1] - x[1] * w[0]]; const nn = Math.hypot(N[0], N[1], N[2]);
      const couche = N[1] * N[1] > 0.5 * nn * nn; if (couche && N[1] > 0) continue;
      let pu = o[0] + e[0] * y, pv = o[1] + e[1] * y, pw = o[2] + e[2] * y; const fx = fg[((Math.floor(pu / 0.18) % 30 + 30) % 30) * 30 + ((Math.floor(pv / 0.18) % 30 + 30) % 30)]; pw += fx; pu += gl[0]; pv += gl[1]; pw += gl[2];
      const X = pu * cy - pw * sy + ph[0], Z = pu * sy + pw * cy + ph[2]; const key = ((Math.floor(X / 0.05) + 1000) * 256 + Math.floor((pv + ph[1]) / 0.05) + 40) * 4096 + Math.floor(Z / 0.05) + 1000;
      let q = cases.get(key); if (!q) cases.set(key, (q = { n: 0, x0: o[0], z0: o[2], deux: false, lot: [] })); if (Math.hypot(o[0] - q.x0, o[2] - q.z0) >= 0.5) q.deux = true; q.n++;
      const pl = q.lot.length < 5 ? q.lot.length : Math.floor(h.nu() * q.n); if (pl < 5) q.lot[pl] = [pu, pv, pw, couche ? NaN : Math.atan2(N[2], N[0])]; } }
  return cases; }
export function devant(s: Scene, h: Hz, r: Reg) {
  const m = memoire(s, h, r), { dw, an, d0, d1 } = s.cadre, long = s.L + d1 - d0, C = new Map<number, number>(); const [ca, sa] = [Math.cos(an), Math.sin(an)];
  for (const q of m.values()) for (const [pu, pv, pw, az] of q.lot) { if (Number.isNaN(az)) continue; const x = pu - s.L / 2, z = pw - dw, u = x * ca + z * sa + s.L / 2 - d0, w = z * ca - x * sa; if (u < 0 || u >= long || pv < 0 || pv >= 3.2 || w < -0.4 || w >= 0.88) continue; const a = az - an, sn = Math.sin(a), c = Math.cos(a), face = Math.abs(sn) >= 0.7071 ? (sn > 0 ? 0 : 1) : c > 0 ? 2 : 3;
    const k = Math.floor(u / 0.02) + 1024 * Math.floor(pv / 0.1) + 32768 * Math.floor((w + 0.4) / 0.01) + 4194304 * face + (q.deux ? 0 : 134217728); C.set(k, Math.min(7, (C.get(k) ?? 0) + 1)); }
  const o = Buffer.alloc(C.size * 4); let i = 0; for (const [k, n] of C) { o.writeUInt32LE((k + n * 16777216) >>> 0, i); i += 4; }
  return { id: 'm', longueur: long, hauteur: s.H, cote: 1, cases: o.toString('base64'), n: C.size, casesMem: m.size, baies: s.baies.map((x) => x.map((y) => Math.round((y - d0) * 1000))), meubles: s.meubles.map((x) => x.map((y) => Math.round((y - d0) * 1000))) }; }
