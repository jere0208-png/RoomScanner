/**
 * CE QUE L'APP POSE SEULE NE SE MET PAS DANS LE PASSAGE — un « Grand vase »
 * arrivait au pied du lit, un canapé arrondi couvrait 60 cm de la porte-fenêtre.
 *
 * Un objet de sol va dans un angle libre ; une porte-fenêtre ne se couvre que si
 * aucun autre mur n'est libre. Jugé par le résultat, sur des logements variés :
 * studio, T2, T3, T4, pièces en L, petites, de biais, et d'autres au hasard.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { logementNu } from '../src/data/logements';
import { catalogItem } from '../src/geometry/catalogue';
import { meublesQuiSeChevauchent, roomParts, solDesMurs, type Pt } from '../src/geometry/floorplan';
import { meublePose, pieceAMeubler } from '../src/geometry/pieceAMeubler';
import { articleDe, juger, poseDe, tient, type Article, type MeublePose, type PieceAMeubler } from '../src/geometry/poseMeubles';
import { useScanStore } from '../src/store/scanStore';
import { ESSAIS, tourner } from '../tools/placement-elec/essais';
import { LOGEMENTS, planDuBanc, type PlanDuBanc } from '../tools/placement-elec/logements';
import { pieceAuHasard } from '../tools/placement-elec/tirage';

const DE_COIN = ['grandVase', 'bouquetSec', 'plante', 'planteHaute', 'monstera', 'palmier', 'olivier', 'ficusLyre', 'sansevieria', 'cactus', 'ventilateur', 'panierChien'];
const AU_MUR = ['canapeCourbe', 'canape3', 'meridienne', 'lit140', 'armoire2p', 'commode', 'buffet', 'bureau', 'bureauDebout', 'console', 'portant', 'desserte', 'aquarium', 'courseMaison', 'veloAppart', 'etendoir', 'planche', 'radiateurHuile', 'miroirSurPied', 'biblio', 'canape2'];

type Plan = Pick<PlanDuBanc, 'walls' | 'openings' | 'rooms' | 'objects'>;
const PLANS: [string, Plan][] = [
  ...(['studio', 't2', 't3'] as const).map((c): [string, Plan] => [`tout prêt ${c}`, logementNu(c) as never]),
  // Les mêmes avant qu'on y remette un canapé, et vides.
  ...(['studio', 't2', 't3'] as const).flatMap((c): [string, Plan][] => {
    const plan = logementNu(c) as never as Plan;
    return [[`${c} sans canapé`, { ...plan, objects: plan.objects.filter((o) => !/^(canape|tapis|tableBasse)/.test(o.modele)) }], [`${c} vide`, { ...plan, objects: [] }]];
  }),
  ...[...LOGEMENTS, ...ESSAIS].map((l): [string, Plan] => [l.nom, planDuBanc(l)]),
  ['05 de biais', tourner(planDuBanc(LOGEMENTS[4]), 17)],
  ...Array.from({ length: 6 }, (_, i): [string, Plan] => [`au hasard ${i}`, planDuBanc(pieceAuHasard(i))]),
];

const st = () => useScanStore.getState();
/** Où l'app le pose d'un appui, et la pièce telle qu'elle était. `m` : null, elle dit qu'il n'y tient pas. */
function poser(plan: Plan, roomId: string, cle: string): { p: PieceAMeubler; m: MeublePose | null; a: Article } | null {
  st().reset();
  useScanStore.setState({ screen: 'result', walls: plan.walls, openings: plan.openings, rooms: plan.rooms as never, objects: plan.objects as never });
  const part = roomParts(st().walls, st().rooms).find((r) => r.roomId === roomId);
  const sol = solDesMurs(st().walls);
  const p = part?.surface && pieceAMeubler(st(), part, st().objects.filter((o) => o.roomId === roomId), sol);
  if (!p || !part) return null;
  const id = st().addObject(catalogItem(cle)!, part.labelAt.x, part.labelAt.z, true);
  const pose = st().objects.find((o) => o.id === id);
  return { p, m: pose ? meublePose(pose, sol) : null, a: articleDe(catalogItem(cle)!) };
}

/** Ses quatre coins, et la distance au plus proche angle de la pièce. */
const coins = (m: MeublePose): Pt[] =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => ({ x: m.cx + (Math.cos(m.yaw) * u * m.width - Math.sin(m.yaw) * v * m.depth) / 2, z: m.cz + (Math.sin(m.yaw) * u * m.width + Math.cos(m.yaw) * v * m.depth) / 2 }));
const jusquALAngle = (m: MeublePose, p: PieceAMeubler) => Math.min(...p.contour.flatMap((c) => coins(m).map((q) => Math.hypot(q.x - c.x, q.z - c.z))));

