/**
 * JAMAIS UN MUR ABSENT DU PLAN.
 *
 * Trouvé par un superviseur (01/01/2027) : une pièce ajoutée à un plan SCANNÉ,
 * et des murs entiers disparaissaient du plan et du PDF ; la 3D les gardait. Un
 * relevé est tourné de quelques centièmes de degré : deux bords se longeaient à
 * moins d'un dixième de millimètre, le moteur du noir s'y trompait, le contour
 * restait ouvert, et un contour ouvert ne se dessinait pas.
 *
 * Le contrôle (`noirDesMurs`) ne sait rien du moteur. `TABLEAU=1` : toutes les
 * pièces, toutes les graines, et les nombres imprimés.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { MODELES_DE_PIECE } from '../src/screens/result/AddRoomSheet';
import { jonctionsDeMurs, niveauDe, pointOnSeg, roomParts, segLength, wallQuadsOf, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { aireSignee, pocheDesMurs, pocheDUnePartie, region, regionSure } from '../src/geometry/poche';
import { buildDxf } from '../src/export/dxf';
import { controlerLeNoir, estNoir } from '../tools/epreuves/noirDesMurs';

const st = () => useScanStore.getState();
const TOUT = !!process.env.TABLEAU;
const GRAINES = TOUT ? 8 : 2;
const hasard = (graine: number) => {
  let g = graine * 7919 + 17;
  return () => (g = (g * 16807) % 2147483647) / 2147483647;
};

type Trait = [number, number, number, number];
type Baie = ['door' | 'window', number, number, number];
const FORMES: Record<string, { murs: Trait[]; baies: Baie[] }> = {
  studio: {
    murs: [[0, 0, 5.2, 0], [5.2, 0, 5.2, 4.1], [5.2, 4.1, 0, 4.1], [0, 4.1, 0, 0], [3.6, 2.2, 3.6, 4.1], [3.6, 2.2, 5.2, 2.2]],
    baies: [['window', 0, 2.6, 1.8], ['door', 2, 3.6, 0.9], ['door', 4, 0.7, 0.73]],
  },
  t2: {
    murs: [[0, 0, 8, 0], [8, 0, 8, 6], [8, 6, 0, 6], [0, 6, 0, 0], [5, 0, 5, 6], [0, 4.2, 5, 4.2], [2.6, 4.2, 2.6, 6], [5, 3.6, 8, 3.6]],
    baies: [['window', 0, 1.3, 1.3], ['window', 0, 6.4, 1.2], ['door', 2, 4, 0.9], ['door', 4, 2.7, 0.83], ['door', 4, 4.9, 0.83], ['door', 6, 0.6, 0.83], ['window', 3, 1, 1]],
  },
  L: {
    murs: [[0, 0, 6, 0], [6, 0, 6, 3], [6, 3, 3.5, 3], [3.5, 3, 3.5, 6], [3.5, 6, 0, 6], [0, 6, 0, 0]],
    baies: [['window', 0, 3, 1.6], ['door', 4, 1.7, 0.9]],
  },
  'un mur de biais': {
    murs: [[0, 0, 5, 0], [5, 0, 6.5, 4], [6.5, 4, 0, 4], [0, 4, 0, 0], [2.5, 0, 2.5, 4]],
    baies: [['door', 4, 2, 0.83], ['window', 2, 2, 1.2]],
  },
};
/** Un relevé comme RoomPlan le rend : chaque bout à quelques millimètres du vrai, le tout tourné d'un rien. */
const releve = (forme: string, graine: number, etage = '') => {
  const h = hasard(graine);
  const b = () => (h() - 0.5) * 0.016;
  const surface = (type: string, id: string, ax: number, az: number, bx: number, bz: number, height: number, bas: number) => {
    const length = Math.hypot(bx - ax, bz - az);
    const [c, s] = [(bx - ax) / length, (bz - az) / length];
    return { id, type, length, height, confidence: 'high', completedEdges: [], transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, (ax + bx) / 2, bas + height / 2, (az + bz) / 2, 1] };
  };
  const { murs, baies } = FORMES[forme];
  const lus = murs.map((m) => m.map((v) => v + b()) as Trait);
  return {
    modelPath: '',
    passages: 1,
    objects: [],
    surfaces: [
      ...lus.map((m, i) => surface('wall', `${etage}mur-${i}`, ...m, 2.5, 0)),
      ...baies.map(([type, m, t, large], i) => {
        const [ax, az, bx, bz] = lus[m];
        const l = Math.hypot(bx - ax, bz - az);
        const le = (k: number): [number, number] => [ax + ((bx - ax) * k) / l, az + ((bz - az) * k) / l];
        return { ...surface(type, `${etage}baie-${i}`, ...le(t - large / 2), ...le(t + large / 2), type === 'door' ? 2.05 : 1.2, type === 'door' ? 0 : 0.95), parentId: `${etage}mur-${m}` };
      }),
    ],
  } as never;
};
const PLANS: Record<string, (graine: number) => void> = {
  ...Object.fromEntries(
    Object.keys(FORMES).map((f) => [
      `scanné : ${f}`,
      (g: number) => {
        st().reset();
        st().finalize(releve(f, g));
      },
    ]),
  ),
  'scanné : à étage': (g) => {
    st().reset();
    st().finalize(releve('t2', g));
    st().finalizeEtage(releve('studio', g + 50, 'haut-'), 1);
    st().allerAuNiveau(1);
  },
  dessiné: () => {
    st().reset();
    st().commencerAuClavier();
    st().addRoomBox(5, 4, 'Séjour');
    st().addRoomBox(3, 3, 'Chambre');
  },
  exemple: () => st().ouvrirExemple(),
  Studio: () => st().ouvrirLogement('studio'),
  T2: () => st().ouvrirLogement('t2'),
  T3: () => st().ouvrirLogement('t3'),
};

