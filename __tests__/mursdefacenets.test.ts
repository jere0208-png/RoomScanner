/**
 * SUR UN MUR DE FACE, AUCUN TEXTE N'EST BARRÉ — « Plante verte h 140 cm »
 * s'écrivait sous deux appareils pâles, ceux de l'autre face du mur : ils
 * n'étaient dans aucun compte de places. L'épreuve relit la feuille comme elle
 * se peint (tous ses traits, symboles et cotes), sur les deux faces de chaque
 * mur, puis avec chaque appareil du catalogue promené le long de chaque mur.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { buildScanPdf } from '../src/export/pdf';
import { appartementExemple, type PlanPret } from '../src/data/exemple';
import { logementPret } from '../src/data/logements';
import { FIXTURES, type Fixture, type FixtureKind } from '../src/geometry/electrical';
import { segLength, type WallSeg } from '../src/geometry/floorplan';
import { ceQuiBarre, estCache, feuillesDuPdf, type FeuillePdf } from '../tools/epreuves/pagePdf';

const scan = (p: PlanPret) => ({ name: 'Essai', ...p, modeElec: true, roomNames: Object.fromEntries(p.rooms.map((r) => [r.id, r.name])) });
const OPTIONS = { elevations: true, toutesElevations: true, showObjects: true, metre: false };
const faces = (p: PlanPret, options: object = {}): FeuillePdf[] =>
  feuillesDuPdf(buildScanPdf(scan(p) as never, false, { ...OPTIONS, ...options } as never)).filter((f) => f.mots.some((m) => /^Élévation/.test(m.mot)));
const fautes = (f: FeuillePdf) =>
  f.mots.flatMap((m) => {
    const b = ceQuiBarre(f, m);
    const quoi = [...new Set(b.traits.map((t) => t.encre)), ...b.mots.map((o) => o.mot), ...(estCache(f, m) ? ['caché'] : [])];
    return quoi.length > 0 ? [`« ${m.mot} » : ${quoi.join(', ')}`] : [];
  });

const LOGEMENTS: [string, () => PlanPret][] = [
  ['exemple', appartementExemple],
  ['studio', () => logementPret('studio')],
  ['t2', () => logementPret('t2')],
  ['t3', () => logementPret('t3')],
];

it.each(LOGEMENTS)('chaque face de chaque mur : %s', (_, plan) => {
  const f = faces(plan());
  expect(f.length).toBeGreaterThan(2);
  expect(f.flatMap(fautes)).toEqual([]);
  // Aucun meuble ne perd son nom pour autant : les mêmes que sans appareil.
  const noms = (x: FeuillePdf[]) => x.flatMap((g) => g.mots).filter((m) => /h \d+ cm$/.test(m.mot)).length;
  expect(noms(f)).toBeGreaterThanOrEqual(noms(faces({ ...plan(), fixtures: [] })));
});

it('un logement à deux niveaux, chacun à son tour', () => {
  const [bas, haut] = [logementPret('t3'), logementPret('studio')];
  for (const courant of [0, 1]) {
    const niveaux = [bas, haut].map((p, i) => ({ nom: i ? '1er étage' : 'Rez-de-chaussée', scan: scan(p), courant: i === courant }));
    const f = faces(courant ? haut : bas, { niveaux });
    expect(f.length).toBeGreaterThan(2);
    expect(f.flatMap(fautes)).toEqual([]);
  }
});

/** Un appareil ne se pose ni dans une porte, ni dans une vitre : l'app le refuse. */
const dansUneBaie = (w: WallSeg, baies: WallSeg[], along: number, h: number) => {
  const l = segLength(w);
  const [ux, uz] = [(w.b.x - w.a.x) / l, (w.b.z - w.a.z) / l];
  return baies.some((b) => {
    const [s, t] = [b.a, b.b].map((p) => ({ long: (p.x - w.a.x) * ux + (p.z - w.a.z) * uz, loin: Math.abs((p.z - w.a.z) * ux - (p.x - w.a.x) * uz) }));
    return (
      s.loin < 0.1 && t.loin < 0.1 && along > Math.min(s.long, t.long) - 0.08 && along < Math.max(s.long, t.long) + 0.08 &&
      Math.abs(h - b.yCenter) < b.height / 2 + 0.05
    );
  });
};

it('chaque sorte d’appareil, promenée le long de chaque mur, des deux côtés', () => {
  const sortes = Object.keys(FIXTURES) as FixtureKind[];
  const vues = new Set<string>();
  const trouve: string[] = [];
  for (const [nom, plan] of LOGEMENTS.filter(([n]) => n !== 't2')) {
    for (let tour = 0; tour < 12; tour++) {
      const p = plan();
      let i = tour * 3;
      const fixtures = p.walls.flatMap((w) => {
        const ici: Fixture[] = [];
        for (let along = 0.1 + tour * 0.09; along < segLength(w) - 0.1; along += 1.1) {
          const kind = sortes[i++ % sortes.length];
          const height = FIXTURES[kind].std;
          if (dansUneBaie(w, p.openings, along, height)) continue;
          vues.add(kind);
          ici.push({ id: `${w.id}-${along}`, kind, wallId: w.id, along, height, side: i % 3 ? -1 : 1 });
        }
        return ici;
      });
      trouve.push(...faces({ ...p, fixtures }).flatMap(fautes).map((x) => `${nom} ${tour} ${x}`));
    }
  }
  expect(vues.size).toBe(sortes.length);
  expect(trouve).toEqual([]);
});
