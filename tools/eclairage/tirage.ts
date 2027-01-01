/**
 * LE TIRAGE : des milliers de pièces au hasard, un juge à part.
 *   node tools/eclairage/lancer.mjs tirage.ts <dossier> [combien] [première graine]
 * D'abord les pièces du contre-expert (`contre.ts`), telles quelles puis relevées à 2 cm près ;
 * puis celles du hasard. Rend 1 s'il y a une seule faute. Les cinquante pièces les moins bien servies
 * sont dessinées dans le dossier.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { avecLaPose, lirePieceAEclairer, poseDeLaProposition } from '../../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../../src/geometry/propositionsLumiere';
import { feuille } from './dessin';
import { CUISINES, PIECES } from './contre';
import { alea, pieceAuHasard } from './hasard';
import { planDuBanc, type LogementDuBanc, type PieceDuBanc } from './logements';
import { combienServis, fautesDe, fautesDuChoix, jumelles, lesPlateaux, estServi, presqueAlignes } from './regles';

const [dossier, N = '4000', premiere = '1'] = process.argv.slice(2);
mkdirSync(dossier, { recursive: true });
const fautes = new Map<string, string[]>();
const faute = (quoi: string, ou: string) => fautes.set(quoi, [...(fautes.get(quoi) ?? []), ou]);
const usages = new Map<string, number[]>();
const temps: number[] = [];
const peu: string[] = [];
/** Dehors, sans plafond, il n'y a que le mur de la maison : une ou deux idées suffisent. */
const dehors: string[] = [];
const doubles: string[] = [];
let [illisibles, total, complements, decales, sansLampe, avecPlateau] = [0, 0, 0, 0, 0, 0];
const pires: { valeur: number; nom: string; svg: () => string }[] = [];

/** Un vrai relevé n'est jamais au centimètre : deux centimètres, un degré et demi. */
const secouer = (p: PieceDuBanc, g: number): PieceDuBanc => {
  const r = alea(g);
  const e = (k: number) => (r() * 2 - 1) * k;
  return { ...p, meubles: p.meubles?.map(([c, x, z, a = 0]) => [c, x + e(0.02), z + e(0.02), a + e(1.5)] as (typeof p.meubles)[number]) };
};
const contre = [...PIECES, ...CUISINES];
for (const [k, x] of [...contre, ...contre.map((p, i) => secouer(p, 100 + i))].entries()) essayer(-1 - k, { nom: 'contre', pieces: [x] }, x);
for (let g = Number(premiere); g < Number(premiere) + Number(N); g++) { const { l, p } = pieceAuHasard(g); essayer(g, l, p); }
/** Une pièce que l'on traverse : deux portes de plus, l'une en face de l'autre (graines 1 000 000 et au-delà). */
const traversee = (p: PieceDuBanc, g: number): PieceDuBanc | null => {
  const coins = typeof p.forme[0] === 'number' ? null : (p.forme as { x: number; z: number }[]);
  // Un rectangle seulement : ailleurs, deux murs ne se font pas toujours face.
  if (coins && coins.length !== 4) return null;
  const [L, P] = coins ? [Math.max(...coins.map((c) => c.x)), Math.max(...coins.map((c) => c.z))] : (p.forme as [number, number]);
  if (coins?.some((c) => Math.min(c.x, L - c.x) > 0.01 || Math.min(c.z, P - c.z) > 0.01)) return null;
  const r = alea(g);
  const [u, v] = [0.3 + r() * (L - 1.5), 0.3 + r() * (L - 1.5)];
  return L < 2 ? null : { ...p, portes: [...(p.portes ?? []), [u, 0, u + 0.83, 0], [v, P, v + 0.83, P]] };
};
for (let g = Number(premiere); g < Number(premiere) + Number(N) / 5; g++) {
  const { l, p } = pieceAuHasard(g);
  const q = traversee(p, g);
  if (q) essayer(1e6 + g, { ...l, pieces: [q] }, q);
}

