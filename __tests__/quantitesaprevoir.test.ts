/**
 * « QUANTITÉS À PRÉVOIR », PAS « À COMMANDER » (choix 86) : l'app compte, elle ne dit
 * pas d'acheter. Le titre, et son rappel en haut de chaque page qui suit.
 */
import { buildMaterialPdf } from '../src/export/pdf';

const texte = (octets: Uint8Array) => Buffer.from(octets).toString('latin1');
const pdf = (n: number) =>
  texte(buildMaterialPdf('Essai', { rooms: [], circuits: [], board: [], differentials: [], issues: [] } as never, {
    pull: [],
    buy: Array.from({ length: n }, (_, i) => ({ code: `c${i}`, family: 'Conduits', label: `Article ${i}`, spec: '', note: '', quantity: 1, unit: 'u' })),
  } as never));
const titres = (t: string) => [...t.matchAll(/\(((?:\\.|[^\\)])*)\) Tj/g)].map((m) => m[1]).filter((m) => /pr.voir|commander/i.test(m));

it.each([[3, 1], [60, 2], [140, 4]])('%s articles', (n, pages) => {
  const t = titres(pdf(n));
  expect(t.length).toBeGreaterThanOrEqual(pages);
  expect(t[0]).toMatch(/^Quantit.s . pr.voir$/);
  for (const m of t.slice(1)) expect(m).toMatch(/^Quantit.s . pr.voir.*suite/i);
  expect(pdf(n)).not.toMatch(/commander/i);
});
