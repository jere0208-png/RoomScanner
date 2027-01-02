/**
 * POSER AU MUR — la règle du geste (voir `geometry/poserAuMur`). Une épreuve par
 * cas voté (planche 47) : mur court, objet trop large, mur de fenêtres, porte
 * franchie, mansarde, coin, cloison, mur coupé derrière.
 */
import type { WallSeg } from '../src/geometry/floorplan';
import { cameraOrbite, projeterParLaCamera } from '../src/geometry/maquette3d';
import {
  distancesDuMur,
  duMeuble,
  ecrireUneDistance,
  faceDePose,
  glisserAuMur,
  murDeCeQuOnTouche,
  murDeLObjet,
  murSousLeDoigt,
  obstaclesPour,
  placeLaPlusProche,
  plafondA,
  pointDuMur,
  poseDansLaPiece,
  poseSurLeMur,
  premierePlace,
  rayonDuDoigt,
  reperesDuMur,
  tientLa,
  tirerUnBout,
  type Cotes,
  type FaceDePose,
  type Repere,
} from '../src/geometry/poserAuMur';

const mur = (id: string, ax: number, az: number, bx: number, bz: number, type: WallSeg['type'] = 'wall', plus: Partial<WallSeg> = {}): WallSeg =>
  ({ id, type, a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, ...plus }) as WallSeg;
/** Une pièce de 5 × 4 m au nu : le trait d'un mur relevé est sa face vue. */
const PIECE = [mur('n', 0, 0, 5, 0), mur('e', 5, 0, 5, 4), mur('s', 5, 4, 0, 4), mur('o', 0, 4, 0, 0)];
const DEDANS = { x: 2.5, z: 2 };
const ETAGERE: Cotes = { w: 1, h: 0.25, d: 0.22 };
const SEUIL = 0.06;

/** Un mur nu de `len` mètres, sans passer par un plan. */
const nu = (len: number, plafond = [{ x: 0, h: 2.5 }, { x: len, h: 2.5 }]): FaceDePose =>
  ({ mur: 'm', murs: ['m'], A: { x: 0, z: 0 }, ux: 1, uz: 0, nx: 0, nz: 1, len, plafond });
const chose = (id: string, x0: number, x1: number, y0: number, y1: number, plus: Partial<Repere> = {}): Repere =>
  ({ id, nom: id, genre: 'meuble', x0, x1, y0, y1, z0: 0, z1: 0.25, ...plus });
const porte = (x0: number, x1: number) => chose('porte', x0, x1, 0, 2.08, { genre: 'porte', haut: 2.04, z1: 0.75 });
const meuble = (id: string, x: number, z: number, yaw: number, w: number, d: number, h: number, bas = 0) => ({
  id, width: w, depth: d, height: h,
  transform: [Math.cos(yaw), 0, Math.sin(yaw), 0, 0, 1, 0, 0, -Math.sin(yaw), 0, Math.cos(yaw), 0, x, bas + h / 2, z, 1],
});

