/**
 * LE JUGE DU CONTRE-EXPERT — compte ce que `tools/eclairage/regles.ts` ne regarde pas,
 * sur ce qui est POSÉ. node tools/eclairage/lancer.mjs ../contre-eclairage/juge.ts [filtre] [detail]
 * Trois lots : mes pièces telles quelles ; le gond de chaque porte de l'autre côté ;
 * mes pièces relevées à 2 cm et 1,5 degré près, comme un vrai relevé (trois tirages).
 */
import { battantsDesPortes } from '../../src/geometry/passage';
import { facePoint, faceX, wallFace } from '../../src/geometry/electrical';
import { pointOnSeg, toFootprint, type Pt } from '../../src/geometry/floorplan';
import { modeleDe } from '../../src/geometry/luminaires';
import { lirePieceAEclairer, poseDeLaProposition, type PlanAEclairer } from '../../src/geometry/pieceAEclairer';
import { proposerEclairage, type PropositionDEclairage } from '../../src/geometry/propositionsLumiere';
import { planDuBanc, type PieceDuBanc } from '../eclairage/logements';
import { alea } from '../eclairage/hasard';
import { dedans } from '../eclairage/regles';
import { PIECES } from './pieces';

const [filtre = '', detail = ''] = process.argv.slice(2);
const d = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
type M = ReturnType<typeof toFootprint> & { modele?: string };
const vu = (m: M, p: Pt) => {
  const [x, z] = [p.x - m.cx, p.z - m.cz];
  return { u: x * Math.cos(m.yaw) + z * Math.sin(m.yaw), v: -x * Math.sin(m.yaw) + z * Math.cos(m.yaw) };
};
const sur = (m: M, p: Pt, j = 0) => { const q = vu(m, p); return Math.abs(q.u) < m.width / 2 + j && Math.abs(q.v) < m.depth / 2 + j; };

function secouer(p: PieceDuBanc, g: number): PieceDuBanc {
  const r = alea(g);
  const e = (k: number) => (r() * 2 - 1) * k;
  return { ...p, meubles: p.meubles?.map(([c, x, z, a = 0]) => [c, x + e(0.02), z + e(0.02), a + e(1.5)] as (typeof p.meubles)[number]) };
}

