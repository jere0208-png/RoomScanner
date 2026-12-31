/** ESSAI, jamais fusionné : logements du contre-expert, rendus comme RoomPlan, passés par le vrai `finalize`. */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));
import { useScanStore } from '../src/store/scanStore';
import { roomParts, massifsTechniques } from '../src/geometry/floorplan';
import { RETOURS_LUS } from '../src/geometry/retoursPoses';

type P = [number, number];
type Al = ReturnType<typeof alea>;
function alea(g: number) {
  let s = (g * 2654435761) >>> 0;
  const nu = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = 0; i < 5; i++) nu();
  return { nu, e: (a: number, b: number) => a + (b - a) * nu(), g: (s0: number) => s0 * Math.sqrt(-2 * Math.log(1 - nu())) * Math.cos(2 * Math.PI * nu()), un: <T,>(l: T[]) => l[Math.floor(nu() * l.length)] };
}
const st = () => useScanStore.getState();
const id = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
const R = (x0: number, z0: number, x1: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

interface Piece { nom: string; c: P[]; dans?: P; /** Pas entré : ses faces n'existent pas au relevé. */ cache?: boolean }
interface Lgt { pieces: Piece[]; baies: [string, P, P][]; bouts?: { a: P; b: P; e: number; mode: 'trois' | 'deux' | 'un' }[]; /** Traits que RoomPlan invente. */ faux?: [P, P][]; sauf?: (a: P, b: P, piece: number) => boolean; lus?: (murs: any[]) => any[]; unTrait?: boolean; info?: any }
interface Defauts { bruit: number; derive?: number; tourne?: number; echelle?: number; murFaux?: number; biais?: boolean }

const centre = (c: P[]): P => [c.reduce((s, p) => s + p[0], 0) / c.length, c.reduce((s, p) => s + p[1], 0) / c.length];
function rendre(l: Lgt, h: Al, d: Defauts) {
  const out: any[] = []; let k = 1; const th = d.biais ? h.e(0, Math.PI) : 0; const [C, Sn] = [Math.cos(th), Math.sin(th)];
  const G = ([x, z]: P): P => [x * C - z * Sn, x * Sn + z * C];
  const seg = (type: string, a0: P, b0: P, ht: number, y: number) => { const [a, b] = [G(a0), G(b0)]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.01) return; const [ux, uz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; out.push({ id: id(k++), type, category: type, confidence: 'high', length: L, height: ht, transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, 1] }); };
  const n = ([x, z]: P): P => [x + h.g(d.bruit), z + h.g(d.bruit)];
  const vus: { a: P; b: P }[] = [];
  l.pieces.forEach((p, i) => {
    const [cx, cz] = centre(p.c); const [t, dx, dz, s] = [h.g(((d.tourne ?? 0) * Math.PI) / 180), h.g((d.derive ?? 0) / 1.5), h.g((d.derive ?? 0) / 1.5), 1 + h.g(d.echelle ?? 0)];
    const T = ([x, z]: P): P => { const [u, v] = [(x - cx) * s, (z - cz) * s]; return [cx + dx + u * Math.cos(t) - v * Math.sin(t), cz + dz + u * Math.sin(t) + v * Math.cos(t)]; };
    const sauteLe = d.murFaux ? Math.floor(h.nu() * p.c.length) : -1, decal = d.murFaux ? h.un([-1, 1]) * d.murFaux : 0;
    // Un mur mal placé : ses deux coins se décalent en travers, les voisins le suivent.
    const c = p.c.map((q) => [...q] as P);
    if (sauteLe >= 0) { const [a, b] = [p.c[sauteLe], p.c[(sauteLe + 1) % p.c.length]]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const v: P = [(-(b[1] - a[1]) / L) * decal, ((b[0] - a[0]) / L) * decal]; for (const j of [sauteLe, (sauteLe + 1) % p.c.length]) c[j] = [c[j][0] + v[0], c[j][1] + v[1]]; }
    c.forEach((q, j) => { const r = c[(j + 1) % c.length]; const [qa, qb] = [n(T(q)), n(T(r))]; if (p.cache || l.sauf?.(p.c[j], p.c[(j + 1) % c.length], i)) return;
      if (l.unTrait) { const [ux, uz] = [r[0] - q[0], r[1] - q[1]], L = Math.hypot(ux, uz); if (vus.some((v) => { const [vx, vz] = [v.b[0] - v.a[0], v.b[1] - v.a[1]], M = Math.hypot(vx, vz); if (Math.abs(ux * vx + uz * vz) < 0.99 * L * M) return false; const m = [(q[0] + r[0]) / 2 - v.a[0], (q[1] + r[1]) / 2 - v.a[1]]; const t0 = (m[0] * vx + m[1] * vz) / M; return Math.abs(m[0] * vz - m[1] * vx) / M < 0.3 && t0 - L / 2 > -0.1 && t0 + L / 2 < M + 0.1; })) return; vus.push({ a: q, b: r }); }
      seg('wall', qa, qb, 2.5, 0); });
  });
  for (const b of l.bouts ?? []) { const L = Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]); const [nx, nz] = [(-(b.b[1] - b.a[1]) / L) * (b.e / 2), ((b.b[0] - b.a[0]) / L) * (b.e / 2)];
    const [a1, a2, b1, b2]: P[] = [[b.a[0] + nx, b.a[1] + nz], [b.a[0] - nx, b.a[1] - nz], [b.b[0] + nx, b.b[1] + nz], [b.b[0] - nx, b.b[1] - nz]];
    if (b.mode === 'un') seg('wall', n(b.a), n(b.b), 2.5, 0); else { seg('wall', n(a1), n(b1), 2.5, 0); if (b.mode === 'trois') seg('wall', n(b1), n(b2), 2.5, 0); seg('wall', n(b2), n(a2), 2.5, 0); } }
  for (const [a, b] of l.faux ?? []) seg('wall', n(a), n(b), 2.5, 0);
  for (const [t, a, b] of l.baies) if (t === 'window') seg(t, a, b, 1.2, 0.2); else seg(t, a, b, 2.04, -0.23);
  return { surfaces: out, G };
}