function essayer(g: number, l: LogementDuBanc, p: PieceDuBanc) {
  const plan = planDuBanc(l, p);
  const piece = lirePieceAEclairer(plan, 'piece');
  if (!piece) { illisibles += 1; return; }
  const t = performance.now();
  let ps: ReturnType<typeof proposerEclairage>;
  try { ps = proposerEclairage(piece); } catch (e) { faute(`PANNE ${(e as Error).message}`, `${g}`); return; }
  temps.push(performance.now() - t);
  const ou = (nom = '') => `${g} ${p.nom || 'sans nom'} ${piece.usage}${nom ? ` · ${nom}` : ''}`;
  total += ps.length;
  usages.set(piece.usage, [...(usages.get(piece.usage) ?? []), ps.length]);
  if (ps.length < 3) (piece.usage === 'exterieur' ? dehors : peu).push(`${ou()} ${ps.length}`);
  if (ps.length > 14) faute('plus de quatorze idées', ou());
  // La conseillée peut céder quelques points pour être plus sobre ou servir la table. Mais aucune autre ne la bat
  // partout à la fois, et elle ne cède jamais plus de dix points sur cent.
  // Chaque plateau compte : la table ET l'îlot, mesurés au-dessus du meuble et non lus dans le nom.
  const plateaux = lesPlateaux(piece);
  const sert = (q: (typeof ps)[number]) => 2 * plateaux.filter((x) => estServi(piece, x.m, q.points)).length + (q.familles.some((f) => /^(plan|chevets|miroir)$/.test(f)) ? 1 : 0);
  const sortes = (q: (typeof ps)[number]) => new Set(q.familles).size;
  const charge = (q: (typeof ps)[number]) => q.familles.includes('corniche') && q.familles.some((f) => /^(trame|lignes?|angles|paires|pourtour)$/.test(f));
  // La mieux notée, mais de travers, ne bat pas celle qui est droite.
  const droite = ps.length > 0 && !presqueAlignes(piece, ps[0]);
  for (const q of ps.slice(1)) {
    if (q.note > ps[0].note && !(droite && presqueAlignes(piece, q)) && q.points.length <= ps[0].points.length && sortes(q) <= sortes(ps[0]) && sert(q) >= sert(ps[0]) && combienServis(piece, q.points) >= combienServis(piece, ps[0].points) && (charge(ps[0]) || !charge(q))) faute('la conseillée est battue partout', ou(q.nom));
    if (q.note > ps[0].note + 10) faute('la conseillée est bien moins bonne qu’une autre', ou(`${ps[0].nom} ${ps[0].note} < ${q.nom} ${q.note}`));
  }
  for (const f of fautesDuChoix(piece, ps)) faute(f.replace(/ (?:: |\().*/, ''), ou(f));
  if (plateaux.length) { avecPlateau += 1; if (plateaux.some((x) => !ps.some((q) => estServi(piece, x.m, q.points)))) sansLampe += 1; }
  decales += ps.filter((q) => presqueAlignes(piece, q)).length;
  if (new Set(ps.map((q) => q.nom)).size !== ps.length) faute('deux idées du même nom', ou());
  for (const q of ps) for (const f of fautesDe(piece, q)) faute(f, ou(q.nom));
  ps.forEach((a, i) => ps.slice(i + 1).forEach((b) => { if (jumelles(a, b)) doubles.push(ou(`${a.nom} = ${b.nom}`)); }));
  if (g % 10 === 0 && JSON.stringify(proposerEclairage(piece)) !== JSON.stringify(ps)) faute('deux lectures, deux réponses', ou());
  // Une pièce sur cinq : on pose une idée, puis on demande ce qui manque.
  if (g % 5 === 0 && ps.length) {
    const q = ps[Math.abs(g) % ps.length];
    const plein = { ...plan, ...avecLaPose(plan, poseDeLaProposition(plan, 'piece', q)) };
    const pleine = lirePieceAEclairer(plein, 'piece')!;
    if (pleine.deja!.length !== q.points.length) faute('une lampe posée ne se relit pas', ou(q.nom));
    for (const c of proposerEclairage(pleine, { completer: true, max: 4 })) {
      complements += 1;
      for (const f of fautesDe(pleine, { ...c, points: [...q.points, ...c.points] })) if (f !== 'écarts inégaux dans un rang') faute(`en complétant : ${f}`, ou(`${q.nom} + ${c.nom}`));
    }
  }
  const mieux = ps[0]?.note ?? 0;
  pires.push({ valeur: mieux + Math.min(ps.length, 8) * 2, nom: `${g}`, svg: () => feuille(`${ou()} · ${piece.hauteur.toFixed(2)} m`, piece, ps) });
  if (pires.length > 400) { pires.sort((a, b) => a.valeur - b.valeur); pires.length = 50; }
}
pires.sort((a, b) => a.valeur - b.valeur).slice(0, 50).forEach((x, i) => writeFileSync(`${dossier}/pire-${String(i + 1).padStart(2, '0')}-${x.nom}.svg`, x.svg()));
temps.sort((a, b) => a - b);
const q = (k: number) => temps[Math.min(temps.length - 1, Math.floor(temps.length * k))].toFixed(1);
const dit = [
  `${temps.length} pièces lues, ${illisibles} illisibles, ${total} propositions, ${complements} compléments`,
  `temps par pièce : moitié ${q(0.5)} ms, 95 % sous ${q(0.95)} ms, 99 % sous ${q(0.99)} ms, pire ${q(1)} ms`,
  ...[...usages].map(([u, n]) => { const s = [...n].sort((a, b) => a - b); return `  ${u} : ${n.length} pièces, ${s[0]} à ${s[s.length - 1]} idées, ${s[s.length >> 1]} le plus souvent`; }),
  `moins de trois idées : ${peu.length} (${((100 * peu.length) / temps.length).toFixed(1)} %)`, ...peu.slice(0, 60).map((x) => `  ${x}`),
  `dehors, une ou deux idées : ${dehors.filter((x) => !x.endsWith(' 0')).length} ; aucune : ${dehors.filter((x) => x.endsWith(' 0')).join(' ; ') || 0}`,
  `tables et îlots : ${avecPlateau} pièces, ${sansLampe} où l'un d'eux n'a de lampe dans aucune idée`,
  `deux points presque alignés (3 à 17 cm) : ${decales} idées (${((100 * decales) / total).toFixed(1)} %)`,
  `idées jumelles : ${doubles.length}`, ...doubles.slice(0, 25).map((x) => `  ${x}`),
  `FAUTES : ${[...fautes.values()].reduce((s, x) => s + x.length, 0)}`,
  ...[...fautes].sort((a, b) => b[1].length - a[1].length).map(([f, x]) => `  ${f} : ${x.length} — ${x.slice(0, 4).join(' ; ')}`),
].join('\n');
console.log(dit);
writeFileSync(`${dossier}/tirage.txt`, dit);
process.exit(fautes.size ? 1 : 0);
