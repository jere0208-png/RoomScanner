/**
 * LES SIGLES DE L'APPAREILLAGE, SUR LE PLAN — refusé par le superviseur design
 * (2/01/2027) : au mur de la cuisine d'exemple, « ×3 », « FO » et « ×3 »
 * s'écrivaient l'un sur l'autre, sous trois symboles empilés. Ici : le plan
 * électrique de chaque logement prêt, puis trois appareils serrés au mur à
 * toutes les distances ; aucun sigle ne touche un autre mot ni un symbole.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { buildScanPdf } from '../src/export/pdf';
import { appartementExemple, type PlanPret } from '../src/data/exemple';
import { logementPret } from '../src/data/logements';
import { stackRanks } from '../src/geometry/electrical';
import { ceQuiBarre, feuillesDuPdf } from '../tools/epreuves/pagePdf';

/** L'encre de l'appareillage (`ENCRE_ELEC`), arrondie au centième comme le PDF l'écrit. */
const ROUGE = '#CC2138';
const planElec = (p: PlanPret) =>
  feuillesDuPdf(buildScanPdf({
    name: 'Essai', ...p, modeElec: true, roomNames: Object.fromEntries(p.rooms.map((r) => [r.id, r.name])),
  } as never, false, { metre: false, showObjects: true, measures2D: true } as never))[0];

const fautes = (p: PlanPret) => {
  const f = planElec(p);
  const sigles = f.mots.filter((m) => m.encre === ROUGE && m.gras && m.corps >= 6 && m.corps < 8);
  return {
    sigles: sigles.map((m) => m.mot),
    mal: sigles.flatMap((m) => {
      const { traits, mots } = ceQuiBarre(f, m, 0.2);
      return [
        ...mots.map((o) => `« ${m.mot} » sur « ${o.mot} »`),
        ...traits.filter((t) => t.encre === ROUGE && !t.tirets).map((t) => `« ${m.mot} » barré par un symbole (${t.w})`),
      ];
    }),
  };
};

it.each([['exemple', appartementExemple()], ...(['studio', 't2', 't3'] as const).map((c) => [c, logementPret(c)] as const)] as [string, PlanPret][])('%s', (_, p) => {
  const { sigles, mal } = fautes(p);
  expect(sigles.length).toBeGreaterThan(3);
  expect(mal).toEqual([]);
});

it('trois appareils serrés au même mur, de 0 à 45 cm l’un de l’autre, sur chaque côté', () => {
  const ex = appartementExemple();
  const pose = { ...ex.fixtures!.find((f) => f.wallId === 'nord')!, commands: undefined, group: undefined, usage: undefined };
  const mal: string[] = [];
  for (const wallId of ['nord', 'sud', 'est', 'ouest']) for (let cm = 0; cm <= 45; cm += 5) {
    const trois = ([['a', 'prise3'], ['b', 'prise20'], ['c', 'prise3']] as const).map(([id, kind], i) => ({
      ...pose, id, kind, wallId, side: ex.fixtures!.find((f) => f.wallId === wallId)?.side ?? pose.side, along: 1.2 + (i * cm) / 100, height: 0.3 + i * 0.4, ...(kind === 'prise20' ? { usage: 'FO' } : {}),
    }));
    const { sigles, mal: m } = fautes({ ...ex, fixtures: trois } as never);
    mal.push(...m.map((x) => `${wallId}, ${cm} cm : ${x}`));
    // Le dernier est celui de la légende.
    if (sigles.join(' ') !== '×3 FO ×3 ×3') mal.push(`${wallId}, ${cm} cm : il ne reste que « ${sigles.join(' ')} »`);
  }
  expect(mal).toEqual([]);
});

it('deux symboles au même rang ne sont jamais plus proches qu’une largeur de symbole', () => {
  for (let pas = 0; pas <= 0.3; pas += 0.01) {
    const items = Array.from({ length: 6 }, (_, i) => ({ id: `${i}`, wallId: 'm', side: 1 as const, x: 1 + i * pas }));
    const rangs = stackRanks(items, 0.2);
    for (const a of items) for (const b of items) {
      if (a.id < b.id && rangs.get(a.id) === rangs.get(b.id)) expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(0.2 - 1e-5);
    }
  }
});