function finir(surfaces: any[], lus?: any[]) {
  st().reset(); useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  RETOURS_LUS.tracer = !!lus;
  st().finalize({ modelPath: '', passages: 1, objects: [], surfaces, ...(lus ? { retours: lus } : {}) } as never);
  RETOURS_LUS.tracer = false;
  const f = (x: number) => +x.toFixed(3); const [W, O] = [st().walls, st().openings];
  let m: number[][][] = []; try { m = massifsTechniques(W, O, st().rooms as never).map((c) => c.map((p) => [f(p.x), f(p.z)])); } catch { /* rien */ }
  return { r: roomParts(W, st().rooms as never).map((p) => ({ x: p.surface?.exact ? 1 : 0, a: f(p.surface?.area ?? 0), p: (p.surface?.pts ?? []).map((q) => [f(q.x), f(q.z)]) })), w: W.map((w) => [f(w.a.x), f(w.a.z), f(w.b.x), f(w.b.z), f(w.epaisseur ?? 0)]), o: O.map((w) => [f(w.a.x), f(w.a.z), f(w.b.x), f(w.b.z)]), m };
}

/* ---------- Plans : grille 2 x 2, et couloir central ---------- */
interface Opt { e?: [number, number]; recule?: number[] }
/** Quatre pièces autour d'une croix ; `recule` : la façade (z = 0) des pièces du haut. */
function grille(h: Al, o: Opt = {}): Lgt { const [e0, e1] = o.e ?? [0.07, 0.12]; const [e, f] = [h.e(e0, e1), h.e(e0, e1)]; const [a, b, c, d] = [h.e(2.8, 5), h.e(2.4, 4), h.e(2.6, 4), h.e(2.5, 3.8)]; const [X, Z] = [a + e + b, c + f + d]; const r = o.recule ?? [0, 0];
  return { pieces: [{ nom: 'A', c: R(0, r[0], a, c) }, { nom: 'B', c: R(a + e, r[1], X, c) }, { nom: 'C', c: R(0, c + f, a, Z) }, { nom: 'D', c: R(a + e, c + f, X, Z) }],
    baies: [['door', [0.5, c + f / 2], [1.3, c + f / 2]], ['door', [a + e / 2, c + f + 0.8], [a + e / 2, c + f + 1.6]], ['door', [X - 1.4, c + f / 2], [X - 0.6, c + f / 2]], ['window', [0.9, r[0]], [2, r[0]]], ['window', [0, c + f + 0.7], [0, c + f + 1.8]]], info: { a, b, c, d, e, f } }; }
