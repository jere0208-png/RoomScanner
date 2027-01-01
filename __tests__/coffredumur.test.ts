/**
 * LE COFFRE QUI COURT SUR TOUT LE MUR — relevé du patron, le 31/12/2026 : « le
 * coffre de volet roulant en placo n'a pas été détecté », et la 3D « laisse juste
 * un vide au lieu de compléter avec un coffre ». RoomPlan arrête le mur sous le
 * coffre ; son voisin de droite monte au plafond, celui de gauche non plus.
 *
 * Deux promesses : jamais de vide au-dessus d'un mur sous un plafond plat, et un
 * volume posé seulement quand il est mesuré.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import type { DessusDeMur, ScanResult, SurfaceData } from 'react-native-room-scan';
import { useScanStore } from '../src/store/scanStore';
import { empriseDuCaisson, estUnCaisson } from '../src/geometry/caisson';
import { avecLesHautsDesMurs, deplierLeHaut, estUnMeubleHaut, lireLeDessus } from '../src/geometry/hautDesMurs';
import { SuiviDesCoffres } from '../src/geometry/hautEnDirect';
import { buildScene } from '../src/geometry/scene3d';
import { MAQUETTE } from '../src/ui/maquette';
import { hasard } from '../tools/epreuves/scenesDuScan';
import { filmerHaut, tirerHaut, type SceneDeHaut } from '../tools/epreuves/scenesDesRetombees';
import { baveDuScan, filmer, type Prise, type V3 } from '../tools/epreuves/camera';
import { CONDITIONS_MUR } from '../tools/epreuves/scenesDesMurs';
import { COFFRES_LUS } from '../src/geometry/coffreLidar';

// Ces épreuves jugent la boîte elle-même ; livrée éteinte, voir `coffreeteint`.
COFFRES_LUS.poser = true;

/** Un mur de `a` à `b`, dont le haut est à `haut`. */
const mur = (id: string, a: [number, number], b: [number, number], haut: number): SurfaceData => {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const L = Math.hypot(dx, dz);
  return {
    id, type: 'wall', length: L, height: haut,
    transform: [dx / L, 0, dz / L, 0, 0, 1, 0, 0, -dz / L, 0, dx / L, 0, (a[0] + b[0]) / 2, haut / 2, (a[1] + b[1]) / 2, 1],
  };
};
const fenetre = (x: number, large: number, bas: number, haut: number): SurfaceData => ({
  id: 'fenetre', type: 'window', length: large, height: haut - bas,
  transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, (haut + bas) / 2, 0, 1],
});

/** Sa pièce, aux cotes inventées : le mur de la fenêtre au nord, d'est en ouest. `ouvert` : le contour ne se ferme pas. */
function sonCas(o: { L?: number; H?: number; arret?: number; dessus?: DessusDeMur; ouvert?: boolean } = {}): ScanResult {
  const { L = 3.6, H = 2.5, arret = 2.18, ouvert = false } = o;
  const surfaces = [
    mur('nord', [0, 0], [L, 0], arret),
    mur('est', [L, 0], [L, 3.4], H),
    mur('sud', [L, 3.4], [ouvert ? 1.9 : 1.2, 3.4], H),
    mur('pan', [1.2, 3.4], [1.2, 3.9], H),
    mur('fond', [1.2, 3.9], [0, 3.9], H),
    // Le voisin de gauche s'est arrêté aussi bas que lui.
    mur('ouest', [0, 3.9], [0, 0], arret + 0.01),
    fenetre(L / 2, 1.4, 0.95, arret - 0.05),
  ];
  return avecLesHautsDesMurs({ modelPath: '', surfaces, objects: [], ...(o.dessus ? { dessusDesMurs: [o.dessus] } : {}) } as ScanResult);
}
const scanner = (r: ScanResult) => {
  useScanStore.getState().finalize(r);
  const st = useScanStore.getState();
  return { murs: st.walls, coffres: st.objects.filter(estUnCaisson), baies: st.openings, pieces: st.rooms };
};
const hauts = (murs: { yCenter: number; height: number }[]) => murs.map((w) => w.yCenter + w.height / 2);

