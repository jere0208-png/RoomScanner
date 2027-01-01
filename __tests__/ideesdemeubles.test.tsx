/**
 * LES IDÉES DE MEUBLES — vote 49. Le moteur, la règle de la pièce déjà meublée,
 * un seul « Annuler », et la page : ce qu'on voit, ce qu'on touche, ce que le
 * plan reçoit.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Text } from 'react-native';
import type { ObjectData } from 'react-native-room-scan';
import TestRenderer, { act } from 'react-test-renderer';
import { DecorSheet } from '../src/components/DecorSheet';
import { IdeesMeublesSheet } from '../src/components/IdeesMeublesSheet';
import { Iso3DView } from '../src/components/Iso3DView';
import { pointInPolygon } from '../src/geometry/appearance';
import { roomParts, type Pt } from '../src/geometry/floorplan';
import { CATALOGUE } from '../src/geometry/catalogue';
import { proposerMeubles, roleDe, type PieceAVivre } from '../src/geometry/ideesDeMeubles';
import { estFixe, lirePieceAVivre, poseDeLIdee, repondAUnBesoin, vientDUneIdee, type PlanAMeubler, type PoseDeMeubles } from '../src/geometry/pieceAVivre';
import { CLES_DES_LOGEMENTS } from '../src/data/logements';
import { estVerrouille } from '../src/geometry/alignement';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const plan = (): PlanAMeubler => {
  const s = st();
  return { walls: s.walls, openings: s.openings, rooms: s.rooms, parts: roomParts(s.walls, s.rooms), objects: s.objects };
};
const sejour = () => st().rooms.find((r) => /s[ée]jour|salon/i.test(r.name))!.id;
const chambre = () => st().rooms.find((r) => /chambre/i.test(r.name))!.id;
const chez = (id: string) => st().objects.filter((o) => o.roomId === id);
const vider = (id: string) => act(() => useScanStore.setState({ objects: st().objects.filter((o) => o.roomId !== id) }));
/** La énième idée, posée par le magasin. */
const poser = (id: string, n = 0, garder = true) => {
  const lue = lirePieceAVivre(plan(), id, garder)!;
  const idee = proposerMeubles(lue.piece)[n];
  act(() => st().poserMeubles(poseDeLIdee(plan(), lue, id, idee)));
  return idee;
};

beforeEach(() => {
  act(() => {
    st().reset();
    st().ouvrirExemple();
    useScanStore.setState({ dirty: true, scanName: 'Chantier' });
    st().commitCurrent();
  });
});

const carre = (l: number, p: number): Pt[] => [{ x: 0, z: 0 }, { x: l, z: 0 }, { x: l, z: p }, { x: 0, z: p }];
const piece = (l: number, p: number, usage: PieceAVivre['usage'], o: Partial<PieceAVivre> = {}): PieceAVivre => ({
  contour: carre(l, p),
  // La porte en bas à gauche, et la place de son battant ; la fenêtre en face.
  portes: [{ a: { x: 0.3, z: p }, b: { x: 1.13, z: p } }],
  zones: [[{ x: 0.3, z: p - 0.83 }, { x: 1.13, z: p - 0.83 }, { x: 1.13, z: p }, { x: 0.3, z: p }]],
  fenetres: [{ a: { x: l / 2 - 0.6, z: 0 }, b: { x: l / 2 + 0.6, z: 0 }, bas: 0.95 }],
  meubles: [],
  usage,
  hauteur: 2.5,
  ...o,
});