describe('le mur vu de la pièce', () => {
  test('il se mesure de nu à nu, de gauche à droite de qui le regarde', () => {
    const f = faceDePose(PIECE, 'n', DEDANS)!;
    expect(f.len).toBeCloseTo(5, 3);
    expect([f.nx, f.nz].map((v) => Math.round(v) + 0)).toEqual([0, 1]);
    // Face au nord, l'est est à droite.
    expect(f.ux).toBeCloseTo(1, 6);
    expect(f.A.x).toBeCloseTo(0, 3);
  });

  test('une cloison se pose du côté regardé', () => {
    const plan = [...PIECE, mur('c', 2.5, 0, 2.5, 4)];
    const est = faceDePose(plan, 'c', { x: 4, z: 2 })!;
    const ouest = faceDePose(plan, 'c', { x: 1, z: 2 })!;
    expect(est.nx).toBeCloseTo(1, 6);
    expect(ouest.nx).toBeCloseTo(-1, 6);
    expect(est.A.x - ouest.A.x).toBeCloseTo(0.14, 3);
  });

  test('un mur coupé par une cloison de l’autre côté reste un seul mur', () => {
    // La cloison part vers l'extérieur, au nord : vu du dedans, rien ne coupe.
    const plan = [mur('n1', 0, 0, 2, 0), mur('n2', 2, 0, 5, 0), ...PIECE.slice(1), mur('v', 2, -3, 2, 0)];
    const f = faceDePose(plan, 'n1', DEDANS)!;
    expect(f.len).toBeCloseTo(5, 2);
    expect(f.murs.sort()).toEqual(['n1', 'n2']);
  });

  test('coupé par une cloison de ce côté-ci, il s’arrête à elle', () => {
    const plan = [mur('n1', 0, 0, 2, 0), mur('n2', 2, 0, 5, 0), ...PIECE.slice(1), mur('v', 2, 0, 2, 4)];
    const f = faceDePose(plan, 'n1', { x: 1, z: 2 })!;
    expect(f.len).toBeCloseTo(1.93, 2);
  });
});

describe('du doigt au mur', () => {
  const layout = { w: 402, h: 874 };
  const cam = cameraOrbite({ theta: 12, tilt: 74, zoom: 1.6, ox: 14, oy: -30 }, { x: 2.5, y: 1.25, z: 2 }, 3.4, layout, 2.5);

  test('le point touché est celui que la 3D y dessine, au millimètre', () => {
    const f = faceDePose(PIECE, 'n', DEDANS)!;
    for (const [x, y] of [[0.3, 0.2], [2.43, 1.4], [4.5, 2.3]]) {
      const e = projeterParLaCamera(cam, pointDuMur(f, x, y), layout);
      const t = murSousLeDoigt(rayonDuDoigt(cam, e, layout), [f])!;
      expect(t.x).toBeCloseTo(x, 4);
      expect(t.y).toBeCloseTo(y, 4);
    }
  });

  test('sans perspective aussi', () => {
    const plate = [...cam.slice(0, 10), 0];
    const f = faceDePose(PIECE, 'n', DEDANS)!;
    const e = projeterParLaCamera(plate, pointDuMur(f, 3, 1), layout);
    const t = murSousLeDoigt(rayonDuDoigt(plate, e, layout), [f])!;
    expect([t.x, t.y].map((v) => +v.toFixed(4))).toEqual([3, 1]);
  });

  test('deux murs voisins : au coin, celui qu’on tient le reste ; franchement passé, c’est l’autre', () => {
    const faces = ['n', 'e', 's', 'o'].map((id) => faceDePose(PIECE, id, DEDANS)!);
    const est = faces[1];
    const vise = (x: number, y: number) => rayonDuDoigt(cam, projeterParLaCamera(cam, pointDuMur(est, x, y), layout), layout);
    // `cam` regarde vers le nord, un peu de l'est : le mur ouest lui fait face, l'est lui tourne le dos.
    expect(murSousLeDoigt(vise(1, 1.4), faces)?.face.mur).not.toBe('e');
    const ouest = faces[3];
    const r = (x: number) => rayonDuDoigt(cam, projeterParLaCamera(cam, pointDuMur(ouest, x, 1.4), layout), layout);
    expect(murSousLeDoigt(r(ouest.len - 0.2), faces)?.face.mur).toBe('o');
    expect(murSousLeDoigt(r(ouest.len - 0.2), faces, 'n')?.face.mur).toBe('n');
    expect(murSousLeDoigt(r(ouest.len - 1.5), faces, 'n')?.face.mur).toBe('o');
  });
});

