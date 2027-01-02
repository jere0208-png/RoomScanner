/**
 * TOUTE SUITE DE PIÈCES DONNE UN PLAN JUSTE — le tiroir, touché dans n'importe quel ordre.
 *
 * Constat (02/01/2027) : Séjour, Chambre, Cuisine, Salle de bains, puis Balcon
 * ou Placard : la pièce s'arrêtait à dix centimètres de sa voisine. Deux murs se
 * superposaient, le contrôle passait au rouge, et suivre son conseil ouvrait la
 * pièce. On ne regardait que le mur partagé, jamais les trois autres côtés.
 * Ici : des suites au hasard qui se rejouent (graine), sur un plan vierge et sur
 * chaque logement, avec toutes les pièces du menu et des tailles quelconques.
 * `SUITES=10` : dix fois plus de suites.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { MODELES_DE_PIECE } from '../src/screens/result/AddRoomSheet';
import { ceQuElleA, motDeLaPiece } from '../src/ui/motDeLaPiece';
import { astuce, useAstuce } from '../src/ui/astuce';
import { checkPlan } from '../src/geometry/diagnostics';
import { perceeDans } from '../src/geometry/apresLeGeste';
import { estUnPlacard } from '../src/geometry/baiesDeLaPiece';
import { eclatsDe } from '../src/geometry/placeDePiece';
import { roomParts, segLength, type Pt } from '../src/geometry/floorplan';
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
type Ou = { mur: string } | { doigt: Pt } | undefined;
type Pas = { nom: string; l: number; p: number; ou: Ou };

const aires = () => new Map(roomParts(st().walls, st().rooms).map((p) => [p.roomId, p.surface?.area ?? 0]));
/** Ce qui met le contrôle au rouge, et tout éclat, même signalé en gris. */
const rouges = () => [
  ...checkPlan(st().walls, st().rooms, st().openings).filter((i) => i.severity === 'alerte' || i.kind === 'murCourt').map((i) => i.message),
  ...eclatsDe(st().walls).map((w) => `éclat de ${(segLength(w) * 100).toFixed(0)} cm`),
];
/** Deux murs qui se longent à moins de trente-cinq centimètres : ils devraient n'en faire qu'un. */
const fentes = () => {
  const murs = st().walls.filter((w) => w.type === 'wall' && segLength(w) > 0.02);
  return murs.flatMap((v, i) =>
    murs.slice(i + 1).flatMap((w) => {
      const L = segLength(v);
      const u = { x: (v.b.x - v.a.x) / L, z: (v.b.z - v.a.z) / L };
      if (Math.abs((w.b.x - w.a.x) * u.x + (w.b.z - w.a.z) * u.z) / segLength(w) < 0.99) return [];
      const t = (p: Pt) => (p.x - v.a.x) * u.x + (p.z - v.a.z) * u.z;
      const commun = Math.min(L, Math.max(t(w.a), t(w.b))) - Math.max(0, Math.min(t(w.a), t(w.b)));
      const e = Math.abs((w.a.x - v.a.x) * u.z - (w.a.z - v.a.z) * u.x);
      return commun > 0.05 && e < 0.35 ? [`deux murs à ${(e * 100).toFixed(0)} cm`] : [];
    }),
  );
};
/** La façade d'un placard accolé donne dans une pièce, et jamais dehors. */
const placardsDehors = () =>
  st().rooms.flatMap((r) => {
    if (!estUnPlacard(r.name)) return [];
    const quoi = ceQuElleA(st(), r.id);
    return quoi.accolee && quoi.dehors ? [`${r.name} : ${motDeLaPiece(r.name, quoi)}`] : [];
  });

/** Joue une suite ; rend ce qui cloche à la fin, ou après chaque pièce (`pasAPas`). */
const jouer = (plan: string, suite: (k: number) => Pas | null, pasAPas: boolean): string[] => {
  PLANS[plan]();
  const avant = new Set([...rouges(), ...fentes()]);
  const voulues = aires();
  const noms: string[] = [];
  for (let k = 0; ; k++) {
    const pas = suite(k);
    if (pas) {
      const id = st().poserUnePiece(pas.l, pas.p, pas.nom, pas.ou);
      noms.push(`${pas.nom} ${pas.l} × ${pas.p}${pas.ou ? ('mur' in pas.ou ? ' contre un mur' : ' au doigt') : ''}`);
      if (!id) return [`${plan}, ${noms.join(' > ')} : rien de posé`];
      voulues.set(id, pas.l * pas.p);
      if (!pas.ou && st().rooms.length > 1 && !ceQuElleA(st(), id).accolee) return [`${plan}, ${noms.join(' > ')} : aucun mur partagé`];
    }
    if (pas && !pasAPas) continue;
    const ici = aires();
    const mal = [
      ...[...rouges(), ...fentes()].filter((m) => !avant.has(m)),
      ...placardsDehors(),
      ...[...voulues].filter(([id, v]) => Math.abs((ici.get(id) ?? 0) - v) > 0.02).map(([id, v]) => `${st().rooms.find((r) => r.id === id)?.name} : ${ici.get(id)?.toFixed(2)} m² pour ${v.toFixed(2)}`),
    ];
    if (mal.length > 0) return [`${plan}, ${noms.join(' > ')} : ${mal.join(' ; ')}`];
    if (!pas) return [];
  }
};

