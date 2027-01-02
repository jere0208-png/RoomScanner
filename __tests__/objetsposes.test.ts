/**
 * UN PETIT OBJET SE POSE SUR UN MEUBLE, ET LE SUIT — demande du patron :
 * décorer son appartement « comme si c'était un jeu de décoration ».
 *
 * Avant : la lampe de chevet touchée au catalogue flottait à 55 cm du sol, au
 * milieu de la pièce ; glissée sur son chevet, elle était repoussée à côté ; le
 * chevet déplacé la laissait en l'air.
 *
 * Par les gestes du magasin, ceux que le doigt appelle. Ce qu'on attend se lit
 * ici sans passer par `posesSurMeubles` : la hauteur du plateau est écrite, ou
 * mesurée sur le modèle.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
  multiGet: jest.fn(async (k: string[]) => k.map((x) => [x, null])),
}));
import type { ObjectData } from 'react-native-room-scan';
import { CATALOG_ITEMS, catalogItem } from '../src/geometry/catalogue';
import type { WallSeg } from '../src/geometry/floorplan';
import { poseDeLIdee } from '../src/geometry/pieceAVivre';
import { buildScene } from '../src/geometry/scene3d';
import { symboleDuMeuble } from '../src/geometry/furniture';
import { finirLeGeste } from '../src/store/geste';
import { libelleDuRetour, phraseDeLaPose, phraseDuRetrait } from '../src/store/libelleDuGeste';
import { useScanStore } from '../src/store/scanStore';
import { MAQUETTE } from '../src/ui/maquette';

const SOL = -0.4;
const C = 12;
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({ id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: SOL + 1.25, roomId: 'r1', deuxFaces: true });
const MURS = [mur('n', 0, 0, C, 0), mur('e', C, 0, C, C), mur('s', C, C, 0, C), mur('w', 0, C, 0, 0)];
function meuble(id: string, modele: string, x: number, z: number, cap = 0, plus: object = {}): ObjectData {
  const m = catalogItem(modele)!;
  const [c, s] = [Math.cos((cap * Math.PI) / 180), Math.sin((cap * Math.PI) / 180)];
  return {
    id, category: m.category, modele, roomId: 'r1', width: m.w, depth: m.d, height: m.h, baseWidth: m.w, baseDepth: m.d,
    transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, SOL + (m.base ?? 0) + m.h / 2, z, 1], ...plus,
  } as ObjectData;
}
const st = () => useScanStore.getState();
const la = (id: string) => st().objects.find((o) => o.id === id)!;
const dessous = (o: ObjectData) => Math.round((o.transform[13] - o.height / 2 - SOL) * 1000) / 1000;
const cap = (o: ObjectData) => Math.round((Math.atan2(o.transform[2], o.transform[0]) * 180) / Math.PI);
/** Sa place vue de son meuble : la même quand il le suit. */
const vuDe = (o: ObjectData, p: ObjectData) => {
  const [dx, dz, c, s] = [o.transform[12] - p.transform[12], o.transform[14] - p.transform[14], p.transform[0], p.transform[2]];
  return [dx * c + dz * s, dz * c - dx * s, o.transform[13] - p.transform[13], Math.cos(((cap(o) - cap(p)) * Math.PI) / 180)].map((v) => v);
};
const poser = (objects: ObjectData[]) => {
  st().reset();
  useScanStore.setState({ walls: MURS, openings: [], objects, rooms: [{ id: 'r1', name: 'Séjour', floor: null }] as never });
};
const toucher = (cle: string) => la(st().addObject(catalogItem(cle)!, 6, 6, true));
/** Glisser au doigt, puis lâcher, comme la poignée du plan. */
let heure = 1e12;
const glisser = (id: string, x: number, z: number) => {
  // Une seconde plus tard : un autre geste, un autre « Annuler ».
  jest.spyOn(Date, 'now').mockReturnValue((heure += 1000));
  st().setObjectCenter(id, x, z, true);
  st().rangerMeuble(id, x, z);
  finirLeGeste();
};

