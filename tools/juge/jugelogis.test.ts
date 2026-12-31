/** ESSAI, jamais fusionné : logements ordinaires français, rendus comme RoomPlan, passés par le vrai `finalize`. */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));
import { useScanStore } from '../src/store/scanStore';
import { baiesDeLaPiece } from '../src/geometry/mursnets';
import { roomParts, massifsTechniques } from '../src/geometry/floorplan';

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
const signee = (p: P[]) => p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0) / 2;
const dans = (q: P, p: P[]) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = [p[i], p[j]]; if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
const dseg = (p: P, a: P, b: P) => { const [dx, dz] = [b[0] - a[0], b[1] - a[1]]; const l = dx * dx + dz * dz || 1e-12; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz); };

/** Un plan se décrit sur les AXES de ses murs ; chaque pièce reçoit ensuite ses faces, selon l'épaisseur. */
interface Piece { n: string; c: P[]; trou?: P[]; /** hauteur du mur j, m */ h?: (a: P, b: P) => number }
interface Porte { t: 'door' | 'window' | 'opening'; a: P; b: P }
interface Plan { pieces: Piece[]; portes: Porte[]; /** épaisseur d'un mur intérieur, en son milieu */ e: (m: P, u: P) => number; /** murs libres : poteaux, murets (contours fermés, en l'air dans une pièce) */ libres?: { c: P[]; h?: number }[]; info?: string }
const droit = (p: P[]) => { const c = p.filter((q, i) => { const [a, b] = [p[(i + p.length - 1) % p.length], p[(i + 1) % p.length]]; return Math.abs((q[0] - a[0]) * (b[1] - q[1]) - (q[1] - a[1]) * (b[0] - q[0])) > 1e-7; }); return signee(c) < 0 ? [...c].reverse() : c; };
/** Contour trigo : chaque côté rentre de `d(i)`. */
function rentrer(p: P[], d: (a: P, b: P) => number): P[] { const n = p.length; const L = p.map((a, i) => { const b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u: P = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], k = d(a, b); return { o: [a[0] - u[1] * k, a[1] + u[0] * k] as P, u }; });
  return L.map((m, i) => { const q = L[(i + n - 1) % n]; const det = q.u[0] * m.u[1] - q.u[1] * m.u[0]; const s = ((m.o[0] - q.o[0]) * m.u[1] - (m.o[1] - q.o[1]) * m.u[0]) / det; return [q.o[0] + q.u[0] * s, q.o[1] + q.u[1] * s] as P; }); }
const pole = (c: P[], trou?: P[], libres: P[][] = []): P => { const xs = c.map((p) => p[0]), zs = c.map((p) => p[1]); let m: { q: P; d: number } = { q: c[0], d: -1 }; for (let i = 1; i < 24; i++) for (let j = 1; j < 24; j++) { const q: P = [Math.min(...xs) + ((Math.max(...xs) - Math.min(...xs)) * i) / 24, Math.min(...zs) + ((Math.max(...zs) - Math.min(...zs)) * j) / 24]; if (!dans(q, c) || (trou && dans(q, trou)) || libres.some((l) => dans(q, l))) continue; const d = Math.min(...[c, ...(trou ? [trou] : []), ...libres].flatMap((k) => k.map((a, x) => dseg(q, a, k[(x + 1) % k.length])))); if (d > m.d) m = { q, d }; } return m.q; };

interface Mode { bruit: number; derive: number; tourne: number; trait?: boolean; /** part des faces de cloison jamais vues (armoire, porte ouverte) */ manque?: number; /** recul des bouts, m */ court?: number }
const MODES: Record<string, Mode> = { net: { bruit: 0.007, derive: 0, tourne: 0 }, terrain: { bruit: 0.012, derive: 0.02, tourne: 0.3 }, trait: { bruit: 0.007, derive: 0, tourne: 0, trait: true }, dur: { bruit: 0.02, derive: 0.04, tourne: 0.6 }, manque: { bruit: 0.01, derive: 0.01, tourne: 0.15, manque: 0.12 }, court: { bruit: 0.01, derive: 0.01, tourne: 0.15, court: 0.1 } };

