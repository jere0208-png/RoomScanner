/**
 * LES TABLEAUX CHIFFRÉS DISENT LA MÊME CHOSE PARTOUT — relecture
 * « tableaux chiffrés » du PDF :
 *   — un seul coffret : le devis en commandait deux rangées, la liste du
 *     matériel en dessinait trois, la feuille du tableau en annonçait quatre
 *     (le devis a été retiré depuis) ;
 *   — le bordereau additionne les mêmes mètres que le tirage.
 */
import type { Circuit, Differential } from '../src/geometry/nfc15100';
import { coffretDuPlan, planDifferentials } from '../src/geometry/nfc15100';
import { remplirLeCoffret, tailleDuCoffret } from '../src/geometry/coffret';
import { tableauDepuisLePlan } from '../src/geometry/tableauFini';
import { boardRows } from '../src/export/pdf';
import { buyingList, type PullRow } from '../src/geometry/conduits';
import type { Wire } from '../src/geometry/schema';

const circuit = (id: string, label: string, nature: Circuit['nature'], breaker: number | null): Circuit =>
  ({ id, label, nature, points: 2, section: 2.5, breaker, rooms: ['Séjour'], fixtureIds: [] }) as unknown as Circuit;

describe('un seul coffret, partout le même', () => {
  const circuits = [
    circuit('c1', 'Four', 'specialise', 20),
    circuit('c2', 'Lave-vaisselle', 'specialise', 20),
    circuit('c3', 'Lave-linge', 'specialise', 20),
    circuit('c4', 'Cuisson', 'cuisson', 32),
    circuit('c5', 'Prises cuisine 1', 'prises', 20),
    circuit('c6', 'Prises 2', 'prises', 20),
    circuit('c7', 'Prises 1', 'prises', 20),
    circuit('c8', 'Éclairage 1', 'eclairage', 16),
    circuit('c9', 'Courants faibles', 'vdi', null),
  ];
  const diffs: Differential[] = planDifferentials(circuits, 45);

  it('chaque différentiel ouvre sa rangée, la réserve de 20 % tient', () => {
    expect(remplirLeCoffret([6, 4, 4])).toEqual([6, 4, 4]);
    expect(tailleDuCoffret([6, 4, 4])).toEqual({ rangees: 3, modules: 14 });
    // Un différentiel et onze disjoncteurs : la rangée déborde.
    expect(remplirLeCoffret([15])).toEqual([13, 2]);
    // Treize modules sur une rangée de treize : pas de réserve, une de plus.
    expect(tailleDuCoffret([13]).rangees).toBe(2);
    // Les contacteurs prennent la place libre avant d'ouvrir une rangée.
    expect(remplirLeCoffret([12], 3)).toEqual([13, 2]);
    // Cinq rangées pleines ne tiennent pas dans quatre (tour 8) : la liste commande deux coffrets.
    expect(tailleDuCoffret([13, 13, 13, 13, 13]).rangees).toBe(7);
  });

  it('le dessin de la liste, la feuille du tableau et la règle disent le même nombre de rangées', () => {
    const rangees = coffretDuPlan(circuits, diffs).rangees;
    expect(rangees).toBeGreaterThan(0);
    expect(boardRows({ circuits, differentials: diffs } as never)).toHaveLength(rangees);
    expect(tableauDepuisLePlan(circuits, diffs).rangees).toBe(rangees);
  });

  it('les contacteurs ont leur module au dessin, à la même règle', () => {
    const organes = [{ code: 'contacteur-jn' as const, label: 'Contacteur jour/nuit 20 A', spec: '', quantity: 2, marque: 'HC' }];
    const rows = boardRows({ circuits, differentials: diffs } as never, organes);
    expect(rows.flatMap((r) => r.modules).filter((m) => m.marque === 'HC')).toHaveLength(2);
    expect(rows).toHaveLength(coffretDuPlan(circuits, diffs, organes).rangees);
  });
});

describe('le bordereau additionne les mêmes mètres que le tirage', () => {
  const brins = (section: number): Wire[] => [
    { role: 'phase', color: '#B8352A', label: 'Phase', section },
    { role: 'neutre', color: '#2E6FD6', label: 'Neutre', section },
    { role: 'terre', color: '#5A9E31', label: 'Terre', section },
  ];
  const ligneDeTirage = (id: string, cable: number): PullRow => ({
    circuitId: id,
    label: id,
    section: 2.5,
    nature: 'specialise' as const,
    brins: brins(2.5),
    fils: 3,
    conduit: 20,
    troncons: [{ id: `${id}-t`, conduit: cable, cable, role: 'autre' as const }],
    runs: 1,
    conduitLength: Math.ceil(cable),
    cableLength: Math.ceil(cable),
    approx: false,
    protection: '20 A',
  });

  it('chaque circuit arrondi au mètre supérieur, puis additionné', () => {
    const rows = [ligneDeTirage('a', 9.4), ligneDeTirage('b', 10.3), ligneDeTirage('c', 6.2)];
    const phase = buyingList(rows, [], []).find((l) => l.code === 'fil-2.5-phase')!;
    // Le tirage imprime 10 + 11 + 7 = 28 m ; la note dit 28 m, pas 26.
    expect(phase.note).toMatch(/^28 m de parcours/);
  });

  it('un départ trop long dit sa longueur, au décimètre supérieur', () => {
    const six: PullRow = { ...ligneDeTirage('cuisson', 10.04), section: 6, brins: brins(6), conduit: 25 };
    const phase = buyingList([six], [], []).find((l) => l.code === 'fil-6-phase')!;
    expect(phase.note).toContain('départ de 10,1 m, plus long que la couronne de 10 m');
  });
});
