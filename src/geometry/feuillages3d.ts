/**
 * UNE COURONNE DE FEUILLES — olivier, ficus, buis, jardinière.
 *
 * Des feuilles semées au hasard laissaient voir le mur et le tronc nu entre elles : des éclats
 * qui flottent. Ici un cœur d'ombre remplit la couronne, et les feuilles le couvrent à pas
 * réguliers, comme des tuiles : aucun trou, pour deux triangles la feuille.
 */
import type { Atelier, Commande, Gabarit } from './modeles3d';
import type { V3 } from './formes3d';
import { tonDe } from './teintes';

export interface Couronne {
  centre: V3;
  /** Les demi-axes de la couronne, feuilles comprises. */
  rayons: V3;
  feuilles: number;
  long: number;
  /** La largeur d'une feuille, en part de sa longueur. */
  large: number;
  couleur: string;
  /** Combien les pointes montent (1) ou pendent (−1). */
  port?: number;
  /** Le creux entre deux touffes, en part du rayon. */
  bosses?: number;
  /** Le cœur d'ombre, en part du rayon ; 0 : pas de cœur. */
  coeur?: number;
}

const OR = Math.PI * (3 - Math.sqrt(5));

export function couronne(a: Atelier, c: Commande, { W, D, H }: Gabarit, o: Couronne) {
  const [cx, cy, cz] = o.centre;
  const p = [c.hasard() * 6, c.hasard() * 6, c.hasard() * 6];
  // Des touffes : la boule parfaite fait un arbre de maquette.
  const relief = (d: V3) => 1 - (o.bosses ?? 0.14) * (0.5 + 0.5 * Math.sin(d[0] * 4.3 + p[0]) * Math.sin(d[1] * 4.7 + p[1]) * Math.sin(d[2] * 4.1 + p[2]) * 1.6);
  const coeur = o.coeur ?? 0.74;
  if (coeur > 0) {
    const [n, m] = [10, 5];
    const rang = (j: number) => {
      const v = (j / m) * Math.PI;
      const ds = Array.from({ length: n }, (_, k): V3 => { const t = (k / n) * Math.PI * 2; return [Math.sin(v) * Math.cos(t), -Math.cos(v), Math.sin(v) * Math.sin(t)]; });
      return { n: ds, p: ds.map((d): V3 => { const q = coeur * relief(d); return [cx + d[0] * o.rayons[0] * q, cy + d[1] * o.rayons[1] * q, cz + d[2] * o.rayons[2] * q]; }) };
    };
    const rangs = Array.from({ length: m + 1 }, (_, j) => rang(j));
    for (let j = 0; j < m; j++) a.bande(rangs[j].p, rangs[j + 1].p, rangs[j].n, rangs[j + 1].n, 'feuillage', tonDe(o.couleur, 0.6));
  }
  for (let k = 0; k < o.feuilles; k++) {
    const y = 1 - (2 * (k + 0.5)) / o.feuilles;
    const t = k * OR + c.hasard() * 0.5;
    const q = Math.sqrt(1 - y * y);
    const d: V3 = [q * Math.cos(t), y, q * Math.sin(t)];
    const long = o.long * (0.8 + c.hasard() * 0.4);
    // Une sur trois sort davantage, sur un rameau : le bord de la couronne vit.
    const s = relief(d) * (k % 3 === 0 ? 1 : 0.84 + c.hasard() * 0.1);
    const [u, v] = [c.hasard() - 0.5, c.hasard() - 0.5];
    const dir: V3 = [d[0] * 0.5 - d[2] * u * 1.5, d[1] * 0.35 + (o.port ?? 0.5) * 0.7 + v * 0.9, d[2] * 0.5 + d[0] * u * 1.5];
    const l = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    // La pointe arrive à la couronne ; elle ne sort jamais de la caisse.
    const base = [0, 1, 2].map((i) => {
      const e = (dir[i] / l) * long;
      const r = o.rayons[i] * s - Math.max(0, e * Math.sign(d[i]));
      const lim = i === 1 ? Infinity : (i ? D : W) / 2 - long * o.large * 0.5 - 0.003;
      const b = o.centre[i] + d[i] * Math.max(r, o.rayons[i] * 0.4);
      return i === 1 ? Math.min(b, H - 0.004 - Math.max(0, e) - long * o.large * 0.25) : Math.max(-lim - Math.min(0, e), Math.min(lim - Math.max(0, e), b));
    }) as V3;
    a.brin(base, dir, [d[0], d[1] + 0.25, d[2]], long, long * o.large, tonDe(o.couleur, [1, 0.86, 1.14, 0.94][k % 4]), [0.62, 1]);
  }
}
