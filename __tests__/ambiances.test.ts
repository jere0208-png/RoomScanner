/**
 * L'AMBIANCE COMPLÈTE : murs, sol, meubles, tissus, lampes, en un appui.
 * « Nature » ne changeait que les murs et le sol (voir `src/geometry/ambiances.ts`).
 */
jest.mock('react-native-room-scan', () => ({
  RoomScan: { isSupported: jest.fn(async () => true) },
  scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
  laserEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })), removeAllListeners: jest.fn() },
}));
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));

import { appartementExemple } from '../src/data/exemple';
import { AMBIANCES, paletteDe } from '../src/geometry/ambiances';
import { CATALOG_ITEMS } from '../src/geometry/catalogue';
import { fabriquer } from '../src/geometry/modeles3d';
import { LUMINAIRES, luminaireDe } from '../src/geometry/luminaires';
import { buildScene, type ScenePalette } from '../src/geometry/scene3d';
import { useScanStore } from '../src/store/scanStore';
import { PEINTURES } from '../src/ui/peintures';
import { SOLS } from '../src/ui/habillage';

const PAL: ScenePalette = {
  floor: '#EEEEEE', floorStroke: '#CCCCCC', wall: '#FFFFFF', wallStroke: '#888888', wallTop: '#F4F4F4',
  wallTopStroke: '#949494', opening: '#B9C2CE', door: '#E8A13B', window: '#3EB8E5', passage: '#2F6BFF',
  object: '#D8E1F2', objectTop: '#E9EEF9', objectStroke: '#9FACBF',
};
const st = useScanStore.getState;
const VRAIES = AMBIANCES.filter((a) => a.palette);
const ouvrir = () => useScanStore.setState({ ...appartementExemple(), niveauCourant: 0 } as never);
const appliquer = (cle: string, pieces = st().rooms.map((r) => r.id)) => {
  const a = AMBIANCES.find((x) => x.cle === cle)!;
  st().appliquerAmbiance(pieces, a.palette ? a.peinture : null, a.palette ? a.sol : null);
};
const photo = () => JSON.stringify([st().rooms, st().objects, st().ceiling, st().fixtures]);
/** La couleur d'un meuble telle que la 3D la reçoit. */
const vue = () => new Map(buildScene(st().walls, st().openings, st().objects, { palette: PAL, rooms: st().rooms as never, showSurfaces: true }).meubles!.map((m) => [m.id, [m.color, m.accent]]));

/** L'écart que voit l'œil entre deux teintes (Lab). */
const lab = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92));
  const [x, y, z] = [(0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505, 0.2126 * r + 0.7152 * g + 0.0722 * b, (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089].map((v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116));
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
const ecart = (a: string, b: string) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));

