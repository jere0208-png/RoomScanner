/**
 * UN LOGEMENT TRACÉ PAR UNE MAIN IMPRÉCISE SORT D'ÉQUERRE ET FERMÉ.
 *
 * Un juge a tracé cinq logements avec trois mains : 11 plans sur 15 avaient
 * le bon nombre de pièces, 2 seulement étaient justes sans reprise. Premier
 * mur penché de sept degrés, contour refermé vingt centimètres à côté,
 * couloir en biseau, façade qui dépasse du coin.
 *
 * On rejoue ici ses quinze dessins au point près, PUIS des mains tirées au
 * sort (graine fixe) : régler les seuils sur trois tirages n'apprend rien.
 * Deux façons de rater, les siennes :
 *   — celle qui ne regarde pas : départ à 10-20 points, mur penché de 3 à 8°,
 *     dix points trop court ou trop long ;
 *   — celle qui regarde : départ à 10-25 points du but, arrivée à 0-15.
 * Le geste passe par le vrai cerveau (`lireLeGeste`) et le vrai magasin ; seul
 * l'enchaînement de l'écran (`poserDuDoigt`) est redit ici.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { planFrameAngle, pointOnSeg, roomParts, type Pt } from '../src/geometry/floorplan';
import { boutTenu, lireLeGeste, MUR_TIRE_MIN_PX, suitLeMur, viser, type Accroche } from '../src/geometry/traceMurs';
import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';

type Px = [number, number];
type Trait = [Px, Px];
const st = () => useScanStore.getState();
/** L'échelle d'une feuille blanche sur un iPhone de 390 points. */
const PAR_METRE = 55;
const m = ([x, y]: Px): Pt => ({ x: (x - 195) / PAR_METRE, z: (y - 380) / PAR_METRE });

const tour = (...p: Px[]): Trait[] => p.slice(1).map((b, i) => [p[i], b]);
const LOGEMENTS: Record<string, { pieces: number; biais?: boolean; passage?: boolean; traits: Trait[] }> = {
  studio: { pieces: 2, traits: [...tour([80, 200], [320, 200], [320, 480], [80, 480], [80, 200]), [[80, 370], [190, 370]], [[190, 370], [190, 480]]] },
  t2: {
    pieces: 5,
    traits: [
      ...tour([50, 170], [350, 170], [350, 590], [50, 590], [50, 170]),
      [[50, 350], [350, 350]],
      [[50, 410], [350, 410]],
      [[200, 170], [200, 350]],
      [[180, 410], [180, 590]],
    ],
  },
  L: { pieces: 1, traits: tour([70, 180], [220, 180], [220, 340], [330, 340], [330, 560], [70, 560], [70, 180]) },
  maison: {
    pieces: 3,
    traits: [...tour([60, 180], [200, 180], [200, 220], [340, 220], [340, 560], [60, 560], [60, 180]), [[60, 380], [340, 380]], [[200, 380], [200, 560]]],
  },
  biais: { pieces: 1, biais: true, traits: tour([70, 200], [320, 200], [320, 400], [210, 540], [70, 540], [70, 200]) },
  // Second juge : la cloison d'abord, le tour ensuite ; et une cloison tirée vers un angle rentrant.
  U: {
    pieces: 3,
    traits: [...tour([50, 150], [150, 150], [150, 380], [250, 380], [250, 150], [340, 150], [340, 600], [50, 600], [50, 150]), [[50, 380], [150, 380]], [[250, 380], [340, 380]]],
  },
  refend: { pieces: 2, traits: [[[60, 360], [330, 360]], ...tour([60, 160], [330, 160], [330, 580], [60, 580], [60, 160])] },
  croix: {
    pieces: 3,
    traits: [[[60, 360], [330, 360]], ...tour([60, 160], [330, 160], [330, 580], [60, 580], [60, 160]), [[195, 160], [195, 360]]],
  },
  passage: { pieces: 2, passage: true, traits: [[[60, 360], [270, 360]], ...tour([60, 160], [330, 160], [330, 580], [60, 580], [60, 160]), [[180, 160], [180, 360]]] },
};

/** Le hasard du juge, au tirage près. */
const hasard = (graine: number) => {
  let g = graine;
  const al = () => {
    g = (g * 16807) % 2147483647;
    return g / 2147483647;
  };
  return { al, pm: (v: number) => (al() * 2 - 1) * v };
};
type Hasard = ReturnType<typeof hasard>;

