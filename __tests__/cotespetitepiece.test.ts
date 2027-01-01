/**
 * LES COTES AUTOUR D'UNE PIÈCE AJOUTÉE SE LISENT TOUTES, dans le PDF.
 *
 * Constat (01/01/2027) : autour d'un WC ajouté, les chaînes de façade se
 * croisaient dans l'angle rentrant, leurs traits finissaient dans le noir des
 * murs, « 1,00 m » s'écrivait sur un trait, et « 1,54 m » dans une pièce de 1,40.
 *
 * Rien n'est recalculé : tout se relit dans le flux du PDF. `TABLEAU=1` : toutes
 * les pièces, toutes les graines, et les nombres imprimés.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { MODELES_DE_PIECE } from '../src/screens/result/AddRoomSheet';
import { buildScanPdf, FENETRE_PLAN, largeurDuTexte } from '../src/export/pdf';
import { faceEntiere, longueurCotee, roomParts } from '../src/geometry/floorplan';
import { PRETS, RELEVES } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
const TOUT = !!process.env.TABLEAU;
type Pt = [number, number];
interface Mot { mot: string; coins: Pt[] }

/** La feuille du plan, telle qu'elle s'imprime. */
const feuille = (): string => {
  const s = st();
  const ici = <T extends { niveau?: number }>(l: readonly T[]) => l.filter((x) => (x.niveau ?? 0) === s.niveauCourant);
  const octets = buildScanPdf(
    { name: 'Essai', walls: ici(s.walls), openings: ici(s.openings), objects: ici(s.objects as never[]), rooms: ici(s.rooms), roomNames: Object.fromEntries(s.rooms.map((r) => [r.id, r.name])), fixtures: [], ceiling: [] } as never,
    false,
    { metre: false, surfaces: true } as never,
  );
  return Buffer.from(octets).toString('latin1').split('stream\n')[1].split('\nendstream')[0];
};
const points = (l: string): Pt[] => [...l.matchAll(/(-?[\d.]+) (-?[\d.]+) [ml]\b/g)].map((m) => [+m[1], +m[2]]);

const lire = (page: string) => {
  const mots: Mot[] = [...page.matchAll(/BT \/(F\d) ([\d.]+) Tf [\d.]+ [\d.]+ [\d.]+ rg ([-\d.]+) ([-\d.]+) [-\d.]+ [-\d.]+ ([-\d.]+) ([-\d.]+) Tm \(((?:\\.|[^\\)])*)\) Tj/g)]
    .map((m) => {
      const [t, c, s, x, y] = [+m[2], +m[3], +m[4], +m[5], +m[6]];
      const l = largeurDuTexte(m[7], t, m[1] === 'F2');
      const h = t * 0.7;
      return { mot: m[7], coins: [[x, y], [x + c * l, y + s * l], [x + c * l - s * h, y + s * l + c * h], [x - s * h, y + c * h]] as Pt[] };
    })
    .filter((m) => m.coins.every(([, y]) => y > FENETRE_PLAN.y && y < FENETRE_PLAN.y + FENETRE_PLAN.h));
  const lignes = page.split('\n');
  // Le noir des murs : ses contours sont dans un même aplat, en pair-impair. Les corps repeints dessous sont découpés par lui.
  const noir = page.replace(/ W\* n\n[\s\S]*?\nQ\n/g, '\n').split('\n').filter((l) => /^\[\] 0 d 0\.08 0\.1 0\.13 rg .* f\*?$/.test(l)).map((l) => l.split(/\bh\b|(?= [-\d.]+ [-\d.]+ m )/).map(points).filter((c) => c.length > 2));
  const traits = (re: RegExp) => lignes.filter((l) => re.test(l)).map(points).filter((p) => p.length === 2) as [Pt, Pt][];
  return {
    mots,
    noir,
    /** Les longueurs de mur d'une façade. */
    chaines: traits(/^0\.08 0\.1 0\.13 RG 0\.8 w \[\] 0 d/).filter(([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1]) > 7),
    /** Chaînes de baies et cotes de cloison. */
    fines: traits(/^0\.42 0\.45 0\.5 RG 0\.6 w \[\] 0 d/),
    attaches: traits(/^0\.35 0\.39 0\.45 RG 0\.[56] w \[\] 0 d/),
  };
};
type Feuille = ReturnType<typeof lire>;

const estNoir = ([x, y]: Pt, aplats: Pt[][][]) =>
  aplats.some((cs) => {
    let n = 0;
    for (const c of cs) c.forEach((a, i) => {
      const b = c[(i + 1) % c.length];
      if (a[1] > y !== b[1] > y && x < a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1])) n++;
    });
    return n % 2 === 1;
  });
