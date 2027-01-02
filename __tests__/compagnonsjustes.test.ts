/**
 * CE QUI VA AVEC UN MEUBLE RESTE DU BON CÔTÉ — paroi, rideau et tapis de bain, tête de
 * lit, crédence. Refus du superviseur « fonction » (01/01/2027) : une douche garnie,
 * tirée de quarante points, sautait dans l'angle opposé, son ouverture au mur, devant
 * la porte. Des cas nommés d'abord, puis les mêmes gestes au hasard, graine écrite.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));
import type { ObjectData } from 'react-native-room-scan';
import { appartementExemple } from '../src/data/exemple';
import { CATALOGUE, catalogItem, famillesDuMeuble } from '../src/geometry/catalogue';
import { estUnBain, sesCompagnons, sonBain } from '../src/geometry/compagnons';
import { roomParts, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { meublePose, pieceAMeubler } from '../src/geometry/pieceAMeubler';
import { jugerSurPlace } from '../src/geometry/poseMeubles';
import { matchItem, rangerLaRecherche } from '../src/screens/result/FurnitureSheet';
import { finirLeGeste } from '../src/store/geste';
import { phraseDejaLa, phraseDuRetrait } from '../src/store/libelleDuGeste';
import { mursDAccroche, tableeAuDoigt, useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';

const st = () => useScanStore.getState();
const la = (id: string) => st().objects.find((o) => o.id === id)!;
let heure = 1e12;
const geste = () => {
  finirLeGeste();
  useAstuce.setState({ courante: null, file: [] });
  jest.spyOn(Date, 'now').mockReturnValue((heure += 5000));
};
/** Ce que l'écran a dit depuis le geste. */
const dit = async () => {
  await Promise.resolve();
  const { courante, file } = useAstuce.getState();
  return [courante, ...file].map((a) => a?.texte ?? '').join(' ');
};
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as unknown as WallSeg;
const porte = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'door', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.04, yCenter: 1.02 }) as unknown as WallSeg;
/** Une salle d'eau de L × P, et une chambre derrière la cloison de droite. */
const logement = (L: number, P: number, ou: 'bas' | 'cloison' = 'bas') => {
  st().reset();
  const walls = [mur('n', 0, 0, L, 0), mur('c', L, 0, L, P), mur('s', L, P, 0, P), mur('w', 0, P, 0, 0), mur('n2', L, 0, L + 4, 0), mur('e2', L + 4, 0, L + 4, P), mur('s2', L + 4, P, L, P)];
  const openings = [ou === 'bas' ? porte('p', L - 0.15, P, L - 0.9, P) : porte('p', L, P - 0.15, L, P - 0.9), porte('p2', L + 2, P, L + 2.8, P)];
  useScanStore.setState({ walls, openings, objects: [], rooms: [{ id: 'eau', name: 'Salle d’eau', floor: null, wallIds: ['n', 'c', 's', 'w'] }, { id: 'ch', name: 'Chambre', floor: null, wallIds: ['c', 'n2', 'e2', 's2'] }] as never, screen: 'result' } as never);
  return { x: L / 2, z: P / 2 };
};
const poser = (cle: string, c: Pt, appui = true) => {
  geste();
  const id = st().addObject(catalogItem(cle)!, c.x, c.z, appui);
  return id ? la(id) : null;
};
/** Le doigt tire, puis lâche : comme la poignée du plan, accroche au mur comprise. */
const tirer = (id: string, x: number, z: number) => {
  geste();
  const o = la(id);
  const accrocher = mursDAccroche(st(), id);
  // Lu sur le même état que le lâcher.
  const suite = tableeAuDoigt(st(), id);
  let tenu: ReturnType<NonNullable<typeof accrocher>> = null;
  for (let k = 1; k <= 8; k++) tenu = accrocher?.(o.transform[12] + ((x - o.transform[12]) * k) / 8, o.transform[14] + ((z - o.transform[14]) * k) / 8, tenu) ?? null;
  st().setObjectCenter(id, x, z, true, tenu?.yaw);
  st().rangerMeuble(id, x, z, undefined, false, suite?.tablee?.chaises.map((c) => c.id));
  // Sous le doigt, ce que le lâcher écrit.
  for (const o of suite?.suivre(la(id)) ?? []) expect([o.modele, pose(o)]).toEqual([o.modele, pose(la(o.id))]);
};
const pose = (o: ObjectData) => [...o.transform.slice(0, 15), o.width, o.depth, o.height].map((v) => Math.round(v * 1e4) / 1e4 + 0);
const cap = (o: ObjectData) => Math.round((Math.atan2(o.transform[2], o.transform[0]) * 180) / Math.PI);
const coins = (o: ObjectData): Pt[] =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => {
    const [x, z] = [(i * o.width) / 2, (k * o.depth) / 2];
    return { x: o.transform[12] + x * o.transform[0] - z * o.transform[2], z: o.transform[14] + x * o.transform[2] + z * o.transform[0] };
  });
