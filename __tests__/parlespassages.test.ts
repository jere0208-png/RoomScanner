/**
 * ON ENTRE PAR LE SÉJOUR, L'ENTRÉE OU LE COULOIR (choix 94, voté).
 *
 * Constat (02/01/2027) : Séjour, Chambre, Salle de bains, puis Cuisine : elle se
 * collait à la chambre parce que le logement restait plus ramassé, et l'on
 * traversait la chambre pour dîner. Une tuile touchée cherche d'abord une place
 * contre une pièce de passage. Quand elle n'y va pas, c'est qu'il n'y en a pas :
 * l'épreuve touche elle-même chaque mur de ces pièces, et aucun ne fait mieux.
 * `SUITES=10` : dix fois plus de suites.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { MODELES_DE_PIECE } from '../src/screens/result/AddRoomSheet';
import { checkPlan } from '../src/geometry/diagnostics';
import { eclatsDe } from '../src/geometry/placeDePiece';
import { roomUse } from '../src/geometry/nfc15100';
import { insidePoly, roomParts, segLength, type Pt } from '../src/geometry/floorplan';
import { hasard } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
const PLANS: Record<string, () => void> = {
  vierge: () => st().commencerAuClavier(),
  exemple: () => st().ouvrirExemple(),
  studio: () => st().ouvrirLogement('studio'),
  t2: () => st().ouvrirLogement('t2'),
  t3: () => st().ouvrirLogement('t3'),
};
const FOIS = Number(process.env.SUITES ?? 1);
const passage = (r: { name: string; kind?: never }) => ['circulation', 'sejour'].includes(roomUse(r.name, (r as { kind?: never }).kind));
const estPassage = (id: string) => st().rooms.some((r) => r.id === id && passage(r as never));

/** Où mènent ses portes, sondées des deux côtés ; « dehors » si l'une y donne. */
const parOu = (id: string): string[] => {
  const sols = roomParts(st().walls, st().rooms).map((p) => ({ id: p.roomId, pts: p.surface?.pts ?? [] }));
  const ou = (p: Pt) => sols.find((s) => s.pts.length > 2 && insidePoly(p, s.pts))?.id ?? 'dehors';
  return st().openings.filter((o) => o.type !== 'window').flatMap((o) => {
    const l = segLength(o);
    const n = { x: (-(o.b.z - o.a.z) / l) * 0.2, z: ((o.b.x - o.a.x) / l) * 0.2 };
    const m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
    const [c, d] = [ou({ x: m.x + n.x, z: m.z + n.z }), ou({ x: m.x - n.x, z: m.z - n.z })];
    return c === id ? [d] : d === id ? [c] : [];
  });
};
const maux = () => checkPlan(st().walls, st().rooms, st().openings).filter((i) => i.severity === 'alerte' || i.kind === 'murCourt').length + eclatsDe(st().walls).length;
const aires = () => new Map(roomParts(st().walls, st().rooms).map((p) => [p.roomId, p.surface?.area ?? 0]));

/** Un mur d'une pièce de passage où cette tuile se poserait juste, et avec sa porte vers elle. */
const placeOubliee = (m: (typeof MODELES_DE_PIECE)[number]): string | null => {
  const depart = st();
  const [mal, tailles] = [maux(), aires()];
  for (const r of depart.rooms.filter((x) => passage(x as never)))
    for (const mur of r.wallIds ?? []) {
      if (depart.rooms.filter((x) => x.wallIds?.includes(mur)).length !== 1) continue;
      const id = st().poserUnePiece(m.largeur, m.profondeur, m.nom, { mur })!;
      const ici = aires();
      const juste = maux() <= mal && Math.abs((ici.get(id) ?? 0) - m.largeur * m.profondeur) < 0.02 && [...tailles].every(([x, a]) => Math.abs((ici.get(x) ?? 0) - a) < 0.02);
      const bien = juste && parOu(id).some((x) => depart.rooms.some((y) => y.id === x && passage(y as never)));
      useScanStore.setState(depart);
      if (bien) return `${r.name}, mur ${r.wallIds!.indexOf(mur)}`;
    }
  return null;
};

const bilan = { posees: 0, parUnPassage: 0, sansPlace: 0, etendue: 0, plans: 0 };
afterAll(() => {
  if (process.env.BILAN) console.log(JSON.stringify(bilan));
});
const TUILES = MODELES_DE_PIECE.filter((m) => !/balcon|placard/i.test(m.nom));
const jouer = (plan: string, noms: string[]): string[] => {
  PLANS[plan]();
  const mal: string[] = [];
  noms.forEach((nom, k) => {
    const m = MODELES_DE_PIECE.find((x) => x.nom === nom)!;
    const avant = st();
    const id = st().poserUnePiece(m.largeur, m.profondeur, m.nom)!;
    if (!TUILES.includes(m) || !avant.rooms.some((r) => passage(r as never))) return;
    bilan.posees++;
    const par = parOu(id);
    if (par.some(estPassage)) {
      bilan.parUnPassage++;
      return;
    }
    const apres = st();
    useScanStore.setState(avant);
    const oubli = placeOubliee(m);
    useScanStore.setState(apres);
    if (oubli) mal.push(`${plan}, ${noms.slice(0, k + 1).join(' > ')} : par ${par.map((x) => apres.rooms.find((r) => r.id === x)?.name ?? x).join(' et ') || 'nulle part'}, quand il y avait ${oubli}`);
    else bilan.sansPlace++;
  });
  const xs = st().walls.flatMap((w) => [w.a.x, w.b.x]);
  const zs = st().walls.flatMap((w) => [w.a.z, w.b.z]);
  bilan.etendue += Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
  bilan.plans++;
  return mal;
};

