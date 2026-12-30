import { G } from 'react-native-svg';
import type { ReactTestInstance } from 'react-test-renderer';

/**
 * OÙ UN POINT DU DESSIN EST À L'ÉCRAN — pour les bancs. Une couche du plan se
 * dessine sur sa feuille (`src/ui/feuilleDuPlan`) : un `<G transform="matrix(…)">`
 * la pose. Les coordonnées d'un nœud ne sont donc celles de l'écran qu'une
 * fois passées par les feuilles qui le portent.
 */
export function aLEcran(n: ReactTestInstance, p: { x: number; y: number }): { x: number; y: number } {
  let q = p;
  for (let a = n.parent; a; a = a.parent) {
    const m = a.type === G && /^matrix\(([^)]+)\)$/.exec(String(a.props.transform ?? ''));
    if (!m) continue;
    const [ma, mb, mc, md, me, mf] = m[1].split(/[ ,]+/).map(Number);
    q = { x: ma * q.x + mc * q.y + me, y: mb * q.x + md * q.y + mf };
  }
  return q;
}

/** L'agrandissement que ses feuilles donnent à un nœud : une épaisseur, un corps de texte. */
export function encreDe(n: ReactTestInstance): number {
  const o = aLEcran(n, { x: 0, y: 0 });
  const u = aLEcran(n, { x: 1, y: 0 });
  return Math.hypot(u.x - o.x, u.y - o.y);
}
