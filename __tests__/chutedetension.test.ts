/**
 * LA CHUTE DE TENSION — ce qu'un électricien faisait à la main.
 *
 * L'application connaît la section, le calibre et le cheminement de chaque
 * circuit : elle dit celui qui est trop long pour sa section (3 % en
 * éclairage, 5 % ailleurs).
 */
import {
  chuteDuCircuit,
  constatDeChute,
  constatsDeChute,
  courantDEmploi,
  pourcentDeChute,
} from '../src/geometry/chute';
import { planRoutes } from '../src/geometry/elecplan';
import { fixturePlacement, roomInputsOf } from '../src/geometry/nfc15100';
import { roomParts, type WallSeg } from '../src/geometry/floorplan';
import type { Fixture } from '../src/geometry/electrical';

describe('la chute de tension', () => {
  it('la formule de l’UTE C 15-105, en monophasé', () => {
    // 2 × 0,0225 × 30 m × 16 A / 2,5 mm² / 230 V = 3,76 %
    expect(pourcentDeChute(30, 16, 2.5)).toBeCloseTo(3.757, 2);
  });

  it('l’éclairage se compte à cent voltampères par point, borné au calibre', () => {
    expect(courantDEmploi('eclairage', 10, 6)).toBeCloseTo(600 / 230, 6);
    expect(courantDEmploi('eclairage', 10, 40)).toBe(10);
    expect(courantDEmploi('prises', 20, 8)).toBe(20);
  });

  it('se tait sous la limite, parle au-delà, et propose la section suivante', () => {
    const court = chuteDuCircuit({ id: 'c', label: 'Prises séjour', nature: 'prises', section: 2.5, breaker: 20, points: 6 }, 20)!;
    expect(constatDeChute(court)).toBeNull();
    const long = chuteDuCircuit({ id: 'c', label: 'Prises séjour', nature: 'prises', section: 2.5, breaker: 20, points: 6 }, 45)!;
    expect(long.pourcent).toBeGreaterThan(5);
    const c = constatDeChute(long)!;
    expect(c.message).toMatch(/Prises séjour : 45 m de câble en 2,5 mm²/);
    expect(c.message).toMatch(/limite 5,0 %/);
    expect(c.regle).toMatch(/4 mm²/);
    // Une information, jamais une alerte : le cheminement est tracé, pas mesuré.
    expect(constatsDeChute([long])[0].severity).toBe('info');
  });

  it('les courants faibles n’ont pas de chute à dire', () => {
    expect(chuteDuCircuit({ id: 'v', label: 'VDI', nature: 'vdi', section: null, breaker: null, points: 2 }, 50)).toBeNull();
  });

  it('le plan la calcule pour chaque circuit, au point le plus éloigné', () => {
    const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
      id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId: 'r1',
    });
    const walls = [mur('n', 0, 0, 12, 0), mur('e', 12, 0, 12, 8), mur('s', 12, 8, 0, 8), mur('w', 0, 8, 0, 0)];
    const rooms = [{ id: 'r1', name: 'Séjour', wallIds: walls.map((w) => w.id) }];
    const fixtures: Fixture[] = [
      { id: 'tab', kind: 'tableau', wallId: 'w', along: 1, height: 1.4, side: 1 },
      { id: 'p1', kind: 'prise', wallId: 'e', along: 6, height: 0.3, side: 1 },
      { id: 'p2', kind: 'prise', wallId: 's', along: 3, height: 0.3, side: 1 },
    ];
    const parts = roomParts(walls, rooms as never);
    const entrees = roomInputsOf(rooms as never, parts);
    const plan = planRoutes(walls, rooms, parts, fixtures, fixturePlacement(fixtures, walls, entrees))!;
    expect(plan).not.toBeNull();
    expect(plan.chutes.length).toBeGreaterThan(0);
    for (const ch of plan.chutes) {
      expect(ch.longueur).toBeGreaterThan(5);
      expect(ch.pourcent).toBeCloseTo(pourcentDeChute(ch.longueur, ch.courant, ch.section), 6);
    }
  });
});
