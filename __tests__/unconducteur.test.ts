/**
 * « 1 CONDUCTEUR », AU SINGULIER — testeur « documents » du tour 1 : la gaine
 * d'un départ sans fil compté s'annonçait « jusqu'à 1 conducteurs par gaine ».
 */
import { buyingList, type PullRow } from '../src/geometry/conduits';

const depart = (fils: number): PullRow => ({
  circuitId: 'c1',
  label: 'Départ',
  section: 1.5,
  nature: 'eclairage',
  brins: [],
  fils,
  conduit: 16,
  troncons: [{ id: 't', conduit: 9, cable: 10, role: 'autre' }],
  runs: 1,
  conduitLength: 9,
  cableLength: 10,
  approx: false,
  protection: '16 A',
});

const note = (n: number) => buyingList([depart(n)], []).find((r) => r.code === 'icta-16')?.note;

it('un conducteur, trois conducteurs', () => {
  expect(note(1)).toContain("jusqu'à 1 conducteur par gaine");
  expect(note(3)).toContain("jusqu'à 3 conducteurs par gaine");
});
