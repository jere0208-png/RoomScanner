/**
 * LE NOM SUIT LE DESSIN, UNE FOIS POUR TOUTES — voté par les superviseurs
 * (1/01/2027). Une commode s'appelait « Rangement » et se dessinait commode ;
 * la télé retirée, le meuble TV changeait de portes. Ici : chaque mensonge
 * possible d'un nom deviné, ce qui ne le change plus, et les endroits qui le disent.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));

import type { ObjectData } from 'react-native-room-scan';
import { catalogItem } from '../src/geometry/catalogue';
import { avecSonNom, nomDansLaPile, nomsDeLaPile } from '../src/geometry/empiles';
import type { WallSeg } from '../src/geometry/floorplan';
import { modeleVu, NOMS_DEVINES, type RoomKind } from '../src/geometry/furniture';
import { passageDuMeuble } from '../src/geometry/passage';
import { deciderLesMeubles } from '../src/geometry/piecesDeVie';
import { buildScene, type ScenePalette } from '../src/geometry/scene3d';
import { useScanStore } from '../src/store/scanStore';
import { meubleAVoir } from '../src/components/VignetteMeuble';

const SOL = -1.2;
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: SOL + 1.25, roomId: 'r',
});
const MURS = [mur('n', 0, 0, 6, 0), mur('e', 6, 0, 6, 5), mur('s', 6, 5, 0, 5), mur('w', 0, 5, 0, 0)];
const pieces = (name = '', kind?: RoomKind) => [{ id: 'r', name, kind, wallIds: MURS.map((w) => w.id) }];
const boite = (id: string, category: string, x: number, z: number, [w, d, h]: number[], base = 0, plus: Partial<ObjectData> = {}): ObjectData =>
  ({ id, category, width: w, depth: d, height: h, roomId: 'r', transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, SOL + base + h / 2, z, 1], ...plus }) as ObjectData;
const LIT = boite('lit', 'bed', 1, 3.5, [1.6, 2, 0.5]);
const CANAPE = boite('can', 'sofa', 3, 3.5, [2.2, 0.9, 0.8]);
const TABLE = boite('tab', 'table', 4.5, 3, [1.6, 0.9, 0.75]);
const COMMODE = boite('m', 'storage', 2, 0.25, [1.3, 0.5, 0.85]);
const BUFFET = boite('m', 'storage', 2, 0.23, [1.5, 0.45, 0.85]);

const decider = (o: ObjectData[], p = pieces()) => deciderLesMeubles(o, MURS, p);
const nom = (o: ObjectData[], p = pieces(), id = 'm') => nomDansLaPile(o.find((x) => x.id === id)!, o, SOL, p);
const dit = (o: ObjectData, autres: ObjectData[], p = pieces()) => nom(decider([o, ...autres], p), p, o.id);

describe('Ce que la pièce prouve', () => {
  it.each([
    ['une commode, près d’un lit', COMMODE, [LIT], 'Commode'],
    ['un buffet, près d’un canapé', BUFFET, [CANAPE], 'Buffet'],
    ['un meuble TV, la télé posée dessus', boite('m', 'storage', 2, 0.22, [1.6, 0.42, 0.5]), [CANAPE, boite('t', 'television', 2, 0.2, [1.2, 0.1, 0.7], 0.5)], 'Meuble TV'],
    ['un meuble TV, la télé au mur du séjour', boite('m', 'storage', 2, 0.22, [1.6, 0.42, 0.5]), [CANAPE, boite('t', 'television', 2, 0.05, [1.2, 0.1, 0.7], 1.1)], 'Meuble TV'],
    ['un bureau, dans une chambre', boite('m', 'table', 4, 0.35, [1.2, 0.6, 0.75]), [LIT], 'Bureau'],
    ['un meuble à chaussures, peu profond', boite('m', 'storage', 2, 0.13, [0.8, 0.22, 1.1]), [], 'Meuble à chaussures'],
  ])('%s', (_, o, autres, attendu) => expect(dit(o, autres)).toBe(attendu));
});

describe('Un mensonge possible garde le nom d’aujourd’hui', () => {
  const TELE_HAUTE = (h: number) => boite('t', 'television', 2, 0.05, [1.2, 0.1, 0.7], h);
  it.each([
    ['la commode sous une télé accrochée, en chambre', { ...COMMODE, height: 0.74, transform: boite('', '', 2, 0.25, [1, 1, 0.74]).transform }, [LIT, TELE_HAUTE(1.3)], 'Commode'],
    ['le coffre au pied du mur, sous la télé d’une chambre', boite('m', 'storage', 2, 0.25, [1, 0.5, 0.5]), [LIT, TELE_HAUTE(1.3)], 'Rangement'],
    ['le coffre d’une chambre, sans télé', boite('m', 'storage', 2, 0.25, [1.2, 0.5, 0.5]), [LIT], 'Rangement'],
    ['le petit placard à portes d’une chambre', boite('m', 'storage', 2, 0.2, [0.6, 0.4, 1]), [LIT], 'Rangement'],
    ['la console d’entrée', boite('m', 'storage', 2, 0.18, [1.2, 0.35, 0.8]), [], 'Rangement'],
    ['la console très étroite', boite('m', 'storage', 2, 0.13, [1, 0.25, 0.8]), [], 'Rangement'],
    ['la console derrière le canapé', boite('m', 'storage', 2, 0.18, [1.4, 0.35, 0.8]), [CANAPE], 'Rangement'],
    ['un grand meuble seul dans un couloir', BUFFET, [], 'Rangement'],
    ['la petite table à manger contre le mur d’un studio', boite('m', 'table', 4, 0.4, [0.9, 0.7, 0.75]), [LIT, boite('c', 'chair', 4, 1, [0.45, 0.5, 0.9])], 'Table'],
    ['la console d’une chambre, lue « table »', boite('m', 'table', 4, 0.18, [1, 0.35, 0.8]), [LIT], 'Table'],
    ['une table, près d’un lit et d’un canapé', boite('m', 'table', 4, 0.35, [1.2, 0.6, 0.75]), [LIT, CANAPE], 'Table'],
    ['un rangement entre lit et canapé : chambre ou séjour', COMMODE, [LIT, CANAPE], 'Rangement'],
  ])('%s', (_, o, autres, attendu) => expect(dit(o, autres)).toBe(attendu));

  it('dans une pièce appelée « Studio », un lit ne prouve pas une chambre', () => {
    const t = boite('m', 'table', 4, 0.35, [1.2, 0.6, 0.75]);
    expect(dit(t, [LIT], pieces('Studio'))).toBe('Table');
    expect(dit(t, [LIT], pieces('Chambre 2'))).toBe('Bureau');
  });

  it('le coffre d’un volet roulant, sous le plafond, n’est ni une commode ni un buffet', () => {
    const coffre = decider([boite('m', 'storage', 2, 0.15, [1.8, 0.3, 0.35], 2.1), LIT]);
    expect(coffre[0].devine).toBe('');
    expect(nom(coffre)).toBe('Meuble haut');
  });
});

describe('En cuisine', () => {
  it('« Meuble bas » l’emporte, et la maquette ne dessine plus une commode', () => {
    const p = pieces('Cuisine');
    const o = decider([boite('m', 'storage', 2, 0.2, [0.9, 0.4, 0.85])], p);
    expect(nom(o, p)).toBe('Meuble bas');
    expect(modeleVu(o[0])).toBe('meubleBas');
  });
  it('dans un séjour ouvert sur elle, le meuble TV garde son nom', () => {
    const p = pieces('Séjour', 'sejourCuisine');
    const o = decider([boite('m', 'storage', 2, 0.25, [1.6, 0.5, 0.72]), boite('t', 'television', 2, 0.2, [1.2, 0.1, 0.7], 0.72), boite('e', 'sink', 5, 0.3, [0.6, 0.5, 0.2], 0.7), CANAPE], p);
    expect(nom(o, p)).toBe('Meuble TV');
  });
});

describe('Décidé une fois', () => {
  const TELE = boite('t', 'television', 2, 0.2, [1.2, 0.1, 0.7], 0.5);
  const [meuble, tele, canape] = decider([boite('m', 'storage', 2, 0.22, [1.6, 0.42, 0.5]), TELE, CANAPE]);
  const reste = (o: ObjectData[], p = pieces()) => nom(decider(o, p), p);

  it('ni la télé retirée, ni la pièce renommée, ni la place, ni la mesure ne le changent', () => {
    expect(reste([meuble, canape])).toBe('Meuble TV');
    expect(reste([meuble, tele, canape], pieces('Cuisine'))).toBe('Meuble TV');
    expect(reste([{ ...meuble, height: 0.95, width: 0.7, transform: boite('', '', 4, 2, [1, 1, 1]).transform }, LIT])).toBe('Meuble TV');
  });
  it('le doute non plus : étiré à deux mètres, il ne devient pas une armoire', () => {
    const o = decider([boite('m', 'storage', 2, 0.25, [1.2, 0.5, 0.8])]);
    expect(nom(o)).toBe('Rangement');
    expect(reste([{ ...o[0], height: 2.1 }])).toBe('Rangement');
    // Une pièce qu'on appelle enfin « Cuisine » garde le mot voté pour elle.
    expect(reste(o, pieces('Cuisine'))).toBe('Meuble bas');
  });
  it('rien ne se relit : la même liste revient, et un meuble du catalogue n’est jamais deviné', () => {
    const o = decider([COMMODE, LIT]);
    expect(decider(o)).toBe(o);
    const choisi = [{ ...COMMODE, modele: 'armoire' }, LIT];
    expect(decider(choisi)).toBe(choisi);
  });
  it('le nom donné à la main passe devant', () => {
    expect(dit({ ...COMMODE, nom: 'Semainier' }, [LIT])).toBe('Semainier');
  });
});

describe('Le même partout', () => {
  const PAL = Object.fromEntries(
    ['floor', 'floorStroke', 'wall', 'wallStroke', 'wallTop', 'wallTopStroke', 'opening', 'door', 'window', 'passage', 'object', 'objectTop', 'objectStroke'].map((k) => [k, '#DDDDDD']),
  ) as unknown as ScenePalette;
  it('la 3D et la vignette dessinent ce que le nom dit', () => {
    const o = decider([COMMODE, LIT]);
    expect(buildScene(MURS, [], o, { palette: PAL }).meubles!.find((p) => p.id === 'm')!.modele).toBe('commodeLarge');
    expect(meubleAVoir(o[0]).key).toBe('commodeLarge');
    expect(avecSonNom(o, SOL, pieces())[0].nom).toBe('Commode');
    // Pas encore décidé, il n'est pas dessiné commode et nommé « Rangement » pour autant.
    expect(buildScene(MURS, [], [COMMODE, LIT], { palette: PAL }).meubles!.find((p) => p.id === 'm')!.modele).toBeUndefined();
  });
  it('« passe par les portes » aussi, même s’il ne voit pas les voisins', () => {
    const [porte, p] = [{ ...mur('p', 1, 5, 1.9, 5), type: 'door' } as WallSeg, pieces('Séjour', 'living')];
    const o = decider([BUFFET, CANAPE], p);
    expect(passageDuMeuble(o[0], { walls: MURS, openings: [porte], rooms: p })?.detail).toMatch(/^Buffet \(/);
  });
  it('deux buffets gardent leurs numéros', () => {
    const o = decider([BUFFET, { ...BUFFET, id: 'n', transform: boite('', '', 4, 0.23, [1, 1, 0.85]).transform }, CANAPE]);
    expect([...nomsDeLaPile(o.slice(0, 2), o, SOL, pieces()).values()].sort()).toEqual(['Buffet à droite', 'Buffet à gauche']);
  });
  it('chaque nom deviné a un modèle qui se dessine', () => {
    for (const cle of Object.keys(NOMS_DEVINES)) if (!/^(rangement|colonne)$/.test(cle)) expect(catalogItem(cle)).toBeTruthy();
  });
});

describe('Un nom faux se corrige', () => {
  it('« Remplacer » garde la place et les mesures, et la nouvelle nature l’emporte', () => {
    const o = decider([COMMODE, LIT]);
    useScanStore.setState({ walls: MURS, openings: [], rooms: pieces('Chambre') as never, objects: o, fixtures: [], ceiling: [] });
    useScanStore.getState().remplacerMeuble('m', catalogItem('meubleTv')!);
    const m = useScanStore.getState().objects.find((x) => x.id === 'm')!;
    expect([m.width, m.depth, m.height, m.transform]).toEqual([COMMODE.width, COMMODE.depth, COMMODE.height, COMMODE.transform]);
    expect(m.devine).toBeUndefined();
    expect(nom([m, LIT])).toBe('Meuble TV');
  });
});