describe('touché au catalogue, il va au meuble qui l’attend', () => {
  it.each([
    ['lampeChevet', ['lit140', 'commode', 'chevet'], 'chevet', 0.55],
    ['tvPied', ['buffet', 'meubleTv'], 'meubleTv', 0.4],
    ['barreDeSon', ['buffet', 'meubleTv'], 'meubleTv', 0.4],
    ['machineCafe', ['tableRepas', 'meubleBas80'], 'meubleBas80', 0.9],
    ['microOndes', ['tableRepas', 'meubleBas80'], 'meubleBas80', 0.9],
    ['corbeilleFruits', ['meubleBas80', 'tableRepas'], 'tableRepas', 0.75],
    ['vaseFleurs', ['buffet', 'tableRonde'], 'tableRonde', 0.75],
    ['livresPoses', ['tableRepas', 'tableBasse'], 'tableBasse', 0.45],
    ['ecran', ['tableRepas', 'bureau'], 'bureau', 0.75],
    ['ordinateur', ['tableRepas', 'bureau'], 'bureau', 0.75],
    ['lampeChevet', ['lit140'], null, 0],
    ['vaseFleurs', ['lit140', 'armoire', 'chaise'], null, 0],
  ])('%s parmi %j : %s', (cle, meubles, chez, hauteur) => {
    poser(meubles.map((m, i) => meuble(m, m, 2 + i * 3, 3)));
    const o = toucher(cle);
    expect(dessous(o)).toBeCloseTo(hauteur as number, 3);
    if (!chez) return;
    const [u, v] = vuDe(o, la(chez as string));
    expect(Math.abs(u) <= la(chez as string).width / 2 && Math.abs(v) <= la(chez as string).depth / 2).toBe(true);
    // Un seul geste : un seul « Annuler ».
    st().undo();
    expect(st().objects.map((x) => x.id)).toEqual(meubles);
  });

  it('deux lampes vont à deux chevets ; deux objets sur un plateau ne se traversent pas', () => {
    poser([meuble('a', 'chevet', 2, 3), meuble('b', 'chevet', 5, 3)]);
    const xs = [toucher('lampeChevet'), toucher('lampeChevet')].map((o) => o.transform[12]).sort();
    expect(xs).toEqual([2, 5]);
    poser([meuble('t', 'tableRepas', 4, 4)]);
    const [v, f] = [toucher('vaseFleurs'), toucher('corbeilleFruits')];
    expect(dessous(v)).toBe(0.75);
    expect(dessous(f)).toBe(0.75);
    expect(Math.hypot(v.transform[12] - f.transform[12], v.transform[14] - f.transform[14])).toBeGreaterThan(0.25);
  });
});

describe('glissé au doigt', () => {
  it('au-dessus d’un meuble, il s’y pose ; d’un meuble à l’autre, il change de hauteur ; à côté, il descend', () => {
    poser([meuble('chevet', 'chevet', 2, 3, 90), meuble('table', 'tableRepas', 6, 6), meuble('l', 'lampeChevet', 9, 9)]);
    glisser('l', 2, 3);
    expect([dessous(la('l')), cap(la('l'))]).toEqual([0.55, 90]);
    glisser('l', 6.3, 6.1);
    expect([dessous(la('l')), la('l').transform[12], la('l').transform[14]]).toEqual([0.75, 6.3, 6.1]);
    glisser('l', 9, 3);
    expect([dessous(la('l')), la('l').transform[12], la('l').transform[14]]).toEqual([0, 9, 3]);
    st().undo();
    expect(dessous(la('l'))).toBe(0.75);
  });

  it('au bord du plateau, il y reste entier', () => {
    poser([meuble('table', 'tableRepas', 6, 6), meuble('l', 'vaseFleurs', 9, 9)]);
    glisser('l', 6.79, 6);
    expect(la('l').transform[12]).toBeLessThanOrEqual(6.8 - 0.13 + 1e-6);
    expect(dessous(la('l'))).toBe(0.75);
  });

  it('lâché du catalogue au-dessus d’un meuble, il s’y pose', () => {
    poser([meuble('table', 'tableRepas', 6, 6)]);
    const o = la(st().addObject(catalogItem('bougies')!, 5.6, 6, false));
    expect([dessous(o), Math.round(o.transform[12] * 100) / 100]).toEqual([0.75, 5.6]);
  });

  it('choisi à plusieurs, il descend aussi quand il quitte son meuble', () => {
    poser([meuble('chevet', 'chevet', 2, 3), meuble('l', 'lampeChevet', 2, 3)]);
    st().rangerMeuble('l', 2, 3);
    st().deplacerMeubles(['l'], 1.5, 0, { ranger: true });
    expect(dessous(la('l'))).toBe(0);
  });

  it('une plante de sol, une chaise, un lit ne montent sur rien', () => {
    for (const cle of ['plante', 'chaise', 'lit140']) {
      poser([meuble('table', 'tableRepas', 6, 6), meuble('x', cle, 9, 9)]);
      glisser('x', 6, 6);
      expect(dessous(la('x'))).toBe(0);
    }
  });
});

