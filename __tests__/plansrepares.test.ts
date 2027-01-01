/**
 * TOUS LES PLANS ABÎMÉS, TOUTE LEUR VIE — demande du patron : « ne jamais
 * perdre ni abîmer un plan », et « vérifier dans tous les cas possibles ».
 *
 * Chaque abîme, sur un plan scanné, dessiné, l'exemple, un logement tout prêt
 * et une maison à étage, est ouvert, modifié, annulé, enregistré, rouvert et
 * exporté. Ce qui était sain n'a pas bougé d'un signe ; l'original attend à
 * côté tant que la personne n'a rien changé.
 */
const mockDisque = new Map<string, string>();
let mockRefuse = (_: string) => false;
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    if (mockRefuse(k)) throw new Error('disque plein');
    mockDisque.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockDisque.delete(k);
  }),
  getAllKeys: jest.fn(async () => [...mockDisque.keys()]),
}));
jest.mock('react-native-room-scan', () => ({
  RoomScan: { isSupported: jest.fn(async () => false) },
  scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  laserEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
}));

import type { ObjectData } from 'react-native-room-scan';
import { appartementExemple } from '../src/data/exemple';
import { logementPret } from '../src/data/logements';
import { buildDxf } from '../src/export/dxf';
import { buildObj } from '../src/export/model3d';
import { buildScanPdf } from '../src/export/pdf';
import { horsDuMur } from '../src/geometry/apresLeGeste';
import { dossierDuDiagnostic, diagnostiquerPlan } from '../src/geometry/diagnosticPlan';
import { murDeLOuverture, niveauDe, roomParts, segLength, type WallSeg } from '../src/geometry/floorplan';
import { SCHEMA_PLAN, originalDuPlan, resetPersistCache, useScanStore, type SavedScan } from '../src/store/scanStore';
import { planDeReference } from '../tools/epreuves/plansDeReference';

type Brut = Record<string, any>;
const st = () => useScanStore.getState();
const copie = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const cle = (id: string) => `roomscanner.scan.v2.${id}`;
const cleAvant = (id: string) => `roomscanner.avant.v1.${id}`;
const uuid = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
const attendre = async () => {
  for (let i = 0; i < 40; i++) await Promise.resolve();
};
const ecrire = async () => {
  jest.advanceTimersByTime(900);
  await attendre();
};
const ranger = (p: Brut) => {
  mockDisque.clear();
  mockDisque.set(cle(p.id), JSON.stringify(p));
  mockDisque.set('roomscanner.index.v2', JSON.stringify([p.id]));
};
const lancer = async () => {
  // L'app se ferme : ce qui attendait de s'écrire s'écrit, puis tout se relit.
  st().reset();
  await ecrire();
  resetPersistCache();
  useScanStore.setState({ saves: [], savesCharges: false, brouillon: null, currentSaveId: null });
  await st().loadSaves();
  await ecrire();
};

/** Le même logement, aux identifiants et au sol d'un relevé. */
function commeScanne(p: Brut): Brut {
  let texte = JSON.stringify(p);
  [...p.walls, ...p.openings, ...p.objects].forEach((x: { id: string }, i) => (texte = texte.split(`"${x.id}"`).join(`"${uuid(i + 1)}"`)));
  const s = JSON.parse(texte) as Brut;
  for (const w of [...s.walls, ...s.openings]) w.yCenter -= 1.4037219;
  for (const o of s.objects) o.transform[13] -= 1.4037219;
  return s;
}
/** Une prise et un point lumineux, à un plan de murs et de meubles. */
function equipe(p: Brut): Brut {
  p.fixtures = [{ id: 'pc1', kind: 'prise', wallId: p.walls[0].id, along: 0.6, height: 0.25, side: 1 }];
  p.ceiling = [{ id: 'dcl1', kind: 'dcl', roomId: p.rooms[0].id, at: { x: 2, z: 2 } }];
  return p;
}
const SORTES: [string, () => Brut][] = [
  ['scanné', () => commeScanne(copie(appartementExemple()))],
  ['dessiné', () => equipe(copie(planDeReference('t3')))],
  ['exemple', () => copie(appartementExemple())],
  ['logement tout prêt', () => copie(logementPret('t2'))],
  ['à étages', () => equipe(copie(planDeReference('maison')))],
];
const sains = new Map<string, string>();
/** Le plan tel que cette version l'écrit, au repos : rien ne bouge plus. */
async function sain(sorte: string): Promise<Brut> {
  if (!sains.has(sorte)) {
    const p = SORTES.find(([n]) => n === sorte)![1]();
    ranger({ id: 'a', name: 'Maison A', createdAt: 1000, updatedAt: 1000, modelPath: null, schema: SCHEMA_PLAN, notes: [], mesures: [], photos: [], ...p });
    await lancer();
    sains.set(sorte, JSON.stringify(st().saves[0]));
  }
  return JSON.parse(sains.get(sorte)!) as Brut;
}