/** Le chemin du doigt, dix-huit pas qui tremblent, jusqu'au point de lâcher. */
const chemin = ({ pm }: Hasard, a: Px, b: Px, tremble: number): Px[] =>
  [a, ...Array.from({ length: 18 }, (_, i): Px => {
    const f = (i + 1) / 18;
    const [tx, ty] = i < 17 ? [pm(tremble), pm(tremble)] : [0, 0];
    return [a[0] + (b[0] - a[0]) * f + tx, a[1] + (b[1] - a[1]) * f + ty];
  })];
const sansRegarder = (h: Hasard, [a, b]: Trait): Px[] => {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const s = h.al() < 0.5 ? -1 : 1;
  const da = ((3 + h.al() * 5) * Math.PI) / 180 * s;
  const q = h.al() * 6.28;
  const r = 10 + h.al() * 10;
  const a2: Px = [a[0] + Math.cos(q) * r, a[1] + Math.sin(q) * r];
  const u = Math.atan2(b[1] - a[1], b[0] - a[0]) + da;
  const L2 = L + h.pm(10);
  const t = 3 + h.al() * 4;
  h.al();
  return chemin(h, a2, [a2[0] + Math.cos(u) * L2, a2[1] + Math.sin(u) * L2], t);
};
const enRegardant = (h: Hasard, [a, b]: Trait): Px[] => {
  const autour = (p: Px, min: number, max: number): Px => {
    const q = h.al() * 6.283;
    const r = min + h.al() * (max - min);
    return [p[0] + Math.cos(q) * r, p[1] + Math.sin(q) * r];
  };
  const [a2, b2] = [autour(a, 10, 25), autour(b, 0, 15)];
  const t = 3 + h.al() * 4;
  h.al();
  return chemin(h, a2, b2, t);
};

/** Un geste, comme le calque et l'écran l'enchaînent. */
const jouer = (pts: Px[]) => {
  const t = st().traceEnCours!;
  let depuis = pts[0];
  let tire = false;
  const v = t.coins.length === 0 ? viser(m(depuis), [], st().walls, 22 / PAR_METRE) : null;
  const rail = v?.accroche === 'mur' ? st().walls.find((w) => w.id === v.murId) : undefined;
  const seuil = boutTenu(m(depuis), t.coins, PAR_METRE) ? 10 : MUR_TIRE_MIN_PX;
  for (const p of pts) {
    if (!tire && rail && suitLeMur(m(depuis), m(p), rail, PAR_METRE)) depuis = p;
    if (Math.hypot(p[0] - depuis[0], p[1] - depuis[1]) > seuil) tire = true;
  }
  const pose = m(depuis);
  const lu = lireLeGeste({
    pose,
    doigt: m(pts[pts.length - 1]),
    tire,
    coins: t.coins,
    walls: st().walls,
    parMetre: PAR_METRE,
    aimant: true,
    cadre: planFrameAngle(st().walls),
  });
  if (lu.rien) return;
  let { coins, accroches } = t;
  const poser = (ferme: boolean) => {
    if (coins.length < 2) return false;
    return !!st().poserLeTrace(coins, { ferme, epaisseur: t.epaisseur, accroche: accroches.some((a) => a === 'coin' || a === 'mur') });
  };
  const ranger = (c: Pt[], a: Accroche[]) => {
    coins = c;
    accroches = a;
    useScanStore.setState({ traceEnCours: { ...t, coins: c, accroches: a } });
  };
  if (tire && lu.depart.de === 'premier') ranger([...coins].reverse(), [...accroches].reverse());
  if (tire && lu.depart.de === 'neuf') {
    poser(false);
    ranger([lu.depart.p], [lu.depart.accroche]);
  }
  const { p, accroche } = lu.visee;
  if (accroche === 'premier') {
    if (poser(true)) ranger([], []);
    return;
  }
  const dernier = coins[coins.length - 1];
  if (dernier && Math.hypot(p.x - dernier.x, p.z - dernier.z) < 0.03) return;
  const avant = coins.length;
  ranger([...coins, p], [...accroches, accroche]);
  if (avant >= 1 && (accroche === 'coin' || accroche === 'mur')) {
    poser(false);
    ranger([], []);
  }
};