it('sur une étagère garnie, rien ne se pose sur la plante ni sur les livres ; vide, il va sur la planche', () => {
  const glisse = (garniture: string) => {
    poser([meuble('e', 'etagereFlottante', 4, 4, 0, { attributes: [`Garniture:${garniture}`] }), meuble('o', 'vaseFleurs', 8, 8)]);
    glisser('o', 4, 4);
    return dessous(la('o'));
  };
  expect(['melange', 'livres', 'plantes', 'objets'].map(glisse).filter((h) => h > 1.35)).toEqual([]);
  expect(Math.abs(glisse('vide') - 1.33)).toBeLessThan(0.01);
});

describe('ce que dit l’app', () => {
  it('le meuble retiré emporte ce qu’il porte, et le dit ; « Annuler » nomme le meuble et rend les deux', () => {
    poser([meuble('chevet', 'chevet', 2, 3)]);
    const l = toucher('lampeChevet');
    const nom = (partis: string[]) => phraseDuRetrait(partis.map(la), { tous: st().objects, sol: SOL, rooms: st().rooms });
    expect(nom(['chevet'])).toBe('Table de chevet retirée, avec la lampe de chevet.');
    st().removeObject('chevet');
    expect(st().objects).toEqual([]);
    st().undo();
    expect(dessous(la(l.id))).toBe(0.55);
    poser([meuble('c', 'commode', 4, 3)]);
    toucher('lampeChevet');
    toucher('cadrePose');
    expect(nom(['c'])).toBe('Commode retirée, avec les 2 objets posés dessus.');
  });

  it('le geste annulé porte le nom du meuble, pas « 2 meubles »', () => {
    poser([meuble('chevet', 'chevet', 2, 3)]);
    toucher('lampeChevet');
    glisser('chevet', 6, 6);
    const avant = st().objects;
    st().undo();
    expect(libelleDuRetour('moveObject:chevet', { avant, apres: st().objects, sol: SOL, rooms: st().rooms })).toBe('déplacement de la table de chevet');
  });
});

it.each([
  ['lampeChevet', 'Chambre', 'chevet', 'Lampe de chevet posée sur la table de chevet : Chambre'],
  ['bougies', '', 'tableRepas', 'Bougies posées sur la table à manger'],
  ['vaseFleurs', 'Séjour', null, 'Vase de fleurs posé au sol : Séjour. Glissez-le sur un meuble.'],
  ['serviettes', '', null, 'Serviettes pliées posées au sol. Glissez-les sur un meuble.'],
])('la pose de « %s » dans « %s » sur %s se dit', (cle, piece, sur, voulu) => {
  expect(phraseDeLaPose(catalogItem(cle)!, piece, { sur: sur ? meuble('m', sur, 0, 0) : null })).toBe(voulu);
});

describe('les autres meubles', () => {
  it('un objet posé n’arrête pas son meuble, et une télé relevée reste quand son meuble part', () => {
    const tele = { ...meuble('tv', 'tvPied', 3, 3), modele: undefined, category: 'television' } as ObjectData;
    tele.transform = [...tele.transform];
    tele.transform[13] = SOL + 0.42 + tele.height / 2;
    poser([meuble('m', 'meubleTv', 3, 3), tele]);
    glisser('m', 8, 8);
    expect(Math.hypot(...vuDe(la('tv'), la('m')).slice(0, 2))).toBeLessThan(0.01);
    st().removeObject('m');
    expect(la('tv')).toBeTruthy();
  });

  it('tout le monde choisi et déplacé ensemble : il ne part pas deux fois plus loin', () => {
    poser([meuble('c', 'chevet', 2, 3)]);
    const l = toucher('lampeChevet');
    const avant = vuDe(l, la('c'));
    st().deplacerMeubles(['c', l.id], 1, 1, { ranger: true });
    expect(la('c').transform[12]).toBeCloseTo(3, 3);
    vuDe(la(l.id), la('c')).forEach((v, i) => expect(v).toBeCloseTo(avant[i], 3));
  });
});

