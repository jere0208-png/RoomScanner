/**
 * UNE LONGUEUR TAPÉE POUSSE LA PIÈCE D'À CÔTÉ, ELLE NE LA ROGNE PLUS (choix 80).
 *
 * 5,20 tapé au mur nord du séjour mangeait vingt-sept centimètres de la chambre,
 * sans un mot, quand l'écran « Cotes » la poussait. Les deux disent maintenant la
 * même chose. Coincée (un passage la retient, le plan est de biais), la pièce
 * cède comme avant, et l'app le dit.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';
import { longueurCotee, pointOnSeg, roomParts, segLength, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { superposes } from '../tools/epreuves/superposes';

const st = () => useScanStore.getState();
const mot = () => useAstuce.getState().courante?.texte ?? '';
const parts = () => roomParts(st().walls, st().rooms);
const mur = (id: string) => st().walls.find((w) => w.id === id)!;
const lue = (id: string) => longueurCotee(st().walls, mur(id), parts());
const nomDe = (id: string) => st().rooms.find((r) => r.id === id)?.name ?? '';
const aire = (nom: string) => parts().find((p) => nomDe(p.roomId).startsWith(nom))!.surface!.area;
const boite = (pts: Pt[]) => ({ x0: Math.min(...pts.map((p) => p.x)), x1: Math.max(...pts.map((p) => p.x)), z0: Math.min(...pts.map((p) => p.z)), z1: Math.max(...pts.map((p) => p.z)) });
const contenu = () => JSON.stringify([st().walls, st().openings, st().rooms, st().fixtures, st().objects, st().ceiling], (_, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v));
/** Les baies qui ne sont plus dans un mur. */
const dansLeVide = () =>
  st().openings.filter((o) => [o.a, o.b].some((p) => Math.min(...st().walls.map((w) => pointOnSeg(p, w.a, w.b).dist)) > 0.02)).map((o) => o.id);

const piece = (id: string, x: number, z: number, L: number, P: number) =>
  [[x, z, x + L, z], [x + L, z, x + L, z + P], [x + L, z + P, x, z + P], [x, z + P, x, z]].map((s, i) => ({
    id: `${id}-${i + 1}`, type: 'wall' as const, a: { x: s[0], z: s[1] }, b: { x: s[2], z: s[3] }, height: 2.5, yCenter: 1.25, roomId: id,
  }));

/** Quatre pièces relevées, en carré, qui partagent leurs refends ; un couloir en travers, en bas. */
const releve = (deg = 0) => {
  const c = Math.cos((deg * Math.PI) / 180);
  const s = Math.sin((deg * Math.PI) / 180);
  const t = (p: Pt) => ({ x: p.x * c - p.z * s, z: p.x * s + p.z * c });
  const m = (id: string, ax: number, az: number, bx: number, bz: number, refend = false): WallSeg => ({
    id, type: 'wall', a: t({ x: ax, z: az }), b: t({ x: bx, z: bz }), height: 2.5, yCenter: 1.25, ...(refend ? { deuxFaces: true } : {}),
  });
  st().reset();
  useScanStore.setState({
    screen: 'result', dirty: true, cleDuReleve: 'releve',
    walls: [
      m('n1', 0, 0, 4, 0), m('n2', 4, 0, 7, 0), m('e1', 7, 0, 7, 3), m('e2', 7, 3, 7, 5), m('s2', 7, 5, 4, 5), m('s1', 4, 5, 0, 5),
      m('o2', 0, 5, 0, 3), m('o1', 0, 3, 0, 0), m('v1', 4, 0, 4, 3, true), m('v2', 4, 3, 4, 5, true), m('h1', 0, 3, 4, 3, true), m('h2', 4, 3, 7, 3, true),
      m('e3', 7, 5, 7, 6.2), m('s3', 7, 6.2, 0, 6.2), m('o3', 0, 6.2, 0, 5),
    ],
    rooms: [
      { id: 'a', name: 'Séjour', wallIds: ['n1', 'v1', 'h1', 'o1'] }, { id: 'b', name: 'Chambre', wallIds: ['n2', 'e1', 'h2', 'v1'] },
      { id: 'c', name: 'Cuisine', wallIds: ['h1', 'v2', 's1', 'o2'] }, { id: 'd', name: 'Bureau', wallIds: ['h2', 'e2', 's2', 'v2'] },
      { id: 'k', name: 'Couloir', wallIds: ['s1', 's2', 'e3', 's3', 'o3'] },
    ].map((r) => ({ ...r, floor: null })) as never,
    openings: [
      { ...m('porte', 4, 1, 4, 1.83), type: 'door', height: 2.04, yCenter: 1.02 },
      { ...m('porteCuisine', 1, 5, 1.83, 5), type: 'door', height: 2.04, yCenter: 1.02 },
      { ...m('porteBureau', 5, 5, 5.83, 5), type: 'door', height: 2.04, yCenter: 1.02 },
    ] as never,
  });
};