/** Toutes les places dos à un mur, tous les cinq centimètres, sans passer par les candidats du moteur. */
function* auxMurs(p: PieceAMeubler, a: Article): Generator<MeublePose> {
  const n = p.contour.length;
  const aire = p.contour.reduce((s, q, i) => s + q.x * p.contour[(i + 1) % n].z - p.contour[(i + 1) % n].x * q.z, 0);
  for (let i = 0; i < n; i++) {
    const [c, d] = [p.contour[i], p.contour[(i + 1) % n]];
    const L = Math.hypot(d.x - c.x, d.z - c.z);
    if (L < a.width + 0.02) continue;
    const u = { x: (d.x - c.x) / L, z: (d.z - c.z) / L };
    const v = aire > 0 ? { x: -u.z, z: u.x } : { x: u.z, z: -u.x };
    const nb = Math.ceil((L - a.width - 0.02) / 0.05);
    for (let k = 0; k <= nb; k++) {
      const s = a.width / 2 + 0.01 + (nb ? (k / nb) * (L - a.width - 0.02) : 0);
      yield poseDe(a, { x: c.x + u.x * s + v.x * (a.depth / 2 + 0.01), z: c.z + u.z * s + v.z * (a.depth / 2 + 0.01), yaw: Math.atan2(v.x, -v.z) });
    }
  }
}
const propre = (p: PieceAMeubler, m: MeublePose) => juger(p, m).length === 0;
/** Le plan le cernerait-il de rouge ? Sa règle à lui (`meublesQuiSeChevauchent`), pas celle du moteur. */
const rougit = (p: PieceAMeubler, m: MeublePose) =>
  p.meubles.some((o) => !/tapis/.test(o.category ?? '') && meublesQuiSeChevauchent([o, m].map((x) => ({ id: x.id!, cx: x.cx, cz: x.cz, width: x.width, depth: x.depth, yaw: x.yaw, y0: x.bas, y1: x.haut }))).length > 0);
/** Ce qu'il couvre d'une porte-fenêtre (cm), à trente centimètres d'elle au plus. */
function couvre(p: PieceAMeubler, m: MeublePose): number {
  let pire = 0;
  for (const f of p.fenetres.filter((x) => x.bas < 0.1)) {
    const L = Math.hypot(f.b.x - f.a.x, f.b.z - f.a.z);
    let n = 0;
    for (let k = 0; k < 100; k++) {
      const q = { x: f.a.x + ((k + 0.5) / 100) * (f.b.x - f.a.x), z: f.a.z + ((k + 0.5) / 100) * (f.b.z - f.a.z) };
      const [dx, dz] = [q.x - m.cx, q.z - m.cz];
      const [u, v] = [dx * Math.cos(m.yaw) + dz * Math.sin(m.yaw), -dx * Math.sin(m.yaw) + dz * Math.cos(m.yaw)];
      if (Math.abs(u) < m.width / 2 && Math.abs(v) < m.depth / 2 + 0.28) n++;
    }
    pire = Math.max(pire, n * L);
  }
  return pire;
}

/** Ce qui cloche, logement par logement ; `n` : les poses jugées. */
function passer(cles: string[], cloche: (p: PieceAMeubler, m: MeublePose, a: Article) => string | null) {
  const fautes: string[] = [];
  let n = 0;
  for (const [nom, plan] of PLANS)
    for (const r of plan.rooms)
      for (const cle of cles) {
        const q = poser(plan, r.id, cle);
        if (!q) continue;
        n++;
        // Refusé à tort : une place dos à un mur lui allait.
        const f = q.m ? cloche(q.p, q.m, q.a) : [...auxMurs(q.p, q.a)].some((c) => propre(q.p, c) && !rougit(q.p, { ...c, id: 'c' })) ? 'refusé, il y tenait' : null;
        if (f) fautes.push(`${nom} · ${r.name} · ${cle} : ${f}`);
      }
  return { n, fautes };
}
const dire = (quoi: string, r: { n: number; fautes: string[] }) => process.env.DIRE && process.stdout.write(`${quoi} : ${r.fautes.length} sur ${r.n}\n${r.fautes.join('\n')}\n`);

it('un objet de sol va dans un angle libre, hors du passage', () => {
  const r = passer(DE_COIN, (p, m, a) => {
    if (jusquALAngle(m, p) < 0.06 && propre(p, m) && !rougit(p, m)) return null;
    for (const c of auxMurs(p, a)) if (jusquALAngle(c, p) < 0.03 && propre(p, c) && !rougit(p, { ...c, id: 'c' })) return `à ${Math.round(jusquALAngle(m, p) * 100)} cm de l’angle, ${juger(p, m).map((d) => d.sorte).join(' ')}`;
    return null;
  });
  dire('Objets de sol', r);
  expect(r.n).toBeGreaterThan(900);
  expect(r.fautes).toEqual([]);
}, 600000);

it('une porte-fenêtre ne se couvre pas tant qu’un autre mur est libre, sinon du moins possible', () => {
  const r = passer([...DE_COIN, ...AU_MUR], (p, m, a) => {
    const ici = couvre(p, m);
    if (ici < 10) return null;
    for (const c of auxMurs(p, a)) if (couvre(p, c) < ici - 15 && tient(juger(p, c))) return `couvre ${Math.round(ici)} cm de la porte-fenêtre, ${Math.round(couvre(p, c))} suffisaient`;
    return null;
  });
  dire('Porte-fenêtre', r);
  expect(r.fautes).toEqual([]);
}, 600000);

it('ce qui a une place au mur ne reste pas au milieu, ni sur un autre', () => {
  const r = passer(AU_MUR, (p, m, a) => {
    if (!juger(p, m).some((d) => d.grave) && !rougit(p, m) && coins(m).some((q) => p.contour.some((c, i) => {
      const d = p.contour[(i + 1) % p.contour.length];
      const L = Math.hypot(d.x - c.x, d.z - c.z) || 1;
      return Math.abs((q.x - c.x) * (d.z - c.z) - (q.z - c.z) * (d.x - c.x)) / L < 0.1;
    }))) return null;
    for (const c of auxMurs(p, a)) if (propre(p, c) && !rougit(p, { ...c, id: 'c' })) return `au milieu, ${juger(p, m).map((d) => d.sorte).join(' ')}`;
    return null;
  });
  dire('Au mur', r);
  expect(r.fautes).toEqual([]);
}, 600000);
