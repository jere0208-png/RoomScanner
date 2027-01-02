/** LES RETOURS DE PLACO — voir `tools/epreuves/retoursDeRoomPlan` et `scenesDesMurs`. */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
}));
import { useScanStore } from '../src/store/scanStore';
import { avecLesJouesManquantes, fusionnerMursDoubles, roomParts, type WallSeg } from '../src/geometry/floorplan';
import { sansCeQuOnAVuParLaPorte } from '../src/geometry/traversee';
import { avecLesRetoursLus, deplier, lireLeMur, trancherLeMur, type CelluleDeMur } from '../src/geometry/retours';
import { poserLesRetours, RETOURS_LUS } from '../src/geometry/retoursPoses';
import { bilanDesReliefs, phrasesDesMesures } from '../src/geometry/reliefs';
import { hasard } from '../tools/epreuves/scenesDuScan';
import { filmerLeMur, plier, tirerMur, type Piege, type Retour } from '../tools/epreuves/scenesDesMurs';
import { FORMES, aire, contourTenu, lissee, mursDe, type Coin, type Forme } from '../tools/epreuves/retoursDeRoomPlan';

const st = () => useScanStore.getState();
const finir = (r: object) => {
  st().reset();
  useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
  st().finalize({ modelPath: '', passages: 1, surfaces: [], objects: [], ...r } as never);
  return roomParts(st().walls, st().rooms as never);
};

/** Combien de décrochés, sur `n` pièces tirées au hasard, arrivent justes au plan. */
function tenus(forme: Forme, [a0, a1]: Coin, [b0, b1]: Coin, joues: number | 'lissée', graine: number, n = 40) {
  const h = hasard(graine);
  let [justes, ouvertes, ecart] = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const taille: Coin = [h.entre(3.2, 5), h.entre(2.6, 4)];
    const [a, b, x] = [h.entre(a0, a1), h.entre(b0, b1), h.entre(1, taille[0] - 1.6)];
    const contour = FORMES[forme](taille, a, b, x);
    const p = finir(joues === 'lissée' ? lissee(forme, taille, a, b, x, h) : { surfaces: mursDe(contour, h, 0.008, joues) });
    const s = p.length === 1 ? p[0].surface : null;
    if (!s?.exact) { ouvertes++; continue; }
    if (contourTenu(contour, s.pts)) justes++;
    ecart = Math.max(ecart, Math.abs(s.area - aire(contour.map(([x, z]) => ({ x, z })))));
  }
  return { justes, ouvertes, ecart };
}

if (process.env.POSER) {
  it('tableau des retours lus dans la profondeur, puis posés', () => {
    RETOURS_LUS.tracer = true;
    const lignes = ['forme | largeur | avancée | justes /120 | sans sol | pire écart m²'];
    const graines = (process.env.GRAINES ?? '1,2,3').split(',').map(Number);
    for (const forme of Object.keys(FORMES) as Forme[])
      for (const b of [[0.06, 0.12], [0.12, 0.2], [0.2, 0.4], [0.4, 0.6]] as Coin[]) for (const larg of [[0.14, 0.3], [0.31, 0.6]] as Coin[]) {
        const t = graines.map((g) => tenus(forme, larg, b, 'lissée', g));
        lignes.push(`${forme} | ${larg.map((x) => Math.round(x * 100)).join('-')} | ${b.map((x) => Math.round(x * 100)).join('-')} | ${t.reduce((s, x) => s + x.justes, 0)} | ${t.reduce((s, x) => s + x.ouvertes, 0)} | ${Math.max(...t.map((x) => x.ecart)).toFixed(2)}`);
      }
    require('fs').writeFileSync(process.env.POSER!, lignes.join('\n'));
    RETOURS_LUS.tracer = false;
  });
}
if (process.env.MESURER) {
  it('tableau RoomPlan', () => {
    const lignes = ['forme | largeur | avancée | joues rendues | justes /120 | sans sol | pire écart m²'];
    const graines = (process.env.GRAINES ?? '1,2,3').split(',').map(Number);
    for (const forme of Object.keys(FORMES) as Forme[])
      for (const b of [[0.06, 0.12], [0.12, 0.2], [0.2, 0.4], [0.4, 0.6]] as Coin[])
        for (const larg of [[0.1, 0.3], [0.31, 0.6]] as Coin[]) for (const joues of [0, 0.3]) {
          if (forme !== 'gaine' && joues && larg[0] < 0.2) continue; // sa face aussi manquerait
          const t = graines.map((g) => tenus(forme, larg, b, joues, g));
          lignes.push(`${forme} | ${larg.map((x) => Math.round(x * 100)).join('-')} | ${b.map((x) => Math.round(x * 100)).join('-')} | ${joues ? 'non sous 30 cm' : 'oui'} | ${t.reduce((s, x) => s + x.justes, 0)} | ${t.reduce((s, x) => s + x.ouvertes, 0)} | ${Math.max(...t.map((x) => x.ecart)).toFixed(2)}`);
        }
    require('fs').writeFileSync(process.env.MESURER!, lignes.join('\n'));
  });
}