/** Ce point, au-delà des murs de la pièce : de combien (m) ? Mesuré sans le moteur de l'app. */
const dehors = (p: Pt, contour: Pt[]) => {
  let [dedans, pres] = [false, Infinity];
  contour.forEach((a, i) => {
    const b = contour[(i + 1) % contour.length];
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) dedans = !dedans;
    const [ex, ez] = [b.x - a.x, b.z - a.z];
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.z - a.z) * ez) / (ex * ex + ez * ez || 1)));
    pres = Math.min(pres, Math.hypot(p.x - a.x - ex * t, p.z - a.z - ez * t));
  });
  return dedans ? 0 : pres;
};
/** Ce qui cloche pour ce compagnon : dans un mur, devant une porte. */
const cloche = (o: ObjectData): string[] => {
  const { walls, rooms, openings } = st();
  const part = roomParts(walls, rooms).find((p) => p.roomId === o.roomId);
  if (!part?.surface) return ['sans pièce'];
  const contour = part.surface.nu ?? part.surface.pts;
  const salle = pieceAMeubler({ walls, openings, rooms } as never, part, [], 0)!;
  const debout = { ...meublePose(o, 0), cle: undefined, category: undefined, ...(o.modele === 'tapisBain' ? { haut: 0.1 } : {}) };
  return [
    ...(coins(o).some((p) => dehors(p, contour) > 0.03) ? ['mur'] : []),
    // Un tapis sous un meuble ne se voit plus. Le rideau et la paroi, eux, passent au-dessus.
    ...(o.modele === 'tapisBain' && jugerSurPlace({ ...salle, fenetres: [], meubles: st().objects.filter((x) => x.id !== o.id && x.roomId === o.roomId && !SUITE.includes(x.modele ?? '') && !estUnBain(x)).map((x) => meublePose(x, 0)) }, debout).some((d) => d.sorte === 'chevauche' && d.grave) ? ['sous un meuble'] : []),
    ...(jugerSurPlace({ ...salle, fenetres: [] }, debout).some((d) => d.sorte === 'porte') ? ['porte'] : []),
  ];
};
const BAINS = ['douche', 'doucheItalienne', 'doucheAngle', 'baignoire', 'baignoireDouche', 'baignoireIlot', 'baignoireAngle'];
const SUITE = ['paroiDouche', 'rideauDouche', 'tapisBain'];