describe('quoi mettre, et comment vivre la pièce', () => {
  it.each([
    ['sejour', 5, 4, /^canape/], ['chambre', 3.6, 3.2, /^lit/], ['bureau', 3.2, 3, /^bureau/], ['entree', 2.6, 1.8, /./], ['sdb', 2.8, 2.4, /^(douche|baignoire)/],
  ] as const)('%s : au moins trois idées différentes, chacune avec ce que la pièce demande', (usage, l, p, cle) => {
    const idees = proposerMeubles(piece(l, p, usage));
    expect(idees.length).toBeGreaterThanOrEqual(3);
    expect(new Set(idees.map((i) => i.nom)).size).toBe(idees.length);
    expect(idees.slice(0, 2).every((i) => i.poses.some((m) => cle.test(m.cle)))).toBe(true);
  });

  it('chaque meuble est dans la pièce, sous le plafond, et jamais dans la porte', () => {
    for (const p of [piece(5, 4, 'sejour'), piece(3.6, 3.2, 'chambre'), piece(3.4, 2.6, 'cuisine'), piece(3.2, 3, 'enfant', { hauteur: 2.1 })]) {
      for (const i of proposerMeubles(p)) {
        for (const m of i.poses) {
          expect(pointInPolygon({ x: m.cx, z: m.cz }, p.contour)).toBe(true);
          expect(m.haut).toBeLessThanOrEqual(p.hauteur + 0.01);
          if (m.haut > 0.05 && m.bas < 1.9) expect(pointInPolygon({ x: m.cx, z: m.cz }, p.zones[0])).toBe(false);
        }
      }
    }
  });

  it('une table a des chaises en nombre pair, et la carte dit le vrai nombre de places', () => {
    for (const i of proposerMeubles(piece(6, 4.5, 'sejour'))) {
      const sieges = i.poses.filter((m) => /^(chaise|tabouret)/.test(m.cle)).length;
      if (i.poses.some((m) => /^table(Repas|Ronde|Ovale|Extensible)/.test(m.cle))) expect(sieges % 2).toBe(0);
      const dites = /(\d+) places?/.exec(i.detail);
      if (dites) expect(Number(dites[1])).toBe(sieges);
    }
  });

  it('un placard sans place n’a aucune idée, plutôt qu’une mauvaise', () => {
    expect(proposerMeubles(piece(0.9, 0.8, 'rangement'))).toEqual([]);
  });
});

