/**
 * CE QU'ON COPIE VIENT AVEC CE QUI VA AVEC LUI (vote 90) — la douche ou la baignoire avec
 * sa paroi, son rideau et son tapis ; le lit avec sa tête et ses chevets ; le plan de
 * cuisine avec sa crédence. Comme une table et ses chaises : chacun tient à SA copie,
 * ce qui n'a pas la place ne se pose pas et un mot le dit, un seul « Annuler ».
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));
import type { ObjectData } from 'react-native-room-scan';
import { catalogItem } from '../src/geometry/catalogue';
import { estUnBain, sesCompagnons, sonBain } from '../src/geometry/compagnons';
import { roomParts, type WallSeg } from '../src/geometry/floorplan';
import { seGenent } from '../src/geometry/niche';
import { meublePose, pieceAMeubler } from '../src/geometry/pieceAMeubler';
import { jugerSurPlace } from '../src/geometry/poseMeubles';
import { finirLeGeste } from '../src/store/geste';
import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';

const st = () => useScanStore.getState();
const la = (id: string) => st().objects.find((o) => o.id === id)!;
let heure = 1e12;
const geste = () => {
  finirLeGeste();
  useAstuce.setState({ courante: null, file: [] });
  jest.spyOn(Date, 'now').mockReturnValue((heure += 5000));
};
const dit = async () => {
  await Promise.resolve();
  const { courante, file } = useAstuce.getState();
  return [courante, ...file].map((a) => a?.texte ?? '').join(' ');
};
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25 }) as unknown as WallSeg;
const porte = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'door', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.04, yCenter: 1.02 }) as unknown as WallSeg;
/** Une pièce de L × P, sa porte dans un coin du bas. */
const piece = (L: number, P: number, objects: ObjectData[] = []) => {
  st().reset();
  useScanStore.setState({
    walls: [mur('n', 0, 0, L, 0), mur('e', L, 0, L, P), mur('s', L, P, 0, P), mur('w', 0, P, 0, 0)],
    openings: [porte('p', L - 0.15, P, L - 0.9, P)], objects, rooms: [{ id: 'r1', name: 'Pièce', floor: null, wallIds: ['n', 'e', 's', 'w'] }], screen: 'result',
  } as never);
  geste();
};
/** `cap` en degrés. Le dos est en +z local : à 180, contre le mur du haut. */
function meuble(id: string, modele: string, x: number, z: number, { cap = 0, bas, ...plus }: { cap?: number; bas?: number } & Partial<ObjectData> = {}): ObjectData {
  const m = catalogItem(modele)!;
  const [c, s] = [Math.cos((cap * Math.PI) / 180), Math.sin((cap * Math.PI) / 180)].map((v) => Math.round(v * 1e9) / 1e9);
  return {
    id, category: m.category, modele, roomId: 'r1', width: m.w, depth: m.d, height: m.h,
    transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, (bas ?? m.base ?? 0) + (plus.height ?? m.h) / 2, z, 1], ...plus,
  } as ObjectData;
}
const choisir = (cle: string, x: number, z: number) => { geste(); const id = st().addObject(catalogItem(cle)!, x, z, true); return id ? la(id) : null; };
const noms = (l: readonly ObjectData[]) => l.map((o) => o.modele).sort();
/** Le nu du mur relevé, à un millimètre. */
const NU = 0.001;
const SUITE = ['paroiDouche', 'rideauDouche', 'tapisBain'];
const auSol = (o: ObjectData) => o.modele === 'tapisBain';

