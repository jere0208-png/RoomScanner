jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));
import { useScanStore } from '../src/store/scanStore';
import { roomParts, massifsTechniques } from '../src/geometry/floorplan';
import { hasard } from '../tools/epreuves/scenesDuScan';
type P = [number, number]; type H = ReturnType<typeof hasard>;
const st = () => useScanStore.getState(); const id = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
const aire = (p: P[]) => Math.abs(p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;
const R = (x0: number, z0: number, x1: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
interface S { pieces: P[][]; murs?: [P, P][]; baies?: [string, P, P][]; sauf?: (a: P, b: P) => boolean; passe?: (p: P, k: number, i: number) => P; double?: number }
let bruit = 0.007;
function rendre(s: S, h: H) { let k = 1; const out: any[] = [];
  const seg = (type: string, [ax, az]: P, [bx, bz]: P, ht = 2.5, y = 0) => { const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; out.push({ id: id(k++), type, category: type, confidence: 'high', length: L, height: ht, transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, y, (az + bz) / 2, 1] }); };
  const n = (p: P): P => [p[0] + h.bruit(bruit), p[1] + h.bruit(bruit)]; const T = s.passe ?? ((p: P) => p);
  for (let d = 0; d < (s.double ?? 1); d++) { s.pieces.forEach((p, i) => p.forEach((q, j) => { const r = p[(j + 1) % p.length]; if (s.sauf?.(q, r)) return; seg('wall', T(n(q), d, i), T(n(r), d, i)); })); (s.murs ?? []).forEach(([a, b]) => seg('wall', T(n(a), d, 0), T(n(b), d, 0))); }
  (s.baies ?? []).forEach(([t, a, b]) => t === 'window' ? seg(t, a, b, 1.2, 0.2) : seg(t, a, b, 2.04, -0.23)); return out; }
const finir = (surfaces: any[]) => { st().reset(); useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never); st().finalize({ modelPath: '', passages: 1, objects: [], surfaces } as never); const ps = roomParts(st().walls, st().rooms as never); let m = -1; try { m = +massifsTechniques(st().walls, st().openings, st().rooms as never).reduce((t, c) => t + aire(c.map((p) => [p.x, p.z] as P)), 0).toFixed(2); } catch { /* rien */ } return { a: ps.map((x) => (x.surface?.exact ? +x.surface.area.toFixed(3) : -1)).sort((x, y) => y - x), n: st().walls.length, o: st().openings.length, m }; };
/** e : cloison ; sejour, cuisine, couloir, deux chambres. */
const T5 = (h: H, e: number, biais = 0): S => { const [a, b, c, d] = [h.entre(4, 5.2), h.entre(3, 3.8), h.entre(2.6, 3.4), h.entre(1, 1.3)], X = a + e + c, B = b + 2 * e + d, [zc, zd] = [b + e / 2, b + 1.5 * e + d];
  const s: S = { pieces: [R(0, 0, a, b), R(a + e, 0, X, b), R(0, b + e, X, b + e + d), R(0, B, X / 2 - e / 2, B + 3), R(X / 2 + e / 2, B, X, B + 3)], baies: [['door', [1, zc], [1.8, zc]], ['door', [a + 1, zc], [a + 1.8, zc]], ['door', [1, zd], [1.8, zd]], ['door', [X / 2 + 1, zd], [X / 2 + 1.8, zd]], ['window', [1.5, 0], [2.7, 0]]] };
  if (biais) { const c0 = Math.cos(biais), s0 = Math.sin(biais), r = (p: P): P => [p[0] * c0 - p[1] * s0, p[0] * s0 + p[1] * c0]; s.pieces = s.pieces.map((p) => p.map(r)); s.baies = s.baies!.map(([t, p, q]) => [t, r(p), r(q)]); } return s; };
const tour = (h: H, L = 6, W = 4): P[] => R(0, 0, h.entre(L - 0.8, L + 0.8), h.entre(W - 0.5, W + 0.5));
/** Une cloison qui finit dans la piece : le contour la contourne. */
const fin = (h: H, e: number, l: number): S => { const [, , [X, W]] = tour(h) as any; const x = h.entre(2.2, 3.2); return { pieces: [[[0, 0], [x, 0], [x, l], [x + e, l], [x + e, 0], [X, 0], [X, W], [0, W]]] }; };

/** Un rectangle dont un angle et/ou un mur porte un decroche, au hasard. */
const orne = (h: H, [x0, z0, x1, z1]: number[], pa: number, ps: number, sain: (x: number, z: number) => boolean): P[] => {
  const C: P[] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], out: P[] = [];
  C.forEach((c, k) => { const p = C[(k + 3) % 4], n = C[(k + 1) % 4], u = (a: P, b: P): P => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }; const [e, f] = [u(c, p), u(c, n)], L = Math.hypot(n[0] - c[0], n[1] - c[1]); const at = (s: number, t: number): P => [c[0] + e[0] * s + f[0] * t, c[1] + e[1] * s + f[1] * t];
    const w = h.entre(0.15, 0.7), d = h.entre(0.05, 0.4); if (h.nu() < pa && L > 2 && sain(...at(w, d))) out.push(at(w, 0), at(w, d), at(0, d)); else out.push(c);
    if (h.nu() < ps && L > 2.4) { const t = h.entre(0.9, L - 1.5), lw = h.entre(0.15, 0.6), av = h.entre(0.05, 0.35); if (sain(...at(0, t + lw / 2))) out.push(at(0, t), at(av, t), at(av, t + lw), at(0, t + lw)); } }); return out; };
