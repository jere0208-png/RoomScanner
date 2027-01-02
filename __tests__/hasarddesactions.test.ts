/**
 * LE HASARD — des suites d'actions tirées au sort, sur sept plans.
 *
 * Relevé du patron : « des bugs persistent […] on doit avoir quelque chose de
 * très stable ». Les bancs écrits à la main ne rejouent que les enchaînements
 * auxquels on a pensé. Celui-ci en tire d'autres : poser, tirer, couper,
 * retirer, annuler, enregistrer, rouvrir, dans n'importe quel ordre, et
 * vérifie après CHAQUE action ce qui doit toujours être vrai.
 *
 * Tout est rejouable : la graine fixe l'horloge et les identifiants autant
 * que les gestes. Un échec se réduit à sa suite la plus courte et s'imprime.
 *
 * Pour chasser plus longtemps :
 *   HASARD_SUITES=2000 HASARD_GRAINE=7 npx jest hasarddesactions --maxWorkers=1
 */
const mockDisque = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => void mockDisque.set(k, v)),
  removeItem: jest.fn(async (k: string) => void mockDisque.delete(k)),
  multiGet: jest.fn(async (ks: string[]) => ks.map((k) => [k, mockDisque.get(k) ?? null])),
  getAllKeys: jest.fn(async () => [...mockDisque.keys()]),
}));

import {
  cloreLeGesteDansLHistorique,
  useScanStore,
  type ScanState,
} from '../src/store/scanStore';
import { CATALOG_ITEMS } from '../src/geometry/catalogue';
import { pointInPolygon } from '../src/geometry/appearance';
import { FIXTURES, faceX, wallFace, type FixtureKind } from '../src/geometry/electrical';
import { CEILINGS, type CeilingKind } from '../src/geometry/ceiling';
import {
  estDessine,
  niveauDe,
  pointOnSeg,
  roomParts,
  DEFAULT_ROOM_ID,
  segLength,
  trousDuRelevé,
  wallQuads,
  type Pt,
  type WallSeg,
} from '../src/geometry/floorplan';
import { superposes } from '../tools/epreuves/superposes';

const st = () => useScanStore.getState();

// ————— Le hasard, tenu en laisse —————

/** Mulberry32 : petit, sans état global, rejouable. */
const hasard = (graine: number) => {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Une action : son nom, et la graine de ses choix. Ils se résolvent sur le plan du moment. */
interface Pas {
  nom: string;
  g: number;
}

let horloge = 0;

// ————— Les plans —————

const mur = (id: string, ax: number, az: number, bx: number, bz: number, plus: Partial<WallSeg> = {}): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, ...plus,
});
const piece = (id: string, name: string, wallIds: string[], plus = {}) => ({ id, name, wallIds, floor: null, ...plus });
const tourner = (w: WallSeg, deg: number): WallSeg => {
  const c = Math.cos((deg * Math.PI) / 180);
  const s = Math.sin((deg * Math.PI) / 180);
  const t = (p: Pt) => ({ x: p.x * c - p.z * s, z: p.x * s + p.z * c });
  return { ...w, a: t(w.a), b: t(w.b) };
};
const deuxPieces = (n = 0, p = '') => ({
  walls: [
    mur(`${p}no`, 0, 0, 5, 0), mur(`${p}ne`, 5, 0, 8, 0), mur(`${p}e`, 8, 0, 8, 4.2),
    mur(`${p}se`, 8, 4.2, 5, 4.2), mur(`${p}so`, 5, 4.2, 0, 4.2), mur(`${p}o`, 0, 4.2, 0, 0),
    mur(`${p}refend`, 5, 0, 5, 4.2, { deuxFaces: true }),
  ].map((w) => (n ? { ...w, niveau: n } : w)),
  rooms: [
    piece(`${p}room-1`, `Salon ${p}`, ['no', 'refend', 'so', 'o'].map((x) => p + x), n ? { niveau: n } : {}),
    piece(`${p}room-2`, `Chambre ${p}`, ['ne', 'e', 'se', 'refend'].map((x) => p + x), n ? { niveau: n } : {}),
  ],
  openings: [
    { ...mur(`${p}porte`, 5, 1, 5, 1.83, { height: 2.04, yCenter: 1.02 }), type: 'door', ...(n ? { niveau: n } : {}) },
    { ...mur(`${p}fenetre`, 1.5, 0, 2.9, 0, { height: 1.2, yCenter: 1.55 }), type: 'window', ...(n ? { niveau: n } : {}) },
  ] as WallSeg[],
});

const PLANS: Record<string, () => void> = {
  exemple: () => st().ouvrirExemple(),
  enL: () => {
    st().commencerAuClavier();
    st().poserLeTrace(
      [{ x: 0, z: 0 }, { x: 6, z: 0 }, { x: 6, z: 2.5 }, { x: 3, z: 2.5 }, { x: 3, z: 5 }, { x: 0, z: 5 }],
      { ferme: true },
    );
  },
  deuxNiveaux: () => {
    st().reset();
    const bas = deuxPieces();
    const haut = deuxPieces(1, 'h');
    useScanStore.setState({
      screen: 'result', dirty: true,
      walls: [...bas.walls, ...haut.walls],
      rooms: [...bas.rooms, ...haut.rooms] as never,
      openings: [...bas.openings, ...haut.openings],
    });
  },
  deBiais: () => {
    st().reset();
    const p = deuxPieces();
    // Un pan coupé dans l'angle, et tout le logement de travers.
    const walls = p.walls
      .map((w) => (w.id === 'no' ? { ...w, a: { x: 1.2, z: 0 } } : w.id === 'o' ? { ...w, b: { x: 0, z: 0.9 } } : w))
      .concat(mur('pan', 0, 0.9, 1.2, 0));
    useScanStore.setState({
      screen: 'result', dirty: true,
      walls: walls.map((w) => tourner(w, 23)),
      rooms: p.rooms.map((r) => (r.id === 'room-1' ? { ...r, wallIds: [...r.wallIds, 'pan'] } : r)) as never,
      openings: p.openings.map((w) => tourner(w, 23)),
    });
  },
  ouverte: () => {
    st().reset();
    const p = deuxPieces();
    useScanStore.setState({
      screen: 'result', dirty: true,
      walls: p.walls.filter((w) => w.id !== 'o'),
      rooms: p.rooms.map((r) => ({ ...r, wallIds: r.wallIds.filter((x) => x !== 'o') })) as never,
      openings: p.openings,
    });
  },
  toutPetit: () => {
    st().commencerAuClavier();
    st().addRoomLibre(1, 0.9, 'WC', { auNu: true });
  },
  vierge: () => st().commencerAuClavier(),
};