/** Ce qui cloche dans le plan, en mots ; vide : il est juste sans reprise. */
const fautes = (nom: string): string[] => {
  const { pieces, biais } = LOGEMENTS[nom];
  st().poserLeTraceEnCours();
  const { walls, rooms } = st();
  const dit: string[] = [];
  const n = roomParts(walls, rooms).filter((p) => p.surface).length;
  if (n !== pieces) dit.push(`${n} pièces au lieu de ${pieces}`);
  const penches = walls
    .map((w) => {
      const a = Math.abs((Math.atan2(w.b.z - w.a.z, w.b.x - w.a.x) * 180) / Math.PI) % 90;
      return Math.min(a, 90 - a);
    })
    .filter((a) => a > 0.3);
  // La pièce en biais n'a qu'un pan coupé, et il l'est franchement.
  if (biais) {
    if (penches.length !== 1 || penches[0] < 25) dit.push(`pans de biais ${penches.map(Math.round)}`);
  } else if (penches.length) dit.push(`murs penchés ${penches.map((a) => a.toFixed(1))}`);
  const libres = walls.flatMap((w) => [w.a, w.b].filter((p) => !walls.some((o) => o.id !== w.id && pointOnSeg(p, o.a, o.b).dist < 0.02)));
  if (libres.length > (LOGEMENTS[nom].passage ? 1 : 0)) dit.push(`${libres.length} bouts qui dépassent ou s'arrêtent court`);
  // Droit, mais ailleurs : un décroché avalé passerait pour juste.
  const perdus = LOGEMENTS[nom].traits.flat().filter((q) => {
    const c = m(q);
    return !walls.some((w) => [w.a, w.b].some((p) => Math.hypot(p.x - c.x, p.z - c.z) * PAR_METRE < 50));
  });
  if (perdus.length) dit.push(`coins perdus ${JSON.stringify(perdus)}`);
  return dit;
};

const tracer = (nom: string, graine: number, main: typeof enRegardant) => {
  st().reset();
  st().commencerAuClavier();
  useScanStore.setState({ traceEnCours: { coins: [], accroches: [], aimant: true, epaisseur: 0.14 } });
  const h = hasard(graine);
  /*
    L'œil suit ce qui est déjà dessiné : le trait d'après vise le coin où il
    est tombé, pas celui du modèle (second juge). Les cinq premiers logements
    gardent la main du premier juge.
  */
  const vus = new Map<string, Px>();
  for (const t of LOGEMENTS[nom].traits) {
    if (NOMS.includes(nom)) {
      jouer(main(h, t));
      continue;
    }
    jouer(main(h, t.map((q) => vus.get(String(q)) ?? q) as Trait));
    const bouts = [...(st().traceEnCours?.coins ?? []), ...st().walls.flatMap((w) => [w.a, w.b])].map((p): Px => [p.x * PAR_METRE + 195, p.z * PAR_METRE + 380]);
    for (const q of t) {
      const [pres] = bouts.map((b) => ({ b, d: Math.hypot(b[0] - q[0], b[1] - q[1]) })).sort((x, y) => x.d - y.d);
      if (pres && pres.d < 30) vus.set(String(q), pres.b);
    }
  }
  useAstuce.setState({ courante: null, file: [] });
  return fautes(nom);
};

const bilan = (essais: { nom: string; graine: number; main: typeof enRegardant }[]) => {
  const rates: string[] = [];
  let compte = 0;
  for (const e of essais) {
    const f = tracer(e.nom, e.graine, e.main);
    if (!f.some((x) => /pièces/.test(x))) compte++;
    if (f.length) rates.push(`${e.nom} ${e.main === enRegardant ? 'regarde' : 'à l’aveugle'} ${e.graine} : ${f.join(' ; ')}`);
  }
  return { justes: essais.length - rates.length, compte, rates };
};
const NOMS = ['studio', 't2', 'L', 'maison', 'biais'];

it('les quinze dessins du juge : quinze comptes de pièces, douze plans justes au moins', () => {
  const b = bilan(
    [1, 2, 5].flatMap((g) => NOMS.map((nom) => ({ nom, graine: g * 7919 + 1, main: g === 1 ? sansRegarder : enRegardant }))),
  );
  if (process.env.MAIN_BAVARDE) console.log(b.compte, b.justes, b.rates.join('\n'));
  expect(b.compte).toBe(15);
  expect(b.justes).toBeGreaterThanOrEqual(12);
});

