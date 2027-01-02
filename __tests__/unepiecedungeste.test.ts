/**
 * UNE PIÈCE D'UN GESTE (choix 50) : les huit cas du carnet, une épreuve chacun.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { insidePoly, niveauDe, roomParts, segLength, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { DEHORS, piecesOuvertes } from '../src/geometry/placeDesOuvertures';
import { perceeDans } from '../src/geometry/apresLeGeste';
import { battantsDesPortes, dansLeBattant } from '../src/geometry/passage';
import { ceQuElleA, motDeLaPiece } from '../src/ui/motDeLaPiece';

const st = () => useScanStore.getState();
const piece = (nom: string) => st().rooms.find((r) => r.name === nom)!;
const contour = (id: string) => roomParts(st().walls, st().rooms).find((p) => p.roomId === id)!.surface!;
const cotes = (nom: string) => {
  const s = contour(piece(nom).id);
  const q = s.nu ?? s.pts;
  const e = (k: 'x' | 'z') => Math.max(...q.map((p) => p[k])) - Math.min(...q.map((p) => p[k]));
  return `${e('x').toFixed(2)} × ${e('z').toFixed(2)}${s.exact ? '' : ' ouverte'}`;
};
const cadre = (nom: string) => {
  const q = contour(piece(nom).id).pts;
  return { x0: Math.min(...q.map((p) => p.x)), x1: Math.max(...q.map((p) => p.x)), z0: Math.min(...q.map((p) => p.z)), z1: Math.max(...q.map((p) => p.z)) };
};
const mursDe = (nom: string) => st().walls.filter((w) => piece(nom).wallIds!.includes(w.id));
const baiesDe = (nom: string) => st().openings.filter((o) => mursDe(nom).some((w) => perceeDans(o, w, st().walls)));
const communs = (a: string, b: string) => piece(a).wallIds!.filter((id) => piece(b).wallIds!.includes(id));
const surLAutre = (a: Pt[], b: Pt[]) => {
  const e = (k: 'x' | 'z'): [number, number] => [
    Math.max(Math.min(...a.map((p) => p[k])), Math.min(...b.map((p) => p[k]))) + 0.03,
    Math.min(Math.max(...a.map((p) => p[k])), Math.max(...b.map((p) => p[k]))) - 0.03,
  ];
  const [[x0, x1], [z0, z1]] = [e('x'), e('z')];
  if (x1 <= x0 || z1 <= z0) return false;
  for (let i = 0; i <= 15; i++)
    for (let j = 0; j <= 15; j++) {
      const p = { x: x0 + ((x1 - x0) * i) / 15, z: z0 + ((z1 - z0) * j) / 15 };
      if (insidePoly(p, a) && insidePoly(p, b)) return true;
    }
  return false;
};
const recouvertes = () => {
  const c = roomParts(st().walls, st().rooms).filter((p) => (p.surface?.pts.length ?? 0) > 2);
  return c.flatMap((a, i) => c.slice(i + 1).filter((b) => niveauDe(a.walls[0]) === niveauDe(b.walls[0]) && surLAutre(a.surface!.pts, b.surface!.pts)).map((b) => `${a.roomId} ${b.roomId}`));
};
const relever = (id: string, pts: Pt[]) =>
  useScanStore.setState({
    walls: [...st().walls, ...pts.map((a, i) => ({ id: `${id}${i}`, type: 'wall', a, b: pts[(i + 1) % pts.length], height: 2.5, yCenter: 1.25, roomId: id }) as WallSeg)],
    rooms: [...st().rooms, { id, name: id, floor: null, wallIds: pts.map((_, i) => `${id}${i}`) }],
  } as never);
const rect = (x: number, z: number, L: number, P: number): Pt[] => [{ x, z }, { x: x + L, z }, { x: x + L, z: z + P }, { x, z: z + P }];
const baie = (id: string, type: 'door' | 'window', a: Pt, b: Pt, plus = {}) =>
  useScanStore.setState({ openings: [...st().openings, { id, type, a, b, height: type === 'door' ? 2.04 : 1.15, yCenter: type === 'door' ? 1.02 : 1.52, ...plus } as WallSeg] });
const mot = (nom: string) => motDeLaPiece(nom, ceQuElleA(st(), piece(nom).id));
const photo = () => JSON.stringify([st().walls, st().openings, st().rooms, st().fixtures, st().objects]);
const meuble = (id: string, roomId: string, x: number, z: number, width: number, depth: number) =>
  useScanStore.setState({
    objects: [...st().objects, { id, category: 'storage', roomId, width, height: 0.8, depth, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0.4, z, 1] }],
  } as never);

beforeEach(() => st().reset());

describe('un appartement, pièce par pièce', () => {
  it('un appui par pièce : chacune touche le logement, a sa porte, sa fenêtre si elle en veut une, et ses cotes', () => {
    st().poserUnePiece(5, 4, 'Séjour');
    for (const [nom, l, p] of [['Chambre', 3.4, 3], ['Cuisine', 3.2, 2.6], ['Salle de bains', 2.4, 2], ['Entrée', 2, 1.5], ['WC', 1.4, 1]] as const) {
      st().poserUnePiece(l, p, nom);
      expect(cotes(nom)).toBe(`${l.toFixed(2)} × ${p.toFixed(2)}`);
    }
    expect(cotes('Séjour')).toBe('5.00 × 4.00');
    expect(recouvertes()).toEqual([]);
    for (const nom of ['Chambre', 'Cuisine', 'Salle de bains', 'Entrée', 'WC']) {
      expect([nom, baiesDe(nom).some((o) => o.type === 'door')]).toEqual([nom, true]);
      expect([nom, baiesDe(nom).filter((o) => o.type === 'window').length]).toEqual([nom, nom === 'Entrée' || nom === 'WC' ? 0 : 1]);
    }
    // On n'entre pas dans une chambre par les toilettes.
    expect(communs('Chambre', 'Séjour').length).toBeGreaterThan(0);
    // Chaque porte s'ouvre chez l'une des deux pièces qu'elle relie.
    for (const o of st().openings.filter((x) => x.type === 'door')) expect(st().rooms.map((x) => x.id)).toContain(o.roomId);
  });

  it('au hasard, touchées ou glissées : rien ne se recouvre, aucune fenêtre ne donne dans une pièce', () => {
    let g = 17;
    const r = () => (g = (g * 1103515245 + 12345) % 2147483648) / 2147483648;
    const m = (a: number, b: number) => Math.round((a + r() * (b - a)) * 20) / 20;
    for (let k = 0; k < 40; k++) {
      st().reset();
      if (k % 2) st().poserUnePiece(m(3, 6), m(3, 5), 'Séjour');
      else relever('Séjour', k % 4 ? rect(0, 0, m(3, 6), m(3, 5)) : [{ x: 0, z: 0 }, { x: 5, z: 0 }, { x: 5, z: 2 }, { x: 3, z: 2 }, { x: 3, z: 4 }, { x: 0, z: 4 }]);
      for (let n = 0; n < 6; n++) {
        const mur = r() < 0.3 ? st().walls[Math.floor(r() * st().walls.length)].id : null;
        const doigt = mur === null && r() < 0.6 ? { x: m(-5, 10), z: m(-5, 9) } : undefined;
        const noms = ['Chambre', 'Cuisine', 'WC', 'Bureau', 'Couloir'];
        st().poserUnePiece(m(1, 5), m(1, 4), noms[n % 5], { mur, doigt });
        expect([k, n, recouvertes()]).toEqual([k, n, []]);
      }
      for (const o of st().openings.filter((x) => x.type === 'window')) {
        const q = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
        const u = { x: (o.b.x - o.a.x) / segLength(o), z: (o.b.z - o.a.z) / segLength(o) };
        const dans = (s: number) => st().rooms.some((x) => insidePoly({ x: q.x - u.z * s, z: q.z + u.x * s }, contour(x.id).pts));
        expect([k, o.id, dans(0.3) && dans(-0.3)]).toEqual([k, o.id, false]);
      }
    }
  });
});

it('cas 1 : aucune place, elle se pose à côté sans rien recouvrir, sa porte dehors ; à l’accrochage, la porte passe sur la cloison', () => {
  relever('Séjour', rect(0, 0, 5, 4));
  // Une fenêtre sur chaque mur, d'un bout à l'autre : rien ne s'y accole.
  rect(0, 0, 5, 4).forEach((a, i, c) => baie(`f${i}`, 'window', a, c[(i + 1) % 4]));
  st().poserUnePiece(3.4, 3, 'Chambre');
  expect(recouvertes()).toEqual([]);
  expect(communs('Chambre', 'Séjour')).toEqual([]);
  expect(st().openings.map((o) => o.type).sort()).toEqual(['door', 'window', 'window', 'window', 'window', 'window']);
  expect(mot('Chambre')).toBe('Chambre posée à côté. Glissez-la contre un mur.');
  // Une fenêtre part ; on la glisse contre ce mur-là, à dix centimètres près.
  useScanStore.setState({ openings: st().openings.filter((o) => o.id !== 'f1') });
  const c = cadre('Chambre');
  st().moveRoom(piece('Chambre').id, 5.2 - c.x0, 0.3 - c.z0, true);
  expect(communs('Chambre', 'Séjour')).toHaveLength(1);
  expect(baiesDe('Chambre').map((o) => o.type).sort()).toEqual(['door', 'window']);
  expect(mot('Chambre')).toBe('Chambre posée');
  expect(st().openings.filter((o) => o.type === 'door')).toHaveLength(1);
  st().undo();
  expect(communs('Chambre', 'Séjour')).toEqual([]);
  expect(baiesDe('Chambre').map((o) => o.type).sort()).toEqual(['door', 'window']);
});

it('cas 1 bis : glissée ailleurs, sa porte et sa fenêtre la suivent ; sa teinte aussi ; réglée à la main, elle reste où on l’a mise', () => {
  st().poserUnePiece(5, 4, 'Séjour');
  st().poserUnePiece(3.4, 3, 'Chambre', { doigt: { x: 7, z: 1.5 } });
  expect(cadre('Chambre').x0).toBeGreaterThan(4);
  const avant = baiesDe('Chambre').map((o) => o.id);
  expect(avant).toHaveLength(2);
  const c = cadre('Chambre');
  const s = cadre('Séjour');
  st().moveRoom(piece('Chambre').id, s.x0 - c.x0, s.z1 + 0.1 - c.z0, true);
  expect(communs('Chambre', 'Séjour')).toHaveLength(1);
  expect(baiesDe('Chambre').map((o) => o.type).sort()).toEqual(['door', 'window']);
  // Celles du Séjour n'ont pas bougé ; aucune pièce sans accès, et l'on entre encore dans le logement.
  const plan = () => [...piecesOuvertes(st().walls, st().openings, st().rooms)];
  expect(plan()).toEqual(expect.arrayContaining([DEHORS, piece('Chambre').id, piece('Séjour').id]));
  const porte = baiesDe('Chambre').find((o) => o.type === 'door')!;
  st().setTeintePorte(porte.id, '#112233');
  const c2 = cadre('Chambre');
  st().moveRoom(piece('Chambre').id, s.x1 + 0.1 - c2.x0, s.z0 - c2.z0, true);
  // Peinte, c'est encore la sienne : elle suit, avec sa teinte.
  expect(baiesDe('Chambre').find((o) => o.id === porte.id)!.teintePorte).toBe('#112233');
  expect(mot('Chambre')).toBe('Chambre posée');
  // Retournée à la main : la pièce repart, elle ne se refait plus.
  st().flipBattant(porte.id, 'pivot');
  const { pivot } = st().openings.find((o) => o.id === porte.id)!;
  const c3 = cadre('Chambre');
  st().moveRoom(piece('Chambre').id, 0, 0.4, true);
  expect(cadre('Chambre').z0).not.toBeCloseTo(c3.z0, 2);
  expect(st().openings.find((o) => o.id === porte.id)?.pivot).toBe(pivot);
});

it('cas 2 : le mur à fenêtre est évité ; une porte qui attend sert de porte, on n’en perce pas une seconde', () => {
  relever('Séjour', rect(0, 0, 6, 4));
  baie('fenetre', 'window', { x: 2, z: 0 }, { x: 3.2, z: 0 });
  baie('porte', 'door', { x: 0, z: 1.5 }, { x: 0, z: 2.33 });
  st().poserUnePiece(3.4, 3, 'Chambre');
  expect(cadre('Chambre').x1).toBeLessThan(0.1);
  expect(st().openings.filter((o) => o.type === 'door').map((o) => o.id)).toEqual(['porte']);
  expect(mot('Chambre')).toBe('Chambre posée');
  // Tenue au doigt devant la fenêtre, elle va au plus près, jamais devant.
  st().poserUnePiece(3, 2.6, 'Bureau', { doigt: { x: 2.6, z: -1.3 } });
  const b = cadre('Bureau');
  expect(b.z1 < 0.1 && b.x0 < 3.1 && b.x1 > 2.1).toBe(false);
  expect(communs('Bureau', 'Séjour').length + communs('Bureau', 'Chambre').length).toBeGreaterThan(0);
});

it('cas 3 : un mur trop court pour une porte n’en reçoit pas ; elle donne dehors, et le bandeau le dit', () => {
  // Un couloir de 80 cm de large : on l'aborde par son bout.
  relever('Couloir', rect(0, 0, 0.8, 4));
  for (const i of [1, 3]) {
    const c = rect(0, 0, 0.8, 4);
    baie(`f${i}`, 'window', c[i], c[(i + 1) % 4]);
  }
  st().poserUnePiece(3.4, 3, 'Chambre');
  expect(communs('Chambre', 'Couloir').length).toBeGreaterThan(0);
  // Sa porte n'est pas sur le mur commun : il fait 80 cm.
  const porte = baiesDe('Chambre').filter((o) => o.type === 'door');
  expect(porte).toHaveLength(1);
  expect(segLength(porte[0])).toBeCloseTo(0.83, 2);
  expect(baiesDe('Couloir').filter((o) => o.type === 'door')).toEqual([]);
  expect(mot('Chambre')).toBe('Chambre : porte dehors');
  expect(recouvertes()).toEqual([]);
});

describe('cas 4 : une pièce biscornue, un mur en biais', () => {
  it('dans le creux d’un L, elle se pose sans rien recouvrir, avec sa porte', () => {
    relever('Séjour', [{ x: 0, z: 0 }, { x: 6, z: 0 }, { x: 6, z: 2 }, { x: 3, z: 2 }, { x: 3, z: 5 }, { x: 0, z: 5 }]);
    st().poserUnePiece(2.4, 2, 'Salle de bains', { doigt: { x: 4.3, z: 3.1 } });
    expect(recouvertes()).toEqual([]);
    expect(communs('Salle de bains', 'Séjour')).toHaveLength(2);
    expect(cotes('Salle de bains')).toBe('2.40 × 2.00');
    expect(baiesDe('Salle de bains').map((o) => o.type).sort()).toEqual(['door', 'window']);
  });
  it('un plan relevé de travers : elle s’accole dans le sens du mur, fermée, avec sa porte', () => {
    const t = (20 * Math.PI) / 180;
    relever('Séjour', rect(0, 0, 5, 4).map((p) => ({ x: p.x * Math.cos(t) - p.z * Math.sin(t), z: p.x * Math.sin(t) + p.z * Math.cos(t) })));
    st().poserUnePiece(3.4, 3, 'Chambre');
    expect(communs('Chambre', 'Séjour')).toHaveLength(1);
    expect(contour(piece('Chambre').id).exact).toBe(true);
    expect(recouvertes()).toEqual([]);
    expect(baiesDe('Chambre').map((o) => o.type).sort()).toEqual(['door', 'window']);
    st().poserUnePiece(2.4, 2, 'Salle de bains', { doigt: { x: 6, z: 4 } });
    expect(recouvertes()).toEqual([]);
    expect(communs('Salle de bains', 'Séjour').length + communs('Salle de bains', 'Chambre').length).toBeGreaterThan(0);
  });
});

it('cas 5 : à l’étage, elle ne touche que son étage ; seule sur une mezzanine, elle se pose d’aplomb', () => {
  relever('Séjour', rect(0, 0, 6, 4));
  baie('porte', 'door', { x: 0, z: 1.5 }, { x: 0, z: 2.33 });
  const bas = photo();
  st().allerAuNiveau(1);
  st().poserUnePiece(3, 2.5, 'Chambre');
  expect(mursDe('Chambre').every((w) => niveauDe(w) === 1)).toBe(true);
  expect(cadre('Chambre').x0).toBeCloseTo(0, 1);
  st().poserUnePiece(2.4, 2, 'Salle de bains');
  expect(communs('Salle de bains', 'Chambre')).toHaveLength(1);
  const baies = baiesDe('Salle de bains');
  expect(baies.map((o) => o.type).sort()).toEqual(['door', 'window']);
  expect(baies.every((o) => niveauDe(o) === 1 && o.yCenter - o.height / 2 > mursDe('Chambre')[0].yCenter - mursDe('Chambre')[0].height / 2 - 0.01)).toBe(true);
  // Le rez-de-chaussée n'a pas bougé d'un point.
  expect(JSON.parse(bas)[0]).toEqual(JSON.parse(JSON.stringify(st().walls.filter((w) => niveauDe(w) === 0))));
  expect(st().openings.filter((o) => niveauDe(o) === 0)).toHaveLength(1);
});

it('un mur tracé seul, puis touché : la pièce s’y accole, du côté libre', () => {
  const mur = { id: 'seul', type: 'wall', a: { x: 0, z: 0 }, b: { x: 4, z: 0 }, height: 2.5, yCenter: 1.25, auNu: true } as WallSeg;
  useScanStore.setState({ walls: [mur], openings: [], rooms: [], objects: [] });
  const id = st().poserUnePiece(3.4, 3, 'Chambre', { mur: 'seul' })!;
  const siens = st().rooms.find((r) => r.id === id)!.wallIds!;
  expect(siens.filter((w) => w.split('#')[0] === 'seul')).toHaveLength(1);
  // Une seconde, sur le même mur, passe de l'autre côté ou à la suite : jamais dessus.
  const deux = st().poserUnePiece(3.4, 3, 'Bureau', { mur: siens.find((w) => w.split('#')[0] === 'seul')! })!;
  const [a, b] = [cadre('Chambre'), cadre('Bureau')];
  expect(deux && (a.x1 <= b.x0 + 0.02 || b.x1 <= a.x0 + 0.02 || a.z1 <= b.z0 + 0.02 || b.z1 <= a.z0 + 0.02)).toBe(true);
});

describe('cas 6 : un côté tiré', () => {
  const poser = () => {
    st().poserUnePiece(5, 4, 'Séjour');
    st().poserUnePiece(3.4, 3, 'Chambre', { doigt: { x: 7, z: 1.5 } });
    return piece('Chambre').id;
  };
  it('les ouvertures et les prises restent à la même distance du même coin, le meuble adossé suit', () => {
    const id = poser();
    const c = cadre('Chambre');
    // Une fenêtre et une prise sur le mur du haut, comptées de son coin de gauche.
    const haut = mursDe('Chambre').find((w) => Math.abs(w.a.z - c.z0) < 0.01 && Math.abs(w.b.z - c.z0) < 0.01)!;
    const at = (x: number) => Math.abs(x - haut.a.x);
    st().addFixture('prise', haut.id, at(c.x0 + 1), undefined, 0.25);
    const f = st().fixtures[0];
    const ou = () => {
      const w = st().walls.find((x) => x.id === st().fixtures[0].wallId)!;
      return w.a.x + ((w.b.x - w.a.x) / segLength(w)) * st().fixtures[0].along;
    };
    const avantPrise = ou();
    const porte = baiesDe('Chambre').find((o) => o.type === 'door')!;
    // L'armoire, dos au mur de droite ; la table, au milieu.
    meuble('armoire', id, c.x1 - 0.07 - 0.3, c.z0 + 1.5, 0.6, 1.2);
    meuble('table', id, (c.x0 + c.x1) / 2, c.z0 + 1.5, 0.8, 0.8);
    st().resizeRoomSide(id, 'largeur+', 0.7);
    expect(cadre('Chambre').x1 - c.x1).toBeCloseTo(0.7, 3);
    expect(ou()).toBeCloseTo(avantPrise, 3);
    expect(f.height).toBe(st().fixtures[0].height);
    expect(st().openings.find((o) => o.id === porte.id)!.a).toEqual(porte.a);
    const x = (n: string) => st().objects.find((o) => o.id === n)!.transform[12];
    expect(x('armoire')).toBeCloseTo(c.x1 - 0.37 + 0.7, 3);
    expect(x('table')).toBeCloseTo((c.x0 + c.x1) / 2, 3);
    // Ramenée plus court que la table : elle reste dans la pièce.
    st().resizeRoomSide(id, 'largeur+', -2);
    expect(x('table') + 0.4).toBeLessThan(cadre('Chambre').x1 - 0.06);
  });
  it('il s’arrête avant la porte et la fenêtre : rétrécie à fond, la pièce les garde, au même endroit', () => {
    st().poserUnePiece(5, 4, 'Séjour');
    st().poserUnePiece(3.4, 3, 'Chambre', { doigt: { x: cadre('Séjour').x0 + 1.8, z: cadre('Séjour').z0 - 1.5 } });
    const avant = baiesDe('Chambre').map((o) => [o.id, o.a, o.b]);
    expect(avant).toHaveLength(2);
    for (const cote of ['largeur+', 'largeur-'] as const) st().resizeRoomSide(piece('Chambre').id, cote, -5);
    expect(baiesDe('Chambre').map((o) => [o.id, o.a, o.b])).toEqual(avant);
    expect(cotes('Chambre')).not.toBe('3.40 × 3.00');
  });
  it('un côté par mur libre : ni un mur scanné, ni la cloison commune', () => {
    relever('Séjour', rect(0, 0, 5, 4));
    st().poserUnePiece(3.4, 3, 'Chambre', { mur: 'Séjour1' });
    const libres = (nom: string) => (['largeur+', 'largeur-', 'profondeur+', 'profondeur-'] as const).filter((c) => st().bornesDuCote(piece(nom).id, c));
    expect(libres('Séjour')).toEqual([]);
    expect(libres('Chambre')).toEqual(['largeur+', 'profondeur+', 'profondeur-']);
  });
  it('il s’arrête contre la pièce d’à côté, sans la pousser ni la recouvrir, et dit la limite', () => {
    const id = poser();
    const c = cadre('Chambre');
    st().poserUnePiece(2, 2, 'Bureau', { doigt: { x: c.x1 + 2.2, z: c.z0 + 1.4 } });
    const bureau = JSON.stringify(cadre('Bureau'));
    const place = cadre('Bureau').x0 - c.x1;
    expect(place).toBeGreaterThan(0.3);
    const b = st().bornesDuCote(id, 'largeur+')!;
    expect(b.max).toBeCloseTo(3.4 + place, 2);
    st().resizeRoomSide(id, 'largeur+', 5);
    expect(JSON.stringify(cadre('Bureau'))).toBe(bureau);
    expect(cotes('Chambre')).toBe(`${b.max.toFixed(2)} × 3.00`);
    expect(recouvertes()).toEqual([]);
  });
});

it('cas 7 : un seul « Annuler » rend tout, appui après appui', () => {
  relever('Séjour', rect(0, 0, 5, 4));
  const vu = [photo()];
  for (const [nom, ou] of [['Chambre', {}], ['Cuisine', { doigt: { x: 2, z: 7 } }], ['WC', { mur: 'Séjour0' }]] as const) {
    st().poserUnePiece(3, 2.4, nom, ou);
    vu.push(photo());
  }
  for (const attendu of vu.slice(0, -1).reverse()) {
    st().undo();
    expect(photo()).toBe(attendu);
  }
});

describe('la porte d’entrée du logement reste une porte d’entrée', () => {
  const dehors = (id: string) => st().rooms.filter((r) => r.wallIds?.some((w) => st().walls.some((m) => m.id === w && perceeDans(st().openings.find((o) => o.id === id)!, m, st().walls)))).length === 1;
  it('sur l’exemple, les WC ne se posent pas devant', () => {
    st().ouvrirExemple();
    const avant = st().openings.filter((o) => o.type === 'door' && dehors(o.id)).map((o) => o.id);
    expect(avant).toHaveLength(1);
    st().poserUnePiece(1.4, 1, 'WC');
    expect(dehors(avant[0])).toBe(true);
    expect(baiesDe('WC').filter((o) => o.type === 'door')).toHaveLength(1);
    expect(mot('WC')).toBe('WC posés');
    // Ni une porte qui s'ouvre sur une plante : le bouclier de l'app l'aurait signalé aussitôt.
    const battants = battantsDesPortes(st().openings, st().walls, st().rooms);
    const sienne = baiesDe('WC').find((o) => o.type === 'door')!.id;
    expect(st().objects.filter((o) => dansLeBattant(battants, sienne, o)).map((o) => o.category)).toEqual([]);
  });
  it('un appartement monté pièce par pièce en garde une', () => {
    for (const [nom, l, p] of [['Séjour', 5, 4], ['Chambre', 3.4, 3], ['Cuisine', 3.2, 2.6], ['Salle de bains', 2.4, 2], ['WC', 1.4, 1]] as const) st().poserUnePiece(l, p, nom);
    expect(st().openings.filter((o) => o.type === 'door' && dehors(o.id))).toHaveLength(1);
    expect(st().openings.filter((o) => o.type === 'door')).toHaveLength(5);
  });
});