// ————— Les actions, telles que l'écran les appelle —————

type Tirage = () => number;
const parmi = <T,>(u: Tirage, xs: readonly T[]): T | undefined => (xs.length ? xs[Math.floor(u() * xs.length)] : undefined);
const entre = (u: Tirage, a: number, b: number) => a + (b - a) * u();
/** Une cote comme on en tape : au centimètre, parfois absurde. */
const cote = (u: Tirage, a: number, b: number) =>
  u() < 0.06 ? (parmi(u, [0, -1, 0.01, 999, 0.1]) as number) : Math.round(entre(u, a, b) * 100) / 100;

const ici = (s: ScanState) => s.walls.filter((w) => niveauDe(w) === s.niveauCourant);
const mursIci = (s: ScanState) => ici(s).filter((w) => w.type === 'wall');
const piecesIci = (s: ScanState) => s.rooms.filter((r) => niveauDe(r) === s.niveauCourant);
const baiesIci = (s: ScanState) => s.openings.filter((o) => niveauDe(o) === s.niveauCourant);
const cadre = (s: ScanState) => {
  const p = ici(s).flatMap((w) => [w.a, w.b]);
  if (!p.length) return { x0: 0, x1: 5, z0: 0, z1: 4 };
  return {
    x0: Math.min(...p.map((q) => q.x)), x1: Math.max(...p.map((q) => q.x)),
    z0: Math.min(...p.map((q) => q.z)), z1: Math.max(...p.map((q) => q.z)),
  };
};
/** Un point visé au doigt : dans le plan, dehors, sur un coin, sur un mur, ou au bout du monde. */
const point = (u: Tirage, s: ScanState): Pt => {
  const c = cadre(s);
  const r = u();
  const w = parmi(u, mursIci(s));
  if (r < 0.2 && w) return u() < 0.5 ? { ...w.a } : { ...w.b };
  if (r < 0.45 && w) {
    const t = u();
    const bruit = u() < 0.5 ? 0 : 0.06;
    return { x: w.a.x + (w.b.x - w.a.x) * t + entre(u, -bruit, bruit), z: w.a.z + (w.b.z - w.a.z) * t + entre(u, -bruit, bruit) };
  }
  if (r < 0.9) return { x: entre(u, c.x0 - 0.5, c.x1 + 0.5), z: entre(u, c.z0 - 0.5, c.z1 + 0.5) };
  return { x: entre(u, c.x0 - 12, c.x1 + 12), z: entre(u, c.z0 - 12, c.z1 + 12) };
};

type Action = (u: Tirage, s: ScanState) => void;
const surUnMur = (f: (u: Tirage, s: ScanState, w: WallSeg) => void): Action => (u, s) => {
  const w = parmi(u, mursIci(s));
  if (w) f(u, s, w);
};
const surUnePiece = (f: (u: Tirage, s: ScanState, id: string) => void): Action => (u, s) => {
  const r = parmi(u, piecesIci(s));
  if (r) f(u, s, r.id);
};
const surUneBaie = (f: (u: Tirage, s: ScanState, o: WallSeg) => void): Action => (u, s) => {
  const o = parmi(u, baiesIci(s));
  if (o) f(u, s, o);
};
const surUnMeuble = (f: (u: Tirage, s: ScanState, o: ScanState['objects'][0]) => void): Action => (u, s) => {
  const o = parmi(u, s.objects);
  if (o) f(u, s, o);
};
const surUnAppareil = (f: (u: Tirage, s: ScanState, o: ScanState['fixtures'][0]) => void): Action => (u, s) => {
  // Ceux de l'étage affiché : le doigt n'atteint pas les autres.
  const o = parmi(u, s.fixtures.filter((x) => niveauDe(s.walls.find((w) => w.id === x.wallId)) === s.niveauCourant));
  if (o) f(u, s, o);
};
const TYPES = ['door', 'window', 'opening'] as const;
const COTES = ['largeur+', 'largeur-', 'profondeur+', 'profondeur-'] as const;
const APPAREILS = Object.keys(FIXTURES) as FixtureKind[];
const PLAFONDS = (Object.keys(CEILINGS) as CeilingKind[]).filter((k) => k !== 'led');