/** Trois pièces en haut, le couloir, deux en bas. */
function couloir(h: Al, o: Opt = {}): Lgt { const [e0, e1] = o.e ?? [0.07, 0.12]; const e = h.e(e0, e1), f = h.e(e0, e1); const [a, b, c] = [h.e(2.6, 3.8), h.e(1.6, 2.6), h.e(2.6, 3.8)], [p, q, s] = [h.e(2.6, 3.8), h.e(0.95, 1.4), h.e(2.6, 3.6)]; const X = a + b + c + 2 * e, r = o.recule ?? [0, 0, 0]; const x = h.e(3, X - 3), z1 = p + f, z2 = z1 + q, z3 = z2 + f;
  return { pieces: [{ nom: 'U', c: R(0, r[0], a, p) }, { nom: 'V', c: R(a + e, r[1], a + e + b, p) }, { nom: 'W', c: R(a + b + 2 * e, r[2], X, p) }, { nom: 'K', c: R(0, z1, X, z2) }, { nom: 'Y', c: R(0, z3, x, z3 + s) }, { nom: 'Z', c: R(x + e, z3, X, z3 + s) }],
    baies: [['door', [0.6, p + f / 2], [1.4, p + f / 2]], ['door', [a + e + 0.4, p + f / 2], [a + e + 1.13, p + f / 2]], ['door', [X - 1.5, p + f / 2], [X - 0.7, p + f / 2]], ['door', [0.6, z2 + f / 2], [1.4, z2 + f / 2]], ['door', [X - 1.5, z2 + f / 2], [X - 0.7, z2 + f / 2]], ['window', [0.8, r[0]], [1.9, r[0]]], ['window', [0.8, z3 + s], [1.9, z3 + s]]], info: { a, b, c, p, q, s, e, f, x, X } }; }
const plan = (h: Al, o: Opt = {}) => (h.nu() < 0.5 ? grille(h, o) : couloir(h, o));

type Cas = (h: Al) => [Lgt, Defauts];
const CAS: Record<string, Cas> = {};
const B7 = { bruit: 0.007, biais: true }, B15 = { bruit: 0.015, biais: true };

/* ---------- 1. Façade décalée ---------- */
for (const [n, s0, s1] of [['10', 0.1, 0.105], ['12', 0.115, 0.125], ['15', 0.145, 0.155], ['20', 0.19, 0.21], ['30', 0.27, 0.33]] as [string, number, number][]) for (const [bn, B] of [['7mm', B7], ['15mm', B15]] as [string, Defauts][]) {
  CAS[`F1 vraie ${n} cm, grille, ${bn}`] = (h) => { const s = h.e(s0, s1); return [grille(h, { recule: h.un([[0, s], [s, 0]]) }), B]; };
  CAS[`F1 vraie ${n} cm, piece du milieu, ${bn}`] = (h) => { const s = h.e(s0, s1); return [couloir(h, { recule: h.un([[0, s, 0], [s, 0, s]]) }), B]; }; }
/** Le dressing entre deux pièces, sa façade décalée ; il ne va pas jusqu'au fond, un placard non plus. */
const dressing = (h: Al, large: [number, number], prof: [number, number], s: number, ferme: boolean): Lgt => { const e = h.e(0.06, 0.1), [a, b] = [h.e(3, 4.5), h.e(2.6, 4)], w = h.e(...large), d = h.e(...prof), c = h.e(3, 4); // séjour en L autour du dressing, chambre à droite
  const x0 = a, x1 = a + w, z = s + d; const A: P[] = [[0, 0], [x0 - e, 0], [x0 - e, z + e], [x1, z + e], [x1, c], [0, c]]; const D = R(x0, s, x1, z), Bp = R(x1 + e, 0, x1 + e + b, c); const pl = Math.min(0.8, w - 0.15);
  return { pieces: [{ nom: 'A', c: A, dans: [0.5, 0.5] }, { nom: 'Dr', c: D, cache: ferme }, { nom: 'B', c: Bp }], baies: [['door', [x0 + 0.08, z + e / 2], [x0 + 0.08 + pl, z + e / 2]], ['door', [x1 + e / 2, c - 0.95], [x1 + e / 2, c - 0.15]], ['window', [0.6, 0], [1.8, 0]]] }; };
