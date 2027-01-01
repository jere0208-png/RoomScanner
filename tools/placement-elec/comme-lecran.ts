/** « Normes auto » exactement comme l'écran du plan l'appelle, étage par étage, puis le juge. */
import { completerAuxNormes, direLaSuite, liensApres, poserAuxNormes } from '../../src/geometry/auto';
import type { CeilingFixture } from '../../src/geometry/ceiling';
import type { Fixture } from '../../src/geometry/electrical';
import { roomParts, type WallSeg } from '../../src/geometry/floorplan';
import { battantsDesPortes } from '../../src/geometry/passage';
import { filtrerAuNiveau, niveauxPresents } from '../../src/geometry/floorplan';
import { checkElectrical, fixturePlacement, logementEntier, plansDeTravailParMur, roomInputsOf, wallToRooms } from '../../src/geometry/nfc15100';
import { circuitsDuLogement, piecesComprises } from '../../src/geometry/tableauFini';
import { juger, type Faute } from './juge';

export interface PlanEntier { walls: WallSeg[]; openings: WallSeg[]; rooms: { id: string; name: string; wallIds?: string[]; niveau?: number }[]; objects: { category: string; width: number; depth: number; height: number; transform: number[]; modele?: string; roomId?: string }[]; fixtures: Fixture[]; ceiling: CeilingFixture[] }

export function commeLEcran(depart: PlanEntier): { plan: PlanEntier; fautes: Faute[]; rapport: string[]; alertes: string[] } {
  const plan: PlanEntier = { ...depart, fixtures: [...depart.fixtures], ceiling: [...depart.ceiling] };
  const fautes: Faute[] = [];
  const rapport: string[] = [];
  const deja = new Set(depart.fixtures.map((f) => f.id));
  let n = 0;
  const id = (p: string) => `${p}-auto${++n}`;
  const niveaux = niveauxPresents(plan.walls, plan.rooms as never).sort((a, b) => a - b);
  /** Les alertes que l'écran montre encore : ce que l'app sait ne pas avoir pu faire. */
  const alertes: string[] = [];
  for (const niv of niveaux) {
    const x = filtrerAuNiveau({ ...plan, photos: [] } as never, niv) as unknown as PlanEntier;
    const parts = roomParts(x.walls, x.rooms as never);
    const inputs = roomInputsOf(x.rooms as never, parts as never, x.objects as never, plan.rooms as never);
    const rooms = inputs.map((r) => ({ ...r, interieur: parts.find((p) => p.roomId === r.id)?.labelAt ?? { x: 0, z: 0 } }));
    const base = { rooms, walls: x.walls, openings: x.openings, objects: x.objects as never, id };
    const pose = poserAuxNormes({ ...base, fixtures: x.fixtures, ceiling: x.ceiling, placement: fixturePlacement(x.fixtures, x.walls, inputs) });
    const travail = plansDeTravailParMur(x.walls, inputs, x.objects as never);
    const controler = (fx: Fixture[], cl: CeilingFixture[]) => checkElectrical(inputs, fx, wallToRooms(inputs), fixturePlacement(fx, x.walls, inputs), undefined, travail, cl, { walls: x.walls, openings: x.openings },
      logementEntier(piecesComprises(plan.walls, plan.rooms as never, plan.objects as never), [...plan.fixtures.filter((f) => !fx.some((y) => y.id === f.id)), ...fx], [...plan.ceiling.filter((c) => !cl.some((y) => y.id === c.id)), ...cl]));
    const suite = completerAuxNormes(
      { ...base, fixtures: [...x.fixtures.map((f) => pose.changes.find((c) => c.id === f.id) ?? f), ...pose.fixtures], ceiling: [...x.ceiling, ...pose.ceiling] },
      controler,
    );
    const liens = [...pose.liens, ...suite.liens];
    plan.fixtures = [...plan.fixtures.map((f) => pose.changes.find((c) => c.id === f.id) ?? f), ...pose.fixtures, ...suite.fixtures].map((f) => ({ ...f, ...liensApres(f, liens) }));
    plan.ceiling = [...plan.ceiling, ...pose.ceiling, ...suite.ceiling].map((c) => ({ ...c, ...liensApres(c, liens) }));
    rapport.push(...pose.rapport, ...direLaSuite(suite, inputs));
    alertes.push(...controler(plan.fixtures.filter((f) => x.walls.some((w) => w.id === f.wallId)), plan.ceiling.filter((c) => inputs.some((r) => r.id === c.roomId))).filter((i) => i.severity === 'alerte').map((i) => i.message));
  }
  fautes.push(...jugerLePlan(plan, [...rapport, ...alertes], deja));
  return { plan, fautes, rapport, alertes };
}

/** Le juge, sur un plan déjà équipé. `dit` : ce que l'app a dit ne pas avoir pu faire. */
export function jugerLePlan(plan: PlanEntier, dit: string[] = [], deja: Set<string> = new Set()): Faute[] {
  const fautes: Faute[] = [];
  const contours = new Map<string, { x: number; z: number }[]>();
  const aires = new Map<string, number>();
  const niveaux = niveauxPresents(plan.walls, plan.rooms as never);
  const circuits = circuitsDuLogement(plan.walls, plan.rooms as never, plan.fixtures, plan.ceiling, plan.objects as never, null);
  for (const niv of niveaux) {
    const x = filtrerAuNiveau({ ...plan, photos: [] } as never, niv) as unknown as PlanEntier;
    for (const p of roomParts(x.walls, x.rooms as never)) if (p.surface) { contours.set(p.roomId, p.surface.pts); aires.set(p.roomId, p.surface.area); }
    const seul = niveaux.length === 1;
    const poignees = new Map(battantsDesPortes(x.openings.filter((o) => o.type === 'door'), x.walls, x.rooms as never).map((b) => [b.id, b.ferme]));
    const f = juger({ ...x, contours, aires, poignees, deja, dit, ...(seul ? { circuits } : {}) } as never);
    fautes.push(...(seul ? f : f.filter((y) => y.ou !== 'logement')));
  }
  return fautes;
}
