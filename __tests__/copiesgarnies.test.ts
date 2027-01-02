/**
 * LA COPIE : CE QU'ON COPIE VIENT AVEC CE QU'IL PORTE, et la copie d'un petit objet va
 * d'abord au meuble libre qui l'attend, l'autre chevet, sinon juste à côté — demandes du
 * patron. Avant : l'étagère se copiait nue, et sa copie se posait en l'air au milieu de
 * la pièce quand le mur était pris.
 *
 * LES RÈGLES, lues sans `posesSurMeubles` : rien en l'air, rien l'un dans l'autre, rien
 * hors de la pièce, et un seul « Annuler » retire tout.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));
import type { ObjectData } from 'react-native-room-scan';
import { CATALOG_ITEMS, catalogItem } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import { seGenent } from '../src/geometry/niche';
import { placeSur, porteurDe, sePose } from '../src/geometry/posesSurMeubles';
import { appliquerLeReglage } from '../src/geometry/reglagesDuMeuble';
import { useScanStore } from '../src/store/scanStore';

const SOL = -0.4;
const EP = 0.07;
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: SOL + 1.25, roomId: 'r1', deuxFaces: true });
/** `cap` en degrés ; `bas` : à cette hauteur du sol. Le dos est en +z local. */
function meuble(id: string, modele: string, x: number, z: number, { cap = 0, bas, ...plus }: { cap?: number; bas?: number } & Partial<ObjectData> = {}): ObjectData {
  const m = catalogItem(modele)!;
  const [c, s] = [Math.cos((cap * Math.PI) / 180), Math.sin((cap * Math.PI) / 180)].map((v) => Math.round(v * 1e9) / 1e9);
  return {
    id, category: m.category, modele, roomId: 'r1', width: m.w, depth: m.d, height: m.h, baseWidth: m.w, baseDepth: m.d,
    transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, SOL + (bas ?? m.base ?? 0) + m.h / 2, z, 1], ...plus,
  } as ObjectData;
}
const st = () => useScanStore.getState();
const la = (id: string) => st().objects.find((o) => o.id === id)!;
const dessous = (o: ObjectData) => o.transform[13] - o.height / 2 - SOL;
const [x, z] = [(o: ObjectData) => o.transform[12], (o: ObjectData) => o.transform[14]];
let L = 12;
const installer = (objects: ObjectData[], cote = 12) => {
  L = cote;
  st().reset();
  useScanStore.setState({
    walls: [mur('n', 0, 0, L, 0), mur('e', L, 0, L, L), mur('s', L, L, 0, L), mur('w', 0, L, 0, 0)],
    openings: [], objects, rooms: [{ id: 'r1', name: 'Séjour', floor: null, wallIds: ['n', 'e', 's', 'w'] }] as never,
  });
};
/** Le dos à moins de cinq centimètres d'un mur. */
const auMur = (o: ObjectData) => {
  const [bx, bz] = [x(o) - (o.transform[2] * -1 * o.depth) / 2, z(o) + (o.transform[0] * o.depth) / 2];
  return Math.min(Math.abs(bx - EP), Math.abs(bz - EP), Math.abs(bx - L + EP), Math.abs(bz - L + EP)) < 0.05;
};
const surUnPlateau = (o: ObjectData) =>
  st().objects.some((p) => {
    const [dx, dz] = [x(o) - x(p), z(o) - z(p)];
    return p.id !== o.id && Math.abs(dessous(p) + p.height - dessous(o)) < 0.35 && dessous(o) > 0.05 &&
      Math.abs(dx * p.transform[0] + dz * p.transform[2]) <= p.width / 2 + 0.01 && Math.abs(dz * p.transform[0] - dx * p.transform[2]) <= p.depth / 2 + 0.01;
  });