/**
 * LE TABLEAU ENTIER : chaque objet sur chaque meuble qui le porte, et chaque
 * geste sur ce meuble. Le plateau se retrouve après chacun.
 */
const OBJETS = ['lampeChevet', 'lampeBureau', 'ecran', 'imprimante', 'microOndes', 'tvPied', 'barreDeSon', 'ordinateur', 'machineCafe', 'bouilloire', 'grillePain', 'corbeilleFruits', 'vaseFleurs', 'petitePlante', 'livresPoses', 'bougies', 'cadrePose', 'enceinte', 'serviettes', 'panierTresse', 'boiteRangement', 'coussins', 'plaid', 'vaisselle'];
/** Le meuble, la hauteur de son plateau, et celui qui le remplace. */
const PORTEURS: [string, number, string, number][] = [
  ['chevet', 0.55, 'boutCanape', 0.45], ['commode', 1, 'commodeLarge', 0.8], ['buffet', 0.85, 'console', 0.8], ['meubleTv', 0.4, 'buffet', 0.85],
  ['meubleTvSuspendu', 0.65, 'meubleTv', 0.4], ['console', 0.8, 'commode', 1], ['tableBasse', 0.45, 'tableBasseGalet', 0.38], ['tableRepas', 0.75, 'tableRonde', 0.75],
  ['tableHaute', 1.05, 'tableRepas', 0.75], ['bureau', 0.75, 'bureauDebout', 1.1], ['meubleBas80', 0.9, 'meubleBas120', 0.9], ['ilot', 0.9, 'ilotRepas', 0.9], ['ll', 0.85, 'sl', 0.85],
];

describe.each(PORTEURS)('sur « %s »', (cle, haut, autre, autreHaut) => {
  const pareil = (a: number[], b: number[]) => a.every((v, i) => Math.abs(v - b[i]) < 0.003);
  it('chaque objet le suit : déplacé, tourné, copié, remplacé, retiré, annulé, relu, en 3D', () => {
    const portes: string[] = [];
    for (const quoi of OBJETS) {
      const dire = (geste: string, ok: unknown, voulu: unknown) => expect({ quoi, geste, ok }).toEqual({ quoi, geste, ok: voulu });
      poser([meuble('p', cle, 4, 4)]);
      const id = st().addObject(catalogItem(quoi)!, 4, 4, false);
      // Trop large pour lui : il reste à sa hauteur d'avant, ou au sol.
      if (Math.abs(dessous(la(id)) - haut) > 0.002) continue;
      portes.push(quoi);
      const place = vuDe(la(id), la('p'));
      const suit = (geste: string) => dire(geste, pareil(vuDe(la(id), la('p')), place), true);
      glisser('p', 7, 5);
      suit('déplacé');
      st().undo();
      suit('annulé');
      dire('annulé, d’un seul coup', la('p').transform[12], 4);
      st().redo();
      suit('refait');
      st().rotateObject('p');
      dire('tourné : il a tourné', Math.abs(cap(la('p'))), 90);
      suit('tourné');
      st().setObjectYaw('p', 0.5);
      suit('tourné au doigt');
      // Étiré par le côté : il garde sa part du plateau, à sa hauteur.
      const copie = st().dupliquerMeuble('p')!;
      const jumeau = st().objects.find((o) => o.id !== 'p' && o.id !== id && o.id !== copie)!;
      dire('copié', jumeau && pareil(vuDe(jumeau, la(copie)), place), true);
      st().undo();
      dire('copie annulée', st().objects.map((o) => o.id), ['p', id]);
      st().remplacerMeuble('p', catalogItem(autre)!);
      const h = dessous(la(id));
      // Le plateau du remplaçant, ou le sol si l'objet n'y tient pas.
      dire('remplacé', Math.abs(h - autreHaut) < 0.002 || Math.abs(h) < 0.002, true);
      st().undo();
      suit('remplacement annulé');
      st().commitCurrent();
      st().openSave(st().currentSaveId!);
      suit('fermé et rouvert');
      glisser('p', 4, 8);
      suit('déplacé après réouverture');
      const scene = buildScene(st().walls, [], st().objects, { palette: MAQUETTE, rooms: st().rooms as never, showSurfaces: true });
      const pose = scene.meubles!.find((x) => x.id === id)!;
      dire('en 3D', Math.round(pose.yb * 100) / 100, Math.round(haut * 100) / 100);
      dire('en 2D', symboleDuMeuble(la(id).category, 0.3, 0.3, undefined, quoi).traits.length > 0, true);
      const avant = st().objects;
      st().removeObject('p');
      dire('retiré', st().objects, []);
      st().undo();
      dire('retrait annulé', st().objects.map((o) => o.transform), avant.map((o) => o.transform));
    }
    expect(portes.length).toBeGreaterThanOrEqual(15);
  });
});