const portee = (p: Brut) => p.openings.find((o: WallSeg) => o.type === 'door') as Brut;
/** Un mur qui porte une prise, et borde une pièce fermée. */
const murDe = (p: Brut) => (p.walls.find((w: WallSeg) => p.fixtures.some((f: Brut) => f.wallId === w.id)) ?? p.walls[0]) as Brut;
const pieceDe = (p: Brut, id: string) => p.rooms.find((r: Brut) => r.wallIds.includes(id)) as Brut;
/** Un mur que deux pièces n'ont pas perdu : ses deux bouts se lisent dans la boucle. */
const normale = (w: Brut) => {
  const l = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
  return { x: -(w.b.z - w.a.z) / l, z: (w.b.x - w.a.x) / l };
};

/**
 * LES ABÎMES. `exact` : le plan réparé est, au signe près, celui d'avant la
 * casse ; sinon, les listes et champs touchés, et ce qu'on attend d'eux.
 */
interface Abime {
  casser: (p: Brut) => unknown;
  exact?: boolean;
  /** Le seul élément qui a le droit de différer. */
  sauf?: (p: Brut) => string;
  voir?: (apres: Brut, avant: Brut) => void;
}
const ABIMES: Record<string, Abime> = {
  'mur sans longueur': {
    exact: true,
    casser: (p) => {
      const w = murDe(p);
      p.walls.push({ ...copie(w), id: 'eclat', b: { ...w.a } });
      pieceDe(p, w.id).wallIds.push('eclat');
    },
  },
  'prise sur un mur sans longueur': {
    sauf: () => 'pcE',
    casser: (p) => {
      const w = murDe(p);
      p.walls.push({ ...copie(w), id: 'eclat', b: { ...w.a } });
      p.fixtures.push({ id: 'pcE', kind: 'prise', wallId: 'eclat', along: 0, height: 0.25, side: 1 });
    },
    voir: (apres) => {
      const f = apres.fixtures.find((x: Brut) => x.id === 'pcE');
      expect(apres.walls.some((w: Brut) => w.id === f.wallId)).toBe(true);
    },
  },
  'bouts d’un mur illisibles': {
    exact: true,
    casser: (p) => {
      const w = murDe(p);
      w.a = { x: null, z: null };
      w.b = { x: null, z: null };
    },
  },
  'un bout de mur illisible': { exact: true, casser: (p) => (murDe(p).b.x = null) },
  'hauteur de mur illisible': { exact: true, casser: (p) => Object.assign(murDe(p), { height: null, yCenter: null }) },
  'épaisseur illisible': {
    sauf: (p) => murDe(p).id,
    casser: (p) => (murDe(p).epaisseur = null),
    voir: (apres, avant) => expect('epaisseur' in apres.walls.find((w: Brut) => w.id === murDe(avant).id)).toBe(false),
  },
  'ouverture hors mur': {
    sauf: (p) => portee(p).id,
    casser: (p) => {
      const o = portee(p);
      const n = normale(o);
      // Assez loin de tout mur pour que l'app la dise sans mur.
      for (const d of [0.7, -0.7, 0.9, -0.9, 1.1, -1.1, 1.3, -1.3]) {
        const q = { ...o, a: { x: o.a.x + n.x * d, z: o.a.z + n.z * d }, b: { x: o.b.x + n.x * d, z: o.b.z + n.z * d } };
        if (murDeLOuverture(q as WallSeg, p.walls.filter((w: WallSeg) => niveauDe(w) === niveauDe(o as WallSeg)))) continue;
        Object.assign(o, { a: q.a, b: q.b });
        return;
      }
      // Un logement trop serré : au-delà de la façade.
      Object.assign(o, { a: { x: o.a.x, z: 50 }, b: { x: o.b.x, z: 50 } });
    },
    voir: (apres, avant) => {
      const o = apres.openings.find((x: Brut) => x.id === portee(avant).id);
      // Près d'un mur, elle y est revenue, à sa largeur ; trop loin, elle n'a pas bougé.
      if (Math.abs(o.a.z) < 49) {
        expect(horsDuMur(o, apres.walls)).toBeLessThan(0.01);
        expect(segLength(o)).toBeCloseTo(segLength(portee(avant) as WallSeg), 2);
      }
    },
  },
  'ouverture sans largeur': {
    sauf: (p) => portee(p).id,
    casser: (p) => (portee(p).b = { ...portee(p).a }),
    voir: (apres, avant) => {
      const o = apres.openings.find((x: Brut) => x.id === portee(avant).id);
      expect(segLength(o)).toBeGreaterThan(0.29);
      expect(horsDuMur(o, apres.walls)).toBeLessThan(0.16);
    },
  },
  'un bout d’ouverture illisible': {
    sauf: (p) => portee(p).id,
    casser: (p) => (portee(p).a.x = null),
    voir: (apres, avant) => expect(segLength(apres.openings.find((x: Brut) => x.id === portee(avant).id))).toBeGreaterThan(0.29),
  },
  'hauteur de porte illisible': { exact: true, casser: (p) => (portee(p).height = null) },
  'mur en double': {
    exact: true,
    casser: (p) => {
      const w = murDe(p);
      p.walls.push({ ...copie(w), id: 'double' });
      pieceDe(p, w.id).wallIds.push('double');
    },
  },
  'mur en double, à l’envers, avec ses prises': {
    exact: true,
    casser: (p) => {
      const w = murDe(p);
      p.walls.push({ ...copie(w), id: 'double', a: { ...w.b }, b: { ...w.a } });
      const r = pieceDe(p, w.id);
      r.wallIds = r.wallIds.map((id: string) => (id === w.id ? 'double' : id));
      const L = segLength(w as WallSeg);
      p.fixtures = p.fixtures.map((f: Brut) => (f.wallId === w.id ? { ...f, wallId: 'double', along: L - f.along, side: -f.side } : f));
    },
  },
  'deux murs au même numéro': { exact: true, casser: (p) => p.walls.push(copie(murDe(p))) },
  'deux meubles au même numéro': {
    casser: (p) => (p.objects[1].id = p.objects[0].id),
    sauf: (p) => p.objects[1].id,
    voir: (apres) => expect(new Set(apres.objects.map((o: Brut) => o.id)).size).toBe(apres.objects.length),
  },
  'numéro absent': {
    sauf: (p) => p.objects[0].id,
    casser: (p) => delete p.objects[0].id,
    voir: (apres) => expect(typeof apres.objects[0].id).toBe('string'),
  },
  'nombres non finis partout': {
    exact: true,
    casser: (p) => {
      // Tout ce qui se retrouve ailleurs dans le plan, ou que l'app déduit.
      murDe(p).height = null;
      portee(p).yCenter = null;
      const o = p.openings.find((x: Brut) => x.id !== portee(p).id && x.type === 'door');
      if (o) o.niveau = o.niveau === undefined ? null : o.niveau;
    },
  },
  'prise et point lumineux sans place': {
    sauf: (p) => `${p.fixtures[0].id} ${p.ceiling[0].id}`,
    casser: (p) => {
      p.fixtures[0].along = null;
      p.ceiling[0].at = { x: null, z: null };
    },
    voir: (apres) => {
      expect(Number.isFinite(apres.fixtures[0].along)).toBe(true);
      expect(Number.isFinite(apres.ceiling[0].at.x)).toBe(true);
    },
  },
  'note sans place': {
    casser: (p) => p.notes.push({ id: 'n1', text: 'Compteur ici', at: { x: null, z: null } }),
    sauf: () => 'n1',
    voir: (apres) => expect(apres.notes[0]).toEqual({ id: 'n1', text: 'Compteur ici', at: { x: expect.any(Number), z: expect.any(Number) } }),
  },
  'pièce qui cite un mur disparu': {
    exact: true,
    casser: (p) => {
      const r = p.rooms[0];
      r.wallIds = ['disparu', ...r.wallIds.slice(1)];
    },
  },
  'pièce sans contour': { exact: true, casser: (p) => (p.rooms[0].wallIds = []) },
  'pièce sans liste de murs': { exact: true, casser: (p) => delete p.rooms[0].wallIds },
  'baies reçues illisibles': { exact: true, casser: (p) => (p.rooms[0].baiesPosees = [null, 3]) },
  'meuble sans mesure': {
    sauf: (p) => p.objects[0].id,
    casser: (p) => Object.assign(p.objects[0], { width: null, height: null, depth: null }),
    voir: (apres, avant) => {
      const [o, v] = [apres.objects[0], avant.objects[0]];
      expect([o.width, o.height, o.depth].every((x: number) => x > 0.05 && x < 4)).toBe(true);
      // Sa place, son cap, son modèle : ce qui se lisait.
      expect(o.transform).toEqual(v.transform);
      expect(o.modele).toBe(v.modele);
    },
  },
  'meuble sans place': {
    sauf: (p) => p.objects[0].id,
    casser: (p) => {
      p.objects[0].transform[12] = null;
      p.objects[0].transform[14] = null;
    },
    voir: (apres, avant) => expect(apres.objects[0].width).toBe(avant.objects[0].width),
  },
  'entrées vides': {
    exact: true,
    casser: (p) => {
      for (const l of ['walls', 'openings', 'objects', 'rooms', 'fixtures', 'ceiling', 'notes']) p[l].push(null);
    },
  },
};