for (const [n, w, d] of [['dressing 130-200', [1.3, 2], [1.4, 2]], ['placard profond 60', [1, 2], [0.55, 0.65]]] as [string, [number, number], [number, number]][]) for (const [sn, s0, s1] of [['0', 0, 0], ['+12', 0.115, 0.125], ['+18', 0.17, 0.19], ['-12', -0.125, -0.115], ['-18', -0.19, -0.17]] as [string, number, number][]) for (const [bn, B] of [['7mm', B7], ['15mm', B15]] as [string, Defauts][]) CAS[`F1 ${n} decale ${sn}, ${bn}`] = (h) => [dressing(h, w, d, h.e(s0, s1), false), B];
for (const [n, D] of [['rien', {}], ['derive 2', { derive: 0.02 }], ['derive 4', { derive: 0.04 }], ['tourne 0.5', { tourne: 0.5 }], ['tourne 1', { tourne: 1 }], ['echelle 1%', { echelle: 0.01 }], ['mur faux 3', { murFaux: 0.03 }], ['mur faux 5', { murFaux: 0.05 }], ['tout', { derive: 0.02, tourne: 0.5, echelle: 0.005, murFaux: 0.02 }]] as [string, Partial<Defauts>][]) for (const [bn, B] of [['7mm', B7], ['15mm', B15]] as [string, Defauts][]) { CAS[`N0 aucun decroche, ${n}, ${bn}`] = (h) => [plan(h, { e: h.un([[0.05, 0.1], [0.1, 0.2], [0.2, 0.4]]) as [number, number] }), { ...B, ...D }]; }
CAS['N0 aucun decroche, vrai decalage 5 cm, 7mm'] = (h) => { const s = h.e(0.04, 0.06); return [couloir(h, { recule: h.un([[0, s, 0], [s, 0, s]]) }), B7]; };

/* ---------- 2. Bouts de cloison ---------- */
const avecBout = (h: Al, e: [number, number], l: [number, number], mode: 'trois' | 'deux' | 'un'): Lgt => { const g = plan(h); const p = g.pieces[g.pieces.length - 1].c; const [x0, z0, x1, z1] = [p[0][0], p[0][1], p[2][0], p[2][1]]; const ep = h.e(...e), L = Math.min(h.e(...l), z1 - z0 - 0.75); const x = h.e(x0 + 0.9, x1 - 0.9); // part de la façade du bas
  g.bouts = [{ a: [x, z1], b: [x, z1 - L], e: ep, mode }];
  if (mode !== 'un') { /* la façade s'interrompt au droit du bout */ } return g; };
for (const [m, mn] of [['trois', '3 faces'], ['deux', '2 faces'], ['un', '1 trait']] as ['trois' | 'deux' | 'un', string][]) for (const [ln, l] of [['20-24', [0.2, 0.24]], ['24-30', [0.24, 0.3]], ['30-60', [0.3, 0.6]], ['60-150', [0.6, 1.5]]] as [string, [number, number]][]) for (const [bn, B] of [['7mm', B7], ['15mm', B15]] as [string, Defauts][]) CAS[`F2 bout ${mn}, ${ln}, ${bn}`] = (h) => [avecBout(h, h.un([[0.05, 0.1], [0.1, 0.2]]) as [number, number], l, m), B];
/** Un passage sans porte entre deux pièces : deux bouts qui se regardent, vus de partout. */
CAS['F2 passage ouvert, 3 faces, 7mm'] = (h) => { const [a, b, c, e] = [h.e(3, 5), h.e(2.8, 4), h.e(3, 4.2), h.e(0.07, 0.2)], p = h.e(0.5, 1.2), q = p + h.e(0.8, 1.4); const s: P[] = [[0, 0], [a, 0], [a, p], [a + e, p], [a + e, 0], [a + e + b, 0], [a + e + b, c], [a + e, c], [a + e, q], [a, q], [a, c], [0, c]]; return [{ pieces: [{ nom: 'AB', c: s, dans: [0.4, 0.4] }], baies: [] }, B7]; };
CAS['F2 bout en T, 3 faces, 7mm'] = (h) => { const [a, c, e, x, l, t] = [h.e(4.5, 6), h.e(3, 4.2), h.e(0.07, 0.12), h.e(2, 2.8), h.e(0.8, 1.5), h.e(0.3, 0.6)]; const s: P[] = [[0, 0], [x, 0], [x, l], [x - t, l], [x - t, l + e], [x + e, l + e], [x + e, 0], [a, 0], [a, c], [0, c]]; return [{ pieces: [{ nom: 'AB', c: s, dans: [0.3, 0.3] }], baies: [] }, B7]; };
for (const [gn, g0, g1] of [['5-12', 0.05, 0.12], ['12-20', 0.12, 0.2], ['60-90', 0.6, 0.9]] as [string, number, number][]) CAS[`F2 bout a ${gn} du mur d'en face, 3 faces, 7mm`] = (h) => { const [a, c, e, x] = [h.e(4.5, 6), h.e(2.6, 3.6), h.e(0.07, 0.2), h.e(2, 2.8)]; const l = c - h.e(g0, g1); const s: P[] = [[0, 0], [x, 0], [x, l], [x + e, l], [x + e, 0], [a, 0], [a, c], [0, c]]; return [{ pieces: [{ nom: 'AB', c: s, dans: [0.4, 0.4] }], baies: [] }, B7]; };