describe('les butées', () => {
  const f = nu(4);
  const pose = (x: number, y: number, r: Repere[] = [], c = ETAGERE) => glisserAuMur(f, c, { x, y }, r, { seuil: 0 })!;

  test('ni hors du mur, ni sous le sol, ni dans le plafond', () => {
    expect(pose(-1, 1).pose).toMatchObject({ x: 0.5, y: 1 });
    expect(pose(9, 1).pose).toMatchObject({ x: 3.5, y: 1 });
    expect(pose(2, -1).pose.y).toBe(0);
    expect(pose(2, 5).pose.y).toBeCloseTo(2.25, 6);
    expect(pose(9, 1).butee).toBe(true);
    expect(pose(2, 1).butee).toBe(false);
  });

  test('une porte ne se traverse pas ; franchie franchement, on passe de l’autre côté', () => {
    const p = [porte(1.8, 2.7)];
    const ici = { x: 1.3, y: 1.4 };
    const va = (x: number) => glisserAuMur(f, { ...ETAGERE, w: 0.6 }, { x, y: 1.2 }, p, { seuil: 0, depuis: ici })!.pose.x;
    expect(va(1.9)).toBeCloseTo(1.5, 6);
    // Au milieu de la porte, elle hésite encore de son côté ; passé, elle saute.
    expect(va(2.26)).toBeCloseTo(1.5, 6);
    expect(va(2.4)).toBeCloseTo(3, 6);
  });

  test('au-dessus de la porte, il y a de la place pour ce qui y tient', () => {
    expect(pose(2.25, 2.2, [porte(1.8, 2.7)]).pose).toMatchObject({ x: 2.25, y: 2.2 });
  });

  test('au coin, elle compte la profondeur du meuble d’à côté', () => {
    const armoire = meuble('armoire', 0.3, 0.5, Math.PI / 2, 1, 0.6, 2.2);
    const n = faceDePose(PIECE, 'n', DEDANS)!;
    const r = reperesDuMur(n, PIECE, [], [armoire], () => 'Armoire');
    expect(r).toHaveLength(1);
    expect(r[0].x1).toBeCloseTo(0.6, 3);
    const g = glisserAuMur(n, ETAGERE, { x: 0, y: 1.4 }, r, { seuil: 0 })!;
    expect(g.pose.x - 0.5).toBeCloseTo(0.6, 2);
  });

  test('ce qui est loin devant le mur n’arrête pas une étagère, et reste un repère', () => {
    const r = [chose('Canapé', 1, 3, 0, 1.6, { z0: 0.3, z1: 1.1 })];
    expect(obstaclesPour(r, 0.22)).toHaveLength(0);
    expect(glisserAuMur(f, ETAGERE, { x: 1.97, y: 1 }, r, { seuil: SEUIL })!.x?.raison).toMatch(/Centre/);
  });

  test('un mur plein de fenêtres : la place libre la plus proche, allège et dessus compris', () => {
    const fen = (id: string, x0: number, x1: number) => chose(id, x0, x1, 0.95, 2.15, { genre: 'fenetre', z1: 0.75 });
    const r = [fen('a', 0.1, 1.9), fen('b', 2.1, 3.9)];
    expect(pose(1, 1.9, r).pose.y).toBeCloseTo(2.15, 6);
    expect(pose(1, 1.2, r).pose.y).toBeCloseTo(0.7, 6);
  });

  test('sous un rampant, ce sont les bouts qui touchent', () => {
    const r = nu(4, [{ x: 0, h: 1 }, { x: 2, h: 2.5 }, { x: 4, h: 2.5 }]);
    const g = glisserAuMur(r, ETAGERE, { x: 0.8, y: 1.6 }, [], { seuil: 0 })!;
    expect(tientLa(r, g.pose, [])).toBe(true);
    expect(plafondA(r, g.pose.x - 0.5)).toBeGreaterThanOrEqual(g.pose.y + 0.25 - 0.003);
    // Elle reste au plus près du doigt, pas au bout du mur.
    expect(Math.hypot(g.pose.x - 0.8, g.pose.y - 1.6)).toBeLessThan(0.63);
  });

  test('un objet pris d’avance dans un obstacle en sort', () => {
    const p = placeLaPlusProche(f, ETAGERE, { x: 2.2, y: 1.4 }, [porte(1.8, 2.7)])!;
    expect(tientLa(f, { ...ETAGERE, ...p }, [porte(1.8, 2.7)])).toBe(true);
  });
});

