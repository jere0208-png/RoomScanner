/**
 * LE NOM D'UNE PIÈCE ÉTROITE NE PERCE PLUS SES CLOISONS — tour 5, relecture des
 * documents : le fond voilé du nom débordait de chaque côté (WC de 1,46 m sur un
 * plateau de 20 m, cellier de 1,22 m au nom long) et blanchissait les deux
 * cloisons ; on croyait voir une ouverture. Le fond s'arrête au nu des murs, et
 * un nom plus large que sa pièce passe sur deux lignes, ou debout.
 */
import { buildScanPdf, largeurDuTexte } from '../src/export/pdf';
import { detectRooms, roomParts, splitAtJunctions, type WallSeg } from '../src/geometry/floorplan';

type P = { x: number; y: number };
const latin1 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return s;
};
const mur = (id: string, ax: number, az: number, bx: number, bz: number, plus: Partial<WallSeg>): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, ...plus,
});
const contours = (op: string): P[][] =>
  op.split(' h').map((c) => [...c.matchAll(/([-\d.]+) ([-\d.]+) [ml]\b/g)].map((m) => ({ x: +m[1], y: +m[2] }))).filter((c) => c.length >= 3);
const dedans = (q: P, cs: P[][]) => {
  let r = false;
  for (const c of cs) {
    for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
      const a = c[i];
      const b = c[j];
      if (a.y > q.y !== b.y > q.y && q.x < ((b.x - a.x) * (q.y - a.y)) / (b.y - a.y) + a.x) r = !r;
    }
  }
  return r;
};

/** Trois pièces de front dans `L` × `P` mètres ; celle du milieu fait `large` d'axe à axe. */
const feuille = (L: number, large: number, nom: string, plus: Partial<WallSeg> = { auNu: true }, haut = 4, P = 8) => {
  const x = L / 2 - large / 2;
  const walls = splitAtJunctions([
    mur('n', 0, 0, L, 0, plus), mur('e', L, 0, L, P, plus), mur('s', L, P, 0, P, plus), mur('o', 0, P, 0, 0, plus),
    mur('m', 0, haut, L, haut, plus), mur('r1', x, 0, x, haut, plus), mur('r2', x + large, 0, x + large, haut, plus),
  ]);
  const rooms = detectRooms(walls).map((r, i) => ({ id: `r${i}`, wallIds: r.wallIds }));
  const cible = roomParts(walls, rooms).find((p) => Math.abs(p.labelAt.x - L / 2) < large / 2 && p.labelAt.z < haut)!.roomId;
  const page = latin1(
    buildScanPdf({ name: 'Essai', walls, openings: [], objects: [], rooms, roomNames: { ...Object.fromEntries(rooms.map((r) => [r.id, 'Séjour'])), [cible]: nom } } as never, false, { metre: false } as never),
  ).split('stream\n')[1];
  const lignes = page.split('\n');
  const poche = contours(lignes.find((l) => l.endsWith(' f*'))!);
  const voiles: { fond: P[][]; decoupe: P[][] | null }[] = [];
  lignes.forEach((l, i) => {
    // Le voile a la teinte du sol de sa pièce, toujours claire.
    if (!/^q \/GA8 gs \[\] 0 d (?:1|0\.[89]\d*) (?:1|0\.[89]\d*) (?:1|0\.[89]\d*) rg/.test(l)) return;
    const avant = lignes[i - 1];
    voiles.push({ fond: contours(l), decoupe: avant.endsWith(' W* n') ? contours(avant) : null });
  });
  const mots = [...page.matchAll(/BT \/(F\d) ([\d.]+) Tf [\d.]+ [\d.]+ [\d.]+ rg ([-\d.]+) ([-\d.]+) [-\d.]+ [-\d.]+ ([-\d.]+) ([-\d.]+) Tm \(((?:\\.|[^\\)])*)\) Tj/g)].map((m) => {
    const t = +m[2];
    const l = largeurDuTexte(m[7], t, m[1] === 'F2');
    const u = { x: +m[3], y: +m[4] };
    return { mot: m[7], t, u, l, x: +m[5], y: +m[6] };
  });
  return { poche, voiles, mots };
};
/** Combien de points de mur le voile blanchit. */
const mursBlanchis = (f: ReturnType<typeof feuille>) => {
  let k = 0;
  for (const v of f.voiles) {
    const xs = v.fond[0].map((p) => p.x);
    const ys = v.fond[0].map((p) => p.y);
    for (let x = Math.min(...xs) + 0.13; x < Math.max(...xs); x += 0.4) {
      for (let y = Math.min(...ys) + 0.13; y < Math.max(...ys); y += 0.4) {
        const q = { x, y };
        if (dedans(q, v.fond) && (!v.decoupe || dedans(q, v.decoupe)) && dedans(q, f.poche)) k++;
      }
    }
  }
  return k;
};
/** Les mots d'une pièce (son nom, sa surface) écrits en partie sur un mur. */
const motsSurUnMur = (f: ReturnType<typeof feuille>, motif: RegExp) =>
  f.mots
    .filter((m) => motif.test(m.mot))
    .filter((m) => {
      for (let s = 0; s <= m.l; s += 0.5) {
        const c = { x: m.x + m.u.x * s - m.u.y * m.t * 0.3, y: m.y + m.u.y * s + m.u.x * m.t * 0.3 };
        if (dedans(c, f.poche)) return true;
      }
      return false;
    })
    .map((m) => m.mot);

const SCAN = { epaisseur: 0.1 };
const CAS: [string, number, number, string, Partial<WallSeg>][] = [
  ['le WC d’un plateau', 20, 1.6, 'WC', { auNu: true }],
  ['le même, relevé au scan', 20, 1.6, 'WC', SCAN],
  ['un cellier au nom long', 8, 1.36, 'Arrière-cuisine / cellier à vélos', { auNu: true }],
  ['un WC d’un mètre sur un plateau', 20, 1.05, 'WC', { auNu: true }],
  ['un dégagement au nom d’un seul mot', 14, 1.2, 'Dégagement', { auNu: true }],
  ['une pièce étroite sans nom', 20, 1.05, '', { auNu: true }],
];

it.each(CAS)('%s garde ses cloisons noires', (_, L, large, nom, plus) => {
  const f = feuille(L, large, nom, plus);
  expect(f.voiles.length).toBeGreaterThanOrEqual(4);
  expect(mursBlanchis(f)).toBe(0);
});

it.each(CAS)('%s : le nom et la surface se lisent sur du blanc', (_, L, large, nom, plus) => {
  expect(motsSurUnMur(feuille(L, large, nom, plus), /m²$|^WC|cuis|cell|v.los|D.g|Dgt/)).toEqual([]);
});

it('un nom long s’écrit en entier sur deux lignes, plutôt qu’abrégé et débordant', () => {
  const mots = feuille(6, 1.36, 'Arrière-cuisine / cellier à vélos', { auNu: true }, 5, 10).mots.map((m) => m.mot);
  expect(mots).toContain('Arrière-cuisine /');
  expect(mots).toContain('cellier à vélos');
});

it('une pièce large ne change rien : son nom entier, sur une ligne, à son corps', () => {
  const f = feuille(9, 3, 'Chambre');
  const nom = f.mots.find((m) => m.mot === 'Chambre')!;
  expect(nom.t).toBe(8.5);
  expect(f.voiles.every((v) => v.decoupe === null)).toBe(true);
});