/** Ce qui cloche dans ce que la copie a ajouté, jugé sans la règle de copie. */
const fautes = (avant: readonly ObjectData[]): string[] => {
  const dites: string[] = [];
  for (const a of avant) if (JSON.stringify(la(a.id)) !== JSON.stringify(a)) dites.push(`${a.modele} d'origine a bougé`);
  const { walls, rooms, openings, objects } = st();
  const neufs = objects.filter((o) => !avant.some((a) => a.id === o.id));
  const part = roomParts(walls, rooms)[0];
  for (const o of neufs) {
    const autres = objects.filter((x) => x.id !== o.id && !SUITE.includes(x.modele ?? '') && !(SUITE.includes(o.modele ?? '') && sonBain(o, [x])));
    if (!SUITE.includes(o.modele ?? '') || auSol(o)) for (const x of autres) if (!(x.modele === 'credence' || o.modele === 'credence') && seGenent(auSol(o) ? { ...o, height: 0.1, transform: o.transform.map((v, i) => (i === 13 ? v - o.height / 2 + 0.05 : v)) } : o, x)) dites.push(`${o.modele} dans ${x.modele}`);
    const salle = pieceAMeubler({ walls, openings, rooms } as never, part, [], 0)!;
    // À un centimètre près : la crédence touche son mur.
    const debout = { ...meublePose({ ...o, width: o.width - 0.02, depth: o.depth - 0.01 }, 0), cle: undefined, category: undefined };
    for (const d of jugerSurPlace({ ...salle, fenetres: [] }, debout)) // Nue, une douche se copiait déjà devant une porte : le plan le signale. Ce qui va avec elle, non.
    if (d.grave && (d.sorte === 'mur' || (d.sorte === 'porte' && !estUnBain(o)))) dites.push(`${o.modele} ${d.sorte}`);
  }
  return dites;
};
/** « Dupliquer », les règles, puis « Annuler » d'un seul appui et « Rétablir ». */
const copier = async (faire: () => string | string[] | null) => {
  geste();
  const avant = st().objects;
  const rendu = faire();
  const mot = await dit();
  const neufs = st().objects.filter((o) => !avant.some((a) => a.id === o.id));
  const mal = fautes(avant);
  const apres = st().objects;
  if (neufs.length > 0) {
    geste();
    st().undo();
    expect(st().objects).toEqual(avant);
    st().redo();
    expect(st().objects).toEqual(apres);
  }
  return { avant, neufs, mot, mal, chef: typeof rendu === 'string' ? la(rendu) : null };
};

describe('une douche, une baignoire', () => {
  const BAINS = ['douche', 'doucheItalienne', 'doucheAngle', 'baignoire', 'baignoireDouche', 'baignoireIlot', 'baignoireAngle'];
  const GARNITURES = [['tapisBain'], ['paroiDouche'], ['rideauDouche'], ['paroiDouche', 'tapisBain'], SUITE];
  it.each(BAINS)('%s, chaque garniture, chaque taille de pièce : chacun tient à sa copie, ou un mot le dit', async (bain) => {
    const compte = { avec: 0, dit: 0, aucune: 0 };
    for (const [L, P] of [[6, 5], [4.2, 3.4], [3, 2.6], [2.4, 2.2]]) for (const garni of GARNITURES) {
      piece(L, P);
      const p = choisir(bain, L / 2, P / 2);
      if (!p) continue;
      const siens = garni.map((k) => choisir(k, L / 2, P / 2)).filter((o): o is ObjectData => !!o && sonBain(o, st().objects)?.id === p.id);
      const { avant, neufs, mot, mal, chef } = await copier(() => st().dupliquerMeuble(p.id));
      const cas = [bain, L, garni.join('+')];
      expect([...cas, mal]).toEqual([...cas, []]);
      if (!chef) { compte.aucune++; expect([...cas, neufs.length]).toEqual([...cas, 0]); continue; }
      const eux = neufs.filter((o) => o.id !== chef.id);
      // Par la géométrie seule : rouvert demain, chacun est encore au même bain.
      for (const o of eux) expect([...cas, o.modele, sonBain(o, st().objects)?.id]).toEqual([...cas, o.modele, chef.id]);
      expect([...cas, noms(sesCompagnons(la(p.id), st().objects))]).toEqual([...cas, noms(siens)]);
      const manque = siens.filter((o) => !eux.some((x) => x.modele === o.modele));
      if (manque.length > 0) { compte.dit++; expect([...cas, mot]).toEqual([...cas, expect.stringMatching(/^Pas la place pour .* : copie faite sans\.$/)]); }
      else { compte.avec++; expect([...cas, mot]).toEqual([...cas, '']); }
      expect(avant.filter(estUnBain)).toHaveLength(1);
    }
    if (process.env.DIRE) console.log(bain, JSON.stringify(compte));
    expect(compte.avec).toBeGreaterThanOrEqual(8);
  });
  it('« Choisir plusieurs » : la douche seule choisie, ou avec son tapis : chacun une seule fois', async () => {
    for (const avecTapis of [false, true]) {
      piece(6, 5);
      const p = choisir('douche', 3, 2.5)!;
      const tapis = choisir('tapisBain', 3, 2.5)!;
      const wc = choisir('wc', 3, 2.5)!;
      const { neufs, mal } = await copier(() => st().dupliquerMeubles([p.id, wc.id, ...(avecTapis ? [tapis.id] : [])]));
      expect([avecTapis, noms(neufs), mal]).toEqual([avecTapis, ['douche', 'tapisBain', 'wc'], []]);
      expect(sonBain(neufs.find((o) => o.modele === 'tapisBain')!, st().objects)?.id).toBe(neufs.find((o) => o.modele === 'douche')!.id);
    }
  });
  it('le tapis seul se copie seul', async () => {
    piece(6, 5);
    choisir('douche', 3, 2.5);
    const tapis = choisir('tapisBain', 3, 2.5)!;
    expect(noms((await copier(() => st().dupliquerMeuble(tapis.id))).neufs)).toEqual(['tapisBain']);
  });
});