function rendre(pl: Plan, h: Al, m: Mode) {
  const th = h.e(0, Math.PI), G = ([x, z]: P): P => [x * Math.cos(th) - z * Math.sin(th), x * Math.sin(th) + z * Math.cos(th)];
  const out: any[] = []; let k = 1;
  const seg = (type: string, a0: P, b0: P, ht: number, y: number) => { const [a, b] = [G(a0), G(b0)]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.02) return ''; const [ux, uz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; const i = id(k++); out.push({ id: i, type, category: type, confidence: 'high', length: L, height: ht, transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, 1] }); return i; };
  const brut = pl.pieces.map((p) => ({ ...p, c: droit(p.c), trou: p.trou && droit(p.trou) }));
  // Côté intérieur : une autre pièce derrière. Alors la demi-épaisseur.
  const demi = (i: number, a: P, b: P) => { if (m.trait) return 0; const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u: P = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; for (const t of [0.5, 0.2, 0.8, 0.05, 0.95, 0.35, 0.65]) { const q: P = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; for (const s of [1, -1]) { const o: P = [q[0] + s * u[1] * 0.02, q[1] - s * u[0] * 0.02]; if (brut.some((p, j) => j !== i && dans(o, p.c) && !(p.trou && dans(o, p.trou)))) return pl.e(q, u) / 2; } } return 0; };
  const faces = brut.map((p, i) => ({ n: p.n, h: p.h, axes: p.c, c: rentrer(p.c, (a, b) => demi(i, a, b)), trou: p.trou && rentrer(p.trou, (a, b) => -demi(i, a, b)) }));
  const nz = ([x, z]: P): P => [x + h.g(m.bruit), z + h.g(m.bruit)];
  const cotes: { a: P; b: P; ht: number; T: (p: P) => P; mit: boolean }[] = [];
  faces.forEach((f, i) => { const [cx, cz] = f.c[0]; const [t, dx, dz] = [h.g((m.tourne * Math.PI) / 180), h.g(m.derive / 1.5), h.g(m.derive / 1.5)]; const T = ([x, z]: P): P => [cx + dx + (x - cx) * Math.cos(t) - (z - cz) * Math.sin(t), cz + dz + (x - cx) * Math.sin(t) + (z - cz) * Math.cos(t)];
    const chez = (c: P[], hh?: (a: P, b: P) => number, ax?: P[]) => c.forEach((a, j) => { const b = c[(j + 1) % c.length]; cotes.push({ a, b, ht: hh?.(a, b) ?? 2.5, T, mit: !!ax && demi(i, ax[j], ax[(j + 1) % ax.length]) > 0 }); });
    chez(f.c, f.h, f.axes); if (f.trou) chez(f.trou); if (i === 0) for (const l of pl.libres ?? []) chez(l.c, () => l.h ?? 2.5); });
  // D'un seul trait : la cloison commune ne sort qu'une fois.
  const vus: typeof cotes = [];
  for (const c of m.trait ? [...cotes].sort((p, q) => Math.hypot(q.a[0] - q.b[0], q.a[1] - q.b[1]) - Math.hypot(p.a[0] - p.b[0], p.a[1] - p.b[1])) : cotes) { if (m.trait && vus.some((v) => dseg(c.a, v.a, v.b) < 0.02 && dseg(c.b, v.a, v.b) < 0.02)) continue; vus.push(c); }
  const cache: string[] = [];
  for (const c of vus) { const L = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]); if (L < 0.02) continue; if (m.manque && c.mit && L > 0.8 && h.nu() < m.manque) { cache.push(`${c.a}`); continue; } const [r0, r1] = m.court && L > 0.8 ? [h.nu() < 0.3 ? h.e(0.02, m.court) : 0, h.nu() < 0.3 ? h.e(0.02, m.court) : 0] : [0, 0]; const u: P = [(c.b[0] - c.a[0]) / L, (c.b[1] - c.a[1]) / L];
    seg('wall', nz(c.T([c.a[0] + u[0] * r0, c.a[1] + u[1] * r0])), nz(c.T([c.b[0] - u[0] * r1, c.b[1] - u[1] * r1])), c.ht, (c.ht - 2.5) / 2); }
  const portes = pl.portes.map((p) => { const l = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]), u: P = [(p.b[0] - p.a[0]) / l, (p.b[1] - p.a[1]) / l], q: P = [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2]; const cotesDe = [1, -1].map((s) => { const o: P = [q[0] + s * u[1] * 0.02, q[1] - s * u[0] * 0.02]; const f = brut.findIndex((x) => dans(o, x.c) && !(x.trou && dans(o, x.trou))); return f < 0 ? null : f; });
    const ep = m.trait || cotesDe.includes(null) ? 0 : pl.e(q, u); // vue sur une face, sur l'autre, dans l'axe, ou des deux côtés
    const ou = ep === 0 ? [0] : h.un([[ep / 2], [-ep / 2], [0], [ep / 2, -ep / 2]]); const ids = ou.map((k0) => { const o = (r: P): P => nz([r[0] + u[1] * k0, r[1] - u[0] * k0]); return p.t === 'window' ? seg(p.t, o(p.a), o(p.b), 1.2, 0.2) : seg(p.t, o(p.a), o(p.b), 2.04, -0.23); });
    return { t: p.t, ids, s: cotesDe.map((x) => (x === null ? null : brut[x].n)), m: G(q), u: G(u) }; });
  const F = (p: P) => G(p).map((x) => +x.toFixed(3)); const lib = (pl.libres ?? []).map((l) => l.c);
  return { surfaces: out, vrai: faces.map((f, i) => ({ n: f.n, c: f.c.map(F), t: f.trou?.map(F), d: F(pole(f.c, f.trou, i === 0 ? lib : [])) })), portes, libres: lib.map((l) => l.map(F)) };
}

const f3 = (x: number) => +x.toFixed(3);
const rendu = (niv: number) => { const de = (x: any) => (x.niveau ?? 0) === niv; const W = st().walls.filter(de), O = st().openings.filter(de); const mine = new Set(W.map((w) => w.id)); const pieces = (st().rooms as any[]).filter((r) => (r.wallIds ?? []).some((i: string) => mine.has(i)));
  const parts = roomParts(W, pieces as never);
  // Ce que l'app dit d'une porte : les deux pièces de son nom (passage.ts, à 35 cm), et les pièces dont le métré la retire.
  const dit = (o: any) => { const L = Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z) || 1, m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }, n = { x: -(o.b.z - o.a.z) / L, z: (o.b.x - o.a.x) / L }; const a = (s: number) => parts.findIndex((p) => p.surface && p.surface.pts.length >= 3 && dans([m.x + n.x * s * 0.35, m.z + n.z * s * 0.35], p.surface.pts.map((q) => [q.x, q.z] as P))); return [a(1), a(-1), parts.flatMap((p, i) => (baiesDeLaPiece(p, [o]).length ? [i] : []))]; };
  return { r: parts.map((p) => ({ x: p.surface?.exact ? 1 : 0, a: f3(p.surface?.area ?? 0), p: (p.surface?.pts ?? []).map((q) => [f3(q.x), f3(q.z)]) })), w: W.map((w) => [f3(w.a.x), f3(w.a.z), f3(w.b.x), f3(w.b.z), f3(w.epaisseur ?? 0)]), o: O.map((w) => [w.id, f3(w.a.x), f3(w.a.z), f3(w.b.x), f3(w.b.z), ...dit(w)]) }; };
const vider = () => { st().reset(); useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never); };

/* ---------------- les plans ---------------- */
type Fab = (h: Al) => Plan;
const porte = (a: P, b: P, h: Al, t: Porte['t'] = 'door', w: [number, number] = [0.73, 0.9]): Porte => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), l = Math.min(h.e(...w), L - 0.35), d = h.e(0.15, L - l - 0.15); const u: P = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return { t, a: [a[0] + u[0] * d, a[1] + u[1] * d], b: [a[0] + u[0] * (d + l), a[1] + u[1] * (d + l)] }; };
const un = (x: number): Plan['e'] => () => x;
/** Murs couchés (le long de x) épais de `x`, les autres de `z`. */
const croise = (x: number, z: number): Plan['e'] => (_m, u) => (Math.abs(u[0]) > Math.abs(u[1]) ? x : z);
/** Deux rangées de pièces de part et d'autre d'un refend. */
const rangees = (h: Al, n1: number, n2: number, e: Plan['e'], o: { decale?: number; petit?: number } = {}): Plan => { const [p, q] = [h.e(3, 4.4), h.e(3, 4.4)]; const l = [...Array(n1)].map(() => h.e(o.petit ?? 2.8, 4.6)); const X = l.reduce((s, x) => s + x, 0); const c1 = [0]; l.forEach((x) => c1.push(c1[c1.length - 1] + x));
  let c2: number[]; if (o.decale !== undefined) c2 = c1.map((x, i) => (i === 0 || i === n1 ? x : x + o.decale! * h.un([1, -1]))); else { c2 = [0]; for (let i = 1; i < n2; i++) c2.push((X * i) / n2 + h.e(-0.6, 0.6)); c2.push(X); for (let i = 1; i < n2; i++) for (const x of c1) if (Math.abs(c2[i] - x) < 0.8) c2[i] = x + (c2[i] < x ? -0.8 : 0.8); }
  const pieces: Piece[] = [], portes: Porte[] = []; for (let i = 0; i < c1.length - 1; i++) { pieces.push({ n: `H${i}`, c: R(c1[i], 0, c1[i + 1], p) }); if (i) portes.push(porte([c1[i], 0.3], [c1[i], p - 0.3], h)); portes.push({ ...porte([c1[i] + 0.4, 0], [c1[i + 1] - 0.4, 0], h, 'window', [0.9, 1.3]) }); }
  for (let i = 0; i < c2.length - 1; i++) { pieces.push({ n: `B${i}`, c: R(c2[i], p, c2[i + 1], p + q) }); const g = Math.max(c2[i], ...c1.filter((x) => x <= c2[i] + 0.9)), d = Math.min(c2[i + 1], c1.find((x) => x > g + 0.1)!); if (d - g > 1.6) portes.push(porte([g + 0.35, p], [d - 0.35, p], h)); else if (i) portes.push(porte([c2[i], p + 0.4], [c2[i], p + q - 0.4], h)); }
  return { pieces, portes, e }; };