/** Les fautes d'une copie. `avant` : les meubles déjà là, qui ne doivent pas bouger. */
const fautes = (avant: ObjectData[]) => {
  const neufs = st().objects.filter((o) => !avant.some((a) => a.id === o.id));
  const dites: string[] = [];
  for (const a of avant) if (JSON.stringify(la(a.id)) !== JSON.stringify(a)) dites.push(`${a.id} a bougé`);
  if (new Set(st().objects.map((o) => o.id)).size !== st().objects.length) dites.push('deux fois le même numéro');
  for (const o of neufs) {
    // Un coussin, un plaid vont aussi sur un lit : plus bas que sa tête, et dans son emprise.
    const lit = /^(coussins|plaid)$/.test(o.modele!) ? porteurDe(o, st().objects, SOL, 0.01) : null;
    if (!lit && dessous(o) > 0.02 && !surUnPlateau(o) && !auMur(o)) dites.push(`${o.modele} en l’air à ${dessous(o).toFixed(2)}`);
    if (x(o) < 0 || z(o) < 0 || x(o) > L || z(o) > L) dites.push(`${o.modele} dehors`);
    for (const p of st().objects) if (p.id !== o.id && p.id !== lit?.id && seGenent(o, p)) dites.push(`${o.modele} dans ${p.modele ?? p.category}`);
  }
  return dites;
};
/** Copie, vérifie les règles, défait et refait. Rend les copies. */
const copier = (geste: () => unknown) => {
  const avant = st().objects;
  geste();
  const neufs = st().objects.filter((o) => !avant.some((a) => a.id === o.id));
  expect(fautes(avant)).toEqual([]);
  if (neufs.length === 0) return neufs;
  const apres = JSON.stringify(st().objects);
  st().undo();
  expect(JSON.stringify(st().objects)).toBe(JSON.stringify(avant));
  st().redo();
  expect(JSON.stringify(st().objects)).toBe(apres);
  return neufs;
};
const OBJETS = CATALOG_ITEMS.filter((i) => sePose(i.key)).map((i) => i.key);

describe('un meuble garni se copie avec ce qu’il porte', () => {
  it.each(['chevet', 'commode', 'buffet', 'meubleTv', 'tableRepas', 'tableBasse', 'bureau', 'meubleBas80', 'console'])('%s, avec chaque objet qu’il peut porter, droit ou de biais', (chez) => {
    let portes = 0;
    for (const quoi of OBJETS) {
      for (const cap of [0, 35]) {
        installer([meuble('p', chez, 5, 5, { cap })]);
        st().addObject(catalogItem(quoi)!, 5, 5, false);
        const o = st().objects[1];
        if (!(dessous(o) > 0.05)) continue;
        portes++;
        const neufs = copier(() => st().dupliquerMeuble('p'));
        expect([quoi, neufs.map((n) => n.modele)]).toEqual([quoi, [chez, quoi]]);
        // À la même place sur elle.
        expect([x(neufs[1]) - x(neufs[0]), z(neufs[1]) - z(neufs[0])].map((v) => v.toFixed(3))).toEqual([x(o) - 5, z(o) - 5].map((v) => v.toFixed(3)));
      }
    }
    expect(portes).toBeGreaterThan(6);
  });

  it('rien de libre tout contre, comme dans le séjour d’exemple : plus loin dans la pièce, avec sa télé', () => {
    const tv = catalogItem('meubleTv')!;
    installer([
      meuble('p', 'meubleTv', 0.3, 2.4, { cap: -90 }), meuble('o', 'tvPied', 0.3, 2.4, { cap: -90, bas: tv.h }),
      meuble('f', 'frigo', 0.4, 0.4), meuble('t', 'tableRepas', 1.4, 2.4), meuble('pl', 'plante', 0.3, 4),
    ], 5);
    expect(copier(() => st().dupliquerMeuble('p')).map((o) => o.modele)).toEqual(['meubleTv', 'tvPied']);
  });

  it('copie d’une copie, encore garnie ; un vase sur le micro-ondes vient aussi ; la copie d’un meuble verrouillé se déplace', () => {
    const h = catalogItem('meubleBas80')!.h;
    installer([
      meuble('p', 'meubleBas80', 5, 5, { verrou: true } as never), meuble('o', 'microOndes', 5, 5, { bas: h, modele: undefined, category: 'oven' }),
      meuble('v', 'petitePlante', 5, 5, { bas: h + catalogItem('microOndes')!.h }),
    ]);
    let id = 'p';
    for (let i = 0; i < 3; i++) {
      const neufs = copier(() => { id = st().dupliquerMeuble(id)!; });
      expect(neufs.map((o) => o.modele)).toEqual(['meubleBas80', undefined, 'petitePlante']);
      expect((neufs[0] as { verrou?: boolean }).verrou).toBeUndefined();
    }
  });
});