describe('CE QUE ROOMPLAN REND, L’APP LE GARDE', () => {
  it.each([
    ['saillie', [0.31, 0.6], [0.2, 0.4], 0],
    ['niche', [0.31, 0.6], [0.2, 0.4], 0],
  ] as [Forme, Coin, Coin, number][])('%s : ses deux joues ne sont pas les faces d’un mur', (f, a, b, j) => {
    // Avant : 53 sur 120, l'autre moitié effacée du plan.
    expect(tenus(f, a, b, j, 21, 20)).toMatchObject({ justes: 20, ouvertes: 0 });
  });
  it.each(['gaine', 'saillie', 'doublage', 'niche'] as Forme[])('%s : la joue que RoomPlan a sautée se referme', (f) => {
    // Avant : 0 juste, et deux pièces sur trois sans sol.
    expect(tenus(f, [0.31, 0.6], [0.13, 0.28], 0.3, 22, 20)).toMatchObject({ justes: 20, ouvertes: 0 });
  });

  const trait = (i: number, a: Coin, b: Coin): WallSeg => ({
    id: `w${i}`, type: 'wall', a: { x: a[0], z: a[1] }, b: { x: b[0], z: b[1] }, height: 2.5, yCenter: 1.25,
  } as WallSeg);
  it('n’invente rien', () => {
    const nus: [string, WallSeg[]][] = [
      ['un mur droit rendu en deux morceaux, à 5 cm près', [trait(1, [0, 0], [3, 0]), trait(2, [3.02, 0.05], [5, 0.05])]],
      ['deux chambres que sépare une cloison', [trait(1, [0, 0], [3, 0]), trait(2, [3.1, 0.2], [6, 0.2]), trait(3, [3.05, 0], [3.05, 3])]],
      ['une cloison vue de ses deux côtés', [trait(1, [0, 0], [3, 0]), trait(2, [3, 0.1], [0, 0.1])]],
      ['un passage entre deux murs décalés', [trait(1, [0, 0], [3, 0]), trait(2, [3.8, 0.3], [6, 0.3])]],
      ['un couloir : les bouts se croisent', [trait(1, [0, 0], [3, 0]), trait(2, [2.6, 0.4], [6, 0.4])]],
    ];
    for (const [nom, murs] of nus) expect([nom, avecLesJouesManquantes(murs).length]).toEqual([nom, murs.length]);
  });
  it('un bout de cloison reste un mur, avec son épaisseur', () => {
    const bout = fusionnerMursDoubles([trait(1, [2, 0], [2, 0.6]), trait(2, [2, 0.6], [2.1, 0.6]), trait(3, [2.1, 0.6], [2.1, 0])]);
    expect(bout.find((w) => w.deuxFaces)?.epaisseur).toBeCloseTo(0.1, 2);
  });
});

