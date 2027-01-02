/**
 * CE QUE L'APP DIT ET FAIT D'UNE PORTE QUI GLISSE — relevé du patron
 * (02/01/2027) : « un vrai système intelligent qui s'adapte […] en offrant la
 * possibilité de modifier facilement à sa guise ». Elle cherche d'abord seule ;
 * un conseil ne sort que s'il sert, avec le bouton qui le fait.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { epaisseurDe, segLength, type WallSeg } from '../src/geometry/floorplan';
import { caissonsDeFace, caissonsDuMur } from '../src/geometry/modelesOuvertures';
import { dansUnMurClair } from '../src/geometry/natureMurs';
import { conseilDeLaPorte } from '../src/geometry/placeDesOuvertures';
import { ceQuElleA } from '../src/ui/motDeLaPiece';

const st = () => useScanStore.getState();
const baie = (id: string) => st().openings.find((o) => o.id === id)!;
const conseil = (id: string) => conseilDeLaPorte(baie(id), st().walls, st().openings, st().rooms);
const mur = (id: string, ax: number, bx: number, extra: Partial<WallSeg> = {}): WallSeg => ({ id, type: 'wall', a: { x: ax, z: 0 }, b: { x: bx, z: 0 }, height: 2.5, yCenter: 1.25, epaisseur: 0.1, ...extra }) as WallSeg;
const porte = (x0: number, x1: number, extra: Partial<WallSeg> = {}): WallSeg => ({ id: 'p', type: 'door', a: { x: x0, z: 0 }, b: { x: x1, z: 0 }, height: 2.04, yCenter: 1.02, modele: 'galandage', pivot: 'a', ...extra }) as WallSeg;
const seul = (murs: WallSeg[], o: WallSeg) => useScanStore.setState({ walls: murs, openings: [o], rooms: [], objects: [], fixtures: [], adaptee: null, past: [] } as never);

describe('une porte à galandage sur un mur droit', () => {
  it('une cloison de 10 cm qui a la place : pas un mot', () => {
    seul([mur('m', 0, 4)], porte(2, 2.83));
    expect(conseil('p')).toBeNull();
  });

  it('un mur de 7 cm : on propose de l’épaissir, et un appui le fait pour tous ses morceaux', () => {
    seul([mur('m', 0, 1.9, { epaisseur: 0.07 }), mur('n', 1.9, 4, { epaisseur: 0.07 })], porte(2, 2.83));
    const c = conseil('p')!;
    expect(c.epaissir?.sort()).toEqual(['m', 'n']);
    st().epaissirPourLeCaisson(c.epaissir!);
    expect(st().walls.map(epaisseurDe)).toEqual([0.1, 0.1]);
    expect(conseil('p')).toBeNull();
  });

  it('un mur porteur : prévenu, pas bloqué', () => {
    seul([mur('m', 0, 4, { nature: 'porteur', epaisseur: 0.2 })], porte(2, 2.83));
    expect(conseil('p')).toMatchObject({ mot: expect.stringContaining('Mur porteur'), modele: 'coulissante' });
    expect(baie('p').modele).toBe('galandage');
  });

  it('pas de quoi se ranger d’un côté : elle se range de l’autre, seule', () => {
    seul([mur('m', 0, 4)], porte(0.3, 1.13));
    st().choisirLaPorte('p', 'galandage');
    expect(baie('p').pivot).toBe('b');
    expect(segLength(baie('p'))).toBeCloseTo(0.83, 3);
    expect(conseil('p')).toBeNull();
  });

  it('demander l’autre côté, sans assez de mur : la porte se décale pour l’y ranger', () => {
    seul([mur('m', 0, 4)], porte(0.3, 1.13, { pivot: 'b' }));
    st().flipBattant('p', 'pivot');
    expect(baie('p').pivot).toBe('a');
    expect(segLength(baie('p'))).toBeCloseTo(0.83, 3);
    expect(Math.min(baie('p').a.x, baie('p').b.x)).toBeGreaterThan(0.75);
    expect(conseil('p')).toBeNull();
  });

  it('aucune place de ce côté, même décalée : rien ne bouge, et c’est dit', () => {
    seul([mur('m', 0, 4)], porte(0.3, 1.13, { pivot: 'b', regles: ['place'] }));
    st().flipBattant('p', 'pivot');
    expect(baie('p').pivot).toBe('b');
    expect(st().adaptee).toMatchObject({ id: 'p', rienDeFait: true });
  });

  it('vu de face, son caisson est du côté où elle se range ; une double en a deux', () => {
    const A = { A: { x: 0, z: 0 }, ux: 1, uz: 0 };
    const face = (o: WallSeg) => caissonsDeFace(o, A, [mur('m', 0, 6)], [o]).map((c) => c.map((x) => Number(x.toFixed(2))));
    expect(face(porte(2, 2.83))).toEqual([[1.17, 2]]);
    expect(face(porte(2, 2.83, { pivot: 'b' }))).toEqual([[2.83, 3.66]]);
    expect(face(porte(2, 3.66))).toEqual([[1.17, 2], [3.66, 4.49]]);
    expect(face(porte(2, 2.83, { modele: 'coulissante' }))).toEqual([]);
  });
});

it('le caisson se lit aussi sur le pan de mur d’à côté, où la porte n’est pas : on y percerait', () => {
  const murs = [mur('m', 0, 1.9), mur('n', 1.9, 4), mur('loin', 0, 4, { a: { x: 0, z: 2 }, b: { x: 4, z: 2 } })];
  const face = (w: WallSeg) => ({ A: w.a, ux: 1, uz: 0, len: segLength(w) });
  const lus = (w: WallSeg) => caissonsDuMur(face(w), w, 0, murs, [porte(2, 2.83)]).map((q) => [q.de, q.a, q.y0, q.y1].map((x) => Number(x.toFixed(2))));
  expect(lus(murs[0])).toEqual([[1.17, 1.9, 0, 2.04]]);
  expect(lus(murs[1])).toEqual([[0, 0.1, 0, 2.04]]);
  expect(lus(murs[2])).toEqual([]);
});

it('le caisson se trace à l’encre dans une cloison claire, en blanc dans le noir', () => {
  const trait = [{ x: 1.2, z: 0.03 }, { x: 2, z: 0.03 }];
  expect(dansUnMurClair(trait, [mur('m', 0, 4, { nature: 'cloison' })])).toBe(true);
  expect(dansUnMurClair(trait, [mur('m', 0, 4, { nature: 'porteur' })])).toBe(false);
  expect(dansUnMurClair(trait, [mur('m', 0, 4)])).toBe(false);
});

describe('la porte du WC ajouté sous le Bureau de l’exemple', () => {
  const pose = () => {
    st().ouvrirExemple();
    const id = st().poserUnePiece(1.4, 1, 'WC', { mur: 'sud#2' })!;
    return { id, e: ceQuElleA(st(), id).entree! };
  };
  const milieu = (o: WallSeg) => ({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 });

  it('glissée trop loin, elle s’arrête au bout du mur commun, et l’app dit pourquoi', () => {
    const { id, e } = pose();
    const c = milieu(baie(e));
    const mot = st().deplacerOuverture(e, { x: c.x - 0.9, z: c.z });
    expect(mot).toContain('dehors');
    expect(ceQuElleA(st(), id).entree).toBe(e);
  });

  it('« La mettre là » : elle y va, et le WC retrouve un accès', () => {
    const { id, e } = pose();
    const c = milieu(baie(e));
    st().deplacerOuverture(e, { x: c.x - 0.9, z: c.z }, true);
    expect(milieu(baie(e)).x).toBeLessThan(c.x - 0.5);
    const acces = ceQuElleA(st(), id).entree;
    expect(acces).toBeTruthy();
    expect(acces).not.toBe(e);
  });

  it('à galandage, menée à côté : celle qui reste au WC se range encore, et l’app le dit', () => {
    const { id, e } = pose();
    st().choisirLaPorte(e, 'galandage');
    const c = milieu(baie(e));
    const mot = st().deplacerOuverture(e, { x: c.x - 1.3, z: c.z }, true);
    const reste = ceQuElleA(st(), id).entree!;
    expect(reste).not.toBe(e);
    expect(mot).toContain('une porte y reste');
    expect([conseil(e)?.manque, conseil(reste)?.manque]).toEqual([undefined, undefined]);
  });
});