describe('la salle d’eau de l’exemple', () => {
  const ouvrir = (garni: string[]) => {
    st().reset();
    useScanStore.setState({ ...(appartementExemple() as object), niveauCourant: 0, screen: 'result' } as never);
    const salle = st().rooms.find((r) => /eau/i.test(r.name ?? ''))!;
    const c = roomParts(st().walls, st().rooms).find((p) => p.roomId === salle.id)!.labelAt;
    const siens = garni.map((k) => poser(k, c)!);
    return { douche: st().objects.find((o) => o.modele === 'douche')!, siens };
  };
  it.each([[['paroiDouche', 'tapisBain']], [['paroiDouche']], [['rideauDouche']], [['tapisBain']], [SUITE]])('garnie de %j, la douche tirée se pose comme nue, et ils la suivent', (garni) => {
    for (const [dx, dz] of [[-1.13, 0], [-0.56, 0], [-2.2, 0], [-1, 1], [0, 0.6], [-2, 1.4]]) {
      const nue = ouvrir([]).douche;
      tirer(nue.id, nue.transform[12] + dx, nue.transform[14] + dz);
      const voulu = pose(la(nue.id));
      const { douche, siens } = ouvrir(garni);
      const avant = st().objects;
      tirer(douche.id, douche.transform[12] + dx, douche.transform[14] + dz);
      expect([dx, dz, pose(la(douche.id))]).toEqual([dx, dz, voulu]);
      for (const o of siens) {
        // Poussée contre le lave-linge, la douche ne laisse plus de place au tapis : il passe dessous, et c'est dit.
        expect([dx, dz, o.modele, cloche(la(o.id)).filter((d) => d !== 'sous un meuble')]).toEqual([dx, dz, o.modele, []]);
        expect([dx, dz, o.modele, sonBain(la(o.id), st().objects)?.id]).toEqual([dx, dz, o.modele, douche.id]);
      }
      geste();
      st().undo();
      expect(st().objects).toEqual(avant);
    }
  });
  it('le rideau pend au-dessus du tapis, qui reste devant ; changée en baignoire, il ne va pas sous le WC', () => {
    const { douche, siens } = ouvrir(['rideauDouche', 'tapisBain']);
    const devant = (o: ObjectData, p: ObjectData) => Math.round(((o.transform[12] - p.transform[12]) * p.transform[2] - (o.transform[14] - p.transform[14]) * p.transform[0]) * 100) / 100;
    expect(devant(la(siens[1].id), douche)).toBeGreaterThan(0.6);
    st().remplacerMeuble(douche.id, catalogItem('baignoire')!);
    expect(devant(la(siens[1].id), la(douche.id))).toBeGreaterThan(0.5);
  });
  it('la place revenue, le tapis revient devant', () => {
    const { douche, siens: [tapis] } = ouvrir(['tapisBain']);
    const devant = pose(tapis);
    tirer(douche.id, douche.transform[12] - 1.13, douche.transform[14]);
    expect(cap(la(tapis.id)) - cap(la(douche.id))).not.toBe(0);
    geste();
    st().setObjectYaw(douche.id, Math.atan2(douche.transform[2], douche.transform[0]));
    tirer(douche.id, douche.transform[12], douche.transform[14]);
    expect(pose(la(douche.id))).toEqual(pose(douche));
    expect(pose(la(tapis.id))).toEqual(devant);
  });
});

describe('lâché dessus comme touché au catalogue', () => {
  it.each(BAINS)('%s', (bain) => {
    for (const [L, P] of [[2.2, 2], [1.86, 2.4], [4, 3.4]]) for (const cle of SUITE) {
      const c = logement(L, P);
      const p = poser(bain, c);
      if (!p) continue;
      const base = st().objects;
      const id = poser(cle, c)?.id;
      const appui = id ? pose(la(id)) : null;
      const aLui = id && sonBain(la(id), st().objects)?.id === p.id;
      for (const [x, z] of [[0, 0], [0.5, 0.2], [-0.5, -0.3]]) {
        useScanStore.setState({ objects: base });
        const g = poser(cle, { x: p.transform[12] + x * p.width * 0.8 * p.transform[0] - z * p.depth * 0.8 * p.transform[2], z: p.transform[14] + x * p.width * 0.8 * p.transform[2] + z * p.depth * 0.8 * p.transform[0] }, false);
        expect([bain, L, cle, g && pose(g)]).toEqual([bain, L, cle, appui]);
      }
      if (aLui && cle !== 'tapisBain') expect([bain, L, cle, cloche(la(st().objects.at(-1)!.id))]).toEqual([bain, L, cle, []]);
    }
  });
  it('deux douches : celle qu’on vise, à sa largeur', () => {
    const c = logement(4, 3.4);
    const a = poser('douche', c)!;
    const b = poser('doucheItalienne', c)!;
    for (const p of [a, b]) {
      const r = poser('rideauDouche', { x: p.transform[12], z: p.transform[14] }, false)!;
      expect(sonBain(r, st().objects)?.id).toBe(p.id);
      expect(r.width).toBeCloseTo(p.width, 3);
    }
  });
  it('la tête de lit et la crédence habillent, lâchées dessus aussi ; une deuxième ne change rien, et c’est dit', () => {
    const c = logement(4, 3.4);
    const lit = poser('lit140', c)!;
    const g = poser('teteLit', { x: lit.transform[12], z: lit.transform[14] }, false)!;
    expect(g.id).toBe(lit.id);
    expect(g.attributes?.some((a) => /^Tete:/.test(a))).toBe(true);
    const avant = st().objects;
    expect(poser('teteLit', c)!.id).toBe(lit.id);
    expect(st().objects).toBe(avant);
    expect(phraseDejaLa('teteLit')).toBe('Ce lit a déjà une tête de lit.');
    const evier = poser('evier', c)!;
    expect(poser('credence', { x: evier.transform[12], z: evier.transform[14] }, false)!.id).toBe(evier.id);
    geste();
    st().reglerMeuble(evier.id, 'Credence', 'sans');
    // « Sans », puis choisie au catalogue : elle revient.
    expect(poser('credence', c)!.attributes).toContain('Credence:carreaux');
  });
});