describe('un lit', () => {
  const LITS = ['lit90', 'lit140', 'lit160', 'lit180', 'litBaldaquin', 'litEnfant', 'litGigogne'];
  /** Dos au mur du haut, un chevet de chaque côté, une tête contre le mur. */
  const chambre = (lit: string, x: number, gauche: boolean, droite: boolean, tete = false, plus: object = {}) => {
    const m = catalogItem(lit)!;
    const c = catalogItem('chevet')!;
    const t = catalogItem('teteLit')!;
    const dos = NU + (tete ? t.d + 0.01 : 0);
    return [
      meuble('lit', lit, x, dos + m.d / 2, { cap: 180, ...plus }),
      ...(gauche ? [meuble('a', 'chevet', x - m.w / 2 - c.w / 2 - 0.05, NU + c.d / 2, { cap: 180 })] : []),
      ...(droite ? [meuble('b', 'chevet', x + m.w / 2 + c.w / 2 + 0.05, NU + c.d / 2, { cap: 180 })] : []),
      ...(tete ? [meuble('t', 'teteLit', x, NU + t.d / 2, { cap: 180, width: m.w })] : []),
    ];
  };
  it.each(LITS)('%s : avec ses chevets et sa tête, à la même place autour de la copie', async (lit) => {
    for (const [g, d, t] of [[true, true, false], [true, false, false], [false, true, true], [true, true, true]] as const) {
      const eux = chambre(lit, 2.5, g, d, t);
      piece(9, 6, eux);
      const { neufs, mal, mot, chef } = await copier(() => st().dupliquerMeuble('lit'));
      expect([lit, g, d, t, mal, mot, noms(neufs)]).toEqual([lit, g, d, t, [], '', noms(eux)]);
      const ou = (o: ObjectData, l: ObjectData) => {
        const [dx, dz] = [o.transform[12] - l.transform[12], o.transform[14] - l.transform[14]];
        return [dx * l.transform[0] + dz * l.transform[2], dz * l.transform[0] - dx * l.transform[2]].map((v) => Math.round(v * 100 + 0.2));
      };
      const places = (l: ObjectData[], c: ObjectData) => l.filter((o) => o !== c).map((o) => [o.modele, ...ou(o, c)].join()).sort();
      expect(places(neufs, neufs.find((o) => o.id === chef!.id)!)).toEqual(places(eux, eux[0]));
      // Dos au mur, comme lui : un lit garni ne se pose pas au milieu de la chambre.
      const c = chef!;
      const dos = [c.transform[12] - c.transform[2] * c.depth / 2, c.transform[14] + c.transform[0] * c.depth / 2];
      expect(Math.min(dos[0], dos[1], 9 - dos[0], 6 - dos[1])).toBeLessThan(t ? 0.12 : 0.02);
    }
  });
  /*
    AU BANC, À 7 × 4 M : plus de place le long du mur, la copie partait au milieu de la pièce, et le
    plan la montrait tête au mur d'en face, ses chevets à ses pieds.
  */
  it('pas de place sur son mur : contre un autre, chevets à la tête, et chacun porte encore sa lampe', async () => {
    const compte = { auMur: 0, ailleurs: 0 };
    for (const lit of LITS) for (const [L, P] of [[7, 4], [6, 4.5], [5, 5], [4.4, 4.4], [4, 6], [3.6, 5]]) for (const [g, d, tete] of [[true, true, false], [true, true, true], [true, false, false]] as const) {
      const eux = chambre(lit, L / 2, g, d, tete);
      const lampe = meuble('l', 'lampeChevet', eux[1].transform[12], eux[1].transform[14], { bas: catalogItem('chevet')!.h });
      piece(L, P, [...eux, lampe]);
      const { neufs, mal, chef } = await copier(() => st().dupliquerMeuble('lit'));
      const cas = [lit, L, P, tete];
      expect([...cas, mal]).toEqual([...cas, []]);
      if (!chef) continue;
      const au = (o: ObjectData, k: number) => ({ x: o.transform[12] - o.transform[2] * o.depth * k, z: o.transform[14] + o.transform[0] * o.depth * k });
      const dos = au(chef, 0.5);
      if (Math.min(dos.x, dos.z, L - dos.x, P - dos.z) > (tete ? 0.12 : 0.02)) { compte.ailleurs++; continue; }
      compte.auMur++;
      for (const c of neufs.filter((o) => o.modele === 'chevet')) {
        const [a, b] = [dos, au(chef, -0.5)].map((q) => Math.hypot(q.x - c.transform[12], q.z - c.transform[14]));
        expect([...cas, a < b]).toEqual([...cas, true]);
      }
      if (neufs.some((o) => o.modele === 'chevet') && g) {
        const la = neufs.find((o) => o.modele === 'lampeChevet');
        if (la) expect([...cas, Math.min(...neufs.filter((o) => o.modele === 'chevet').map((c) => Math.hypot(c.transform[12] - la.transform[12], c.transform[14] - la.transform[14]))) < 0.2]).toEqual([...cas, true]);
      }
    }
    if (process.env.DIRE) console.log('lit tourné', JSON.stringify(compte));
    expect(compte.auMur).toBeGreaterThan(compte.ailleurs * 4);
  });
  it('un seul chevet a la place : l’autre ne se pose pas, et c’est dit', async () => {
    // Entre le premier lit et le mur de droite : un lit, un chevet.
    piece(3.7, 2.6, chambre('lit90', 0.95, true, true));
    const { neufs, mal, mot } = await copier(() => st().dupliquerMeuble('lit'));
    expect([mal, noms(neufs)]).toEqual([[], ['chevet', 'lit90']]);
    expect(mot).toBe('Pas la place pour une table de chevet : copie faite sans.');
  });
  it('la lampe posée sur le chevet vient aussi ; un meuble plein à côté du lit n’est pas à lui', async () => {
    const eux = chambre('lit140', 2.5, true, true);
    const h = catalogItem('chevet')!.h;
    piece(9, 6, [...eux, meuble('l', 'lampeChevet', eux[1].transform[12], eux[1].transform[14], { bas: h }), meuble('com', 'commode', 4.6, 0.35, { cap: 180 }), meuble('loin', 'chevet', 0.4, 4)]);
    const { neufs } = await copier(() => st().dupliquerMeuble('lit'));
    expect(noms(neufs)).toEqual(['chevet', 'chevet', 'lampeChevet', 'lit140']);
  });
  it('deux lits, un chevet au milieu plus près du premier : il est au premier', async () => {
    const [l1] = chambre('lit90', 1.5, false, false);
    const l2 = { ...chambre('lit90', 3.3, false, false)[0], id: 'lit2' };
    piece(9, 6, [l1, l2, meuble('a', 'chevet', 2.23, 0.25, { cap: 180 })]);
    expect(noms((await copier(() => st().dupliquerMeuble('lit2'))).neufs)).toEqual(['lit90']);
    piece(9, 6, [l1, l2, meuble('a', 'chevet', 2.23, 0.25, { cap: 180 })]);
    expect(noms((await copier(() => st().dupliquerMeuble('lit'))).neufs)).toEqual(['chevet', 'lit90']);
  });
  it('un lit et des chevets relevés au scan, aussi', async () => {
    const eux = chambre('lit140', 2.5, true, true).map((o) => ({ ...o, modele: undefined, ...(o.id === 'lit' ? {} : { devine: 'chevet' }) }));
    piece(9, 6, eux);
    expect((await copier(() => st().dupliquerMeuble('lit'))).neufs).toHaveLength(3);
  });
  it('la tête choisie pour ce lit est la sienne : elle vient avec lui', async () => {
    piece(9, 6, chambre('lit140', 2.5, false, false));
    st().reglerMeuble('lit', 'Tete', 'capitonnee');
    expect((await copier(() => st().dupliquerMeuble('lit'))).chef!.attributes).toContain('Tete:capitonnee');
  });
});