const ACTIONS: Record<string, Action> = {
  // Les murs
  tirerUnCoin: surUnMur((u, s, w) => {
    const end = u() < 0.5 ? 'a' : 'b';
    const p = u() < 0.6 ? { x: w[end].x + entre(u, -0.6, 0.6), z: w[end].z + entre(u, -0.6, 0.6) } : point(u, s);
    s.poserLeCoin(w.id, end, p);
  }),
  decalerUnMur: surUnMur((u, s, w) => {
    const L = segLength(w) || 1;
    const d = cote(u, -0.8, 0.8);
    s.moveWall(w.id, (-(w.b.z - w.a.z) / L) * d, ((w.b.x - w.a.x) / L) * d, false);
  }),
  angleDuMur: surUnMur((u, s, w) => s.setWallAngle(w.id, u() < 0.5 ? Math.round(entre(u, 0, 24)) * 15 : entre(u, 0, 360))),
  longueurDuMur: surUnMur((u, s, w) =>
    s.setWallLength(w.id, u() < 0.6 ? Math.round((segLength(w) + entre(u, -0.5, 0.5)) * 100) / 100 : cote(u, 0.3, 9), { auNu: !!w.auNu })),
  couperUnMur: surUnMur((u, s, w) => void s.couperMur(w.id, cote(u, 0, segLength(w)))),
  retirerUnMur: surUnMur((u, s, w) => s.removeWall(w.id)),
  retirerUnRetour: surUnMur((u, s, w) => s.retirerUnRetour(w.id, u() < 0.3 ? 0 : u(), u() < 0.3 ? 1 : u())),
  detacherUnMur: surUnMur((u, s, w) => s.detacherMur(w.id)),
  epaisseurDuMur: surUnMur((u, s, w) => s.setEpaisseurMur(w.id, parmi(u, [0.05, 0.07, 0.1, 0.14, 0.2, 0.3])!)),
  hauteurDuMur: surUnMur((u, s, w) => s.setWallHeight(w.id, cote(u, 1.1, 3.5))),
  ajouterUnMur: (u, s) => void s.addWallBetween(point(u, s), point(u, s), { epaisseur: parmi(u, [undefined, 0.05, 0.2]) }),
  tracer: (u, s) => {
    const n = 2 + Math.floor(u() * 4);
    const libre = Array.from({ length: n }, () => point(u, s));
    // Un doigt trace surtout d'équerre.
    if (u() < 0.7) for (let i = 1; i < n; i++) if (i % 2) libre[i].z = libre[i - 1].z; else libre[i].x = libre[i - 1].x;
    s.poserLeTrace(libre, { ferme: u() < 0.5, epaisseur: parmi(u, [undefined, 0.07, 0.2]), accroche: u() < 0.5 });
  },
  // Les pièces
  retirerUnePiece: surUnePiece((u, s, id) => s.removeRoom(id)),
  glisserUnePiece: surUnePiece((u, s, id) => s.moveRoom(id, entre(u, -3, 3), entre(u, -3, 3), true)),
  reunir: surUnePiece((u, s, id) => {
    const b = parmi(u, piecesIci(s));
    if (b) s.mergeRooms(id, b.id);
  }),
  scinder: surUnePiece((u, s, id) => s.splitRoom(id)),
  couperUnePiece: surUnePiece((u, s, id) =>
    void s.couperPiece(id, { sens: u() < 0.5 ? 'longueur' : 'largeur', depuis: cote(u, 0.3, 4), epaisseur: parmi(u, [0.05, 0.07, 0.14])!, depuisAutre: u() < 0.5 })),
  recalculerLesPieces: (u, s) => s.redetectRooms(),
  redresser: (u, s) => s.straightenPlan(),
  hauteurDeLaPiece: surUnePiece((u, s, id) => s.setRoomHeight(id, cote(u, 2, 3.5))),
  dupliquerLaPiece: surUnePiece((u, s, id) => void s.duplicateRoom(id)),
  cotesDeLaPiece: surUnePiece((u, s, id) => s.resizeRoom(id, cote(u, 1, 7), cote(u, 1, 7), { auNu: estDessine(roomParts(s.walls, s.rooms).find((p) => p.roomId === id)?.walls ?? []) })),
  tirerUnCoteDePiece: surUnePiece((u, s, id) => s.resizeRoomSide(id, parmi(u, COTES)!, entre(u, -1, 1.5))),
  ajouterUnePiece: (u, s) => {
    const w = u() < 0.5 ? parmi(u, mursIci(s)) : undefined;
    if (w) s.addRoomBox(cote(u, 1, 5), cote(u, 1, 5), 'Dressing', w.id, { auNu: true });
    else s.addRoomLibre(cote(u, 1, 5), cote(u, 1, 5), 'Bureau', { auNu: true });
  },
  fermerUnTrou: (u, s) => {
    const t = parmi(u, trousDuRelevé(ici(s)));
    if (t) s.comblerTrou(t);
  },
  // Les menuiseries
  poserUneBaie: surUnMur((u, s, w) => void s.addOpening(w.id, parmi(u, TYPES))),
  coterUneBaie: surUneBaie((u, s, o) =>
    s.coterOuverture(o.id, { largeur: cote(u, 0.4, 2.6), hauteur: cote(u, 0.4, 2.4), allege: cote(u, 0, 1.4), depuis: cote(u, 0, 4), depuisB: u() < 0.5 })),
  glisserUneBaie: surUneBaie((u, s, o) => s.moveOpening(o.id, cote(u, 0, 5))),
  tailleDeBaie: surUneBaie((u, s, o) => s.resizeOpening(o.id, u() < 0.6 ? cote(u, 0.3, 3) : undefined, u() < 0.6 ? cote(u, 0.3, 2.6) : undefined)),
  natureDeBaie: surUneBaie((u, s, o) => s.setOpeningType(o.id, parmi(u, TYPES)!)),
  allegeDeBaie: surUneBaie((u, s, o) => s.setAllege(o.id, cote(u, 0, 1.5))),
  sensDeBaie: surUneBaie((u, s, o) => s.flipBattant(o.id, u() < 0.5 ? 'pivot' : 'sens')),
  dupliquerUneBaie: surUneBaie((u, s, o) => void s.dupliquerOuverture(o.id)),
  retirerUneBaie: surUneBaie((u, s, o) => s.removeOpening(o.id)),
  // Les meubles
  poserUnMeuble: (u, s) => {
    const p = point(u, s);
    s.addObject(parmi(u, CATALOG_ITEMS)!, p.x, p.z, u() < 0.5);
  },
  glisserUnMeuble: surUnMeuble((u, s, o) => {
    const p = point(u, s);
    s.setObjectCenter(o.id, p.x, p.z, true);
    st().rangerMeuble(o.id, p.x, p.z);
  }),
  tournerUnMeuble: surUnMeuble((u, s, o) => (u() < 0.6 ? s.rotateObject(o.id, 1) : s.setObjectYaw(o.id, entre(u, -Math.PI, Math.PI)))),
  cotesDuMeuble: surUnMeuble((u, s, o) => s.resizeObject(o.id, cote(u, 0.3, 3), cote(u, 0.3, 2.2))),
  bordDuMeuble: surUnMeuble((u, s, o) => s.resizeObjectSide(o.id, parmi(u, COTES)!, entre(u, -0.6, 0.8))),
  hauteurDuMeuble: surUnMeuble((u, s, o) => s.setObjectHeight(o.id, cote(u, 0.2, 2.6), u() < 0.4 ? cote(u, 0, 1.8) : undefined)),
  remplacerUnMeuble: surUnMeuble((u, s, o) => s.remplacerMeuble(o.id, parmi(u, CATALOG_ITEMS)!)),
  dupliquerUnMeuble: surUnMeuble((u, s, o) => void s.dupliquerMeuble(o.id)),
  calerUnMeuble: surUnMeuble((u, s, o) => s.calerMeuble(o.id)),
  verrouillerUnMeuble: surUnMeuble((u, s, o) => s.verrouillerMeuble(o.id, u() < 0.5)),
  retirerUnMeuble: surUnMeuble((u, s, o) => s.removeObject(o.id)),
  deplacerDesMeubles: (u, s) => {
    const ids = s.objects.filter(() => u() < 0.2).map((o) => o.id);
    if (ids.length) s.deplacerMeubles(ids, entre(u, -2, 2), entre(u, -2, 2), { ranger: true });
  },
  alignerDesMeubles: (u, s) => {
    const ids = s.objects.filter(() => u() < 0.4).map((o) => o.id);
    s.alignerMeubles(ids, parmi(u, ['gauche', 'droite', 'haut', 'bas'] as Parameters<ScanState['alignerMeubles']>[1][])!, 0);
  },
  repartirDesMeubles: (u, s) => {
    const ids = s.objects.filter(() => u() < 0.5).map((o) => o.id);
    s.repartirMeubles(ids, parmi(u, ['horizontal', 'vertical'] as Parameters<ScanState['repartirMeubles']>[1][])!, 0);
  },
  retirerDesMeubles: (u, s) => {
    const ids = s.objects.filter(() => u() < 0.1).map((o) => o.id);
    if (ids.length) s.retirerLesMeubles(ids);
  },
  // L'appareillage
  poserUnAppareil: surUnMur((u, s, w) => void s.addFixture(parmi(u, APPAREILS)!, w.id, u() < 0.7 ? entre(u, 0, segLength(w)) : undefined, u() < 0.5 ? 1 : -1)),
  repeterUnAppareil: surUnAppareil((u, s, f) => void s.repeterFixture(f.id)),
  glisserUnAppareil: surUnAppareil((u, s, f) => s.moveFixture(f.id, entre(u, -1, 7), entre(u, -0.5, 3.5))),
  changerDeMur: surUnAppareil((u, s, f) => {
    const w = parmi(u, s.walls.filter((x) => x.type === 'wall' && niveauDe(x) === s.niveauCourant));
    if (w) s.deplacerVersLeMur(f.id, w.id, u() < 0.5 ? entre(u, 0, segLength(w)) : undefined);
  }),
  retournerUnAppareil: surUnAppareil((u, s, f) => s.flipFixture(f.id)),
  relier: surUnAppareil((u, s, f) => {
    const b = u() < 0.5 ? parmi(u, s.fixtures) : parmi(u, s.ceiling);
    if (b) s.lierElements(f.id, b.id);
  }),
  retirerUnAppareil: surUnAppareil((u, s, f) => s.removeFixture(f.id)),
  copierLEquipement: surUnePiece((u, s, id) => {
    const b = parmi(u, piecesIci(s));
    if (b) s.copierEquipement(id, b.id);
  }),
  poserAuPlafond: surUnePiece((u, s, id) => void s.addCeiling(parmi(u, PLAFONDS)!, id, point(u, s))),
  glisserAuPlafond: (u, s) => {
    const c = parmi(u, s.ceiling);
    if (c) s.moveCeiling(c.id, point(u, s));
  },
  retirerDuPlafond: (u, s) => {
    const c = parmi(u, s.ceiling);
    if (c) s.removeCeiling(c.id);
  },
  // Les notes, les cotes
  noter: (u, s) => s.addNote('à revoir', point(u, s)),
  mesurer: (u, s) => s.addMesure(point(u, s), point(u, s)),
  // Les niveaux
  changerDeNiveau: (u, s) => {
    const n = parmi(u, [...new Set(s.walls.map((w) => niveauDe(w)))]);
    if (n !== undefined) s.allerAuNiveau(n);
  },
  recalerLeNiveau: (u, s) => s.recalerNiveau(s.niveauCourant, entre(u, -1, 1), entre(u, -1, 1)),
  tournerLeNiveau: (u, s) => s.tournerNiveau(s.niveauCourant, entre(u, -0.5, 0.5)),
  retirerLeNiveau: (u, s) => s.retirerNiveau(s.niveauCourant),
  // Le filet
  annuler: (u, s) => { for (let k = 1 + Math.floor(u() * 3); k > 0; k--) s.undo(); },
  refaire: (u, s) => { for (let k = 1 + Math.floor(u() * 3); k > 0; k--) s.redo(); },
};
/** Les gestes courants reviennent plus souvent : c'est eux qu'on enchaîne. */
const POIDS: Record<string, number> = {
  tirerUnCoin: 5, decalerUnMur: 4, longueurDuMur: 4, ajouterUnMur: 3, tracer: 3, glisserUnMeuble: 3, poserUnMeuble: 3,
  annuler: 3, glisserUnePiece: 3, poserUneBaie: 3, glisserUneBaie: 2, poserUnAppareil: 3, scinder: 2, angleDuMur: 2, retirerLeNiveau: 0.2,
};
const SAC = Object.keys(ACTIONS).flatMap((n) => Array<string>(Math.max(1, Math.round((POIDS[n] ?? 1) * 2))).fill(n));