interface Compte { idees: number; tete: number; pieces: Set<string>; ex: string[] }
function lot(titre: string, pieces: PieceDuBanc[], gond?: 'b') {
  const T = new Map<string, Compte>();
  let [N, I] = [0, 0];
  const note = (quoi: string, p: PieceDuBanc, i: number, ex: string) => {
    const c = T.get(quoi) ?? { idees: 0, tete: 0, pieces: new Set<string>(), ex: [] };
    c.idees += 1; if (i === 0) c.tete += 1; c.pieces.add(p.nom); if (i <= 0 || c.ex.length < 3) c.ex.push(ex);
    T.set(quoi, c);
  };
  for (const p of pieces) {
    if (filtre && !new RegExp(filtre, 'i').test(p.nom)) continue;
    let plan = planDuBanc({ nom: 'c', pieces: [p] }, p);
    if (gond) plan = { ...plan, openings: plan.openings.map((o) => ({ ...o, pivot: gond })) } as PlanAEclairer;
    const piece = lirePieceAEclairer(plan, 'piece');
    if (!piece) { note('ILLISIBLE', p, 0, p.nom); continue; }
    const ps = proposerEclairage(piece);
    N += 1; I += ps.length;
    const ms = plan.objects.map(toFootprint) as M[];
    const aire = Math.abs(piece.contour.reduce((s, a, i) => { const b = piece.contour[(i + 1) % piece.contour.length]; return s + a.x * b.z - b.x * a.z; }, 0)) / 2;
    const tables = ms.filter((m) => m.category === 'table' && m.height > 0.6 && m.height < 1.15 && !/bureau|coiffeuse|console/i.test(m.modele ?? ''));
    const lits = ms.filter((m) => m.category === 'bed');
    const portes = plan.openings.filter((o) => o.type !== 'window');
    const jambages = portes.flatMap((o) => [o.a, o.b]);
    // ---- une fois par pièce
    const avecTable = ps.filter((q) => q.familles.includes('table') || q.familles.includes('ilot'));
    if (tables.length && !avecTable.length) note('B table sans lampe dans AUCUNE idée', p, 0, p.nom);
    if (tables.length && avecTable.length && !(ps[0].familles.includes('table') || ps[0].familles.includes('ilot'))) note('E table non éclairée par la conseillée', p, 0, `${p.nom} ${ps[0].nom} ${ps[0].note}`);
    if (ps.length && Math.max(...ps.map((q) => q.note)) - ps[0].note >= 5) note('E la conseillée cède 5 points ou plus', p, 0, `${p.nom} ${ps[0].note} < ${Math.max(...ps.map((q) => q.note))}`);
    if (piece.usage === 'sdb' && ms.some((m) => /sink/.test(m.category))) {
      if (!ps.some((q) => q.familles.includes('miroir'))) note('D vasque sans lampe dans AUCUNE idée', p, 0, p.nom);
      else if (!ps[0].familles.includes('miroir')) note('D vasque oubliée par la conseillée', p, 0, `${p.nom} ${ps[0].nom}`);
    }
    if (lits.length > 1) for (const q of ps.slice(0, 1)) if (!q.familles.includes('chevets')) note('C deux lits', p, 0, p.nom);
    ps.forEach((q: PropositionDEclairage, i) => {
      const ou = `${p.nom} #${i} ${q.nom}`;
      const pose = poseDeLaProposition(plan, 'piece', q);
      // ---- A : l'interrupteur
      const inter = pose.fixtures.find((f) => f.kind !== 'applique');
      if (!inter && i === 0) note('A aucun interrupteur posé', p, i, ou);
      if (inter && i === 0) {
        const f = wallFace(plan.walls.find((w) => w.id === inter.wallId)!, undefined, inter.side);
        const X = faceX(f, inter.along);
        const [a, b, c] = [0.05, 0.3, 0.55].map((k) => facePoint(f, X, k));
        const loin = Math.min(...jambages.map((j) => d(j, a)));
        const m = ms.find((x) => x.height > 0.35 && (sur(x, b) && sur(x, c)));
        const cache = ms.find((x) => { const F = x as M & { yCenter: number }; return sur(x, facePoint(f, X, 0.12)) && F.yCenter + x.height / 2 > -1.5 + 1.1; });
        if (m && /bed|sofa/.test(m.category)) note('A interrupteur derrière un lit ou un canapé', p, i, `${ou} à ${loin.toFixed(2)} m de la porte, derrière ${m.modele}`);
        else if (m) note('A interrupteur au-dessus d’un autre meuble profond', p, i, `${ou} à ${loin.toFixed(2)} m, ${m.modele}`);
        if (portes.length && loin > 1.2) note('A interrupteur à plus de 1,20 m de la porte', p, i, `${ou} ${loin.toFixed(2)} m`);
        void cache;
      }
      // ---- le plafond
      const pl = pose.ceiling.filter((c) => !c.trace);
      const lampes = pl.filter((c) => c.kind === 'dcl' && !modeleDe(c.luminaire!.modele)!.long);
      const plaf = lampes.filter((c) => !(c.luminaire!.descente ?? 0));
      for (const c of lampes) for (const m of ms) {
        const F = m as M & { yCenter: number };
        if (!/table|bed/.test(m.category) || F.yCenter - m.height / 2 > 0 || !sur(m, c.at)) continue;
        const v = vu(m, c.at);
        const large = m.category === 'bed' ? Math.abs(v.u) : m.width >= m.depth ? Math.abs(v.v) : Math.abs(v.u);
        if (large > 0.03 && large < (m.category === 'bed' ? m.width / 2 : 1)) note(`F lampe au-dessus d'un ${m.category === 'bed' ? 'lit' : m.height > 0.6 ? 'plateau de table' : 'table basse'}, hors de son axe`, p, i, `${ou} : ${(large * 100).toFixed(0)} cm`);
      }
      const t = plaf.map((c) => c.luminaire!.taille ?? 0);
      if (t.length > 1 && Math.max(...t) > Math.min(...t) * 1.15) note('H plafonniers dépareillés', p, i, `${ou} : ${t.map((x) => Math.round(x * 100)).join('/')} cm`);
      const tr = piece.trame;
      const loc = (q0: Pt) => ({ x: q0.x * Math.cos(tr) + q0.z * Math.sin(tr), z: -q0.x * Math.sin(tr) + q0.z * Math.cos(tr) });
      const Q = pl.map((c) => ({ ...c, at: loc(c.at) }));
      let pire = 0; let mot = '';
      Q.forEach((a, k) => Q.forEach((b, n) => {
        if (n <= k || (a.row && a.row === b.row)) return;
        for (const [u, w] of [['x', 'z'], ['z', 'x']] as const) {
          const e = Math.abs(a.at[u] - b.at[u]);
          const o = Math.abs(a.at[w] - b.at[w]);
          if (e > 0.03 && e < 0.17 && o > 0.4 && o < 3.2 && e > pire) { pire = e; mot = `${u} ${a.at[u].toFixed(2)}/${b.at[u].toFixed(2)}`; }
        }
      }));
      if (pire) note('G deux points presque alignés (3 à 17 cm)', p, i, `${ou} : ${mot}`);
      // ---- spots
      const spots = pl.filter((c) => c.kind === 'spot');
      if (spots.length / aire > 0.62 && aire > 6) note('K plus de 0,62 spot par m²', p, i, `${ou} ${spots.length} spots pour ${aire.toFixed(1)} m²`);
      if (spots.length > 12) note('K plus de douze spots', p, i, `${ou} ${spots.length} spots, ${aire.toFixed(0)} m²`);
      if (Array.isArray(p.forme[0]) === false && typeof p.forme[0] === 'number' && spots.length >= 3 && (q.familles.some((f) => /^(trame|ligne|lignes)$/.test(f)))) {
        const [X, Z] = p.forme as [number, number];
        const m = { x: spots.reduce((s, c) => s + c.at.x, 0) / spots.length, z: spots.reduce((s, c) => s + c.at.z, 0) / spots.length };
        if (!(q.familles.some((f) => /plan|rangement|bureau|atelier|miroir|lavage/.test(f))) && (Math.abs(m.x - X / 2) > X * 0.16 || Math.abs(m.z - Z / 2) > Z * 0.16)) note('I spots d’un seul côté', p, i, `${ou} : milieu des spots ${m.x.toFixed(2)};${m.z.toFixed(2)} pour ${(X / 2).toFixed(2)};${(Z / 2).toFixed(2)}`);
      }
      for (const c of spots) for (const m of ms) if (m.category === 'sofa' && sur(m, c.at)) { note('K spot au-dessus de l’assise du canapé', p, i, ou); break; }
      // ---- textes
      if (/l’autre table/.test(q.raison) && !/la table/.test(q.raison)) note('J « l’autre table » sans la première', p, i, `${ou} — ${q.raison}`);
      const pas = q.raison.match(/tous les (\d+(?:,\d+)?) (m|cm)/);
      if (pas && spots.length > 1) {
        const v = parseFloat(pas[1].replace(',', '.')) / (pas[2] === 'cm' ? 100 : 1);
        const trou = Math.max(...spots.map((a) => Math.min(...spots.filter((b) => b !== a).map((b) => d(a.at, b.at)))));
        const L = [...new Map(spots.map((c) => [c.row, spots.filter((s) => s.row === c.row)])).values()].flatMap((r) => r.slice(1).map((s, k) => d(s.at, r[k].at)));
        const faux = L.filter((x) => Math.abs(x - v) > 0.12);
        if (faux.length) note('J « tous les … » faux', p, i, `${ou} — ${q.raison} ; écarts ${[...new Set(L.map((x) => x.toFixed(2)))].join('/')}`);
        void trou;
      }
      const mots = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'];
      const dit = q.nom.toLowerCase().match(/(\S+) spots/);
      if (dit && mots.includes(dit[1]) && mots.indexOf(dit[1]) !== spots.length) note('J le nom dit moins de spots qu’on n’en pose', p, i, `${ou} pose ${spots.length}`);
      // ---- portes : ce que le vantail touche
      for (const b of battantsDesPortes(plan.openings, plan.walls, plan.rooms)) for (const c of [...pose.ceiling.filter((x) => (x.luminaire?.descente ?? 0) > piece.hauteur - 2.04 && x.kind === 'dcl').map((x) => x.at)]) {
        if (d(c, b.pivot) < b.r && dedans(c, [b.pivot, b.ferme, { x: b.ferme.x + b.ouvert.x - b.pivot.x, z: b.ferme.z + b.ouvert.z - b.pivot.z }, b.ouvert])) note('O suspension dans le battant', p, i, ou);
      }
      void pointOnSeg;
    });
  }
  console.log(`\n=== ${titre} : ${N} pièces, ${I} idées`);
  for (const [k, c] of [...T].sort((a, b) => a[0].localeCompare(b[0]))) console.log(`${k} : ${c.pieces.size} pièces (${Math.round((100 * c.pieces.size) / N)} %), ${c.idees} idées, dont ${c.tete} conseillées${detail ? `\n      ${c.ex.slice(0, detail === 'tout' ? 200 : 6).join('\n      ')}` : ''}`);
}
lot('TELLES QUELLES', PIECES);
lot('GOND DE L’AUTRE CÔTÉ', PIECES, 'b');
lot('RELEVÉ À 2 CM PRÈS (trois tirages)', [1, 2, 3].flatMap((g) => PIECES.map((p, i) => secouer({ ...p, nom: `${p.nom}` }, g * 100 + i))));
