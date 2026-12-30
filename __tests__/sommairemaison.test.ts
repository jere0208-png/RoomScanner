/**
 * LES MURS DE FACE D'UNE MAISON À ÉTAGE, AU MÊME CHAPITRE — tour 5, relecture
 * des documents : exportée depuis le rez-de-chaussée, la maison rangeait ceux
 * de l'étage sous « Le logement » et ceux du bas sous « L'électricité », sans
 * dire de quel niveau ils étaient.
 */
import { buildScanPdf } from '../src/export/pdf';
import { detectRooms, splitAtJunctions, type WallSeg } from '../src/geometry/floorplan';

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
const mur = (id: string, ax: number, az: number, bx: number, bz: number, plus: Partial<WallSeg> = {}): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, ...plus,
});

describe('le sommaire d’une maison à étage', () => {
  const boite = (l: string, L: number, H: number, niveau: number) =>
    [mur(`${l}1`, 0, 0, L, 0), mur(`${l}2`, L, 0, L, H), mur(`${l}3`, L, H, 0, H), mur(`${l}4`, 0, H, 0, 0)].map((w) => ({ ...w, niveau }));
  const niveau = (nom: string, l: string, k: number, courant: boolean) => {
    const walls = boite(l, 6 - k, 5 - k, k);
    // Le même nom aux deux niveaux : sans le niveau, on ne sait pas laquelle.
    const rooms = detectRooms(walls).map((r) => ({ id: `${l}p`, wallIds: r.wallIds, niveau: k }));
    return { nom, courant, scan: { walls, openings: [], objects: [], rooms, roomNames: { [`${l}p`]: 'Chambre' }, fixtures: [] } };
  };
  const sommaire = (courant: number, elec = true, schemas = elec) => {
    const niveaux = [niveau('Rez-de-chaussée', 'a', 0, courant === 0), niveau('1er étage', 'b', 1, courant === 1)];
    const opts = {
      garde: true, metre: true, elevations: true, toutesElevations: true, niveaux,
      schemas: schemas
        ? { rows: [{ id: 'c1', mark: 'C1', label: 'Prises' }], differentials: [], multi: [], marks: new Map(), maison: { nom: 'Maison', ceiling: [], fixtures: [] } }
        : null,
    };
    const page = pagesDe(buildScanPdf({ name: 'Maison', ...niveaux[courant].scan, modeElec: elec } as never, false, opts as never))[0];
    const tous = mots(page).map((m) => m.mot);
    return tous.slice(tous.indexOf('Contenu du dossier') + 1, tous.indexOf('PROJET'));
  };

  it.each([0, 1])('range tous les murs de face au même chapitre, exportée depuis le niveau %i', (courant) => {
    const s = sommaire(courant);
    const elec = s.indexOf('L’ÉLECTRICITÉ');
    expect(elec).toBeGreaterThan(0);
    const faces = s.map((t, i) => (t.startsWith('Élévations') ? i : -1)).filter((i) => i >= 0);
    expect(faces.length).toBeGreaterThan(0);
    for (const i of faces) expect(i).toBeGreaterThan(elec);
    // Le schéma de la maison ouvre le chapitre, comme sur un seul niveau.
    expect(s[elec + 1]).toBe('Schéma unifilaire');
  });

  it('et dit de quel niveau ils sont', () => {
    const s = sommaire(0);
    expect(s).toContain('Élévations — Rez-de-chaussée');
    expect(s).toContain('Élévations — 1er étage');
    expect(s.indexOf('Élévations — Rez-de-chaussée')).toBeLessThan(s.indexOf('Élévations — 1er étage'));
  });

  it('sans électricité, tout reste au logement, chaque niveau à la suite', () => {
    const s = sommaire(0, false);
    expect(s).not.toContain('L’ÉLECTRICITÉ');
    expect(s).toContain('Élévations — Rez-de-chaussée');
  });

  it('quatre niveaux : la liste reste sous les cases, et rien n’y manque', () => {
    const etage = (k: number) => {
      const m = (id: string, ax: number, az: number, bx: number, bz: number) => mur(`${id}${k}`, ax, az, bx, bz, { niveau: k });
      const walls = splitAtJunctions([
        m('n', 0, 0, 16, 0), m('e', 16, 0, 16, 8), m('s', 16, 8, 0, 8), m('o', 0, 8, 0, 0),
        m('m', 0, 4, 16, 4), m('a', 4, 0, 4, 8), m('b', 8, 0, 8, 8), m('c', 12, 0, 12, 8),
      ]);
      const rooms = detectRooms(walls).map((r, i) => ({ id: `r${k}${i}`, wallIds: r.wallIds, niveau: k }));
      const roomNames = Object.fromEntries(rooms.map((r, i) => [r.id, `Chambre ${k}${i}`]));
      return { nom: ['Rez-de-chaussée', '1er étage', '2e étage', 'Combles'][k], courant: k === 0, scan: { walls, openings: [], objects: [], rooms, roomNames, fixtures: [] } };
    };
    const niveaux = [0, 1, 2, 3].map(etage);
    const page = pagesDe(
      buildScanPdf({ name: 'Grande maison', ...niveaux[0].scan, modeElec: true } as never, true, {
        garde: true, metre: true, elevations: true, toutesElevations: true, niveaux,
        schemas: { rows: [{ id: 'c1', mark: 'C1', label: 'Prises' }], differentials: [], multi: [], marks: new Map(), maison: { nom: 'Maison', ceiling: [], fixtures: [] } },
      } as never),
    )[0];
    const haut = (mot: string) => +page.match(new RegExp(`1 0 0 1 [\\d.]+ ([\\d.]+) Tm[^\\n]*\\(${mot}`))![1];
    // La case fait 46 pt, son intitulé est à 16 pt de son bord haut.
    expect(haut('Contenu du dossier') + 14).toBeLessThan(haut('SURFACE AU SOL') - 30);
    for (const k of [0, 1, 2, 3]) expect(page).toContain(`Chambre ${k}2 : `);
  });
});