const enfilade = (h: Al, n: number, e: Plan['e'], t: Porte['t'] = 'door', w?: [number, number]): Plan => { const p = h.e(3, 5); let x = 0; const pieces: Piece[] = [], portes: Porte[] = []; const z = h.e(0.4, p - 1.4); for (let i = 0; i < n; i++) { const l = h.e(2.4, 4.8); pieces.push({ n: `E${i}`, c: R(x, 0, x + l, p) }); if (i) portes.push(t === 'opening' ? porte([x, 0.3], [x, p - 0.3], h, t, w) : { t, a: [x, z], b: [x, z + 0.8] }); portes.push(porte([x + 0.4, 0], [x + l - 0.4, 0], h, 'window', [0.9, 1.3])); x += l; } return { pieces, portes, e }; };
/** Couloir central : trois pièces en haut, deux en bas. */
const couloir = (h: Al, e: Plan['e'], q = h.e(1, 1.4)): Plan => { const [a, b, c] = [h.e(2.7, 3.9), h.e(1.8, 2.7), h.e(2.7, 3.9)], X = a + b + c, [p, s] = [h.e(2.8, 3.9), h.e(2.8, 3.9)], x = h.e(3, X - 3); const [z1, z2] = [p, p + q];
  return { pieces: [{ n: 'U', c: R(0, 0, a, p) }, { n: 'V', c: R(a, 0, a + b, p) }, { n: 'W', c: R(a + b, 0, X, p) }, { n: 'K', c: R(0, z1, X, z2) }, { n: 'Y', c: R(0, z2, x, z2 + s) }, { n: 'Z', c: R(x, z2, X, z2 + s) }],
    portes: [porte([0.3, z1], [a - 0.3, z1], h), porte([a + 0.3, z1], [a + b - 0.3, z1], h), porte([a + b + 0.3, z1], [X - 0.3, z1], h), porte([0.3, z2], [x - 0.3, z2], h), porte([x + 0.3, z2], [X - 0.3, z2], h), porte([0.4, 0], [a - 0.4, 0], h, 'window', [0.9, 1.3])], e }; };
/** Murs non parallèles : les droites restent des droites. */
const tordre = (pl: Plan, kx: number, kz: number): Plan => { const T = ([x, z]: P): P => { const z1 = z * (1 + kz * x); return [x + kx * z1, z1]; }; return { ...pl, pieces: pl.pieces.map((p) => ({ ...p, c: p.c.map(T), trou: p.trou?.map(T) })), portes: pl.portes.map((p) => ({ ...p, a: T(p.a), b: T(p.b) })), libres: pl.libres?.map((l) => ({ ...l, c: l.c.map(T) })) }; };
const fine = (h: Al) => un(h.e(0.05, 0.1)); const mince = (h: Al) => h.e(0.05, 0.1);
/** Séjour (S) dont on dessine le contour, une pièce à droite, un couloir dessous. */
const autour = (h: Al, S: (X: number, Z: number) => { c: P[]; trou?: P[]; libres?: Plan['libres']; plus?: Piece[]; portes?: Porte[]; h?: Piece['h'] }, e = fine(h), X = h.e(5, 7), Z = h.e(3.8, 5)): Plan => { const s = S(X, Z), b = h.e(2.8, 3.8), q = h.e(1, 1.4); return { pieces: [{ n: 'S', c: s.c, trou: s.trou, h: s.h }, { n: 'D', c: R(X, 0, X + b, Z) }, { n: 'K', c: R(0, Z, X + b, Z + q) }, ...(s.plus ?? [])], portes: [...(s.portes ?? []), porte([X - 1.6, Z], [X - 0.3, Z], h), porte([X + 0.3, Z], [X + b - 0.3, Z], h)], e, libres: s.libres }; };

