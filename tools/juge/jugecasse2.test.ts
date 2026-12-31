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

const DEC: Record<string, (a: number, b: number, w: number, av: number, x: number) => P[]> = {
  gaineFacade: (a, b, w, av) => [[0, 0], [a - w, 0], [a - w, av], [a, av], [a, b], [0, b]], gaineCloisons: (a, b, w, av) => [[0, 0], [a, 0], [a, b - av], [a - w, b - av], [a - w, b], [0, b]],
  saillieFacade: (a, b, w, av, x) => [[0, 0], [x, 0], [x, av], [x + w, av], [x + w, 0], [a, 0], [a, b], [0, b]], saillieCloison: (a, b, w, av) => [[0, 0], [a, 0], [a, 1], [a - av, 1], [a - av, 1 + w], [a, 1 + w], [a, b], [0, b]],
  doublageCloison: (a, b, _w, av) => [[0, 0], [a, 0], [a, 1], [a - av, 1], [a - av, b], [0, b]] };
const avec = (h: H, e: number, q: string, av0 = 0.13, av1 = 0.3, w0 = 0.31, w1 = 0.6): S => { const s = T5(h, e); const [a, b] = s.pieces[0][2]; s.pieces[0] = DEC[q](a, b, h.entre(w0, w1), h.entre(av0, av1), h.entre(2.9, 3.2)); return s; };
const CAS: Record<string, (h: H) => S> = {};
for (const q of Object.keys(DEC)) { for (const [n, e0, e1] of [['7-10', 0.07, 0.1], ['12-20', 0.12, 0.2], ['20-44', 0.2, 0.44]] as [string, number, number][]) CAS[`${q}, cloisons ${n}`] = (h) => avec(h, h.entre(e0, e1), q);
  CAS[`${q}, avancee 6-12`] = (h) => avec(h, h.entre(0.07, 0.1), q, 0.06, 0.12); CAS[`${q}, avancee 30-60, large 60-100`] = (h) => avec(h, h.entre(0.07, 0.1), q, 0.3, 0.6, 0.6, 1);
  CAS[`${q}, large 15-30`] = (h) => avec(h, h.entre(0.07, 0.1), q, 0.13, 0.3, 0.15, 0.3);
  CAS[`${q}, derive par piece +-4`] = (h) => { const s = avec(h, h.entre(0.07, 0.12), q), o = s.pieces.map((): P => [h.entre(-0.04, 0.04), h.entre(-0.04, 0.04)]); return { ...s, passe: (p, _d, i) => [p[0] + o[i][0], p[1] + o[i][1]] }; };
  CAS[`${q}, deux passages +-3`] = (h) => { const s = avec(h, h.entre(0.07, 0.12), q), o = [0, 1].map((): P => [h.entre(-0.03, 0.03), h.entre(-0.03, 0.03)]); return { ...s, double: 2, passe: (p, d) => [p[0] + o[d][0], p[1] + o[d][1]] }; };
  CAS[`${q}, joues sautees`] = (h) => { const s = avec(h, h.entre(0.07, 0.1), q); return { ...s, sauf: (p, r) => Math.hypot(p[0] - r[0], p[1] - r[1]) < 0.305 }; }; }