/** De deux à neuf pièces ; une sur cinq à une taille quelconque ; `chemins` : contre un mur touché, ou au doigt. */
const auHasard = (graine: number, chemins: boolean) => {
  const h = hasard(graine);
  for (let i = 0; i < 9; i++) h();
  const n = 2 + Math.floor(h() * 8);
  return (k: number): Pas | null => {
    if (k >= n) return null;
    const m = MODELES_DE_PIECE[Math.floor(h() * MODELES_DE_PIECE.length)];
    const [surMesure, a, b, comment, x, z] = [h() < 0.2, h(), h(), h(), h(), h()];
    const cote = (t: number) => Math.round((0.7 + t * 5) * 100) / 100;
    const murs = st().walls.filter((w) => w.type === 'wall');
    const [xs, zs] = [murs.flatMap((w) => [w.a.x, w.b.x]), murs.flatMap((w) => [w.a.z, w.b.z])];
    const entre = (v: number[], t: number) => Math.min(...v) - 1.5 + t * (Math.max(...v) - Math.min(...v) + 3);
    const ou: Ou = !chemins || murs.length === 0 || comment < 0.3 ? undefined : comment < 0.65 ? { mur: murs[Math.floor(x * murs.length)].id } : { doigt: { x: entre(xs, x), z: entre(zs, z) } };
    return { nom: m.nom, l: surMesure ? cote(a) : m.largeur, p: surMesure ? cote(b) : m.profondeur, ou };
  };
};
const controler = (plan: string, n: number, chemins: boolean) => {
  const mal: string[] = [];
  for (let g = 1; g <= n * FOIS; g++) {
    const graine = g * 7919 + (chemins ? 1 : 0);
    if (jouer(plan, auHasard(graine, chemins), false).length > 0) mal.push(`graine ${graine}, ${jouer(plan, auHasard(graine, chemins), true)[0]}`);
  }
  expect(mal).toEqual([]);
};

const tuiles = (...noms: string[]) => (k: number): Pas | null => {
  const m = MODELES_DE_PIECE.find((x) => x.nom === noms[k]);
  return m ? { nom: m.nom, l: m.largeur, p: m.profondeur, ou: undefined } : null;
};

it('les deux suites signalées, et les dix-huit ordres essayés ce jour-là', () => {
  const quatre = ['Séjour', 'Chambre', 'Cuisine', 'Salle de bains'];
  const ordres = quatre.flatMap((a) => quatre.flatMap((b) => quatre.flatMap((c) => quatre.map((d) => [a, b, c, d])))).filter((o) => new Set(o).size === 4);
  const mal = ordres.flatMap((o) => [['Balcon'], ['Placard'], ['Placard', 'Balcon'], ['WC', 'Balcon', 'Placard']].flatMap((fin) => jouer('vierge', tuiles(...o, ...fin), true)));
  expect(mal).toEqual([]);
});

it.each([
  // Sur l'ancien code : le placard ouvrait dehors, 1,40 m de portes sur la façade.
  [['Séjour', 'Cuisine', 'Chambre', 'Salle de bains', 'WC', 'Balcon', 'Placard']],
  // Et ici, « Deux murs se superposent ».
  [['Séjour', 'WC', 'Salle de bains', 'Buanderie', 'Chambre']],
])('signalée ensuite : %s', (noms) => {
  for (const plan of Object.keys(PLANS)) expect(jouer(plan, tuiles(...noms), true)).toEqual([]);
  jouer('vierge', tuiles(...noms), false);
  for (const r of st().rooms.filter((x) => estUnPlacard(x.name))) expect(motDeLaPiece(r.name, ceQuElleA(st(), r.id))).toBe('Placard posé');
});

it('sur un plan vierge, cent cinquante suites au hasard', () => controler('vierge', 150, false), 60000);
it.each(['exemple', 'studio', 't2', 't3'])('ajoutées au logement tout prêt : %s', (plan) => controler(plan, 20, false));
it.each(Object.keys(PLANS))('contre le mur touché, ou lâchées au doigt : %s', (plan) => controler(plan, 15, true));