const garde = () => {
  const { walls, openings, rooms, fixtures, photos, objects } = st();
  return { walls, openings, rooms, fixtures, photos, objects };
};
const ici = () => {
  const n = st().niveauCourant;
  const la = <T extends { niveau?: number }>(l: readonly T[]) => l.filter((x) => niveauDe(x) === n);
  return { walls: la(st().walls), openings: la(st().openings), rooms: la(st().rooms as never[]) as never[] };
};
type Plan = ReturnType<typeof ici>;
/** Ce que les mains, les scans réunis et les vieux plans font aux murs. */
const SORTS: Record<string, (p: Plan, h: () => number) => Plan> = {
  'tel quel': (p) => p,
  'chaque mur poussé de 0 à 5 mm': (p, h) => ({
    ...p,
    walls: p.walls.map((w) => {
      const l = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) || 1;
      const k = (h() * 0.01 - 0.005) / l;
      const d = { x: -(w.b.z - w.a.z) * k, z: (w.b.x - w.a.x) * k };
      return { ...w, a: { x: w.a.x + d.x, z: w.a.z + d.z }, b: { x: w.b.x + d.x, z: w.b.z + d.z } };
    }),
  }),
  'chaque bout à part, de 0 à 5 mm': (p, h) => {
    const v = (q: Pt) => ({ x: q.x + (h() - 0.5) * 0.007, z: q.z + (h() - 0.5) * 0.007 });
    return { ...p, walls: p.walls.map((w) => ({ ...w, a: v(w.a), b: v(w.b) })) };
  },
  'coins déplacés, murs joints, un rien tournés': (p, h) => {
    const coins = new Map<string, Pt>();
    const [c, s] = [Math.cos(h() * 0.002), Math.sin(h() * 0.002)];
    const v = (q: Pt) => {
      const cle = `${Math.round(q.x * 200)}:${Math.round(q.z * 200)}`;
      if (!coins.has(cle)) coins.set(cle, { x: q.x * c - q.z * s + (h() - 0.5) * 0.007, z: q.x * s + q.z * c + (h() - 0.5) * 0.007 });
      return coins.get(cle)!;
    };
    return { ...p, walls: p.walls.map((w) => ({ ...w, a: v(w.a), b: v(w.b) })) };
  },
  'galandage partout, mitoyens, doublages, porteurs': (p, h) => ({
    ...p,
    openings: p.openings.map((o) => (o.type === 'door' ? { ...o, modele: 'galandage' as const } : o)),
    walls: p.walls.map((w) => {
      const k = Math.floor(h() * 5);
      return { ...w, ...[{}, { epaisseur: 0.2 }, { epaisseur: 0.1, nature: 'doublage' as const }, { nature: 'cloison' as const, epaisseur: 0.07 }, { epaisseur: 0.3, nature: 'porteur' as const }][k] };
    }),
  }),
};

