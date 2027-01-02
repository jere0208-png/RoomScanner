/**
 * CHAQUE CONSTAT RÉPARABLE SE RÉPARE D'UN APPUI — règle du patron, 02/01/2027.
 *
 * Trois promesses, tenues sur l'exemple, le studio, le T2, le T3, des plans au
 * hasard et un scan simulé : la réparation fait disparaître son constat, n'en
 * crée pas d'autre, et un seul « Annuler » rend l'état d'avant.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async () => []),
  getAllKeys: jest.fn(async () => []),
}));

import type { ObjectData, ScanResult } from 'react-native-room-scan';
import { appartementExemple } from '../src/data/exemple';
import { logementPret } from '../src/data/logements';
import type { Fixture } from '../src/geometry/electrical';
import { checkPlan } from '../src/geometry/diagnostics';
import { chevauchementsDe } from '../src/geometry/decaler';
import { FERMETURE_DOFFICE } from '../src/geometry/fermetures';
import { pointOnSeg, roomParts, segLength, solDesMurs, type WallSeg } from '../src/geometry/floorplan';
import { constatsDuLogement } from '../src/geometry/listedulogement';
import { usageDe } from '../src/geometry/nfc15100';
import { pointInPolygon } from '../src/geometry/appearance';
import { battantsDesPortes, meublesQuiBloquent } from '../src/geometry/passage';
import { fermeturesDe, reparateur, type AReparer } from '../src/store/reparer';
import { cloreLeGesteDansLHistorique, useScanStore, type ScanState } from '../src/store/scanStore';

const st = () => useScanStore.getState();
type Plan = Partial<Pick<ScanState, 'walls' | 'openings' | 'rooms' | 'fixtures' | 'objects' | 'ceiling'>>;

const ouvrir = (p: Plan) => {
  useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], liens: [], photos: [], saves: [], niveauCourant: 0, ...JSON.parse(JSON.stringify(p)) } as never);
  cloreLeGesteDansLHistorique();
};

/** Les constats, comme l'écran les réunit. */
const constats = (s: ScanState = st()): AReparer[] => {
  const sol = solDesMurs(s.walls);
  return [
    ...fermeturesDe(s).map(() => ({ code: 'ouvert', message: 'Il manque un mur', severity: 'alerte' })),
    ...checkPlan(s.walls, s.rooms, s.openings).map((i) => ({ ...i, code: i.kind as string })),
    ...[...meublesQuiBloquent(battantsDesPortes(s.openings, s.walls, s.rooms), s.objects, sol)].map(([openingId, ids]) => ({ code: 'porte', openingId, objectId: ids[0], message: 'porte gênée', severity: 'alerte' })),
    ...chevauchementsDe(s.objects, sol).map(([objectId, autreId]) => ({ code: 'meuble', objectId, autreId, message: 'l’un dans l’autre', severity: 'alerte' })),
    ...constatsDuLogement(s),
  ];
};
const photo = () => JSON.stringify([st().walls, st().openings, st().rooms, st().fixtures, st().objects, st().ceiling]);
const nom = (c: AReparer) => `${c.code}|${c.openingId ?? c.fixtureId ?? c.ceilingId ?? ''}|${c.roomId ?? ''}|${c.message.replace(/^[^:]* : /, '').replace(/\d+([.,]\d+)?/g, '#')}`;

/** Appuie sur le bouton, vérifie les trois promesses, et laisse le plan réparé. */
function reparer(quel: (c: AReparer) => boolean): string {
  const avant = constats();
  const c = avant.find(quel);
  if (!c) throw new Error(`constat absent parmi : ${avant.map((x) => x.message).join(' / ')}`);
  const r = reparateur(st(), true)(c);
  if (!r) return 'aucun bouton';
  const depart = photo();
  const points = st().pointsDeReprise();
  r.faire(st());
  const apres = constats();
  expect(apres.filter((x) => nom(x) === nom(c)).length).toBeLessThan(avant.filter((x) => nom(x) === nom(c)).length);
  const neufs = apres.filter((x) => x.severity === 'alerte' && !avant.some((y) => nom(y) === nom(x)));
  // Une pièce qui vient de naître a ses prises à poser : c'est la norme, pas un défaut de la réparation.
  if (c.code !== 'ouvert') expect(neufs.map((x) => x.message)).toEqual([]);
  expect(st().retouchesDepuis(points)).toBe(1);
  const repare = photo();
  st().undo();
  expect(photo()).toBe(depart);
  st().redo();
  expect(photo()).toBe(repare);
  return r.label;
}