describe('remplacer, retirer', () => {
  it.each(BAINS.flatMap((a) => BAINS.filter((b) => b !== a).map((b) => [a, b] as const)))('%s devient %s : ils s’adaptent', (a, b) => {
    const c = logement(4, 3.4);
    const p = poser(a, c)!;
    const siens = SUITE.map((k) => poser(k, c)!).filter((o) => sonBain(o, st().objects)?.id === p.id);
    expect(siens.length).toBeGreaterThan(1);
    const avant = st().objects;
    geste();
    st().remplacerMeuble(p.id, catalogItem(b)!);
    const q = la(p.id);
    for (const o of siens.map((x) => la(x.id))) {
      expect([o.modele, sonBain(o, [q])?.id, cloche(o)]).toEqual([o.modele, p.id, []]);
      if (o.modele === 'tapisBain') continue;
      // À sa largeur, du sol ou du bord.
      expect(o.width).toBeLessThanOrEqual(Math.max(q.width, q.depth) + 0.001);
      const bas = o.transform[13] - o.height / 2;
      expect([o.modele, Math.round(bas * 100)]).toEqual([o.modele, o.modele === 'paroiDouche' && q.height < 0.9 ? Math.round(q.height * 100) : 0]);
      expect(bas + o.height).toBeLessThan(2.1);
    }
    st().undo();
    expect(st().objects).toEqual(avant);
  });
  it('la douche retirée emmène les siens, le mot les nomme, un « Annuler » rend tout', async () => {
    const c = logement(4, 3.4);
    const p = poser('douche', c)!;
    poser('rideauDouche', c);
    poser('tapisBain', c);
    const avant = st().objects;
    expect(phraseDuRetrait([p], { tous: avant, sol: 0, rooms: st().rooms })).toBe('Douche retirée, avec le rideau de douche et le tapis de bain.');
    for (const retirer of [() => st().removeObject(p.id), () => st().retirerLesMeubles([p.id]), () => st().remplacerMeuble(p.id, catalogItem('ll')!)]) {
      geste();
      retirer();
      expect(st().objects.filter((o) => SUITE.includes(o.modele ?? ''))).toEqual([]);
      if (st().objects.length > 0) expect(await dit()).toBe('Le rideau de douche et le tapis de bain retirés aussi.');
      st().undo();
      expect(st().objects).toEqual(avant);
    }
  });
  it('une baignoire posée par-dessus le tapis d’une autre ne le lui prend pas', () => {
    const c = logement(4, 3.4);
    const p = poser('douche', c)!;
    const tapis = poser('tapisBain', c)!;
    const t = pose(tapis);
    const autre = poser('baignoire', { x: tapis.transform[12], z: tapis.transform[14] }, false)!;
    expect(pose(la(tapis.id))).toEqual(t);
    tirer(autre.id, tapis.transform[12], tapis.transform[14]);
    expect(pose(la(tapis.id))).toEqual(t);
    expect(sesCompagnons(la(p.id), st().objects).map((o) => o.id)).toEqual([tapis.id]);
  });
});

