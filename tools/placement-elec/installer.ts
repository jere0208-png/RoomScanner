/** « Normes auto », comme l'écran l'appelle : la pose, puis ce que le contrôle sait corriger. */
import * as auto from '../../src/geometry/auto';
import type { CeilingFixture } from '../../src/geometry/ceiling';
import type { Fixture } from '../../src/geometry/electrical';
import { roomParts } from '../../src/geometry/floorplan';
import { avecEauRelevee, checkElectrical, fixturePlacement, plansDeTravailParMur, roomInputsOf, volumesDesAppareils, wallToRooms } from '../../src/geometry/nfc15100';
import type { PlanDuBanc } from './logements';

const { completerAuxNormes, poserAuxNormes } = auto;

export interface Installation {
  fixtures: Fixture[];
  neuves: Set<string>;
  ceiling: CeilingFixture[];
  rapport: string[];
  /** Le mot écrit au plan à côté de chaque appareil. */
  pour: Map<string, string>;
  constats: { severity: string; message: string; roomId?: string }[];
}

export function installer(plan: PlanDuBanc, plafond: CeilingFixture[] = []): Installation {
  const parts = roomParts(plan.walls, plan.rooms as never);
  const rooms = roomInputsOf(plan.rooms, parts as never, plan.objects).map((r) => ({ ...r, interieur: parts.find((p) => p.roomId === r.id)?.labelAt ?? { x: 0, z: 0 } }));
  let n = 0;
  const id = (p: string) => `${p}-${++n}`;
  const base = { rooms, walls: plan.walls, openings: plan.openings, objects: plan.objects, id };
  const pose = poserAuxNormes({ ...base, fixtures: plan.fixtures, ceiling: plafond, placement: fixturePlacement(plan.fixtures, plan.walls, rooms) } as never);
  const plans = plansDeTravailParMur(plan.walls, plan.rooms, plan.objects);
  const murs = wallToRooms(rooms);
  const verifier = (fx: Fixture[], cl: CeilingFixture[]) => {
    const place = fixturePlacement(fx, plan.walls, rooms);
    return checkElectrical(avecEauRelevee(rooms, plan.objects), fx, murs, place, volumesDesAppareils(plan.walls, rooms, fx, place, plan.objects), plans, cl, { walls: plan.walls, openings: plan.openings });
  };
  const liens = (x: { id: string; commands?: string[] }) => {
    const l = pose.liens.filter((k) => k.ceilingId === x.id).map((k) => k.commandeId);
    return l.length > 0 ? { commands: [...(x.commands ?? []), ...l] } : {};
  };
  const relie = plafond.map((c) => ({ ...c, commands: c.commands ?? [], ...liens(c) }));
  const deja = plan.fixtures.map((f) => ({ ...f, ...liens(f), ...(pose.enVaEtVient?.includes(f.id) ? { kind: 'va' as const } : {}) }));
  const suite = completerAuxNormes({ ...base, fixtures: [...deja, ...pose.fixtures], ceiling: [...relie, ...pose.ceiling] } as never, verifier);
  const fixtures = [...deja, ...pose.fixtures, ...suite.fixtures];
  const ceiling = [...relie, ...pose.ceiling, ...suite.ceiling].map((c) => ({ ...c, commands: [...(c.commands ?? []), ...suite.liens.filter((l) => l.ceilingId === c.id).map((l) => l.commandeId)] }));
  return {
    fixtures,
    neuves: new Set([...pose.fixtures, ...suite.fixtures].map((f) => f.id)),
    ceiling,
    pour: pose.pour ?? new Map(),
    rapport: [...pose.rapport, ...(auto.direLaSuite?.(suite, rooms) ?? (suite.poses.length > 0 ? [`Contrôle : ${suite.poses.join(', ')}`] : []))],
    constats: verifier(fixtures, ceiling).map((c) => ({ severity: c.severity, message: c.message, roomId: c.roomId })),
  };
}