describe('ce qui est au mur se copie au mur', () => {
  const MURAUX = ['etagereFlottante', 'etagereEquerres', 'tv', 'hotte', 'etagereCuisine', 'meubleTvSuspendu'].filter((k) => catalogItem(k));
  const contre = (k: string, bas: number, xx = 4) => meuble('p', k, xx, 12 - EP - catalogItem(k)!.d / 2, { bas });
  it.each(MURAUX)('%s, mur libre ou pris des deux côtés', (k) => {
    const bas = catalogItem(k)!.base ?? 1.3;
    for (const pris of [false, true]) {
      const voisins = pris ? [2.2, 5.8].map((v, i) => meuble(`a${i}`, 'armoire', v, 12 - EP - catalogItem('armoire')!.d / 2)) : [];
      installer([contre(k, bas), ...voisins]);
      const neufs = copier(() => st().dupliquerMeuble('p'));
      expect(neufs).toHaveLength(1);
      expect(auMur(neufs[0])).toBe(true);
      expect(dessous(neufs[0])).toBeCloseTo(bas, 3);
    }
  });
  it('l’étagère et la lampe qu’elle porte : ensemble, au mur', () => {
    // Vide : garnie d'origine, elle n'a pas de place pour une lampe.
    const nue = appliquerLeReglage({ ...contre('etagereFlottante', 1.2), attributes: [] }, 'Garniture', 'vide');
    const p = { ...contre('etagereFlottante', 1.2), attributes: nue.attributes, height: nue.height, depth: nue.depth } as ObjectData;
    p.transform = p.transform.map((v, i) => (i === 13 ? SOL + 1.2 + p.height / 2 : i === 14 ? 12 - EP - p.depth / 2 : v));
    installer([p, placeSur(p, meuble('o', 'lampeChevet', 8, 8), { x: x(p) + 0.2, z: z(p) }, 0, [p], SOL, 2.5)!]);
    const bas = dessous(la('o'));
    expect(bas).toBeGreaterThan(1.1);
    const neufs = copier(() => st().dupliquerMeuble('p'));
    expect(neufs.map((o) => o.modele)).toEqual(['etagereFlottante', 'lampeChevet']);
    expect(auMur(neufs[0])).toBe(true);
    expect(dessous(neufs[1])).toBeCloseTo(bas, 3);
  });
  it('micro-ondes et barre de son fixés en hauteur : leur copie aussi', () => {
    for (const k of ['microOndes', 'barreDeSon']) {
      installer([contre(k, 1.4)]);
      const [o] = copier(() => st().dupliquerMeuble('p'));
      expect([auMur(o), Math.round(dessous(o) * 100)]).toEqual([true, 140]);
    }
  });
});

describe('la copie d’un petit objet', () => {
  it.each(OBJETS)('%s : à côté sur le même meuble ou par terre, jamais en l’air ; pièce vide ou pleine', (quoi) => {
    for (const [chez, pleine] of [['commode', false], ['tableRepas', false], ['chevet', false], ['chevet', true], [null, false]] as const) {
      const lits = pleine ? [1.2, 3.9].flatMap((a) => [1.2].map((b) => meuble(`l${a}${b}`, 'lit160', a, b))) : [];
      installer([...(chez ? [meuble('p', chez, 2.5, 3.6)] : []), ...lits], 5);
      const id = st().addObject(catalogItem(quoi)!, 2.5, 3.6, false);
      const [un] = copier(() => st().dupliquerMeuble(id));
      if (!un) expect(pleine).toBe(true);
      else if (!pleine) expect(Math.hypot(x(un) - x(la(id)), z(un) - z(la(id)))).toBeLessThan(2.2);
    }
  });

  it('l’autre chevet, libre : elle y va ; déjà garni : à côté de l’originale ; et toujours la même règle', () => {
    const h = catalogItem('chevet')!.h;
    const lampe = (id: string, xx: number) => meuble(id, 'lampeChevet', xx, 3, { bas: h });
    const [a, b] = [meuble('a', 'chevet', 2, 3), meuble('b', 'chevet', 4.5, 3)];
    installer([a, b, meuble('table', 'tableRepas', 3, 5), lampe('o', 2)]);
    const [un] = copier(() => st().dupliquerMeuble('o'));
    expect([x(un), z(un), dessous(un)].map((v) => Math.round(v * 100))).toEqual([450, 300, Math.round(h * 100)]);
    const [deux] = copier(() => st().dupliquerMeuble('o'));
    expect(Math.hypot(x(deux) - 2, z(deux) - 3)).toBeLessThan(0.6);
  });

  it('par terre, elle va aussi au meuble qui l’attend ; l’autre chevet hors de l’écran ou d’une autre pièce : elle reste à côté', () => {
    const b = meuble('b', 'chevet', 9, 9);
    installer([b, meuble('o', 'lampeChevet', 3, 3)]);
    expect(x(copier(() => st().dupliquerMeuble('o'))[0])).toBeCloseTo(9, 2);
    installer([b, meuble('o', 'lampeChevet', 3, 3)]);
    const [un] = copier(() => st().dupliquerMeuble('o', (o) => x(o) < 5));
    expect([x(un) < 4, dessous(un) < 0.01]).toEqual([true, true]);
    installer([{ ...b, roomId: 'r2' }, meuble('o', 'lampeChevet', 3, 3)]);
    expect(x(copier(() => st().dupliquerMeuble('o'))[0])).toBeLessThan(4);
  });

  it('la lampe relevée par le scan, sans modèle, se copie posée elle aussi', () => {
    const h = catalogItem('commode')!.h;
    installer([meuble('p', 'commode', 5, 5), meuble('o', 'tvPied', 5, 5, { bas: h, modele: undefined })]);
    copier(() => st().dupliquerMeuble('o'));
  });
});