describe('un plan de cuisine', () => {
  const CUISINE = ['meubleBas', 'meubleBas80', 'evier', 'plaque', 'fourBas', 'lv'].filter((k) => catalogItem(k));
  const contre = (id: string, cle: string, x: number, plus: object = {}) => meuble(id, cle, x, NU + catalogItem(cle)!.d / 2, { cap: 180, ...plus });
  const credence = (x: number, width: number) => contre('cr', 'credence', x, { width });
  it.each(CUISINE)('%s : sa crédence à sa largeur, au mur derrière sa copie', async (cle) => {
    const w = catalogItem(cle)!.w;
    for (const large of [w, 1.8]) {
      piece(7, 4, [contre('m', cle, 2), credence(2, large)]);
      const { neufs, mal, mot, chef } = await copier(() => st().dupliquerMeuble('m'));
      expect([cle, large, mal, mot]).toEqual([cle, large, [], '']);
      // Derrière la copie, de bout en bout, une crédence et une seule ; celle de la rangée y court peut-être déjà.
      const bords = st().objects.filter((o) => o.modele === 'credence').map((o) => [o.transform[12] - o.width / 2, o.transform[12] + o.width / 2, o.transform[14] - o.depth / 2]);
      expect(bords.every((b) => Math.abs(b[2]) < 0.03)).toBe(true);
      for (let d = -w / 2 + 0.02; d < w / 2; d += 0.05) expect([cle, large, d, bords.filter((b) => chef!.transform[12] + d > b[0] && chef!.transform[12] + d < b[1]).length]).toEqual([cle, large, d, 1]);
      if (large === w) expect(noms(neufs)).toEqual([cle, 'credence'].sort());
    }
  });
  it('trois meubles choisis sous une crédence : une seule copie, à sa longueur', async () => {
    piece(8, 4, [contre('m1', 'meubleBas', 1), contre('m2', 'evier', 1.3 + catalogItem('evier')!.w / 2), contre('m3', 'meubleBas', 1.6 + catalogItem('evier')!.w), credence(1.3 + catalogItem('evier')!.w / 2, 1.2 + catalogItem('evier')!.w)]);
    const { neufs, mal } = await copier(() => st().dupliquerMeubles(['m1', 'm2', 'm3']));
    expect([mal, noms(neufs)]).toEqual([[], ['credence', 'evier', 'meubleBas', 'meubleBas']]);
    expect(neufs.find((o) => o.modele === 'credence')!.width).toBeCloseTo(la('cr').width, 2);
  });
  it('un îlot, un meuble loin du mur : pas de crédence', async () => {
    piece(7, 5, [meuble('m', 'ilot', 3, 2.5), credence(3, 1.8)]);
    expect(noms((await copier(() => st().dupliquerMeuble('m'))).neufs)).toEqual(['ilot']);
  });
});
