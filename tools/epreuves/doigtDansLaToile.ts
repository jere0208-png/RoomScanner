import { Circle, Defs, Ellipse, G, Line, Path, Polygon, Polyline, Rect, Svg } from 'react-native-svg';
import type { ReactTestInstance } from 'react-test-renderer';

/**
 * QUI RÉPOND SOUS LE DOIGT, à la règle de l'iPhone (`RNSVGRenderable.hitTest`) :
 *  - du dessus vers le dessous, le premier tracé qui contient le point le prend ;
 *  - l'INTÉRIEUR d'un tracé compte, même sans couleur (`fill="none"`) ;
 *  - un `<G pointerEvents="none">` ne rend pas ses enfants sourds ;
 *  - un groupe n'écoute que dans le cadre de ses TRACÉS, épaisseur des traits non comprise (`RNSVGGroup.pathBounds`) :
 *    une ligne seule, même large, y est sourde quand elle est d'aplomb ;
 *  - si aucun enfant ne répond, le groupe se teste LUI-MÊME sur la réunion de leurs tracés, muets compris, sans leur
 *    pair-impair et sa transformation défaite deux fois : il avale l'appui. `pointerEvents="none"` ne fait taire que ce test-là ;
 *  - puis l'appui remonte au premier ancêtre qui a un geste.
 */
type P = { x: number; y: number };
/** x' = ax + cy + e, y' = bx + dy + f. */
type M = [number, number, number, number, number, number];
const fois = (m: M, n: M): M => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const inverse = ([a, b, c, d, e, f]: M): M => {
  const k = a * d - b * c;
  return [d / k, -b / k, -c / k, a / k, (c * f - d * e) / k, (b * e - a * f) / k];
};
const porter = (m: M, p: P): P => ({ x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] });

function matrice(t: unknown): M {
  let m: M = [1, 0, 0, 1, 0, 0];
  if (t === undefined || t === null) return m;
  if (typeof t !== 'string') throw new Error(`transform non lu par ce banc : ${JSON.stringify(t)}`);
  for (const [, nom, args] of t.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const v = args.split(/[ ,]+/).filter(Boolean).map(Number);
    if (nom === 'matrix') m = fois(m, v as M);
    else if (nom === 'translate') m = fois(m, [1, 0, 0, 1, v[0], v[1] ?? 0]);
    else if (nom === 'scale') m = fois(m, [v[0], 0, 0, v[1] ?? v[0], 0, 0]);
    else if (nom === 'rotate') {
      const [s, c] = [Math.sin((v[0] * Math.PI) / 180), Math.cos((v[0] * Math.PI) / 180)];
      const [x, y] = [v[1] ?? 0, v[2] ?? 0];
      m = fois(m, [c, s, -s, c, x - x * c + y * s, y - x * s - y * c]);
    } else throw new Error(`transform inconnu : ${nom}`);
  }
  return m;
}

/** Un tracé, en lignes brisées : M L H V A Z, tout ce que le plan écrit. */
function briser(d: string): P[][] {
  const out: P[][] = [];
  let ici: P = { x: 0, y: 0 };
  for (const [, lettre, reste] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const v = (reste.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number);
    const rel = lettre === lettre.toLowerCase();
    const point = (x: number, y: number): P => (rel ? { x: ici.x + x, y: ici.y + y } : { x, y });
    const L = lettre.toUpperCase();
    const aller = (p: P) => { out[out.length - 1].push(p); ici = p; };
    if (L === 'Z') { const l = out[out.length - 1]; if (l) { l.push(l[0]); ici = l[0]; } }
    else if (L === 'H') for (const x of v) aller({ x: rel ? ici.x + x : x, y: ici.y });
    else if (L === 'V') for (const y of v) aller({ x: ici.x, y: rel ? ici.y + y : y });
    else if (L === 'M' || L === 'L')
      for (let i = 0; i < v.length; i += 2) {
        const p = point(v[i], v[i + 1]);
        if (L === 'M' && i === 0) { out.push([p]); ici = p; } else aller(p);
      }
    else if (L === 'A')
      for (let i = 0; i < v.length; i += 7) {
        // Des arcs de cercle seulement : le plan n'en dessine pas d'autres.
        const r = v[i], grand = !!v[i + 3], sens = !!v[i + 4];
        const de = ici, a = point(v[i + 5], v[i + 6]);
        const l = Math.hypot(a.x - de.x, a.y - de.y) || 1e-9;
        const h = Math.sqrt(Math.max(0, r * r - (l * l) / 4)) * (grand === sens ? -1 : 1);
        const c = { x: (de.x + a.x) / 2 - (h * (a.y - de.y)) / l, y: (de.y + a.y) / 2 + (h * (a.x - de.x)) / l };
        const t0 = Math.atan2(de.y - c.y, de.x - c.x);
        let t = Math.atan2(a.y - c.y, a.x - c.x) - t0;
        if (sens && t < 0) t += 2 * Math.PI;
        if (!sens && t > 0) t -= 2 * Math.PI;
        const rr = Math.hypot(de.x - c.x, de.y - c.y);
        for (let k = 1; k <= 12; k++) aller({ x: c.x + rr * Math.cos(t0 + (t * k) / 12), y: c.y + rr * Math.sin(t0 + (t * k) / 12) });
      }
    else {
      // Une courbe : son dernier point suffit, aucune ne porte de geste sur le plan.
      const n = v.length;
      if (n >= 2) aller(point(v[n - 2], v[n - 1]));
    }
  }
  return out;
}

