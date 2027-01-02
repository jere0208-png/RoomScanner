/**
 * LE GARDE-CORPS D'UN BALCON — demande du patron (30/12/2026, « fais les 3 ») :
 * un balcon dessiné était une boîte de vrais murs. Son bord côté dehors devient
 * un garde-corps ; un mur relevé par le scan ne change jamais tout seul.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { longueurCotee, roomParts, wallQuads, type WallSeg } from '../src/geometry/floorplan';
import { facadesACoter } from '../src/geometry/cotes3d';
import { bordsDuBalcon, groupesDesGardeCorps, hauteurDuGardeCorps, piecesDuGardeCorps } from '../src/geometry/gardecorps';
import { devinerLesNatures, tracesDesGardeCorps, type NatureMur } from '../src/geometry/natureMurs';
import { dansLeBati, facadesEpaisses, pocheDesMurs } from '../src/geometry/poche';
import { baiesDuJour } from '../src/geometry/jourvisite';
import { mursNetsDeLaPiece, perimetre } from '../src/geometry/mursnets';
import { assignOpenings, buildScene } from '../src/geometry/scene3d';
import { maillageDesMeubles } from '../src/geometry/modeles3d';
import { obstaclesDeLaVisite } from '../src/geometry/exploration';
import { horsToutDuPlan } from '../src/geometry/horsTout';
import { buildDxf } from '../src/export/dxf';
import { MAQUETTE } from '../src/ui/maquette';

const mur = (id: string, ax: number, az: number, bx: number, bz: number, roomId = 'sejour', extra: Partial<WallSeg> = {}): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId, epaisseur: 0.2, ...extra,
});
/** Un séjour de 5 × 4, et devant lui un balcon de 5 × 1,5, dessinés. La porte-fenêtre est entre les deux. */
const plan = (prefixe = 'mur-') => {
  const n = (x: string) => `${prefixe}${x}`;
  const walls = [
    mur(n('h'), 0, 0, 5, 0), mur(n('d'), 5, 0, 5, 4), mur(n('f'), 5, 4, 0, 4), mur(n('g'), 0, 4, 0, 0),
    mur(n('bd'), 5, 4, 5, 5.5, 'balcon'), mur(n('bf'), 5, 5.5, 0, 5.5, 'balcon'), mur(n('bg'), 0, 5.5, 0, 4, 'balcon'),
  ];
  const rooms = [
    { id: 'sejour', name: 'Séjour', wallIds: ['h', 'd', 'f', 'g'].map(n) },
    { id: 'balcon', name: '', wallIds: ['f', 'bd', 'bf', 'bg'].map(n) },
  ];
  const openings: WallSeg[] = [{ ...mur('pf', 1.5, 4, 3.5, 4), type: 'window', height: 2.1, yCenter: 1.05 }];
  return { walls, rooms, openings, n };
};
const charger = (p: ReturnType<typeof plan>, plus: object = {}) =>
  useScanStore.setState({ walls: p.walls, rooms: p.rooms, openings: p.openings, objects: [], fixtures: [], ceiling: [], past: [], future: [], ...plus } as never);
const natures = () => Object.fromEntries(useScanStore.getState().walls.map((w) => [w.id, w.nature ?? null]));
const enGardeCorps = (p: ReturnType<typeof plan>, ids = ['bd', 'bf', 'bg']) =>
  p.walls.map((w) => (ids.map(p.n).includes(w.id) ? { ...w, nature: 'gardecorps' as NatureMur } : w));
const scene = (walls: WallSeg[], p: ReturnType<typeof plan>, nom = 'Balcon', plus: object = {}) =>
  buildScene(walls, p.openings, [], { palette: MAQUETTE, colorOpenings: false, showSurfaces: true, rooms: p.rooms.map((r) => (r.id === 'balcon' ? { ...r, name: nom } : r)), ...plus } as never);