const CAS: Record<string, Fab> = {
  'temoin couloir, cloisons fines': (h) => couloir(h, fine(h)), 'temoin deux rangees, cloisons fines': (h) => rangees(h, 3, 2, fine(h)),
  'TEMOIN CONNU : croix toute en 25-40': (h) => rangees(h, 2, 2, un(h.e(0.25, 0.4)), { decale: 0 }),
  // Ancien
  'ancien : refend 40-60, cloisons fines': (h) => rangees(h, h.un([2, 3]), h.un([2, 3]), croise(h.e(0.4, 0.6), mince(h))),
  'ancien : refend 25-40, cloisons fines': (h) => rangees(h, h.un([2, 3]), h.un([2, 3]), croise(h.e(0.25, 0.4), mince(h))),
  'ancien : tout en 40-60, cloisons jamais en face': (h) => rangees(h, h.un([2, 3]), h.un([2, 3]), un(h.e(0.4, 0.6))),
  'ancien : tout en 20-40, cloisons jamais en face': (h) => rangees(h, h.un([2, 3]), h.un([2, 3]), un(h.e(0.2, 0.4))),
  'ancien : refend 40-60 et cloisons fines en face (croix)': (h) => rangees(h, 2, 2, croise(h.e(0.4, 0.6), mince(h)), { decale: 0 }),
  'ancien : refend 25-40 et cloisons fines en face (croix)': (h) => rangees(h, 2, 2, croise(h.e(0.25, 0.4), mince(h)), { decale: 0 }),
  'ancien : couloir, murs du couloir 40-50': (h) => couloir(h, croise(h.e(0.4, 0.5), mince(h))),
  // Cloisons presque en face
  'croix fine, cloisons decalees de 3-10': (h) => rangees(h, 3, 3, fine(h), { decale: h.e(0.03, 0.1) }), 'croix fine, cloisons decalees de 10-20': (h) => rangees(h, 3, 3, fine(h), { decale: h.e(0.1, 0.2) }), 'croix fine, cloisons decalees de 20-40': (h) => rangees(h, 3, 3, fine(h), { decale: h.e(0.2, 0.4) }),
  'refend 15-20, cloisons decalees de 3-20': (h) => rangees(h, 3, 3, croise(h.e(0.15, 0.2), mince(h)), { decale: h.e(0.03, 0.2) }), 'refend 15-20, cloisons en face': (h) => rangees(h, 3, 3, croise(h.e(0.15, 0.2), mince(h)), { decale: 0 }),
  // Enfilade
  'enfilade, murs 7-15': (h) => enfilade(h, h.un([3, 4, 5]), un(h.e(0.07, 0.15))), 'enfilade, murs 20-40': (h) => enfilade(h, h.un([3, 4]), un(h.e(0.2, 0.4))), 'enfilade, murs 40-60': (h) => enfilade(h, h.un([3, 4]), un(h.e(0.4, 0.6))),
  'enfilade, grandes ouvertures 150-250': (h) => enfilade(h, 3, un(h.e(0.07, 0.2)), 'opening', [1.5, 2.5]),
  // Murs non parallèles
  'non paralleles 2-5 %, deux rangees': (h) => tordre(rangees(h, 3, 2, fine(h)), h.e(-0.05, 0.05), h.e(0.02, 0.05) * h.un([1, -0.8])), 'non paralleles 5-10 %, couloir': (h) => tordre(couloir(h, fine(h)), h.e(-0.1, 0.1), h.e(0.03, 0.05) * h.un([1, -0.8])),
  'non paralleles, enfilade ancienne 40-60': (h) => tordre(enfilade(h, 3, un(h.e(0.4, 0.6))), h.e(0.03, 0.1) * h.un([1, -1]), h.e(0, 0.03)), 'pignon de biais 10-25 deg': (h) => { const k = Math.tan((h.e(10, 25) * Math.PI) / 180) * h.un([1, -1]); return autour(h, (X, Z) => ({ c: [[k > 0 ? 0 : -k * Z, 0], [X, 0], [X, Z], [k > 0 ? k * Z : 0, Z]], portes: [porte([X, 0.3], [X, Z - 0.3], h)] }), undefined, h.e(6, 7.5)); },
  // Bow-window
  'bow-window a trois pans': (h) => autour(h, (X) => { const [w, d, r] = [h.e(1.8, 2.8), h.e(0.4, 0.8), h.e(0.4, 0.7)], x = h.e(0.6, X - w - 0.6); const Z = 0; const c: P[] = [[0, 0], [x, 0], [x + r, -d], [x + w - r, -d], [x + w, 0], [X, 0]]; return { c: [...c, [X, 99], [0, 99]], portes: [{ t: 'window', a: [x + r * 0.15, -d * 0.15], b: [x + r * 0.85, -d * 0.85] }, { t: 'window', a: [x + r + 0.08, -d + Z], b: [x + w - r - 0.08, -d] }, { t: 'window', a: [x + w - r * 0.85, -d * 0.85], b: [x + w - r * 0.15, -d * 0.15] }] }; }),
  'bow-window arrondi en cinq pans': (h) => autour(h, (X) => { const [w, d] = [h.e(2, 3), h.e(0.5, 0.9)], x = h.e(0.5, X - w - 0.5); const c: P[] = [0, 1, 2, 3, 4, 5].map((i) => [x + (w * (1 - Math.cos((Math.PI * i) / 5))) / 2, -d * Math.sin((Math.PI * i) / 5)]); return { c: [[0, 0], ...c, [X, 0], [X, 99], [0, 99]] }; }),
  'renfoncement de fenetre 60-120 x 15-40': (h) => autour(h, (X) => { const [w, d] = [h.e(0.9, 1.5), h.e(0.15, 0.4)], x = h.e(0.6, X - w - 0.6); return { c: [[0, 0], [x, 0], [x, -d], [x + w, -d], [x + w, 0], [X, 0], [X, 99], [0, 99]], portes: [{ t: 'window', a: [x + 0.05, -d], b: [x + w - 0.05, -d] }] }; }),
  // Sous-pente
  'sous-pente : pieds droits 60-120': (h) => { const pl = couloir(h, fine(h)); const zs = pl.pieces.flatMap((p) => p.c.map((q) => q[1])), Z = Math.max(...zs), b = h.e(0.6, 1.2); for (const p of pl.pieces) p.h = (a0, b0) => ((Math.abs(a0[1]) < 0.1 && Math.abs(b0[1]) < 0.1) || (Math.abs(a0[1] - Z) < 0.1 && Math.abs(b0[1] - Z) < 0.1) ? b : 2.5); pl.portes = pl.portes.filter((p) => p.t !== 'window'); return pl; },
  'sous-pente : lucarne 100-140 x 60-150': (h) => { const b = h.e(0.6, 1.2); return autour(h, (X) => { const [w, d] = [h.e(1, 1.4), h.e(0.6, 1.5)], x = h.e(0.8, X - w - 0.8); return { c: [[0, 0], [x, 0], [x, -d], [x + w, -d], [x + w, 0], [X, 0], [X, 99], [0, 99]], h: (p, q) => (Math.abs(p[1]) < 0.1 && Math.abs(q[1]) < 0.1 ? b : 2.2), portes: [{ t: 'window', a: [x + 0.1, -d], b: [x + w - 0.1, -d] }] }; }); },
  // Salon-cuisine ouvert
  'cuisine ouverte, un retour 30-120': (h) => autour(h, (X, Z) => { const x = X * h.e(0.45, 0.65), l = h.e(0.3, 1.2), e = h.e(0.07, 0.2); return { c: [[0, 0], [x, 0], [x, l], [x + e, l], [x + e, 0], [X, 0], [X, Z], [0, Z]] }; }),
  'cuisine ouverte, deux retours, passage 90-200': (h) => autour(h, (X, Z) => { const x = X * h.e(0.45, 0.65), e = h.e(0.07, 0.2), w = h.e(0.9, 2), l = h.e(0.3, Z - w - 0.3); return { c: [[0, 0], [x, 0], [x, l], [x + e, l], [x + e, 0], [X, 0], [X, Z], [x + e, Z], [x + e, l + w], [x, l + w], [x, Z], [0, Z]] }; }),
  'cuisine ouverte, passage 90-200 vu comme une ouverture': (h) => autour(h, (X, Z) => { const x = X * h.e(0.45, 0.65), e = h.e(0.07, 0.2), w = h.e(0.9, 2), l = h.e(0.3, Z - w - 0.3); return { c: [[0, 0], [x, 0], [x, l], [x + e, l], [x + e, 0], [X, 0], [X, Z], [x + e, Z], [x + e, l + w], [x, l + w], [x, Z], [0, Z]], portes: [{ t: 'opening', a: [x + e / 2, l], b: [x + e / 2, l + w] }] }; }),
  'cuisine ouverte, muret de bar 110 accroche au mur': (h) => autour(h, (X, Z) => { const x = X * h.e(0.45, 0.65), l = h.e(1.2, 2.4), e = h.e(0.1, 0.2); return { c: [[0, 0], [x, 0], [x, l], [x + e, l], [x + e, 0], [X, 0], [X, Z], [0, Z]], h: (p, q) => (Math.max(p[1], q[1]) <= l + 0.01 && Math.min(p[0], q[0]) > x - 0.01 && Math.max(p[0], q[0]) < x + e + 0.01 ? 1.1 : 2.5) }; }),
  'cuisine ouverte, muret ou ilot isole': (h) => autour(h, (X, Z) => { const [w, d] = [h.e(1.2, 2.2), h.e(0.1, 0.9)], x = h.e(1, X - w - 1), z = h.e(1.2, Z - d - 1); return { c: R(0, 0, X, Z), libres: [{ c: R(x, z, x + w, z + d), h: 1.1 }] }; }),
  // Salle de bains
  'WC dans la salle de bains': (h) => { const pl = couloir(h, fine(h)); const v = pl.pieces[1].c, [x0, x1, z1] = [v[0][0], v[1][0], v[2][1]]; const [w, l] = [h.e(0.85, 1), h.e(1.15, 1.5)]; pl.pieces[1].c = [[x0 + w, 0], [x1, 0], [x1, z1], [x0, z1], [x0, l], [x0 + w, l]]; pl.pieces.push({ n: 'WC', c: R(x0, 0, x0 + w, l) }); pl.portes.push(h.nu() < 0.5 ? { t: 'door', a: [x0 + 0.1, l], b: [x0 + 0.1 + 0.65, l] } : { t: 'door', a: [x0 + w, l - 0.85], b: [x0 + w, l - 0.15] }); return pl; },
  'douche a l italienne, paroi maconnee 80-120': (h) => { const pl = couloir(h, fine(h)); const v = pl.pieces[1].c, [x0, x1, z1] = [v[0][0], v[1][0], v[2][1]]; const [z, l, e] = [h.e(0.85, 1.05), h.e(0.8, 1.2), h.e(0.07, 0.12)]; pl.pieces[1].c = [[x0, 0], [x1, 0], [x1, z1], [x0, z1], [x0, z + e], [x0 + l, z + e], [x0 + l, z], [x0, z]]; return pl; },
  'salle d eau prise sur la chambre': (h) => { const e = fine(h); const pl = rangees(h, 2, 2, e); const c = pl.pieces[0].c, X = c[1][0], [w, l] = [h.e(1.3, 1.9), h.e(1.8, 2.3)]; pl.pieces[0].c = [[0, 0], [X - w, 0], [X - w, l], [X, l], [X, c[2][1]], [0, c[2][1]]]; pl.pieces.push({ n: 'Eau', c: R(X - w, 0, X, l) }); pl.portes = pl.portes.filter((p) => !(p.a[0] === X && p.b[0] === X && p.a[1] < l + 0.3)); pl.portes = pl.portes.filter((p) => !(p.t === 'window' && p.b[0] > X - w - 0.1 && p.a[0] < X)); pl.portes.push({ t: 'door', a: [X - w, 0.5], b: [X - w, 1.23] }); return pl; },
  // Biais
  'cloison en biais entre deux pieces': (h) => { const [X, Z, d, q] = [h.e(6.5, 8.5), h.e(3.4, 4.6), h.e(0.4, 2) * h.un([1, -1]), h.e(1, 1.4)], x = X / 2; const a: P = [x - d / 2, 0], b: P = [x + d / 2, Z]; return { pieces: [{ n: 'A', c: [[0, 0], a, b, [0, Z]] }, { n: 'B', c: [a, [X, 0], [X, Z], b] }, { n: 'K', c: R(0, Z, X, Z + q) }], portes: [porte([0.3, Z], [x - 1.2, Z], h), porte([x + 1.2, Z], [X - 0.3, Z], h), porte([a[0] + (b[0] - a[0]) * 0.15, Z * 0.15], [a[0] + (b[0] - a[0]) * 0.85, Z * 0.85], h)], e: fine(h) }; },
  'pan coupe avec sa porte': (h) => { const pl = couloir(h, fine(h)); const u = pl.pieces[0].c, k = pl.pieces[3].c; const a = u[1][0], p = u[2][1], d = h.e(0.75, 1.1); const v = pl.pieces[1]; pl.pieces[0].c = [[0, 0], [a, 0], [a, p - d], [a - d, p], [0, p]]; pl.pieces[3].c = [k[0], [a - d, p], [a, p - d], [a, p], k[1], k[2], k[3]]; void v; pl.portes[0] = porte([a - d, p], [a, p - d], h, 'door', [0.7, 0.75]); return pl; },
  'grand pan coupe dans le sejour': (h) => autour(h, (X, Z) => { const d = h.e(0.6, 1.6); return { c: [[d, 0], [X, 0], [X, Z], [0, Z], [0, d]] }; }),
  // Poteau
  'poteau isole 20-50': (h) => autour(h, (X, Z) => { const [a, b] = [h.e(0.2, 0.5), h.e(0.2, 0.5)], x = h.e(1, X - a - 1), z = h.e(1, Z - b - 1); return { c: R(0, 0, X, Z), libres: [{ c: R(x, z, x + a, z + b) }] }; }),
  'poteau isole a 10-40 du mur': (h) => autour(h, (X, Z) => { const [a, b] = [h.e(0.2, 0.4), h.e(0.2, 0.4)], x = h.e(1, X - a - 1), z = h.e(0.1, 0.4); return { c: R(0, 0, X, Z), libres: [{ c: R(x, z, x + a, z + b) }] }; }),
  'deux poteaux dans l axe du salon-cuisine': (h) => autour(h, (X, Z) => { const a = h.e(0.2, 0.35), x = X * h.e(0.4, 0.6); return { c: R(0, 0, X, Z), libres: [{ c: R(x, Z * 0.3 - a, x + a, Z * 0.3) }, { c: R(x, Z * 0.7, x + a, Z * 0.7 + a) }] }; }),
  // Cheminée
  'cheminee 100-180 x 30-60 en facade': (h) => autour(h, (X, Z) => { const [w, d] = [h.e(1, 1.8), h.e(0.3, 0.6)], x = h.e(0.4, X - w - 0.4); return { c: [[0, 0], [x, 0], [x, d], [x + w, d], [x + w, 0], [X, 0], [X, Z], [0, Z]] }; }),
  'cheminee et son foyer ouvert': (h) => autour(h, (X, Z) => { const [w, d] = [h.e(1.2, 1.8), h.e(0.4, 0.65)], x = h.e(0.4, X - w - 0.4), j = h.e(0.15, 0.3), f = h.e(0.25, d - 0.08); return { c: [[0, 0], [x, 0], [x, d], [x + j, d], [x + j, d - f], [x + w - j, d - f], [x + w - j, d], [x + w, d], [x + w, 0], [X, 0], [X, Z], [0, Z]] }; }),
  'cheminees dos a dos sur un refend 20-50': (h) => { const e = h.e(0.2, 0.5), pl = enfilade(h, 2, un(e)); const [A, B] = pl.pieces, x = A.c[1][0], X = B.c[1][0], Z = A.c[2][1], w = h.e(1, 1.5), z = h.e(0.4, Z - w - 1.3), [d, f] = [h.e(0.25, 0.45), h.e(0.25, 0.45)]; A.c = [[0, 0], [x, 0], [x, z], [x - d, z], [x - d, z + w], [x, z + w], [x, Z], [0, Z]]; B.c = [[x, 0], [X, 0], [X, Z], [x, Z], [x, z + w], [x + f, z + w], [x + f, z], [x, z]]; pl.portes = pl.portes.filter((p) => p.t === 'window'); pl.portes.push({ t: 'door', a: [x, z + w + 0.15 + e / 2], b: [x, z + w + 0.95 + e / 2] }); return pl; },
  'conduit au croisement de quatre pieces': (h) => { const pl = rangees(h, 2, 2, un(h.e(0.07, 0.2)), { decale: 0 }); const x = pl.pieces[0].c[1][0], z = pl.pieces[0].c[2][1], [a, b] = [h.e(0.2, 0.45), h.e(0.2, 0.45)]; const [A, B, C, D] = pl.pieces; const X = B.c[1][0], Z = C.c[2][1]; A.c = [[0, 0], [x, 0], [x, z - b], [x - a, z - b], [x - a, z], [0, z]]; B.c = [[x, 0], [X, 0], [X, z], [x + a, z], [x + a, z - b], [x, z - b]]; C.c = [[0, z], [x - a, z], [x - a, z + b], [x, z + b], [x, Z], [0, Z]]; D.c = [[x + a, z], [X, z], [X, Z], [x, Z], [x, z + b], [x + a, z + b]]; pl.portes = pl.portes.filter((p) => p.t === 'window'); pl.portes.push({ t: 'door', a: [x, 0.5], b: [x, 1.3] }, { t: 'door', a: [0.4, z], b: [1.2, z] }, { t: 'door', a: [X - 1.2, z], b: [X - 0.4, z] }); return pl; },
  // Escalier
  'escalier ferme au milieu, on tourne autour': (h) => { const pl = autour(h, (X, Z) => { const [w, d] = [h.e(0.9, 1.3), h.e(2, 2.6)], x = h.e(1.2, X - d - 1.2), z = h.e(1, Z - w - 1); return { c: R(0, 0, X, Z), trou: R(x, z, x + d, z + w), plus: [{ n: 'Esc', c: R(x, z, x + d, z + w) }], portes: [{ t: 'door', a: [x, z + 0.08], b: [x, z + 0.8] }] }; }, fine(h), h.e(6, 8), h.e(4, 5.5)); return pl; },
  'escalier au milieu, colle au mur du fond': (h) => autour(h, (X, Z) => { const [w, d] = [h.e(0.9, 1.2), h.e(2, Z - 1.1)], x = h.e(2, X - w - 2); return { c: [[0, 0], [x, 0], [x, d], [x + w, d], [x + w, 0], [X, 0], [X, Z], [0, Z]], plus: [{ n: 'Esc', c: R(x, 0, x + w, d) }], portes: [{ t: 'door', a: [x + 0.08, d], b: [x + 0.8, d] }] }; }, fine(h), h.e(6, 8), h.e(4, 5.5)),
  'escalier ouvert, un seul mur isole': (h) => autour(h, (X, Z) => { const [l, e] = [h.e(1.8, 2.8), h.e(0.07, 0.15)], x = h.e(1.2, X - l - 1.2), z = h.e(1, Z - 1.2); return { c: R(0, 0, X, Z), libres: [{ c: R(x, z, x + l, z + e) }] }; }),
  'escalier entre deux pieces, large 80-100': (h) => enfilade3(h, h.e(0.8, 1)), 'couloir etroit 80-95 long 5-8': (h) => couloir(h, fine(h), h.e(0.8, 0.95)),
  // Autres ordinaires
  'couloir en L': (h) => { const e = fine(h), [a, b, p, q, r] = [h.e(3, 4), h.e(3, 4), h.e(3, 4), h.e(1, 1.3), h.e(2.8, 3.8)]; return { pieces: [{ n: 'A', c: R(0, 0, a, p) }, { n: 'K', c: [[a, 0], [a + q, 0], [a + q, p + q], [0, p + q], [0, p], [a, p]] }, { n: 'B', c: R(a + q, 0, a + q + b, p + q) }, { n: 'C', c: R(0, p + q, a, p + q + r) }, { n: 'D', c: R(a, p + q, a + q + b, p + q + r) }], portes: [porte([a, 0.3], [a, p - 0.3], h), porte([a + q, 0.3], [a + q, p], h), porte([0.3, p + q], [a - 0.3, p + q], h), { t: 'door', a: [a + 0.15, p + q], b: [a + 0.9, p + q] }], e }; },
  'placards dos a dos entre deux chambres': (h) => { const e = fine(h), [a, b, Z, d] = [h.e(3, 4), h.e(3, 4), h.e(3.2, 4.2), 0.62], m = Z * h.e(0.4, 0.6); return { pieces: [{ n: 'A', c: [[0, 0], [a, 0], [a, m], [a + d, m], [a + d, Z], [0, Z]] }, { n: 'PA', c: R(a, 0, a + d, m) }, { n: 'B', c: R(a + d, 0, a + d + b, Z) }], portes: [{ t: 'door', a: [a, 0.2], b: [a, Math.min(m - 0.2, 1.5)] }, porte([a + d, m + 0.2], [a + d, Z - 0.2], h)], e }; },
  'porte dans l angle, a 5-12 du mur': (h) => { const pl = couloir(h, fine(h)); const a = pl.pieces[0].c[1][0], p = pl.pieces[0].c[2][1], k = h.e(0.05, 0.12) + pl.e([0, 0], [1, 0]) / 2; pl.portes[0] = { t: 'door', a: [a - k - 0.8, p], b: [a - k, p] }; pl.portes[1] = { t: 'door', a: [a + k, p], b: [a + k + 0.8, p] }; return pl; },
  'cloison dans le prolongement d un mur 20, au meme nu': (h) => { const pl = rangees(h, 2, 2, fine(h)); const x = pl.pieces[0].c[1][0], e0 = mince(h), z = pl.pieces[0].c[2][1], y = h.e(1, z - 1); const g = (0.2 - e0) / 2; const [A, B] = pl.pieces, X = B.c[1][0]; pl.e = (q, u) => (Math.abs(u[1]) > 0.9 && q[1] < y ? 0.2 : e0); A.c = [[0, 0], [x + g, 0], [x + g, y], [x, y], [x, z], [0, z]]; B.c = [[x + g, 0], [X, 0], [X, z], [x, z], [x, y], [x + g, y]]; pl.portes = pl.portes.filter((p) => p.t === 'window' || Math.abs(p.a[1] - p.b[1]) < 0.01); return pl; },
  'petit logement : studio, entree, salle d eau': (h) => { const [X, Z, a, b] = [h.e(4.5, 6), h.e(4.5, 6), h.e(1.6, 2.1), h.e(1.5, 2)], c = h.e(1.1, 1.5); return { pieces: [{ n: 'S', c: [[0, 0], [X, 0], [X, Z], [a + c, Z], [a + c, Z - b], [0, Z - b]] }, { n: 'Eau', c: R(0, Z - b, a, Z) }, { n: 'Ent', c: R(a, Z - b, a + c, Z) }], portes: [{ t: 'door', a: [a, Z - b + 0.4], b: [a, Z - b + 1.13] }, { t: 'door', a: [a + 0.15, Z - b], b: [a + 0.95, Z - b] }, { t: 'door', a: [a + 0.12, Z], b: [a + 1.0, Z] }], e: fine(h) }; },
};
function enfilade3(h: Al, w: number): Plan { const pl = enfilade(h, 3, fine(h)); const [A, B, C] = pl.pieces; const Z = A.c[2][1], x = A.c[1][0], X = h.e(3, 4.5) + x + w; B.c = R(x, 0, x + w, Z); C.c = R(x + w, 0, X, Z); pl.portes = [{ t: 'door', a: [x, 0.3], b: [x, 1.05] }, { t: 'door', a: [x + w, Z - 1.1], b: [x + w, Z - 0.35] }, porte([0.4, 0], [x - 0.4, 0], h, 'window', [0.9, 1.3])]; return pl; }