describe('la tête de lit garde sa hauteur', () => {
  const regler = (id: string, cle: string, v: string) => { geste(); st().reglerMeuble(id, cle, v); };
  it.each([['lit140', 1.15], ['lit90', 1.3], ['lit160', 1.02]])('%s, tête à %d m : tous les couchages, tous les styles, tous les lits', (cle, h) => {
    const c = logement(4, 3.4);
    const lit = poser(cle, c)!;
    poser('teteLit', c);
    expect(la(lit.id).height).toBeCloseTo(1.15, 3);
    if (h !== 1.15) { geste(); st().setObjectHeight(lit.id, h); }
    for (const m of ['lit90', 'lit120', 'lit180', 'lit140', 'lit160']) {
      regler(lit.id, 'Modele', m);
      expect([m, la(lit.id).modele, Math.round(la(lit.id).height * 1000)]).toEqual([m, m, h * 1000]);
    }
    for (const s of ['lattes', 'cannage', 'capitonnee']) {
      regler(lit.id, 'Tete', s);
      expect([s, Math.round(la(lit.id).height * 1000)]).toEqual([s, h * 1000]);
    }
    for (const b of ['litCoffre', 'litBaldaquin', 'litPlateforme', 'lit90']) {
      const avant = st().objects;
      geste();
      st().remplacerMeuble(lit.id, catalogItem(b)!);
      const o = la(lit.id);
      expect([b, o.attributes?.includes('Tete:capitonnee')]).toEqual([b, true]);
      expect(o.transform[13] - o.height / 2).toBeCloseTo(0, 3);
      if (b !== 'litBaldaquin' ) expect([b, o.height]).toEqual([b, expect.closeTo(b === 'litCoffre' ? h : o.height, 3)]);
      st().undo();
      expect(st().objects).toEqual(avant);
    }
    // « D'origine » rend la hauteur du lit d'aujourd'hui.
    regler(lit.id, 'Modele', 'lit90');
    regler(lit.id, 'Tete', 'origine');
    expect(la(lit.id).height).toBeCloseTo(0.9, 3);
  });
  it('un lit relevé remplacé la garde aussi ; un canapé à sa place, non', () => {
    const c = logement(4, 3.4);
    const lit = poser('lit140', c)!;
    useScanStore.setState({ objects: [{ ...lit, modele: undefined, height: 0.55, transform: lit.transform.map((v, i) => (i === 13 ? 0.275 : v)) }] });
    poser('teteLit', c);
    geste();
    st().remplacerMeuble(lit.id, catalogItem('lit160')!);
    expect(la(lit.id).height).toBeCloseTo(1.15, 3);
    expect(la(lit.id).attributes?.some((a) => /^Tete:/.test(a))).toBe(true);
    geste();
    st().remplacerMeuble(lit.id, catalogItem('canape3')!);
    expect(la(lit.id).attributes?.some((a) => /^(Tete|HautDOrigine):/.test(a)) ?? false).toBe(false);
  });
  it('les frères : une cote changée à la main, l’écart des planches', () => {
    const c = logement(4, 3.4);
    const canape = poser('canape2', c)!;
    geste();
    st().setObjectHeight(canape.id, 0.7);
    regler(canape.id, 'Modele', 'canape3');
    expect([la(canape.id).width, la(canape.id).height]).toEqual([2.28, 0.7]);
    const lit = poser('litBois', c)!;
    geste();
    st().resizeObject(lit.id, lit.width, 2.3);
    regler(lit.id, 'Taille', '140');
    expect(la(lit.id).depth).toBeCloseTo(2.3, 3);
    const e = poser('etagereEquerres', c)!;
    geste();
    st().reglerMeuble(e.id, 'Ecart', 36);
    const haut = la(e.id).height;
    const n = Number(la(e.id).attributes?.find((a) => /^Tablettes:/.test(a))?.slice(10) ?? 2);
    for (const k of [1, n]) { geste(); st().reglerMeuble(e.id, 'Tablettes', k); }
    expect(la(e.id).height).toBeCloseTo(haut, 2);
  });
});

it('la recherche : la fenêtre avant la douche, la vaisselle avant le lave-vaisselle', () => {
  const trouve = (q: string) =>
    rangerLaRecherche(CATALOGUE.map((famille) => ({ famille, trouves: famille.items.filter((i) => matchItem(i, q, famillesDuMeuble(i.key).join(' '))) })).filter((r) => r.trouves.length), q).flatMap((r) => r.trouves.map((i) => i.key));
  for (const [q, premier] of [['rideau', 'rideaux'], ['rideaux', 'rideaux'], ['rideau de douche', 'rideauDouche'], ['rideau douche', 'rideauDouche'], ['tapis', 'tapis'], ['tapis de bain', 'tapisBain'], ['tete', 'teteLit'], ['paroi', 'paroiDouche'], ['assiettes', 'vaisselle'], ['assiette', 'vaisselle'], ['vaisselle', 'vaisselle']]) expect([q, trouve(q)[0]]).toEqual([q, premier]);
  expect(trouve('rideau')).toContain('rideauDouche');
});