const LISTES = ['walls', 'openings', 'objects', 'rooms', 'fixtures', 'ceiling', 'notes', 'mesures', 'photos'];
/** Au micron, clés rangées : l'arrondi d'une soustraction et l'ordre d'écriture ne comptent pas. */
const net = (x: unknown): unknown =>
  typeof x === 'number' ? Math.round(x * 1e6) / 1e6 + 0
  : Array.isArray(x) ? x.map(net)
  : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, net(v)]))
  : x;
const sansNombreCasse = (x: unknown, ou = ''): string[] =>
  typeof x === 'number' ? (Number.isFinite(x) ? [] : [ou])
  : Array.isArray(x) ? x.flatMap((v, i) => sansNombreCasse(v, `${ou}.${i}`))
  : x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => sansNombreCasse(v, `${ou}.${k}`))
  : [];
const contenu = (p: Brut) => Object.fromEntries(LISTES.map((l) => [l, p[l] ?? []]));
const fermees = (p: Brut) => roomParts(p.walls, p.rooms).map((x) => Math.round((x.surface?.area ?? 0) * 1e4) / 1e4);

function exporter(p: SavedScan) {
  for (const n of new Set(p.walls.map(niveauDe))) {
    const ici = <T extends { niveau?: number }>(l: T[]) => l.filter((x) => niveauDe(x) === n);
    const [walls, openings, rooms] = [ici(p.walls), ici(p.openings), ici(p.rooms)];
    const siens = new Set(rooms.map((r) => r.id));
    const murs = new Set(walls.map((w) => w.id));
    const objects = p.objects.filter((o) => siens.has(o.roomId ?? ''));
    const fixtures = (p.fixtures ?? []).filter((f) => murs.has(f.wallId));
    const ceiling = (p.ceiling ?? []).filter((c) => siens.has(c.roomId));
    const noms = Object.fromEntries(rooms.map((r) => [r.id, r.name]));
    const textes = [
      buildDxf({ walls, openings, rooms, fixtures, objects, ceiling }),
      buildObj({ walls, openings, objects, rooms, fixtures, ceiling }),
      String.fromCharCode(...buildScanPdf({ name: 'A', walls, openings, objects, rooms, roomNames: noms, fixtures, notes: p.notes }, false, { metre: true }).slice(0, 60000)),
    ];
    for (const t of textes) {
      expect(t.length).toBeGreaterThan(500);
      expect(t).not.toMatch(/\b(NaN|Infinity|undefined)\b/);
    }
  }
}