/** Son coffre, filmé : `graine` choisit la pièce et la main. */
const filme = (graine: number, famille: SceneDeHaut['famille'] = 'murAMurRideaux', place?: number[]) => {
  const h = hasard(graine);
  const s = tirerHaut(famille, h);
  s.mur.cadre = { dw: 0, angle: 0, d0: 0, d1: 0 };
  const d = filmerHaut(s, h, { flou: 1 });
  return { s, dessus: { ...d, id: 'nord', place: place ?? [s.mur.L / 2, 0, 1, 0] } };
};

describe('le mur de la fenêtre, arrêté sous le coffre', () => {
  it('monte jusqu’au plafond : aucun vide, même quand la profondeur n’a rien vu', () => {
    for (const ouvert of [false, true]) {
      const { murs, coffres } = scanner(sonCas({ ouvert }));
      expect(murs.length).toBeGreaterThanOrEqual(6);
      for (const h of hauts(murs)) expect(h).toBeCloseTo(2.5, 2);
      // Rien de mesuré : rien d'inventé.
      expect(coffres).toEqual([]);
    }
  });

  it('et porte son coffre, mesuré, d’un angle à l’autre', () => {
    for (const [graine, ouvert] of [[1, false], [2, true]] as const) {
      const { s, dessus } = filme(graine);
      const H = s.mur.H;
      // Le voisin de droite s'arrête cinq centimètres sous le vrai plafond.
      const { murs, coffres, baies, pieces } = scanner(sonCas({ L: s.mur.L, H: H - 0.05, arret: s.arret, dessus, ouvert }));
      expect(coffres).toHaveLength(1);
      const c = coffres[0];
      expect(Math.abs(c.depth - s.vrai!.avance)).toBeLessThan(0.03);
      expect(Math.abs(c.height - (H - s.vrai!.bas))).toBeLessThan(0.03);
      expect(c.width).toBeCloseTo(s.mur.L, 1);
      expect(c.transform[13] + c.height / 2).toBeCloseTo(H, 1);
      // Il avance vers la pièce, et il est à elle.
      const zs = empriseDuCaisson(c).map((p) => p.z);
      expect(Math.min(...zs)).toBeGreaterThan(-0.05);
      expect(Math.max(...zs)).toBeGreaterThan(0.08);
      expect(c.roomId).toBe(pieces[0].id);
      // Tous les murs au même plafond, le vrai ; et la fenêtre n'a pas un second coffre.
      for (const h of hauts(murs)) expect(Math.abs(h - H)).toBeLessThan(0.03);
      expect(baies.every((b) => !b.coffreSaillie)).toBe(true);
    }
  });

  it('retrouvé par sa place quand RoomPlan a renommé le mur, et vu dans l’autre sens', () => {
    // Le mur au plan court d'ouest en est ; la lecture, d'est en ouest, la pièce à sa droite.
    const lu = { mur: 'autre', longueur: 3.6, cote: -1, place: [1.8, 0, -1, 0], etat: 'coffre' as const, plafond: 0.32, coffre: { de: 0.4, a: 2.6, avance: 0.25, bas: 0 } };
    const { coffres } = scanner({ ...sonCas(), hautsDesMurs: [lu] });
    expect(coffres).toHaveLength(1);
    const [xs, zs] = [empriseDuCaisson(coffres[0]).map((p) => p.x), empriseDuCaisson(coffres[0]).map((p) => p.z)];
    expect(Math.min(...xs)).toBeCloseTo(1, 1);
    expect(Math.max(...xs)).toBeCloseTo(3.2, 1);
    expect(Math.min(...zs)).toBeGreaterThan(-0.05);
    expect(Math.max(...zs)).toBeGreaterThan(0.2);
  });

  it('des rideaux jusqu’au plafond, sans coffre : le mur monte, rien ne se pose', () => {
    const { s, dessus } = filme(4, 'rideauAuPlafond');
    const { murs, coffres } = scanner(sonCas({ L: s.mur.L, H: s.mur.H, arret: s.arret, dessus }));
    expect(coffres).toEqual([]);
    for (const h of hauts(murs)) expect(Math.abs(h - s.mur.H)).toBeLessThan(0.03);
  });
});