it('les logements qu’on compose d’ordinaire : ni cuisine ni chambre derrière une chambre', () => {
  const quatre = ['Séjour', 'Chambre', 'Cuisine', 'Salle de bains'];
  const ordres = quatre.flatMap((a) => quatre.flatMap((b) => quatre.flatMap((c) => quatre.map((d) => [a, b, c, d])))).filter((o) => new Set(o).size === 4);
  const mal = ordres.flatMap((o) => [['WC', 'Entrée'], ['Chambre', 'Bureau', 'WC']].flatMap((fin) => jouer('vierge', [...o, ...fin])));
  expect(mal).toEqual([]);
});

it.each(Object.keys(PLANS))('des suites au hasard : %s', (plan) => {
  const mal: string[] = [];
  for (let g = 1; g <= (plan === 'vierge' ? 40 : 10) * FOIS; g++) {
    const h = hasard(g * 7919);
    for (let i = 0; i < 9; i++) h();
    const noms = Array.from({ length: 2 + Math.floor(h() * 7) }, () => MODELES_DE_PIECE[Math.floor(h() * MODELES_DE_PIECE.length)].nom);
    mal.push(...jouer(plan, plan === 'vierge' ? ['Séjour', ...noms] : noms));
  }
  expect(mal).toEqual([]);
}, 60000);

/** Les meubles contre une porte, à moins de quarante centimètres d'elle, d'un côté ou de l'autre. */
const meublesEnTravers = () =>
  st().openings.filter((o) => o.type === 'door').flatMap((o) => {
    const l = segLength(o);
    const [u, n] = [{ x: (o.b.x - o.a.x) / l, z: (o.b.z - o.a.z) / l }, { x: -(o.b.z - o.a.z) / l, z: (o.b.x - o.a.x) / l }];
    return st().objects.filter((m) =>
      [-0.35, -0.2, 0.2, 0.35].some((h) => [0.15, 0.35, 0.5, 0.65, 0.85].some((k) => {
        const d = { x: o.a.x + u.x * l * k + n.x * h - m.transform[12], z: o.a.z + u.z * l * k + n.z * h - m.transform[14] };
        return Math.abs(d.x * m.transform[0] + d.z * m.transform[2]) < m.width / 2 && Math.abs(d.x * m.transform[8] + d.z * m.transform[10]) < m.depth / 2;
      })),
    );
  }).length;

/** Cinq mètres de large : dans le T3, le seul pan qui les ait est celui de la cuisine, meublé d'un bout à l'autre. */
const secondSejour = (m: (typeof MODELES_DE_PIECE)[number]) => m.nom === 'Séjour';

/** Ce que l'app perce au bout de la tuile posée dans un logement tout prêt. */
it.each(Object.keys(PLANS).filter((p) => p !== 'vierge'))('dans un logement déjà fait (%s), une tuile donne sur le séjour ou l’entrée, jamais sur le bureau', (plan) => {
  const par = TUILES.map((m) => {
    PLANS[plan]();
    const id = st().poserUnePiece(m.largeur, m.profondeur, m.nom)!;
    // Ni meuble en travers de sa porte, ni pastille : le WC de l'exemple s'ouvrait dans la plante verte.
    return [m.nom, parOu(id).filter(estPassage).length > 0, maux(), secondSejour(m) ? 0 : meublesEnTravers()];
  });
  PLANS[plan]();
  const [mal, travers] = [maux(), meublesEnTravers()];
  expect(par).toEqual(TUILES.map((m) => [m.nom, true, mal, secondSejour(m) ? 0 : travers]));
});

it('des toilettes et une salle de bains donnent sur l’entrée plutôt que sur le séjour, quand elle a la place', () => {
  for (const nom of ['WC', 'Salle de bains']) {
    for (const plan of ['t3', 'vierge']) {
      PLANS[plan]();
      if (plan === 'vierge') for (const n of ['Séjour', 'Couloir']) st().poserUnePiece(...(({ largeur, profondeur }) => [largeur, profondeur] as const)(MODELES_DE_PIECE.find((m) => m.nom === n)!), n);
      const m = MODELES_DE_PIECE.find((x) => x.nom === nom)!;
      const id = st().poserUnePiece(m.largeur, m.profondeur, m.nom)!;
      expect([plan, nom, parOu(id).map((x) => st().rooms.find((r) => r.id === x)?.name)]).toEqual([plan, nom, [plan === 't3' ? 'Entrée' : 'Couloir']]);
    }
  }
});
