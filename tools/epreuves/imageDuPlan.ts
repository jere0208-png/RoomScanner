import * as RNSvg from 'react-native-svg';
import type { ReactTestInstance } from 'react-test-renderer';
import { aLEcran } from './feuille';

/** Un meuble se dessine dans des `<G transform="translate(…) rotate(…)">`, que `aLEcran` ne lit pas. */
function dansSaFeuille(n: ReactTestInstance, p: { x: number; y: number }) {
  let q = p;
  for (let a = n.parent; a; a = a.parent) {
    const t = a.type === (RNSvg.G as unknown) && typeof a.props.transform === 'string' ? a.props.transform : '';
    if (t.startsWith('matrix')) break;
    for (const [, nom, brut] of [...t.matchAll(/(\w+)\(([^)]*)\)/g)].reverse()) {
      const v = brut.split(/[ ,]+/).map(Number);
      if (nom === 'translate') q = { x: q.x + v[0], y: q.y + (v[1] ?? 0) };
      else if (nom === 'scale') q = { x: q.x * v[0], y: q.y * (v[1] ?? v[0]) };
      else if (nom === 'rotate') {
        const [r, cx, cy] = [(v[0] * Math.PI) / 180, v[1] ?? 0, v[2] ?? 0];
        q = { x: cx + (q.x - cx) * Math.cos(r) - (q.y - cy) * Math.sin(r), y: cy + (q.x - cx) * Math.sin(r) + (q.y - cy) * Math.cos(r) };
      }
    }
  }
  return q;
}

/** Le plan monté dans une épreuve, écrit en SVG pour le regarder : jamais au point près de l'iPhone, assez pour voir ce qui se marche dessus. */
export function imageDuPlan(r: ReactTestInstance, L: number, H: number): string {
  const noms: [unknown, string, string[]][] = [
    [RNSvg.Path, 'path', ['d']],
    [RNSvg.Rect, 'rect', ['x', 'y', 'width', 'height', 'rx']],
    [RNSvg.Line, 'line', ['x1', 'y1', 'x2', 'y2']],
    [RNSvg.Circle, 'circle', ['cx', 'cy', 'r']],
    [RNSvg.Polygon, 'polygon', ['points']],
    [RNSvg.Polyline, 'polyline', ['points']],
    [RNSvg.Text, 'text', ['x', 'y']],
  ];
  const encre = ['fill', 'stroke', 'strokeWidth', 'strokeDasharray', 'strokeLinejoin', 'opacity', 'fillOpacity', 'strokeOpacity', 'fontSize', 'fontWeight', 'textAnchor', 'transform'];
  const net = (v: unknown) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const out: string[] = [];
  for (const n of r.findAll((x) => noms.some(([t]) => t === x.type))) {
    let a: ReactTestInstance | null = n.parent;
    let cache = false;
    for (; a; a = a.parent) if (a.type === (RNSvg.Defs as unknown) || a.type === (RNSvg.Pattern as unknown) || a.type === (RNSvg.ClipPath as unknown)) cache = true;
    if (cache) continue;
    const [, balise, siennes] = noms.find(([t]) => t === n.type)!;
    const [o, u, v] = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }].map((p) => aLEcran(n, dansSaFeuille(n, p)));
    const m = [u.x - o.x, u.y - o.y, v.x - o.x, v.y - o.y, o.x, o.y].map((x) => x.toFixed(4)).join(' ');
    const at = [...siennes, ...encre]
      .filter((k) => n.props[k] !== undefined && typeof n.props[k] !== 'object')
      .map((k) => `${k === 'transform' ? k : k.replace(/[A-Z]/g, (l) => `-${l.toLowerCase()}`)}="${/^url/.test(String(n.props[k])) ? 'none' : net(n.props[k])}"`);
    const texte = balise === 'text' ? net(([] as unknown[]).concat(n.props.children ?? []).filter((x) => typeof x !== 'object').join('')) : '';
    out.push(`<g transform="matrix(${m})"><${balise} ${at.join(' ')}>${texte}</${balise}></g>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${2 * L}" height="${2 * H}" viewBox="0 0 ${L} ${H}" font-family="Inter, Helvetica, Arial, sans-serif"><rect width="${L}" height="${H}" fill="#fff"/>${out.join('\n')}</svg>`;
}