describe('ce qui a la forme d’un coffre et n’en est pas un', () => {
  it('des meubles hauts de cuisine d’un angle à l’autre : déclarés, ou au-dessus d’un évier sans fenêtre', () => {
    const { s, dessus } = filme(29, 'murAMur');
    const { L, H } = s.mur;
    const o = { L, H, arret: s.arret, dessus };
    const objet = (category: string, y: number, height: number, width: number, depth: number) =>
      ({ id: category, category, width, height, depth, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, L / 2, y, depth / 2, 1] });
    const avec = (objects: unknown[], sansBaie = false) => {
      const r = sonCas(o);
      const brut = { ...r, hautsDesMurs: undefined };
      const surfaces = brut.surfaces!.filter((x) => !sansBaie || x.type === 'wall');
      return scanner(avecLesHautsDesMurs({ ...brut, surfaces, objects, dessusDesMurs: [dessus] } as ScanResult));
    };
    const evier = objet('sink', 0.85, 0.2, 0.6, 0.5);
    // Une fenêtre sous lui : un coffre, même au-dessus d'un évier.
    expect(avec([evier]).coffres).toHaveLength(1);
    expect(avec([evier], true).coffres).toEqual([]);
    expect(avec([objet('storage', H - 0.2, 0.36, L * 0.8, 0.35)]).coffres).toEqual([]);
    // Le mur renommé par la réunion des passages : retrouvé par sa place, et le même refus.
    const renomme = (objects: unknown[], sansBaie = false) => {
      const { hautsDesMurs, ...brut } = sonCas(o);
      expect(hautsDesMurs).toBeDefined();
      const surfaces = brut.surfaces!.filter((x) => !sansBaie || x.type === 'wall');
      return avecLesHautsDesMurs({ ...brut, surfaces, objects, dessusDesMurs: [{ ...dessus, id: 'ancien' }] } as ScanResult).hautsDesMurs![0];
    };
    expect(renomme([evier]).coffre).toBeDefined();
    expect(renomme([objet('storage', H - 0.2, 0.36, L * 0.8, 0.35)])).toMatchObject({ etat: 'plafond', raison: 'meuble' });
    expect(renomme([evier], true)).toMatchObject({ etat: 'plafond', raison: 'meuble' });
    // Une porte, même large, n'est pas une fenêtre : des placards d'entrée.
    const sousUneBaie = (type: string, length: number) => {
      const brut = { ...sonCas(o), hautsDesMurs: undefined };
      const surfaces = brut.surfaces!.map((x) => (x.type === 'wall' ? x : { ...x, type, length }));
      return avecLesHautsDesMurs({ ...brut, surfaces, objects: [], dessusDesMurs: [dessus] } as unknown as ScanResult).hautsDesMurs![0].etat;
    };
    expect(['door', 'opening', 'window'].map((t) => sousUneBaie(t, 1.4))).toEqual(['plafond', 'plafond', 'coffre']);
    expect(sousUneBaie('door', 0.83)).toBe('plafond');
    // Et sans coffre, le mur monte quand même.
    for (const h of hauts(avec([evier], true).murs)) expect(Math.abs(h - H)).toBeLessThan(0.03);
  });

  it('à fort flou, une cantonnière et un vrai dessous se ressemblent : rien ne se pose', () => {
    for (const [f, g] of [['cantonniere', 21], ['bandeauMurAMur', 22], ['cantonniereRigide', 23]] as const) {
      const h = hasard(g);
      const s = tirerHaut(f, h);
      const d = filmerHaut(s, h, { flou: 2, derive: 0.02 });
      const l = lireLeDessus(deplierLeHaut(d.points), d.longueur);
      expect([l.etat, l.coffre]).toEqual(['plafond', undefined]);
    }
  });
});