/* ---------- 3. Vraies petites pièces, et vrais doublages ---------- */
/**
 * Une pièce A (à gauche), une pièce B (à droite), et entre elles un réduit pris sur A, `prof` de fond, `long` de long, sa porte dans sa façade.
 * où : 'coin' (contre la façade), 'milieu', 'tout' (toute la longueur).
 */
const reduit = (h: Al, o: { prof: [number, number]; long: [number, number]; porte: [number, number] | 'large'; cache?: boolean; type?: string; e2?: [number, number]; ou?: string; ferme?: boolean }): Lgt => {
  const [a, b] = [h.e(3, 4.5), h.e(2.6, 4)], [e, e2] = [h.e(0.05, 0.1), h.e(...(o.e2 ?? [0.07, 0.12]))], d = h.e(...o.prof); const l = h.e(...o.long); const c = Math.max(h.e(2.8, 4.2), l + 1.4); const ou = o.ou ?? h.un(['coin', 'milieu']);
  const f = a - d - e; const D0 = ou === 'milieu' ? h.e(0.4, c - l - 0.5) : 0; const D1 = ou === 'tout' ? c : D0 + l;
  const A: P[] = ou === 'tout' ? R(0, 0, f, c) : ou === 'coin' ? [[0, 0], [f, 0], [f, D1 + e], [a, D1 + e], [a, c], [0, c]] : [[0, 0], [a, 0], [a, D0 - e], [f, D0 - e], [f, D1 + e], [a, D1 + e], [a, c], [0, c]];
  const L = D1 - D0; const pl = o.porte === 'large' ? L - 0.1 : Math.min(h.e(...o.porte), L - 0.08); const p0 = D0 + h.e(0.04, L - pl - 0.04); const x = o.cache ? f : f + e / 2;
  return { pieces: [{ nom: 'A', c: A, dans: [0.4, 0.4] }, { nom: 'reduit', c: R(a - d, D0, a, D1), cache: o.cache }, { nom: 'B', c: R(a + e2, 0, a + e2 + b, c) }],
    baies: [[o.type ?? 'door', [x, p0], [x, p0 + pl]], ['door', [0.6, c], [1.4, c]], ['window', [0.6, 0], [1.6, 0]], ['window', [a + e2 + 0.8, 0], [a + e2 + 1.9, 0]]], info: { d, L, pl, e, e2, ou } }; };