it('une cloison qui finit dans la pièce : un trait, à sa place, sans miette au bout', () => {
  const h = hasard(33);
  for (let i = 0; i < 40; i++) {
    const [b, x] = [h.entre(0.3, 1.2), h.entre(1, 2.6)];
    expect(finir({ surfaces: mursDe(FORMES.refend([4, 3], 0, b, x), h, 0.01) })[0].surface?.exact).toBeTruthy();
    const dedans = st().walls.filter((w) => Math.max(w.a.z, w.b.z) > 0.1 && Math.min(w.a.z, w.b.z) < b + 0.1 && Math.min(w.a.x, w.b.x) > 0.5 && Math.max(w.a.x, w.b.x) < 3.5);
    expect(dedans).toHaveLength(1);
    const [w] = dedans;
    expect(Math.abs((w.a.x + w.b.x) / 2 - x - 0.05)).toBeLessThan(0.03);
    expect(Math.abs(Math.max(w.a.z, w.b.z) - b)).toBeLessThan(0.05);
    expect(Math.abs(w.epaisseur! - 0.1)).toBeLessThan(0.05);
  }
});

it.each(Object.keys(FORMES) as Forme[])('« vu par la porte » ne jette aucun mur d’un décroché (%s)', (f) => {
  const h = hasard(31);
  for (let i = 0; i < 40; i++) {
    const contour = FORMES[f]([4, 3], h.entre(0.2, 0.6), h.entre(0.08, 0.5), h.entre(1, 2.4));
    const surfaces = mursDe(contour, h, 0.01);
    const trajet = Array.from({ length: 12 }, (_, k) => [1 + k * 0.18, 1.6 + 0.4 * Math.sin(k)]).flat();
    expect(sansCeQuOnAVuParLaPorte({ surfaces, objects: [], trajet } as never).releve.surfaces).toHaveLength(surfaces.length);
  }
});

it('éteint, l’interrupteur : le plan est celui de RoomPlan, au scan, à l’étage, au passage de plus', () => {
  expect(RETOURS_LUS.tracer).toBe(false);
  const r = { modelPath: '', passages: 1, objects: [], ...lissee('saillie', [5, 3], 0.4, 0.25, 2.6, hasard(26), 0) };
  const cotes = () => st().walls.map(({ a, b, niveau }) => [a, b, niveau]);
  const jouer = (x: typeof r) => {
    finir(x);
    st().finalizeMerge({ ...x, passages: 2 } as never);
    st().finalizeEtage(x as never, 1);
    return cotes();
  };
  expect(jouer(r)).toEqual(jouer({ ...r, retours: [] }));
});