describe('quand le suivi a glissé, comme sur son vrai relevé du 01/01/2027', () => {
  /*
    La forme de son cas, aux cotes d'ici : d'un angle à l'autre, une vingtaine de
    centimètres d'avancée, un mur arrêté quatre centimètres au-dessus du dessous. La
    face et le plafond existent en deux exemplaires. `creux` : le même, en bandeau.
  */
  const sien = (creux: boolean, flou: number, graine: number) => {
    const h = hasard(graine);
    const s = tirerHaut('murAMur', h);
    const [L, H, bas, avance] = [s.mur.L, 2.6, 2.25, 0.2];
    s.mur.H = H;
    s.mur.boites = [{ u: [-1, L + 1], v: [bas, 3], w: creux ? [avance - 0.018, avance] : [-0.3, avance] }];
    s.plafond = H;
    s.arret = bas + 0.04;
    return lireAvec(filmerHaut(s, h, { ...CONDITIONS_MUR['vrai relevé'], flou }), { avance, H, arret: s.arret });
  };
  const lireAvec = (d: DessusDeMur, cotes: { avance: number; H: number; arret: number }) => ({
    d, cotes, lu: (bave = d.bave) => lireLeDessus(deplierLeHaut(d.points), d.longueur, bave),
  });
  it('bave mesurée et faible : le coffre se pose ; le même en bandeau creux, non', () => {
    const plein = sien(false, 1, 71);
    const l = plein.lu();
    expect(l.etat).toBe('coffre');
    expect(Math.abs(l.coffre!.avance - plein.cotes.avance)).toBeLessThan(0.04);
    expect(Math.abs(l.plafond! + plein.cotes.arret - plein.cotes.H)).toBeLessThan(0.04);
    expect(sien(true, 1, 72).lu().coffre).toBeUndefined();
  });
  it('bave forte, ou qu’on n’a pas mesurée : rien ne se pose, et le mur monte', () => {
    for (const graine of [73, 74, 75]) {
      const b = sien(true, 2, graine);
      for (const l of [b.lu(), lireLeDessus(deplierLeHaut(b.d.points), b.d.longueur)]) {
        expect([l.etat, l.coffre]).toEqual(['plafond', undefined]);
        expect(Math.abs(l.plafond! + b.cotes.arret - b.cotes.H)).toBeLessThan(0.05);
      }
    }
  });
  it('un rampant reste un rampant', () => {
    for (const f of ['rampant', 'petitRampant'] as const) {
      const h = hasard(76);
      const s = tirerHaut(f, h);
      const d = filmerHaut(s, h, CONDITIONS_MUR['vrai relevé']);
      expect(lireLeDessus(deplierLeHaut(d.points), d.longueur, d.bave).etat).toBe('pente');
    }
  });
  it('la bave se mesure : elle suit le flou de l’image, glissement et bruit compris', () => {
    // Deux meubles devant un mur : des arêtes franches.
    const meubles = [[[0.3, 0.9], [0, 0.9], [0, 0.45]], [[1.6, 2.2], [0.5, 1.6], [0, 0.3]]];
    const rayon = (les: number[][][]) => (o: V3, d: V3) => {
      let t = d[2] < 0 ? -o[2] / d[2] : Infinity;
      if (d[1] > 0) t = Math.min(t, (2.5 - o[1]) / d[1]);
      if (d[0] < 0) t = Math.min(t, -o[0] / d[0]);
      for (const m of les) {
        const bornes = m.map(([a, b], k) => [(a - o[k]) / d[k], (b - o[k]) / d[k]]);
        const [de, a] = [Math.max(...bornes.map((x) => Math.min(...x))), Math.min(...bornes.map((x) => Math.max(...x)))];
        if (de <= a && de > 0) t = Math.min(t, de);
      }
      return Number.isFinite(t) ? t : null;
    };
    const mesurer = (flou: number, les = meubles, recul = 0) => {
      const h = hasard(77);
      const baves: number[] = [];
      const prises: Prise[] = Array.from({ length: 12 }, (_, passage) => ({ oeil: [h.entre(0.3, 2.4), 1.45, h.entre(1.5, 2.6) + recul], vise: [h.entre(0.5, 2), h.entre(0.6, 1.5), 0], passage }));
      filmer(rayon(les), prises, h, { ...CONDITIONS_MUR['vrai relevé'], flou }, baves);
      return { lu: baveDuScan(baves), rampes: baves.filter((b) => b > 3).length };
    };
    expect(Math.abs(mesurer(1).lu! - 1)).toBeLessThan(0.15);
    expect(Math.abs(mesurer(2).lu! - 2)).toBeLessThan(0.3);
    // Une pièce vide n'a que ses coins : des rampes, pas des arêtes. On ne sait pas, et on le dit.
    const vide = mesurer(1, []);
    expect(vide.rampes).toBeGreaterThan(20);
    expect(vide.lu).toBeUndefined();
    // La même, une porte ouverte sur un couloir : ses deux bords suffisent.
    const perce = [[[-1, 0.9], [0, 3], [1.2, 1.3]], [[1.7, 4], [0, 3], [1.2, 1.3]], [[0.9, 1.7], [2.04, 3], [1.2, 1.3]]];
    expect(Math.abs(mesurer(1, perce, 1.3).lu! - 1)).toBeLessThan(0.15);
    expect(mesurer(2, perce, 1.3).lu!).toBeGreaterThan(1.5);
  });
});

