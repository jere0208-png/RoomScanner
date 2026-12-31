/**
 * CE QUI MANQUAIT ENCORE AUX EXPORTS — suite de `exportsvus` :
 *
 *   — le schéma unifilaire s'arrêtait sur « 20 départs de plus », et taisait
 *     un différentiel sans départ ;
 *   — un étage sans tableau n'avait pas son plan des gaines ;
 */
import { resumeDuDossier } from '../src/components/ApercuDuDossier';
import { buildScanPdf, sommaireDuDossier } from '../src/export/pdf';
import type { WallSeg } from '../src/geometry/floorplan';

const mur = (id: string, ax: number, az: number, bx: number, bz: number, o: Partial<WallSeg> = {}): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, ...o,
});
/** `n` pièces sur `cols` colonnes, 3 × 3 m, cloisons partagées. */
const grille = (n: number, cols: number) => {
  const walls = new Map<string, WallSeg>();
  const rooms = Array.from({ length: n }, (_, i) => {
    const [c, l] = [i % cols, Math.floor(i / cols)];
    const [x, z] = [c * 3, l * 3];
    const ids = [`h${c}-${l}`, `v${c + 1}-${l}`, `h${c}-${l + 1}`, `v${c}-${l}`];
    walls.set(ids[0], mur(ids[0], x, z, x + 3, z));
    walls.set(ids[1], mur(ids[1], x + 3, z, x + 3, z + 3));
    walls.set(ids[2], mur(ids[2], x, z + 3, x + 3, z + 3));
    walls.set(ids[3], mur(ids[3], x, z, x, z + 3));
    return { id: `r${i}`, name: `Chambre ${i + 1}`, wallIds: ids };
  });
  return { walls: [...walls.values()], rooms, roomNames: Object.fromEntries(rooms.map((r) => [r.id, r.name])) };
};

/** Chaque feuille : ses mots, leur corps et leur place. */
interface Mot { mot: string; corps: number; x: number; y: number }
const feuilles = (o: Uint8Array): Mot[][] =>
  Buffer.from(o)
    .toString('latin1')
    .split('stream\n')
    .filter((_, i) => i % 2 === 1)
    .map((f) =>
      [...f.matchAll(/BT \/F\d ([\d.]+) Tf [\d. ]+ rg ([-\d.]+) [-\d.]+ [-\d.]+ [-\d.]+ ([-\d.]+) ([-\d.]+) Tm \(((?:[^()\\]|\\.)*)\) Tj/g)].map(
        (m) => ({ corps: +m[1], x: +m[3], y: +m[4], mot: m[5] }),
      ),
    );
const dit = (f: Mot[]) => f.map((m) => m.mot).join('|');

describe('le schéma unifilaire', () => {
  const rows = Array.from({ length: 30 }, (_, k) => ({
    mark: `C${k + 1}`, label: `Circuit ${k + 1}`, breaker: 16, section: 2.5, wires: 3, points: '2 points', circuitId: `c${k}`, conduit: 20,
    under: k < 14 ? 'ID1' : 'ID2',
  }));
  const differentials = [1, 2, 3].map((n) => ({ id: `d${n}`, label: `Diff ${n}`, type: 'AC', rating: 40, circuits: [], repere: `ID${n}` }));
  const scan = { name: 'Essai', openings: [], objects: [], fixtures: [], modeElec: true, ...grille(2, 2) };
  const opts = { metre: false, schemas: { rows, differentials, multi: [], marks: new Map() } };
  const pages = feuilles(buildScanPdf(scan as never, false, opts as never)).filter((f) => dit(f).includes('Schéma unifilaire'));

  it('porte tous ses départs, une seule fois, quitte à prendre une feuille de plus', () => {
    expect(pages.length).toBeGreaterThan(1);
    const mots = pages.flat().map((m) => m.mot);
    for (const r of rows) expect(mots.filter((m) => m === r.label)).toHaveLength(1);
    expect(mots.join('|')).not.toContain('de plus');
    // Rien sous le pied de la feuille : la dernière ligne reste au-dessus du cartouche.
    for (const f of pages) for (const m of f) if (/^Circuit/.test(m.mot)) expect(m.y).toBeGreaterThan(100);
  });
  it('nomme un différentiel sans départ', () => {
    const mots = pages.flat().map((m) => m.mot);
    expect(mots).toContain('ID3');
    expect(mots.join('|')).toContain('aucun départ');
  });
  it('et l’aperçu n’annonce toujours qu’un schéma', () => {
    const s = sommaireDuDossier(scan as never, false, opts as never);
    expect(s.filter((f) => f.genre === 'unifilaire')).toHaveLength(pages.length);
    expect(resumeDuDossier(s)).toBe('Plan, schéma');
  });
});

