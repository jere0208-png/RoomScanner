import { Animated, StyleSheet, View } from 'react-native';
import { G, Svg } from 'react-native-svg';
import type { ReactTestInstance } from 'react-test-renderer';

/** a, b, c, d, e, f : x' = ax + cy + e, y' = bx + dy + f. */
type M = [number, number, number, number, number, number];
const FIXE: M = [1, 0, 0, 1, 0, 0];
const fois = (m: M, n: M): M => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
/** Une valeur animée se lit sur son nœud : c'est ce que l'écran montre, même sans rendu. */
const lire = (v: unknown): unknown => (v && typeof (v as { __getValue?: unknown }).__getValue === 'function' ? (v as { __getValue: () => unknown }).__getValue() : v);
const nombre = (v: unknown, sinon = 0) => (Number.isFinite(Number(lire(v))) ? Number(lire(v)) : sinon);

/** Ce qu'une vue fait à ses enfants : sa place, puis sa transformation autour de son milieu. */
function matriceDeLaVue(style: unknown): M {
  const s = (StyleSheet.flatten(style as never) ?? {}) as Record<string, unknown>;
  let t = FIXE;
  for (const op of (Array.isArray(s.transform) ? s.transform : []) as Record<string, unknown>[]) {
    const [nom, brut] = Object.entries(op)[0];
    const v = lire(brut);
    if (nom === 'translateX') t = fois(t, [1, 0, 0, 1, Number(v), 0]);
    else if (nom === 'translateY') t = fois(t, [1, 0, 0, 1, 0, Number(v)]);
    else if (nom === 'scale') t = fois(t, [Number(v), 0, 0, Number(v), 0, 0]);
    else if (nom === 'scaleX') t = fois(t, [Number(v), 0, 0, 1, 0, 0]);
    else if (nom === 'scaleY') t = fois(t, [1, 0, 0, Number(v), 0, 0]);
    else if (nom === 'rotate') {
      const r = String(v).endsWith('deg') ? (parseFloat(String(v)) * Math.PI) / 180 : parseFloat(String(v));
      t = fois(t, [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]);
    }
  }
  const [mx, my] = [nombre(s.width) / 2, nombre(s.height) / 2];
  return fois([1, 0, 0, 1, nombre(s.left) + mx, nombre(s.top) + my], fois(t, [1, 0, 0, 1, -mx, -my]));
}

/**
 * OÙ UN POINT DU DESSIN EST À L'ÉCRAN — pour les bancs. Une couche du plan se
 * dessine sur sa feuille (`src/ui/feuilleDuPlan`) : un `<G transform="matrix(…)">`
 * la pose. Un mot, lui, a son petit papier (`EtiquetteDuPlan`) : des vues
 * placées et réduites, remontées jusqu'à la couche du geste, exclue.
 */
export function aLEcran(n: ReactTestInstance, p: { x: number; y: number }): { x: number; y: number } {
  let m: M = FIXE;
  let mot = false;
  for (let a = n.parent; a; a = a.parent) {
    if (a.type === G) {
      const g = /^matrix\(([^)]+)\)$/.exec(String(a.props.transform ?? ''));
      if (g) m = fois(g[1].split(/[ ,]+/).map(Number) as M, m);
    } else if (a.type === Svg && a.props.viewBox && !mot) {
      // La toile du plan a la même origine que son cadre ; le papier d'un mot, non.
      const [x, y, w] = String(a.props.viewBox).split(/[ ,]+/).map(Number);
      if (!estUnMot(a)) continue;
      const k = Number(a.props.width) / w;
      m = fois([k, 0, 0, k, -x * k, -y * k], m);
      mot = true;
    } else if (mot && (a.type === (Animated.View as unknown) || (a.type === View && !rendueParUneAnimee(a)))) {
      m = fois(matriceDeLaVue(a.props.style), m);
      if (a.props.testID === 'mots-du-plan') break;
    }
  }
  return { x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] };
}

/** La vue qu'une vue animée rend porte ses valeurs du dernier rendu ; l'animée, celles de l'instant. */
function rendueParUneAnimee(v: ReactTestInstance): boolean {
  for (let a = v.parent; a; a = a.parent) {
    if (a.type === (Animated.View as unknown)) return true;
    if (a.type === View) return false;
  }
  return false;
}

function estUnMot(svg: ReactTestInstance): boolean {
  for (let a = svg.parent; a; a = a.parent) if (a.props.testID === 'mots-du-plan') return true;
  return false;
}

/** L'agrandissement que ses feuilles donnent à un nœud : une épaisseur, un corps de texte. */
export function encreDe(n: ReactTestInstance): number {
  const o = aLEcran(n, { x: 0, y: 0 });
  const u = aLEcran(n, { x: 1, y: 0 });
  return Math.hypot(u.x - o.x, u.y - o.y);
}

/**
 * CE QUE CHAQUE VUE AU-DESSUS D'UN MOT LUI FAIT, du papier à la couche du
 * geste : son échelle, et l'échelle cumulée depuis la couche. Deux vues qui se
 * compensent donnent un compte juste à la fin et une image perdue au milieu :
 * le navigateur redessine et ne le montre pas, l'iPhone oui.
 */
export function etagesDuMot(svg: ReactTestInstance): { seule: number; cumulee: number }[] {
  const seules: number[] = [];
  for (let a = svg.parent; a; a = a.parent) {
    if (a.type === (Animated.View as unknown) || (a.type === View && !rendueParUneAnimee(a))) {
      const m = matriceDeLaVue(a.props.style);
      seules.unshift(Math.hypot(m[0], m[1]));
      if (a.props.testID === 'mots-du-plan') break;
    }
  }
  let cumulee = 1;
  return seules.map((seule) => ({ seule, cumulee: (cumulee *= seule) }));
}