beforeEach(() => {
  jest.useFakeTimers();
  st().reset();
  useScanStore.setState({ saves: [] });
  resetPersistCache();
  mockDisque.clear();
  mockRefuse = () => false;
});
afterEach(() => jest.useRealTimers());

describe.each(SORTES.map(([n]) => n))('%s', (sorte) => {
  it('sain, il ressort identique, octet pour octet, et rien ne s’écrit', async () => {
    const p = await sain(sorte);
    ranger(p);
    const texte = mockDisque.get(cle('a'));
    await lancer();
    expect(JSON.stringify(st().saves[0])).toBe(texte);
    expect(mockDisque.get(cle('a'))).toBe(texte);
    expect(mockDisque.has(cleAvant('a'))).toBe(false);
  });

  it.each(Object.entries(ABIMES))('%s', async (_, abime) => {
    const avant = await sain(sorte);
    const casse = copie(avant);
    abime.casser(casse);
    ranger(casse);
    const original = mockDisque.get(cle('a'))!;

    // Ouvrir, sans question.
    await lancer();
    expect(st().plansIllisibles).toEqual([]);
    const apres = st().saves[0] as unknown as Brut;
    expect(sansNombreCasse(contenu(apres))).toEqual([]);
    for (const l of LISTES) expect((apres[l] ?? []).every((x: unknown) => x != null)).toBe(true);
    if (abime.exact) expect(net(contenu(apres))).toEqual(net(contenu(avant)));
    else {
      const sauf = (abime.sauf?.(avant) ?? '').split(' ');
      for (const l of LISTES) {
        const voulus = (avant[l] ?? []).filter((x: Brut) => !sauf.includes(x.id));
        const rendus = new Map((apres[l] ?? []).map((x: Brut) => [x.id, x]));
        for (const x of voulus) expect(net(rendus.get(x.id))).toEqual(net(x));
        expect((apres[l] ?? []).length).toBe((casse[l] ?? []).filter((x: Brut) => x && x.id !== 'eclat').length);
      }
      abime.voir?.(apres, avant);
    }
    expect(fermees(apres)).toEqual(fermees(avant));
    st().openSave('a');
    const ouvert = copie(contenu(st() as unknown as Brut));

    // L'original attend, au caractère près, à sa place ou à côté.
    expect([mockDisque.get(cle('a')), mockDisque.get(cleAvant('a'))]).toContain(original);
    expect(await originalDuPlan('a')).toBe(original);

    // Modifier, annuler : le plan réparé revient.
    const o = st().objects.at(-1) as ObjectData;
    st().rotateObject(o.id);
    st().setWallHeight(st().walls[0].id, 2.31);
    expect(st().walls[0].height).toBeCloseTo(2.31, 6);
    while (st().canUndo) st().undo();
    expect(net(contenu(st() as unknown as Brut))).toEqual(net(ouvert));
    exporter(st() as unknown as SavedScan);

    // Rouvrir sans avoir rien enregistré : le même plan, l'original toujours là.
    await lancer();
    expect(JSON.stringify(contenu(st().saves[0] as unknown as Brut))).toBe(JSON.stringify(contenu(apres)));
    expect([mockDisque.get(cle('a')), mockDisque.get(cleAvant('a'))]).toContain(original);

    // Modifier et enregistrer : le plan est le sien, l'original s'en va.
    st().openSave('a');
    st().setWallHeight(st().walls[0].id, 2.31);
    st().commitCurrent();
    await ecrire();
    const ecrit = mockDisque.get(cle('a'))!;
    expect(JSON.parse(ecrit).walls[0].height).toBeCloseTo(2.31, 6);
    expect(mockDisque.has(cleAvant('a'))).toBe(false);

    // Rouvrir deux fois ne change plus rien.
    for (let k = 0; k < 2; k++) {
      await lancer();
      expect(JSON.stringify(st().saves[0])).toBe(ecrit);
      expect(mockDisque.get(cle('a'))).toBe(ecrit);
      expect(mockDisque.has(cleAvant('a'))).toBe(false);
    }
  });
});

