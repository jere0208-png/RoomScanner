/** Une idée de meubles, dessinée pour le banc : le plan, chaque meuble et son avant. */
import type { IdeeDeMeubles, PieceAVivre } from '../../src/geometry/ideesDeMeubles';
import type { MeublePose } from '../../src/geometry/poseMeubles';
import type { Pt } from '../../src/geometry/floorplan';

const TEINTES: [RegExp, string][] = [[/^(canape|fauteuil|meridienne|convert)/, '#8FA9C4'], [/^lit/, '#B9A4CC'], [/^(table|bureau|console|coiffeuse)/, '#D9B384'], [/^(chaise|tabouret|banc|fauteuilB)/, '#E6CFA9'], [/^(tapis)/, '#F1E6D6'], [/^(plante|jard|potager)/, '#8DBB86'], [/^(evier|plaque|frigo|lv|four|meuble(Bas|Haut)|hotte|ilot)/, '#9FC7C2'], [/^(baign|douche|wc|lav|meubleV|doubleV)/, '#A6D3EA']];
export const coins = (m: MeublePose): Pt[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => ({ x: m.cx + (Math.cos(m.yaw) * u * m.width - Math.sin(m.yaw) * v * m.depth) / 2, z: m.cz + (Math.sin(m.yaw) * u * m.width + Math.cos(m.yaw) * v * m.depth) / 2 }));

export function vignette(p: PieceAVivre, i: IdeeDeMeubles | null, W = 330, H = 330, avant = ''): string {
  const [xs, zs] = [p.contour.map((q) => q.x), p.contour.map((q) => q.z)];
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const k = Math.min((W - 30) / (x1 - x0), (H - 70) / (z1 - z0));
  const t = (q: Pt) => `${(W / 2 + (q.x - (x0 + x1) / 2) * k).toFixed(1)},${(25 + (H - 70) / 2 + (q.z - (z0 + z1) / 2) * k).toFixed(1)}`;
  const poly = (pts: Pt[], o: string) => `<polygon points="${pts.map(t).join(' ')}" ${o}/>`;
  const trait = (a: Pt, b: Pt, o: string) => { const [p1, p2] = [t(a).split(','), t(b).split(',')]; return `<line x1="${p1[0]}" y1="${p1[1]}" x2="${p2[0]}" y2="${p2[1]}" ${o}/>`; };
  const meuble = (m: MeublePose, ancien: boolean) => {
    const c = coins(m);
    const [cx, cy] = t({ x: m.cx, z: m.cz }).split(',').map(Number);
    return poly(c, `fill="${ancien ? '#CFCFCF' : TEINTES.find(([r]) => r.test(m.cle ?? ''))?.[1] ?? '#DDD3C2'}" fill-opacity="${m.bas > 1 ? 0.35 : 0.9}" stroke="#555" stroke-width="0.8"`) + trait(c[0], c[1], 'stroke="#C0392B" stroke-width="1.6"') + (m.width * k > 24 || m.depth * k > 24 ? `<text x="${cx}" y="${cy + 3}" font-size="7" text-anchor="middle">${m.cle ?? m.category}</text>` : '');
  };
  const tous = [...p.meubles.map((m) => [m, true] as const), ...(i?.poses ?? []).map((m) => [m, false] as const)].sort((a, b) => a[0].haut - b[0].haut);
  return `<g><rect width="${W}" height="${H}" fill="#fff" stroke="#ddd"/>${poly(p.contour, 'fill="#FAF7F2" stroke="#222" stroke-width="3"')}${p.zones.map((z) => poly(z, 'fill="#F6C9C0" fill-opacity="0.5"')).join('')}${p.portes.map((o) => trait(o.a, o.b, 'stroke="#E8A13B" stroke-width="5"')).join('')}${p.fenetres.map((o) => trait(o.a, o.b, 'stroke="#3EB8E5" stroke-width="5"')).join('')}${tous.map(([m, a]) => meuble(m, a)).join('')}<text x="10" y="17" font-size="10.5" font-weight="bold">${avant}${i ? `${i.nom}${i.detail ? ' · ' + i.detail : ''}` : 'rien'}</text><text x="10" y="${H - 8}" font-size="10" fill="#777">${i ? `${i.id} ${i.note.toFixed(1)} · ${i.poses.length} meubles` : ''}</text></g>`;
}
export const feuille = (titre: string, cases: string[], colonnes = 4, W = 330, H = 330) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${colonnes * W}" height="${30 + Math.ceil(cases.length / colonnes) * H}" font-family="Inter,sans-serif"><rect width="100%" height="100%" fill="#fff"/><text x="10" y="20" font-size="15">${titre}</text>${cases.map((c, i) => `<g transform="translate(${(i % colonnes) * W} ${30 + Math.floor(i / colonnes) * H})">${c}</g>`).join('')}</svg>`;