const dessin = (p: Plan) => pocheDesMurs(p.walls, p.openings, p.rooms).contours;
const mauvais = (p: Plan, pas?: number) => {
  const { metres, enTrop } = controlerLeNoir(p, dessin(p), pas);
  return metres > 0.02 || enTrop.length > 0 ? `${metres.toFixed(2)} m de mur absents, ${enTrop.length} points noirs en trop${enTrop[0] ? ` (${enTrop[0].x.toFixed(2)} ; ${enTrop[0].z.toFixed(2)})` : ''}` : null;
};

describe.each(Object.keys(PLANS))('%s', (nom) => {
  it('chaque pièce ajoutée, chaque sort fait aux murs : tout le noir, et rien que lui', () => {
    const mal: string[] = [];
    const compte: Record<string, [number, number]> = {};
    for (let g = 1; g <= (/scanné/.test(nom) ? GRAINES : 1); g++) {
      PLANS[nom](g);
      const depart = garde();
      const gabarits = MODELES_DE_PIECE.filter((m) => TOUT || /^(Chambre|WC|Salle de bains|Garage)$/.test(m.nom));
      for (const m of [null, ...gabarits]) {
        useScanStore.setState(depart);
        if (m) expect(st().poserUnePiece(m.largeur, m.profondeur, m.nom)).toBeTruthy();
        const plan = ici();
        for (const [sort, faire] of Object.entries(SORTS)) {
          const k = (compte[sort] ??= [0, 0]);
          k[0]++;
          const quoi = mauvais(faire(plan, hasard(g * 100 + k[0])));
          if (quoi) k[1]++;
          if (quoi) mal.push(`${sort}, graine ${g}, ${m?.nom ?? 'rien d’ajouté'} : ${quoi}`);
        }
      }
    }
    if (TOUT) console.log(nom, compte, mal.slice(0, 12).join('\n'));
    expect(mal).toEqual([]);
  });
});

const avecUnePiece = (nom: string, graine: number, piece = 'WC') => {
  PLANS[nom](graine);
  const m = MODELES_DE_PIECE.find((x) => x.nom === piece)!;
  st().poserUnePiece(m.largeur, m.profondeur, m.nom);
  return ici();
};

it('un mur qu’on tire : ce qui reste garde tous ses murs', () => {
  const mal: string[] = [];
  for (const nom of ['scanné : t2', 'scanné : L', 'scanné : un mur de biais']) {
    const p = SORTS['coins déplacés, murs joints, un rien tournés'](avecUnePiece(nom, 3), hasard(3));
    const plan = { tous: p.walls, quads: wallQuadsOf(p.walls), baies: p.openings, parts: roomParts(p.walls, p.rooms) };
    for (const tire of p.walls) {
      const reste = p.walls.filter((w) => w !== tire);
      const { metres, enTrop } = controlerLeNoir(p, pocheDUnePartie(reste, plan), 0.07, new Set(reste.map((w) => w.id)));
      if (metres > 0.02 || enTrop.length) mal.push(`${nom}, ${tire.id} : ${metres.toFixed(2)} m, ${enTrop.length}`);
    }
  }
  expect(mal).toEqual([]);
});

/** Les polylignes du calque des murs, relues dans le fichier. */
const mursDuDxf = (dxf: string): Pt[][] =>
  dxf
    .split(/0\r?\nPOLYLINE\r?\n/)
    .slice(1)
    .filter((b) => /^\s*8\r?\nECHOPLAN-MURS\r?\n/.test(b))
    .map((b) => [...b.split('SEQEND')[0].matchAll(/VERTEX\r?\n\s*8\r?\n.*\r?\n\s*10\r?\n(\S+)\r?\n\s*20\r?\n(\S+)/g)].map((v) => ({ x: +v[1] / 1000, z: -v[2] / 1000 })));

it('le DXF porte les mêmes murs que l’écran', () => {
  // Il redresse le plan : on compare ce qu'une rotation ne change pas, contour par contour.
  const aires = (cs: Pt[][]) => cs.map((c) => Math.abs(aireSignee(c))).sort((a, b) => b - a);
  for (const piece of ['WC', 'Chambre', 'Garage']) {
    const p = avecUnePiece('scanné : t2', 1, piece);
    const [ecran, fichier] = [aires(dessin(p)), aires(mursDuDxf(buildDxf({ ...p, fixtures: [] } as never)))];
    expect(mauvais(p)).toBeNull();
    expect(fichier.length).toBe(ecran.length);
    fichier.forEach((a, i) => expect(a).toBeCloseTo(ecran[i], 3));
  }
});