describe('trop large', () => {
  const f = nu(2.2);
  const r = [porte(1.3, 2.2)];

  test('une étagère se pose à la longueur qui tient, et le dit', () => {
    const p = premierePlace(f, { ...ETAGERE, w: 1.6, h: 0.5 }, { x: 0.6, y: 1.4 }, r, { min: 0.3 });
    expect(p).toMatchObject({ raccourcie: true, pose: { w: 1.3, x: 0.65, y: 1.4 } });
  });

  test('ce qui ne se règle pas rend la place libre', () => {
    expect(premierePlace(f, { ...ETAGERE, w: 1.6, h: 0.5 }, { x: 0.6, y: 1.4 }, r)).toEqual({ pose: null, libre: 1.3 });
  });

  test('un mur sans place du tout le dit aussi', () => {
    expect(premierePlace(nu(0.9), { w: 1, h: 0.5, d: 0.2 }, { x: 0, y: 1 }, [porte(0, 0.9)], { min: 0.2 })).toMatchObject({ pose: null });
  });
});

describe('les aimants', () => {
  const f = nu(5);
  const va = (x: number, y: number, r: Repere[], plus = {}) => glisserAuMur(f, ETAGERE, { x, y }, r, { seuil: SEUIL, ...plus })!;

  test('le centre du mur', () => {
    expect(va(2.46, 1.3, [])).toMatchObject({ pose: { x: 2.5 }, x: { raison: 'Centre du mur' } });
    expect(va(2.4, 1.3, []).x).toBeUndefined();
  });

  test('le centre du canapé, nommé sans ses cotes', () => {
    const r = [chose('c', 0.5, 2.3, 0, 0.8, { nom: 'Canapé 2 places', z1: 0.9 })];
    expect(va(1.43, 1.4, r)).toMatchObject({ pose: { x: 1.4 }, x: { raison: 'Centre du canapé' } });
  });

  test('la même hauteur, puis le même écart, qu’une autre étagère', () => {
    const r = [chose('a', 0.4, 1.4, 1.2, 1.45, { nom: 'Étagère murale' }), chose('b', 1.7, 2.7, 1.2, 1.45, { nom: 'Étagère murale' })];
    const g = va(3.47, 1.23, r);
    expect(g.y?.raison).toBe('Même hauteur que l’étagère murale');
    expect(g.x?.raison).toBe('Même écart');
    expect(g.pose.x - 0.5 - 2.7).toBeCloseTo(0.3, 6);
    // Empilées : la troisième au même écart que les deux premières.
    const pile = [chose('a', 1, 2, 1, 1.25), chose('b', 1, 2, 1.55, 1.8)];
    expect(va(1.5, 2.08, pile).pose.y).toBeCloseTo(2.1, 6);
  });

  test('le haut de la porte : celui de la porte, pas de son habillage', () => {
    const g = va(3, 1.78, [porte(0.5, 1.4)]);
    expect(g.y?.raison).toBe('Haut de la porte');
    expect(g.pose.y + 0.25).toBeCloseTo(2.04, 6);
  });

  test('tenu, il lâche plus loin qu’il n’a pris', () => {
    expect(va(2.42, 1.3, []).x).toBeUndefined();
    expect(va(2.42, 1.3, [], { tenu: { x: 'Centre du mur' } }).pose.x).toBe(2.5);
    expect(va(2.38, 1.3, [], { tenu: { x: 'Centre du mur' } }).x).toBeUndefined();
  });

  test('un aimant ne mène jamais sur une porte', () => {
    const r = [porte(2, 2.9)];
    const g = glisserAuMur(f, ETAGERE, { x: 1.48, y: 1.2 }, r, { seuil: 1.2 })!;
    expect(tientLa(f, g.pose, r)).toBe(true);
  });

  test('on lit un nombre rond de centimètres depuis le bord', () => {
    const g = va(1.1234, 1.3177, []);
    const d = distancesDuMur(f, g.pose, []);
    expect(d.find((x) => x.cle === 'gauche')!.valeur).toBeCloseTo(0.62, 9);
    expect(d.find((x) => x.cle === 'sol')!.valeur).toBeCloseTo(1.32, 9);
  });
});