describe('quand la pièce est déjà meublée', () => {
  it('tout reste, et l’idée vient autour', () => {
    const avant = st().objects;
    poser(sejour());
    for (const o of avant) expect(st().objects).toContainEqual(o);
    expect(st().objects.length).toBeGreaterThan(avant.length);
  });

  it('autour des siens, la carte dit ce que l’idée apporte, et rien que cela', () => {
    for (const i of proposerMeubles(lirePieceAVivre(plan(), sejour())!.piece)) {
      // La table et ses chaises étaient déjà là : « 4 places » ne distinguait aucune carte.
      expect(i.detail).not.toMatch(/places/);
      expect(i.detail).toMatch(/^avec une? /);
    }
  });

  it('« Garder mes meubles » éteint : ses meubles partent, la cuisine et le verrouillé restent', () => {
    const fauteuil = chez(sejour()).find((o) => /sofa|canape/.test(o.category + (o.modele ?? '')))!;
    act(() => st().verrouillerMeuble(fauteuil.id, true));
    const cuisine = chez(sejour()).filter((o) => /^(oven|stove|sink|refrigerator|dishwasher)$/.test(o.category)).map((o) => o.id);
    expect(cuisine.length).toBeGreaterThan(0);
    const lue = lirePieceAVivre(plan(), sejour(), false)!;
    expect(lue.siens).toBeGreaterThan(0);
    expect(lue.partent).toHaveLength(lue.siens);
    for (const id of [fauteuil.id, ...cuisine]) expect(lue.partent).not.toContain(id);
    poser(sejour(), 0, false);
    for (const id of [fauteuil.id, ...cuisine]) expect(st().objects.some((o) => o.id === id)).toBe(true);
    for (const id of lue.partent) expect(st().objects.some((o) => o.id === id)).toBe(false);
  });

  it('un meuble que le scan a reconnu compte pour ce qu’il est : le meuble bas reste, le buffet tient son rôle', () => {
    vider(sejour());
    const pts = plan().parts.find((p) => p.roomId === sejour())!.surface!.pts;
    const pose = (id: string, devine: string, x: number, z: number): ObjectData =>
      ({ id, category: 'storage', devine, roomId: sejour(), width: 1.2, depth: 0.45, height: 0.9, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0.45, z, 1] }) as ObjectData;
    const [x, z] = [(pts[0].x + pts[2].x) / 2, (pts[0].z + pts[2].z) / 2];
    act(() => useScanStore.setState({ objects: [...st().objects, pose('bas', 'meubleBas', x, z), pose('buf', 'buffet', x, z + 1)] }));
    const lue = lirePieceAVivre(plan(), sejour(), false)!;
    expect(lue.partent).toEqual(['buf']);
    expect(lirePieceAVivre(plan(), sejour())!.piece.meubles.map((m) => m.cle).sort()).toEqual(['buffet', 'meubleBas']);
  });

  it('tout siège, lit, table ou télé du catalogue tient un rôle ; ce qui est au mur par nature reste', () => {
    const articles = CATALOGUE.flatMap((f) => f.items);
    const sansRole = articles.filter((i) => /^(sofa|chair|table|bed|television|tapis|plante)$/.test(i.category) && !estFixe({ category: i.category, modele: i.key } as ObjectData)
      && !roleDe({ cle: i.key, category: i.category, width: i.w, depth: i.d, bas: 0, haut: i.h, cx: 0, cz: 0, yaw: 0 }));
    expect(sansRole.map((i) => i.key).sort()).toEqual(['barreDeSon', 'chaiseHaute', 'petitePlante']); // posée, elle suit son meuble
    const partent = articles.filter((i) => /^(rideau|cadre|miroir)$/.test(i.category) && !estFixe({ category: i.category, modele: i.key } as ObjectData));
    expect(partent.map((i) => i.key)).toEqual([]);
  });

  it('vote 52 : tout le catalogue, article par article : ce qui répond à un besoin reste, et le nombre compte ce qui part', () => {
    vider(sejour());
    const nu = st().objects;
    const pts = plan().parts.find((p) => p.roomId === sejour())!.surface!.pts;
    const [x, z] = [(pts[0].x + pts[2].x) / 2, (pts[0].z + pts[2].z) / 2];
    const restent: string[] = [];
    const seul = (o: Partial<ObjectData>) => {
      useScanStore.setState({ objects: [...nu, { id: 'o', roomId: sejour(), transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0.5, z, 1], ...o } as ObjectData] });
      const lue = lirePieceAVivre(plan(), sejour(), false)!;
      expect([o.modele, lue.siens]).toEqual([o.modele, lue.partent.length]);
      expect(lirePieceAVivre(plan(), sejour(), true)!.partent).toEqual([]);
      return lue.partent.length === 0;
    };
    for (const i of CATALOGUE.flatMap((f) => f.items)) {
      const o = { category: i.category, modele: i.key, width: i.w, depth: i.d, height: i.h };
      const reste = seul(o);
      // Le même, reconnu par le scan : même règle.
      expect([i.key, seul({ ...o, modele: undefined, devine: i.key })]).toEqual([i.key, reste]);
      if (reste && !estFixe(o)) restent.push(i.key);
    }
    expect(restent.sort()).toEqual(['arbreChat', 'chaiseHaute', 'fauteuilRoulant', 'litBebe', 'litMedical', 'panierChien', 'tableLanger']);
    // Le scan ne dit que « lit » : aux mesures d'un berceau il reste, un vrai lit part.
    expect(seul({ category: 'bed', width: 0.66, depth: 1.26, height: 0.9 })).toBe(true);
    expect(seul({ category: 'bed', width: 0.9, depth: 2, height: 0.5 })).toBe(false);
  });

  it('vote 52 : un canapé, un lit médicalisé, un fauteuil roulant et un panier : le bouton dit un meuble, et un seul part', () => {
    vider(chambre());
    const pts = plan().parts.find((p) => p.roomId === chambre())!.surface!.pts;
    const [x, z] = [(pts[0].x + pts[2].x) / 2, (pts[0].z + pts[2].z) / 2];
    const un = (modele: string, dx: number, dz: number) => {
      const i = CATALOGUE.flatMap((f) => f.items).find((a) => a.key === modele)!;
      return { id: modele, category: i.category, modele, roomId: chambre(), width: i.w, depth: i.d, height: i.h, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x + dx, i.h / 2, z + dz, 1] } as ObjectData;
    };
    act(() => useScanStore.setState({ objects: [...st().objects, un('litMedical', -0.6, -0.3), un('fauteuilRoulant', 0.7, 0.9), un('panierChien', 0.8, -0.8), un('pouf', -0.9, 1.1)] }));
    const avant = st().objects;
    const lue = lirePieceAVivre(plan(), chambre(), false)!;
    expect([lue.siens, lue.partent]).toEqual([1, ['pouf']]);
    const idee = proposerMeubles(lue.piece)[0];
    act(() => st().poserMeubles(poseDeLIdee(plan(), lue, chambre(), idee)));
    for (const id of ['litMedical', 'fauteuilRoulant', 'panierChien']) expect(st().objects).toContainEqual(avant.find((o) => o.id === id));
    expect(st().objects.some((o) => o.id === 'pouf')).toBe(false);
    // Le lit du malade est le lit de la pièce : l'idée n'en ajoute pas un second.
    expect(idee.poses.filter((m) => /^lit/.test(m.cle))).toEqual([]);
    act(() => st().undo());
    expect(st().objects).toEqual(avant);
  });

  it('le tableau des cas : chaque pièce de chaque logement tout prêt, garder ou remplacer ; posé, annulé, rouvert', () => {
    const lignes: Record<string, number> = {};
    for (const cle of ['exemple', ...CLES_DES_LOGEMENTS] as const) {
      const ouvrir = () => act(() => { st().reset(); if (cle === 'exemple') st().ouvrirExemple(); else st().ouvrirLogement(cle); });
      ouvrir();
      for (const r of st().rooms) for (const garder of [true, false]) {
        const lue = lirePieceAVivre(plan(), r.id, garder);
        const idees = lue ? proposerMeubles(lue.piece).slice(0, 3) : [];
        const cas = `${garder ? 'garder' : 'remplacer'} ${idees.length ? 'avec idées' : 'aucune idée'}`;
        lignes[cas] = (lignes[cas] ?? 0) + 1;
        for (const idee of idees) {
          const avant = st().objects;
          const pose = poseDeLIdee(plan(), lue!, r.id, idee);
          act(() => st().poserMeubles(pose));
          const partis = avant.filter((o) => !st().objects.some((x) => x.id === o.id));
          expect(partis.filter((o) => estFixe(o) || repondAUnBesoin(o) || estVerrouille(o) || o.roomId !== r.id)).toEqual([]);
          if (garder) expect(partis.filter((o) => !vientDUneIdee(o))).toEqual([]);
          act(() => st().undo());
          expect(st().objects).toEqual(avant);
        }
      }
      // Enregistré puis rouvert, le meuble d'une idée est toujours celui d'une idée.
      const r = st().rooms.find((x) => proposerMeubles(lirePieceAVivre(plan(), x.id, false)!.piece).length)!;
      poser(r.id, 0, false);
      const nes = chez(r.id).filter(vientDUneIdee).length;
      expect(nes).toBeGreaterThan(0);
      act(() => { useScanStore.setState({ dirty: true, scanName: `Plan ${cle}` }); st().commitCurrent(); });
      const id = st().currentSaveId!;
      act(() => st().openSave(id));
      expect(chez(r.id).filter(vientDUneIdee)).toHaveLength(nes);
    }
    // Aujourd'hui : 15 pièces sur 18 autour des meubles, 18 sur 18 en les remplaçant ; trois pièces pleines n'ont rien, et l'écran le dit.
    expect(lignes['remplacer aucune idée'] ?? 0).toBe(0);
    expect(lignes['garder avec idées']).toBeGreaterThanOrEqual(12);
  });

  it('une seconde idée remplace la première', () => {
    vider(chambre());
    poser(chambre(), 0);
    const premiers = chez(chambre()).map((o) => o.id);
    expect(lirePieceAVivre(plan(), chambre())!.siens).toBe(0);
    const idee = poser(chambre(), 1);
    expect(chez(chambre())).toHaveLength(idee.poses.length);
    expect(chez(chambre()).some((o) => premiers.includes(o.id))).toBe(false);
  });

  it('déplacé ou recoloré, le meuble d’une idée devient le sien', () => {
    vider(chambre());
    poser(chambre(), 0);
    const [a, b] = chez(chambre());
    act(() => st().setObjectCenter(a.id, a.transform[12] + 0.3, a.transform[14] + 0.2, true));
    act(() => useScanStore.setState({ objects: st().objects.map((o) => (o.id === b.id ? { ...o, teinte: '#A03050' } : o)) }));
    const lue = lirePieceAVivre(plan(), chambre())!;
    expect(lue.siens).toBe(2);
    expect(lue.partent).not.toContain(a.id);
    expect(lue.partent).not.toContain(b.id);
  });

  it('un seul « Annuler » rend tout, et l’ambiance de la pièce habille les nouveaux', () => {
    act(() => st().appliquerAmbiance([sejour()], 'sauge', 'chene'));
    const avant = st().objects;
    poser(sejour(), 0, false);
    const canape = chez(sejour()).find((o) => vientDUneIdee(o) && /^canape/.test(o.modele ?? ''))!;
    expect(canape.accord?.teinte).toMatch(/^#/);
    expect(st().objects).not.toEqual(avant);
    expect(chez(sejour()).filter(vientDUneIdee).length).toBeGreaterThan(0);
    act(() => st().undo());
    expect(st().objects).toEqual(avant);
  });
});

