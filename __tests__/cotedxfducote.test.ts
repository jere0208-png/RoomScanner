/**
 * LA COTE DU DXF EST CELLE DE LA PIÈCE OÙ ELLE S'ÉCRIT.
 *
 * Un refend borde deux pièces, et ses deux faces n'ont pas toujours la même
 * longueur : celle qui s'arrête contre une cloison est plus courte que celle
 * qui file au-delà. Le DXF prenait la plus longue des deux, quel que soit le
 * côté où il traçait la cote : sur l'appartement d'exemple, l'entrée se lisait
 * 1,80 × 2,33 pour 1,73 × 2,26, le bureau 2,60 pour 2,53, et le PDF du même
 * plan disait juste.
 *
 * Le banc relit les deux FICHIERS, pas le calcul : où tombent les attaches de
 * chaque cote du DXF, et ce que le PDF écrit pour le même mur, du même côté.
 */
import { appartementExemple } from '../src/data/exemple';
import { buildDxf } from '../src/export/dxf';
import { buildScanPdf } from '../src/export/pdf';
import {
  detectRooms,
  longueurCotee,
  mergeColinear,
  roomParts,
  splitAtJunctions,
  weldCorners,
  type Pt,
  type RoomPart,
  type WallSeg,
} from '../src/geometry/floorplan';

interface Plan {
  walls: WallSeg[];
  openings: WallSeg[];
  rooms: { id: string; name: string; wallIds?: string[] }[];
  fixtures: never[];
}
interface Cote {
  /** Le mur coté, et le côté où la cote est tracée (+1, −1). */
  mur: string;
  cote: number;
  /** La valeur écrite, en mètres. */
  valeur: number;
}

const distance = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z);
/** La place de P le long du mur, et son écart signé au trait. */
const surLeMur = (w: WallSeg, p: Pt) => {
  const L = distance(w.a, w.b);
  const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
  return {
    L,
    s: (p.x - w.a.x) * u.x + (p.z - w.a.z) * u.z,
    k: (p.z - w.a.z) * u.x - (p.x - w.a.x) * u.z,
  };
};
/** Le mur que longe le trait PQ, à moins de `loin` : le plus proche. */
const murDuTrait = (walls: WallSeg[], p: Pt, q: Pt, loin: number) => {
  let mieux: { w: WallSeg; k: number } | null = null;
  for (const w of walls) {
    const a = surLeMur(w, p);
    const b = surLeMur(w, q);
    if (Math.abs(a.k - b.k) > 0.03 || Math.abs(a.k) > loin) continue;
    // De nu à nu : chaque bout du trait à moins d'une épaisseur du bout du mur.
    if (Math.abs(Math.min(a.s, b.s)) > 0.25 || Math.abs(Math.max(a.s, b.s) - a.L) > 0.25) continue;
    if (!mieux || Math.abs(a.k) < Math.abs(mieux.k)) mieux = { w, k: a.k };
  }
  return mieux;
};

/* ------------------------------------------------------------- le DXF */

/** Les cotes du DXF : cinq traits (la ligne, deux attaches, deux tirets), puis leur chiffre. */
const cotesDuDxf = (plan: Plan) => {
  const lignes = buildDxf(plan).split('\n');
  const entites: Map<string, string>[] = [];
  for (let i = 0; i + 1 < lignes.length; i += 2) {
    if (lignes[i].trim() === '0') entites.push(new Map());
    const e = entites[entites.length - 1];
    if (!e.has(lignes[i].trim())) e.set(lignes[i].trim(), lignes[i + 1].trim());
  }
  const cotes = entites.filter((e) => e.get('8') === 'ECHOPLAN-COTES');
  const point = (e: Map<string, string>, x: string, y: string): Pt => ({
    x: Number(e.get(x)) / 1000,
    z: -Number(e.get(y)) / 1000,
  });
  const out: { ligne: [Pt, Pt]; attaches: [Pt, Pt]; texte: string }[] = [];
  for (let i = 0; i < cotes.length; i += 6) {
    const six = cotes.slice(i, i + 6);
    expect(six.map((e) => e.get('0'))).toEqual(['LINE', 'LINE', 'LINE', 'LINE', 'LINE', 'TEXT']);
    out.push({
      ligne: [point(six[0], '10', '20'), point(six[0], '11', '21')],
      attaches: [point(six[1], '10', '20'), point(six[3], '10', '20')],
      texte: six[5].get('1')!,
    });
  }
  return out;
};
const metres = (texte: string) => Number(texte.replace(' m', '').replace(',', '.'));
const coteDuDxf = (plan: Plan, c: ReturnType<typeof cotesDuDxf>[number]): Cote => {
  const m = murDuTrait(plan.walls, c.ligne[0], c.ligne[1], 0.6)!;
  return { mur: m.w.id, cote: Math.sign(m.k), valeur: metres(c.texte) };
};

