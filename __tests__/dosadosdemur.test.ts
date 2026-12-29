/**
 * UN MUR A DEUX FACES, ET CE N'EST PAS LA MÊME PIÈCE — testeur « électricien »
 * du tour 1. Une prise de chambre à 25 cm, posée dos au meuble vasque de la
 * salle d'eau, sortait « trop bas, au-dessus d'un plan de travail à 85 cm » ;
 * le bouton la remontait à 93 cm, au milieu du mur de la chambre.
 *
 * Toutes les règles « par mur » oubliaient de regarder de quel côté l'appareil
 * est posé : la hauteur, les socles du plan de travail, l'alignement, le nom
 * de la prise. Et un mur équipé des deux côtés ne
 * gardait qu'une de ses faces : selon le sens du tracé, la cuisine perdait
 * ses quatre socles au profit du lavabo d'à côté.
 */
import { appartementExemple } from '../src/data/exemple';
import type { Fixture } from '../src/geometry/electrical';
import { detectRooms, roomParts, segLength, type WallSeg } from '../src/geometry/floorplan';
import { deviceNames } from '../src/geometry/naming';
import {
  checkElectrical,
  fixturePlacement,
  plansDansLaPiece,
  plansDeTravailParMur,
  roomInputsOf,
  wallToRooms,
} from '../src/geometry/nfc15100';

/** Le plan de travail d'une pièce, le long de ses murs (m), chevauchements réunis. */
const longueurDesPlans = (
  part: { walls: { id: string }[]; surface?: { pts: { x: number; z: number }[] } | null },
  plans: ReturnType<typeof plansDeTravailParMur>,
) => {
  let total = 0;
  for (const w of part.walls)
    for (const face of plansDansLaPiece(plans.get(w.id), part.surface?.pts)) {
      let fin = -Infinity;
      for (const x of [...face].sort((a, b) => a.from - b.from)) {
        total += Math.max(0, x.to - Math.max(x.from, fin));
        fin = Math.max(fin, x.to);
      }
    }
  return total;
};

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id,
  type: 'wall',
  a: { x: ax, z: az },
  b: { x: bx, z: bz },
  height: 2.5,
  yCenter: 1.25,
});
const meuble = (category: string, x: number, z: number, width: number, haut = 0.9) => ({
  category,
  width,
  depth: 0.6,
  height: haut,
  transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, haut / 2, z, 1],
});

/**
 * Deux pièces de 4 × 3 m, l'une au-dessus de l'autre, séparées par le mur `m`
 * (z = 3) — tracé dans un sens ou dans l'autre.
 */
function logement(sens: 'droit' | 'inverse', haut: string, bas: string) {
  const m = sens === 'droit' ? mur('m', 0, 3, 4, 3) : mur('m', 4, 3, 0, 3);
  const walls = [
    mur('n', 0, 0, 4, 0), mur('e1', 4, 0, 4, 3), { ...m, deuxFaces: true }, mur('o1', 0, 3, 0, 0),
    mur('e2', 4, 3, 4, 6), mur('s', 4, 6, 0, 6), mur('o2', 0, 6, 0, 3),
  ] as WallSeg[];
  const rooms = detectRooms(walls).map((r) => {
    const enHaut = r.wallIds.includes('n');
    return { id: enHaut ? 'haut' : 'bas', name: enHaut ? haut : bas, wallIds: r.wallIds };
  });
  expect(rooms).toHaveLength(2);
  /** Un appareil sur `m`, à l'abscisse x du plan, côté haut ou côté bas. */
  const sur = (id: string, cote: 'haut' | 'bas', x: number, height: number, kind: Fixture['kind'] = 'prise'): Fixture => {
    // La normale du côté 1 va vers le bas quand le mur va de gauche à droite.
    const versLeBas = sens === 'droit' ? 1 : -1;
    return {
      id, kind, wallId: 'm', height,
      along: sens === 'droit' ? x : 4 - x,
      side: (cote === 'bas' ? versLeBas : -versLeBas) as 1 | -1,
    };
  };
  const lire = (fixtures: Fixture[], objects: ReturnType<typeof meuble>[]) => {
    const parts = roomParts(walls, rooms);
    const entrees = roomInputsOf(rooms, parts);
    const placement = fixturePlacement(fixtures, walls, entrees);
    const plans = plansDeTravailParMur(walls, rooms, objects as never);
    return {
      placement,
      plans,
      constats: checkElectrical(entrees, fixtures, wallToRooms(entrees), placement, undefined, plans),
      /** Le long du mur mitoyen seul : un plan qui bute sur un mur de côté y compte aussi son bout. */
      plan: (id: string) => {
        const p = parts.find((x) => x.roomId === id)!;
        return longueurDesPlans({ ...p, walls: p.walls.filter((w) => w.id === 'm') }, plans);
      },
      noms: deviceNames(fixtures, walls, placement, { haut, bas }, new Map(), null, plans),
    };
  };
  return { sur, lire };
}