describe('le placard', () => {
  it('s’ouvre vers le logement, sur toute sa largeur : ni vers la salle d’eau s’il y a mieux, ni dehors', () => {
    for (const autres of [['Séjour'], ['Salle de bains', 'Chambre'], ['WC', 'Salle de bains', 'Entrée'], ['Cuisine', 'Couloir', 'Salle de bains'], ['Séjour', 'Chambre', 'Cuisine', 'Salle de bains']]) {
      expect(jouer('vierge', tuiles(...autres, 'Placard'), true)).toEqual([]);
      const placard = st().rooms.at(-1)!;
      const facade = st().openings.find((o) => o.placard && placard.wallIds!.some((id) => perceeDans(o, st().walls.find((w) => w.id === id)!, st().walls)))!;
      const mur = st().walls.find((w) => placard.wallIds!.includes(w.id) && perceeDans(facade, w, st().walls))!;
      const voisine = st().rooms.find((r) => r.id !== placard.id && r.wallIds!.includes(mur.id));
      expect([autres.join(), voisine?.name]).toEqual([autres.join(), expect.stringMatching(/Séjour|Chambre|Entrée|Couloir/)]);
      // Toute la largeur de la cloison : entre la cuisine et le couloir, il n'en reste que 97 cm.
      expect(segLength(facade)).toBeGreaterThan(Math.min(1.1, segLength(mur) - 0.25));
    }
  });

  it('le bandeau le nomme, et passe devant « Annulé : … »', () => {
    jouer('vierge', tuiles('Séjour', 'Placard'), false);
    const { id, name } = st().rooms.at(-1)!;
    expect(motDeLaPiece(name, ceQuElleA(st(), id))).toBe('Placard posé');
    useAstuce.setState({ courante: null, file: [] });
    astuce('Annulé : ajout de la pièce', { famille: 'historique' });
    astuce('Placard posé', { famille: 'piece' });
    expect(useAstuce.getState().courante?.texte).toBe('Placard posé');
  });

  it.each(['double', 'coulissante', 'porte'] as const)('sa porte changée pour « %s » garde une largeur de placard', (cle) => {
    jouer('vierge', tuiles('Séjour', 'Placard'), false);
    const entree = ceQuElleA(st(), st().rooms.at(-1)!.id).entree!;
    st().choisirLaPorte(entree, 'porte');
    if (cle === 'double') {
      st().setModeleOuverture(entree, 'double');
      expect(segLength(st().openings.find((o) => o.id === entree)!)).toBeGreaterThan(1.1);
    }
    st().choisirLaPorte(entree, cle);
    const l = segLength(st().openings.find((o) => o.id === entree)!);
    if (cle === 'porte') expect(l).toBeCloseTo(0.83, 2);
    else expect(l).toBeGreaterThan(1.1);
  });
});

describe('un plan dessiné a quand même deux murs qui se doublent', () => {
  const doubler = (ecart: number) => {
    jouer('vierge', tuiles('Séjour', 'Chambre', 'Cuisine'), false);
    const x = Math.max(...st().walls.flatMap((w) => [w.a.x, w.b.x]));
    const mur = st().walls.find((w) => w.a.x === x && w.b.x === x)!;
    const z = Math.min(mur.a.z, mur.b.z) + 0.5;
    st().addRoomRect({ x: x + ecart, z }, { x: x + ecart + 3.14, z: z + 1.54 }, 'Balcon', { seule: true });
  };
  it.each([0.05, 0.1, 0.18, 0.24])('à %s m : le conseil ne parle pas de détection, et son bouton ramène au vert, d’un seul « Annuler »', (ecart) => {
    doubler(ecart);
    const avant = aires();
    const constats = checkPlan(st().walls, st().rooms, st().openings).filter((i) => i.severity === 'alerte');
    expect(constats.map((i) => i.message)).toContain('Deux murs se superposent');
    expect(constats.map((i) => i.hint).join()).not.toMatch(/supprimez|détection/);
    const murs = st().walls;
    expect(st().remettreDAplomb(constats[0].remettre!.wallIds)).toBe(true);
    expect([...rouges(), ...fentes()]).toEqual([]);
    for (const [id, a] of avant) expect(aires().get(id)).toBeCloseTo(a, 1);
    st().undo();
    expect(st().walls.map((w) => w.id)).toEqual(murs.map((w) => w.id));
  });

  it('un bout de mur qui ne tient à rien se retire d’un bouton ; un décrochement voulu ne se signale pas', () => {
    jouer('vierge', tuiles('Séjour'), false);
    const w = st().walls[0];
    useScanStore.setState({ walls: [...st().walls, { ...w, id: 'mur-bout', a: { x: 9, z: 9 }, b: { x: 9.2, z: 9 } }] });
    const [constat] = checkPlan(st().walls, st().rooms);
    expect(constat.message).toBe('Un bout de mur de 20 cm ne ferme aucune pièce');
    expect(st().remettreDAplomb(constat.remettre!.wallIds)).toBe(true);
    expect(checkPlan(st().walls, st().rooms)).toEqual([]);
    st().commencerAuClavier();
    // Un L dont le retour fait vingt centimètres.
    st().addRoomPolygone([[0, 0], [4, 0], [4, 3], [2, 3], [2, 3.2], [0, 3.2]].map(([x, z]) => ({ x, z })));
    expect(checkPlan(st().walls, st().rooms)).toEqual([]);
  });
});