/* ------------------------------------------------------------- le PDF */

/**
 * Les cotes de la feuille du plan. Chacune suit son trait dans le flux ; le
 * passage de la feuille au relevé se retrouve par les chaînes de façade, qui
 * vont d'un nu à l'autre.
 */
const cotesDuPdf = (plan: Plan): { facades: Cote[]; cloisons: Cote[] } => {
  const octets = buildScanPdf(
    { ...plan, name: 'Plan', objects: [], roomNames: Object.fromEntries(plan.rooms.map((r) => [r.id, r.name])) } as never,
    false,
    { metre: false, surfaces: true, elevations: false } as never,
  );
  const flux = Buffer.from(octets).toString('latin1');
  const n = '(-?[\\d.]+)';
  const motif = new RegExp(
    `^(?:(0\\.08 0\\.1 0\\.13 RG 0\\.8|0\\.42 0\\.45 0\\.5 RG 0\\.6) w \\[\\] 0 d 1 J 1 j ${n} ${n} m ${n} ${n} l S` +
      // Le total du logement est en gras (F2) : il ne cote aucun mur à lui seul.
      `|BT /F1 .*\\((\\d+,\\d\\d m)\\) Tj ET)$`,
    'gm',
  );
  const lues: { facade: boolean; p: Pt; q: Pt; valeur: number }[] = [];
  let trait: RegExpMatchArray | null = null;
  for (const m of flux.matchAll(motif)) {
    if (!m[6]) trait = m;
    else if (trait) {
      const [x1, y1, x2, y2] = trait.slice(2, 6).map(Number);
      lues.push({ facade: trait[1].endsWith('0.8'), p: { x: x1, z: -y1 }, q: { x: x2, z: -y2 }, valeur: metres(m[6]) });
      trait = null;
    }
  }
  const nus = roomParts(plan.walls, plan.rooms).flatMap((p) => p.surface!.nu ?? p.surface!.pts);
  const facades = lues.filter((c) => c.facade);
  const couchees = facades.filter((c) => Math.abs(c.p.z - c.q.z) < 0.1).flatMap((c) => [c.p.x, c.q.x]);
  const debout = facades.filter((c) => Math.abs(c.p.x - c.q.x) < 0.1).flatMap((c) => [c.p.z, c.q.z]);
  const xs = nus.map((p) => p.x);
  const zs = nus.map((p) => p.z);
  const echelle = (Math.max(...couchees) - Math.min(...couchees)) / (Math.max(...xs) - Math.min(...xs));
  // Même échelle dans les deux sens : le repère est bien retrouvé.
  expect((Math.max(...debout) - Math.min(...debout)) / (Math.max(...zs) - Math.min(...zs))).toBeCloseTo(echelle, 1);
  const versLeReleve = (p: Pt): Pt => ({
    x: Math.min(...xs) + (p.x - Math.min(...couchees)) / echelle,
    z: Math.min(...zs) + (p.z - Math.min(...debout)) / echelle,
  });
  const rendre = (facade: boolean) =>
    lues
      .filter((c) => c.facade === facade)
      .map((c) => {
        // Dans un angle rentrant, la chaîne sort jusqu'au rang de la façade la plus avancée : loin de son mur, face à lui.
        const m = murDuTrait(plan.walls, versLeReleve(c.p), versLeReleve(c.q), c.facade ? 6 : 1.2);
        if (!m) throw new Error(`Cote du PDF sans mur : ${c.valeur}`);
        return { mur: m.w.id, cote: Math.sign(m.k), valeur: c.valeur };
      });
  return { facades: rendre(true), cloisons: rendre(false) };
};

/* --------------------------------------------------------- les pièces */