const PT: [number, number] = [0.6, 0.75];
for (const [vn, cache] of [['vu dedans', false], ['pas entre', true]] as [string, boolean][]) for (const [e2n, e2] of [['cloison', [0.07, 0.12]], ['mur 20-40', [0.2, 0.4]]] as [string, [number, number]][]) {
  const Q = (n: string, o: any) => { CAS[`V3 ${n}, ${vn}, fond ${e2n}, 7mm`] = (h) => [reduit(h, { cache, e2, ...o }), B7]; };
  Q('gaine technique 15-20, long 80-130', { prof: [0.15, 0.2], long: [0.8, 1.3], porte: [0.5, 0.63] });
  Q('gaine technique 20-30, long 80-130', { prof: [0.2, 0.3], long: [0.8, 1.3], porte: [0.5, 0.63] });
  Q('placard plat 20-30, long 130-250', { prof: [0.2, 0.3], long: [1.3, 2.5], porte: PT });
  Q('placard plat 30-40, long 130-250', { prof: [0.3, 0.4], long: [1.3, 2.5], porte: PT });
  Q('placard plat 20-30, portes larges', { prof: [0.2, 0.3], long: [1, 2], porte: 'large' });
  Q('placard 40-65, long 90-200', { prof: [0.4, 0.65], long: [0.9, 2], porte: PT });
  Q('niche ouverte 20-30, long 130-200', { prof: [0.2, 0.3], long: [1.3, 2], porte: [0.75, 0.9], type: 'opening' }); }
CAS['V3 cagibi 60-90 x 120-180, vu dedans, 7mm'] = (h) => [reduit(h, { prof: [0.6, 0.9], long: [1.2, 1.8], porte: PT }), B7];
CAS['V3 WC 85-100 x 120-160, vu dedans, 7mm'] = (h) => [reduit(h, { prof: [0.85, 1], long: [1.2, 1.6], porte: PT }), B7];
CAS['V3 placard plat 20-30, long 130-250, vu dedans, 15mm'] = (h) => [reduit(h, { prof: [0.2, 0.3], long: [1.3, 2.5], porte: PT }), B15];
CAS['V3 placard plat 25-30, toute la longueur, vu dedans, 7mm'] = (h) => [reduit(h, { prof: [0.25, 0.3], long: [2.5, 3], porte: PT, ou: 'tout' }), B7];
/** Sous l'escalier : un réduit dont le fond se resserre. */
CAS['V3 sous escalier 25 a 90, vu dedans, 7mm'] = (h) => { const l = reduit(h, { prof: [0.85, 0.95], long: [1.5, 2.2], porte: PT, ou: 'coin' }); const r = l.pieces[1]; const [x0, , x1, z1] = [r.c[0][0], 0, r.c[1][0], r.c[2][1]]; r.c = [[x0, 0], [x1 - 0, 0], [x1, z1], [x1 - 0.25, z1], [x0, z1 - 0.7]]; r.dans = [x1 - 0.15, 0.4]; return [l, B7]; };
/** Le vrai doublage : pas de pièce derrière, la porte traverse. `prof` : le vide derrière sa face. */
const doublage = (h: Al, prof: [number, number], e2: [number, number], traverse: boolean): Lgt => { const [a, b, c, e] = [h.e(3, 4.5), h.e(2.6, 4), h.e(3.2, 4.4), h.e(...e2)], d = h.e(...prof), z = h.e(0.7, 1.3), f = a - d; const pl = h.e(0.73, 0.83), p0 = h.e(z + 0.15, c - pl - 0.15);
  return { pieces: [{ nom: 'A', c: [[0, 0], [a, 0], [a, z], [f, z], [f, c], [0, c]], dans: [0.4, 0.4] }, { nom: 'B', c: R(a + e, 0, a + e + b, c) }], baies: [['door', traverse ? [(f + a + e) / 2, p0] : [f, p0], traverse ? [(f + a + e) / 2, p0 + pl] : [f, p0 + pl]], ['window', [0.6, 0], [1.6, 0]], ['window', [a + e + 0.8, 0], [a + e + 1.9, 0]]], info: { d, e } }; };
for (const [n, p] of [['8-13', [0.08, 0.13]], ['13-20', [0.13, 0.2]], ['20-30', [0.2, 0.3]]] as [string, [number, number]][]) for (const [en, e] of [['7-12', [0.07, 0.12]], ['20-30', [0.2, 0.3]]] as [string, [number, number]][]) for (const [bn, B] of [['7mm', B7], ['15mm', B15]] as [string, Defauts][]) CAS[`D3 vrai doublage ${n}, cloison ${en}, ${bn}`] = (h) => [doublage(h, p, e, false), B];

