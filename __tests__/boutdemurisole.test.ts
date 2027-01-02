/**
 * UN BOUT DE MUR ISOLÉ SE SIGNALE SEUL (choix 95, voté).
 *
 * Il attendait qu'un autre défaut allume la pastille. Il l'allume maintenant à
 * lui seul, avec « Retirer ce bout de mur ». Rien pour un mur voulu : une
 * cloison qui tient par un bout, un retour, un muret, un plan qu'on commence.
 * Et aucun relevé sain n'y gagne une alerte.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { checkPlan } from '../src/geometry/diagnostics';
import { niveauDe, type WallSeg } from '../src/geometry/floorplan';
import { planDeReference } from '../tools/epreuves/plansDeReference';
import { scanner } from '../tools/essai-web/doublures/scan-simule';
import { PRETS, RELEVES } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
const mur = (id: string, ax: number, az: number, bx: number, bz: number, dessine: boolean): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, ...(dessine ? { auNu: true } : {}),
});
const CARRE = (d: boolean) => [mur('n', 0, 0, 5, 0, d), mur('e', 5, 0, 5, 4, d), mur('s', 5, 4, 0, 4, d), mur('o', 0, 4, 0, 0, d)];
const plan = (d: boolean, ...plus: WallSeg[]) => {
  st().reset();
  useScanStore.setState({ screen: 'result', walls: [...CARRE(d), ...plus], rooms: [{ id: 'r', name: 'Séjour', wallIds: ['n', 'e', 's', 'o'], floor: null }] as never });
};
/** Un poteau de vingt centimètres a d'autres mots : on ne lit ici que les bouts de mur. */
const SEUL = /^mur(Court|Isole)$/;
const alertes = (walls = st().walls, rooms = st().rooms, openings = st().openings) => checkPlan(walls, rooms, openings).filter((i) => i.severity === 'alerte' && SEUL.test(i.kind));

describe.each([['dessiné', true], ['relevé', false]])('%s', (_, d) => {
  it.each([0.08, 0.15, 0.2, 0.24])('%s m au milieu du séjour : la pastille s’allume, le bouton le retire, un « Annuler » le rend', (L) => {
    plan(d, mur('bout', 2, 2, 2 + L, 2, d));
    const [i, ...autres] = alertes();
    expect(autres).toEqual([]);
    expect([i.wallId, i.remettre?.label]).toEqual(['bout', 'Retirer ce bout de mur']);
    expect(st().remettreDAplomb(i.remettre!.wallIds)).toBe(true);
    expect(st().walls.map((w) => w.id)).toEqual(['n', 'e', 's', 'o']);
    expect(alertes()).toEqual([]);
    st().undo();
    expect(st().walls).toHaveLength(5);
  });

  it('une cloison qui tient par un bout, un retour qui s’appuie dessus, un poteau : rien ne s’allume', () => {
    plan(d, mur('cloison', 2, 0, 2, 0.2, d));
    expect(alertes()).toEqual([]);
    // Un bout de vingt centimètres, prolongé d'équerre : un L voulu.
    plan(d, mur('l1', 2, 2, 2.2, 2, d), mur('l2', 2.2, 2, 2.2, 3.2, d));
    expect(alertes()).toEqual([]);
    plan(d, mur('p1', 2, 2, 2.2, 2, d), mur('p2', 2.2, 2, 2.2, 2.2, d), mur('p3', 2.2, 2.2, 2, 2.2, d), mur('p4', 2, 2.2, 2, 2, d));
    expect(alertes()).toEqual([]);
  });

  it('tant qu’aucune pièce n’existe, on dessine encore', () => {
    plan(d, mur('bout', 2, 2, 2.2, 2, d));
    expect(alertes([mur('bout', 2, 2, 2.2, 2, d)], [])).toEqual([]);
  });
});

it('un muret dessiné est voulu, quelle que soit sa longueur au-delà de vingt-cinq centimètres', () => {
  for (const L of [0.3, 0.6, 1, 2]) {
    plan(true, mur('muret', 2, 2, 2 + L, 2, true));
    expect(alertes()).toEqual([]);
  }
});

it('un relevé qui s’arrête à dix centimètres du mur n’est pas isolé', () => {
  plan(false, mur('retour', 2, 0.1, 2, 0.3, false));
  expect(alertes()).toEqual([]);
});

it('un rideau relevé de 45 cm : le même bouton le retire, même rangé parmi les murs de la pièce', () => {
  plan(false, mur('rideau', 1.5, 1.5, 1.95, 1.5, false));
  useScanStore.setState({ rooms: st().rooms.map((r) => ({ ...r, wallIds: [...r.wallIds!, 'rideau'] })) });
  const i = alertes().find((x) => x.kind === 'murIsole')!;
  expect(i.remettre?.label).toBe('Retirer ce bout de mur');
  expect(st().remettreDAplomb(i.remettre!.wallIds)).toBe(true);
  expect(st().walls.some((w) => w.id === 'rideau')).toBe(false);
  expect(alertes()).toEqual([]);
});

/** Les murs courts ou isolés qu'on y signale, étage par étage. */
const signales = (nom: string, p: Pick<ReturnType<typeof st>, 'walls' | 'rooms' | 'openings'>) =>
  [...new Set(p.walls.map(niveauDe))].flatMap((n) =>
    alertes(p.walls.filter((w) => niveauDe(w) === n), p.rooms.filter((r) => niveauDe(r) === n), p.openings.filter((o) => niveauDe(o) === n))
      .filter((i) => i.kind === 'murCourt' || i.kind === 'murIsole')
      .map((i) => `${nom} : ${i.message}`),
  );

it.each(Object.entries(RELEVES))('un relevé simulé n’y gagne aucune alerte : %s', (nom, ouvrir) => {
  const neuves: string[] = [];
  for (let g = 1; g <= 12; g++) for (const degres of [0, 7, -31]) {
    ouvrir(g, degres);
    neuves.push(...signales(`${nom}, graine ${g}, ${degres}°`, st()));
  }
  expect(neuves).toEqual([]);
});

it.each(Object.entries(PRETS))('un logement tout prêt non plus : %s', (nom, ouvrir) => {
  ouvrir();
  expect(signales(nom, st())).toEqual([]);
});

// Bruit, pièces perdues et scans coupés compris. Un relevé par essai : tous d'un trait, la machine de GitHub passait les vingt secondes.
it.each(['t2', 'studio', 'l', 'cuisine', 'exemple', 'trente', 'ouvert', 'bout', 'perdus', 'partie', 'doute'])('un relevé du banc web non plus : %s', async (cas) => {
  Object.assign(globalThis, { window: { essai: {}, performance } });
  st().reset();
  st().finalize((await scanner({ dire() {} }, new URLSearchParams({ scan: cas })).stopRoomScan()) as never);
  expect(st().walls.length).toBeGreaterThan(1);
  expect(signales(cas, st())).toEqual([]);
});

it('un plan de référence non plus', () => {
  expect((['studio', 't3', 'maison', 'trente'] as const).flatMap((nom) => signales(nom, planDeReference(nom) as never))).toEqual([]);
});
