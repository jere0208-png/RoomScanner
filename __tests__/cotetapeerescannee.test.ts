/**
 * UNE LONGUEUR TAPÉE, PUIS LA MÊME PIÈCE SCANNÉE UNE DEUXIÈME FOIS — inventaire
 * des refus (02/01/2027). La cote se perdait, ou la pièce se posait en double à
 * côté. Elle tient, et l'app dit l'écart quand le scan lit autre chose.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
}));

import type { SurfaceData } from 'react-native-room-scan';
import { longueurCotee, roomParts, segLength, type WallSeg } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';
import { LOGEMENTS, pieceParPiece, type Derive } from '../tools/epreuves/pieceParPiece';
import { hasard } from '../tools/epreuves/scenesDuScan';

const st = () => useScanStore.getState();
const mot = () => useAstuce.getState().courante?.texte ?? '';
const cote = (w: WallSeg) => longueurCotee(st().walls, w, roomParts(st().walls, st().rooms));
const le = (id: string) => st().walls.find((w) => w.id === id)!;
const GRAINES = [1, 2, 3, 4];

/** Les passages livrés comme l'iPhone les livre : tous à chaque fois, avec ou sans leurs noms. */
let heure = Date.now();
function livrer(passes: SurfaceData[][], noms: boolean) {
  // Un scan dure plus d'une seconde : deux frappes de part et d'autre ne sont pas un même geste.
  heure += 60_000;
  jest.spyOn(Date, 'now').mockReturnValue(heure);
  const r = {
    modelPath: '', passages: passes.length, objects: [], surfaces: passes.flat(),
    ...(noms ? { lots: passes.map((p) => p.map((s) => s.id)) } : {}),
  } as never;
  useAstuce.getState().toutOublier();
  if (passes.length === 1) st().finalize(r);
  else st().finalizeMerge(r);
}
/** La même pièce, remesurée : d'autres noms, un centimètre de bruit. */
const revue = (p: SurfaceData[], h: ReturnType<typeof hasard>, k = 9) =>
  p.map((s) => ({ ...s, id: s.id.replace(/^.{8}/, `0000000${k}`), transform: s.transform!.map((v, i) => (i === 12 || i === 14 ? v + h.bruit(0.006) : v)) }));

function depart(quoi: string, g: number, derive: Derive = 'aucune') {
  const h = hasard(300 + g);
  const l = pieceParPiece(h, quoi, derive, { revient: true });
  useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  return { h, l };
}
/** Le mur du bas de la première pièce, le plus long qui soit sur sa droite. */
const murTape = () => st().walls.filter((w) => Math.abs(w.a.z + w.b.z) < 0.2 && Math.abs(w.a.z - w.b.z) < 0.2).sort((a, b) => segLength(b) - segLength(a))[0];

describe.each(Object.keys(LOGEMENTS))('logement « %s »', (quoi) => {
  it.each([[true], [false]])('la cote tapée tient, la pièce n’est pas en double, l’écart se dit (noms des scans : %s)', (noms) => {
    for (const g of GRAINES) for (const de of [-0.2, 0.12, 0.35]) {
      const { h, l } = depart(quoi, g);
      livrer([l.passages[0]], noms);
      const w = murTape();
      const lue = cote(w);
      st().setWallLength(w.id, lue + de, { auNu: true });
      const tapee = cote(le(w.id));
      expect(Math.abs(tapee - lue - de)).toBeLessThan(0.011);
      expect(tapee).toBeCloseTo(le(w.id).coteTapee!, 1);
      const [murs, baies, pieces] = [JSON.stringify(st().walls), st().openings.length, st().rooms.length];
      livrer([l.passages[0], revue(l.passages[0], h)], noms);
      expect(JSON.stringify(st().walls) === murs).toBe(true);
      expect(st().openings).toHaveLength(baies);
      expect(st().rooms).toHaveLength(pieces);
      expect(st().piecesACote ?? []).toHaveLength(0);
      const dit = mot().match(/^Votre mesure de ([\d,]+)\sm est gardée\. Le scan lit ([\d,]+)\sm\.$/);
      expect(dit).not.toBeNull();
      const n = (x: string) => Number(x.replace(',', '.'));
      expect(Math.abs(n(dit![1]) - tapee)).toBeLessThan(0.006);
      expect(Math.abs(n(dit![2]) - lue)).toBeLessThan(0.06);
      // « Refaire cette pièce » ne défait que ce scan-ci, jamais la cote tapée.
      const fait = st().photoDuPlan();
      st().retirerLeReleve();
      expect(JSON.stringify(st().walls) === murs).toBe(true);
      st().remettreLePlan(fait);
      // « Prendre » la mesure du scan, puis un seul « Annuler ».
      useAstuce.getState().courante!.action!.faire();
      expect(Math.abs(cote(le(w.id)) - n(dit![2]))).toBeLessThan(0.011);
      st().undo();
      expect(JSON.stringify(st().walls) === murs).toBe(true);
    }
  });
});

it('d’accord à trois centimètres près : la cote tient sans chiffre à comparer', () => {
  for (const g of GRAINES) {
    const { l } = depart('cote', g);
    livrer([l.passages[0]], true);
    const w = murTape();
    st().setWallLength(w.id, cote(w) + 0.015, { auNu: true });
    const murs = JSON.stringify(st().walls);
    livrer([l.passages[0], revue(l.passages[0], hasard(1), 9).map((s, i) => ({ ...s, transform: l.passages[0][i].transform }))], true);
    expect(JSON.stringify(st().walls) === murs).toBe(true);
    expect(mot()).toBe('Pièce déjà au plan : vos mesures sont gardées.');
  }
});

it('une fenêtre et un meuble que le premier scan n’avait pas vus s’ajoutent, un « Annuler » les retire', () => {
  for (const g of GRAINES) {
    const { h, l } = depart('cote', g);
    const fenetre = l.passages[0].find((s) => s.type === 'window');
    if (!fenetre) continue;
    livrer([l.passages[0].filter((s) => s !== fenetre)], true);
    const w = murTape();
    st().setWallLength(w.id, cote(w) + 0.2, { auNu: true });
    const n = st().openings.length;
    const deux = [l.passages[0].filter((s) => s !== fenetre), revue(l.passages[0], h)];
    livrer(deux, true);
    expect(st().openings).toHaveLength(n + 1);
    expect(st().openings.filter((o) => o.type === 'window')).toHaveLength(1);
    st().undo();
    expect(st().openings).toHaveLength(n);
  }
});

it('sans cote tapée, rien ne change ; et une pièce neuve, après, arrive encore', () => {
  for (const g of GRAINES) {
    const { h, l } = depart('cote', g);
    livrer([l.passages[0]], true);
    livrer([l.passages[0], revue(l.passages[0], h)], true);
    expect(mot()).not.toMatch(/gardée/);
    const suite = depart('cote', g).l;
    livrer([suite.passages[0]], true);
    const w = murTape();
    st().setWallLength(w.id, cote(w) - 0.1, { auNu: true });
    const tapee = cote(le(w.id));
    const bis = revue(suite.passages[0], h);
    livrer([suite.passages[0], bis], true);
    livrer([suite.passages[0], bis, suite.passages[1]], true);
    expect(st().rooms).toHaveLength(2);
    expect(Math.abs(cote(le(w.id)) - tapee)).toBeLessThan(0.011);
  }
});