describe('au moindre doute, rien ne s’invente', () => {
  const ouvrir = async (casser: (p: Brut) => unknown, sorte = 'exemple') => {
    const p = await sain(sorte);
    casser(p);
    ranger(p);
    await lancer();
    return { casse: p, apres: st().saves[0] as unknown as Brut };
  };

  it('la cloison entre deux pièces a disparu : ni l’une ni l’autre ne prend les deux', async () => {
    const { casse, apres } = await ouvrir((p) => {
      const commune = p.walls.find((w: Brut) => p.rooms.filter((r: Brut) => r.wallIds.includes(w.id)).length === 2);
      p.walls = p.walls.filter((w: Brut) => w !== commune);
      p.fixtures = p.fixtures.filter((f: Brut) => f.wallId !== commune.id);
    });
    expect(apres.rooms).toEqual(casse.rooms);
  });

  it('une pièce ouverte parce qu’on a ôté un mur n’est pas abîmée', async () => {
    const { casse, apres } = await ouvrir((p) => p.rooms[0].wallIds.pop());
    expect(apres).toEqual(casse);
  });

  it('une baie que le scan a posée à côté de son mur ne bouge pas', async () => {
    const { casse, apres } = await ouvrir((p) => {
      const o = p.openings[0];
      const n = normale(o);
      for (const q of [o.a, o.b]) Object.assign(q, { x: q.x + n.x * 0.3, z: q.z + n.z * 0.3 });
    });
    expect(apres).toEqual(casse);
  });

  it('une fenêtre loin de tout mur reste où elle est', async () => {
    const { casse, apres } = await ouvrir((p) => Object.assign(p.openings[0], { a: { x: 40, z: 40 }, b: { x: 41, z: 40 } }));
    expect(apres).toEqual(casse);
  });

  it('une allège et son imposte, l’une sur l’autre, restent deux murs', async () => {
    const { casse, apres } = await ouvrir((p) => {
      const w = p.walls[0];
      const sol = w.yCenter - w.height / 2;
      p.walls.push({ ...copie(w), id: 'imposte', height: 0.4, yCenter: sol + w.height + 0.2 });
    });
    expect(apres).toEqual(casse);
  });

  it('une ouverture revenue dans son mur ne recouvre pas sa voisine', async () => {
    const { apres } = await ouvrir((p) => {
      for (const o of p.openings) o.b = { ...o.a };
    });
    const [murs, baies] = [apres.walls as WallSeg[], apres.openings as WallSeg[]];
    for (const o of baies) {
      const w = murDeLOuverture(o, murs)!;
      const t = (q: WallSeg) => [q.a, q.b].map((p) => ((p.x - w.a.x) * (w.b.x - w.a.x) + (p.z - w.a.z) * (w.b.z - w.a.z)) / segLength(w)).sort((x, y) => x - y);
      for (const v of baies) {
        if (v === o || murDeLOuverture(v, murs) !== w) continue;
        expect(Math.min(t(o)[1], t(v)[1]) - Math.max(t(o)[0], t(v)[0])).toBeLessThan(1e-6);
      }
    }
  });

  it('les retouches en attente et le relevé interrompu se réparent pareil', async () => {
    const p = await sain('exemple');
    const casse = copie(p);
    ABIMES['mur en double'].casser(casse);
    ranger({ ...p, retouche: { at: 1, jusqua: Date.now() + 1e9, plan: { name: 'Maison A', modelPath: null, ...contenu(casse) } } });
    mockDisque.set('roomscanner.brouillon.v1', JSON.stringify({ at: 1, name: '', modelPath: null, ...contenu(casse) }));
    resetPersistCache();
    await st().loadSaves();
    expect(net(contenu(st().saves[0].retouche!.plan as unknown as Brut))).toEqual(net(contenu(p)));
    expect(net(contenu(st().brouillon as unknown as Brut))).toEqual(net(contenu(p)));
  });
});

