/**
 * CE QUI TIENT À UN MUR LE SUIT, LA PIÈCE D'À CÔTÉ GARDE SA TAILLE — novice : le
 * studio meublé, son mur passé de 2,63 à 3,03 m, la cuisine, l'armoire et la
 * corniche restaient à quarante centimètres du mur, et le balcon tombait de 1,20
 * à 0,80 m sans un mot.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import type { ObjectData } from 'react-native-room-scan';
import { catalogItem } from '../src/geometry/catalogue';
import { insidePoly, meublesQuiSeChevauchent, pointOnSeg, roomParts, segLength, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { meublePose, pieceAMeubler } from '../src/geometry/pieceAMeubler';
import { estVerrouille } from '../src/geometry/alignement';
import { estFixe } from '../src/geometry/pieceAVivre';
import { jugerSurPlace, placeQuiReste } from '../src/geometry/poseMeubles';
import { rubanPeripherique } from '../src/geometry/ruban';
import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';
import { PRETS } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
type Cote = 'n' | 's' | 'o' | 'e';
const HORS: Record<Cote, Pt> = { n: { x: 0, z: -1 }, s: { x: 0, z: 1 }, o: { x: -1, z: 0 }, e: { x: 1, z: 0 } };
const part = (nom: string) => {
  const r = st().rooms.find((x) => x.name === nom)!;
  return roomParts(st().walls, st().rooms).find((p) => p.roomId === r.id)!;
};
const nu = (nom: string) => part(nom).surface!.nu ?? part(nom).surface!.pts;
const taille = (nom: string) => {
  const c = nu(nom);
  return ['x', 'z'].map((k) => Math.round((Math.max(...c.map((p) => p[k as 'x'])) - Math.min(...c.map((p) => p[k as 'x']))) * 1000) / 1000);
};
/** Le mur de ce côté de la pièce. */
const mur = (nom: string, c: Cote): WallSeg => {
  const v = HORS[c];
  const loin = (w: WallSeg) => (w.a.x + w.b.x) * v.x + (w.a.z + w.b.z) * v.z;
  return [...part(nom).walls].filter((w) => Math.abs((w.b.x - w.a.x) * v.x + (w.b.z - w.a.z) * v.z) < 1e-6).sort((a, b) => loin(b) - loin(a))[0];
};
const poserDos = (cle: string, nom: string, c: Cote, le: number, jour = 0.005): string => {
  const item = catalogItem(cle)!;
  const pts = nu(nom);
  const v = HORS[c];
  const bord = Math.max(...pts.map((p) => p.x * v.x + p.z * v.z));
  const u = { x: Math.abs(v.z), z: Math.abs(v.x) };
  const debut = Math.min(...pts.map((p) => p.x * u.x + p.z * u.z));
  const s = debut + le + item.w / 2;
  const d = bord - item.d / 2 - jour;
  const yaw = Math.atan2(-v.x, v.z);
  const id = `m-${st().objects.length}-${cle}`;
  const t = [Math.cos(yaw), 0, Math.sin(yaw), 0, 0, 1, 0, 0, -Math.sin(yaw), 0, Math.cos(yaw), 0, u.x * s + v.x * d, (item.base ?? 0) + item.h / 2, u.z * s + v.z * d, 1];
  const sol = Math.min(...st().walls.map((w) => w.yCenter - w.height / 2));
  t[13] += sol;
  useScanStore.setState({
    objects: [...st().objects, { id, category: item.category, modele: cle, roomId: part(nom).roomId, width: item.w, depth: item.d, height: item.h, transform: t } as ObjectData],
  });
  return id;
};
/** De son dos à la paroi de sa pièce (m), tout droit derrière lui. */
const dosAuMur = (id: string): number => {
  const o = st().objects.find((x) => x.id === id)!;
  const p = roomParts(st().walls, st().rooms).find((x) => x.roomId === o.roomId)!;
  const c = p.surface!.nu ?? p.surface!.pts;
  const v = { x: o.transform[8], z: o.transform[10] };
  const q = { x: o.transform[12], z: o.transform[14] };
  let d = Infinity;
  c.forEach((a, i) => {
    const b = c[(i + 1) % c.length];
    const e = { x: b.x - a.x, z: b.z - a.z };
    const den = v.x * e.z - v.z * e.x;
    if (Math.abs(den) < 1e-9) return;
    const t = ((a.x - q.x) * e.z - (a.z - q.z) * e.x) / den;
    const s = ((a.x - q.x) * v.z - (a.z - q.z) * v.x) / den;
    if (t > 0 && s >= 0 && s <= 1) d = Math.min(d, t);
  });
  return d - o.depth / 2;
};
/** Hors de sa pièce, sur un autre, devant une porte. */
const fautes = (): string[] => {
  const s = st();
  const sol = Math.min(...s.walls.map((w) => w.yCenter - w.height / 2));
  const out: string[] = [];
  for (const p of roomParts(s.walls, s.rooms)) {
    const siens = s.objects.filter((o) => o.roomId === p.roomId);
    const piece = p.surface && pieceAMeubler(s, p, siens, sol);
    if (!piece) continue;
    for (const o of siens) {
      const t = o.transform;
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const q = { x: t[12] + (t[0] * i * o.width + t[8] * j * o.depth) / 2, z: t[14] + (t[2] * i * o.width + t[10] * j * o.depth) / 2 };
        if (!insidePoly(q, piece.contour) && Math.min(...piece.contour.map((a, k) => pointOnSeg(q, a, piece.contour[(k + 1) % piece.contour.length]).dist)) > 0.02) out.push(`${o.modele ?? o.id} hors de la pièce`);
      }
      for (const d of jugerSurPlace(piece, meublePose(o, sol))) if (d.sorte === 'porte') out.push(`${o.modele ?? o.id} devant une porte`);
    }
  }
  const plats = s.objects.map((o) => ({ id: o.id, cx: o.transform[12], cz: o.transform[14], width: o.width, depth: o.depth, yaw: Math.atan2(o.transform[2], o.transform[0]), y0: o.transform[13] - o.height / 2, y1: o.transform[13] + o.height / 2, category: o.category }));
  for (const [a, b] of meublesQuiSeChevauchent(plats, 0.025)) out.push([a, b].map((id) => s.objects.find((o) => o.id === id)!.modele ?? id).sort().join(' sur '));
  return [...new Set(out)].sort();
};

