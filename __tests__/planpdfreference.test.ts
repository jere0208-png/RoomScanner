/**
 * LE PLAN DU DOSSIER D'APRÈS LES IMAGES DE RÉFÉRENCE DU PATRON (30/12/2026) :
 * trois rangs de cotes, les dimensions sous le nom, une teinte par pièce.
 */
import { buildScanPdf } from '../src/export/pdf';
import { pastelDeLaPiece } from '../src/ui/teintesDesPieces';

const mur = (id: string, ax: number, az: number, bx: number, bz: number) =>
  ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as never;
const DEUX = {
  walls: [mur('n1', 0, 0, 3.2, 0), mur('n2', 3.2, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s2', 5, 4, 3.2, 4), mur('s1', 3.2, 4, 0, 4), mur('o', 0, 4, 0, 0), mur('r', 3.2, 0, 3.2, 4)],
  rooms: [
    { id: 'a', name: 'Chambre', wallIds: ['n1', 'r', 's1', 'o'] },
    { id: 'b', name: 'Cuisine', wallIds: ['n2', 'e', 's2', 'r'] },
  ],
};
const flux = (murs: unknown[], rooms: unknown[], particulier: boolean) =>
  Buffer.from(
    buildScanPdf({ name: 'Essai', walls: murs, openings: [], objects: [], rooms, particulier, modeElec: !particulier } as never, false, { metre: false }),
  ).toString('latin1');
const pdfRgb = (hex: string) => [1, 3, 5].map((i) => String(Number((parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(2)))).join(' ');

it('écrit la largeur et la profondeur hors tout', () => {
  const t = flux(DEUX.walls, DEUX.rooms, true);
  // En gras : ce sont les seules cotes à l'être.
  const totaux = [...t.matchAll(/BT \/F2 9 Tf .*\((\d+,\d\d) m\) Tj/g)].map((m) => Number(m[1].replace(',', '.')));
  // D'un bord à l'autre des façades : plus que l'axe à axe.
  expect(totaux).toHaveLength(2);
  expect(totaux[0]).toBeGreaterThan(5);
  expect(totaux[0]).toBeLessThan(5.6);
  expect(totaux[1]).toBeGreaterThan(4);
  expect(totaux[1]).toBeLessThan(4.6);
});

it('ne répète rien pour une pièce seule', () => {
  const seule = [mur('n', 0, 0, 4, 0), mur('e', 4, 0, 4, 3), mur('s', 4, 3, 0, 3), mur('o', 0, 3, 0, 0)];
  const t = flux(seule, [{ id: 'a', name: 'Chambre', wallIds: ['n', 'e', 's', 'o'] }], true);
  expect((t.match(/\(\d+,\d\d m\) Tj/g) ?? []).length).toBe(4);
});

it('donne les dimensions de chaque pièce', () => {
  expect(flux(DEUX.walls, DEUX.rooms, true)).toMatch(/\(\d,\d\d . \d,\d\d m\) Tj/);
});

// Le dossier de chantier aussi, depuis la demande du patron du 02/01/2027.
it('teinte les pièces, chez un particulier comme au dossier de chantier', () => {
  for (const nom of ['Chambre', 'Cuisine']) {
    const teinte = pdfRgb(pastelDeLaPiece(nom, null));
    expect(flux(DEUX.walls, DEUX.rooms, true)).toContain(teinte);
    expect(flux(DEUX.walls, DEUX.rooms, false)).toContain(teinte);
  }
});