describe('« Choisir plusieurs », puis « Dupliquer »', () => {
  const h = catalogItem('chevet')!.h;
  const CHAMBRE = () => [
    meuble('lit', 'lit160', 5, 3), meuble('a', 'chevet', 3.8, 2.2), meuble('b', 'chevet', 6.2, 2.2),
    meuble('la', 'lampeChevet', 3.8, 2.2, { bas: h }), meuble('lb', 'lampeChevet', 6.2, 2.2, { bas: h }),
  ];
  const modeles = (l: ObjectData[]) => l.map((o) => o.modele).sort();

  it('le lit, les chevets et leurs lampes : d’un bloc, et la lampe choisie elle aussi ne vient qu’une fois', () => {
    for (const ids of [['lit', 'a', 'b'], ['lit', 'a', 'b', 'la'], ['la', 'lb', 'b', 'a', 'lit']]) {
      installer(CHAMBRE());
      let rendus: string[] = [];
      const neufs = copier(() => { rendus = st().dupliquerMeubles(ids); });
      expect(modeles(neufs)).toEqual(['chevet', 'chevet', 'lampeChevet', 'lampeChevet', 'lit160']);
      expect(rendus.map((id) => la(id).modele).sort()).toEqual(['chevet', 'chevet', 'lit160']);
      const [lit, c] = [neufs.find((o) => o.modele === 'lit160')!, neufs.filter((o) => o.modele === 'chevet')];
      expect(c.map((o) => Math.round((x(o) - x(lit)) * 100)).sort()).toEqual([-120, 120]);
    }
  });

  it('une table et sa lampe : les chaises suivent, une seule fois même si l’on en a choisi une', () => {
    const chaises = [[4.6, 4.25, 180], [5.4, 4.25, 180], [4.6, 5.75, 0], [5.4, 5.75, 0]].map(([a, b, cap], i) => meuble(`c${i}`, 'chaise', a, b, { cap }));
    installer([meuble('t', 'tableRepas', 5, 5), ...chaises, meuble('v', 'vaseFleurs', 5, 5, { bas: catalogItem('tableRepas')!.h }), meuble('s', 'buffet', 9, 2)]);
    const neufs = copier(() => st().dupliquerMeubles(['t', 'c1', 's']));
    expect(modeles(neufs)).toEqual(['buffet', 'chaise', 'chaise', 'chaise', 'chaise', 'tableRepas', 'vaseFleurs']);
  });

  it('une lampe et le lit : ses chevets viennent avec lui (vote 90), et la lampe sur le sien, une seule fois', () => {
    installer(CHAMBRE().filter((o) => o.id !== 'lb'));
    const neufs = copier(() => st().dupliquerMeubles(['lit', 'la']));
    expect(modeles(neufs)).toEqual(['chevet', 'chevet', 'lampeChevet', 'lit160']);
    const lampe = neufs.find((o) => o.modele === 'lampeChevet')!;
    expect(neufs.filter((o) => o.modele === 'chevet').some((c) => Math.abs(x(c) - x(lampe)) < 0.01)).toBe(true);
  });

  it('une lampe sans son chevet, avec un autre meuble : chacun sa règle', () => {
    installer([...CHAMBRE().filter((o) => o.id !== 'lb'), meuble('s', 'buffet', 9, 9)]);
    const neufs = copier(() => st().dupliquerMeubles(['s', 'la']));
    expect(modeles(neufs)).toEqual(['buffet', 'lampeChevet']);
    expect(x(neufs.find((o) => o.modele === 'lampeChevet')!)).toBeCloseTo(6.2, 2);
  });

  it('des étagères et une télé au mur : au mur ; rien de choisi, ou déjà parti : rien', () => {
    const contre = (id: string, k: string, xx: number) => meuble(id, k, xx, 12 - EP - catalogItem(k)!.d / 2, { bas: 1.3 });
    installer([contre('a', 'etagereFlottante', 3), contre('b', 'tv', 5), meuble('c', 'meubleTv', 5, 12 - EP - catalogItem('meubleTv')!.d / 2)]);
    expect(copier(() => st().dupliquerMeubles(['a', 'b', 'c']))).toHaveLength(3);
    const avant = st().objects;
    expect([st().dupliquerMeubles([]), st().dupliquerMeubles(['parti'])]).toEqual([[], []]);
    expect(st().objects).toBe(avant);
  });

  it('pas la place pour l’ensemble : chacun à côté du sien, sans rien couvrir', () => {
    installer([...CHAMBRE().map((o) => ({ ...o })), meuble('r', 'canape3', 5, 6.3)], 7.5);
    copier(() => st().dupliquerMeubles(['a', 'b', 'lit']));
  });
});