/** Séjour 5 × 4, balcon au sud, chambre à l'est ; une cuisine, une armoire, une commode et sa lampe, une corniche, un plafonnier. */
function logement() {
  st().reset();
  st().commencerAuClavier();
  st().addRoomBox(5, 4, 'Séjour');
  const s = part('Séjour').surface!.pts;
  const [x0, x1] = [Math.min(...s.map((p) => p.x)), Math.max(...s.map((p) => p.x))];
  const [z0, z1] = [Math.min(...s.map((p) => p.z)), Math.max(...s.map((p) => p.z))];
  st().addRoomRect({ x: x0, z: z1 }, { x: x1, z: z1 + 1.34 }, 'Balcon');
  st().addRoomRect({ x: x1, z: z0 }, { x: x1 + 3.14, z: z1 }, 'Chambre');
  useScanStore.setState({ openings: [], objects: [], fixtures: [], ceiling: [] });
  const ids: Record<string, string> = {};
  // Au sud : trois éléments de cuisine flanc contre flanc, puis l'armoire et la commode.
  ids.evier = poserDos('evier', 'Séjour', 's', 0.005);
  ids.plaque = poserDos('plaque', 'Séjour', 's', 0.005 + catalogItem('evier')!.w);
  ids.haut = poserDos('meubleHaut', 'Séjour', 's', 0.005);
  ids.armoire = poserDos('armoire2p', 'Séjour', 's', 2);
  ids.commode = poserDos('commode', 'Séjour', 's', 3.5);
  const com = st().objects.find((o) => o.id === ids.commode)!;
  ids.lampe = st().addObject(catalogItem('lampeBureau')!, com.transform[12] + 0.2, com.transform[14]);
  ids.biblio = poserDos('biblio', 'Séjour', 'e', 1.2);
  ids.lit = poserDos('lit90', 'Chambre', 'n', 1);
  ids.bureau = poserDos('bureau', 'Chambre', 'o', 2.3);
  ids.transat = poserDos('chaiseJardin', 'Balcon', 's', 1);
  const id = part('Séjour').roomId;
  const trace = rubanPeripherique(nu('Séjour'), 0.1)!;
  const milieu = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
  useScanStore.setState({
    ceiling: [
      { id: 'corniche', kind: 'led', roomId: id, at: trace[0], trace, ferme: true, retrait: 0.1 },
      { id: 'plafonnier', kind: 'dcl', roomId: id, at: milieu },
    ] as never,
    fixtures: [{ id: 'pc', kind: 'prise', wallId: mur('Séjour', 's').id, along: 1.5, height: 0.25, side: 1 }] as never,
  });
  return ids;
}
const DOS = ['evier', 'plaque', 'haut', 'armoire', 'commode', 'biblio', 'lit', 'bureau', 'transat'];
const surLaCommode = (ids: Record<string, string>) => {
  const [l, c] = [ids.lampe, ids.commode].map((id) => st().objects.find((o) => o.id === id)!.transform);
  return [l[12] - c[12], l[13] - c[13], l[14] - c[14]];
};
const corniche = (): number[] => {
  const c = nu('Séjour');
  const ruban = st().ceiling.find((x) => x.id === 'corniche')!.trace!;
  return ruban.map((p) => Math.round(Math.min(...c.map((a, i) => pointOnSeg(p, a, c[(i + 1) % c.length]).dist)) * 1000) / 1000);
};