describe('LUS DANS LA PROFONDEUR, POSÉS EN VRAIS MURS (interrupteur allumé)', () => {
  beforeAll(() => { RETOURS_LUS.tracer = true; });
  afterAll(() => { RETOURS_LUS.tracer = false; });
  it.each(['gaine', 'saillie', 'doublage', 'niche'] as Forme[])('%s : le contour, au centimètre', (f) => {
    expect(tenus(f, [0.31, 0.6], [0.08, 0.5], 'lissée', 24, 20)).toMatchObject({ justes: 20, ouvertes: 0 });
  });
  it('un bout de cloison : un mur de plus, de la bonne longueur, et la pièce garde son sol', () => {
    const h = hasard(25);
    for (let i = 0; i < 10; i++) {
      const b = h.entre(0.25, 0.6);
      const p = finir(lissee('refend', [4, 3], 0, b, h.entre(1, 2.8), h));
      expect(p).toHaveLength(1);
      expect(p[0].surface?.exact).toBeTruthy();
      const bouts = st().walls.filter((w) => Math.abs(Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) - b) < 0.08);
      expect(bouts).toHaveLength(1);
    }
  });

  it('les baies et les meubles du mur ne bougent pas ; un étage et un passage de plus le posent aussi', () => {
    const plat = (id: string, x0: number, x1: number, type: string, h: number, y: number) => ({
      id: `00000000-0000-4000-8000-0000000000${id}`, type, category: type, confidence: 'high', length: x1 - x0, height: h,
      transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, (x0 + x1) / 2, y, 0, 1],
    });
    const h = hasard(26);
    const { surfaces, retours } = lissee('saillie', [5, 3], 0.4, 0.25, 2.6, h, 0);
    const lit = { id: '00000000-0000-4000-8000-0000000000aa', category: 'bed', width: 1.4, height: 0.5, depth: 1.9, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1.3, -1, 2, 1] };
    const r = { modelPath: '', passages: 1, objects: [lit], retours, surfaces: [...surfaces, plat('b1', 0.6, 1.8, 'window', 1.2, 0.2), plat('b2', 3.6, 4.4, 'door', 2.05, -0.22)] };
    const places = () => st().openings.map((o) => [Math.min(o.a.x, o.b.x), Math.max(o.a.x, o.b.x), o.a.z].map((x) => Math.round(x * 100) / 100 + 0)).sort((x, y) => x[0] - y[0]);
    finir({ ...r, retours: [] });
    const [sans, meuble] = [places(), st().objects[0].transform.slice(12)];
    const p = finir(r);
    expect(p[0].surface?.area).toBeCloseTo(15 - 0.1, 1);
    expect(p[0].surface?.pts).toHaveLength(8);
    expect(places()).toEqual(sans);
    st().objects[0].transform.slice(12).forEach((v, i) => expect(v).toBeCloseTo(meuble[i], 9));
    // Un passage de plus relivre la pièce : le retour y est encore, une seule fois.
    const murs = st().walls.length;
    st().finalizeMerge({ ...r, passages: 2 } as never);
    expect(st().walls).toHaveLength(murs);
    expect(roomParts(st().walls, st().rooms as never)[0].surface?.area).toBeCloseTo(15 - 0.1, 1);
    // Le même relevé, posé en étage.
    st().finalizeEtage(r as never, 1);
    const haut = st().walls.filter((w) => w.niveau === 1);
    expect(haut).toHaveLength(st().walls.filter((w) => !w.niveau).length);
    expect(st().openings.filter((o) => o.niveau === 1)).toHaveLength(2);
  });

  const rectangle = (L = 4, l = 3): WallSeg[] => [[0, 0], [L, 0], [L, l], [0, l]].map((p, i, c) => ({
    id: `m${i}`, type: 'wall', a: { x: p[0], z: p[1] }, b: { x: c[(i + 1) % 4][0], z: c[(i + 1) % 4][1] }, height: 2.5, yCenter: 1.25,
  } as WallSeg));
  const lu = (mur: string, longueur: number, place: number[], de: number, a: number, avance: number) =>
    ({ mur, etat: 'retour' as const, vu: 1, longueur, cote: 1, place, retours: [{ type: 'saillie' as const, de, a, avance }], doutes: [] });
  const surface = (murs: WallSeg[]) => {
    const p = roomParts(murs, [{ id: 'r', name: '', wallIds: murs.map((w) => w.id) }] as never);
    return p.filter((x) => x.surface?.exact).map((x) => x.surface!.area);
  };
  it('la gaine d’angle, lue sur ses deux murs, se pose une fois', () => {
    const r = poserLesRetours(rectangle(), [lu('m0', 4, [2, 0, 1, 0], 3.7, 4, 0.25), lu('m1', 3, [4, 1.5, 0, 1], 0, 0.25, 0.3)], surface);
    expect(r).toMatchObject({ poses: 1, ecartes: { dejaLa: 1 } });
    expect(surface(r.murs)[0]).toBeCloseTo(12 - 0.075, 2);
  });
  it('dans le doute, le plan reste celui de RoomPlan, au mur près', () => {
    const murs = rectangle();
    const cas: [string, WallSeg[], ReturnType<typeof lu>][] = [
      ['place', murs, lu('m0', 4, [2, 1.2, 1, 0], 1, 1.5, 0.3)],
      ['angle', murs.slice(0, 1).concat(murs.slice(2)), lu('m0', 4, [2, 0, 1, 0], 3.7, 4, 0.25)],
      // La pièce n'était pas fermée : rien pour vérifier.
      ['contour', murs.slice(0, 3), lu('m0', 4, [2, 0, 1, 0], 1, 1.5, 0.3)],
      // De l'autre côté du mur, la surface grandirait au lieu de baisser.
      ['contour', murs, { ...lu('m0', 4, [2, 0, 1, 0], 1, 1.5, 0.3), cote: -1 }],
    ];
    for (const [raison, avant, x] of cas) {
      const r = poserLesRetours(avant, [x], surface);
      expect([raison, r.poses, r.ecartes, r.murs]).toEqual([raison, 0, { [raison]: 1 }, avant]);
    }
  });
});