const dedans = (q: Pt, pts: Pt[]) =>
  pts.reduce((oui, b, i) => {
    const a = pts[(i + pts.length - 1) % pts.length];
    const coupe = a.z > q.z !== b.z > q.z && q.x < ((b.x - a.x) * (q.z - a.z)) / (b.z - a.z) + a.x;
    return coupe ? !oui : oui;
  }, false);
const ecartAuContour = (q: Pt, pts: Pt[]) =>
  Math.min(
    ...pts.map((a, i) => {
      const w = { a, b: pts[(i + 1) % pts.length] } as WallSeg;
      const { L, s } = surLeMur(w, q);
      const t = Math.min(1, Math.max(0, s / L));
      return distance(q, { x: a.x + (w.b.x - a.x) * t, z: a.z + (w.b.z - a.z) * t });
    }),
  );
/** La pièce qui borde ce mur, du côté où la cote est tracée. */
const pieceDeLaCote = (parts: RoomPart[], c: ReturnType<typeof cotesDuDxf>[number], mur: string) => {
  const [p, q] = c.attaches;
  // Les attaches partent à 2 cm de la face : déjà dans la pièce.
  const milieu = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 };
  return parts.find((x) => x.walls.some((w) => w.id === mur) && dedans(milieu, x.surface!.pts));
};

/* --------------------------------------------------------- les plans */

const mur = (id: string, ax: number, az: number, bx: number, bz: number, x: Partial<WallSeg> = {}): WallSeg => ({
  id,
  type: 'wall',
  a: { x: ax, z: az },
  b: { x: bx, z: bz },
  height: 2.5,
  yCenter: 1.25,
  ...x,
});

/** Un L de 9 × 8 m et ses refends, coupés aux jonctions comme un relevé. */
const enL = (dessine: boolean): Plan => {
  const facade: Partial<WallSeg> = dessine ? { auNu: true, epaisseur: 0.2 } : {};
  const refend: Partial<WallSeg> = dessine ? { auNu: true, epaisseur: 0.1 } : { deuxFaces: true, epaisseur: 0.1 };
  const walls = mergeColinear(
    splitAtJunctions(
      weldCorners([
        mur('nord', 0, 0, 9, 0, facade),
        mur('est', 9, 0, 9, 4, facade),
        mur('retour', 9, 4, 5, 4, facade),
        mur('rentrant', 5, 4, 5, 8, facade),
        mur('sud', 5, 8, 0, 8, facade),
        mur('ouest', 0, 8, 0, 0, facade),
        mur('r-long', 0, 4, 5, 4, refend),
        mur('r-haut', 5, 0, 5, 4, refend),
        mur('r-bas', 2.2, 4, 2.2, 8, refend),
        mur('r-court', 5, 2.4, 9, 2.4, refend),
        mur('r-placard', 7.3, 2.4, 7.3, 4, refend),
      ]),
    ),
  );
  const rooms = detectRooms(walls).map((r, i) => ({ id: `p${i}`, name: `Pièce ${i + 1}`, wallIds: r.wallIds }));
  return { walls, openings: [], rooms, fixtures: [] };
};
const exemple: Plan = { ...appartementExemple(), fixtures: [] };

const PLANS: [string, Plan, number][] = [
  ['l’appartement d’exemple', exemple, 5],
  ['un L scanné, à refends', enL(false), 6],
  ['un L dessiné, à refends', enL(true), 6],
];