// ————— Ce qui doit toujours être vrai —————

const CONTENU = ['walls', 'openings', 'objects', 'rooms', 'fixtures', 'photos', 'ceiling', 'notes', 'mesures', 'north', 'existant'] as const;
type Contenu = Pick<ScanState, (typeof CONTENU)[number]>;
const contenu = (s: ScanState = st()): Contenu => Object.fromEntries(CONTENU.map((k) => [k, s[k]])) as Contenu;
// Au dixième de millimètre, comme `pointVide` : une cote reposée se recalcule, ses derniers chiffres bougent. Un champ absent et `null` disent le même « rien ».
const auDixieme = (_: string, v: unknown) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 + 0 : v ?? undefined);
const texte = (x: unknown) => JSON.stringify(x, auDixieme);
const memes = (a: Contenu, b: Contenu) => CONTENU.every((k) => a[k] === b[k] || texte(a[k]) === texte(b[k]));
const differe = (a: Contenu, b: Contenu) => CONTENU.filter((k) => a[k] !== b[k] && texte(a[k]) !== texte(b[k]));

/** Tout nombre du plan, avec son chemin. */
const nombreFou = (x: unknown, chemin: string): string | null => {
  if (typeof x === 'number') return Number.isFinite(x) ? null : chemin;
  if (x && typeof x === 'object') {
    for (const k of Object.keys(x)) {
      const r = nombreFou((x as Record<string, unknown>)[k], `${chemin}.${k}`);
      if (r) return r;
    }
  }
  return null;
};