it('une armoire que RoomPlan dit trop haute n’ôte pas le coffre au-dessus d’une fenêtre', () => {
  const lu = { plafond: 0.35, coffre: { de: 0, a: 3, avance: 0.25, bas: 0 } };
  const armoire = { u: [0, 1.4] as [number, number], v: [-2.1, 0.3] as [number, number], w: 0.55, cuisine: false };
  const baies: [number, number][] = [[1.5, 2.7]];
  expect(estUnMeubleHaut(lu, { baies, objets: [armoire] })).toBe(false);
  expect(estUnMeubleHaut(lu, { baies, objets: [{ ...armoire, v: [-0.1, 0.3] }] })).toBe(true);
  expect(estUnMeubleHaut(lu, { baies: [], objets: [armoire] })).toBe(true);
  // Un placard au-dessus de la porte d'une entrée, que RoomPlan l'ait vue ou non.
  const placard = { plafond: 0.28, coffre: { de: 0, a: 2.4, avance: 0.37, bas: 0 } };
  expect(estUnMeubleHaut(placard, { baies: [], portes: [[0.7, 1.5]], objets: [] })).toBe(true);
  expect(estUnMeubleHaut(placard, { baies: [], objets: [] })).toBe(true);
  // Le coffre du patron, sous une baie vitrée que RoomPlan nomme « porte » la nuit ; un coffrage sur un mur nu ; un caisson large et mince.
  const coffrage = (avance: number, haut: number) => ({ plafond: haut, coffre: { de: 0, a: 2.4, avance, bas: 0 } });
  expect(estUnMeubleHaut(coffrage(0.22, 0.36), { baies: [], portes: [[0.5, 2.2]], objets: [] })).toBe(false);
  expect(estUnMeubleHaut(coffrage(0.28, 0.3), { baies: [], objets: [] })).toBe(false);
  expect(estUnMeubleHaut(coffrage(0.5, 0.15), { baies: [], objets: [] })).toBe(false);
  // Un meuble de 35 cm de haut, lu 31 sur un relevé qui s'étale de trois centimètres.
  const meuble = { plafond: 0.313, coffre: { de: 0.5, a: 2.3, avance: 0.28, bas: 0 } };
  expect(estUnMeubleHaut({ ...meuble, preuves: { etale: 0.029 } as never }, { baies: [], objets: [] })).toBe(true);
  expect(estUnMeubleHaut({ ...meuble, preuves: { etale: 0.004 } as never }, { baies: [], objets: [] })).toBe(false);
});