describe('la règle', () => {
  it('nommé « Balcon », le bord côté dehors devient un garde-corps ; le mur du logement reste', () => {
    const p = plan();
    charger(p);
    useScanStore.getState().setRoomName('balcon', 'Balcon');
    expect(natures()).toEqual({ 'mur-h': null, 'mur-d': null, 'mur-f': null, 'mur-g': null, 'mur-bd': 'gardecorps', 'mur-bf': 'gardecorps', 'mur-bg': 'gardecorps' });
    // Un seul « Annuler » rend le nom et les murs.
    useScanStore.getState().undo();
    expect(Object.values(natures()).every((n) => n === null)).toBe(true);
    // Renommé en pièce, il retrouve ses murs.
    useScanStore.getState().setRoomName('balcon', 'Terrasse 2');
    expect(natures()['mur-bf']).toBe('gardecorps');
    useScanStore.getState().setRoomName('balcon', 'Bureau');
    expect(natures()['mur-bf']).toBeNull();
  });

  it('un côté dont l’app avait deviné la nature suit les autres ; choisie à la main, elle reste', () => {
    const p = plan();
    const avec = (natureDevinee?: boolean) =>
      charger({ ...p, walls: p.walls.map((w) => (w.id === 'mur-bd' ? { ...w, nature: 'porteur' as NatureMur, natureDevinee } : w)) });
    avec(true);
    useScanStore.getState().setRoomName('balcon', 'Balcon');
    expect(natures()['mur-bd']).toBe('gardecorps');
    avec();
    useScanStore.getState().setRoomName('balcon', 'Balcon');
    expect(natures()['mur-bd']).toBe('porteur');
  });

  it('un mur relevé par le scan ne change jamais tout seul, muret compris', () => {
    const p = plan('0A1B2C3D-0000-4000-8000-00000000000');
    p.walls = p.walls.map((w) => ({ ...w, height: w.roomId === 'balcon' ? 1.05 : 2.5 }));
    const uuid = (k: number) => `0A1B2C3D-1111-4222-8333-00000000000${k}`;
    const neuf = new Map(p.walls.map((w, k) => [w.id, uuid(k)]));
    p.walls = p.walls.map((w) => ({ ...w, id: neuf.get(w.id)! }));
    p.rooms = p.rooms.map((r) => ({ ...r, wallIds: r.wallIds.map((id) => neuf.get(id)!) }));
    charger(p);
    useScanStore.getState().setRoomName('balcon', 'Balcon');
    expect(Object.values(natures()).every((n) => n === null)).toBe(true);
    // Il se choisit : un mur, puis tout le balcon, chacun annulable.
    useScanStore.getState().setNatureMur(uuid(5), 'gardecorps');
    const st = useScanStore.getState();
    const bords = bordsDuBalcon(st, 'balcon').map((w) => w.id);
    expect(bords).toEqual([uuid(4), uuid(5), uuid(6)]);
    st.setBordsDuBalcon(bords, true);
    expect(Object.values(natures()).filter((n) => n === 'gardecorps')).toHaveLength(3);
    useScanStore.getState().undo();
    expect(Object.values(natures()).filter((n) => n === 'gardecorps')).toHaveLength(1);
  });

  it('une façade qui s’arrête au pied du balcon n’est pas derrière lui', () => {
    const p = plan();
    charger(p, { walls: [...p.walls, mur('mur-aile', -0.5, 0, -0.5, 4)] });
    useScanStore.getState().setRoomName('balcon', 'Balcon');
    expect(natures()['mur-bg']).toBe('gardecorps');
  });

  it('les côtés d’une loggia restent des murs', () => {
    const p = plan();
    charger(p);
    useScanStore.getState().setRoomName('balcon', 'Loggia');
    expect(natures()).toMatchObject({ 'mur-bf': 'gardecorps', 'mur-bd': null, 'mur-bg': null, 'mur-f': null });
  });

  it('un mur qui a quelque chose derrière lui, une fenêtre ou une prise, reste un mur', () => {
    const p = plan();
    const contre = mur('mur-voisin', 5.4, 4, 5.4, 5.5, 'x');
    charger(p, {
      walls: [...p.walls, contre],
      openings: [...p.openings, { ...mur('o', 0, 5, 0, 4.4, 'balcon'), type: 'window' }],
      fixtures: [{ id: 'e', kind: 'prise', wallId: 'mur-bf', along: 1, height: 0.3, side: 1 }],
    });
    useScanStore.getState().setRoomName('balcon', 'Balcon');
    expect(Object.values(natures()).every((n) => n === null)).toBe(true);
    // Demandé par la personne, il le devient, et ce qui n'y tient plus s'en va (voir `gardecorpssurunmur`).
    useScanStore.getState().setNatureMur('mur-bf', 'gardecorps');
    expect(natures()['mur-bf']).toBe('gardecorps');
    expect(useScanStore.getState().fixtures).toHaveLength(0);
  });

  it('un ancien dossier ne change pas, et « Deviner » laisse les garde-corps', () => {
    const p = plan();
    charger(p, { rooms: p.rooms.map((r) => (r.id === 'balcon' ? { ...r, name: 'Balcon' } : r)) });
    useScanStore.getState().setRoomName('balcon', 'Balcon sud');
    expect(Object.values(natures()).every((n) => n === null)).toBe(true);
    const murs = enGardeCorps(p).map((w) => ({ ...w, natureDevinee: w.nature ? true : undefined }));
    expect(devinerLesNatures(murs).filter((w) => w.nature === 'gardecorps')).toHaveLength(3);
  });

  it('ni prise, ni porte ne s’y pose', () => {
    const p = plan();
    charger(p, { walls: enGardeCorps(p) });
    expect(useScanStore.getState().addFixture('prise', 'mur-bf')).toBeNull();
    expect(useScanStore.getState().addOpening('mur-bf', 'door')).toBeUndefined();
    expect(useScanStore.getState().openings).toHaveLength(1);
  });
});