describe('la page', () => {
  let t: TestRenderer.ReactTestRenderer;
  const touches = () => t.root.findAll((n) => typeof n.type !== 'string' && typeof n.props.onPress === 'function' && !!n.props.accessibilityLabel);
  const noms = () => [...new Set(touches().map((x) => x.props.accessibilityLabel as string))];
  const touche = (nom: string | RegExp) => {
    const b = touches().find((x) => (typeof nom === 'string' ? x.props.accessibilityLabel === nom : nom.test(x.props.accessibilityLabel)));
    if (!b) throw new Error(`Pas de ${nom} parmi ${noms().join(' | ')}`);
    return b;
  };
  const appuyer = (nom: string | RegExp) => act(() => { touche(nom).props.onPress(); });
  const reflechir = () => { for (let i = 0; i < 400 && jest.getTimerCount() > 0; i++) act(() => { jest.advanceTimersByTime(5); }); };
  const vue = () => t.root.findByType(Iso3DView).props;
  const ouvrir = (id: string, o: Partial<React.ComponentProps<typeof IdeesMeublesSheet>> = {}) => {
    const onPoser = jest.fn<void, [PoseDeMeubles]>();
    const onClose = jest.fn();
    act(() => { t = TestRenderer.create(<IdeesMeublesSheet roomId={id} plan={plan()} onPoser={onPoser} onClose={onClose} {...o} />); });
    reflechir();
    return { onPoser, onClose };
  };
  const cartes = () => touches().filter((x) => x.props.accessibilityState?.selected !== undefined);
  const prise = () => cartes().find((x) => x.props.accessibilityState.selected)!.props.accessibilityLabel as string;
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => { act(() => t?.unmount()); jest.useRealTimers(); });

  it('s’ouvre sur « Ma pièce », montrée telle qu’elle est, et la garder n’écrit rien', () => {
    const avant = st().objects;
    const { onPoser, onClose } = ouvrir(sejour());
    expect(prise()).toMatch(/^Ma pièce/);
    expect(vue().meublesEssai ?? null).toBeNull();
    expect(vue().focusRoomId).toBe(sejour());
    appuyer('Garder ma pièce');
    expect(onPoser).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(st().objects).toBe(avant);
  });

  it('une carte change la maquette sous le même angle ; le bouton pose ce qu’on voit', () => {
    vider(chambre());
    const { onPoser } = ouvrir(chambre());
    const angle = vue().value;
    const carte = cartes().find((x) => !/^Ma pièce/.test(x.props.accessibilityLabel))!.props.accessibilityLabel;
    appuyer(carte);
    expect(prise()).toBe(carte);
    act(() => { jest.advanceTimersByTime(5000); });
    expect(vue().value).toEqual(angle);
    const montres = vue().meublesEssai as ObjectData[];
    appuyer('Mettre ces meubles');
    const pose = onPoser.mock.calls[0][0];
    expect(pose.ajouter.length).toBeGreaterThan(0);
    for (const o of pose.ajouter) expect(montres).toContainEqual(o);
    expect(chez(chambre())).toHaveLength(0);
  });

  it('« Garder mes meubles » n’existe que s’il y en a ; éteint, le bouton dit combien partent', () => {
    vider(chambre());
    ouvrir(chambre());
    expect(noms()).not.toContain('Garder mes meubles');
    act(() => t.unmount());
    const siens = lirePieceAVivre(plan(), sejour())!.siens;
    ouvrir(sejour());
    expect(touche('Garder mes meubles').props.accessibilityState.checked).toBe(true);
    appuyer('Garder mes meubles');
    reflechir();
    appuyer(cartes().find((x) => !/^Ma pièce/.test(x.props.accessibilityLabel))!.props.accessibilityLabel);
    expect(noms()).toContain(`Remplacer mes ${siens} meubles`);
  });

  it('« D’autres idées » en montre trois nouvelles, et sa pièce reste là', () => {
    vider(chambre());
    ouvrir(chambre());
    const avant = cartes().map((x) => x.props.accessibilityLabel);
    appuyer('D’autres idées');
    const apres = cartes().map((x) => x.props.accessibilityLabel);
    const neuves = apres.filter((x) => !/^Ma pièce/.test(x));
    expect(neuves.length).toBeGreaterThan(0);
    for (const n of neuves) expect(avant).not.toContain(n);
    expect(prise()).toMatch(/^Ma pièce/);
  });

  it('une pièce où rien ne tient le dit', () => {
    // Un grand meuble verrouillé tient toute la chambre.
    const [o] = chez(chambre());
    vider(chambre());
    const pts = plan().parts.find((p) => p.roomId === chambre())!.surface!.pts;
    const [xs, zs] = [pts.map((p) => p.x), pts.map((p) => p.z)];
    const milieu = (v: number[]) => (Math.min(...v) + Math.max(...v)) / 2;
    const transform = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, milieu(xs), o.transform[13], milieu(zs), 1];
    const geant = { ...o, width: Math.max(...xs) - Math.min(...xs) - 0.1, depth: Math.max(...zs) - Math.min(...zs) - 0.1, height: 2.2, transform, modele: undefined } as ObjectData;
    act(() => useScanStore.setState({ objects: [...st().objects, geant] }));
    act(() => st().verrouillerMeuble(geant.id, true));
    const onUnParUn = jest.fn();
    ouvrir(chambre(), { onUnParUn });
    expect(t.root.findAllByType(Text).some((x) => /Aucune idée ne tient/.test([x.props.children].flat().join('')))).toBe(true);
    expect(new Set(cartes().map((x) => x.props.accessibilityLabel)).size).toBe(1);
    expect(noms()).toContain('Garder ma pièce');
    appuyer('Choisir un par un');
    expect(onUnParUn).toHaveBeenCalledTimes(1);
  });

  it('« Décorer » : la tuile Meubles d’une pièce vide mène aux idées ; meublée, une carte y mène', () => {
    vider(chambre());
    const onIdees = jest.fn();
    // jest grossit les textes deux fois : la valeur d'une tuile ne s'affiche qu'à la taille courante.
    jest.spyOn(jest.requireActual('react-native'), 'useWindowDimensions').mockReturnValue({ width: 393, height: 852, scale: 3, fontScale: 1 });
    act(() => { t = TestRenderer.create(<DecorSheet visible onClose={jest.fn()} pieceInitiale={chambre()} onIdees={onIdees} />); });
    expect(t.root.findAllByType(Text).some((x) => x.props.children === 'Des idées')).toBe(true);
    appuyer('Meubles');
    expect(onIdees).toHaveBeenLastCalledWith(chambre());
    act(() => t.unmount());
    act(() => { t = TestRenderer.create(<DecorSheet visible onClose={jest.fn()} pieceInitiale={sejour()} onIdees={onIdees} />); });
    appuyer('Meubles');
    appuyer('Des idées de meubles');
    expect(onIdees).toHaveBeenLastCalledWith(sejour());
  });
});