/* Autour de la croix : tout ce qui lui ressemble sans en être une. `J` sur une pièce ouverte veut dire « rien ne la ferme ». */
const quatre = (h: Al, e: Plan['e']) => { const pl = rangees(h, 2, 2, e, { decale: 0 }); const [A, , C, D] = pl.pieces; return { pl, x: A.c[1][0], z: A.c[2][1], X: D.c[1][0], Z: C.c[2][1] }; };
const sansPorteEn = (pl: Plan, f: (p: Porte) => boolean) => { pl.portes = pl.portes.filter((p) => !f(p)); return pl; };
/** Le refend de dessous s'arrête au ras d'une grande pièce ; `s` : ce qu'il y dépasse. */
const salonOuvert = (a: number, b: number, s0: number, s1: number, ox = 0): Fab => (h) => { const [e1, e2] = [h.e(a, b), h.e(a, b)]; const { pl, x, z, X, Z } = quatre(h, croise(e1, e2)); const s = s0 || s1 ? h.e(s0, s1) : 0, g = e2 / 2; const xo = x + (ox ? h.e(0.2, ox) * h.un([1, -1]) : 0); const k = z - e1 / 2 - s;
  const [A, , C, D] = pl.pieces; C.c = R(0, z, x, Z); D.c = R(x, z, X, Z); A.c = s ? [[0, 0], [X, 0], [X, z], [xo + g, z], [xo + g, k], [xo - g, k], [xo - g, z], [0, z]] : R(0, 0, X, z); pl.pieces = [A, C, D]; return sansPorteEn(pl, (p) => p.a[0] === x && p.b[0] === x && Math.max(p.a[1], p.b[1]) < z); };