/** Combien de points de ce trait sont dans le noir d'un mur. */
const dansLeNoir = ([a, b]: [Pt, Pt], f: Feuille) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let n = 0;
  for (let s = 0.25; s < l; s += 0.5) if (estNoir([a[0] + ((b[0] - a[0]) * s) / l, a[1] + ((b[1] - a[1]) * s) / l], f.noir)) n++;
  return n / 2;
};
/** Deux formes convexes se touchent-elles, à un demi-point près ? */
const seTouchent = (p: Pt[], q: Pt[], jeu = 0.5) =>
  [p, q].every((forme) =>
    forme.every((a, i) => {
      const b = forme[(i + 1) % forme.length];
      const n: Pt = [-(b[1] - a[1]), b[0] - a[0]];
      const l = Math.hypot(...n);
      if (l < 1e-6) return true;
      const ombre = (c: Pt[]) => c.map((v) => (v[0] * n[0] + v[1] * n[1]) / l);
      const [u, v] = [ombre(p), ombre(q)];
      return Math.min(Math.max(...u), Math.max(...v)) - Math.max(Math.min(...u), Math.min(...v)) > jeu;
    }),
  );
/** Ce trait passe-t-il dans ce mot ? Frôler son bord d'un demi-point ne le barre pas. */
const barre = ([a, b]: [Pt, Pt], mot: Pt[]) => {
  const m: Pt = [mot.reduce((s, p) => s + p[0], 0) / 4, mot.reduce((s, p) => s + p[1], 0) / 4];
  const axe = (p: Pt, q: Pt) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return { u: [(q[0] - p[0]) / l, (q[1] - p[1]) / l], l }; };
  const [large, haut] = [axe(mot[0], mot[1]), axe(mot[0], mot[3])];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let s = 0; s <= l; s += 0.25) {
    const d = [a[0] + ((b[0] - a[0]) * s) / l - m[0], a[1] + ((b[1] - a[1]) * s) / l - m[1]];
    if ([large, haut].every(({ u, l: k }) => Math.abs(d[0] * u[0] + d[1] * u[1]) < k / 2 - 0.5)) return true;
  }
  return false;
};
const rond = (x: Pt) => x.map(Math.round).join(';');
const estUneCote = (m: Mot) => /^\d+,\d\d( m)?$/.test(m.mot);

/** Tout ce qui empêche de lire une cote sur cette feuille. */
const illisibles = (f: Feuille): string[] => {
  const mal: string[] = [];
  const cotes = f.mots.filter(estUneCote);
  f.mots.forEach((m, i) => f.mots.slice(i + 1).forEach((n) => {
    if ((estUneCote(m) || estUneCote(n)) && seTouchent(m.coins, n.coins)) mal.push(`mot « ${m.mot} » sur « ${n.mot} »`);
  }));
  for (const m of cotes)
    for (const t of [...f.chaines, ...f.fines, ...f.attaches]) if (barre(t, m.coins)) mal.push(`barré : « ${m.mot} » en ${rond(m.coins[0])}`);
  for (const t of f.chaines) if (dansLeNoir(t, f) > 2) mal.push(`chaîne dans un mur : ${rond(t[0])} à ${rond(t[1])}`);
  for (const t of f.attaches) if (dansLeNoir(t, f) > 2) mal.push(`attache dans un mur : ${rond(t[0])} à ${rond(t[1])}`);
  f.chaines.forEach((s, i) => f.chaines.slice(i + 1).forEach((t) => {
    const k = (a: Pt, b: Pt, c: Pt) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (k(s[0], s[1], t[0]) * k(s[0], s[1], t[1]) < -1 && k(t[0], t[1], s[0]) * k(t[0], t[1], s[1]) < -1) mal.push(`chaînes croisées : ${rond(s[0])} et ${rond(t[0])}`);
  }));
  return mal;
};

const gabarits = MODELES_DE_PIECE.filter((m) => TOUT || /^(WC|Entrée|Salle de bains)$/.test(m.nom));
const departs: [string, () => void][] = [
  ...Object.entries(PRETS).map(([nom, f]) => [nom, f] as [string, () => void]),
  ...Object.entries(RELEVES).flatMap(([nom, f]) =>
    (TOUT ? [1, 2, 3, 4] : [1]).flatMap((g) => (TOUT ? [-3, -0.4, 0, 0.4, 3] : [-0.4, 3]).map((d) => [`${nom}, graine ${g}, tourné de ${d}°`, () => f(g, d)] as [string, () => void])),
  ),
];