/** Chaque geste mène le mur sud du séjour de `d` vers le dehors. */
const GESTES: [string, (d: number) => void][] = [
  ['le mur poussé au doigt', (d) => { for (let i = 0; i < 10; i++) st().moveWall(mur('Séjour', 's').id, 0, d / 10, false); }],
  ['« Décaler »', (d) => st().moveWall(mur('Séjour', 's').id, 0, d, false)],
  ['la longueur tapée', (d) => { const w = mur('Séjour', 'o'); st().setWallLength(w.id, segLength(w) + d); }],
  ['« Cotes »', (d) => { const [l, p] = taille('Séjour'); st().resizeRoom(part('Séjour').roomId, l, p + d, { auNu: true }); }],
];

describe.each(GESTES)('%s', (_nom, geste) => {
  it.each([0.4, 0.15, 1.1, -0.2, -0.45])('de %s m : tout le monde suit, le balcon garde sa taille', (d) => {
    const ids = logement();
    expect(fautes()).toEqual([]);
    const avant = st();
    const [jours, lampe, balcon, chambre, sejour] = [DOS.map((k) => dosAuMur(ids[k])), surLaCommode(ids), taille('Balcon'), taille('Chambre'), taille('Séjour')];
    expect(Math.max(...jours)).toBeLessThan(0.01);
    geste(d);
    expect(taille('Séjour')[1]).toBeCloseTo(sejour[1] + d, 2);
    DOS.forEach((k, i) => expect([k, Math.abs(dosAuMur(ids[k]) - jours[i]) < 0.002]).toEqual([k, true]));
    surLaCommode(ids).forEach((v, i) => expect(v).toBeCloseTo(lampe[i], 3));
    expect(corniche()).toEqual(corniche().map(() => 0.1));
    const lamp = st().ceiling.find((x) => x.id === 'plafonnier')!.at;
    const s = part('Séjour').surface!.pts;
    expect(lamp.z).toBeCloseTo((Math.min(...s.map((p) => p.z)) + Math.max(...s.map((p) => p.z))) / 2, 2);
    expect(taille('Balcon')).toEqual(balcon);
    expect(taille('Chambre')[0]).toBeCloseTo(chambre[0], 2);
    expect(st().fixtures[0].wallId).toBe(mur('Séjour', 's').id);
    expect(fautes()).toEqual([]);
    // Un seul « Annuler ».
    st().undo();
    expect([st().walls, st().objects, st().ceiling, st().rooms]).toEqual([avant.walls, avant.objects, avant.ceiling, avant.rooms]);
  });
});

it('entre deux pièces du logement, la cloison tirée passe de l’une à l’autre, la cote tapée pousse la voisine, et chacun reste contre son côté', () => {
  const gestes: [number, () => void][] = [
    [-0.3, () => st().moveWall(mur('Séjour', 'e').id, 0.3, 0, false)],
    [0, () => { const w = mur('Séjour', 'n'); st().setWallLength(w.id, segLength(w) + 0.3); }],
  ];
  for (const [pris, geste] of gestes) {
    const ids = logement();
    const chambre = taille('Chambre');
    geste();
    expect(taille('Chambre')[0]).toBeCloseTo(chambre[0] + pris, 2);
    expect(dosAuMur(ids.biblio)).toBeCloseTo(0.005, 3);
    expect(dosAuMur(ids.bureau)).toBeCloseTo(0.005, 3);
    expect(fautes()).toEqual([]);
  }
});