it('le tableau connaît tous les petits objets du catalogue', () => {
  const objets = CATALOG_ITEMS.filter((i) => i.category === 'objet').map((i) => i.key);
  expect(objets.filter((k) => !OBJETS.includes(k))).toEqual([]);
});

/*
  Constat : le catalogue pose un micro-ondes à un mètre, un plan de travail finit à
  quatre-vingt-dix. Chaque article qui a une hauteur au catalogue et se pose sur un
  meuble, sur chacun de ceux qui l'attendent, par les voies qui ne passent pas par la main.
*/
describe('à la hauteur du plateau, pas à celle du catalogue', () => {
  const COUPLES: [string, string][] = [
    ['microOndes', 'meubleBas80'], ['microOndes', 'lv'], ['microOndes', 'buffet'], ['tvPied', 'meubleTv'], ['barreDeSon', 'meubleTv'],
    ['ecran', 'bureau'], ['ecran', 'bureau160'], ['ecran', 'bureauEnfant'], ['lampeBureau', 'bureau'], ['imprimante', 'bureau'], ['lampeChevet', 'chevet'], ['lampeChevet', 'boutCanape'],
  ].filter(([, s]) => catalogItem(s)) as [string, string][];
  const ecart = (objets: ObjectData[], id: string, sur: string) => {
    const [o, p] = [objets.find((x) => x.id === id)!, objets.find((x) => x.id === sur)!];
    return dessous(o) - dessous(p) - p.height;
  };
  const relu = (objects: ObjectData[]) => {
    poser(objects);
    st().commitCurrent();
    st().openSave(st().currentSaveId!);
    return st().objects;
  };

  it.each(COUPLES)('%s sur %s : un plan d’hier se rouvre posé', (objet, sur) => {
    const objets = relu([meuble('p', sur, 4, 4, 30), meuble('o', objet, 4, 4, 30)]);
    // Le bureau d'enfant monte à 86 cm par son casier ; on y écrit à soixante.
    const plateau = sur === 'bureauEnfant' ? 0.6 : catalogItem(sur)!.h;
    expect(dessous(objets.find((x) => x.id === 'o')!)).toBeCloseTo(plateau, 2);
  });

  it('une hauteur réglée à la main, ou loin d’un meuble, ne change pas', () => {
    const regle = meuble('o', 'microOndes', 4, 4);
    regle.transform[13] += 0.015;
    const objets = relu([meuble('p', 'meubleBas80', 4, 4), regle, meuble('seul', 'microOndes', 8, 8)]);
    expect(dessous(objets.find((x) => x.id === 'o')!)).toBeCloseTo(1.015, 3);
    expect(dessous(objets.find((x) => x.id === 'seul')!)).toBeCloseTo(1, 3);
  });

  it('une idée de meubles pose l’écran sur le bureau', () => {
    poser([]);
    const item = (cle: string, cx: number) => { const c = catalogItem(cle)!; return { cle, cx, cz: 3, yaw: 0, width: c.w, depth: c.d, bas: c.base ?? 0, haut: (c.base ?? 0) + c.h }; };
    const plan = { walls: MURS, openings: [], rooms: [{ id: 'r1', name: 'Bureau' }], parts: [{ roomId: 'r1', walls: MURS }], objects: [] };
    const pose = poseDeLIdee(plan as never, { partent: [] } as never, 'r1', { poses: [item('bureau160', 3), item('ecran', 3)] } as never);
    expect(Math.abs(ecart(pose.ajouter, 'mb-idee-essai-1', 'mb-idee-essai-0'))).toBeLessThan(0.002);
  });
});