describe.each(PLANS)('%s', (_nom, plan, nombreDePieces) => {
  const parts = roomParts(plan.walls, plan.rooms);
  const cotes = cotesDuDxf(plan);

  it('chaque mur est coté une fois', () => {
    expect(parts).toHaveLength(nombreDePieces);
    expect(cotes.map((c) => coteDuDxf(plan, c).mur).sort()).toEqual(plan.walls.map((w) => w.id).sort());
  });

  it('le chiffre, la ligne et les points d’attache disent la même longueur', () => {
    for (const c of cotes) {
      expect(Math.abs(distance(...c.ligne) - metres(c.texte))).toBeLessThan(0.00501);
      expect(distance(...c.attaches)).toBeCloseTo(distance(...c.ligne), 4);
    }
  });

  it('les attaches partent de la face de la pièce où la cote est tracée, pas de la maçonnerie', () => {
    const ecarts = cotes.map((c) => {
      const { mur } = coteDuDxf(plan, c);
      const contour = pieceDeLaCote(parts, c, mur)!.surface!;
      const pire = Math.max(...c.attaches.map((p) => ecartAuContour(p, contour.nu ?? contour.pts)));
      const dehors = c.attaches.some((p) => !dedans(p, contour.nu ?? contour.pts) && ecartAuContour(p, contour.nu ?? contour.pts) > 0.001);
      return { mur, texte: c.texte, juste: pire < 0.0205 && !dehors };
    });
    expect(ecarts.filter((e) => !e.juste)).toEqual([]);
  });

  it('le PDF écrit la même valeur au même mur, du même côté', () => {
    const pdf = cotesDuPdf(plan);
    const duDxf = new Map(cotes.map((c) => [coteDuDxf(plan, c).mur, coteDuDxf(plan, c)]));
    // Une façade n'a qu'une pièce : le PDF la cote dehors, le DXF dedans.
    const compares = [
      ...pdf.facades,
      ...pdf.cloisons.filter((c) => duDxf.get(c.mur)!.cote === c.cote),
    ];
    expect(pdf.facades.length).toBeGreaterThan(5);
    // Un refend dont les deux faces se lisent déjà en façade n'est plus recoté.
    expect(compares.length).toBeGreaterThanOrEqual(pdf.facades.length);
    expect(compares.map((c) => [c.mur, duDxf.get(c.mur)!.valeur])).toEqual(compares.map((c) => [c.mur, c.valeur]));
    // L'autre côté d'un refend : la valeur que le PDF écrirait dans cette
    // pièce-là (il l'y calcule ainsi, voir « la cote de la face qu'on a sous
    // les yeux »).
    for (const c of cotes) {
      const { mur, valeur } = coteDuDxf(plan, c);
      const w = plan.walls.find((x) => x.id === mur)!;
      expect([mur, valeur]).toEqual([mur, Number(longueurCotee(plan.walls, w, [pieceDeLaCote(parts, c, mur)!]).toFixed(2))]);
    }
  });
});

it('l’entrée et le bureau de l’exemple se lisent à leur nu', () => {
  const lues = Object.fromEntries(cotesDuDxf(exemple).map((c) => [coteDuDxf(exemple, c).mur, c.texte]));
  // L'entrée : 1,73 × 2,26. Le bureau : 2,53.
  expect(lues['refend#2']).toBe('1,73 m');
  expect(lues['sejour-sud#1']).toBe('2,26 m');
  expect(lues['sejour-sud']).toBe('2,53 m');
});

it('un placard moins profond que l’écart de la cote se lit quand même à son nu', () => {
  // 22 cm de fond pour une cote tracée à 30 cm de la face : elle tombe déjà
  // derrière le placard, mais c'est lui qu'elle cote.
  const cloison = { deuxFaces: true, epaisseur: 0.1 };
  const walls = mergeColinear(
    splitAtJunctions([
      mur('n', 0, 0, 6, 0),
      mur('e', 6, 0, 6, 4),
      mur('s', 6, 4, 0, 4),
      mur('o', 0, 4, 0, 0),
      mur('refend', 3, 0, 3, 4, cloison),
      mur('fond', 3.32, 1, 3.32, 3, cloison),
      mur('haut', 3, 1, 3.32, 1, cloison),
      mur('bas', 3, 3, 3.32, 3, cloison),
    ]),
  );
  const pieces = detectRooms(walls).map((r, i) => ({ id: `p${i}`, name: `Pièce ${i + 1}`, wallIds: r.wallIds }));
  const niche = walls.filter((w) => [w.a, w.b].every((p) => p.x > 2.9 && p.x < 3.5 && p.z > 0.9 && p.z < 3.1));
  expect(niche).toHaveLength(4);
  const rooms = [...pieces, { id: 'pl', name: 'Placard', wallIds: niche.map((w) => w.id) }];
  const cotes = cotesDuDxf({ walls, openings: [], rooms, fixtures: [] });
  // Le fond du placard : 1,90 au nu, de face à face ; 2,10 est la face de
  // derrière, côté chambre.
  const fond = cotes.find((c) => c.attaches.every((p) => Math.abs(p.x - 3.25) < 0.001))!;
  expect(fond.texte).toBe('1,90 m');
  expect(fond.attaches.map((p) => p.z).sort()).toEqual([1.05, 2.95]);
});