describe('les gaines d’une maison', () => {
  const bas = grille(2, 2);
  const haut = grille(1, 1);
  const monte = haut.walls.map((w) => ({ ...w, id: `e-${w.id}`, yCenter: 3.95 }));
  const etage = { walls: monte, rooms: [{ id: 'e', name: 'Mezzanine', wallIds: monte.map((w) => w.id) }], roomNames: { e: 'Mezzanine' } };
  const pose = { kind: 'plafond' as const, niveau: 2.5, depuis: 1.3, jusqua: 0.25 };
  const prise = (id: string, wallId: string, kind = 'prise') => ({ id, kind, wallId, along: 1, height: 0.25, side: 1 });
  const rows = [1, 2].map((k) => ({ mark: `C${k}`, label: `Circuit ${k}`, breaker: 16, section: 2.5, wires: 3, points: '1 point', circuitId: `c${k}`, conduit: 20, under: 'ID1' }));
  const route = (id: string) => ({ id, path: [{ x: 0.4, z: 0.4 }, { x: 2, z: 2 }], pose });
  const niveau = (g: object, fixtures: object[], id: string) => ({ openings: [], objects: [], ...g, fixtures, routes: [route(id)] });
  const scan = { name: 'Essai', openings: [], objects: [], modeElec: true, ...bas, fixtures: [prise('t', 'h0-0', 'tableau'), prise('p', 'h0-0')] };
  const opts = {
    metre: false,
    schemas: {
      rows, differentials: [{ id: 'd', label: 'Diff', type: 'AC', rating: 40, circuits: [] }], multi: [],
      marks: new Map([['p', 'C1'], ['q', 'C2']]),
      maison: { nom: 'Essai', fixtures: [], ceiling: [], roomNames: {}, deviceNames: new Map() },
    },
    niveaux: [
      { nom: 'Rez-de-chaussée', courant: true, scan: niveau(bas, scan.fixtures, 'p') },
      { nom: '1er étage', scan: niveau(etage, [prise('q', monte[0].id)], 'q') },
    ],
  };
  it('chaque niveau a la sienne, avec ses seuls circuits ; le schéma reste unique', () => {
    const s = sommaireDuDossier(scan as never, false, opts as never).map((f) => f.titre);
    expect(s.filter((t) => t.startsWith('Plan des gaines'))).toEqual(['Plan des gaines — Rez-de-chaussée', 'Plan des gaines — 1er étage']);
    expect(s.filter((t) => t.startsWith('Schéma'))).toHaveLength(1);
    const p = feuilles(buildScanPdf(scan as never, false, opts as never)).map(dit).filter((t) => t.includes('Plan des gaines \x97'));
    expect(p[1]).toContain('Gaine du circuit C2');
    expect(p[1]).not.toContain('Gaine du circuit C1');
    // D'où viennent les gaines, là où le tableau n'est pas ; et là seulement.
    expect(p[1]).toContain('Arrivée du tableau');
    expect(p[1].replace(/\|/g, ' ')).toContain('Rez-de-chaussée');
    expect(p[0]).not.toContain('Arrivée du tableau');
  });
});
