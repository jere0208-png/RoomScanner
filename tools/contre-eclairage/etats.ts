/**
 * PIÈCES DÉJÀ ÉQUIPÉES EN PARTIE, SALLES D'EAU BASSES, PLUSIEURS COMMANDES.
 * node tools/eclairage/lancer.mjs ../contre-eclairage/etats.ts <dossier>
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { volumeAt, wetZones } from '../../src/geometry/volumes';
import { avecLaPose, lirePieceAEclairer, poseDeLaProposition, type PlanAEclairer } from '../../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../../src/geometry/propositionsLumiere';
import type { CeilingFixture } from '../../src/geometry/ceiling';
import type { Fixture } from '../../src/geometry/electrical';
import { planDuBanc, type PieceDuBanc } from '../eclairage/logements';
import { planche, posee } from './dessin';
import { PIECES } from './pieces';

const dossier = process.argv[2];
mkdirSync(dossier, { recursive: true });
const P = (n: string) => PIECES.find((p) => p.nom.endsWith(n))!;
const plan = (p: PieceDuBanc) => planDuBanc({ nom: 'c', pieces: [p] }, p);

// 1. salles d'eau sous plafond bas : tout ce qui est posé, et son volume
for (const h of [2.05, 2.1, 2.2, 2.25, 2.3, 2.5]) for (const n of ['22', '23', '26', '53']) {
  const p = { ...P(n), h, bas: undefined };
  const pl = plan(p);
  const piece = lirePieceAEclairer(pl, 'piece')!;
  const z = wetZones(pl.objects, -1.3);
  const mal: string[] = [];
  const ps = proposerEclairage(piece);
  for (const q of ps) {
    const pose = poseDeLaProposition(pl, 'piece', q);
    for (const c of pose.ceiling) { const v = volumeAt(c.at, h - (c.luminaire?.descente ?? 0), z); if (v === 0 || v === 1) mal.push(`${q.nom} ${c.kind} volume ${v}`); }
    for (const x of q.points) if (x.mur) { const v = volumeAt({ x: x.at.x + x.mur.nx * 0.1, z: x.at.z + x.mur.nz * 0.1 }, x.mur.hauteur, z); if (v === 0 || v === 1) mal.push(`${q.nom} applique volume ${v}`); }
  }
  console.log(`eau H ${h} ${p.nom} : ${ps.length} idées, ${mal.length} en volume 0/1 ${mal.slice(0, 3).join(' ; ')}`);
}

// 2. deux commandes déjà au mur, aucune lampe
for (const kind of ['inter', 'va'] as const) for (const n of ['28', '40']) {
  const pl = plan(P(n));
  const w = pl.walls;
  const f = (i: number, along: number): Fixture => ({ id: `i${i}`, kind, wallId: w[i].id, along, height: 1.1, side: 1 }) as Fixture;
  const long = w.map((x, i) => ({ i, L: Math.hypot(x.a.x - x.b.x, x.a.z - x.b.z) })).sort((a, b) => b.L - a.L);
  const deux: PlanAEclairer = { ...pl, fixtures: [f(long[0].i, 0.3), f(long[1].i, 0.3)] };
  const q = proposerEclairage(lirePieceAEclairer(deux, 'piece')!)[0];
  const pose = poseDeLaProposition(deux, 'piece', q);
  console.log(`deux ${kind} au mur, ${P(n).nom} : ${pose.ceiling.length} lampes posées, ${pose.ceiling.filter((c) => c.commands?.length).length} reliées, interrupteur ajouté ${pose.fixtures.filter((x) => x.kind !== 'applique').length}`);
}

// 3. déjà des lampes choisies : que propose-t-on en plus ?
const L = (kind: 'dcl' | 'spot', x: number, z: number, modele: string, descente?: number): CeilingFixture => ({ id: `d${x}${z}`, kind, roomId: 'piece', at: { x, z }, luminaire: { modele, ...(descente ? { descente } : {}) } }) as CeilingFixture;
const CAS: [string, PieceDuBanc, CeilingFixture[]][] = [
  ['une suspension au milieu', P('51'), [L('dcl', 3.0, 1.7, 'dome', 0.4)]],
  ['deux spots au salon', P('51'), [L('spot', 0.8, 1.0, 'spot-rond'), L('spot', 2.4, 1.0, 'spot-rond')]],
  ['un plafonnier au milieu', P('10'), [L('dcl', 3.7, 2.3, 'plafonnier-disque')]],
  ['un plafonnier excentré', P('20'), [L('dcl', 1.6, 1.6, 'plafonnier-disque')]],
  ['quatre spots', P('14'), [L('spot', 1.0, 1.0, 'spot-rond'), L('spot', 5.0, 1.0, 'spot-rond'), L('spot', 1.0, 3.0, 'spot-rond'), L('spot', 5.0, 3.0, 'spot-rond')]],
  ['un plafonnier', P('53'), [L('dcl', 1.2, 1.1, 'plafonnier-dome')]],
  ['un spot sur trois posé', P('28'), [L('spot', 0.47, 1.1, 'spot-rond')]],
  ['une suspension sur la première table', P('14'), [L('dcl', 1.7, 2.1, 'dome', 1.0)]],
];
for (const [mot, p, c] of CAS) {
  const pl = plan(p);
  const plein = { ...pl, ceiling: [...pl.ceiling, ...c] };
  const piece = lirePieceAEclairer(plein, 'piece')!;
  const ps = proposerEclairage(piece, { completer: true, max: 4 });
  console.log(`\n# ${p.nom}, ${mot} : ${ps.length} compléments`);
  for (const q of ps) console.log(`   ${q.note} ${q.nom} — ${q.raison}`);
  const cle = `${p.nom} ${mot}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-');
  writeFileSync(`${dossier}/${cle}.svg`, planche(`${p.nom}, déjà : ${mot}`, ps.length ? ps.map((q) => { const v = avecLaPose(plein, poseDeLaProposition(plein, 'piece', q)); return posee(pl, { retirer: [], ceiling: v.ceiling.filter((x) => !pl.ceiling.some((y) => y.id === x.id)), fixtures: v.fixtures }, `${q.nom} (${q.note})`, q.raison); }) : [posee(plein, null, 'AUCUN COMPLÉMENT', '')]));
}