it('la cote du balcon lui-même, tapée, change bien le balcon', () => {
  logement();
  const w = mur('Balcon', 'o');
  const [sejour, balcon] = [taille('Séjour'), taille('Balcon')];
  st().setWallLength(w.id, segLength(w) + 0.3);
  expect(taille('Balcon')[1]).toBeCloseTo(balcon[1] + 0.3, 2);
  expect(taille('Séjour')).toEqual(sejour);
});

it.each([[0.3, 0.3], [0.6, 0], [0, 0.6], [-0.5, -0.1], [0.1, 0.9], [-0.1, -0.7], [0.7, -0.5]])('le coin tiré de %s, %s : chacun garde son écart et prend l’angle du mur', (dx, dz) => {
  st().reset();
  st().commencerAuClavier();
  st().addRoomBox(5, 4, 'Séjour');
  useScanStore.setState({ openings: [] });
  const ids = [poserDos('armoire2p', 'Séjour', 's', 1.5), poserDos('commode', 'Séjour', 's', 3), poserDos('biblio', 'Séjour', 'e', 1)];
  const w = mur('Séjour', 's');
  const bout = w.a.x > w.b.x ? 'a' : 'b';
  const depart = { ...w[bout] };
  const avant = st();
  const caps = ids.map((id) => st().objects.find((o) => o.id === id)!.transform[0]);
  // Le doigt dit où est le coin, pas de combien il avance : l'aimant rendrait de petits pas.
  for (let i = 1; i <= 5; i++) st().moveWallPoint(w.id, bout, { x: depart.x + (dx * i) / 5, z: depart.z + (dz * i) / 5 });
  const la = st().walls.find((x) => x.id === w.id)![bout];
  expect(Math.hypot(la.x - depart.x, la.z - depart.z)).toBeGreaterThan(0.25);
  expect(ids.some((id, i) => Math.abs(st().objects.find((o) => o.id === id)!.transform[0] - caps[i]) > 1e-3)).toBe(true);
  for (const id of ids) expect([id, Math.abs(dosAuMur(id) - 0.005) < 0.01]).toEqual([id, true]);
  expect(fautes()).toEqual([]);
  st().undo();
  expect([st().walls, st().objects]).toEqual([avant.walls, avant.objects]);
});

it.each([3, -4, 7])('l’angle du mur réglé à %s° : pareil', (deg) => {
  st().reset();
  st().commencerAuClavier();
  st().addRoomBox(5, 4, 'Séjour');
  useScanStore.setState({ openings: [] });
  const ids = [poserDos('armoire2p', 'Séjour', 's', 1.5), poserDos('commode', 'Séjour', 's', 3)];
  const w = mur('Séjour', 's');
  const cap = (Math.atan2(w.b.z - w.a.z, w.b.x - w.a.x) * 180) / Math.PI;
  st().setWallAngle(w.id, cap + deg);
  const v = st().walls.find((x) => x.id === w.id)!;
  expect(Math.abs((v.b.z - v.a.z) / segLength(v))).toBeGreaterThan(0.04);
  for (const id of ids) expect([id, Math.abs(dosAuMur(id) - 0.005) < 0.01]).toEqual([id, true]);
  expect(fautes()).toEqual([]);
});

it('le mur qui rentre n’enfonce personne : ni dans un autre, ni devant une porte', () => {
  st().reset();
  st().commencerAuClavier();
  st().addRoomBox(4, 3.2, 'Chambre');
  useScanStore.setState({ openings: [] });
  st().addOpening(mur('Chambre', 'o').id, 'door', { a: { x: 0, z: 1.1 }, b: { x: 0, z: 1.93 } } as never);
  poserDos('armoire2p', 'Chambre', 's', 0.01);
  poserDos('lit140', 'Chambre', 's', 1.6);
  poserDos('commode', 'Chambre', 'n', 1.8);
  const propre = fautes();
  for (const d of [-0.1, -0.2, -0.3, -0.4]) {
    const avant = st();
    st().moveWall(mur('Chambre', 's').id, 0, d, false);
    const neuves = fautes().filter((f) => !propre.includes(f));
    expect([d, neuves]).toEqual([d, []]);
    useScanStore.setState(avant);
  }
});

