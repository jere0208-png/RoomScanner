/**
 * NI LE TITRE NI LA LÉGENDE NE TOUCHENT LES COTES — tour 5, relecture des
 * documents. Un logement en U, équipé par « Normes auto », remplit sa feuille
 * au 1:50 : la cote du haut (« 1,80 m ») s'imprimait sur la deuxième ligne du
 * sous-titre, et la légende couvrait le bout de celle du bas (« 5,30 m »).
 *
 * La légende a de la place à droite : elle prend une colonne de plus et perd de
 * la hauteur. Le plan se pose alors entre les deux.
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

/** Le U du constat : deux ailes de 4,20 m, une cour de 1,71 m d'axe à axe. */
const enU = (h: number) => [
  ...tour([[0, 0], [1.93, 0], [1.93, 4.2], [3.64, 4.2], [3.64, 0], [5.42, 0], [5.42, h], [0, h]]),
  mur('g', 0, 4.2, 1.93, 4.2), mur('d', 3.64, 4.2, 5.42, 4.2),
];
const simple = (l: number, h: number) => [...tour([[0, 0], [l, 0], [l, h], [0, h]]), mur('r', l * 0.45, 0, l * 0.45, h)];

/** Sans légende, c'est le cartouche que la cote du bas ne touche pas. */
const CARTOUCHE = '30 30 m 565 30 l 565 96 l 30 96 l';
const feuille = (bruts: WallSeg[], appareils: string[], opts: object = {}) => {
  const walls = splitAtJunctions(bruts);
  const rooms = detectRooms(walls).map((r, i) => ({ id: `r${i}`, wallIds: r.wallIds }));
  const long = [...walls].sort((a, b) => Math.hypot(b.b.x - b.a.x, b.b.z - b.a.z) - Math.hypot(a.b.x - a.a.x, a.b.z - a.a.z))[0];
  const fixtures = appareils.map((kind, i) => ({ id: `a${i}`, kind, wallId: long.id, along: 0.3 + i * 0.4, height: 0.3, side: 1 }));
  const ceiling = ['dcl', 'daaf'].map((kind, i) => ({ id: `c${i}`, kind, roomId: 'r0', at: { x: 0.9, z: 1.5 + i }, commands: i === 0 && fixtures[2] ? ['a2'] : [] }));
  const openings = [{ id: 'p', type: 'door', a: { x: 0.6, z: 0 }, b: { x: 1.4, z: 0 }, height: 2.04, yCenter: 1.02 }];
  const page = latin1(
    buildScanPdf({ name: 'Essai', walls, openings, objects: [], rooms, fixtures: appareils.length ? fixtures : [], roomNames: {} } as never, false, {
      metre: true, elevations: true, ...(appareils.length ? { ceiling } : {}), ...opts,
    } as never),
  ).split('stream\n')[1];
  const mots = [...page.matchAll(/BT \/(F\d) ([\d.]+) Tf [\d.]+ [\d.]+ [\d.]+ rg ([-\d.]+) ([-\d.]+) [-\d.]+ [-\d.]+ ([-\d.]+) ([-\d.]+) Tm \(((?:\\.|[^\\)])*)\) Tj/g)].map((m) => {
    const t = +m[2];
    const l = largeurDuTexte(m[7], t, m[1] === 'F2');
    const [c, s, x, y] = [+m[3], +m[4], +m[5], +m[6]];
    const xs = [x, x + c * l, x - s * t * 0.72, x + c * l - s * t * 0.72];
    const ys = [y, y + s * l, y + c * t * 0.72, y + s * l + c * t * 0.72];
    return { mot: m[7], t, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  });
  const cadre = page.split('\n').find((l) => l.includes('0.88 0.9 0.93 RG')) ?? CARTOUCHE;
  const pts = [...cadre.matchAll(/([-\d.]+) ([-\d.]+) [ml]\b/g)].map((m) => ({ x: +m[1], y: +m[2] }));
  const legende = { x0: Math.min(...pts.map((q) => q.x)), x1: Math.max(...pts.map((q) => q.x)), y0: Math.min(...pts.map((q) => q.y)), y1: Math.max(...pts.map((q) => q.y)) };
  // Ce qui se cote : les valeurs, les lignes de cote et leurs tirets à l'encre.
  const cotes = mots.filter((m) => /^\d+,\d\d( m)?$/.test(m.mot));
  const traits = [...page.matchAll(/(0\.08 0\.1 0\.13|0\.42 0\.45 0\.5|0\.35 0\.39 0\.45) RG [\d.]+ w \[\] 0 d 1 J 1 j ([-\d.]+) ([-\d.]+) m ([-\d.]+) ([-\d.]+) l S/g)]
    .map((m) => m.slice(2).map(Number))
    .map(([a, b, c, e]) => ({ mot: 'trait', x0: Math.min(a, c), x1: Math.max(a, c), y0: Math.min(b, e), y1: Math.max(b, e) }))
    // Le filet du cartouche n'est pas une cote.
    .filter((q) => q.y0 > 97 && q.x1 - q.x0 < 530);
  const sousTitre = mots.filter((m) => m.t === 8 && m.y0 > 740);
  const touche = (a: { x0: number; x1: number; y0: number; y1: number }, b: typeof a, air = 1) =>
    a.x0 < b.x1 + air && b.x0 < a.x1 + air && a.y0 < b.y1 + air && b.y0 < a.y1 + air;
  const autour = [...cotes, ...traits];
  return {
    legende,
    sousTitre,
    mots,
    echelle: mots.find((m) => /^1:\d+/.test(m.mot))!.mot,
    enHaut: autour.filter((q) => sousTitre.some((s) => touche(q, s))).map((q) => q.mot),
    enBas: autour.filter((q) => touche(q, legende)).map((q) => q.mot),
  };
};
const NORMES = ['prise', 'rj45', 'inter', 'tableau'];
const CUISINE = [...NORMES, 'prise20', 'prise32', 'applique', 'tv'];

it('le logement en U du constat se lit en haut et en bas, au 1:50', () => {
  const f = feuille(enU(8.2), NORMES);
  expect(f.sousTitre.length).toBe(2);
  expect(f.echelle).toBe('1:50');
  expect({ haut: f.enHaut, bas: f.enBas }).toEqual({ haut: [], bas: [] });
});

it.each([
  ['un U', (h: number) => enU(h + 2.4), NORMES],
  ['un U à la légende longue', (h: number) => enU(h + 2.4), CUISINE],
  ['un studio', (h: number) => simple(4.1, h), NORMES],
  ['un T2 à la légende longue', (h: number) => simple(5.5, h), CUISINE],
  ['un T2 sans électricité', (h: number) => simple(5.5, h), []],
  ['un studio sans électricité', (h: number) => simple(4.1, h), []],
  ['un studio sans légende', (h: number) => simple(4.1, h), [], { metre: false, elevations: false }],
  ['un U sans légende', (h: number) => enU(h + 2.4), [], { metre: false, elevations: false }],
  ['une maison', (h: number) => simple(8, h), CUISINE],
] as [string, (h: number) => WallSeg[], string[], object?][])('%s, à toutes les hauteurs', (_, murs, appareils, opts = {}) => {
  const fautes: string[] = [];
  for (let h = 4; h <= 12.5; h += 0.15) {
    const f = feuille(murs(h), appareils, opts);
    if (f.enHaut.length || f.enBas.length) fautes.push(`${h.toFixed(2)} ${f.echelle} haut ${f.enHaut.length} bas ${f.enBas.length}`);
  }
  expect(fautes).toEqual([]);
});