describe('tout plan d’une version passée s’ouvre, entier', () => {
  it.each(SORTES.flatMap(([n]) => [undefined, 1, 2, 3].map((v): [string, number | undefined] => [n, v])))('%s, version %s', async (sorte, version) => {
    const p = await sain(sorte);
    const vieux: Brut = { ...copie(p), schema: version };
    // Ce que les versions d'avant n'écrivaient pas.
    for (const o of vieux.objects) delete o.devine;
    delete vieux.reperes;
    ranger(vieux);
    await lancer();
    expect(st().plansIllisibles).toEqual([]);
    const apres = st().saves[0] as unknown as Brut;
    expect(apres.schema).toBe(SCHEMA_PLAN);
    for (const l of LISTES) expect((apres[l] ?? []).map((x: Brut) => x.id).sort()).toEqual(vieux[l].map((x: Brut) => x.id).sort());
    expect(net([apres.walls, apres.fixtures, apres.ceiling, apres.rooms])).toEqual(net([p.walls, p.fixtures, p.ceiling, p.rooms]));
    // Au format 3, rien que la marque ; et la fois suivante, plus rien.
    if (version === 3) expect(net(contenu(apres))).toEqual(net(contenu(p)));
    const ecrit = mockDisque.get(cle('a'));
    await lancer();
    expect(mockDisque.get(cle('a'))).toBe(ecrit);
  });
});