const compte: Record<string, [number, number, number]> = {};
afterAll(() => { if (TOUT) console.log(compte); });

it.each(departs)('%s : chaque cote se lit, et chaque façade est cotée', (nom, ouvrir) => {
  const mal: string[] = [];
  ouvrir();
  const s = st();
  const garde = { walls: s.walls, openings: s.openings, rooms: s.rooms, fixtures: s.fixtures, photos: s.photos, objects: s.objects };
  const k = (compte[nom.split(',')[0]] ??= [0, 0, 0]);
  for (const m of [null, ...gabarits]) {
    useScanStore.setState(garde);
    if (m) expect(st().poserUnePiece(m.largeur, m.profondeur, m.nom)).toBeTruthy();
    const fautes = illisibles(lire(feuille()));
    k[0]++;
    k[1] += fautes.length ? 1 : 0;
    k[2] += fautes.length;
    mal.push(...fautes.map((x) => `${m?.nom ?? 'rien d’ajouté'} : ${x}`));
  }
  expect(mal).toEqual([]);
});

it('et la sonde sait voir : un mot barré, un trait dans un mur, deux mots l’un sur l’autre', () => {
  const mot = (x: number, y: number) => `BT /F1 8.5 Tf 0 0 0 rg 1 0 0 1 ${x} ${y} Tm (1,00 m) Tj ET`;
  const trait = (...p: number[]) => `0.08 0.1 0.13 RG 0.8 w [] 0 d 1 J 1 j ${p[0]} ${p[1]} m ${p[2]} ${p[3]} l S`;
  const mur = '[] 0 d 0.08 0.1 0.13 rg 300 300 m 320 300 l 320 400 l 300 400 l f';
  const voir = (...l: string[]) => illisibles(lire(l.join('\n'))).map((x) => x.split(' ')[0]);
  expect(voir(mot(200, 300), trait(190, 303, 260, 303))).toEqual(['barré']);
  expect(voir(mot(200, 300), trait(190, 295, 260, 295))).toEqual([]);
  expect(voir(mur, trait(250, 350, 312, 350))).toEqual(['chaîne']);
  expect(voir(mot(200, 300), mot(210, 303))).toEqual(['mot']);
  expect(voir(trait(200, 300, 260, 300), trait(230, 280, 230, 320))).toEqual(['chaînes']);
});

it('la cloison partagée se cote à la longueur de la pièce où elle s’écrit', () => {
  const mal: string[] = [];
  for (const [nom, ouvrir] of departs) {
    ouvrir();
    const id = st().poserUnePiece(1.4, 1, 'WC')!;
    const { walls, rooms } = st();
    const part = roomParts(walls, rooms).find((p) => p.roomId === id)!;
    for (const w of part.walls) {
      const l = longueurCotee(walls, w, [part]);
      // Un mur partagé peut être coupé en deux par une cloison d'en face : un morceau est plus court, jamais plus long.
      if (l > 1.41) mal.push(`${nom} : ${l.toFixed(2)} m dans un WC de 1,40 × 1,00`);
    }
  }
  expect(mal).toEqual([]);
});

it('un tronçon que ni l’une ni l’autre pièce ne montre en entier se tait, si la face entière est déjà cotée', () => {
  const mal: string[] = [];
  for (const [nom, ouvrir] of departs) {
    ouvrir();
    const s = st();
    const garde = { walls: s.walls, openings: s.openings, rooms: s.rooms, fixtures: s.fixtures, photos: s.photos, objects: s.objects };
    for (const m of gabarits) {
      useScanStore.setState(garde);
      const id = st().poserUnePiece(m.largeur, m.profondeur, m.nom)!;
      const { walls, rooms } = st();
      const parts = roomParts(walls, rooms);
      const ecrits = lire(feuille()).mots.map((x) => x.mot);
      for (const w of walls) {
        const siennes = parts.filter((p) => p.walls.some((x) => x.id === w.id));
        if (!siennes.some((p) => p.roomId === id) || siennes.length < 2) continue;
        const entieres = siennes.map((p) => faceEntiere(w, p) ?? 0);
        const l = longueurCotee(walls, w, parts);
        const dit = (v: number) => `${v.toFixed(2).replace('.', ',')} m`;
        if (entieres.every((v) => v > l + 0.02) && ecrits.includes(dit(l)) && !walls.some((v) => v !== w && dit(longueurCotee(walls, v, parts)) === dit(l))) mal.push(`${nom}, ${m.nom} : ${dit(l)} pour des faces de ${entieres.map(dit).join(' et ')}`);
      }
    }
  }
  expect(mal).toEqual([]);
});