CAS['poteau dos a dos sur la cloison'] = (h) => { const [a, b, c, e, x, w, p, r] = [h.entre(3, 5), h.entre(3, 4), h.entre(2.6, 4), h.entre(0.07, 0.15), h.entre(0.8, 1.6), h.entre(0.3, 0.6), h.entre(0.1, 0.25), h.entre(0.1, 0.25)]; return { pieces: [[[0, 0], [a, 0], [a, x], [a - p, x], [a - p, x + w], [a, x + w], [a, b], [0, b]], [[a + e, 0], [a + e + c, 0], [a + e + c, b], [a + e, b], [a + e, x + w], [a + e + r, x + w], [a + e + r, x], [a + e, x]]] }; };
CAS['cloison en baionnette 10-40 (les deux faces)'] = (h) => { const [a, b, c, e, x, p] = [h.entre(3, 5), h.entre(3, 4), h.entre(2.6, 4), h.entre(0.07, 0.15), h.entre(1, 2), h.entre(0.1, 0.4)]; return { pieces: [[[0, 0], [a, 0], [a, x], [a + p, x], [a + p, b], [0, b]], [[a + e, 0], [a + e + c, 0], [a + e + c, b], [a + p + e, b], [a + p + e, x - e], [a + e, x - e]]] }; };
CAS['mur porteur puis cloison (30 puis 8), meme nu'] = (h) => { const [a, b, c, x] = [h.entre(3, 5), h.entre(3, 4), h.entre(2.6, 4), h.entre(1, 2)]; const E = h.entre(0.2, 0.4), e = h.entre(0.07, 0.1); return { pieces: [R(0, 0, a, b), [[a + E, 0], [a + E + c, 0], [a + E + c, b], [a + e, b], [a + e, x], [a + E, x]]] }; };
CAS['fin de cloison posee sur un decroche de facade'] = (h) => { const [a, b, c, e, p] = [h.entre(3, 5), h.entre(3, 4), h.entre(2.6, 4), h.entre(0.07, 0.15), h.entre(0.08, 0.4)]; return { pieces: [R(0, 0, a, b), R(a + e, -p, a + e + c, b)] }; };
for (const [t, g0, g1] of [['25-30', 0.25, 0.3], ['31-39', 0.31, 0.39], ['46-60', 0.46, 0.6]] as [string, number, number][]) CAS[`epi deux faces a ${t} du mur d en face`] = (h) => { const [X, W, x, e] = [h.entre(5, 6.5), h.entre(2.4, 3.6), h.entre(2.2, 3), h.entre(0.07, 0.15)], l = W - h.entre(g0, g1); return { pieces: [[[0, 0], [x, 0], [x, l], [x + e, l], [x + e, 0], [X, 0], [X, W], [0, W]]] }; };
const bloc = (h: H, w: number, d: number, porte: boolean): S => { const [X, W] = [h.entre(4, 6), h.entre(3, 4)], e = 0.08; const s: S = { pieces: [[[0, 0], [X - w - e, 0], [X - w - e, d + e], [X, d + e], [X, W], [0, W]], R(X - w, 0, X, d)] }; if (porte) s.baies = [['door', [X - w + 0.02, d + e / 2], [X - 0.05, d + e / 2]]]; return s; };
CAS['placard d angle 100x60, sans porte'] = (h) => bloc(h, 1, 0.6, false); CAS['placard d angle 100x60, porte'] = (h) => bloc(h, 1, 0.6, true); CAS['placard/WC 90x130, sans porte'] = (h) => bloc(h, 0.9, 1.3, false);
CAS['placard d angle en un trait, sans porte'] = (h) => { const [X, W] = [h.entre(4, 6), h.entre(3, 4)]; return { pieces: [R(0, 0, X, W)], murs: [[[X - 1, 0], [X - 1, 0.6]], [[X - 1, 0.6], [X, 0.6]]] }; };
CAS['placard en un trait, derriere une cloison'] = (h) => { const s = T5(h, 0.08); const [a] = s.pieces[0][1]; s.murs = [[[a - 1, 0], [a - 1, 0.6]], [[a - 1, 0.6], [a, 0.6]]]; return s; };

if (process.env.FIN) { for (const k of Object.keys(CAS)) delete CAS[k];
 for (const [q, nom] of [['doublageCloison', 'doublage cloison'], ['saillieCloison', 'poteau cloison'], ['gaineCloisons', 'gaine cloisons'], ['gaineFacade', 'gaine facade']]) for (const [p0, p1] of [[0.03, 0.05], [0.05, 0.07], [0.07, 0.09], [0.09, 0.11], [0.11, 0.13], [0.13, 0.16]]) for (const [en, e0, e1] of [['5-7', 0.05, 0.07], ['7-10', 0.07, 0.1], ['15-20', 0.15, 0.2]] as [string, number, number][]) CAS[`${nom} av ${Math.round(p0 * 100)}-${Math.round(p1 * 100)} cloison ${en}`] = (h) => avec(h, h.entre(e0, e1), q, p0, p1); }
it('casse', () => { const out: any = {}; const N = Number(process.env.N ?? 40), G = Number(process.env.G ?? 5000); if (process.env.BRUIT) bruit = Number(process.env.BRUIT);
  const t0 = Date.now(); Object.entries(CAS).forEach(([nom, f], c) => { if (process.env.F && !new RegExp(process.env.F).test(nom)) return; out[nom] = []; for (let i = 0; i < N; i++) { const h = hasard(G + c * 1000 + i); const s = f(h); const surf = rendre(s, h); let r: any; try { r = finir(surf); } catch (e: any) { r = { a: [], n: 0, o: 0, m: 0, err: String(e.message) }; } out[nom].push({ v: s.pieces.map(aire).sort((x, y) => y - x), ...r }); } });
  out._ms = Date.now() - t0; require('fs').writeFileSync(process.env.SORTIE!, JSON.stringify(out)); }, 1800000);