const PLANS: Record<string, () => void> = {
  'l’exemple': () => st().ouvrirExemple(),
  'le studio': () => st().ouvrirLogement('studio'),
  'le T2': () => st().ouvrirLogement('t2'),
  'le T3': () => st().ouvrirLogement('t3'),
  'un plan relevé': () => releve(),
};

beforeEach(() => useAstuce.setState({ courante: null, file: [] }));

describe('dans l’exemple', () => {
  beforeEach(() => st().ouvrirExemple());

  it.each([5.2, 4.8, 6, 4])('%s m au mur nord du séjour : la chambre et la salle d’eau gardent leur taille, et viennent d’un bloc', (L) => {
    const avant = { chambre: aire('Chambre'), eau: aire('Salle'), bureau: aire('Bureau') };
    const objets = new Map(st().objects.map((o) => [o.id, o.transform[12]]));
    const plan = contenu();
    const pas = L - 4.93;
    st().setWallLength('nord', L, { auNu: false });
    expect(lue('nord')).toBeCloseTo(L, 3);
    expect([aire('Chambre'), aire('Salle'), aire('Bureau')].map((v) => v.toFixed(2))).toEqual(Object.values(avant).map((v) => v.toFixed(2)));
    // Ses meubles et sa fenêtre l'ont suivie.
    const chambre = st().rooms.find((r) => r.name === 'Chambre')!.id;
    const siens = st().objects.filter((o) => o.roomId === chambre);
    expect(siens.length).toBeGreaterThan(2);
    for (const o of siens) expect(o.transform[12] - objets.get(o.id)!).toBeCloseTo(pas, 3);
    expect(st().openings.find((o) => o.id === 'fenetre-chambre')!.a.x).toBeCloseTo(6 + pas, 3);
    // Les portes du refend sont restées dans le refend, qui est resté droit.
    for (const id of ['porte-chambre', 'porte-sde']) expect(st().openings.find((o) => o.id === id)!.a.x).toBeCloseTo(5 + pas, 3);
    expect(dansLeVide()).toEqual([]);
    expect(superposes(st().walls)).toEqual([]);
    // L'entrée passe sous le séjour et sous le bureau : elle seule s'étire, et l'app la nomme.
    // À 4 m, son passage de 1,40 m ne tient plus entre les deux murs (1,33) : il se réduit, et c'est dit aussi.
    expect(mot()).toBe(L === 4 ? 'Passage réduit à 1,29\u00A0m. Entrée change aussi de taille.' : 'Entrée change aussi de taille.');
    st().undo();
    expect(contenu()).toBe(plan);
  });

  it('4,00 tapé au refend lui-même : la chambre s’allonge, la salle d’eau recule avec sa fenêtre', () => {
    const eau = aire('Salle');
    st().setWallLength('refend', 4);
    expect(segLength(mur('refend'))).toBeCloseTo(4, 6);
    expect(aire('Salle')).toBeCloseTo(eau, 2);
    expect(aire('Séjour')).toBeCloseTo(20.36, 2);
    expect(st().openings.find((o) => o.id === 'fenetre-sde')!.a.z).toBeCloseTo(4.9, 3);
    expect(mot()).toBe('');
  });

  it('l’entrée tenue par son passage ne peut pas suivre le bureau qui rétrécit : elle cède, et l’app le dit', () => {
    st().setWallLength('sejour-sud', 2.2, { auNu: false });
    expect(lue('sejour-sud')).toBeCloseTo(2.2, 3);
    expect(superposes(st().walls)).toEqual([]);
    expect(mot()).toBe('Entrée change aussi de taille.');
  });

  it('dix retouches et un aller-retour rendent le plan, sans un mur de plus', () => {
    const n = st().walls.length;
    for (let i = 1; i <= 10; i++) st().setWallLength('nord', 4.93 + i * 0.05, { auNu: false });
    st().setWallLength('nord', 4.93, { auNu: false });
    expect(st().walls).toHaveLength(n);
    expect(aire('Séjour')).toBeCloseTo(20.36, 2);
    expect(aire('Chambre')).toBeCloseTo(10.34, 2);
  });
});

it('à l’étage, le rez-de-chaussée ne bouge pas', () => {
  st().ouvrirExemple();
  const bas = st();
  const e = (id: string) => `haut-${id}`;
  useScanStore.setState({
    niveauCourant: 1,
    walls: [...bas.walls, ...bas.walls.map((w) => ({ ...w, id: e(w.id), niveau: 1 }))],
    openings: [...bas.openings, ...bas.openings.map((o) => ({ ...o, id: e(o.id), niveau: 1, ...(o.parentId ? { parentId: e(o.parentId) } : {}) }))],
    rooms: [...bas.rooms, ...bas.rooms.map((r) => ({ ...r, id: e(r.id), name: `${r.name} du haut`, wallIds: r.wallIds?.map(e), niveau: 1 }))],
  });
  const dessous = () => JSON.stringify([st().walls, st().openings].map((l) => l.filter((w) => !w.niveau)));
  const [plan, rdc, chambre] = [contenu(), dessous(), aire('Chambre du haut')];
  st().setWallLength('haut-nord', 5.2, { auNu: false });
  expect(dessous()).toBe(rdc);
  expect(aire('Chambre du haut')).toBeCloseTo(chambre, 2);
  expect(mur('haut-est').a.x).toBeCloseTo(8.27, 3);
  expect(mot()).toBe('Entrée du haut change aussi de taille.');
  st().undo();
  expect(contenu()).toBe(plan);
});