describe('les chiffres et le dessin', () => {
  const p = plan();
  const garde = enGardeCorps(p);

  it('ni surface, ni périmètre, ni cote ne bouge ; seule la surface à peindre perd le garde-corps', () => {
    const mesure = (walls: WallSeg[]) => roomParts(walls, p.rooms).map((q) => [q.surface?.area, q.surface && perimetre(q.surface.pts), q.surface?.nu]);
    expect(mesure(garde)).toEqual(mesure(p.walls));
    const cotes = (walls: WallSeg[]) => {
      const parts = roomParts(walls, p.rooms);
      const quads = facadesEpaisses(walls, wallQuads(walls), parts.map((q) => q.surface?.pts ?? []));
      return [facadesACoter(walls, parts as never, quads), walls.map((w) => longueurCotee(walls, w, parts))];
    };
    expect(cotes(garde)).toEqual(cotes(p.walls));
    const nets = (walls: WallSeg[]) => mursNetsDeLaPiece(roomParts(walls, p.rooms).find((q) => q.roomId === 'balcon')!, p.openings)!;
    expect(nets(garde)).toBeLessThan(nets(p.walls) / 2);
    expect(nets(garde)).toBeGreaterThan(5);
    const sejour = (walls: WallSeg[]) => mursNetsDeLaPiece(roomParts(walls, p.rooms)[0], p.openings);
    expect(sejour(garde)).toBe(sejour(p.walls));
  });

  it('le poché s’arrête au logement, et le garde-corps est un trait fin d’un seul tenant', () => {
    const parts = roomParts(garde, p.rooms);
    const bas = (walls: WallSeg[]) => Math.max(...pocheDesMurs(walls, p.openings, parts as never).contours.flat().map((q) => q.z));
    expect(bas(p.walls)).toBeGreaterThan(5.5);
    expect(bas(garde)).toBeLessThan(4.35);
    expect(dansLeBati(garde, { x: 2, z: 5.5 })).toBe(true);
    const trace = tracesDesGardeCorps(garde);
    expect(trace.contours).toHaveLength(1);
    expect(trace.ids).toHaveLength(3);
  });

  it('la façade garde son épaisseur à côté du balcon', () => {
    // Le balcon ne tient que la moitié de la façade ; l’épaisseur des murs n’est pas dite.
    const nu = (w: WallSeg): WallSeg => ({ ...w, epaisseur: undefined });
    const demi = [
      ...p.walls.slice(0, 2), mur('mur-f', 5, 4, 2.5, 4), mur('mur-f2', 2.5, 4, 0, 4), p.walls[3],
      mur('mur-bd', 5, 4, 5, 5.5, 'balcon', { nature: 'gardecorps' }), mur('mur-bf', 5, 5.5, 2.5, 5.5, 'balcon', { nature: 'gardecorps' }), mur('mur-bg', 2.5, 5.5, 2.5, 4, 'balcon', { nature: 'gardecorps' }),
    ].map(nu);
    const rooms = [{ id: 'sejour', wallIds: ['mur-h', 'mur-d', 'mur-f', 'mur-f2', 'mur-g'] }, { id: 'balcon', wallIds: ['mur-f', 'mur-bd', 'mur-bf', 'mur-bg'] }];
    const bas = (walls: WallSeg[]) => Math.max(...pocheDesMurs(walls, [], rooms).contours.flat().filter((q) => q.x < 1).map((q) => q.z));
    const pleins = demi.map((w) => ({ ...w, nature: undefined }));
    expect(bas(demi)).toBeCloseTo(bas(pleins), 3);
    expect(bas(demi)).toBeGreaterThan(4.1);
  });

  it('il s’arrête à la face du mur, même doublé, sans ressortir dans la pièce', () => {
    const double = [...garde, mur('mur-bh', 5, 3.88, 0, 3.88, 'balcon')];
    expect(Math.min(...tracesDesGardeCorps(double).contours.flat().map((q) => q.z))).toBeGreaterThan(4.05);
    const zs = groupesDesGardeCorps(double).flatMap((g) => g.v.filter((_, k) => k % 8 === 2));
    expect(Math.min(...zs)).toBeGreaterThan(4.05);
  });

  it('le hors tout du logement s’arrête à ses façades, comme son nom le dit', () => {
    const parts = roomParts(garde, p.rooms);
    const total = (walls: WallSeg[]) => horsToutDuPlan(pocheDesMurs(walls, p.openings, parts as never).contours, 0, (q) => ({ x: q.x, y: q.z })).map((c) => c.longueur);
    // Façades de 20 cm dessinées à leur épaisseur : la largeur ne bouge pas, la profondeur est celle du bâti.
    expect(total(garde)[0]).toBeCloseTo(total(p.walls)[0], 2);
    expect(total(garde)[1]).toBeLessThan(4.7);
  });

  it('DXF : son calque à lui, rien sur celui des murs', () => {
    const dxf = buildDxf({ walls: garde, openings: p.openings, rooms: p.rooms, objects: [], fixtures: [], ceiling: [], nom: 'Essai' } as never);
    expect(dxf.split('POLYLINE').some((e) => e.includes('ECHOPLAN-GARDE-CORPS'))).toBe(true);
  });
});

