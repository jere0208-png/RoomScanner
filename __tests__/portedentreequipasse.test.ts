/**
 * LA PORTE D'ENTRÉE VA DANS L'ENTRÉE (choix 93, voté).
 *
 * Le séjour créé d'abord reçoit la porte du logement ; la pièce « Entrée »
 * ajoutée ensuite n'avait qu'une porte intérieure, et l'on entrait chez soi par
 * le séjour. Commencé par un placard, un balcon puis des toilettes, on entrait
 * par les toilettes. La porte passe à la pièce où l'on entre vraiment — sauf si
 * quelqu'un l'a déplacée ou réglée, ou si aucun mur n'y donne dehors.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { MODELES_DE_PIECE } from '../src/screens/result/AddRoomSheet';
import { checkPlan } from '../src/geometry/diagnostics';
import { insidePoly, roomParts, segLength, type Pt } from '../src/geometry/floorplan';
import { hasard } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
const poser = (nom: string, ou?: { mur?: string; doigt?: Pt }) => {
  const m = MODELES_DE_PIECE.find((x) => x.nom === nom)!;
  return st().poserUnePiece(m.largeur, m.profondeur, m.nom, ou)!;
};
const neuf = (...noms: string[]) => {
  st().commencerAuClavier();
  return noms.map((n) => poser(n));
};
const nom = (id: string) => st().rooms.find((r) => r.id === id)?.name ?? '';
/** Chaque porte : les deux côtés, sondés. « dehors » si aucune pièce n'y est. */
const portes = () => {
  const sols = roomParts(st().walls, st().rooms).map((p) => ({ id: p.roomId, pts: p.surface?.pts ?? [] }));
  const ou = (p: Pt) => nom(sols.find((s) => s.pts.length > 2 && insidePoly(p, s.pts))?.id ?? '') || 'dehors';
  // Une porte-fenêtre descend au sol : on y passe aussi, vers le balcon.
  const sol = Math.min(...st().walls.map((w) => w.yCenter - w.height / 2));
  return st().openings.filter((o) => o.type !== 'window' || o.yCenter - o.height / 2 - sol < 0.15).map((o) => {
    const l = segLength(o);
    const n = { x: (-(o.b.z - o.a.z) / l) * 0.2, z: ((o.b.x - o.a.x) / l) * 0.2 };
    const m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
    return { id: o.id, entre: [ou({ x: m.x + n.x, z: m.z + n.z }), ou({ x: m.x - n.x, z: m.z - n.z })].sort().join(' / ') };
  });
};
const dehors = () => portes().filter((p) => /dehors/.test(p.entre));
const ENTRE = (x: string) => [x, 'dehors'].sort().join(' / ');
/** De dehors, on atteint chaque pièce par ses portes ; rend celles qu'on n'atteint pas. */
const enfermees = () => {
  const vus = new Set(['dehors']);
  for (let n = 0; n !== vus.size; ) {
    n = vus.size;
    for (const p of portes()) {
      const [a, b] = p.entre.split(' / ');
      if (vus.has(a) || vus.has(b)) vus.add(a).add(b);
    }
  }
  return st().rooms.map((r) => r.name).filter((x) => !vus.has(x));
};

it.each([
  [['Séjour', 'Entrée']],
  [['Séjour', 'Chambre', 'Cuisine', 'Entrée']],
  [['Cuisine', 'Chambre', 'Séjour', 'Salle de bains', 'WC', 'Entrée']],
  [['Chambre', 'Entrée']],
])('%s : une seule porte donne dehors, et c’est celle de l’entrée ; un passage la relie au reste', (noms) => {
  neuf(...noms);
  expect(dehors().map((p) => p.entre)).toEqual([ENTRE('Entrée')]);
  expect(portes().some((p) => /Entrée/.test(p.entre) && !/dehors/.test(p.entre))).toBe(true);
  expect(enfermees()).toEqual([]);
  expect(checkPlan(st().walls, st().rooms, st().openings).filter((i) => i.severity === 'alerte')).toEqual([]);
});

it.each([
  [['Placard', 'Balcon', 'WC', 'Séjour'], 'Séjour'],
  [['Placard', 'Balcon', 'WC', 'Couloir', 'Séjour'], 'Couloir'],
  [['WC', 'Séjour', 'Entrée'], 'Entrée'],
  [['Chambre', 'Séjour', 'Cuisine'], 'Séjour'],
  // Le séjour garde la sienne quand vient un couloir : on y entre déjà vraiment.
  [['Séjour', 'Couloir'], 'Séjour'],
])('%s : on entre par %s', (noms, par) => {
  neuf(...noms);
  expect(dehors().map((p) => p.entre)).toEqual([ENTRE(par)]);
  expect(enfermees()).toEqual([]);
});

