/**
 * DEUX « CHAMBRE », DEUX ÉTAGES — la liste du matériel couvre toute la maison :
 * sans l'étage à côté du nom, on ne savait plus dans laquelle poser quoi.
 */
import { buildMaterialPdf } from '../src/export/pdf';
import type { MaterialList } from '../src/geometry/nfc15100';

const liste = (niveaux: (string | undefined)[]): MaterialList =>
  ({
    rooms: niveaux.map((niveau, i) => ({
      id: `r${i}`,
      room: 'Chambre',
      use: 'Chambre',
      area: 12,
      niveau,
      rows: [{ label: 'Prise 16 A', quantity: 3 }],
    })),
    circuits: [],
    differentials: [],
    board: [],
    issues: [],
    total: [],
  }) as unknown as MaterialList;

const texte = (l: MaterialList) => Buffer.from(buildMaterialPdf('Maison', l)).toString('latin1');

describe('la liste du matériel', () => {
  it("dit l'étage de chaque pièce quand la maison en a plusieurs", () => {
    const pdf = texte(liste(['Rez-de-chaussée', '1er étage']));
    expect(pdf).toMatch(/\(Rez-de-chauss.e \S+ 12,0/);
    expect(pdf).toMatch(/\(1er .tage \S+ 12,0/);
  });
  it("n'en dit rien sur un seul niveau", () => {
    expect(texte(liste([undefined]))).toMatch(/\(12,0/);
  });
});