describe('le filet : un contour qui ne se ferme pas', () => {
  const casse = () => ({ contours: [], manque: true });
  it('chaque mur se pose pour lui-même, plein, sans un blanc où deux se croisent', () => {
    for (const nom of ['scanné : t2', 'scanné : un mur de biais', 'exemple']) {
      const p = avecUnePiece(nom, 2);
      const quads = wallQuadsOf(p.walls);
      const corps = [...[...quads.values()].map((q) => [q.a1, q.b1, q.b2, q.a2]), ...jonctionsDeMurs(p.walls, undefined, quads)];
      const r = regionSure(corps, [], casse);
      expect(r.enPieces).toBe(true);
      const { metres, enTrop } = controlerLeNoir({ ...p, openings: [] }, r.contours);
      expect([nom, +metres.toFixed(3), enTrop.length]).toEqual([nom, 0, 0]);
    }
  });
  it('le même noir que le moteur, au point près, vides compris, corps creux ou croisés', () => {
    const h = hasard(5);
    for (let k = 0; k < 60; k++) {
      const pt = () => ({ x: h() * 4, z: h() * 4 });
      const A = Array.from({ length: 5 }, () => Array.from({ length: 3 + Math.floor(h() * 4) }, pt));
      const B = Array.from({ length: 2 }, () => [pt(), pt(), pt()]);
      const r = regionSure(A, B, casse).contours;
      for (let i = 0; i < 300; i++) {
        const q = pt();
        const bord = [...A, ...B].some((c) => c.some((a, j) => pointOnSeg(q, a, c[(j + 1) % c.length]).dist < 1e-3));
        if (!bord) expect(estNoir(q, r)).toBe(A.some((c) => estNoir(q, [c])) && !B.some((c) => estNoir(q, [c])));
      }
    }
  });
});

it('des bords qui se longent à moins d’un millimètre : toujours un contour, jamais le filet', () => {
  const h = hasard(11);
  for (let k = 0; k < 400; k++) {
    const ecart = 10 ** (-7 + h() * 5);
    const A = Array.from({ length: 10 }, (_, i) => {
      const [x, z, l] = [Math.floor(h() * 4), Math.floor(h() * 4), 1 + Math.floor(h() * 3)];
      const e = () => (h() - 0.5) * ecart;
      const [L, P] = i % 2 ? [l, 0.14] : [0.14, l];
      return [{ x: x + e(), z: z + e() }, { x: x + L + e(), z: z + e() }, { x: x + L + e(), z: z + P + e() }, { x: x + e(), z: z + P + e() }];
    });
    const r = regionSure(A);
    expect(r.enPieces).toBe(false);
    expect(r.contours).toEqual(region(A));
    for (const c of A) for (const t of [0.1, 0.35, 0.6, 0.9]) expect(estNoir({ x: c[0].x + (c[2].x - c[0].x) * t, z: c[0].z + (c[2].z - c[0].z) * t }, r.contours)).toBe(true);
  }
});

it('posée sur un relevé, la pièce est d’équerre sur son mur, et prolonge celui d’à côté', () => {
  const mal: string[] = [];
  for (const nom of ['scanné : studio', 'scanné : t2', 'scanné : L', 'scanné : à étage'])
    for (const g of [1, 2, 3]) {
      PLANS[nom](g);
      const depart = garde();
      const vieux = new Set(depart.walls.map((w) => w.id.split('#')[0]));
      for (const m of MODELES_DE_PIECE) {
        useScanStore.setState(depart);
        const id = st().poserUnePiece(m.largeur, m.profondeur, m.nom)!;
        const siens = st().rooms.find((r) => r.id === id)!.wallIds!;
        const murs = st().walls.filter((w) => siens.includes(w.id));
        const cap = (w: WallSeg) => Math.atan2(w.b.z - w.a.z, w.b.x - w.a.x);
        const partage = murs.filter((w) => vieux.has(w.id.split('#')[0])).sort((v, w) => segLength(w) - segLength(v))[0];
        for (const w of murs.filter((x) => !vieux.has(x.id.split('#')[0])))
          // Un côté qui prolonge un vieux mur suit celui-là : un relevé n'a pas deux murs tout à fait d'équerre.
          if (![partage, ...depart.walls].some((v) => Math.abs(Math.sin(2 * (cap(w) - cap(v)))) * segLength(w) < 1e-6)) mal.push(`${nom} ${g} ${m.nom}`);
      }
    }
  expect(mal).toEqual([]);
});
