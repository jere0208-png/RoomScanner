/**
 * « CONDUITS ET CONDUCTEURS (SUITE) » SANS UNE LIGNE DESSOUS — tour 5,
 * relecture des documents : la page tournait pour loger un rayon neuf, et
 * rappelait en haut celui qu'on venait de finir.
 */
import { buildMaterialPdf } from '../src/export/pdf';

const latin1 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return s;
};
const pagesDe = (b: Uint8Array) => latin1(b).split('stream\n').slice(1).filter((p) => p.includes(' Tj'));
const mots = (page: string) =>
  [...page.matchAll(/BT \/(F\d) ([\d.]+) Tf .*?\(((?:\\.|[^\\)])*)\) Tj/g)].map((m) => ({
    gras: m[1] === 'F2',
    corps: +m[2],
    // Les traits longs et les apostrophes, rendus à leur signe.
    mot: m[3].replace(/\x97/g, '—').replace(/\x92/g, '’').replace(/\\([()])/g, '$1'),
  }));

describe('la liste du matériel', () => {
  /** « Quantités à prévoir » : `n` articles d'un rayon, puis un second rayon. */
  const liste = (n: number) => {
    const article = (family: string, i: number) => ({ code: `${family}${i}`, family, label: `Article ${i}`, spec: '', note: '', quantity: 1, unit: 'u' });
    const buy = [...Array.from({ length: n }, (_, i) => article('Conduits', i)), ...Array.from({ length: 4 }, (_, i) => article('Finition', i))];
    return pagesDe(
      buildMaterialPdf('Essai', { rooms: [], circuits: [], board: [], differentials: [], issues: [] } as never, { pull: [], buy } as never),
    ).map(mots);
  };
  const bandeau = (m?: { gras: boolean; corps: number; mot: string }) => !!m && m.gras && m.corps === 7.5 && m.mot === m.mot.toUpperCase();

  it('n’ouvre jamais une page sur un rayon « (suite) » sans une ligne', () => {
    let suites = 0;
    for (let n = 15; n <= 60; n++) {
      for (const page of liste(n)) {
        page.forEach((m, i) => {
          if (!bandeau(m)) return;
          if (m.mot.includes('(SUITE)')) suites++;
          expect({ n, rayon: m.mot, vide: bandeau(page[i + 1]) }).toEqual({ n, rayon: m.mot, vide: false });
        });
      }
    }
    // Le rappel existe toujours : un rayon coupé par la page se rappelle en haut.
    expect(suites).toBeGreaterThan(10);
  });
});