const NEUFS: Record<string, Fab> = {
  'croix 20-60, deux epaisseurs': (h) => quatre(h, croise(h.e(0.2, 0.6), h.e(0.2, 0.6))).pl,
  'croix 20-60, non paralleles': (h) => tordre(quatre(h, croise(h.e(0.2, 0.6), h.e(0.2, 0.6))).pl, h.e(-0.08, 0.08), h.e(-0.02, 0.02)),
  'croix 20-60, une grande ouverture 150-250': (h) => { const { pl, x, z } = quatre(h, croise(h.e(0.2, 0.6), h.e(0.2, 0.6))); sansPorteEn(pl, (p) => p.a[0] === x && p.b[0] === x); pl.portes.push(porte([x, 0.35], [x, z - 0.35], h, 'opening', [1.5, 2.5])); return pl; },
  'croix 20-60, ouverture jusqu au ras de la croix': (h) => { const e = h.e(0.2, 0.6); const { pl, x, z } = quatre(h, un(e)); sansPorteEn(pl, (p) => p.a[0] === x && p.b[0] === x); pl.portes.push({ t: 'opening', a: [x, z - e / 2 - 0.02], b: [x, z - e / 2 - h.e(1.2, 2.2)] }); return pl; },
  'croix 20-60, bras absent, rien ne depasse': salonOuvert(0.2, 0.6, 0, 0), 'croix 20-60, bras qui depasse de 10-30': salonOuvert(0.2, 0.6, 0.1, 0.3), 'croix 20-60, bras qui depasse de 30-120': salonOuvert(0.2, 0.6, 0.3, 1.2), 'croix 20-60, bras de 30-120 a cote de l axe': salonOuvert(0.2, 0.6, 0.3, 1.2, 0.6),
  'cloison fine 7-14, bras qui depasse de 30-120': salonOuvert(0.07, 0.14, 0.3, 1.2), 'cloison fine 7-14, bras qui depasse de 10-30': salonOuvert(0.07, 0.14, 0.1, 0.3),
  'baionnette 5-15, refend 20-60': (h) => rangees(h, 3, 3, croise(h.e(0.2, 0.6), h.un([h.e(0.05, 0.1), h.e(0.2, 0.6)])), { decale: h.e(0.05, 0.15) }), 'baionnette 15-30, refend 20-60': (h) => rangees(h, 3, 3, croise(h.e(0.2, 0.6), h.un([h.e(0.05, 0.1), h.e(0.2, 0.6)])), { decale: h.e(0.15, 0.3) }), 'baionnette 30-70, refend 20-60': (h) => rangees(h, 3, 3, croise(h.e(0.2, 0.6), h.un([h.e(0.05, 0.1), h.e(0.2, 0.6)])), { decale: h.e(0.3, 0.7) }),
  // Une niche de 20-50 creusée dans un refend, juste au bout de la cloison de derrière.
  'niche 20-50 au dos d une cloison': (h) => { const [e, w] = [h.e(0.3, 0.6), h.e(0.2, 0.5)]; const { pl, x, z, X, Z } = quatre(h, croise(e, mince(h))); const d = h.e(0.12, e - 0.08), dx = h.e(-0.1, 0.1); const [A, , C, D] = pl.pieces; const y = z - 0; A.c = [[0, 0], [X, 0], [X, y], [x + dx + w / 2, y], [x + dx + w / 2, y + d], [x + dx - w / 2, y + d], [x + dx - w / 2, y], [0, y]]; C.c = R(0, z, x, Z); D.c = R(x, z, X, Z); pl.pieces = [A, C, D]; const e0 = pl.e; pl.e = (q, u) => (Math.abs(q[1] - (y + d)) < 0.01 && Math.abs(u[0]) > 0.9 ? 2 * (e / 2 - d) > 0.02 ? 0.02 : 0.02 : Math.abs(q[1] - y) < d + 0.01 && q[1] > y + 0.01 && Math.abs(q[0] - x) < w ? 0.0001 : e0(q, u)); return sansPorteEn(pl, (p) => p.a[0] === x && p.b[0] === x && Math.max(p.a[1], p.b[1]) < z); },
  'conduit 20-45 au croisement, murs 20-50': (h) => { const pl = CAS['conduit au croisement de quatre pieces'](h); const e = croise(h.e(0.2, 0.5), h.e(0.2, 0.5)); pl.e = e; const g = 0.25; pl.pieces.forEach((p) => { void g; void p; }); return pl; },
  'poteau 8-14 seul': (h) => autour(h, (X, Z) => { const [a, b] = [h.e(0.08, 0.14), h.e(0.08, 0.14)], x = h.e(1, X - 1), z = h.e(1, Z - 1); return { c: R(0, 0, X, Z), libres: [{ c: R(x, z, x + a, z + b) }] }; }),
  'gaine 8-15 en saillie dans un angle ou un mur': (h) => autour(h, (X, Z) => { const [w, d] = [h.e(0.08, 0.15), h.e(0.08, 0.3)], x = h.e(1, X - 1); return h.nu() < 0.5 ? { c: [[0, 0], [x, 0], [x, d], [x + w, d], [x + w, 0], [X, 0], [X, Z], [0, Z]] } : { c: [[w, 0], [X, 0], [X, Z], [0, Z], [0, d], [w, d]] }; }),
  'passage etroit 45-60 entre deux bouts, cloison en face': (h) => { const e = h.e(0.07, 0.2); const { pl, x, z, X, Z } = quatre(h, un(e)); const w = h.e(0.45, 0.6); const [A, , C, D] = pl.pieces; A.c = R(0, 0, X, z); C.c = R(0, z, X, Z); const s = h.e(0.8, Z - z - 1); D.c = R(0, Z, X, Z + 2.5); void s; pl.pieces = [A, C, D]; pl.portes = [{ t: 'opening', a: [x - w / 2, z], b: [x + w / 2, z] }, porte([0.3, Z], [X - 0.3, Z], h)]; return pl; },
};
Object.assign(CAS, NEUFS);
/** `99` dans un contour : la profondeur du séjour. */
const poser = (pl: Plan): Plan => { const s = pl.pieces[0]; if (!s.c.some((q) => q[1] === 99)) return pl; const Z = pl.pieces[1].c[2][1]; s.c = s.c.map((q) => (q[1] === 99 ? [q[0], Z] : q)); return pl; };

