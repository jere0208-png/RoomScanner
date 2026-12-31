/**
 * L'INTERRUPTEUR TOMBE SOUS LA MAIN EN ENTRANT — constat du contre-expert : la
 * porte près d'un angle, il partait au milieu de la tête de lit, à quatre
 * mètres. « Normes auto », « Idées d'éclairage » et « Poser l'interrupteur » du
 * contrôle suivent la même règle, le gond d'un côté ou de l'autre.
 */
import { completerAuxNormes, sansPlaceALEntree } from '../src/geometry/auto';
import { facePoint, faceX, wallFace, type Fixture } from '../src/geometry/electrical';
import { derriereUnePorte } from '../src/geometry/faitsDePiece';
import { toFootprint, type Pt } from '../src/geometry/floorplan';
import { roomInputsOf } from '../src/geometry/nfc15100';
import { battantsDesPortes, type Battant } from '../src/geometry/passage';
import { lirePieceAEclairer, poseDeLaProposition, type PlanAEclairer } from '../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../src/geometry/propositionsLumiere';
import { LOGEMENTS, planDuBanc, type PieceDuBanc } from '../tools/eclairage/logements';
import { installer } from '../tools/placement-elec/installer';

const DU_CONTRE_EXPERT: PieceDuBanc[] = [
  { nom: 'Chambre', forme: [4, 3.5], portes: [[4, 2.6, 4, 3.33]], fenetres: [[1.2, 0, 2.8, 0]], meubles: [['lit160', 1.06, 1.7, 270], ['armoire', 2.4, 3.18, 180]] },
  { nom: 'Séjour', forme: [5.8, 4.6], portes: [[0, 3.6, 0, 4.43]], fenetres: [[1.2, 0, 4.6, 0], [5.8, 1, 5.8, 3.6]], meubles: [['canape3', 2.6, 4.1, 180], ['tableBasse', 2.6, 2.9]] },
  // Le lit contre le mur de la porte : la place à côté du chambranle est derrière lui.
  { nom: 'Chambre au lit près de la porte', forme: [3.6, 3.2], portes: [[2.75, 0, 3.48, 0]], fenetres: [[0.8, 3.2, 2, 3.2]], meubles: [['lit140', 1.75, 1.05]] },
  // L'armoire touche la porte côté poignée : reste le côté du gond.
  { nom: 'Chambre à l’armoire', forme: [4, 3.4], portes: [[0, 2.35, 0, 3.08]], fenetres: [[1.2, 0, 2.6, 0]], meubles: [['armoire', 0.95, 3.1, 180], ['lit160', 2.95, 1.7, 90]] },
];
const PIECES = [...DU_CONTRE_EXPERT, ...LOGEMENTS.flatMap((l) => l.pieces.map((p) => ({ ...p, nom: `${l.nom}, ${p.nom}` })))].filter((p) => p.portes?.length);

const planDe = (p: PieceDuBanc, pivot: 'a' | 'b'): PlanAEclairer => {
  const plan = planDuBanc({ nom: 'c', pieces: [p] }, p);
  return { ...plan, fixtures: [], openings: plan.openings.map((o) => ({ ...o, pivot })) };
};
const parLesIdees = (plan: PlanAEclairer) => {
  const piece = lirePieceAEclairer(plan, 'piece');
  const idee = piece && proposerEclairage(piece)[0];
  return idee ? poseDeLaProposition(plan, 'piece', idee).fixtures : null;
};
const parLesNormes = (plan: PlanAEclairer) => installer(plan as never, plan.ceiling).fixtures;
const parLeControle = (plan: PlanAEclairer) => {
  const rooms = roomInputsOf(plan.rooms as never, plan.parts as never, plan.objects).map((r) => ({ ...r, interieur: plan.parts[0].labelAt }));
  let n = 0;
  return completerAuxNormes(
    { rooms, walls: plan.walls, openings: plan.openings, objects: plan.objects, fixtures: [], ceiling: [], id: (k: string) => `${k}${++n}` } as never,
    ((fx: Fixture[]) => (fx.length > 0 ? [] : [{ severity: 'alerte', code: 'commande', message: 'aucune commande', roomId: 'piece', fix: { type: 'poser', kind: 'inter', label: 'Poser l’interrupteur' } }])) as never,
  ).fixtures;
};

/** Rabattue contre son mur, la porte couvre toute sa largeur côté gond. */
const sousLeVantail = (b: Battant, dedans: Pt, p: Pt) => {
  const vers = (u: Pt, v: Pt) => (u.x - b.pivot.x) * (v.x - b.pivot.x) + (u.z - b.pivot.z) * (v.z - b.pivot.z);
  const long = vers(p, b.ferme) / b.r;
  return vers(b.ouvert, dedans) > 0 && long < 0 && long > -b.r && Math.abs(vers(p, b.ouvert) / b.r) < 0.1;
};

