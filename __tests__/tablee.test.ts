/**
 * LA TABLE EMMÈNE SES CHAISES — accord du patron : « Oui » à « Je code la C,
 * avec les chaises qui suivent leur table ? ».
 *
 * Qui est « autour » se devine : ces épreuves disent la règle, et chacune de
 * ses exceptions. Puis ce que devient une chaise quand sa table bouge.
 */
import type { ObjectData } from 'react-native-room-scan';
import { catalogItem } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import { emmenerLesChaises, siegesDeLaTable, tableeDe } from '../src/geometry/tablee';

const deg = (d: number) => (d * Math.PI) / 180;

/** Un meuble du catalogue, `cap` en degrés : à 0, il regarde vers −z (le haut du plan). */
function meuble(id: string, modele: string, x: number, z: number, cap = 0, plus: Partial<ObjectData> = {}): ObjectData {
  const m = catalogItem(modele)!;
  const [c, s] = [Math.cos(deg(cap)), Math.sin(deg(cap))];
  return {
    id,
    category: m.category,
    modele,
    roomId: 'p',
    width: m.w,
    depth: m.d,
    height: m.h,
    transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, m.h / 2, z, 1],
    ...plus,
  } as ObjectData;
}

const ids = (table: ObjectData, ...autres: ObjectData[]) => siegesDeLaTable(table, [table, ...autres]).map((o) => o.id);
/** 1,60 × 0,90 : ses bords sont à ±0,80 et ±0,45. */
const table = meuble('t', 'tableRepas', 0, 0);

describe('Autour de la table', () => {
  it('une chaise au bord, tournée vers elle, est à elle', () => {
    expect(ids(table, meuble('haut', 'chaise', -0.4, -0.75, 180), meuble('bas', 'chaise', 0.4, 0.75, 0), meuble('g', 'chaise', -1.1, 0, 90), meuble('d', 'chaise', 1.1, 0, -90))).toEqual(['haut', 'bas', 'g', 'd']);
  });

  it('glissée dessous aussi, où qu’elle regarde : le relevé se trompe d’un demi-tour', () => {
    expect(ids(table, meuble('c', 'chaise', 0.4, 0.45, 180))).toEqual(['c']);
  });

  it('un peu tirée, quand on vient de se lever : encore à elle', () => {
    expect(ids(table, meuble('c', 'chaise', 0.4, 0.95, 0))).toEqual(['c']);
  });

  it('au bord mais dos à la table : non', () => {
    expect(ids(table, meuble('c', 'chaise', 0.4, 0.8, 180))).toEqual([]);
  });

  it('tournée vers elle mais vraiment loin : non', () => {
    expect(ids(table, meuble('c', 'chaise', 0.4, 1.3, 0))).toEqual([]);
  });

  it('une table tournée se juge dans son propre sens', () => {
    const biais = meuble('t', 'tableRepas', 0, 0, 90);
    expect(ids(biais, meuble('d', 'chaise', 0.75, 0.4, -90))).toEqual(['d']);
    expect(ids(biais, meuble('loin', 'chaise', 1.3, 0.4, -90))).toEqual([]);
  });

  it('entre deux tables, elle est à la plus proche, même si elle regarde l’autre', () => {
    // Cinquante-cinq centimètres entre les deux : elle est à portée de chacune.
    const autre = meuble('u', 'tableRepas', 0, 1.45);
    const c = meuble('c', 'chaise', 0, 0.6, 180);
    expect(siegesDeLaTable(autre, [autre, c])).toHaveLength(1);
    expect(siegesDeLaTable(autre, [table, autre, c])).toHaveLength(0);
    expect(siegesDeLaTable(table, [table, autre, c])).toHaveLength(1);
  });

  it('un tabouret n’a pas de dos : son cap ne compte pas', () => {
    expect(ids(meuble('t', 'tableHaute', 0, 0), meuble('a', 'tabouret', 0, 0.6, 180))).toEqual(['a']);
  });

  it('le bureau et sa chaise, l’îlot et ses tabourets', () => {
    const bureau = meuble('t', 'bureau', 0, 0);
    expect(ids(bureau, meuble('c', 'fauteuilBureau', 0, 0.5, 0))).toEqual(['c']);
    for (const modele of ['ilot', 'ilotRepas']) {
      const ilot = meuble('t', modele, 0, 0);
      expect(ids(ilot, meuble('a', 'tabouret', -0.3, 0.75, 0), meuble('b', 'tabouret', 0.3, 0.75, 0))).toEqual(['a', 'b']);
    }
  });

  it('ni la table basse, ni le bout de canapé, ni un autre rangement', () => {
    for (const modele of ['tableBasse', 'boutCanape', 'commode']) expect(ids(meuble('t', modele, 0, 0), meuble('c', 'chaise', 0, 0.6, 0))).toEqual([]);
  });

  it('un fauteuil n’est pas une chaise de table', () => {
    expect(ids(table, meuble('f', 'fauteuil', 0, 0.9, 0))).toEqual([]);
  });

  it('une chaise de la pièce d’à côté, derrière la cloison : non', () => {
    expect(ids(table, meuble('c', 'chaise', 0, 0.75, 0, { roomId: 'q' }))).toEqual([]);
  });

  it('une chaise verrouillée reste où on l’a figée', () => {
    expect(ids(table, meuble('c', 'chaise', 0, 0.75, 0, { verrou: true } as Partial<ObjectData>))).toEqual([]);
  });

  it('une chaise ne tient pas de tablée', () => {
    expect(tableeDe(meuble('c', 'chaise', 0, 0.75, 0), [table, meuble('d', 'chaise', 0, 0.6)])).toBeNull();
  });
});