it('l’élément du coin reste dans sa ligne quand le mur de côté s’éloigne, et la pousse quand il rentre', () => {
  const ids = logement();
  const x = (k: string) => st().objects.find((o) => o.id === ids[k])!.transform[12];
  const entre = x('plaque') - x('evier');
  const avant = x('evier');
  st().moveWall(mur('Séjour', 'o').id, -0.4, 0, false);
  expect(x('evier')).toBeCloseTo(avant, 3);
  logement();
  st().moveWall(mur('Séjour', 'o').id, 0.3, 0, false);
  expect(x('plaque') - x('evier')).toBeCloseTo(entre, 2);
  expect(x('evier')).toBeGreaterThan(avant + 0.28);
  expect(fautes()).toEqual([]);
});

it('pas la place dehors : le balcon cède sous le doigt, et rien ne se chevauche', () => {
  logement();
  const b = part('Balcon').surface!.pts;
  const z = Math.max(...b.map((p) => p.z));
  const x = Math.min(...b.map((p) => p.x));
  st().addRoomRect({ x, z: z + 0.1 }, { x: x + 3, z: z + 3 }, 'Atelier');
  const atelier = taille('Atelier');
  st().moveWall(mur('Séjour', 's').id, 0, 0.4, false);
  expect(taille('Balcon')[1]).toBeLessThan(1.21);
  expect(taille('Atelier')).toEqual(atelier);
  expect(JSON.stringify(useAstuce.getState())).toContain('Balcon rétréci : pas la place de le décaler.');
});

/**
 * Devant une porte sans l'avoir cherché : la porte est venue avec son mur, et il est
 * fixe ou n'a pas de place à un pas ; ou nulle autre ne lui reste dans sa pièce.
 */
const sansLeVouloir = (faute: string, avant: ObjectData[]): boolean => {
  const modele = /^(.*) devant une porte$/.exec(faute)?.[1];
  const s = st();
  const sol = Math.min(...s.walls.map((w) => w.yCenter - w.height / 2));
  return s.objects.filter((o) => o.modele === modele).some((o) => {
    const v = avant.find((x) => x.id === o.id)!;
    const p = roomParts(s.walls, s.rooms).find((x) => x.roomId === o.roomId)!;
    const piece = pieceAMeubler(s, p, s.objects.filter((x) => x.roomId === o.roomId && x.id !== o.id), sol)!;
    const m = meublePose(o, sol);
    if (!jugerSurPlace(piece, m).some((x) => x.sorte === 'porte')) return false;
    if (Math.hypot(v.transform[12] - o.transform[12], v.transform[14] - o.transform[14]) < 1e-6 && (estVerrouille(o) || estFixe(o))) return true;
    const immobile = Math.hypot(v.transform[12] - o.transform[12], v.transform[14] - o.transform[14]) < 1e-6;
    const place = placeQuiReste(piece, { ...m, cle: modele!, height: o.height, base: m.bas }, { x: m.cx, z: m.cz }, m.yaw);
    // Un pas ne le fait ni tourner ni traverser la pièce.
    if (immobile && place && (Math.abs(Math.sin(place.yaw - m.yaw)) > 0.1 || Math.hypot(place.x - m.cx, place.z - m.cz) > 0.4)) return true;
    return !place || jugerSurPlace(piece, { ...m, cx: place.x, cz: place.z, yaw: place.yaw }).some((x) => x.sorte === 'porte');
  });
};

describe.each(['exemple', 'Studio', 'T2', 'T3'])('logement %s', (plan) => {
  it('chaque mur poussé, dedans et dehors : aucune faute nouvelle', () => {
    PRETS[plan]();
    const base = st();
    const propres = new Set(fautes());
    const mal: string[] = [];
    for (const w of base.walls.filter((x) => x.type === 'wall')) {
      const L = segLength(w);
      const n = { x: -(w.b.z - w.a.z) / L, z: (w.b.x - w.a.x) / L };
      for (const d of [0.15, -0.15, 0.4, -0.4]) {
        useScanStore.setState(base);
        st().moveWall(w.id, n.x * d, n.z * d, false);
        mal.push(...fautes().filter((f) => !propres.has(f) && !sansLeVouloir(f, base.objects)).map((f) => `${w.id} ${d} : ${f}`));
      }
    }
    expect(mal).toEqual([]);
  });
});