describe('les distances', () => {
  const f = nu(5);
  test('trois au déplacement, quatre en tirant un bout ; jusqu’au premier obstacle', () => {
    const r = [porte(3, 3.9)];
    const p = { ...ETAGERE, x: 1.5, y: 1.4 };
    expect(distancesDuMur(f, p, r).map((d) => [d.cle, +d.valeur.toFixed(3)])).toEqual([['sol', 1.4], ['gauche', 1], ['droite', 1]]);
    expect(distancesDuMur(f, p, r, { longueur: true })).toHaveLength(4);
    expect(distancesDuMur(f, { ...p, x: 2.5 }, r).some((d) => d.cle === 'droite')).toBe(false);
  });

  test('ce qu’on écrit déplace l’objet ; l’impossible ne bouge rien et dit sa limite', () => {
    const r = [porte(3, 3.9)];
    const p = { ...ETAGERE, x: 1.5, y: 1.4 };
    expect(ecrireUneDistance(f, p, 'sol', 1.8, r)).toMatchObject({ pose: { y: 1.8, x: 1.5 } });
    expect(ecrireUneDistance(f, p, 'sol', 2.4, r)).toEqual({ auPlus: 2.25 });
    expect(ecrireUneDistance(f, p, 'gauche', 0.3, r)).toMatchObject({ pose: { x: 0.8 } });
    expect(ecrireUneDistance(f, p, 'droite', 0.1, r)).toMatchObject({ pose: { x: 2.4 } });
    expect(ecrireUneDistance(f, p, 'droite', 2.5, r)).toEqual({ auPlus: 2 });
    expect(ecrireUneDistance(f, p, 'longueur', 2.4, r)).toMatchObject({ pose: { w: 2.4, x: 1.8 } });
    expect(ecrireUneDistance(f, p, 'longueur', 3.4, r)).toEqual({ auPlus: 3 });
    expect(ecrireUneDistance(f, p, 'longueur', 0.05, r, { min: 0.3 })).toEqual({ auMoins: 0.3 });
    // Le canapé dessous arrête la descente.
    expect(ecrireUneDistance(f, p, 'sol', 0.3, [chose('c', 1, 2, 0, 0.8)])).toEqual({ auMoins: 0.8 });
  });
});

describe('tirer un bout', () => {
  const f = nu(5);
  const o = { seuil: SEUIL, min: 0.3, max: 3 };
  const p = { ...ETAGERE, x: 1.5, y: 1.4 };

  test('l’autre bout ne bouge pas, et la porte arrête', () => {
    const g = tirerUnBout(f, p, 'droite', 4, [porte(3, 3.9)], o);
    expect(g.pose).toMatchObject({ w: 2, x: 2 });
    expect(g.butee).toBe(true);
    const h = tirerUnBout(f, p, 'gauche', 0.704, [], o);
    expect(h.pose.w).toBeCloseTo(1.3, 6);
    expect(h.pose.x + h.pose.w / 2).toBeCloseTo(2, 6);
  });

  test('jamais plus courte que son minimum, et la même longueur attire', () => {
    expect(tirerUnBout(f, p, 'droite', 0.2, [], o).pose.w).toBe(0.3);
    const r = [chose('Étagère', 3, 4.4, 1.8, 2, { nom: 'Étagère' })];
    expect(tirerUnBout(f, p, 'droite', 2.37, r, o)).toMatchObject({ pose: { w: expect.closeTo(1.4, 6) }, x: { raison: 'Même longueur que l’étagère' } });
  });
});