const cleDuSegment = (w: WallSeg) => {
  const p = [w.a, w.b].map((q) => `${Math.round(q.x * 200)},${Math.round(q.z * 200)}`).sort();
  return `${niveauDe(w)}|${p.join('|')}`;
};

/** De combien l'axe d'un appareil sort de la face de son mur (l'onglet la rallonge ou la raccourcit). */
const horsDeLaFace = (f: ScanState['fixtures'][0], w: WallSeg, quads: ReturnType<typeof wallQuads>) => {
  const face = wallFace(w, quads.get(w.id), f.side);
  const x = faceX(face, f.along);
  return Math.max(-x, x - face.len);
};

/** Les défauts de l'état, chacun avec une clé stable (la nature) et un détail. */
function defauts(s: ScanState, glissee = false, cotee = false): { cle: string; dit: string }[] {
  const d: { cle: string; dit: string }[] = [];
  const mal = (cle: string, dit: string) => d.push({ cle, dit });
  const fou = nombreFou(contenu(s), 'plan');
  if (fou) mal('nombre', fou);
  const murs = s.walls.filter((w) => w.type === 'wall');
  const parId = new Map(s.walls.map((w) => [w.id, w]));
  if (parId.size !== s.walls.length) mal('murs de même nom', '');
  for (const l of ['openings', 'rooms', 'objects', 'fixtures', 'ceiling', 'notes', 'mesures', 'photos'] as const) {
    if (new Set((s[l] as { id: string }[]).map((x) => x.id)).size !== s[l].length) mal('deux fois le même numéro', l);
  }
  const vus = new Map<string, string>();
  for (const w of murs) {
    if (segLength(w) < 0.006) mal('mur nul', `${w.id} ${segLength(w)}`);
    const k = cleDuSegment(w);
    if (vus.has(k)) mal('mur en double', `${vus.get(k)} et ${w.id}`);
    vus.set(k, w.id);
  }
  // L'un sur l'autre, même en partie. (Un coin replié à plus d'un degré est une pointe, pas un double.)
  // Une pièce glissée garde ses cotes relevées, à un ou deux centimètres d'une voisine (voir `accrochejuste`).
  // De même celle dont on tape les cotes, quand d'autres retiennent la voisine : chacune garde les siennes (voir `retailler`).
  for (const x of superposes(murs, glissee || cotee ? 0.002 : 0.025, 0.07, 0.015)) mal('murs superposés', x);
  const ids = new Set<string>();
  for (const r of s.rooms) {
    if (ids.has(r.id)) mal('pièces de même nom', r.id);
    ids.add(r.id);
    for (const id of r.wallIds ?? []) {
      const w = parId.get(id);
      if (!w) mal('pièce sans son mur', `${r.id} → ${id}`);
      else if (niveauDe(w) !== niveauDe(r)) mal('pièce à cheval sur deux niveaux', `${r.id} → ${id}`);
    }
    if (r.wallIds && r.wallIds.length === 0) mal('pièce sans mur', r.id);
  }
  for (const o of s.openings) {
    const memesNiveau = murs.filter((w) => niveauDe(w) === niveauDe(o));
    // Chaque bout, et le milieu, sur un mur : une cloison peut buter au milieu d'une baie.
    const auMur = (q: Pt) => Math.min(...memesNiveau.map((w) => pointOnSeg(q, w.a, w.b).dist));
    const loin = Math.max(auMur(o.a), auMur(o.b), auMur({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }));
    if (!(loin < 0.12)) mal('ouverture hors de son mur', `${o.id} à ${loin.toFixed(2)}`);
    if (segLength(o) < 0.02) mal('ouverture nulle', `${o.id} ${segLength(o)}`);
    if (!(o.height > 0)) mal('ouverture sans hauteur', `${o.id} ${o.height}`);
  }
  const parEtage = new Map<number, ReturnType<typeof wallQuads>>();
  for (const f of s.fixtures) {
    const quads = () => {
      const n = niveauDe(parId.get(f.wallId));
      if (!parEtage.has(n)) parEtage.set(n, wallQuads(s.walls.filter((x) => niveauDe(x) === n)));
      return parEtage.get(n)!;
    };
    const w = parId.get(f.wallId);
    if (!w) mal('appareil sans mur', f.id);
    else if ((f.along < -0.01 || f.along > segLength(w) + 0.01) && horsDeLaFace(f, w, quads()) > 0.05) mal('appareil hors de son mur', `${f.id} à ${f.along.toFixed(2)} sur ${segLength(w).toFixed(2)}`);
    else if (f.height < -0.01 || f.height > w.height + 0.01) mal('appareil au-dessus du mur', `${f.id} à ${f.height.toFixed(2)} sur ${w.height.toFixed(2)}`);
  }
  const commandes = new Set(s.fixtures.map((f) => f.id));
  for (const x of [...s.fixtures, ...s.ceiling] as { id: string; commands?: string[] }[]) {
    for (const c of x.commands ?? []) if (!commandes.has(c)) mal('lien vers un appareil parti', `${x.id} → ${c}`);
  }
  for (const o of s.objects) {
    // « room-1 » vaut « aucune » (voir `roomOf`) ; mais posé DANS une pièce, il est à elle.
    if (o.roomId && !ids.has(o.roomId)) {
      const q = { x: o.transform[12], z: o.transform[14] };
      const ici = roomParts(s.walls, s.rooms).find((p) => p.surface?.exact && pointInPolygon(q, p.surface.pts));
      // (Une pièce glissée par-dessus un meuble de personne ne le prend pas.)
      if ((ici && !glissee) || o.roomId !== DEFAULT_ROOM_ID) mal('meuble d’une pièce partie', `${o.id} → ${o.roomId}, dans ${ici?.roomId}`);
    }
    if (!(o.width > 0 && o.depth > 0 && o.height > 0)) mal('meuble sans taille', o.id);
  }
  for (const c of s.ceiling) if (!ids.has(c.roomId)) mal('plafond d’une pièce partie', `${c.id} → ${c.roomId}`);
  return d;
}