const points = (v: unknown): P[] => {
  const n = String(v).trim().split(/[ ,]+/).map(Number);
  return Array.from({ length: Math.floor(n.length / 2) }, (_, i) => ({ x: n[2 * i], y: n[2 * i + 1] }));
};
function dedans(p: P, l: P[]): boolean {
  let oui = false;
  for (let i = 0, j = l.length - 1; i < l.length; j = i++)
    if (l[i].y > p.y !== l[j].y > p.y && p.x < ((l[j].x - l[i].x) * (p.y - l[i].y)) / (l[j].y - l[i].y) + l[i].x) oui = !oui;
  return oui;
}
function auTrait(p: P, l: P[]): number {
  let min = Infinity;
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const l2 = dx * dx + dy * dy;
    const t = l2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2 : 0;
    // À bout franc, un trait s'arrête à ses bouts.
    if (l.length === 2 && l2 && (t < 0 || t > 1)) continue;
    const u = Math.max(0, Math.min(1, t));
    min = Math.min(min, Math.hypot(a.x + dx * u - p.x, a.y + dy * u - p.y));
  }
  return min;
}

const FORMES = new Set<unknown>([Rect, Circle, Ellipse, Line, Path, Polygon, Polyline]);
const gardees = new WeakMap<object, P[][]>();
/** Les lignes d'une forme, sans l'épaisseur de son trait. Gardées avec ses props : une grille pose des milliers de doigts. */
function lignesDe(n: ReactTestInstance): P[][] {
  let l = gardees.get(n.props);
  if (!l) gardees.set(n.props, (l = lireLesLignes(n)));
  return l;
}
function lireLesLignes(n: ReactTestInstance): P[][] {
  const s = n.props;
  const nb = (k: string) => Number(s[k] ?? 0);
  if (n.type === Circle || n.type === Ellipse) {
    const [rx, ry] = n.type === Circle ? [nb('r'), nb('r')] : [nb('rx'), nb('ry')];
    return [Array.from({ length: 24 }, (_, i) => ({ x: nb('cx') + rx * Math.cos((i * Math.PI) / 12), y: nb('cy') + ry * Math.sin((i * Math.PI) / 12) }))];
  }
  return n.type === Rect
      ? [[{ x: nb('x'), y: nb('y') }, { x: nb('x') + nb('width'), y: nb('y') }, { x: nb('x') + nb('width'), y: nb('y') + nb('height') }, { x: nb('x'), y: nb('y') + nb('height') }, { x: nb('x'), y: nb('y') }]]
      : n.type === Line
        ? [[{ x: nb('x1'), y: nb('y1') }, { x: nb('x2'), y: nb('y2') }]]
        : n.type === Polygon || n.type === Polyline
          ? [points(s.points)]
          : n.type === Path
            ? briser(String(s.d ?? ''))
            : [];
}

function touche(n: ReactTestInstance, p: P): boolean {
  const s = n.props;
  const nb = (k: string) => Number(s[k] ?? 0);
  const lignes = lignesDe(n);
  const trait = s.stroke && s.stroke !== 'none' ? Number(s.strokeWidth ?? 1) / 2 : 0;
  if (n.type === Circle || n.type === Ellipse) return Math.hypot(p.x - nb('cx'), p.y - nb('cy')) <= nb('r') + trait;
  // Un tracé en pair-impair a ses trous : le poché ne prend pas le milieu des pièces.
  const n0 = lignes.filter((l) => l.length > 2 && dedans(p, l)).length;
  if (n.type !== Line && (s.fillRule === 'evenodd' ? n0 % 2 === 1 : n0 > 0)) return true;
  return trait > 0 && lignes.some((l) => auTrait(p, n.type === Polygon ? [...l, l[0]] : l) <= trait);
}

