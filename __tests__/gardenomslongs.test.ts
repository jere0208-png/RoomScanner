/**
 * UN NOM LONG NE RECOUVRE PAS LA VUE DE LA PAGE DE GARDE — tour 5, relecture
 * des documents. « Chambre d'amis de Maëlle et Zoé côté for » poussait toute sa
 * colonne sur la maquette, fond blanc compris, et cachait son propre point de
 * repère. Le nom passe sur deux lignes ou s'abrège ; il reste en marge.
 */
import { buildScanPdf, largeurDuTexte } from '../src/export/pdf';
import { detectRooms, splitAtJunctions, type WallSeg } from '../src/geometry/floorplan';

const latin1 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return s;
};
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, auNu: true,
});
type Coin = [number, number];
const tour = (cs: Coin[]) => cs.map((c, i) => mur(`t${i}`, ...c, ...cs[(i + 1) % cs.length]));

/** Quatre pièces, comme le logement du constat. */
const QUATRE = [...tour([[0, 0], [5, 0], [5, 7.8], [0, 7.8]]), mur('h', 0, 3.7, 5, 3.7), mur('v', 2.5, 0, 2.5, 3.7), mur('c', 1.36, 3.7, 1.36, 7.8)];
/** Huit pièces de part et d'autre d'un couloir. */
const HUIT = [...tour([[0, 0], [10, 0], [10, 8], [0, 8]]), mur('h', 0, 4, 10, 4), ...[2.5, 5, 7.5].map((x) => mur(`v${x}`, x, 0, x, 4)), ...[2.5, 5, 7.5].map((x) => mur(`w${x}`, x, 4, x, 8))];

const garde = (bruts: WallSeg[], noms: string[]) => {
  const walls = splitAtJunctions(bruts);
  const rooms = detectRooms(walls).map((r, i) => ({ id: `r${i}`, wallIds: r.wallIds }));
  const roomNames = Object.fromEntries(rooms.map((r, i) => [r.id, noms[i % noms.length]]));
  const page = latin1(
    buildScanPdf({ name: 'Essai', walls, openings: [], objects: [], rooms, roomNames } as never, true, { garde: true, metre: true } as never),
  ).split('stream\n')[1];
  const mots = [...page.matchAll(/BT \/(F\d) ([\d.]+) Tf ([\d.]+ [\d.]+ [\d.]+) rg [-\d. ]*? ([-\d.]+) ([-\d.]+) T[dm] \(((?:\\.|[^\\)])*)\) Tj/g)].map((m) => {
    const t = +m[2];
    return { mot: m[6], t, x0: +m[4], x1: +m[4] + largeurDuTexte(m[6], t, m[1] === 'F2'), y0: +m[5] - 1, y1: +m[5] + t * 0.75 };
  });
  // La case de la vue : ce qui suit son rognage. Ses aplats sont bordés (« b ») ;
  // les repères et les fonds blancs, non (« f »).
  const vue = page.slice(page.indexOf(' re W n')).split('\n');
  const pts = (l: string) => [...l.matchAll(/([-\d.]+) ([-\d.]+) [ml]\b/g)].map((q) => ({ x: +q[1], y: +q[2] }));
  const faces = vue.filter((l) => / l b( Q)?$/.test(l)).map(pts);
  const reperes = vue
    .filter((l) => l.includes('0.08 0.1 0.13 rg') && / l f$/.test(l) && pts(l).length > 8)
    .map((l) => ({ x: pts(l)[0].x - 1.5, y: pts(l)[0].y }));
  // Les étiquettes : la surface en 7,5, et le nom en gras au-dessus.
  const [, , bas, , haut] = /([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) re W n/.exec(page)!.map(Number);
  const dansLaCase = mots.filter((m) => m.y0 > bas && m.y1 < bas + haut);
  const aires = dansLaCase.filter((m) => m.t === 7.5 && /^\d+,\d\d m/.test(m.mot));
  const lignes = dansLaCase.filter((m) => m.t === 9);
  return { aires, lignes, reperes, faces };
};
const dedans = (q: { x: number; y: number }, poly: { x: number; y: number }[]) => {
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    if (poly[i].y > q.y !== poly[j].y > q.y && q.x < ((poly[j].x - poly[i].x) * (q.y - poly[i].y)) / (poly[j].y - poly[i].y) + poly[i].x) r = !r;
  }
  return r;
};
type Garde = ReturnType<typeof garde>;
/** Les mots posés sur la maquette, sur un repère, l'un sur l'autre ou hors de la case. */
const fautes = (g: Garde) => {
  const out: string[] = [];
  const tous = [...g.lignes, ...g.aires];
  for (const m of tous) {
    const coins = [0, 0.25, 0.5, 0.75, 1].flatMap((k) => [m.y0, m.y1].map((y) => ({ x: m.x0 + (m.x1 - m.x0) * k, y })));
    if (coins.some((c) => g.faces.some((f) => dedans(c, f)))) out.push(`${m.mot} sur la vue`);
    if (g.reperes.some((r) => r.x > m.x0 - 2 && r.x < m.x1 + 2 && r.y > m.y0 - 2 && r.y < m.y1 + 2)) out.push(`${m.mot} sur un repère`);
    if (m.x0 < 62 || m.x1 > 533) out.push(`${m.mot} hors de la case`);
    if (tous.some((o) => o !== m && o.x0 < m.x1 && m.x0 < o.x1 && o.y0 < m.y1 - 0.5 && m.y0 < o.y1 - 0.5)) out.push(`${m.mot} sur un autre`);
  }
  return out;
};
const LONGS = ["Chambre d'amis de Maëlle et Zoé côté for", 'Bibliothèque', 'Séjour – salle à manger', 'Arrière-cuisine / cellier à vélos'];

it('le logement du constat : les quatre noms restent en marge', () => {
  const g = garde(QUATRE, LONGS);
  expect(g.faces.length).toBeGreaterThan(20);
  expect(g.reperes.length).toBe(4);
  expect(g.aires.length).toBe(4);
  expect(g.lignes.some((l) => l.mot === 'Bibliothèque')).toBe(true);
  expect(fautes(g)).toEqual([]);
});

it.each([
  ['quatre pièces', QUATRE],
  ['huit pièces', HUIT],
] as [string, WallSeg[]][])('%s, tous les noms à rallonge', (_, murs) => {
  for (const nom of [...LONGS, 'Anticonstitutionnellement-vôtre-et-long', 'Salle de bains des enfants du premier']) {
    const g = garde(murs, [nom]);
    expect(g.aires.length).toBe(g.reperes.length);
    expect(fautes(g)).toEqual([]);
  }
});

it('des noms courts s’écrivent comme avant, en entier et sur une ligne', () => {
  const g = garde(QUATRE, ['Chambre', 'Bureau', 'Séjour', 'Cellier']);
  expect(g.lignes.map((l) => l.mot).sort()).toEqual(['Bureau', 'Cellier', 'Chambre', 'Séjour']);
  expect(fautes(g)).toEqual([]);
});