/** Les surfaces des pièces, et la signature de ce qui les borde. */
const surfaces = (s: ScanState) => {
  const parId = new Map(s.walls.map((w) => [w.id, w]));
  return new Map(
    roomParts(s.walls, s.rooms).map((p) => {
      const r = s.rooms.find((x) => x.id === p.roomId);
      const murs = (r?.wallIds ?? []).map((id) => parId.get(id)).filter((w): w is WallSeg => !!w);
      const bords = murs.map((w) => `${cleDuSegment(w)}${w.epaisseur ?? ''}`).sort().join(' ');
      return [p.roomId, { bords, aire: p.surface?.area ?? null, nom: r?.name }];
    }),
  );
};

// ————— Une suite —————

const vrais = { now: Date.now, random: Math.random };
beforeAll(() => {
  jest.spyOn(Date, 'now').mockImplementation(() => horloge);
});
afterAll(() => {
  Math.random = vrais.random;
  jest.restoreAllMocks();
});
jest.useFakeTimers({ doNotFake: ['Date', 'performance'] });

/** Joue la suite ; rend le premier défaut, ou `null`. */
function jouer(plan: string, pas: Pas[], ignorer: Set<string> = new Set()): { cle: string; dit: string; rang: number } | null {
  // « tout » : seulement mener le plan jusque-là (voir « rejouer »).
  const tout = ignorer.has('tout');
  horloge = 1_790_000_000_000;
  Math.random = hasard(1);
  mockDisque.clear();
  useScanStore.setState({ saves: [], brouillon: null });
  PLANS[plan]();
  // Les défauts de naissance ne comptent pas contre l'action.
  const dejaLa = new Set(defauts(st()).map((x) => x.cle + x.dit));
  const rend = (cle: string, dit: string, rang: number) => ({ cle, dit, rang });
  for (let i = 0; i < pas.length; i++) {
    const { nom, g } = pas[i];
    horloge += 5000;
    cloreLeGesteDansLHistorique();
    Math.random = hasard(g ^ 0x5bd1e995);
    const avant = contenu();
    const avaitAnnuler = st().canUndo;
    const surfAvant = surfaces(st());
    const avantNiveau = st().niveauCourant;
    try {
      ACTIONS[nom](hasard(g), st());
    } catch (e) {
      const cle = `lève : ${nom}`;
      if (!ignorer.has(cle)) return rend(cle, String((e as Error).stack).split('\n').slice(0, 4).join(' '), i);
    }
    jest.clearAllTimers();
    if (tout) continue;
    const s = st();
    const apres = contenu();
    for (const x of defauts(s, nom === 'glisserUnePiece', nom === 'cotesDeLaPiece')) {
      if (dejaLa.has(x.cle + x.dit)) continue;
      if (!ignorer.has(x.cle) && !ignorer.has(`${x.cle}/${nom}`)) return rend(`${x.cle}/${nom}`, x.dit, i);
      dejaLa.add(x.cle + x.dit);
    }
    // Gardés ainsi par la pièce glissée ou cotée, ils ne comptent pas contre l'action d'après.
    if (nom === 'glisserUnePiece' || nom === 'cotesDeLaPiece') for (const x of defauts(s)) if (x.cle === 'murs superposés') dejaLa.add(x.cle + x.dit);
    // Une pièce à laquelle on n'a pas touché garde sa surface.
    // (une cloison neuve posée dedans, elle, lui prend sa place.)
    const cloisonNeuve = s.walls.some((w) => !avant.walls.some((v) => v.id === w.id));
    // (et « Annuler » qui retire une cloison lui rend la sienne.)
    const cloisonRendue = ['annuler', 'refaire'].includes(nom) && avant.walls.some((w) => !s.walls.some((v) => v.id === w.id));
    if (!cloisonNeuve && !cloisonRendue && !ignorer.has(`surface/${nom}`)) {
      for (const [id, v] of surfaces(s)) {
        const a = surfAvant.get(id);
        if (!a || !v.nom || a.bords !== v.bords || a.aire === null || v.aire === null) continue;
        if (Math.abs(a.aire - v.aire) > 0.3) return rend(`surface/${nom}`, `${v.nom} ${a.aire.toFixed(2)} → ${v.aire.toFixed(2)}`, i);
      }
    }
    // Un geste sur un étage ne touche pas aux autres.
    if (!['annuler', 'refaire', 'retirerLeNiveau'].includes(nom) && !ignorer.has(`autre étage/${nom}`)) {
      const n = avantNiveau;
      for (const k of ['walls', 'openings', 'rooms', 'notes', 'mesures'] as const) {
        const autres = (c: Contenu) => JSON.stringify((c[k] as { niveau?: number }[]).filter((x) => niveauDe(x) !== n));
        if (avant[k] !== apres[k] && autres(avant) !== autres(apres)) return rend(`autre étage/${nom}`, k, i);
      }
    }
    // Ni aux prises et aux photos accrochées à ses murs.
    if (!['annuler', 'refaire', 'retirerLeNiveau'].includes(nom)) {
      for (const k of ['fixtures', 'photos'] as const) {
        const ailleurs = (c: Contenu) => {
          const etage = new Map(c.walls.map((w) => [w.id, niveauDe(w)]));
          return JSON.stringify((c[k] as { id: string; wallId: string }[]).filter((x) => etage.get(x.wallId) !== avantNiveau));
        };
        if (avant[k] !== apres[k] && ailleurs(avant) !== ailleurs(apres)) return rend(`autre étage/${nom}`, k, i);
      }
    }
    // Ce qui se dessine ne doit pas tomber.
    try {
      for (const q of wallQuads(ici(s)).values()) {
        const f = nombreFou(q, 'onglet');
        if (f && !ignorer.has('onglet')) return rend('onglet', `${nom} : ${f}`, i);
      }
    } catch (e) {
      return rend('dessin', `${nom} : ${(e as Error).message}`, i);
    }
    if (nom === 'annuler' || nom === 'refaire') continue;
    if (memes(avant, apres)) {
      // Rien n'a changé : « Annuler » n'a pas à s'en souvenir.
      if (st().canUndo && !avaitAnnuler && !ignorer.has(`annuler pour rien/${nom}`)) return rend(`annuler pour rien/${nom}`, nom, i);
      if (st().canUndo && !ignorer.has(`annuler pour rien/${nom}`)) {
        st().undo();
        const rendu = memes(avant, contenu());
        st().redo();
        // Un « Annuler » qui rend l'état tel quel est un point de reprise vide.
        if (rendu) return rend(`annuler pour rien/${nom}`, nom, i);
      }
      continue;
    }
    if (!st().canUndo) return rend('sans annuler', `${nom} : ${differe(avant, apres)}`, i);
    const niv = st().niveauCourant;
    st().undo();
    if (!memes(avant, contenu()) && !ignorer.has(`annuler/${nom}`)) return rend(`annuler/${nom}`, `${differe(avant, contenu())}`, i);
    st().redo();
    if (!memes(apres, contenu()) && !ignorer.has(`refaire/${nom}`)) return rend(`refaire/${nom}`, `${differe(apres, contenu())}`, i);
    st().allerAuNiveau(niv);
  }
  if (tout) return null;
  // Enregistrer, fermer, rouvrir : le même plan.
  const fin = contenu();
  if (fin.walls.length > 0) {
    const json = JSON.stringify(fin);
    st().commitCurrent();
    const id = st().currentSaveId!;
    useScanStore.setState({ saves: JSON.parse(JSON.stringify(st().saves)) });
    jest.clearAllTimers();
    st().reset();
    st().openSave(id);
    const rouvert = contenu();
    const ecart = CONTENU.filter((k) => JSON.stringify(rouvert[k]) !== JSON.stringify(JSON.parse(json)[k]));
    if (ecart.length && !ignorer.has(`rouvrir/${ecart[0]}`)) {
      return rend(`rouvrir/${ecart[0]}`, ecart.map((k) => premierEcart(JSON.parse(json)[k], rouvert[k], k)).join(' ; '), pas.length);
    }
    const nouveaux = defauts(st()).filter((x) => !dejaLa.has(x.cle + x.dit) && !ignorer.has(x.cle));
    if (nouveaux.length) return rend(nouveaux[0].cle, `rouvert : ${nouveaux[0].dit}`, pas.length);
  }
  return null;
}
const premierEcart = (a: unknown, b: unknown, chemin: string): string => {
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const x = (a as Record<string, unknown>)[k];
      const y = (b as Record<string, unknown>)[k];
      if (JSON.stringify(x) !== JSON.stringify(y)) return premierEcart(x, y, `${chemin}.${k}`);
    }
  }
  return `${chemin} : ${JSON.stringify(a)?.slice(0, 60)} → ${JSON.stringify(b)?.slice(0, 60)}`;
};

