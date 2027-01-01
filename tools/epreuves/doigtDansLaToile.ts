import { Circle, Defs, Ellipse, G, Line, Path, Polygon, Polyline, Rect, Svg } from 'react-native-svg';
import type { ReactTestInstance } from 'react-test-renderer';

/**
 * QUI RÉPOND SOUS LE DOIGT, à la règle de l'iPhone (`RNSVGRenderable.hitTest`) :
 *  - du dessus vers le dessous, le premier tracé qui contient le point le prend ;
 *  - l'INTÉRIEUR d'un tracé compte, même sans couleur (`fill="none"`) ;
 *  - un `<G pointerEvents="none">` ne rend pas ses enfants sourds ;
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
function touche(n: ReactTestInstance, p: P): boolean {
  const s = n.props;
  const nb = (k: string) => Number(s[k] ?? 0);
  const lignes: P[][] =
    n.type === Rect
      ? [[{ x: nb('x'), y: nb('y') }, { x: nb('x') + nb('width'), y: nb('y') }, { x: nb('x') + nb('width'), y: nb('y') + nb('height') }, { x: nb('x'), y: nb('y') + nb('height') }, { x: nb('x'), y: nb('y') }]]
      : n.type === Line
        ? [[{ x: nb('x1'), y: nb('y1') }, { x: nb('x2'), y: nb('y2') }]]
        : n.type === Polygon || n.type === Polyline
          ? [points(s.points)]
          : n.type === Path
            ? briser(String(s.d ?? ''))
            : [];
  const trait = s.stroke && s.stroke !== 'none' ? Number(s.strokeWidth ?? 1) / 2 : 0;
  if (n.type === Circle || n.type === Ellipse) return Math.hypot(p.x - nb('cx'), p.y - nb('cy')) <= nb('r') + trait;
  // Un tracé en pair-impair a ses trous : le poché ne prend pas le milieu des pièces.
  const n0 = lignes.filter((l) => l.length > 2 && dedans(p, l)).length;
  if (n.type !== Line && (s.fillRule === 'evenodd' ? n0 % 2 === 1 : n0 > 0)) return true;
  return trait > 0 && lignes.some((l) => auTrait(p, n.type === Polygon ? [...l, l[0]] : l) <= trait);
}

/** La toile du plan : le premier `Svg`, les mots ont les leurs et sont sourds. */
const toile = (r: ReactTestInstance) => r.findAllByType(Svg).find((s) => String(s.props.viewBox ?? '').startsWith('-') || Number(s.props.width) > 300)!;

/** Le tracé du dessus à ce point de l'écran, ou rien. */
export function traceSousLeDoigt(r: ReactTestInstance, p: P): ReactTestInstance | null {
  let pris: ReactTestInstance | null = null;
  const visiter = (n: ReactTestInstance, m: M) => {
    let ici = m;
    if (FORMES.has(n.type)) {
      if (n.props.pointerEvents !== 'none' && touche(n, porter(inverse(fois(m, matrice(n.props.transform))), p))) pris = n;
      return;
    }
    if (n.type === Defs) return;
    if (n.type === G) ici = fois(m, matrice(n.props.transform));
    for (const e of n.children) if (typeof e !== 'string') visiter(e, ici);
  };
  for (const e of toile(r).children) if (typeof e !== 'string') visiter(e, [1, 0, 0, 1, 0, 0]);
  return pris;
}

/** Pose un doigt et le lève, comme sur l'iPhone. Rend ce qui a répondu. */
export function geste(r: ReactTestInstance, p: P): (() => void) | null {
  for (let n: ReactTestInstance | null = traceSousLeDoigt(r, p) ?? toile(r); n; n = n.parent) {
    if (typeof n.props.onPress === 'function') return n.props.onPress as () => void;
    if (n.type === Svg) return null;
  }
  return null;
}