/** La toile du plan : le premier `Svg`, les mots ont les leurs et sont sourds. */
const toile = (r: ReactTestInstance) => r.findAllByType(Svg).find((s) => String(s.props.viewBox ?? '').startsWith('-') || Number(s.props.width) > 300)!;

type Union = { lignes: P[][]; x0: number; y0: number; x1: number; y1: number };
const IDENTITE: M = [1, 0, 0, 1, 0, 0];
/** La réunion des tracés d'un groupe, dans son repère : muets compris, et sans leur pair-impair. */
function unionDe(g: ReactTestInstance): Union {
  const u: Union = { lignes: [], x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const visiter = (n: ReactTestInstance, m: M) => {
    if (n.type === Defs) return;
    const ici = FORMES.has(n.type) || n.type === G ? fois(m, matrice(n.props.transform)) : m;
    if (FORMES.has(n.type)) {
      for (const l of lignesDe(n).map((x) => x.map((q) => porter(ici, q)))) {
        u.lignes.push(l);
        for (const q of l) {
          u.x0 = Math.min(u.x0, q.x); u.x1 = Math.max(u.x1, q.x);
          u.y0 = Math.min(u.y0, q.y); u.y1 = Math.max(u.y1, q.y);
        }
      }
      return;
    }
    for (const e of n.children) if (typeof e !== 'string') visiter(e, ici);
  };
  for (const e of g.children) if (typeof e !== 'string') visiter(e, IDENTITE);
  return u;
}
/** Combien de fois les tracés tournent autour du point : la règle d'un groupe, qui ignore `evenodd`. */
function tours(p: P, lignes: P[][]): number {
  let n = 0;
  for (const l of lignes)
    for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
      const [a, b] = [l[j], l[i]];
      if (a.y > p.y === b.y > p.y) continue;
      if (p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) n += b.y > a.y ? 1 : -1;
    }
  return n;
}

/** Ce qui répond à ce point de l'écran — un tracé, ou un groupe pour lui-même — ou rien. */
export function traceSousLeDoigt(r: ReactTestInstance, p: P): ReactTestInstance | null {
  const sousLui = (n: ReactTestInstance, q: P): ReactTestInstance | null => {
    for (const e of [...n.children].reverse()) {
      const pris = typeof e === 'string' ? null : viser(e, q);
      if (pris) return pris;
    }
    return null;
  };
  const viser = (n: ReactTestInstance, q: P): ReactTestInstance | null => {
    if (n.type === Defs) return null;
    if (FORMES.has(n.type)) return n.props.pointerEvents !== 'none' && touche(n, porter(inverse(matrice(n.props.transform)), q)) ? n : null;
    if (n.type !== G) return sousLui(n, q);
    const retour = inverse(matrice(n.props.transform));
    const ici = porter(retour, q);
    const u = unionDe(n);
    if (!(ici.x >= u.x0 && ici.x < u.x1 && ici.y >= u.y0 && ici.y < u.y1)) return null;
    // Le natif défait deux fois la transformation du groupe avant de le tester, lui.
    return sousLui(n, ici) ?? (n.props.pointerEvents !== 'none' && tours(porter(retour, ici), u.lignes) ? n : null);
  };
  return sousLui(toile(r), p);
}

/** Pose un doigt et le lève, comme sur l'iPhone. Rend ce qui a répondu. */
export function geste(r: ReactTestInstance, p: P): (() => void) | null {
  for (let n: ReactTestInstance | null = traceSousLeDoigt(r, p) ?? toile(r); n; n = n.parent) {
    if (typeof n.props.onPress === 'function') return n.props.onPress as () => void;
    if (n.type === Svg) return null;
  }
  return null;
}

/** Les lignes d'une forme de la toile, là où l'écran les montre : toutes les transformations de ses groupes, même tournés. */
export function lignesALEcran(n: ReactTestInstance): P[][] {
  let m = IDENTITE;
  for (let a: ReactTestInstance | null = n; a && a.type !== Svg; a = a.parent) if (a === n || a.type === G) m = fois(matrice(a.props.transform), m);
  return lignesDe(n).map((l) => l.map((p) => porter(m, p)));
}