describe('une ambiance accorde toute la pièce', () => {
  beforeEach(ouvrir);

  it.each(VRAIES.map((a) => a.cle))('%s change les meubles, les coussins et les lampes', (cle) => {
    const avant = vue();
    const lampes = JSON.stringify(st().ceiling);
    appliquer(cle);
    const apres = vue();
    const sofa = st().objects.find((o) => o.category === 'sofa' && o.width > 1.5)!;
    for (const c of ['sofa', 'bed', 'chair', 'table', 'storage']) for (const o of st().objects.filter((x) => x.category === c)) expect({ c, id: o.id, change: avant.get(o.id)![0] !== apres.get(o.id)![0] }).toEqual({ c, id: o.id, change: true });
    expect(apres.get(sofa.id)![1]).toMatch(/^#/);
    expect(JSON.stringify(st().ceiling)).not.toBe(lampes);
  });

  it('un seul « Annuler » rend tout', () => {
    const avant = photo();
    appliquer('chic');
    expect(photo()).not.toBe(avant);
    st().undo();
    expect(photo()).toBe(avant);
  });

  it('« D’origine » rend les meubles et les lampes à eux-mêmes, en passant par plusieurs ambiances', () => {
    const avant = photo();
    for (const a of VRAIES) appliquer(a.cle);
    appliquer('origine');
    expect(photo()).toBe(avant);
  });

  it('ce que la personne a teint ou choisi ne bouge pas, et « D’origine » est un choix aussi', () => {
    const [sofa, lit] = ['sofa', 'bed'].map((c) => st().objects.find((o) => o.category === c)!.id);
    const lampe = st().ceiling.find((c) => c.kind === 'dcl')!.id;
    st().setObjectTeinte(sofa, '#123456');
    st().reglerLuminaires({ [lampe]: { modele: 'plafonnier-carre', finition: 'noir' } });
    appliquer('nature');
    st().setObjectTeinte(lit, null);
    const lu = () => [st().objects.find((o) => o.id === sofa)!.teinte, vue().get(sofa)![0], vue().get(lit)![0], st().ceiling.find((c) => c.id === lampe)!.luminaire];
    const attendu = ['#123456', '#123456', undefined, { modele: 'plafonnier-carre', finition: 'noir' }];
    expect(lu()).toEqual(attendu);
    for (const a of AMBIANCES) { appliquer(a.cle); expect(lu()).toEqual(attendu); }
  });

  it('une seule pièce : les autres gardent tout', () => {
    const [une] = st().rooms;
    const dehors = () => JSON.stringify([st().rooms.filter((r) => r.id !== une.id), st().objects.filter((o) => o.roomId !== une.id), st().ceiling.filter((c) => c.roomId !== une.id)]);
    const avant = dehors();
    appliquer('terre', [une.id]);
    expect(dehors()).toBe(avant);
  });

  it('les lampes d’une idée d’éclairage suivent l’ambiance, et reviennent', () => {
    const r = st().rooms[0];
    const pose = { id: 'neuve', kind: 'dcl' as const, roomId: r.id, at: { x: 1, z: 1 }, luminaire: { modele: 'plafonnier-disque', finition: 'blanc', taille: 0.4 } };
    st().poserEclairage({ retirer: [], ceiling: [pose], fixtures: [] } as never);
    const sien = () => st().ceiling.find((c) => c.id === 'neuve')!.luminaire!;
    appliquer('chic');
    expect(sien()).toMatchObject({ modele: 'plafonnier-disque', finition: 'laiton', taille: 0.4 });
    appliquer('origine');
    expect(sien().finition).toBe('blanc');
  });
});

describe('ce qu’on ajoute ensuite', () => {
  beforeEach(ouvrir);
  const article = (cle: string) => CATALOG_ITEMS.find((i) => i.key === cle)!;
  const nature = AMBIANCES.find((a) => a.cle === 'nature')!.palette!;
  const poser = (cle: string) => {
    const r = st().rooms.find((x) => /s[ée]jour/i.test(x.name))!;
    const id = st().addObject(article(cle), 2.5, 2);
    expect(st().objects.find((o) => o.id === id)!.roomId).toBe(r.id);
    return id;
  };
  const meuble = (id: string) => st().objects.find((o) => o.id === id)!;

  it('un meuble ajouté arrive dans les teintes de la pièce, même si l’on a repeint depuis', () => {
    appliquer('nature');
    const id = poser('canape2');
    expect(meuble(id).accord?.teinte).toBe(nature.tissu);
    expect(vue().get(id)![0]).toBe(nature.tissu);
    st().setPeintureDesPieces(st().rooms.map((r) => r.id), 'blanc');
    expect(meuble(poser('buffet')).accord?.teinte).toBe(nature.bois);
  });

  it('la couleur choisie par la personne l’emporte', () => {
    appliquer('nature');
    const id = poser('canape2');
    st().setObjectTeinte(id, '#123456');
    expect(meuble(id)).toMatchObject({ teinte: '#123456' });
    expect(vue().get(id)![0]).toBe('#123456');
  });

  it('un plateau choisi passe devant l’ambiance ; un linge choisi aussi ; « Annuler » rend la teinte', () => {
    appliquer('nature');
    const t = poser('tableMetal');
    expect(meuble(t).accord?.teinte).toBe(nature.bois);
    st().reglerMeuble(t, 'Plateau', 'marbre');
    expect(meuble(t).attributes).toEqual(['Plateau:marbre']);
    expect(meuble(t).accord).toBeNull();
    st().undo();
    expect(meuble(t).accord?.teinte).toBe(nature.bois);
    const empreinte = (modele: string, accord: object, attributs: string[] = []) => {
      const i = CATALOG_ITEMS.find((x) => x.key === modele)!;
      return JSON.stringify(fabriquer(i.category, { W: i.w, D: i.d, H: i.h }, { modele, attributs, hasard: () => 0.5, ...accord }).groupes);
    };
    // Le lit prend les coussins de l'ambiance ; son linge choisi les reprend.
    expect(empreinte('lit160', { accent: '#123456' })).not.toBe(empreinte('lit160', {}));
    expect(empreinte('lit160', { accent: '#123456' }, ['Linge:bleu'])).toBe(empreinte('lit160', {}, ['Linge:bleu']));
    // Les pieds d'un fauteuil prennent son bois ; le bois choisi les reprend.
    expect(empreinte('fauteuilScandinave', { bois: '#123456' })).not.toBe(empreinte('fauteuilScandinave', {}));
    expect(empreinte('fauteuilScandinave', { bois: '#123456' }, ['Bois:noyer'])).toBe(empreinte('fauteuilScandinave', {}, ['Bois:noyer']));
  });

  it('remplacé par un autre, il prend la teinte de sa nouvelle nature', () => {
    appliquer('nature');
    const id = poser('canape2');
    st().remplacerMeuble(id, article('buffet'));
    expect(meuble(id).accord?.teinte).toBe(nature.bois);
  });

  it('sans ambiance, ou revenu à « D’origine », un meuble garde ses couleurs', () => {
    expect(meuble(poser('canape2')).accord).toBeUndefined();
    appliquer('nature');
    appliquer('origine');
    expect(meuble(poser('canape2')).accord).toBeUndefined();
  });
});

describe('les palettes se lisent', () => {
  const finitions = new Set(LUMINAIRES.flatMap((m) => m.finitions.map((f) => f.id)));
  it.each(VRAIES)('$nom : rien ne se fond dans le mur ni dans le sol', (a) => {
    const p = a.palette!;
    const mur = PEINTURES.find((x) => x.cle === a.peinture)!.hex;
    const sol = SOLS.find((x) => x.cle === a.sol)!.hex;
    const trop = Object.entries({ 'canapé/mur': [p.tissu, mur], 'canapé/sol': [p.tissu, sol], 'bois/sol': [p.bois, sol], 'bois/mur': [p.bois, mur], 'chaise/bois': [p.second, p.bois], 'coussin/canapé': [p.accent, p.tissu], 'tapis/sol': [p.tapis, sol], 'tapis/canapé': [p.tapis, p.tissu], 'façade/mur': [p.facade, mur] })
      .flatMap(([k, [x, y]]) => (ecart(x, y) < (k.startsWith('tapis') || k.startsWith('façade') ? 6 : 14) ? [`${k} ${ecart(x, y).toFixed(1)}`] : []));
    expect(trop).toEqual([]);
    for (const f of p.lampes) expect(finitions.has(f)).toBe(true);
  });

  it('un mur et un sol au hasard trouvent une palette', () => {
    for (const m of PEINTURES) for (const s of SOLS) expect(paletteDe(m.cle, s.cle)).not.toBeNull();
    expect(paletteDe(null, null)).toBeNull();
  });
});

it('aucune ambiance ne choisit une lampe qui n’existe pas', () => {
  expect(CATALOG_ITEMS.length).toBeGreaterThan(0);
  ouvrir();
  for (const a of VRAIES) {
    appliquer(a.cle);
    for (const c of st().ceiling.filter((x) => x.luminaire)) expect(luminaireDe(c.luminaire, c.kind as never, {}).finition).toBe(c.luminaire!.finition);
  }
});