it('de biais, la voisine cède comme avant, et l’app le dit', () => {
  releve(23);
  st().setWallLength('n1', 4.3);
  expect(segLength(mur('n1'))).toBeCloseTo(4.3, 3);
  expect(superposes(st().walls)).toEqual([]);
  expect(mot()).toMatch(/changent? aussi de taille\./);
});

it('une façade sans personne derrière : rien à dire', () => {
  st().reset();
  useScanStore.setState({ screen: 'result', walls: piece('s', 0, 0, 4, 3) as never, rooms: [{ id: 's', name: 'Séjour', floor: null, wallIds: ['s-1', 's-2', 's-3', 's-4'] }] as never });
  st().setWallLength('s-1', 4.6);
  expect(segLength(mur('s-1'))).toBeCloseTo(4.6, 6);
  expect(mot()).toBe('');
});

describe.each(Object.entries(PLANS))('%s, chaque mur', (nom, ouvrir) => {
  it('tient sa cote, sans mur double, sans baie perdue, et nul ne change de taille au-delà sans que l’app le dise', () => {
    ouvrir();
    const ids = st().walls.filter((w) => st().rooms.some((r) => r.wallIds?.includes(w.id))).map((w) => w.id);
    const fautes: string[] = [];
    let pousses = 0;
    for (const id of ids) for (const d of [-0.4, -0.12, 0.15, 0.5, 1.3]) {
      ouvrir();
      useAstuce.setState({ courante: null, file: [] });
      const [plan, avant, w, voulue] = [contenu(), parts(), mur(id), lue(id) + d];
      if (voulue < 0.6) continue;
      const couche = Math.abs(w.b.x - w.a.x) > Math.abs(w.b.z - w.a.z);
      const k = couche ? 'x' : 'z';
      const bout = Math.max(w.a[k], w.b[k]);
      const objets = new Map(st().objects.map((o) => [o.id, { x: o.transform[12], z: o.transform[14] }]));
      st().setWallLength(id, voulue, { auNu: false });
      const cas = `${id} ${d}`;
      const dire = (x: string) => fautes.push(`${cas} : ${x}`);
      if (superposes(st().walls).length) dire(superposes(st().walls).join(', '));
      if (dansLeVide().length) dire(`baies dans le vide ${dansLeVide()}`);
      if (!mur(id)) dire('le mur touché a disparu');
      else if (Math.abs(lue(id) - voulue) > 0.01 && !/en tout|l’ouverture de ce mur|trop court pour les portes/.test(mot())) dire(`lu ${lue(id).toFixed(2)} pour ${voulue.toFixed(2)}`);
      for (const p of avant) {
        const q = parts().find((x) => x.roomId === p.roomId);
        if (!p.surface || !q?.surface) continue;
        if (p.surface.exact && !q.surface.exact) dire(`${nomDe(p.roomId)} n'est plus fermée`);
        const [b0, b1] = [boite(p.surface.pts), boite(q.surface.pts)];
        const derriere = (couche ? b0.x0 : b0.z0) > bout - 0.1;
        if (!derriere) continue;
        if (Math.abs(p.surface.area - q.surface.area) > 0.01) {
          if (!/de taille/.test(mot())) dire(`${nomDe(p.roomId)} a changé de taille sans un mot`);
          continue;
        }
        const [dx, dz] = [b1.x0 - b0.x0, b1.z0 - b0.z0];
        if (Math.abs(dx) + Math.abs(dz) < 0.01) continue;
        pousses++;
        for (const o of st().objects.filter((x) => x.roomId === p.roomId)) {
          const a = objets.get(o.id)!;
          if (Math.hypot(o.transform[12] - a.x - dx, o.transform[14] - a.z - dz) > 0.01) dire(`${o.id} n'a pas suivi ${nomDe(p.roomId)}`);
        }
      }
      if (contenu() !== plan) {
        st().undo();
        if (contenu() !== plan) dire('un « Annuler » ne défait pas tout');
      }
    }
    expect(fautes).toEqual([]);
    // Au studio, le séjour enveloppe la salle d'eau : il n'y a que la cloison à bouger.
    if (nom !== 'le studio') expect(pousses).toBeGreaterThan(0);
  });
});