it('juge', () => {
  const N = Number(process.env.N ?? 10), G = Number(process.env.G ?? 1), F = process.env.F && new RegExp(process.env.F); const out: any = {};
  const jeu = (nom: string, M: string, c: number, faire: (h: Al) => any) => { const cle = `${nom} | ${M}`; if (F && !F.test(cle)) return; out[cle] = []; for (let i = 0; i < N; i++) { const h = alea(G + c * 10007 + i); let r: any; try { r = faire(h); } catch (e: any) { r = { err: String(e.stack).slice(0, 400) }; } out[cle].push(r); } };
  const rel = (surfaces: any[]) => ({ modelPath: '', passages: 1, objects: [], surfaces }) as never;
  const MO = Object.entries(MODES).filter(([k]) => !process.env.M || process.env.M.split(',').includes(k));
  Object.entries(CAS).forEach(([nom, f], c) => MO.forEach(([M, m]) => jeu(nom, M, c, (h) => { const x = rendre(poser(f(h)), h, m); vider(); st().finalize(rel(x.surfaces)); return { v: x.vrai, p: x.portes, l: x.libres, ...(process.env.BRUT ? { s: x.surfaces } : {}), ...rendu(0) }; })));
  // Deux étages : le rez-de-chaussée ne doit pas bouger, l'étage se lit comme seul.
  const DEUX: [string, Fab, Fab][] = [['deux etages, meme emprise', (h) => couloir(h, fine(h)), (h) => rangees(h, 3, 2, fine(h))], ['deux etages, etage plus petit', (h) => rangees(h, 3, 3, fine(h)), (h) => couloir(h, fine(h))], ['deux etages, refend 40-60 en bas', (h) => enfilade(h, 3, un(h.e(0.4, 0.6))), (h) => rangees(h, 2, 2, fine(h))]];
  DEUX.forEach(([nom, a, b], c) => MO.forEach(([M, m]) => jeu(nom, M, 500 + c, (h) => { const [x, y] = [rendre(a(h), h, m), rendre(b(h), h, m)]; vider(); st().finalize(rel(x.surfaces)); const seul = JSON.stringify(rendu(0)); const ren = y.surfaces.map((s: any) => ({ ...s, id: s.id.replace('8000-', '9000-') })); st().finalizeEtage(rel(ren), 1); const bouge = JSON.stringify(rendu(0)) !== seul; const haut = rendu(1); vider(); st().finalize(rel(ren)); const s2 = rendu(0); return { v: x.vrai, p: x.portes, l: [], ...JSON.parse(seul), bouge, haut: { n: haut.r.length, a: haut.r.map((r) => r.a), o: haut.o.length }, seul: { n: s2.r.length, a: s2.r.map((r) => r.a), o: s2.o.length } }; })));
  require('fs').writeFileSync(process.env.SORTIE!, JSON.stringify(out));
}, 5000000);