/*
  Avant : 30 % et 2 % de plans justes sur trois cents tirages ; après : 91 % et
  80 %. Ce qui reste, à l'aveugle, ce sont surtout des cloisons lâchées à plus
  de 45 cm du mur : la mention dit alors « passage 0,50 m ».
*/
it.each([
  ['qui regarde', enRegardant, 0.85],
  ['qui ne regarde pas', sansRegarder, 0.7],
] as const)('des mains tirées au sort, %s', (_, main, part) => {
  const TIRAGES = Number(process.env.MAIN_TIRAGES ?? 12);
  const b = bilan(Array.from({ length: TIRAGES }, (_x, i) => i).flatMap((i) => NOMS.map((nom) => ({ nom, graine: 104729 * (i + 1) + 13, main }))));
  if (process.env.MAIN_BAVARDE) console.log(b.compte, b.justes, 'sur', TIRAGES * NOMS.length, '\n' + b.rates.join('\n'));
  expect(b.justes / (TIRAGES * NOMS.length)).toBeGreaterThanOrEqual(part);
});

it('la cloison d’abord ou vers un angle : autant de pièces que dessiné', () => {
  const TIRAGES = Number(process.env.MAIN_TIRAGES ?? 12);
  const noms = ['U', 'refend', 'croix', 'passage'];
  const b = bilan(Array.from({ length: TIRAGES }, (_x, i) => i).flatMap((i) => noms.map((nom) => ({ nom, graine: 104729 * (i + 1) + 13, main: enRegardant }))));
  if (process.env.MAIN_BAVARDE) console.log(b.compte, b.justes, 'sur', TIRAGES * noms.length, '\n' + b.rates.join('\n'));
  expect(b.justes / (TIRAGES * noms.length)).toBeGreaterThanOrEqual(0.8);
});

it('la cloison d’abord, sans trembler : deux pièces, et un seul « Annuler » défait le tour', () => {
  for (const decale of [-20, -10, 0, 10, 20]) {
    st().reset();
    st().commencerAuClavier();
    st().poserLeTrace([m([60 - decale, 360]), m([330 + decale, 360])], { ferme: false, accroche: false });
    const avant = JSON.stringify(st().walls);
    st().poserLeTrace([m([60, 160]), m([330, 160]), m([330, 580]), m([60, 580])], { ferme: true, accroche: false });
    const pieces = roomParts(st().walls, st().rooms);
    expect([decale, pieces.length, pieces.every((p) => p.surface?.exact)]).toEqual([decale, 2, true]);
    expect(st().walls.every((w) => Math.min(Math.abs(w.a.x - w.b.x), Math.abs(w.a.z - w.b.z)) < 1e-6)).toBe(true);
    st().undo();
    expect(JSON.stringify(st().walls)).toBe(avant);
  }
});