/** La suite la plus courte qui montre le même défaut. */
function reduire(plan: string, pas: Pas[], cle: string, ignorer: Set<string>): Pas[] {
  let court = pas;
  const tient = (p: Pas[]) => jouer(plan, p, ignorer)?.cle === cle;
  for (let bouge = true; bouge; ) {
    bouge = false;
    for (let taille = Math.max(1, court.length >> 1); taille >= 1; taille >>= 1) {
      for (let i = 0; i + taille <= court.length; ) {
        const essai = [...court.slice(0, i), ...court.slice(i + taille)];
        if (tient(essai)) {
          court = essai;
          bouge = true;
        } else i += taille;
      }
    }
  }
  return court;
}

const suite = (graine: number, longueur: number): Pas[] => {
  const u = hasard(graine);
  return Array.from({ length: longueur }, () => ({ nom: SAC[Math.floor(u() * SAC.length)], g: Math.floor(u() * 2 ** 31) }));
};

/**
 * Un tracé ouvert de N murs demande N « Annuler » : c'est voulu.
 */
const CONNUS = new Set<string>((process.env.HASARD_IGNORER ?? 'annuler/tracer,refaire/tracer').split(',').filter(Boolean));

const SUITES = Number(process.env.HASARD_SUITES ?? 30);
const LONGUEUR = Number(process.env.HASARD_LONGUEUR ?? 14);
const GRAINE = Number(process.env.HASARD_GRAINE ?? 1);
const CHASSE = !!process.env.HASARD_SUITES;