/*
  LES MÊMES GESTES, AU HASARD. La graine est écrite : une panne se rejoue. À chaque
  geste : le bain se pose comme nu, les siens le touchent toujours, hors des murs et
  des portes ou l'écran le dit, et un seul « Annuler » rend tout.
*/
const hasard = (graine: number) => () => {
  graine = (graine + 0x6d2b79f5) | 0;
  let t = Math.imul(graine ^ (graine >>> 15), 1 | graine);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const GRAINES = Number(process.env.GRAINES ?? 250);
const DEPUIS = Number(process.env.DEPUIS ?? 1);
it('au hasard', async () => {
  let gestes = 0;
  const compte: Record<string, number> = {};
  const defauts: string[] = [];
  for (let g = DEPUIS; g < DEPUIS + GRAINES; g++) {
    const h = hasard(g);
    const un = <T,>(l: readonly T[]): T => l[Math.floor(h() * l.length)];
    const [L, P] = un([[1.9, 2.1], [2.2, 2], [1.82, 2.6], [2.6, 2.4], [4, 3.4]]);
    const c = logement(L, P, un(['bas', 'cloison']));
    const pris = poser(un(BAINS), un([c, c, { x: 0.5, z: 0.5 }, { x: L - 0.6, z: 0.6 }]), h() < 0.7);
    if (!pris) continue;
    let bain = pris;
    if (h() < 0.4) poser(un(['wc', 'lavabo', 'meubleVasque', 'll']), c);
    for (const k of SUITE.filter(() => h() < 0.75)) poser(k, h() < 0.5 ? c : { x: la(bain.id).transform[12], z: la(bain.id).transform[14] }, h() < 0.5);
    for (let k = 0; k < 9; k++) {
      const p = la(bain.id);
      if (!p || !estUnBain(p)) break;
      // Un nom neuf : le quart de tour retient d'où ce meuble était parti, et il y revient.
      const nom = `bain${gestes}`;
      useScanStore.setState({ objects: st().objects.map((o) => (o.id === p.id ? { ...o, id: nom } : o)) });
      bain = la(nom);
      const avant = st().objects;
      const avantTout = { walls: st().walls, openings: st().openings };
      const siens = sesCompagnons(bain, avant);
      const ids = siens.map((o) => o.id);
      const q = { x: p.transform[12], z: p.transform[14] };
      const quoi = un(['tirer', 'tirer', 'tirer', 'fleche', 'groupe', 'bloc', 'tourner', 'tourner', 'cap', 'taille', 'bord', 'hauteur', 'remplacer', 'dupliquer', 'mur', 'mur', 'chambre', 'retirer', 'rouvrir']);
      const [a, b] = [h(), h()];
      const gesteDe = (id: string): Record<string, () => void> => ({
        tirer: () => void tirer(id, q.x + (a - 0.5) * 3, q.z + (b - 0.5) * 3),
        fleche: () => st().setObjectCenter(id, q.x + (a < 0.5 ? 0.05 : -0.05), q.z),
        groupe: () => st().deplacerMeubles([id], (a - 0.5) * 2, (b - 0.5) * 2, { ranger: true }),
        bloc: () => st().deplacerMeubles([id, ...ids], (a - 0.5) * 2, (b - 0.5) * 2, { ranger: true }),
        tourner: () => st().rotateObject(id, a < 0.5 ? 1 : -1),
        cap: () => st().setObjectYaw(id, a * 6.28),
        taille: () => st().resizeObject(id, 0.7 + a * 1.1, 0.7 + b * 0.5),
        bord: () => void st().resizeObjectSide(id, a < 0.5 ? 'largeur+' : 'profondeur-', (b - 0.4) * 0.6),
        hauteur: () => st().setObjectHeight(id, p.height + (a - 0.5) * 0.1),
        remplacer: () => st().remplacerMeuble(id, catalogItem(BAINS[Math.floor(a * BAINS.length)])!),
        dupliquer: () => void st().dupliquerMeuble(id),
        mur: () => { const w = ['n', 'c', 's', 'w'][Math.floor(a * 4)]; const d = (b - 0.5) * 0.8; st().moveWall(w, w === 'c' || w === 'w' ? d : 0, w === 'n' || w === 's' ? d : 0); },
        chambre: () => void tirer(id, L + 0.8 + a * 2.4, 0.6 + b * (P - 1.2)),
        retirer: () => st().removeObject(id),
        rouvrir: () => useScanStore.setState({ objects: JSON.parse(JSON.stringify(avant)) }),
      });
      let texte = '';
      const dire = (quoiDonc: string) => (process.env.DIRE === '2' && console.log(g, k, quoiDonc, a, b, JSON.stringify(avant.map((o) => [o.modele, pose(o)])), '\n', JSON.stringify(st().objects.map((o) => [o.modele, pose(o)])), texte), defauts).push(`graine ${g} geste ${k} ${quoi} (${L}×${P}, ${p.modele}, ${siens.map((o) => o.modele)}) : ${quoiDonc}`);
      const etat = { ...avantTout, objects: avant };
      const seul = /^(tirer|fleche|groupe|tourner|cap|taille|bord|hauteur|remplacer|chambre)$/.test(quoi);
      // Nu d'abord : les mêmes murs, les mêmes voisins, sans les siens.
      let nu: number[] | null = null;
      // La copie a les siens (vote 90) : les nôtres ôtés, le rideau de l'autre reprend sa place, et la pièce n'est plus la même.
      const unSeulGarni = avant.every((o) => !SUITE.includes(o.modele ?? '') || ids.includes(o.id));
      if (seul && ids.length > 0 && unSeulGarni) {
        // Sous un autre nom : le quart de tour retient d'où il est parti.
        useScanStore.setState({ objects: avant.filter((o) => !ids.includes(o.id)).map((o) => (o.id === nom ? { ...o, id: 'nu' + gestes } : o)) });
        geste();
        gesteDe('nu' + gestes)[quoi]();
        nu = pose(la('nu' + gestes));
        useScanStore.setState(etat);
      }
      geste();
      gesteDe(bain.id)[quoi]();
      gestes++;
      compte[quoi] = (compte[quoi] ?? 0) + 1;
      texte = await dit();
      const ici = la(bain.id);
      if (nu && JSON.stringify(nu) !== JSON.stringify(pose(ici))) dire(`nu ${nu.slice(12)} garni ${pose(ici).slice(12)}`);
      if (quoi === 'retirer') {
        if (st().objects.some((o) => ids.includes(o.id))) dire('il en reste');
      } else for (const id of ids) {
        const o = la(id);
        if (!o) { dire(`${id} perdu`); continue; }
        if (!sonBain(o, [ici])) dire(`${o.modele} ne touche plus`);
        const mal = seul || quoi === 'mur' ? cloche(o) : [];
        // Déjà dit : rien n'a bougé depuis.
        const memes = JSON.stringify(pose(ici)) === JSON.stringify(pose(bain)) && quoi !== 'mur';
        if (mal.length > 0 && !memes && !/Plus la place pour/.test(texte)) dire(`${o.modele} ${mal}, et rien n’est dit`);
        if (mal.includes('mur')) compte['dans un mur, dit'] = (compte['dans un mur, dit'] ?? 0) + 1;
      }
      if (quoi === 'rouvrir') continue;
      const apres = st().objects;
      const change = JSON.stringify(apres.map(pose)) !== JSON.stringify(avant.map(pose));
      if (change && (quoi === 'retirer' || h() < 0.5)) {
        geste();
        st().undo();
        if (JSON.stringify(st().objects) !== JSON.stringify(avant) || JSON.stringify(st().walls) !== JSON.stringify(avantTout.walls)) { dire('un « Annuler » ne rend pas tout'); break; }
      }
    }
  }
  if (process.env.DIRE) console.log(gestes, JSON.stringify(compte), `${defauts.length} défauts`);
  expect(defauts.slice(0, 12)).toEqual([]);
  expect(gestes).toBeGreaterThan(GRAINES * 4);
});
