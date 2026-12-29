/**
 * LE NOM DU LOGEMENT S'IMPRIME EN ENTIER.
 *
 * Sur la page de garde, un nom de logement un peu long se coupait en plein milieu,
 * alors que la feuille avait la place d'une deuxième ligne.
 */
import { buildScanPdf } from '../src/export/pdf';
import { detectRooms, type WallSeg } from '../src/geometry/floorplan';

const latin1 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return s;
};
interface Mot {
  corps: number;
  x: number;
  y: number;
  mot: string;
}
/** Les mots de la première feuille : leur corps, leur place, leur texte. */
const premiereFeuille = (pdf: Uint8Array): Mot[] => {
  const page = latin1(pdf).split('stream\n')[1];
  return [...page.matchAll(/BT [^()]*?\/F\d+ ([\d.]+) Tf ([^()]*?)([-\d.]+) ([-\d.]+) T[dm] \(((?:[^()\\]|\\.)*)\) Tj/g)].map((m) => ({
    corps: +m[1],
    x: +m[3],
    y: +m[4],
    mot: m[5].replace(/\\([()\\])/g, '$1'),
  }));
};
/** Les lignes d'un bloc, recollées : « a b » même si « b » est passé à la ligne. */
const recolle = (mots: Mot[]) => mots.map((m) => m.mot).join(' ');

describe('sur la page de garde', () => {
  let n = 0;
  const mur = (ax: number, az: number, bx: number, bz: number): WallSeg => ({
    id: `m${n++}`,
    type: 'wall',
    a: { x: ax, z: az },
    b: { x: bx, z: bz },
    height: 2.5,
    yCenter: 1.25,
  });
  const walls = [mur(0, 0, 5, 0), mur(5, 0, 5, 4), mur(5, 4, 0, 4), mur(0, 4, 0, 0)];
  const rooms = detectRooms(walls).map((r, i) => ({ id: `r${i + 1}`, wallIds: r.wallIds }));
  const gardeDe = (name: string) =>
    premiereFeuille(
      buildScanPdf({ name, walls, openings: [], objects: [], rooms, roomNames: { r1: 'Séjour' } } as never, false, { garde: true } as never),
    );

  it('un nom long passe à la ligne, entier', () => {
    const nom = 'Maison de campagne des Tilleuls à Saint-Aubin-sur-Loire';
    const titre = gardeDe(nom).filter((m) => m.corps >= 19 && m.corps <= 26);
    expect(titre).toHaveLength(2);
    expect(recolle(titre)).toBe(nom);
    expect(titre[0].y - titre[1].y).toBeGreaterThan(titre[0].corps);
  });

  it('le plus long nom permis, tout en capitales larges, tient encore', () => {
    const nom = 'MAISON COMMUNALE WAGRAM MAMMOUTH DOMAINE WAMMES MAGNUM MMAWM';
    expect(nom).toHaveLength(60);
    const titre = gardeDe(nom).filter((m) => m.corps >= 15 && m.corps <= 26 && nom.includes(m.mot));
    expect(recolle(titre)).toBe(nom);
  });

  it('un nom court garde sa ligne et sa taille', () => {
    const titre = gardeDe('Appartement Martin').filter((m) => m.mot === 'Appartement Martin' && m.corps === 26);
    expect(titre).toHaveLength(1);
  });
});