describe('du mur au plan, et retour', () => {
  test.each(['n', 'e', 's', 'o'])('sur le mur %s, le dos touche le nu et la pose se retrouve', (id) => {
    const f = faceDePose(PIECE, id, DEDANS)!;
    const p = { ...ETAGERE, x: 1.2, y: 1.4 };
    const d = poseDansLaPiece(f, p);
    const o = meuble('e', d.cx, d.cz, d.yaw, p.w, p.d, p.h, d.base);
    const m = murDeLObjet(PIECE, o)!;
    expect(m.mur).toBe(id);
    const g = faceDePose(PIECE, m.mur, m.vers)!;
    const q = poseSurLeMur(g, o);
    expect(q.x).toBeCloseTo(1.2, 6);
    expect(q.y).toBeCloseTo(1.4, 6);
  });

  test('les ouvertures du plan arrivent sur la face, avec leur habillage', () => {
    const f = faceDePose(PIECE, 'n', DEDANS)!;
    const r = reperesDuMur(f, PIECE, [mur('p', 3, 0, 3.9, 0, 'door', { height: 2.04, yCenter: 1.02 })], [], () => '');
    expect(r[0]).toMatchObject({ genre: 'porte', haut: 2.04 });
    expect(r[0].x0).toBeCloseTo(3 - 0.04, 3);
    expect(r[0].y1).toBeCloseTo(2.08, 3);
  });

  test('les mots', () => {
    expect([duMeuble('Canapé 2 places'), duMeuble('Étagère murale'), duMeuble('Télévision'), duMeuble('Patères')]).toEqual(['du canapé', 'de l’étagère murale', 'de la télévision', 'des patères']);
  });
});

it('un tapis contre le mur n’est ni un obstacle ni un repère : « Bord du tapis » ne dit rien d’une étagère', () => {
  const pose = (id: string, h: number) => ({ id, width: 2, height: h, depth: 1.4, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 2.5, h / 2, 0.8, 1] });
  const f = faceDePose(PIECE, 'n', DEDANS)!;
  expect(reperesDuMur(f, PIECE, [], [pose('tapis', 0.02), pose('canape', 0.85)] as never, (o) => (o as { id: string }).id).map((r) => r.id)).toEqual(['canape']);
});

test('une porte, une télévision, sur la façade ôtée qui nous tourne le dos : touchées, c’est leur mur', () => {
  const faces = PIECE.map((w) => faceDePose(PIECE, w.id, DEDANS)!);
  const s = faces.find((f) => f.mur === 's')!;
  const tele = { x0: 1, x1: 2, y0: 1, y1: 1.6 };
  // L'œil est dehors, au sud : il voit le mur sud de dos, et le nord en face.
  const vers = (x: number, y: number) => {
    const o = { x: 2.5, y: 3, z: 12 };
    const p = { x: s.A.x + s.ux * x, y, z: s.A.z + s.uz * x };
    return { o, d: { x: p.x - o.x, y: p.y - o.y, z: p.z - o.z } };
  };
  const pris = (f: FaceDePose) => (f.mur === 's' ? [tele] : []);
  expect(murSousLeDoigt(vers(1.5, 1.3), faces)?.face.mur).not.toBe('s');
  expect(murDeCeQuOnTouche(vers(1.5, 1.3), faces, pris)?.face.mur).toBe('s');
  // À côté de la télévision, on voit au travers : ce mur-là ne répond pas.
  expect(murDeCeQuOnTouche(vers(3.5, 1.3), faces, pris)).toBeNull();
});