const SENS = ['droit', 'inverse'] as const;
const VASQUE = meuble('sink', 2, 3.4, 1.2, 0.85);
const PLAN = [meuble('counter', 1.5, 2.6, 2.4), meuble('stove', 3.2, 2.6, 0.6)];

describe.each(SENS)('mur tracé dans le sens %s', (sens) => {
  it('une prise de chambre à 25 cm, dos à une vasque, est bien posée', () => {
    const l = logement(sens, 'Chambre', 'Salle de bains');
    const { constats, placement } = l.lire([l.sur('p', 'haut', 2, 0.25)], [VASQUE]);
    expect(placement.get('p')).toBe('haut');
    expect(constats.filter((i) => i.code === 'hauteur')).toEqual([]);
  });

  it('la même, côté vasque, reste trop basse', () => {
    const l = logement(sens, 'Chambre', 'Salle de bains');
    const { constats } = l.lire([l.sur('p', 'bas', 2, 0.25)], [VASQUE]);
    expect(constats.filter((i) => i.code === 'hauteur').map((i) => i.fixtureId)).toEqual(['p']);
  });

  it('cuisine dos à une salle d’eau : les quatre socles du plan de travail comptent', () => {
    const l = logement(sens, 'Cuisine', 'Salle de bains');
    const socles = [0.5, 1, 1.5, 2].map((x, i) => l.sur(`h${i}`, 'haut', x, 1.1));
    const { constats } = l.lire(socles, [...PLAN, VASQUE]);
    expect(constats.filter((i) => i.code === 'surPlan').map((i) => i.message)).toEqual([]);
  });

  it('et un socle au dos de la plaque n’est pas « au-dessus de la plaque »', () => {
    const l = logement(sens, 'Cuisine', 'Cuisine d’été');
    const { constats } = l.lire([l.sur('dos', 'bas', 3.2, 1.1)], [...PLAN, meuble('counter', 2, 3.4, 3)]);
    expect(constats.filter((i) => /plaque de cuisson/.test(i.message))).toEqual([]);
  });

  it('une cuisine sans plan relevé ne se juge pas sur le lavabo d’à côté', () => {
    const l = logement(sens, 'Cuisine', 'Salle de bains');
    const socles = [0.5, 1, 1.5, 2].map((x, i) => l.sur(`h${i}`, 'haut', x, 1.1));
    const surPlan = l.lire(socles, [VASQUE]).constats.filter((i) => i.code === 'surPlan');
    expect(surPlan.map((i) => i.message)).toEqual(['Cuisine : plan de travail non relevé']);
  });

  it('deux prises dos à dos ne s’alignent pas l’une sur l’autre', () => {
    const l = logement(sens, 'Chambre', 'Bureau');
    const dos = l.lire([l.sur('a', 'haut', 1, 0.25), l.sur('b', 'bas', 2, 0.3)], []);
    expect(dos.constats.filter((i) => i.code === 'alignement')).toEqual([]);
    // Du même côté, le presque-aligné se dit toujours.
    const memeCote = l.lire([l.sur('a', 'haut', 1, 0.25), l.sur('b', 'haut', 2, 0.3)], []);
    expect(memeCote.constats.filter((i) => i.code === 'alignement')).toHaveLength(1);
  });

  it('le nom suit la face : « plan de travail » en cuisine, « haute » de l’autre côté', () => {
    const l = logement(sens, 'Cuisine', 'Chambre');
    const { noms } = l.lire([l.sur('c', 'haut', 1, 1.1), l.sur('d', 'bas', 1, 1.1)], PLAN);
    expect(noms.get('c')?.nom).toBe('Prise plan de travail 1');
    expect(noms.get('d')?.nom).toBe('Prise haute 1');
  });

  it('le plan compte dans la pièce qui le porte, et là seulement', () => {
    const l = logement(sens, 'Cuisine', 'Chambre');
    const seule = l.lire([], PLAN);
    // Le plan (0,30 à 2,70) et la plaque (2,90 à 3,50).
    expect(seule.plan('haut')).toBeCloseTo(3, 2);
    expect(seule.plan('bas')).toBe(0);
    const deux = logement(sens, 'Cuisine', 'Salle de bains').lire([], [...PLAN, VASQUE]);
    expect(deux.plan('haut')).toBeCloseTo(3, 2);
    expect(deux.plan('bas')).toBeCloseTo(1.2, 2);
  });
});