describe('partout où un relevé entre au plan', () => {
  const vu = (L: number) => [{
    mur: 'nord', longueur: L, cote: 1, place: [L / 2, 0, 1, 0], etat: 'coffre' as const, plafond: 0.32, coffre: { de: 0, a: L, avance: 0.28, bas: 0 },
  }];
  it('au passage de plus il ne se pose pas deux fois, et à l’étage il monte avec les murs', () => {
    const r = { ...sonCas(), passages: 1, hautsDesMurs: vu(3.6) } as ScanResult;
    const plan = scanner(r);
    expect(plan.coffres).toHaveLength(1);
    // La fenêtre qu'il couvre n'a plus son coffre à elle, mais on sait qu'il y en a un : un indice de baie vitrée.
    expect(plan.baies.find((b) => b.id === 'fenetre')).toMatchObject({ hautVu: 'coffre' });
    useScanStore.getState().finalizeMerge({ ...r, passages: 2 } as ScanResult);
    expect(useScanStore.getState().objects.filter(estUnCaisson)).toHaveLength(1);
    useScanStore.getState().finalizeEtage(r, 1);
    const st = useScanStore.getState();
    expect(st.objects.filter(estUnCaisson)).toHaveLength(2);
    for (const w of st.walls.filter((x) => x.niveau === 1)) expect(w.height).toBeCloseTo(2.5, 2);
  });

  it('il se voit en 3D et dans la visite : un volume sous le plafond, contre le mur', () => {
    const r = { ...sonCas(), hautsDesMurs: vu(3.6) } as ScanResult;
    scanner(r);
    const { walls, openings, objects, rooms } = useScanStore.getState();
    const faces = (o: typeof objects) => buildScene(walls, openings, o, { palette: MAQUETTE, showSurfaces: true, rooms }).faces;
    const plus = faces(objects).length - faces([]).length;
    expect(plus).toBeGreaterThan(3);
    // Son dessous, à 2,18 m, 28 cm devant le mur.
    expect(faces(objects).some((f) => f.pts.every((p) => Math.abs(p.y - 2.18) < 0.02))).toBe(true);
  });
});

describe('pendant le scan', () => {
  const passe = (famille: SceneDeHaut['famille'], graine: number, images: number, regards = images) => {
    const s = tirerHaut(famille, hasard(graine));
    return { s, d: { ...filmerHaut(s, hasard(graine + 900), { flou: 1, images }), place: [s.mur.L / 2, 0, 1, 0], sommet: s.arret, regards: Array.from({ length: 5 }, () => regards) } };
  };
  it('le coffre s’annonce à la deuxième lecture qui s’accorde, et ne se reprend pas', () => {
    const suivi = new SuiviDesCoffres();
    const { s, d } = passe('murAMur', 50, 10);
    expect(suivi.suivre([d])[0].etat).toBe('rien');
    const [l] = suivi.suivre([passe('murAMur', 50, 16).d]);
    expect(l.etat).toBe('sur');
    expect(Math.abs(l.volume!.avance - s.vrai!.avance)).toBeLessThan(0.03);
    expect(Math.abs(l.volume!.hauteur - (s.mur.H - s.vrai!.bas))).toBeLessThan(0.03);
    // Son centre est sous le plafond, devant le mur.
    expect(l.volume!.centre[1] + l.volume!.hauteur / 2).toBeCloseTo(s.mur.H, 1);
    expect(l.volume!.centre[2]).toBeCloseTo(l.volume!.avance / 2, 2);
    // RoomPlan renomme le mur, et une lecture plus pauvre ne l'efface pas.
    const [m] = suivi.suivre([{ ...d, id: 'renomme', points: '' }]);
    expect([m.cle, m.etat]).toEqual([l.cle, 'sur']);
  });
  it('pas encore vu : il dit où ; regardé sans rien obtenir, il ne réclame plus', () => {
    const { d } = passe('nu', 51, 6);
    const [l] = new SuiviDesCoffres().suivre([{ ...d, points: '', regards: [2, 2, 2, 2, 2] }]);
    expect([l.etat, l.manque?.quoi]).toEqual(['aVoir', 'plafond']);
    expect(new SuiviDesCoffres().suivre([{ ...d, points: '', regards: [40, 40, 40, 40, 40] }])[0].etat).toBe('rien');
  });
});