// Rejouer une suite imprimée, et voir le plan avant et après sa dernière action :
//   HASARD_REJOUER="exemple tirerUnCoin@2144637916" npx jest hasarddesactions -t rejouer
(process.env.HASARD_REJOUER ? it : it.skip)('rejouer', () => {
  const [plan, ...suiteDite] = process.env.HASARD_REJOUER!.split(' ');
  const pas = suiteDite.map((x) => ({ nom: x.split('@')[0], g: Number(x.split('@')[1]) }));
  const r = (n: number) => Math.round(n * 1000) / 1000;
  const vue = () => ({
    niveau: st().niveauCourant,
    murs: st().walls.map((w) => `${w.id} (${r(w.a.x)},${r(w.a.z)})→(${r(w.b.x)},${r(w.b.z)})${w.niveau ? ` n${w.niveau}` : ''}${w.nonSeparateur ? ' nonSep' : ''}`),
    baies: st().openings.map((w) => `${w.id} (${r(w.a.x)},${r(w.a.z)})→(${r(w.b.x)},${r(w.b.z)})${w.niveau ? ` n${w.niveau}` : ''}`),
    pieces: st().rooms.map((x) => `${x.id} ${x.name} [${(x.wallIds ?? []).join(' ')}]`),
    surfaces: roomParts(st().walls, st().rooms).map((p) => `${p.roomId} ${p.surface?.area.toFixed(2)}${p.surface?.exact ? '' : '≈'} ${p.surface?.pts.map((q) => `${r(q.x)},${r(q.z)}`).join(' ')}`),
    meubles: st().objects.map((o) => `${o.id} ${o.modele} (${r(o.transform[12])},${r(o.transform[14])}) ${r(o.width)}×${r(o.depth)} ${o.roomId}`),
    appareils: st().fixtures.map((f) => `${f.id} ${f.kind} ${f.wallId} ${r(f.along)} h${r(f.height)}`),
  });
  // Les appels du magasin, avec leurs vrais arguments.
  const appels: string[] = [];
  jouer(plan, pas.slice(0, -1), new Set(['tout']));
  const avant = vue();
  const dernier = pas[pas.length - 1];
  const espion = new Proxy(st(), {
    get: (o, k: string) => {
      const v = (o as unknown as Record<string, unknown>)[k];
      return typeof v !== 'function' ? v : (...a: unknown[]) => {
        appels.push(`${k}(${JSON.stringify(a).slice(1, -1)})`);
        return (v as (...b: unknown[]) => unknown)(...a);
      };
    },
  });
  horloge += 5000;
  Math.random = hasard(dernier.g ^ 0x5bd1e995);
  ACTIONS[dernier.nom](hasard(dernier.g), espion as ScanState);
  const apres = vue();
  const lignes: string[] = [`=== ${process.env.HASARD_REJOUER}`, ...appels];
  for (const k of Object.keys(avant) as (keyof typeof avant)[]) {
    const a = [avant[k]].flat().map(String);
    const b = [apres[k]].flat().map(String);
    for (const x of a) if (!b.includes(x)) lignes.push(`- ${k} ${x}`);
    for (const x of b) if (!a.includes(x)) lignes.push(`+ ${k} ${x}`);
  }
  if (process.env.HASARD_TOUT) lignes.push(JSON.stringify(avant, null, 1));
  lignes.push(...defauts(st()).map((x) => `! ${x.cle} ${x.dit}`));
  require('fs').writeFileSync(process.env.HASARD_SORTIE!, lignes.join('\n') + '\n');
});

it.each(Object.keys(PLANS))('plan « %s » : aucune suite d’actions ne l’abîme', (plan) => {
  const trouves = new Map<string, { n: number; pas: Pas[]; dit: string; graine: number }>();
  for (let k = 0; k < SUITES; k++) {
    const graine = GRAINE * 100003 + k * 7919;
    const pas = suite(graine, LONGUEUR);
    const d = jouer(plan, pas, CONNUS);
    if (!d) continue;
    const court = trouves.get(d.cle);
    if (court) {
      court.n++;
      if (court.pas.length <= 1 || court.n > 6) continue;
    }
    const r = reduire(plan, pas.slice(0, d.rang + 1), d.cle, CONNUS);
    if (!court || r.length < court.pas.length) {
      const dd = jouer(plan, r, CONNUS)!;
      trouves.set(d.cle, { n: court?.n ?? 1, pas: r, dit: dd.dit, graine });
    }
  }
  const texte = [...trouves].map(([c, t]) => `${t.n}× ${c}\n   ${t.dit}\n   graine ${t.graine} : ${t.pas.map((p) => `${p.nom}@${p.g}`).join(' ')}`).join('\n');
  if (CHASSE && process.env.HASARD_SORTIE) require('fs').appendFileSync(process.env.HASARD_SORTIE, `\n=== ${plan} (${SUITES} suites de ${LONGUEUR})\n${texte}\n`);
  expect(texte).toBe('');
}, 600000);