describe('l’original', () => {
  const casse = async () => {
    const p = await sain('exemple');
    ABIMES['mur sans longueur'].casser(p);
    return p;
  };

  it('d’un plan au format d’avant passe à côté, et n’en bouge plus tant qu’on ne modifie rien', async () => {
    const p = { ...(await casse()), schema: 3 };
    ranger(p);
    const original = mockDisque.get(cle('a'))!;
    await lancer();
    expect(JSON.parse(mockDisque.get(cle('a'))!).schema).toBe(SCHEMA_PLAN);
    expect(mockDisque.get(cleAvant('a'))).toBe(original);
    await lancer();
    expect(mockDisque.get(cleAvant('a'))).toBe(original);
    expect(await originalDuPlan('a')).toBe(original);
  });

  it('disque plein : le plan d’origine reste à sa place, et la fois suivante le range', async () => {
    const p = { ...(await casse()), schema: 3 };
    ranger(p);
    const original = mockDisque.get(cle('a'))!;
    mockRefuse = (k) => k === cleAvant('a');
    await lancer();
    expect(mockDisque.get(cle('a'))).toBe(original);
    expect(st().saves).toHaveLength(1);
    mockRefuse = () => false;
    await lancer();
    expect(mockDisque.get(cleAvant('a'))).toBe(original);
  });

  it('modifié pendant que l’original se range, c’est le dernier écrit qui reste', async () => {
    const p = { ...(await casse()), schema: 3 };
    ranger(p);
    resetPersistCache();
    useScanStore.setState({ saves: [], savesCharges: false });
    await st().loadSaves();
    jest.advanceTimersByTime(900);
    st().openSave('a');
    st().setWallHeight(st().walls[0].id, 2.31);
    st().commitCurrent();
    jest.advanceTimersByTime(900);
    await ecrire();
    expect(JSON.parse(mockDisque.get(cle('a'))!).walls[0].height).toBeCloseTo(2.31, 6);
  });

  it('renommer le plan, un autre jour, n’est pas le modifier : il reste', async () => {
    const p: Brut = { ...(await casse()), schema: 3 };
    // Sans une seule prise, la liste n'est pas toujours écrite : rouverte, elle revient vide.
    delete p.fixtures;
    ranger(p);
    const original = mockDisque.get(cle('a'))!;
    await lancer();
    const garde = JSON.parse(mockDisque.get(cle('a'))!);
    delete garde.fixtures;
    mockDisque.set(cle('a'), JSON.stringify(garde));
    await lancer();
    st().renameSave('a', 'Autre nom');
    jest.advanceTimersByTime(900);
    await ecrire();
    expect(JSON.parse(mockDisque.get(cle('a'))!).name).toBe('Autre nom');
    expect(mockDisque.get(cleAvant('a'))).toBe(original);
  });

  it('s’efface avec son plan', async () => {
    ranger({ ...(await casse()), schema: 3 });
    await lancer();
    expect(mockDisque.has(cleAvant('a'))).toBe(true);
    st().deleteSave('a');
    st().viderLaCorbeille();
    jest.advanceTimersByTime(900);
    await ecrire();
    expect(mockDisque.has(cle('a'))).toBe(false);
    expect(mockDisque.has(cleAvant('a'))).toBe(false);
  });

  it('part au support sans rien dire du client', async () => {
    const p = { ...(await casse()), client: 'Secret', address: '3 rue Cachée', retouche: { jusqua: 0, plan: { client: 'Secret', address: '3 rue Cachée', walls: [] } } };
    const texte = dossierDuDiagnostic({ plan: p, diag: diagnostiquerPlan(p as never), remarques: [], commentaire: '', contexte: {} as never, original: JSON.stringify(p) });
    expect(JSON.parse(texte).original.walls.some((w: Brut) => w.id === 'eclat')).toBe(true);
    expect(texte).not.toMatch(/Secret|Cachée/);
  });
});