describe('les murs qui doivent rester bas', () => {
  const [L, l] = [4, 3];
  const piece = (nord: number, est: number, sud: number, ouest: number) => [
    mur('nord', [0, 0], [L, 0], nord), mur('est', [L, 0], [L, l], est), mur('sud', [L, l], [0, l], sud), mur('ouest', [0, l], [0, 0], ouest),
  ];
  const haut = (surfaces: SurfaceData[], id: string, plus: Partial<ScanResult> = {}) => {
    const w = scanner({ modelPath: '', surfaces, objects: [], ...plus } as ScanResult).murs.find((x) => x.id === id)!;
    return w.yCenter + w.height / 2;
  };
  it('le garde-corps, la double hauteur, la paroi de douche', () => {
    expect(haut([...piece(2.5, 2.5, 2.5, 2.5), mur('bas', [2, 0], [2, 1.5], 1)], 'bas')).toBeCloseTo(1, 2);
    expect(haut(piece(2.5, 5, 5, 5), 'nord')).toBeCloseTo(2.5, 2);
    expect(haut([...piece(2.5, 2.5, 2.5, 2.5), mur('douche', [1, 0], [1, 0.9], 2)], 'douche')).toBeCloseTo(2, 2);
  });
  it('les deux pieds d’un comble, et le mur bas dont on a vu le rampant', () => {
    expect(haut(piece(2, 2.6, 2, 2.6), 'nord')).toBeCloseTo(2, 2);
    const vu = { mur: 'nord', longueur: L, cote: 1, place: [L / 2, 0, 1, 0], etat: 'pente' as const };
    expect(haut(piece(2, 2.6, 2.6, 2.6), 'nord', { hautsDesMurs: [vu] })).toBeCloseTo(2, 2);
  });
  it('une cloison voulue basse : le plafond se voit devant, mais rien ne le joint ; et elle ne fait monter personne', () => {
    for (const graine of [61, 62, 63]) {
      const h = hasard(graine);
      const s = tirerHaut('cloisonBasse', h);
      s.mur.cadre = { dw: 0, angle: 0, d0: 0, d1: 0 };
      const d = filmerHaut(s, h, CONDITIONS_MUR['vrai relevé']);
      expect(lireLeDessus(deplierLeHaut(d.points), d.longueur, d.bave).monte).toBe(0);
      const [L, H] = [s.mur.L, s.mur.H];
      const surfaces = [mur('nord', [0, 0], [L, 0], s.arret), mur('est', [L, 0], [L, 3], H), mur('sud', [L, 3], [0, 3], H), mur('ouest', [0, 3], [0, 0], H)];
      const r = avecLesHautsDesMurs({ modelPath: '', surfaces, objects: [], dessusDesMurs: [{ ...d, id: 'nord', place: [L / 2, 0, 1, 0] }] } as unknown as ScanResult);
      const nord = scanner(r).murs.find((w) => w.id === 'nord')!;
      expect(Math.abs(nord.yCenter + nord.height / 2 - s.arret)).toBeLessThan(0.03);
    }
  });
  it('le faux plafond de toute la pièce', () => {
    const vu = { mur: 'nord', longueur: L, cote: 1, place: [L / 2, 0, 1, 0], etat: 'plafond' as const, plafond: 0.004 };
    expect(haut(piece(2.2, 2.5, 2.2, 2.2), 'nord', { hautsDesMurs: [vu] })).toBeCloseTo(2.2, 2);
  });
});