it('un seul « Annuler » rend la porte au séjour, « Refaire » la repasse', () => {
  neuf('Séjour');
  const avant = { o: st().openings, r: st().rooms };
  poser('Entrée');
  expect(dehors().map((p) => p.entre)).toEqual([ENTRE('Entrée')]);
  st().undo();
  expect(st().openings).toEqual(avant.o);
  expect(st().rooms).toEqual(avant.r);
  st().redo();
  expect(dehors().map((p) => p.entre)).toEqual([ENTRE('Entrée')]);
});

const TOUCHEE: Record<string, (id: string) => void> = {
  glissée: (id) => st().moveOpening(id, 1.5),
  cotée: (id) => st().coterOuverture(id, { largeur: 0.83, hauteur: 2.04, depuis: 1.2 } as never),
  'sur un autre mur': (id) => {
    const o = st().openings.find((x) => x.id === id)!;
    const w = st().walls.filter((x) => Math.abs(x.a.x - x.b.x) < 0.01 !== Math.abs(o.a.x - o.b.x) < 0.01)[0];
    st().deplacerOuverture(id, { x: w.a.x * 0.3 + w.b.x * 0.7, z: w.a.z * 0.3 + w.b.z * 0.7 });
  },
  élargie: (id) => st().resizeOpening(id, 0.9),
  'à un autre modèle': (id) => void st().choisirLaPorte(id, 'entree'),
  retournée: (id) => st().flipBattant(id, 'pivot'),
  peinte: (id) => st().setTeintePorte(id, '#aa3311'),
};
it.each(Object.keys(TOUCHEE))('%s, elle reste où la personne l’a mise', (quoi) => {
  neuf('Séjour');
  const [{ id }] = dehors();
  const avant = JSON.stringify(st().openings);
  TOUCHEE[quoi](id);
  expect(JSON.stringify(st().openings)).not.toBe(avant);
  poser('Entrée');
  expect(dehors().filter((p) => p.id === id).map((p) => p.entre)).toEqual([ENTRE('Séjour')]);
  expect(enfermees()).toEqual([]);
});

it('touchée puis rendue d’un « Annuler », elle passe comme si de rien n’était', () => {
  neuf('Séjour');
  st().moveOpening(dehors()[0].id, 1.5);
  st().undo();
  poser('Entrée');
  expect(dehors().map((p) => p.entre)).toEqual([ENTRE('Entrée')]);
});

it('l’entrée glissée ailleurs garde sa porte dehors ; retirée, le logement en a encore une', () => {
  const [sejour, entree] = neuf('Séjour', 'Entrée');
  st().moveRoom(entree, 6, 0);
  st().moveRoom(entree, -6, 0);
  expect(dehors().some((p) => p.entre === ENTRE('Entrée'))).toBe(true);
  st().removeRoom(entree);
  expect(dehors().length).toBeGreaterThan(0);
  expect(nom(sejour)).toBe('Séjour');
});

it('les logements tout prêts gardent leur porte : personne ne l’a posée là pour l’app', () => {
  for (const ouvrir of [() => st().ouvrirExemple(), () => st().ouvrirLogement('studio'), () => st().ouvrirLogement('t2'), () => st().ouvrirLogement('t3')]) {
    ouvrir();
    const avant = dehors().map((p) => p.id);
    poser('Entrée');
    expect(dehors().map((p) => p.id)).toEqual(expect.arrayContaining(avant));
  }
});

it('deux cents suites au hasard : toujours une porte dehors, jamais dans les toilettes dès qu’il y a mieux, personne d’enfermé', () => {
  const mal: string[] = [];
  for (let g = 1; g <= 200; g++) {
    const h = hasard(g * 7919);
    for (let i = 0; i < 9; i++) h();
    const noms = Array.from({ length: 2 + Math.floor(h() * 6) }, () => MODELES_DE_PIECE[Math.floor(h() * MODELES_DE_PIECE.length)].nom);
    neuf(...noms);
    const la = dehors().map((p) => p.entre);
    const vraies = st().rooms.filter((r) => !/balcon|placard/i.test(r.name));
    if (vraies.length === 0) continue;
    if (la.length === 0) mal.push(`${noms.join(' > ')} : aucune porte dehors`);
    if (enfermees().filter((x) => !/balcon|placard/i.test(x)).length > 0) mal.push(`${noms.join(' > ')} : ${enfermees().join(', ')} sans accès`);
    const mieux = noms.some((n) => /Entrée|Couloir|Séjour/.test(n));
    if (mieux && la.length === 1 && /WC|bains/.test(la[0])) mal.push(`${noms.join(' > ')} : ${la.join()}`);
  }
  expect(mal).toEqual([]);
}, 60000);