/** Ce qu'un électricien refuserait, en un mot ; vide quand la place est bonne. */
function reproche(plan: PlanAEclairer, poses: Fixture[]): string {
  // Le premier est celui de l'entrée ; un va-et-vient au lit vient après.
  const i = poses.find((f) => /^(inter|va)/.test(f.kind));
  if (!i) return '';
  const f = wallFace(plan.walls.find((w) => w.id === i.wallId)!, undefined, i.side);
  const a = (k: number) => facePoint(f, faceX(f, i.along), k);
  const passages = plan.openings.filter((o) => o.type !== 'window');
  const loin = Math.min(...passages.flatMap((o) => [o.a, o.b]).map((j) => Math.hypot(j.x - a(0).x, j.z - a(0).z)));
  const sur = (m: ReturnType<typeof toFootprint>, p: Pt) => {
    const [x, z] = [p.x - m.cx, p.z - m.cz];
    return Math.abs(x * Math.cos(m.yaw) + z * Math.sin(m.yaw)) < m.width / 2 && Math.abs(-x * Math.sin(m.yaw) + z * Math.cos(m.yaw)) < m.depth / 2;
  };
  const meuble = plan.objects.map(toFootprint).find((m) => /bed|sofa|table/.test(m.category) && (sur(m, a(0.1)) || sur(m, a(0.4))));
  return [
    loin > 1.2 && `à ${loin.toFixed(2)} m de la porte`,
    meuble && `derrière ${meuble.category}`,
    battantsDesPortes(plan.openings, plan.walls, plan.rooms as never).some((b) => sousLeVantail(b, plan.parts[0].labelAt, a(0))) && 'sous la porte ouverte en grand',
    derriereUnePorte(battantsDesPortes(plan.openings, plan.walls, plan.rooms as never), a(0.1)) && 'derrière la porte ouverte',
  ].filter(Boolean).join(', ');
}

describe.each([['Normes auto', parLesNormes], ['Idées d’éclairage', parLesIdees], ['Poser l’interrupteur', parLeControle]] as const)('%s', (_, poser) => {
  it.each(['a', 'b'] as const)('près de la porte, ni derrière elle ni derrière un lit, un canapé, une table — gond %s', (pivot) => {
    let vus = 0;
    const mal = PIECES.flatMap((p) => {
      const plan = planDe(p, pivot);
      const poses = poser(plan);
      if (!poses) return [];
      if (poses.some((f) => /^(inter|va)/.test(f.kind))) vus += 1;
      const r = reproche(plan, poses);
      return r ? [`${p.nom} : ${r}`] : [];
    });
    expect(mal).toEqual([]);
    // Ne rien poser n'est pas une réponse : ce n'est permis qu'aux salles d'eau trop petites.
    expect(vus).toBeGreaterThan(PIECES.length * 0.9);
  });
});

it('de deux places aussi proches, celle qu’on atteint sans contourner un meuble : pas derrière la vasque', () => {
  const p: PieceDuBanc = { nom: 'Salle d’eau', forme: [2.4, 2], portes: [[2.23, 0, 1.5, 0]], meubles: [['meubleVasque', 1, 0.27], ['ll', 0.32, 0.87, 90], ['baignoire', 0.87, 1.6]] };
  const plan = planDe(p, 'a');
  for (const poses of [parLesNormes(plan), parLesIdees(plan)!, parLeControle(plan)]) {
    const i = poses.find((f) => /^(inter|va)/.test(f.kind))!;
    const f = wallFace(plan.walls.find((w) => w.id === i.wallId)!, undefined, i.side);
    // Le mur de droite, juste après la porte ouverte.
    expect(facePoint(f, faceX(f, i.along), 0).x).toBeGreaterThan(2.2);
  }
});

it.each<[string, PieceDuBanc]>([
  // Une voiture s'en va : garée devant le mur de la porte, elle ne prend pas la place de l'interrupteur.
  ['la voiture garée près de la porte', { nom: 'Garage', forme: [4.6, 3.9], portes: [[0.4, 0, 1.23, 0]], meubles: [['voiture', 2.3, 1.36, 90], ['etabli', 2.77, 3.55, 180]] }],
  // Quarante centimètres de mur de chaque côté : la boîte y tient, c'est là qu'un électricien la met.
  ['une bande de mur de quarante centimètres', { nom: 'Cave', forme: [{ x: 1.24, z: 0 }, { x: 4.49, z: 0 }, { x: 4.49, z: 3.26 }, { x: 0, z: 3.26 }, { x: 0, z: 1.24 }], portes: [[0.35, 0.89, 0.93, 0.31]], fenetres: [[1.8, 3.26, 0.64, 3.26]], meubles: [['dressing', 2.49, 0.32], ['ballonThermo', 0.36, 1.68, 270], ['armoire2p', 0.31, 2.59, 270]] }],
])('une place existe à l’entrée, il la prend : %s', (_, p) => {
  for (const pivot of ['a', 'b'] as const) {
    const plan = planDe(p, pivot);
    for (const poses of [parLesNormes(plan), parLesIdees(plan)!, parLeControle(plan)]) {
      expect(poses.filter((f) => /^(inter|va)/.test(f.kind))).toHaveLength(1);
      expect(reproche(plan, poses)).toBe('');
    }
  }
});

it('sans place à l’entrée, on peut le demander : `sansPlaceALEntree`', () => {
  const voir = (p: PieceDuBanc) => {
    const plan = planDe(p, 'a');
    return sansPlaceALEntree({ ...plan, rooms: plan.rooms.map((r) => ({ ...r, wallIds: r.wallIds ?? [], outline: plan.parts[0].surface?.pts })) }, 'piece', plan.parts[0].labelAt!);
  };
  expect(voir(DU_CONTRE_EXPERT[0])).toBe(false);
  // Le canapé remplit la pièce jusqu'à la porte.
  expect(voir({ nom: 'Pièce', forme: [2, 1.2], portes: [[0.6, 0, 1.43, 0]], fenetres: [[0, 0.1, 0, 1.1], [2, 0.1, 2, 1.1]], meubles: [['canape3', 1, 0.7, 180]] })).toBe(true);
});