/* ---------- 5. Un seul trait, petits bouts et pièges ---------- */
for (const [bn, B] of [['7mm', B7], ['15mm', B15]] as [string, Defauts][]) {
  CAS[`P5 cloisons d'un seul trait, ${bn}`] = (h) => [{ ...plan(h), unTrait: true }, B];
  CAS[`P5 coin ouvert, petit trait 18-26 au bout, ${bn}`] = (h) => { const g = plan(h); const p = g.pieces[g.pieces.length - 1].c; // le mur du bas s'arrête 18-26 cm avant l'angle et un petit trait tourne
    const [x1, z1] = p[2], L = h.e(0.18, 0.26), r = h.e(0.03, 0.12); g.pieces[g.pieces.length - 1].c = [p[0], p[1], [x1, z1 - L], [x1 - r, z1 - L], [x1 - r, z1], p[3]]; g.pieces[g.pieces.length - 1].dans = centre(p); return [g, B]; };
  CAS[`P5 faux trait 18-26 pique dans un mur, ${bn}`] = (h) => { const g = plan(h); const p = g.pieces[g.pieces.length - 1].c; const x = h.e(p[0][0] + 0.8, p[2][0] - 0.8), z = p[2][1], L = h.e(0.18, 0.26), j = h.e(-0.05, 0.05); g.faux = [[[x, z + j], [x, z + j - L]]]; return [g, B]; };
  CAS[`P5 joue sans face, saillie 18-26, ${bn}`] = (h) => { const g = plan(h); const p = g.pieces[g.pieces.length - 1].c; const x = h.e(p[0][0] + 0.8, p[2][0] - 1.4), z = p[2][1], L = h.e(0.18, 0.26), w = h.e(0.3, 0.6); g.faux = [[[x, z], [x, z - L]], [[x + w, z], [x + w, z - L]]]; return [g, B]; };
  CAS[`P5 tableaux de porte dans un mur de 18-26, ${bn}`] = (h) => { const e = h.e(0.18, 0.26); const g = grille(h, { e: [e, e] }); const { c } = g.info; g.faux = g.baies.slice(0, 1).flatMap(([, a, b]) => [[[a[0], c], [a[0], c + e]], [[b[0], c], [b[0], c + e]]] as [P, P][]); return [g, B]; };
  CAS[`P5 poteau 20-24 en saillie, ${bn}`] = (h) => { const g = plan(h); const i = g.pieces.length - 1, p = g.pieces[i].c; const x = h.e(p[0][0] + 0.8, p[2][0] - 1.4), z = p[2][1], L = h.e(0.2, 0.24), w = h.e(0.2, 0.5); g.pieces[i] = { nom: 'P', c: [p[0], p[1], p[2], [x + w, z], [x + w, z - L], [x, z - L], [x, z], p[3]], dans: centre(p) }; return [g, B]; };
  CAS[`P5 poteau 20-24, une joue sautee, ${bn}`] = (h) => { const [l, d] = CAS[`P5 poteau 20-24 en saillie, ${bn}`](h); const k = l.pieces[l.pieces.length - 1].c; l.sauf = (a, b) => (a === k[5] && b === k[6]) || (a[0] === k[5][0] && b[0] === k[6][0] && a[1] === k[5][1]); return [l, d]; };
}

