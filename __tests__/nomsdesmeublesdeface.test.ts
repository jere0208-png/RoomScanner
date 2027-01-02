/**
 * VU DE FACE, CHAQUE MEUBLE DIT SON NOM, AVEC DE L'AIR AUTOUR — superviseur, 02/01/2027 :
 * dans le PDF du T3, le chevet ne disait que « h 55 cm », et « Lave-linge » touchait le
 * bord du meuble vasque posé devant lui. Chaque mur de chaque logement tout prêt.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { appartementExemple, type PlanPret } from '../src/data/exemple';
import { logementPret } from '../src/data/logements';
import { buildScanPdf } from '../src/export/pdf';
import { ceQuiBarre, feuillesDuPdf, type FeuillePdf } from '../tools/epreuves/pagePdf';

const faces = (p: PlanPret, modeElec: boolean): FeuillePdf[] =>
  feuillesDuPdf(buildScanPdf({ name: 'Essai', ...p, modeElec, roomNames: Object.fromEntries(p.rooms.map((r) => [r.id, r.name])) } as never, false, { elevations: true, toutesElevations: true, showObjects: true, metre: false } as never))
    .filter((f) => f.mots.some((m) => /^Élévation/.test(m.mot)));

const LOGEMENTS: [string, PlanPret][] = [['exemple', appartementExemple()], ...(['studio', 't2', 't3'] as const).map((c) => [c, logementPret(c)] as [string, PlanPret])];

describe.each(LOGEMENTS)('%s', (_n, p) => {
  it.each([true, false])('électricité : %s', (elec) => {
    const fautes: string[] = [];
    let vus = 0;
    for (const f of faces(p, elec)) {
      const mots = f.mots.filter((m) => m.encre === f.mots.find((x) => /h \d+ cm$/.test(x.mot))?.encre);
      for (const m of mots) {
        if (!/h \d+ cm$/.test(m.mot)) continue;
        vus++;
        // « h 55 cm » seul : aucun mot du même nom juste au-dessus, ou à côté s'il est debout.
        if (/^h \d+ cm$/.test(m.mot) && !mots.some((o) => o !== m && o.debout === m.debout && /^(?!h \d)\p{L}{2}/u.test(o.mot) && (m.debout ? Math.abs(o.x0 - m.x0) < 11 && o.y0 < m.y1 && o.y1 > m.y0 : Math.abs(o.y0 - m.y0) < 11 && o.x0 < m.x1 && o.x1 > m.x0))) fautes.push(`« ${m.mot} » sans nom`);
      }
      // Un point et demi d'air entre un nom de meuble et tout trait vertical.
      for (const m of mots.filter((x) => x.corps <= 7 && !x.debout && /^(?!h \d)\p{L}{2}/u.test(x.mot) && mots.some((o) => /^h \d+ cm$/.test(o.mot) && Math.abs(o.x0 + o.x1 - x.x0 - x.x1) < 2 && Math.abs(o.y0 - x.y0) < 30))) {
        const large = { ...m, x0: m.x0 - 1.8, x1: m.x1 + 1.8 };
        if (ceQuiBarre(f, large).traits.some((t) => t.pts.every((q) => Math.abs(q.x - t.pts[0].x) < 0.1 || t.pts.length > 2) && !t.tirets)) fautes.push(`« ${m.mot} » touche un trait`);
      }
    }
    expect(vus).toBeGreaterThan(3);
    expect(fautes).toEqual([]);
  });
});

it('sur le plan du T3, la cote du WC ne mord pas l’arc de sa porte', () => {
  const p = logementPret('t3');
  const plan = feuillesDuPdf(buildScanPdf({ name: 'Essai', ...p, modeElec: true, roomNames: Object.fromEntries(p.rooms.map((r) => [r.id, r.name])) } as never, false, { ceiling: p.ceiling, metre: true, measures2D: true, surfaces: true } as never))[0];
  const cote = plan.mots.filter((m) => /^1,06( m)?$/.test(m.mot));
  expect(cote).toHaveLength(1);
  expect(ceQuiBarre(plan, cote[0]).traits).toEqual([]);
});