describe('les règles, une à une', () => {
  const FACADE = [
    { id: 'n', type: 'wall' as const, a: { x: 0, z: 0 }, b: { x: 6, z: 0 }, height: 2.5, yCenter: 1.25, auNu: true },
    { id: 'o', type: 'wall' as const, a: { x: 0, z: 0 }, b: { x: 0, z: 5 }, height: 2.5, yCenter: 1.25, auNu: true },
    { id: 'e', type: 'wall' as const, a: { x: 6, z: 0 }, b: { x: 6, z: 5 }, height: 2.5, yCenter: 1.25, auNu: true },
  ];
  const tirer = (pose: Pt, doigt: Pt, coins: Pt[] = [], walls = FACADE) =>
    lireLeGeste({ pose, doigt, tire: true, coins, walls, parMetre: PAR_METRE, aimant: true, cadre: 0 });
  const TROIS = [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 5 }];

  it('refermer : autour du premier coin, un seul résultat', () => {
    const quatre = [...TROIS, { x: 0, z: 5 }];
    for (const [dx, dy] of [[4, 6], [24, 12], [10, 26], [-20, 22], [-21, -30], [0, 38]]) {
      const v = tirer(quatre[3], { x: dx / PAR_METRE, z: dy / PAR_METRE }, quatre, []).visee;
      expect([dx, dy, v.accroche]).toEqual([dx, dy, 'premier']);
    }
  });

  it('le côté parallèle au premier mur s’arrête d’aplomb du premier coin, même trente points à côté', () => {
    for (const dx of [-30, -12, 15, 30]) {
      const v = tirer(TROIS[2], { x: dx / PAR_METRE, z: 5.1 }, TROIS, []).visee;
      expect(v.p.x).toBeCloseTo(0, 9);
      expect(v.p.z).toBeCloseTo(5, 9);
    }
  });

  it('les deux côtés d’un rectangle se lisent pareil : le mur qui referme aussi', () => {
    const quatre = [...TROIS, { x: 0, z: 5 }];
    expect(tirer(TROIS[1], { x: 4, z: 5 }, TROIS.slice(0, 2), []).visee.longueur).toBeCloseTo(5, 9);
    expect(tirer(quatre[3], { x: 0.05, z: 0.1 }, quatre, []).visee.longueur).toBeCloseTo(5, 9);
  });

  it('tirée vers un angle, la cloison arrive droite : c’est son départ qui glisse', () => {
    const L = [...FACADE, { ...FACADE[0], id: 'r', a: { x: 2, z: 0 }, b: { x: 2, z: 2 } }, { ...FACADE[0], id: 's', a: { x: 2, z: 2 }, b: { x: 6, z: 2 } }];
    for (const px of [10, 15, 20, 24]) {
      const g = tirer({ x: 0.03, z: 2 + px / PAR_METRE }, { x: 1.93, z: 2.05 }, [], L);
      expect([px, g.visee.accroche, g.visee.p.z]).toEqual([px, 'coin', 2]);
      expect(g.origine!.z).toBeCloseTo(2, 6);
      expect(g.depart).toMatchObject({ de: 'neuf', p: g.origine });
    }
    // Partie juste à côté de l'angle, elle part de lui.
    const pres = tirer({ x: 2.4, z: 2.35 }, { x: 5.9, z: 2.5 }, [], L.filter((w) => w.id !== 's'));
    expect([pres.origine, pres.depart]).toMatchObject([{ x: 2, z: 2 }, { accroche: 'coin' }]);
    // Une vraie diagonale jusqu'au même angle reste une diagonale.
    expect(tirer({ x: 0.03, z: 3.5 }, { x: 1.95, z: 2.05 }, [], L).origine!.z).toBeGreaterThan(3.3);
  });

  it('un réduit d’un mètre a bien quatre côtés : son troisième coin n’est pas le premier', () => {
    const wc = [{ x: 0, z: 0 }, { x: 0.9, z: 0 }, { x: 0.9, z: 1.5 }];
    const wcCouche = [{ x: 0, z: 0 }, { x: 1.5, z: 0 }, { x: 1.5, z: 0.9 }];
    expect(tirer(wc[2], { x: 0.05, z: 1.45 }, wc, []).visee.accroche).not.toBe('premier');
    expect(tirer(wcCouche[2], { x: 0.05, z: 0.8 }, wcCouche, []).visee.p.z).toBeCloseTo(0.9, 9);
  });

  it('une longue cloison tirée de travers arrive droite, quelle que soit sa longueur', () => {
    for (const degres of [2, 5, 8, 11]) {
      const g = tirer({ x: 0, z: 2 }, { x: 6, z: 2 + 6 * Math.tan((degres * Math.PI) / 180) });
      expect(g.visee.accroche).toBe('mur');
      expect(g.visee.p.z).toBeCloseTo(g.origine!.z, 9);
    }
  });

  it('un vrai pan de biais reste de biais ; un petit décroché, lui, est droit', () => {
    for (const degres of [15, 20, 30, 60, 75]) {
      const a = (degres * Math.PI) / 180;
      const v = tirer({ x: 0, z: 0 }, { x: 4 * Math.cos(a), z: 4 * Math.sin(a) }, [], []).visee;
      expect((Math.atan2(v.p.z, v.p.x) * 180) / Math.PI).toBeCloseTo(degres, 6);
    }
    const marche = tirer({ x: 4, z: 0 }, { x: 4.2, z: 0.7 }, [{ x: 0, z: 0 }, { x: 4, z: 0 }], []).visee;
    expect(marche.p.x).toBeCloseTo(4, 9);
  });

  it('la place d’un départ se compte de l’angle le plus proche, au nu, ronde', () => {
    // Un mur de 14 au coin (7 de nu), une cloison de 14 à venir (7 encore).
    const g = tirer({ x: 1.345, z: 0.1 }, { x: 1.345, z: 2 });
    expect(g.repere).toMatchObject({ distance: 1.2, libre: false });
    expect(g.origine!.x).toBeCloseTo(1.34, 9);
    // De l'autre côté du milieu, l'autre angle ; et un mur seul se compte de son bout.
    expect(tirer({ x: 5, z: 0.1 }, { x: 5, z: 2 }).repere!.coin.x).toBeCloseTo(6, 9);
    expect(tirer({ x: 2, z: 0.1 }, { x: 2, z: 2 }, [], [FACADE[0]]).repere).toMatchObject({ libre: true });
  });
});