const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg =>
  ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5 }) as WallSeg;
const place = (o: ObjectData) => ({ x: o.transform[12], z: o.transform[14], cap: Math.round((Math.atan2(o.transform[2], o.transform[0]) * 180) / Math.PI) });

describe('Ce que deviennent les chaises', () => {
  const chaises = [meuble('haut', 'chaise', -0.4, -0.75, 180), meuble('bas', 'chaise', 0.4, 0.75, 0)];
  const tablee = tableeDe(table, [table, ...chaises])!;

  it('la table glisse : les écarts sont gardés', () => {
    const [haut, bas] = emmenerLesChaises(tablee, meuble('t', 'tableRepas', 1, 2), []);
    expect(place(haut).x).toBeCloseTo(0.6, 6);
    expect(place(haut).z).toBeCloseTo(1.25, 6);
    expect(place(bas).x).toBeCloseTo(1.4, 6);
    expect(place(bas).z).toBeCloseTo(2.75, 6);
  });

  it('la table tourne : elles tournent autour d’elle, et la regardent toujours', () => {
    const arrivee = meuble('t', 'tableRepas', 0, 0, 90);
    const apres = emmenerLesChaises(tablee, arrivee, []);
    expect(place(apres[1]).x).toBeCloseTo(-0.75, 6);
    expect(place(apres[1]).z).toBeCloseTo(0.4, 6);
    expect(place(apres[1]).cap).toBe(90);
    expect(siegesDeLaTable(arrivee, [arrivee, ...apres]).map((o) => o.id)).toEqual(['haut', 'bas']);
  });

  /*
    LE MUR ARRÊTE LA CHAISE, ET LA TABLE CONTINUE : la chaise se glisse
    dessous, comme on la pousse avec la table contre un mur.
  */
  it('contre un mur, elle rentre sous la table sans le traverser', () => {
    const sud = mur('s', -3, 2, 3, 2);
    const [haut, bas] = emmenerLesChaises(tablee, meuble('t', 'tableRepas', 0, 1.3), [sud]);
    const { x, z } = place(bas);
    expect(z + 0.225).toBeLessThanOrEqual(2 - 0.069);
    // Au ras du mur, à deux centimètres près : ni au milieu de la table, ni dedans.
    expect(z + 0.225).toBeGreaterThan(2 - 0.12);
    expect(x).toBeGreaterThan(0.3);
    expect(place(haut).z).toBeCloseTo(0.55, 6);
  });

  it('elle ne passe pas de l’autre côté d’une cloison où elle tiendrait', () => {
    const sud = mur('s', -3, 2, 3, 2);
    // Table collée au mur : la place gardée tomberait juste derrière.
    const long = tableeDe(table, [table, meuble('bas', 'chaise', 0.4, 0.97, 0)])!;
    const [bas] = emmenerLesChaises(long, meuble('t', 'tableRepas', 0, 1.47), [sud]);
    expect(place(bas).z).toBeLessThan(1.8);
  });

  it('le mur s’éloigne : l’écart revient, rien n’est perdu en route', () => {
    const sud = mur('s', -3, 2, 3, 2);
    emmenerLesChaises(tablee, meuble('t', 'tableRepas', 0, 1.3), [sud]);
    const [, bas] = emmenerLesChaises(tablee, meuble('t', 'tableRepas', 0, 0.3), [sud]);
    expect(place(bas).z).toBeCloseTo(1.05, 6);
  });

  it('la table change de pièce : elles aussi', () => {
    const [haut] = emmenerLesChaises(tablee, { ...meuble('t', 'tableRepas', 9, 0), roomId: 'q' } as ObjectData, []);
    expect(haut.roomId).toBe('q');
  });

  it('un meuble l’arrête de même au lâcher, si elle ne le touchait pas déjà', () => {
    const buffet = meuble('b', 'commode', 0.4, 2, 0);
    const arrivee = meuble('t', 'tableRepas', 0, 0.9);
    const [, bas] = emmenerLesChaises(tablee, arrivee, [], undefined, [buffet, arrivee, ...chaises]);
    expect(place(bas).z + 0.225).toBeLessThanOrEqual(2 - buffet.depth / 2 + 0.01);
    expect(place(bas).z).toBeGreaterThan(1.3);
  });
});
