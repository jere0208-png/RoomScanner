/**
 * LES IDÉES DE MEUBLES SUR DES PIÈCES AU HASARD : ce qui ne doit jamais arriver.
 *   node tools/eclairage/lancer.mjs ../meubles/tirage.ts <combien> [première graine]
 * Le juge est écrit à part du moteur : il regarde le résultat, pas la méthode.
 */
import { pointInPolygon } from '../../src/geometry/appearance';
import { proposerMeubles, type IdeeDeMeubles, type PieceAVivre } from '../../src/geometry/ideesDeMeubles';
import { lirePieceAVivre } from '../../src/geometry/pieceAVivre';
import type { MeublePose } from '../../src/geometry/poseMeubles';
import { pieceAuHasard } from '../eclairage/hasard';
import { planDuBanc } from '../eclairage/logements';
import { coins } from './dessin';

const bati = (m: MeublePose) => m.haut > 0.05;
const loc = (m: MeublePose, p: { x: number; z: number }) => { const [c, s] = [Math.cos(m.yaw), Math.sin(m.yaw)]; const [dx, dz] = [p.x - m.cx, p.z - m.cz]; return { u: dx * c + dz * s, v: -dx * s + dz * c }; };
/** Deux meubles l'un dans l'autre : on échantillonne l'un, et l'on compte ce qui tombe dans l'autre (m²). */
function commun(a: MeublePose, b: MeublePose): number {
  let n = 0;
  for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) {
    const [u, v] = [((i + 0.5) / 12 - 0.5) * a.width, ((j + 0.5) / 12 - 0.5) * a.depth];
    const q = loc(b, { x: a.cx + Math.cos(a.yaw) * u - Math.sin(a.yaw) * v, z: a.cz + Math.sin(a.yaw) * u + Math.cos(a.yaw) * v });
    if (Math.abs(q.u) < b.width / 2 - 0.02 && Math.abs(q.v) < b.depth / 2 - 0.02) n++;
  }
  return (n / 144) * a.width * a.depth;
}
const siege = (m: MeublePose) => /^(chaise|tabouret|fauteuilBureau)/.test(m.cle ?? '');
const plateau = (m: MeublePose) => /^(table|bureau|ilot)/.test(m.cle ?? '');

export function fautesDe(p: PieceAVivre, i: IdeeDeMeubles): string[] {
  const f: string[] = [];
  const tous = [...p.meubles, ...i.poses];
  for (const m of i.poses) {
    const nom = m.cle;
    if (!coins({ ...m, width: m.width - 0.05, depth: m.depth - 0.05 }).every((q) => pointInPolygon(q, p.contour)) && m.haut - m.bas > 0.05) f.push(`${nom} dans un mur`);
    if (m.haut > p.hauteur + 0.01) f.push(`${nom} plus haut que le plafond`);
    if (!bati(m)) continue;
    for (const o of tous) {
      if (o === m || !bati(o) || m.bas >= o.haut - 0.01 || o.bas >= m.haut - 0.01) continue;
      if ((siege(m) && plateau(o)) || (siege(o) && plateau(m))) { if (!/Angle/.test((plateau(o) ? o : m).cle!) && commun(siege(m) ? m : o, siege(m) ? o : m) > 0.1) f.push(`${nom} dans ${o.cle ?? o.category}`); continue; }
      if (commun(m, o) > 0.004) f.push(`${nom} dans ${o.cle ?? o.category}`);
    }
    if (m.bas < 1.9) for (const z of p.zones) { const c = { x: z.reduce((s, q) => s + q.x, 0) / z.length, z: z.reduce((s, q) => s + q.z, 0) / z.length }; const q = loc(m, c); if (Math.abs(q.u) < m.width / 2 && Math.abs(q.v) < m.depth / 2) f.push(`${nom} devant une porte`); }
    for (const w of p.fenetres) if (w.bas < 0.1 && m.haut > 0.3 && !siege(m)) { const q = loc(m, { x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 }); if (Math.abs(q.u) < m.width / 2 && Math.abs(q.v) < m.depth / 2 + 0.1) f.push(`${nom} devant la baie`); }
  }
  // Une chaise regarde sa table ; on ne mange jamais à un, ni à trois.
  const chaises = i.poses.filter((m) => /^(chaise|tabouret)/.test(m.cle));
  for (const c of chaises) if (!tous.some((t) => (/^(table|ilot|bureau)/.test(t.cle ?? '') || t.category === 'table') && Math.hypot(t.cx - c.cx, t.cz - c.cz) < Math.max(t.width, t.depth) / 2 + 0.6)) f.push(`${c.cle} sans table`);
  const table = i.poses.find((m) => /^table(Repas|Ronde|Ovale|Extensible)/.test(m.cle));
  if (table && chaises.length % 2) f.push('un siège de trop');
  if (i.poses.filter((m) => /^plaque/.test(m.cle)).length > 1) f.push('deux plaques');
  if (/^(Salon|Coin canapé|Canapé)/.test(i.nom) && !tous.some((m) => /^(canape|convert|merid)/.test(m.cle ?? '') || m.category === 'sofa')) f.push('promet un canapé');
  const places = /(\d+) places?/.exec(i.detail);
  if (places && Number(places[1]) !== tous.filter((m) => /^(chaise|tabouret)/.test(m.cle ?? '') || (!m.cle && m.category === 'chair')).length) f.push('promet un autre nombre de places');
  return f;
}