describe('LIRE UN MUR', () => {
  const lire = (f: Retour | Piege, graine: number) => {
    const h = hasard(graine);
    const s = tirerMur(f, h);
    return { s, lu: lireLeMur(filmerLeMur(s, h), s.L + s.cadre.d1 - s.cadre.d0, s.H) };
  };
  it.each(['doublage', 'refend', 'niche'] as Retour[])('%s : trouvé, à deux centimètres près', (f) => {
    const { s, lu } = lire(f, 41);
    expect(lu.retours).toHaveLength(1);
    expect(Math.abs(lu.retours[0].avance - s.vrai!.avance)).toBeLessThan(0.02);
    expect(Math.abs(lu.retours[0].de + s.cadre.d0 - s.vrai!.de)).toBeLessThan(0.03);
  });
  it.each(['armoire', 'rideau', 'radiateur', 'porteOuverte', 'plinthe', 'grosConduit', 'bibliotheque', 'murNu'] as Piege[])('%s : aucun retour', (f) => {
    expect(lire(f, 42).lu.retours).toEqual([]);
  });

  it('les cases du natif se déplient telles quelles', () => {
    const c: CelluleDeMur = { u: 3.03, v: 2.45, w: 0.215, face: 3, n: 5, seul: true, moyen: true };
    for (const n of [1, 2, 3]) {
      const lu = deplier(plier(Array.from({ length: n }, () => c)));
      expect(lu).toHaveLength(n);
      for (const k of ['u', 'v', 'w', 'face', 'n', 'seul', 'moyen'] as const) expect(Number(lu[0][k])).toBeCloseTo(Number(c[k]), 6);
    }
  });
  it('une fenêtre, un meuble, un rideau tiré : rien ne se pose ; et le bilan ne garde que des cotes', () => {
    const h = hasard(43);
    const s = tirerMur('murNu', h);
    s.L = 4;
    s.boites.push({ u: [1.5, 1.9], v: [0, s.H], w: [0, 0.15] });
    const d = { id: 'm', longueur: 4, hauteur: s.H, cote: 1, cases: plier(filmerLeMur(s, h)), baies: [] as number[][], meubles: [] as number[][], place: [2, 0, 1, 0] };
    expect(trancherLeMur(d).retours).toHaveLength(1);
    expect(trancherLeMur({ ...d, baies: [[1200, 1700]] })).toMatchObject({ retours: [], doutes: [{ raison: 'baie' }] });
    expect(trancherLeMur({ ...d, meubles: [[1400, 2000]] })).toMatchObject({ retours: [], doutes: [{ raison: 'meuble' }] });
    expect(trancherLeMur({ ...d, baies: [[2100, 3300]] })).toMatchObject({ retours: [], doutes: [{ raison: 'rideau' }] });
    const r = avecLesRetoursLus({ surfaces: [], objects: [], devants: [d, { ...d, id: 'n', baies: [[1200, 1700]] }] } as never) as never as { devants?: unknown };
    expect(r.devants).toBeUndefined();
    const b = bilanDesReliefs(r as never);
    expect(b.retours).toMatchObject({ murs: 2, saillies: 1, refends: 0, raisons: { baie: 1 } });
    expect(phrasesDesMesures(undefined, b).join()).toMatch(/Retours sur 2 murs : 1 lu · 1 non posé \(sur une baie\) · mur nu à \d+ mm/);
    const pose = { ...b, retours: { ...b.retours!, poses: 0, ecartes: { contour: 1 } } };
    expect(phrasesDesMesures(undefined, pose).join()).toContain('non tracés, 0 tiendrait au plan (1 : la pièce ne tenait plus)');
  });
});