describe('la 3D et la visite', () => {
  const p = plan();
  const garde = enGardeCorps(p);

  it('un mètre au moins, des barreaux à onze centimètres, un muret bas garde sa hauteur', () => {
    expect(hauteurDuGardeCorps(garde[5])).toBeCloseTo(1.02);
    expect(hauteurDuGardeCorps({ ...garde[5], height: 0.6 })).toBe(1);
    expect(hauteurDuGardeCorps({ ...garde[5], height: 1.1 })).toBe(1.1);
    const debout = piecesDuGardeCorps(5, 1.02).filter((b) => b[3] - b[2] > 0.5).sort((a, b) => a[0] - b[0]);
    for (let k = 1; k < debout.length; k++) expect(debout[k][0] - debout[k - 1][1]).toBeLessThanOrEqual(0.1101);
    for (const L of [0.31, 0.6, 1.4, 3.27]) {
      const b = piecesDuGardeCorps(L, 1.02).filter((x) => x[3] - x[2] > 0.5).sort((x, y) => x[0] - y[0]);
      for (let k = 1; k < b.length; k++) expect(b[k][0] - b[k - 1][1]).toBeLessThanOrEqual(0.1101);
    }
  });

  it('plus de mur sur le vide, un seul lot de dessin pour tous les garde-corps', () => {
    const haut = (s: ReturnType<typeof scene>) => Math.max(...s.faces.flatMap((f) => f.pts).filter((q) => q.z > 4.5).map((q) => q.y));
    expect(haut(scene(p.walls, p))).toBeGreaterThan(2.4);
    expect(haut(scene(garde, p))).toBeCloseTo(1.02);
    expect(groupesDesGardeCorps(garde)).toHaveLength(1);
    expect(scene(garde, p).ouvrages).toHaveLength(1);
    expect(maillageDesMeubles([], scene(garde, p).ouvrages).every(Number.isFinite)).toBe(true);
    expect(scene(p.walls, p).ouvrages).toHaveLength(0);
  });

  it('un balcon tracé contre la façade a son mur à lui : la porte-fenêtre perce les deux', () => {
    const double = [...p.walls.slice(0, 4), mur('mur-bh', 5, 4.12, 0, 4.12, 'balcon')];
    const trous = assignOpenings(double, p.openings, 0);
    expect(trous.get('mur-f')).toHaveLength(1);
    expect(trous.get('mur-bh')).toHaveLength(1);
    // Accolé sans se mordre (un doublage, un placard) : il garde sa face pleine.
    const accole = [...p.walls.slice(0, 4), mur('mur-bh', 5, 4.2, 0, 4.2, 'balcon')];
    expect([...assignOpenings(accole, p.openings, 0).keys()].filter((k) => k.startsWith('mur'))).toHaveLength(1);
  });

  it('pas de plafond au-dessus d’un balcon ; une loggia garde le sien', () => {
    const plafonds = (walls: WallSeg[], nom: string) => scene(walls, p, nom, { plafonds: true }).faces.filter((f) => f.isCeiling).length;
    expect(plafonds(p.walls, 'Balcon')).toBe(2);
    expect(plafonds(garde, 'Balcon')).toBe(1);
    expect(plafonds(garde, 'Loggia')).toBe(2);
    expect(plafonds(garde, 'Mezzanine')).toBe(2);
  });

  it('on ne passe pas à travers, et la porte-fenêtre du balcon éclaire le séjour', () => {
    const o = (walls: WallSeg[]) => obstaclesDeLaVisite(walls, p.openings, [] as never);
    expect(JSON.stringify(o(garde)).length).toBe(JSON.stringify(o(p.walls)).length);
    const noms = p.rooms.map((r) => (r.id === 'balcon' ? { ...r, name: 'Balcon' } : r));
    expect(baiesDuJour(p.walls, p.openings, noms)[0]).toBe(0);
    expect(baiesDuJour(garde, p.openings, noms)[0]).toBe(1);
  });
});