const [combien = '300', premiere = '0'] = process.argv.slice(2);
const causes = new Map<string, number[]>();
const rien = new Map<string, number>();
let [idees, pieces, pire, pireGraine] = [0, 0, 0, 0];
const nombre = [0, 0, 0, 0];
for (let g = Number(premiere); g < Number(premiere) + Number(combien); g++) {
  const { l, p } = pieceAuHasard(g);
  for (const garder of [true, false]) {
    const lue = lirePieceAVivre(planDuBanc(l, p), 'piece', garder);
    if (!lue || (!garder && lue.siens === 0)) continue;
    pieces++;
    const t0 = performance.now();
    const is = proposerMeubles(lue.piece, { max: 6 });
    const ms = performance.now() - t0;
    if (ms > pire) [pire, pireGraine] = [ms, g];
    idees += is.length;
    nombre[Math.min(3, is.length)]++;
    const surface = lue.piece.contour.length ? Math.abs(lue.piece.contour.reduce((s, q, k) => { const n = lue.piece.contour[(k + 1) % lue.piece.contour.length]; return s + q.x * n.z - n.x * q.z; }, 0)) / 2 : 0;
    if (!is.length) { const k = `${garder ? 'garder' : 'tout'} ${lue.piece.usage} ${surface < 4 ? '< 4' : surface < 10 ? '4 à 10' : '> 10'} m²`; rien.set(k, (rien.get(k) ?? 0) + 1); }
    for (const i of is) for (const f of new Set(fautesDe(lue.piece, i))) causes.set(f, [...(causes.get(f) ?? []), g]);
    for (const [a, i] of is.entries()) if (is.slice(a + 1).some((o) => o.nom === i.nom)) causes.set('deux fois le même nom', [...(causes.get('deux fois le même nom') ?? []), g]);
  }
}
console.log(`${pieces} lectures, ${idees} idées ; aucune : ${nombre[0]}, une : ${nombre[1]}, deux : ${nombre[2]}, trois et plus : ${nombre[3]} ; la plus longue ${pire.toFixed(0)} ms (graine ${pireGraine})`);
console.log('rien :', [...rien].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, n]) => `${k} ${n}`).join(' ; '));
for (const [f, gs] of [...causes].sort((a, b) => b[1].length - a[1].length).slice(0, 25)) console.log(String(gs.length).padStart(5), f, gs.slice(0, 4).join(' '));
console.log('FAUTES :', [...causes.values()].reduce((s, g) => s + g.length, 0));