/* ---------- 2 bis. Gaine d'angle lue dans la profondeur, interrupteur allumé ---------- */
const gaineLue = (h: Al, o: { un?: boolean; deux?: boolean; err?: number; pres?: boolean }): Lgt => { const g = plan(h, { e: h.un([[0.07, 0.1], [0.15, 0.2]]) as [number, number] }); g.unTrait = o.un; const i = g.pieces.length - 1, p = g.pieces[i].c; const [x1, z1] = p[2]; const [w, av] = [h.e(0.3, 0.6), h.e(0.13, 0.35)], er = () => h.g(o.err ?? 0.01);
  // Une gaine dans l'angle bas gauche (contre la cloison d'à côté) ou bas droit.
  const g0 = h.nu() < 0.5; const [xa, s] = g0 ? [p[0][0], 1] : [x1, -1]; const vrai: P[] = g0 ? [p[0], p[1], p[2], [xa + w, z1], [xa + w, z1 - av], [xa, z1 - av]] : [p[0], p[1], [x1, z1 - av], [x1 - w, z1 - av], [x1 - w, z1], p[3]];
  const plat = p; g.pieces[i] = { nom: 'G', c: plat, dans: centre(p) }; g.info = { ...g.info, vrai, i };
  g.lus = (murs) => { const lire = (coin: P, e: P, n: P, long: number, de: number) => { let m: any = null; for (const x of murs) { if (x.type !== 'wall') continue; const t = x.transform, f = [t[0], t[2]]; if (Math.abs(f[0] * e[0] + f[1] * e[1]) < 0.95) continue; const q = [coin[0] + (e[0] * long) / 2 - t[12], coin[1] + (e[1] * long) / 2 - t[14]]; const a = q[0] * f[0] + q[1] * f[1], d = Math.abs(q[0] * f[1] - q[1] * f[0]); if (Math.abs(a) > x.length / 2 || d > (o.un ? 0.25 : 0.05) || (m && m.d < d)) continue; m = { x, d, f, t }; } if (!m) return []; const { x, f, t } = m; const T = (k: number) => (coin[0] + e[0] * k - t[12]) * f[0] + (coin[1] + e[1] * k - t[14]) * f[1] + x.length / 2; const [u, v] = [T(0), T(long)].sort((p1, q1) => p1 - q1); return [{ mur: x.id, etat: 'retour', vu: 1, longueur: x.length, cote: Math.sign(n[1] * f[0] - n[0] * f[1]), place: [t[12], t[14], f[0], f[1]], retours: [{ type: 'saillie', de: Math.max(0, u + er()), a: Math.min(x.length, v + er()), avance: de + er() }], doutes: [] }]; };
    return [...lire([xa, z1], [s, 0], [0, -1], w, av), ...(o.deux ? lire([xa, z1], [0, -1], [s, 0], av, w) : [])]; };
  g.baies = g.baies.filter(([, a]) => !(a[1] > z1 - 0.1 && g0)); return g; };
const D7 = { bruit: 0.007 };
CAS['G2 gaine lue, un mur, deux faces'] = (h) => [gaineLue(h, {}), D7]; CAS['G2 gaine lue, deux murs, deux faces'] = (h) => [gaineLue(h, { deux: true }), D7];
CAS["G2 gaine lue, un mur, un trait"] = (h) => [gaineLue(h, { un: true }), D7]; CAS["G2 gaine lue, deux murs, un trait"] = (h) => [gaineLue(h, { un: true, deux: true }), D7];
CAS['G2 gaine lue a 3 cm pres, deux murs'] = (h) => [gaineLue(h, { deux: true, err: 0.03 }), D7]; CAS['G2 gaine lue, deux murs, derive 3'] = (h) => [gaineLue(h, { deux: true }), { ...D7, derive: 0.03 }];
/** Un mètre de cloison qui finit dans la pièce, lu en refend : rien d'autre à dire que le poser ou non. */

for (const [n, a, b] of [['10-15', .1, .15], ['15-20', .15, .2], ['20-25', .2, .25], ['25-30', .25, .3], ['30-40', .3, .4]] as [string, number, number][]) CAS[`X4 croix de murs ${n}`] = (h) => [grille(h, { e: [a, b] }), B7];
it('juge', () => {
  const N = Number(process.env.N ?? 10), G = Number(process.env.G ?? 1), F = process.env.F && new RegExp(process.env.F); const out: any = {};
  Object.entries(CAS).forEach(([nom, f], c) => { if (F && !F.test(nom)) return; out[nom] = [];
    for (let i = 0; i < N; i++) { const h = alea(G + c * 10007 + i); const [l, d] = f(h); const { surfaces, G: tour } = rendre(l, h, d); let r: any; const lus = l.lus?.(surfaces); try { r = finir(surfaces, lus); } catch (e: any) { r = { r: [], w: [], o: [], m: [], err: String(e.message) }; }
      const T = (p: P) => tour(p).map((x) => +x.toFixed(3));
      out[nom].push({ v: l.pieces.map((p, j) => ({ n: p.nom, c: (l.info?.i === j && l.info.vrai ? l.info.vrai : p.c).map(T), d: T(p.dans ?? centre(p.c)) })), b: (l.bouts ?? []).map((b) => [...T(b.a), ...T(b.b), b.e]), f: (l.faux ?? []).map(([a, b]) => [...T(a), ...T(b)]), vo: l.baies.map(([t, a, b]) => [t, ...T(a), ...T(b)]), nl: lus?.length, ...r }); } });
  require('fs').writeFileSync(process.env.SORTIE!, JSON.stringify(out));
}, 5000000);