const orneT5 = (h: H, e: number, pa: number, ps: number, tourne = 0): S => { const s = T5(h, e); const portes = s.baies!.map(([, p, q]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]); const sain = (x: number, z: number) => portes.every(([a, b]) => Math.hypot(a - x, b - z) > 1.3); s.pieces = s.pieces.map((p, i) => i === 2 ? p : orne(h, [p[0][0], p[0][1], p[2][0], p[2][1]], pa, ps, sain));
  if (tourne) { const c0 = Math.cos(tourne), s0 = Math.sin(tourne), r = (p: P): P => [p[0] * c0 - p[1] * s0, p[0] * s0 + p[1] * c0]; s.pieces = s.pieces.map((p) => p.map(r)); s.baies = s.baies!.map(([t, p, q]) => [t, r(p), r(q)]); } return s; };
const CAS: Record<string, (h: H) => S> = {};
for (const [n, e0, e1] of [['5-10', 0.05, 0.1], ['10-20', 0.1, 0.2], ['20-44', 0.2, 0.44]] as [string, number, number][]) { CAS[`hasard, gaines partout, cloisons ${n}`] = (h) => orneT5(h, h.entre(e0, e1), 0.3, 0); CAS[`hasard, poteaux partout, cloisons ${n}`] = (h) => orneT5(h, h.entre(e0, e1), 0, 0.3); CAS[`hasard, les deux, cloisons ${n}`] = (h) => orneT5(h, h.entre(e0, e1), 0.2, 0.2); }
CAS['hasard, tourne 25 deg'] = (h) => orneT5(h, h.entre(0.06, 0.15), 0.2, 0.2, 0.44);
CAS['hasard, joues sautees'] = (h) => ({ ...orneT5(h, h.entre(0.06, 0.15), 0.2, 0.2), sauf: (p, r) => Math.hypot(p[0] - r[0], p[1] - r[1]) < 0.3 });
CAS['hasard, derive par piece +-3'] = (h) => { const s = orneT5(h, h.entre(0.06, 0.15), 0.2, 0.2), o = s.pieces.map((): P => [h.entre(-0.03, 0.03), h.entre(-0.03, 0.03)]); return { ...s, passe: (p, _d, i) => [p[0] + o[i][0], p[1] + o[i][1]] }; };
CAS['hasard, deux passages +-3'] = (h) => { const s = orneT5(h, h.entre(0.06, 0.15), 0.2, 0.2), o = [0, 1].map((): P => [h.entre(-0.03, 0.03), h.entre(-0.03, 0.03)]); return { ...s, double: 2, passe: (p, d) => [p[0] + o[d][0], p[1] + o[d][1]] }; };
for (const [w, d] of [[1, 0.6], [0.6, 0.6], [0.9, 0.35], [0.6, 0.4], [0.6, 0.25], [0.4, 0.3], [1.5, 0.2]]) for (const ou of ['cloison', 'facade']) CAS[`placard ${w * 100}x${d * 100} porte ratee, contre ${ou}`] = (h) => { const s = T5(h, 0.08); const a = ou === 'cloison' ? s.pieces[0][1][0] : 0, k = ou === 'cloison' ? -1 : 1; s.baies = s.baies!.filter((b) => b[0] !== 'window'); s.murs = [[[a + k * w, 0], [a + k * w, d]], [[a + k * w, d], [a, d]]]; return s; };
for (const [w, d] of [[1, 0.6], [0.6, 0.4]]) CAS[`placard ${w * 100}x${d * 100} AVEC porte`] = (h) => { const s = T5(h, 0.08); const a = s.pieces[0][1][0]; s.murs = [[[a - w, 0], [a - w, d]], [[a - w, d], [a, d]]]; s.baies!.push(['door', [a - w + 0.08, d], [a - 0.05, d]]); return s; };
for (const [t, g0, g1] of [['30-38', 0.3, 0.38], ['41-45', 0.41, 0.45], ['45-55', 0.45, 0.55], ['55-70', 0.55, 0.7]] as [string, number, number][]) for (const q of ['milieu', 'milieu, porte', 'bord']) CAS[`passage ${t}, ${q}`] = (h) => { const [a, b, c, x, g] = [h.entre(3, 5), h.entre(3, 4), h.entre(2.6, 4), h.entre(0.8, 1.6), h.entre(g0, g1)]; return { pieces: [R(0, 0, a + c, b)], murs: q === 'bord' ? [[[a, g], [a, b]]] : [[[a, 0], [a, x]], [[a, x + g], [a, b]]], baies: q.includes('porte') ? [['door', [a, x], [a, x + g]]] : [] }; };
it('casse', () => { const out: any = {}; const N = Number(process.env.N ?? 40), G = Number(process.env.G ?? 5000); if (process.env.BRUIT) bruit = Number(process.env.BRUIT);
  const t0 = Date.now(); Object.entries(CAS).forEach(([nom, f], c) => { if (process.env.F && !new RegExp(process.env.F).test(nom)) return; out[nom] = []; for (let i = 0; i < N; i++) { const h = hasard(G + c * 1000 + i); const s = f(h); const surf = rendre(s, h); let r: any; try { r = finir(surf); } catch (e: any) { r = { a: [], n: 0, o: 0, m: 0, err: String(e.message) }; } out[nom].push({ v: s.pieces.map(aire).sort((x, y) => y - x), ...r }); } });
  out._ms = Date.now() - t0; require('fs').writeFileSync(process.env.SORTIE!, JSON.stringify(out)); }, 1800000);