const LES_PLANS = { exemple: appartementExemple, studio: () => logementPret('studio'), t2: () => logementPret('t2'), t3: () => logementPret('t3') };
const plans = Object.entries(LES_PLANS) as [string, () => Plan][];



/** Un hasard qui se rejoue (mulberry32). */
const hasard = (graine: number) => {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const surLeMur = (o: WallSeg, w: WallSeg) => w.type === 'wall' && [o.a, o.b].every((p) => pointOnSeg(p, w.a, w.b).dist < 0.1);
const aires = () => roomParts(st().walls, st().rooms).filter((p) => p.surface?.exact).map((p) => p.surface!.area).sort((a, b) => a - b);
const copie = (p: Plan) => JSON.parse(JSON.stringify(p)) as ScanState;
const facade = (p: ScanState, w: WallSeg) => {
  // Un mur de façade : d'un côté seulement, une pièce.
  const L = segLength(w);
  const n = { x: -(w.b.z - w.a.z) / L, z: (w.b.x - w.a.x) / L };
  const m = { x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 };
  const dans = [0.3, -0.3].map((d) => roomParts(p.walls, p.rooms).some((q) => q.surface && pointInPolygon({ x: m.x + n.x * d, z: m.z + n.z * d }, q.surface.pts)));
  return w.type === 'wall' && dans[0] !== dans[1];
};
const appareil = (kind: string, wallId: string, along: number, height: number, side = 1): Fixture => ({ id: 'essai', kind, wallId, along, height, side }) as Fixture;

describe('1. le mur qui manque après un scan', () => {
  test.each(plans)('%s : n’importe quel mur de façade oublié se ferme d’un appui, aux mêmes surfaces', (_n, p) => {
    const plein = copie(p());
    ouvrir(plein);
    const voulues = aires();
    const facades = plein.walls.filter((w) => facade(plein, w));
    expect(facades.length).toBeGreaterThan(3);
    for (const w of facades) {
      ouvrir(plein);
      st().removeWall(w.id);
      cloreLeGesteDansLHistorique();
      expect([w.id, reparer((c) => c.code === 'ouvert')]).toEqual([w.id, 'Fermer la pièce']);
      aires().forEach((m2, i) => expect(Math.abs(m2 - voulues[i])).toBeLessThan(0.05));
      expect(aires()).toHaveLength(voulues.length);
    }
  });

  /** Le relevé du banc (`?scan=ouvert`) : deux pièces fermées, une troisième où un mur n'a pas été vu. */
  const scanOuvert = () => {
    const murs = [[0, 0, 4, 0], [4, 0, 4, 3.4], [4, 3.4, 0, 3.4], [0, 3.4, 0, 0], [4, 0, 7.2, 0], [7.2, 0, 7.2, 3.4], [7.2, 3.4, 4, 3.4], [0, 3.4, 0, 7], [0, 7, 4.4, 7]];
    const surfaces = murs.map(([ax, az, bx, bz], i) => {
      const a = Math.atan2(bz - az, bx - ax);
      return {
        id: `A0000000-0000-4000-8000-${String(i).padStart(12, '0')}`, type: 'wall', length: Math.hypot(bx - ax, bz - az), height: 2.5, confidence: 'high',
        transform: [Math.cos(a), 0, Math.sin(a), 0, 0, 1, 0, 0, -Math.sin(a), 0, Math.cos(a), 0, (ax + bx) / 2, 1.25, (az + bz) / 2, 1],
      };
    });
    ouvrir({});
    st().finalize({ modelPath: '', surfaces, objects: [] } as unknown as ScanResult);
    cloreLeGesteDansLHistorique();
  };

  test('scan simulé : la troisième pièce existe après l’appui, et son mur neuf s’allonge comme un autre', () => {
    scanOuvert();
    expect(aires()).toHaveLength(2);
    const avant = new Set(st().walls.map((w) => w.id));
    expect(reparer((c) => c.code === 'ouvert')).toBe('Fermer la pièce');
    expect(aires()).toHaveLength(3);
    const neufs = st().walls.filter((w) => !avant.has(w.id) && !w.id.includes('#'));
    expect(neufs).toHaveLength(1);
    // Il tombe d'équerre : le mur d'en face s'est arrêté trop loin ou trop court.
    const [w] = neufs;
    expect(Math.min(Math.abs(w.a.x - w.b.x), Math.abs(w.a.z - w.b.z))).toBeLessThan(0.02);
    const surface = aires()[2];
    st().setWallLength(w.id, segLength(w) + 0.3);
    expect(Math.abs(segLength(st().walls.find((x) => x.id === w.id)!) - segLength(w) - 0.3)).toBeLessThan(0.02);
    expect(aires()).toHaveLength(3);
    expect(aires()[2]).not.toBeCloseTo(surface, 2);
  });

  test('un plan dessiné, une cour et un plan entier ne montrent rien', () => {
    for (const [, p] of plans) {
      ouvrir(p());
      expect(fermeturesDe(st())).toEqual([]);
    }
    const mur = (id: string, a: number[], b: number[], plus = {}): WallSeg => ({ id, type: 'wall', a: { x: a[0], z: a[1] }, b: { x: b[0], z: b[1] }, height: 2.5, yCenter: 1.25, ...plus }) as WallSeg;
    const U = [[0, 0], [2, 0], [2, 3], [4, 3], [4, 0], [6, 0], [6, 5], [0, 5]];
    expect(fermeturesDe({ walls: U.map((a, i) => mur(`u${i}`, a, U[(i + 1) % 8])), objects: [] })).toEqual([]);
    expect(fermeturesDe({ walls: [mur('a', [0, 0], [3, 0], { auNu: true }), mur('b', [3, 0], [3, 3], { auNu: true })], objects: [] })).toEqual([]);
  });

  test('la fermeture d’office reste éteinte : elle est aux votes', () => expect(FERMETURE_DOFFICE).toBe(false));
});

describe('2. le bout de mur isolé', () => {
  test.each(plans)('%s : rattaché quand il frôle un mur, retiré sinon', (_n, p) => {
    const plein = copie(p());
    const w = plein.walls.find((x) => facade(plein, x) && segLength(x) > 2)!;
    const L = segLength(w);
    const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
    const dedans = [1, -1].find((s) => roomParts(plein.walls, plein.rooms).some((q) => q.surface && pointInPolygon({ x: (w.a.x + w.b.x) / 2 - u.z * s * 0.5, z: (w.a.z + w.b.z) / 2 + u.x * s * 0.5 }, q.surface.pts)))!;
    const epi = (de: number, a: number): WallSeg => {
      const at = (d: number) => ({ x: w.a.x + u.x * L * 0.37 - u.z * dedans * d, z: w.a.z + u.z * L * 0.37 + u.x * dedans * d });
      return { ...w, id: 'epi', a: at(de), b: at(a), auNu: undefined } as WallSeg;
    };
    ouvrir({ ...plein, walls: [...plein.walls, epi(0.22, 0.9)] });
    expect(reparer((c) => c.code === 'murIsole')).toBe('Rattacher');
    ouvrir({ ...plein, walls: [...plein.walls, epi(0.6, 1.05)] });
    expect(reparer((c) => c.code === 'murIsole')).toBe('Retirer');
    expect(st().walls.some((x) => x.id === 'epi')).toBe(false);
  });
});

/** Le meuble, son milieu à cinquante centimètres de la porte, d'un côté ou de l'autre. */
const devant = (plein: ScanState, porte: WallSeg, id: string, cote: number): ObjectData[] => {
  const L = segLength(porte);
  return plein.objects.map((x) => {
    if (x.id !== id) return x;
    const t = [...x.transform];
    t[12] = (porte.a.x + porte.b.x) / 2 - ((porte.b.z - porte.a.z) / L) * cote;
    t[14] = (porte.a.z + porte.b.z) / 2 + ((porte.b.x - porte.a.x) / L) * cote;
    return { ...x, transform: t, verrou: undefined };
  });
};

describe('3. le meuble qui gêne une porte', () => {
  test.each(plans)('%s : chaise, plante, chevet ou commode, dans une vraie pièce, se décalent', (_n, p) => {
    const plein = copie(p());
    const parts = roomParts(plein.walls, plein.rooms);
    let vus = 0;
    for (const porte of plein.openings.filter((o) => o.type === 'door'))
      for (const m of plein.objects.filter((o) => /chair|storage|plante/.test(o.category) && o.width < 1.3 && !o.modele?.startsWith('hotte')).slice(0, 4))
        for (const cote of [0.5, -0.5]) {
          const objects = devant(plein, porte, m.id, cote);
          const t = objects.find((x) => x.id === m.id)!.transform;
          // Une entrée de quatre mètres carrés à cinq portes n'a pas de place libre : rien à promettre.
          if (!parts.some((q) => q.surface && q.surface.area > 6 && pointInPolygon({ x: t[12], z: t[14] }, q.surface.pts))) continue;
          ouvrir({ ...plein, objects });
          const gene = (c: AReparer) => c.code === 'porte' && c.openingId === porte.id;
          if (!constats().some(gene)) continue;
          vus++;
          expect([m.id, porte.id, reparer(gene)]).toEqual([m.id, porte.id, 'Décaler']);
          // Décalé, pas exilé : il reste dans sa pièce.
          const apres = st().objects.find((x) => x.id === m.id)!.transform;
          expect(Math.hypot(apres[12] - t[12], apres[14] - t[14])).toBeLessThan(3.05);
        }
    expect(vus).toBeGreaterThan(1);
  });

  test('un meuble verrouillé ne bouge pas : c’est la porte qui s’ouvre de l’autre côté, et le bouton le dit', () => {
    let tourne = 0;
    for (const [, p] of plans) {
      const plein = copie(p());
      for (const porte of plein.openings.filter((o) => o.type === 'door'))
        for (const cote of [0.62, -0.62]) {
          const m = plein.objects.find((o) => /plante|chair/.test(o.category))!;
          const objects = devant(plein, porte, m.id, cote).map((x) => (x.id === m.id ? { ...x, verrouille: true, verrou: true } : x));
          ouvrir({ ...plein, objects: objects as ObjectData[] });
          const gene = (c: AReparer) => c.code === 'porte' && c.openingId === porte.id;
          if (!constats().some(gene)) continue;
          const place = JSON.stringify(st().objects);
          const mot = reparer(gene);
          expect(['Ouvrir de l’autre côté', 'aucun bouton']).toContain(mot);
          expect(JSON.stringify(st().objects)).toBe(place);
          if (mot !== 'aucun bouton') tourne++;
        }
    }
    expect(tourne).toBeGreaterThan(0);
  });
});

describe('4. le détecteur de fumée en salle d’eau', () => {
  test.each(plans)('%s : déplacé vers le dégagement, sinon la pièce la plus logique', (_n, p) => {
    const plein = copie(p());
    const sdb = plein.rooms.find((r) => usageDe({ ...r, name: r.name ?? '' } as never) === 'sdb')!;
    const at = roomParts(plein.walls, plein.rooms).find((q) => q.roomId === sdb.id)!.labelAt!;
    const id = plein.ceiling.find((c) => c.kind === 'daaf')!.id;
    ouvrir({ ...plein, ceiling: plein.ceiling.map((c) => (c.id === id ? { ...c, roomId: sdb.id, at } : c)) });
    expect(reparer((c) => c.code === 'daaf' && !!c.ceilingId)).toBe('Déplacer');
    const la = st().ceiling.find((c) => c.id === id)!;
    const usage = usageDe({ ...st().rooms.find((r) => r.id === la.roomId)!, name: st().rooms.find((r) => r.id === la.roomId)!.name ?? '' } as never);
    const degagement = plein.rooms.some((r) => usageDe({ ...r, name: r.name ?? '' } as never) === 'circulation');
    if (degagement) expect(usage).toBe('circulation');
    expect(['cuisine', 'sdb', 'wc', 'exterieur']).not.toContain(usage);
  });
});

describe('les autres constats', () => {
  const plein = copie(appartementExemple());
  const mur = plein.walls.find((w) => facade(plein, w) && segLength(w) > 2.5 && !plein.openings.some((o) => surLeMur(o, w))) ?? plein.walls[0];
  const coin = mur.a;
  const u = { x: (mur.b.x - mur.a.x) / segLength(mur), z: (mur.b.z - mur.a.z) / segLength(mur) };
  const sdb = plein.rooms.find((r) => usageDe({ ...r, name: r.name ?? '' } as never) === 'sdb')!;
  const sejour = plein.rooms.reduce((m, r) => (/séjour/i.test(r.name ?? '') ? r : m));
  const dehors = (w: WallSeg) => [1, -1].find((side) => {
    const L = segLength(w);
    const q = { x: w.a.x + u.x * 1.3 - ((w.b.z - w.a.z) / L) * side * 0.3, z: w.a.z + u.z * 1.3 + ((w.b.x - w.a.x) / L) * side * 0.3 };
    return !roomParts(plein.walls, plein.rooms).some((p) => p.surface && pointInPolygon(q, p.surface.pts));
  })!;
  const murDe = (roomId: string) => {
    const s = roomParts(plein.walls, plein.rooms).find((q) => q.roomId === roomId)!.surface!;
    for (const w of plein.walls.filter((x) => x.type === 'wall' && !plein.openings.some((o) => surLeMur(o, x))))
      for (const side of [1, -1]) {
        const L = segLength(w);
        const q = { x: (w.a.x + w.b.x) / 2 - ((w.b.z - w.a.z) / L) * side * 0.3, z: (w.a.z + w.b.z) / 2 + ((w.b.x - w.a.x) / L) * side * 0.3 };
        if (pointInPolygon(q, s.pts)) return { w, side, L };
      }
    throw new Error('pas de mur');
  };

  const CAS: [string, () => Plan, (c: AReparer) => boolean, string | RegExp][] = [
    ['hauteur de mur hors norme', () => ({ ...plein, walls: plein.walls.map((w) => (w.id === mur.id ? { ...w, height: 1.1, yCenter: 0.55 } : w)) }), (c) => c.code === 'hauteur' && c.wallId === mur.id, /^Mettre à 2,/],
    ['mur très court', () => ({ ...plein, walls: [...plein.walls, { ...mur, id: 'court', a: { x: coin.x + u.x * 1.2, z: coin.z + u.z * 1.2 }, b: { x: coin.x + u.x * 1.2 - u.z * 0.1, z: coin.z + u.z * 1.2 + u.x * 0.1 } }] }), (c) => c.code === 'murCourt' && c.wallId === 'court', 'Retirer'],
    ['mur en double', () => ({ ...plein, walls: [...plein.walls, { ...mur, id: 'double', a: { x: coin.x + u.x * 0.1, z: coin.z + u.z * 0.1 }, b: { x: mur.b.x - u.x * 0.1, z: mur.b.z - u.z * 0.1 } }] }), (c) => c.code === 'doublon', 'Retirer'],
    ['deux tableaux', () => ({ ...plein, fixtures: [...plein.fixtures, { ...plein.fixtures.find((f) => f.kind === 'tableau')!, id: 'essai', along: plein.fixtures.find((f) => f.kind === 'tableau')!.along + 0.9 }] }), (c) => c.code === 'tableau' && c.fixtureId === 'essai', 'Retirer'],
    ['tableau en salle d’eau', () => { const m = murDe(sdb.id); return { ...plein, fixtures: plein.fixtures.map((f) => (f.kind === 'tableau' ? { ...f, wallId: m.w.id, side: m.side as 1, along: m.L / 2 } : f)) }; }, (c) => c.code === 'tableau' && !!c.roomId, 'Déplacer'],
    ['socle 32 A hors cuisine', () => { const ch = plein.rooms.find((r) => /chambre/i.test(r.name ?? ''))!; const m = murDe(ch.id); return { ...plein, fixtures: [...plein.fixtures, appareil('prise32', m.w.id, m.L * 0.37, 0.3, m.side)] }; }, (c) => c.code === 'cuisson' && c.fixtureId === 'essai', /^(Déplacer|Mettre une prise 16 A)$/],
    ['prise posée dans une porte', () => { const o = plein.openings.find((x) => x.type === 'door')!; const w = plein.walls.find((x) => surLeMur(o, x))!; return { ...plein, fixtures: [...plein.fixtures, appareil('prise', w.id, Math.hypot((o.a.x + o.b.x) / 2 - w.a.x, (o.a.z + o.b.z) / 2 - w.a.z), 0.3)] }; }, (c) => c.fixtureId === 'essai' && c.severity === 'alerte', 'Décaler'],
    ['prise posée côté rue', () => ({ ...plein, fixtures: [...plein.fixtures, appareil('prise', mur.id, 1.3, 0.3, dehors(mur))] }), (c) => c.code === 'pose' && c.fixtureId === 'essai', 'Mettre dans la pièce'],
    ['luminaire au-dessus de la douche', () => { const b = plein.objects.find((o) => /bathtub|shower/.test(o.category) || /douche/.test(o.modele ?? ''))!; return { ...plein, ceiling: [...plein.ceiling, { ...plein.ceiling.find((c) => c.kind !== 'daaf')!, id: 'essai', kind: 'dcl', commands: [], roomId: sdb.id, at: { x: b.transform[12], z: b.transform[14] } }], walls: plein.walls.map((w) => ({ ...w, height: 2.1, yCenter: w.yCenter - w.height / 2 + 1.05 })) } as Plan; }, (c) => c.code === 'volumes' && c.ceilingId === 'essai', 'Décaler'],
    ['interrupteur simple dans un va-et-vient', () => { const p = plein.ceiling.find((c) => (c as { commands?: string[] }).commands?.length)!; const un = plein.fixtures.find((f) => f.id === (p as { commands?: string[] }).commands![0])!; return { ...plein, fixtures: [...plein.fixtures.map((f) => (f.id === un.id ? { ...f, kind: 'inter' as const } : f)), { ...un, id: 'essai', kind: 'inter' as const, along: un.along + 0.4 }], ceiling: plein.ceiling.map((c) => (c.id === p.id ? { ...c, commands: [un.id, 'essai'] } : c)) }; }, (c) => c.code === 'eclairage' && /va-et-vient/.test(c.message), 'Mettre un va-et-vient'],
    ['RJ45 éloignées au séjour', () => { const rj = plein.fixtures.filter((f) => /^rj/.test(f.kind)); const m = murDe(sejour.id); return { ...plein, fixtures: [...plein.fixtures.filter((f) => !rj.includes(f)), { ...appareil('rj45', m.w.id, 0.4, 0.3, m.side), id: 'rj-a' }, { ...appareil('rj45', m.w.id, m.L - 0.4, 0.3, m.side), id: 'rj-b' }] }; }, (c) => c.code === 'rj45' && /côte à côte/.test(c.message), 'Rapprocher'],
    ['pièce minuscule', () => ({ ...logementPret('t3'), rooms: logementPret('t3').rooms.map((r) => ({ ...r, name: '', kind: undefined })) }) as Plan, (c) => c.code === 'pieceMinuscule', 'C’est un placard'],
    ['meubles l’un dans l’autre', () => { const s = plein.objects.find((o) => o.category === 'sofa')!; const t = plein.objects.find((o) => o.category === 'plante')!; return { ...plein, objects: plein.objects.map((o) => (o.id === t.id ? { ...o, transform: o.transform.map((v, k) => (k === 12 ? s.transform[12] : k === 14 ? s.transform[14] : v)) } : o)) }; }, (c) => c.code === 'meuble', 'Décaler'],
  ];
  test.each(CAS)('%s', (_n, plan, quel, mot) => {
    ouvrir(plan());
    const label = reparer(quel);
    if (typeof mot === 'string') expect(label).toBe(mot);
    else expect(label).toMatch(mot);
  });
});

test('deux pièces dessinées l’une sur l’autre : « Décaler »', () => {
  const rect = (id: string, x0: number, x1: number) => {
    const p = [[x0, 0], [x1, 0], [x1, 3], [x0, 3]];
    return p.map((a, i) => ({ id: `${id}${i}`, type: 'wall', a: { x: a[0], z: a[1] }, b: { x: p[(i + 1) % 4][0], z: p[(i + 1) % 4][1] }, height: 2.5, yCenter: 1.25, auNu: true, roomId: id }) as WallSeg);
  };
  const [a, b] = [rect('a', 0, 4), rect('b', 3.7, 7)];
  ouvrir({ walls: [...a, ...b], rooms: [{ id: 'a', name: 'Séjour', wallIds: a.map((w) => w.id) }, { id: 'b', name: 'Chambre', wallIds: b.map((w) => w.id) }] as never });
  expect(reparer((c) => c.code === 'superposition')).toBe('Décaler');
});

test('au hasard : soixante défauts tirés au sort, aucun bouton ne ment', () => {
  const tirer = hasard(20270102);
  const faits = new Map<string, number>();
  for (let k = 0; k < 60; k++) {
    const plein = copie(plans[Math.floor(tirer() * plans.length)][1]());
    const un = <T,>(l: T[]) => l[Math.floor(tirer() * l.length)];
    const defaut = Math.floor(tirer() * 4);
    if (defaut === 0) {
      // Un mur oublié, et ses voisins lus un peu courts, comme dans un vrai relevé.
      const w = un(plein.walls.filter((x) => facade(plein, x)));
      plein.walls = plein.walls.filter((x) => x.id !== w.id);
      plein.openings = plein.openings.filter((o) => !surLeMur(o, w));
      plein.fixtures = plein.fixtures.filter((f) => f.wallId !== w.id);
      const court = tirer() * 0.2;
      plein.walls = plein.walls.map((v) => {
        const L = segLength(v);
        const t = { x: (v.b.x - v.a.x) / L, z: (v.b.z - v.a.z) / L };
        const touche = (p: WallSeg['a']) => Math.min(Math.hypot(p.x - w.a.x, p.z - w.a.z), Math.hypot(p.x - w.b.x, p.z - w.b.z)) < 0.05;
        if (touche(v.a)) return { ...v, a: { x: v.a.x + t.x * court, z: v.a.z + t.z * court } };
        return touche(v.b) ? { ...v, b: { x: v.b.x - t.x * court, z: v.b.z - t.z * court } } : v;
      });
    } else if (defaut === 1) plein.objects = devant(plein, un(plein.openings.filter((o) => o.type === 'door')), un(plein.objects).id, tirer() < 0.5 ? 0.5 : -0.5);
    else if (defaut === 2) {
      const f = un(plein.fixtures);
      const w = un(plein.walls.filter((x) => x.type === 'wall'));
      plein.fixtures = plein.fixtures.map((x) => (x.id === f.id ? { ...x, wallId: w.id, along: tirer() * segLength(w), side: tirer() < 0.5 ? 1 : -1 } : x));
    } else {
      const c = un(plein.ceiling);
      const r = un(roomParts(plein.walls, plein.rooms));
      plein.ceiling = plein.ceiling.map((x) => (x.id === c.id ? { ...x, roomId: r.roomId, at: r.labelAt! } : x));
    }
    ouvrir(plein);
    for (const c of constats().filter((x) => x.severity === 'alerte' && !x.fix).slice(0, 2)) {
      ouvrir(plein);
      const mot = reparer((x) => nom(x) === nom(c));
      faits.set(mot, (faits.get(mot) ?? 0) + 1);
    }
  }
  const poses = [...faits].filter(([m]) => m !== 'aucun bouton').reduce((s, [, n]) => s + n, 0);
  expect(poses).toBeGreaterThan(25);
});
