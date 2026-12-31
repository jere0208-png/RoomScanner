/** COMPLÉTER, MIROIR, RELEVÉ TREMBLÉ, CUISINES OUVERTES : des comptes. node tools/eclairage/lancer.mjs ../contre-eclairage/plus.ts */
import type { CeilingFixture } from '../../src/geometry/ceiling';
import { lirePieceAEclairer, type PlanAEclairer } from '../../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../../src/geometry/propositionsLumiere';
import { alea } from '../eclairage/hasard';
import { planDuBanc, type PieceDuBanc } from '../eclairage/logements';
import { PIECES } from './pieces';

const plan = (p: PieceDuBanc) => planDuBanc({ nom: 'c', pieces: [p] }, p);
const idees = (p: PieceDuBanc, o = {}) => { const x = lirePieceAEclairer(plan(p), 'piece'); return x ? proposerEclairage(x, o) : []; };
const rect = (p: PieceDuBanc) => typeof p.forme[0] === 'number';

// ---- 1. quatre spots déjà là, au quart, arrondis aux dix centimètres : les nouveaux suivent-ils leurs lignes ?
{
  let [n, i, mal, tete, pm] = [0, 0, 0, 0, 0]; const ex: string[] = [];
  for (const p of PIECES) {
    if (!rect(p) || p.bas) continue;
    const [X, Z] = p.forme as [number, number];
    if (X * Z < 9 || Math.min(X, Z) < 2.4 || /bain|eau/i.test(p.nom)) continue;
    const a = (v: number) => Math.round(v * 10) / 10;
    const at = [[a(X / 4), a(Z / 4)], [a((3 * X) / 4), a(Z / 4)], [a(X / 4), a((3 * Z) / 4)], [a((3 * X) / 4), a((3 * Z) / 4)]];
    const pl = plan(p);
    const deja = at.map(([x, z], k) => ({ id: `d${k}`, kind: 'spot', roomId: 'piece', at: { x, z }, luminaire: { modele: 'spot-rond' } }) as CeilingFixture);
    const ps = proposerEclairage(lirePieceAEclairer({ ...pl, ceiling: [...pl.ceiling, ...deja] } as PlanAEclairer, 'piece')!, { completer: true, max: 4 });
    if (!ps.length) continue;
    n += 1; let ici = false;
    ps.forEach((q, k) => {
      const s = q.points.filter((x) => x.kind === 'spot');
      if (!s.length) return;
      i += 1;
      const e = s.flatMap((x) => at.flatMap(([u, w]) => [[Math.abs(x.at.x - u), Math.abs(x.at.z - w)], [Math.abs(x.at.z - w), Math.abs(x.at.x - u)]])).filter(([d, o]) => d > 0.03 && d < 0.2 && o > 0.4 && o < 4).map(([d]) => d);
      if (e.length) { mal += 1; ici = true; if (k === 0) tete += 1; if (ex.length < 14) ex.push(`${p.nom} #${k} ${q.nom} : ${(Math.max(...e) * 100).toFixed(0)} cm (déjà ${at[0]} ; neufs ${s.slice(0, 3).map((x) => `${x.at.x.toFixed(2)};${x.at.z.toFixed(2)}`)})`); }
    });
    if (ici) pm += 1;
  }
  console.log(`COMPLÉTER quatre spots : ${n} pièces, ${i} idées avec spots, ${mal} décalées de 3 à 20 cm d'une ligne déjà là (${pm} pièces, ${tete} en tête)\n  ${ex.join('\n  ')}`);
}
// ---- 2. la même pièce dans un miroir
{
  let [n, autre, tete] = [0, 0, 0]; const ex: string[] = [];
  for (const p of PIECES) {
    const W = rect(p) ? (p.forme[0] as number) : Math.max(...(p.forme as { x: number }[]).map((q) => q.x));
    const seg = (s: number[]) => [W - s[0], s[1], W - s[2], s[3]] as never;
    const m: PieceDuBanc = { ...p, forme: rect(p) ? p.forme : (p.forme as { x: number; z: number }[]).map((q) => ({ x: W - q.x, z: q.z })), portes: p.portes?.map(seg), fenetres: p.fenetres?.map(seg), passages: p.passages?.map(seg), meubles: p.meubles?.map(([c, x, z, a = 0]) => [c, W - x, z, a === 90 ? 270 : a === 270 ? 90 : -a] as never), plafond: p.plafond?.map(([k, x, z]) => [k, W - x, z] as never), ...(p.bas ? { bas: p.bas } : {}) };
    if (p.bas) continue;
    const [a, b] = [idees(p), idees(m)];
    n += 1;
    const na = a.map((q) => q.nom); const nb = b.map((q) => q.nom);
    if (na[0] !== nb[0] || a[0]?.points.length !== b[0]?.points.length) { tete += 1; ex.push(`${p.nom} : ${na[0]} ${a[0].note} / ${nb[0]} ${b[0].note}`); }
    if (na.filter((x) => !nb.includes(x)).length > 2) autre += 1;
  }
  console.log(`MIROIR : ${n} pièces, ${tete} conseillées différentes, ${autre} listes qui diffèrent de plus de deux noms\n  ${ex.join('\n  ')}`);
}
// ---- 3. les meubles relevés à deux centimètres près
{
  let [n, tete] = [0, 0]; const ex: string[] = [];
  for (const [k, p] of PIECES.entries()) {
    if (!p.meubles) continue;
    const a = idees(p)[0];
    for (let g = 1; g <= 4; g++) {
      const r = alea(g * 1000 + k); const e = (v: number) => (r() * 2 - 1) * v;
      const b = idees({ ...p, meubles: p.meubles.map(([c, x, z, t = 0]) => [c, x + e(0.02), z + e(0.02), t + e(1)] as never) })[0];
      n += 1; if (a.nom !== b.nom) { tete += 1; ex.push(`${p.nom} : ${a.nom} -> ${b.nom}`); }
    }
  }
  console.log(`TREMBLÉ : ${n} relevés, ${tete} fois une autre conseillée\n  ${[...new Set(ex)].join('\n  ')}`);
}
// ---- 4. cuisines ouvertes : la conseillée éclaire-t-elle la table, l'îlot, le plan de travail ?
{
  let [n, sansTable, sansPlan, cede] = [0, 0, 0, 0]; const ex: string[] = [];
  for (const X of [5.6, 6.4, 7.4, 8.4]) for (const Z of [3.8, 4.6, 5.4]) for (const table of ['tableRepas', 'tableExtensible', 'tableRonde']) for (const ilot of [true, false]) {
    const p: PieceDuBanc = { nom: 'Séjour-cuisine', forme: [X, Z], passages: [[0, 1.0, 0, 2.2]], fenetres: [[X - 3.6, Z, X - 0.6, Z]], meubles: [['frigo', 0.9, 0.33], ['meubleBas', 1.55, 0.3], ['evier', 2.25, 0.3], ['meubleBas', 2.95, 0.3], ['plaque', 3.55, 0.3], ...(ilot ? [['ilotRepas', 2.6, 1.95]] : []), [table, X - 1.4, 1.6, 90], ['canape2', X - 1.8, Z - 0.5, 180]] as never };
    const ps = idees(p); n += 1;
    const f = ps[0].familles;
    const mieux = Math.max(...ps.map((q) => q.note)) - ps[0].note;
    if (!f.includes('table')) { sansTable += 1; ex.push(`${X}x${Z} ${table}${ilot ? ' îlot' : ''} : ${ps[0].nom} ${ps[0].note}, meilleure ${ps[0].note + mieux}, avec table ${Math.max(0, ...ps.filter((q) => q.familles.includes('table')).map((q) => q.note))} (${ps.filter((q) => q.familles.includes('table')).length} idées)`); }
    if (!f.includes('plan')) sansPlan += 1;
    if (mieux >= 5) cede += 1;
  }
  console.log(`CUISINES OUVERTES : ${n}, conseillée sans lampe sur la table ${sansTable}, sans plan de travail ${sansPlan}, cède 5 points ou plus ${cede}\n  ${ex.slice(0, 40).join('\n  ')}`);
}