describe('une façade qui longe deux pièces du même côté', () => {
  // La cuisine et la salle de bains côte à côte, contre le même mur nord.
  const walls = [
    mur('n', 0, 0, 6, 0), mur('e', 6, 0, 6, 3), mur('s1', 6, 3, 3, 3), mur('s2', 3, 3, 0, 3),
    mur('o', 0, 3, 0, 0), { ...mur('c', 3, 0, 3, 3), deuxFaces: true },
  ] as WallSeg[];
  const contour = (x: number) => ({ pts: [{ x, z: 0 }, { x: x + 3, z: 0 }, { x: x + 3, z: 3 }, { x, z: 3 }] });

  it('chaque pièce n’a que son plan', () => {
    const plans = plansDeTravailParMur(walls, [], [meuble('counter', 1.5, 0.4, 2), meuble('sink', 4.5, 0.4, 1)] as never);
    const piece = (x: number) => ({ walls: [{ id: 'n' }], surface: contour(x) });
    expect(longueurDesPlans(piece(0) as never, plans)).toBeCloseTo(2, 2);
    expect(longueurDesPlans(piece(3) as never, plans)).toBeCloseTo(1, 2);
  });
});

describe('sur l’appartement d’exemple', () => {
  const ex = appartementExemple();
  const parts = roomParts(ex.walls, ex.rooms);
  const plans = plansDeTravailParMur(ex.walls, ex.rooms, ex.objects);

  it('le plan de travail se compte une fois : 4,30 m, et non 5,60', () => {
    const total = parts.reduce((t, p) => t + longueurDesPlans(p, plans), 0);
    expect(total).toBeCloseTo(4.3, 2);
  });

  it('une prise de chambre au dos du meuble vasque ne fait aucune alerte', () => {
    const w = ex.walls.find((x) => x.id === 'chambre-sud')!;
    const L = segLength(w);
    const inter = ex.fixtures.find((f) => f.id === 'exemple-rj-chambre')!;
    expect(inter.wallId).toBe(w.id);
    const fixtures = [
      ...ex.fixtures,
      { id: 'essai', kind: 'prise' as const, wallId: w.id, along: (L * (6.15 - w.a.x)) / (w.b.x - w.a.x), height: 0.25, side: inter.side },
    ];
    const entrees = roomInputsOf(ex.rooms, parts);
    const constats = checkElectrical(
      entrees, fixtures, wallToRooms(entrees), fixturePlacement(fixtures, ex.walls, entrees), undefined, plans, ex.ceiling,
    );
    expect(constats.filter((i) => i.fixtureId === 'essai')).toEqual([]);
  });
});