describe('ce que la profondeur dit du haut d’un mur', () => {
  const lire = (famille: SceneDeHaut['famille'], graine: number) => {
    const { s, dessus } = filme(graine, famille);
    return { s, l: lireLeDessus(deplierLeHaut(dessus.points), dessus.longueur, dessus.bave) };
  };
  it('une poutre, un caisson qui fait le tour : des volumes', () => {
    for (const f of ['poutre', 'caissonnage'] as const) {
      const { s, l } = lire(f, 11);
      expect(l.etat).toBe('coffre');
      expect(Math.abs(l.coffre!.avance - s.vrai!.avance)).toBeLessThan(0.03);
    }
  });
  it('vu de trop loin : rien ne se pose, le mur monte ; revu de près, le coffre est là', () => {
    const h = hasard(20);
    const s = tirerHaut('murAMur', h);
    const film = (recul: [number, number], graine: number) => filmerHaut(s, hasard(graine), { flou: 1, recul });
    const [loin, pres] = [film([2.7, 3.2], 5), film([1.4, 2.4], 6)];
    const l = lireLeDessus(deplierLeHaut(loin.points), loin.longueur, loin.bave);
    expect(l).toMatchObject({ etat: 'plafond', raison: 'loin' });
    expect(l.coffre).toBeUndefined();
    expect(Math.abs(l.plafond! + s.arret - s.plafond!)).toBeLessThan(0.03);
    expect(lireLeDessus(deplierLeHaut(pres.points), pres.longueur, pres.bave).etat).toBe('coffre');
  });
  it('un rampant doux, un îlot, un faux plafond large : le mur s’arrête où il faut', () => {
    for (const [f, graine] of [['rampantDoux', 21], ['rampantDoux', 22], ['ilot', 23], ['fauxPlafondLarge', 24]] as const) {
      const h = hasard(graine);
      const s = tirerHaut(f, h);
      const d = filmerHaut(s, h, CONDITIONS_MUR['vrai relevé']);
      const l = lireLeDessus(deplierLeHaut(d.points), d.longueur, d.bave);
      expect(l.etat).toBe(f === 'rampantDoux' ? 'pente' : 'plafond');
      if (f !== 'rampantDoux') expect(Math.abs(l.plafond! + s.arret - s.plafond!)).toBeLessThan(0.04);
    }
  });
  it('sans savoir combien l’iPhone bave, même un relevé calme ne pose pas une boîte mince', () => {
    const { dessus } = filme(17, 'murAMur');
    const lu = (bave?: number) => lireLeDessus(deplierLeHaut(dessus.points), dessus.longueur, bave);
    expect(lu(dessus.bave).etat).toBe('coffre');
    expect(lu(dessus.bave).coffre!.avance).toBeLessThan(0.32);
    for (const bave of [undefined, 2]) expect(lu(bave)).toMatchObject({ etat: 'plafond', raison: 'flou' });
  });
  it('une cantonnière, un climatiseur, un placard, un meuble haut, un panneau de tissu : non', () => {
    for (const f of ['cantonniere', 'climatiseur', 'placardToit', 'meubleHaut', 'voilageTendu'] as const) expect(lire(f, 12).l.etat).toBe('plafond');
  });
  it('un rampant n’est ni un plafond ni un coffre', () => {
    for (const f of ['rampant', 'petitRampant'] as const) expect(lire(f, 13).l.etat).toBe('pente');
  });
  it('des points illisibles ne disent rien', () => {
    expect(lireLeDessus(deplierLeHaut(''), 3).etat).toBe('pasVu');
    expect(lireLeDessus(deplierLeHaut('pas du base 64 !'), 3).etat).toBe('pasVu');
  });
});
