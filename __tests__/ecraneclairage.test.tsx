/**
 * LA PAGE DES IDÉES D'ÉCLAIRAGE, et le réglage d'un luminaire — ce qu'on voit,
 * ce qu'on touche, ce que le plan reçoit.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { EclairageSheet, STYLES_DE_LUMIERE } from '../src/components/EclairageSheet';
import { Iso3DView } from '../src/components/Iso3DView';
import { VignetteLuminaire } from '../src/components/VignetteLuminaire';
import { LuminaireDuPlan } from '../src/components/LuminaireSheet';
import { luminance } from '../src/geometry/appearance';
import { planFrameAngle, roomParts } from '../src/geometry/floorplan';
import { modeleDe } from '../src/geometry/luminaires';
import { avecLaPose, lirePieceAEclairer, poseDeLaProposition, seRemplace, type PlanAEclairer, type PoseDEclairage } from '../src/geometry/pieceAEclairer';
import { fixturePlacement } from '../src/geometry/nfc15100';
import { proposerEclairage } from '../src/geometry/propositionsLumiere';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { installer } from '../tools/placement-elec/installer';
import { bandeFranche } from '../src/ui/bandeFranche';
import { MAQUETTE, soiree } from '../src/ui/maquette';

const st = () => useScanStore.getState();
const plan = (): PlanAEclairer => {
  const s = st();
  return { walls: s.walls, openings: s.openings, rooms: s.rooms, parts: roomParts(s.walls, s.rooms), objects: s.objects, fixtures: s.fixtures, ceiling: s.ceiling, trame: planFrameAngle(s.walls) };
};
const textes = (t: TestRenderer.ReactTestRenderer) => t.root.findAllByType(Text).map((x) => [x.props.children].flat().join(''));
const boutons = (t: TestRenderer.ReactTestRenderer) =>
  t.root.findAll((n) => typeof n.type !== 'string' && n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function' && !!n.props.accessibilityLabel);
const bouton = (t: TestRenderer.ReactTestRenderer, nom: string | RegExp) => {
  const b = boutons(t).find((x) => (typeof nom === 'string' ? x.props.accessibilityLabel === nom : nom.test(x.props.accessibilityLabel)));
  if (!b) throw new Error(`Pas de bouton ${nom} parmi ${[...new Set(boutons(t).map((x) => x.props.accessibilityLabel))].join(' | ')}`);
  return b;
};
const appuyer = (t: TestRenderer.ReactTestRenderer, nom: string | RegExp) => act(() => { bouton(t, nom).props.onPress(); });
let t: TestRenderer.ReactTestRenderer;
const monter = (e: React.ReactElement) => act(() => { t = TestRenderer.create(e); });

beforeEach(() => {
  jest.useFakeTimers();
  act(() => {
    st().reset();
    st().ouvrirExemple();
    useScanStore.setState({ dirty: true, scanName: 'Chantier' });
    st().commitCurrent();
  });
});
afterEach(() => {
  act(() => t?.unmount());
  jest.useRealTimers();
});

describe('la page des idées', () => {
  const sejour = () => st().rooms.find((r) => /s[ée]jour|salon/i.test(r.name))!;
  const ouvrir = (onPoser: (p: PoseDEclairage) => void = jest.fn()) => monter(<EclairageSheet roomId={sejour().id} plan={plan()} onPoser={onPoser} onClose={jest.fn()} />);

  it('la conseillée d’abord, déjà allumée dans la pièce, et beaucoup d’autres', () => {
    ouvrir();
    expect(boutons(t).filter((b) => /, conseillé$/.test(b.props.accessibilityLabel)).length).toBeGreaterThan(0);
    const cartes = new Set(boutons(t).filter((b) => b.props.accessibilityHint).map((b) => b.props.accessibilityLabel));
    expect(cartes.size).toBeGreaterThan(6);
    const vue = t.root.findByType(Iso3DView).props;
    expect(vue.focusRoomId).toBe(sejour().id);
    expect(vue.essai.ceiling.length + vue.essai.fixtures.length).toBeGreaterThan(0);
  });

  it('ce qui s’allume est ce que la carte dessine : l’applique d’avant ne reste pas au milieu des deux neuves', () => {
    const eau = st().rooms.find((r) => /bain|douche|eau/i.test(r.name))!;
    const p0 = plan();
    const contours = p0.rooms.map((r) => ({ id: r.id, name: r.name, area: 0, wallIds: r.wallIds ?? [], outline: p0.parts.find((x) => x.roomId === r.id)?.surface?.pts }));
    const auMur = (fs: PlanAEclairer['fixtures']) => { const ou = fixturePlacement(fs, p0.walls, contours); return fs.filter((f) => f.kind === 'applique' && ou.get(f.id) === eau.id); };
    // L'exemple a déjà une applique au-dessus de la vasque.
    expect(auMur(p0.fixtures).length).toBeGreaterThan(0);
    monter(<EclairageSheet roomId={eau.id} plan={p0} onPoser={jest.fn()} onClose={jest.fn()} />);
    const vue = t.root.findByType(Iso3DView);
    act(() => { vue.findAll((n) => typeof n.type === 'string' && typeof n.props.onLayout === 'function')[0].props.onLayout({ nativeEvent: { layout: { width: 380, height: 290 } } }); });
    // Ni la bouche de VMC ni l'ancienne applique ne brillent dans la pièce montrée.
    const { ceiling, fixtures } = vue.props.essai;
    const brillent = new Set(vue.findAll((n) => typeof n.type === 'string' && String(n.props.testID).startsWith('halo-')).map((n) => String(n.props.testID).slice(5)));
    expect(brillent.size).toBe(4);
    expect([...brillent].filter((id) => ceiling.some((c: { id: string; kind: string }) => c.id === id && c.kind === 'vmc'))).toEqual([]);
    expect(fixtures).toHaveLength(2);
    // Le plafonnier reste le plafonnier : la douche ne prend ni son identité ni son circuit.
    const vieux = p0.ceiling.find((c) => c.roomId === eau.id && c.kind === 'dcl')!;
    expect(ceiling.find((c: { id: string }) => c.id === vieux.id).kind).toBe('dcl');
    for (const p of proposerEclairage(lirePieceAEclairer(p0, eau.id)!)) {
      const vu = avecLaPose(p0, poseDeLaProposition(p0, eau.id, p));
      const lampes = [...vu.ceiling.filter((c) => c.roomId === eau.id && seRemplace(c)), ...auMur(vu.fixtures)];
      expect([p.nom, lampes.length]).toEqual([p.nom, p.points.length]);
    }
  });

  const dessine = (roomId: string) => {
    monter(<EclairageSheet roomId={roomId} plan={plan()} onPoser={jest.fn()} onClose={jest.fn()} />);
    const vue = t.root.findByType(Iso3DView);
    act(() => { vue.findAll((n) => typeof n.type === 'string' && typeof n.props.onLayout === 'function')[0].props.onLayout({ nativeEvent: { layout: { width: 380, height: 290 } } }); });
    return vue;
  };
  const marques = (vue: TestRenderer.ReactTestInstance, m: string) =>
    new Set(vue.findAll((n) => typeof n.type === 'string' && String(n.props.testID).startsWith(m)).map((n) => String(n.props.testID).slice(m.length)));

  it('la grande image porte le nom de la carte choisie, et le suit', () => {
    ouvrir();
    const [une, autre] = [...new Set(boutons(t).filter((b) => b.props.accessibilityHint).map((b) => String(b.props.accessibilityLabel)))];
    const combien = (n: string) => textes(t).filter((x) => x === n.replace(', conseillé', '')).length;
    const avant = combien(autre);
    expect(combien(une)).toBeGreaterThan(1);
    appuyer(t, autre);
    expect(combien(autre)).toBe(avant + 1);
  });

  it('sous chaque lampe du plafond, sa lumière au sol ; et la pièce n’est pas noire', () => {
    const vue = dessine(st().rooms.find((r) => /chambre/i.test(r.name))!.id);
    const lampes = vue.props.essai.ceiling.filter((x: { kind: string }) => ['dcl', 'spot', 'applique'].includes(x.kind)).map((x: { id: string }) => x.id);
    expect(lampes.length).toBeGreaterThan(0);
    const flaques = marques(vue, 'flaque-');
    expect(lampes.filter((id: string) => !flaques.has(id))).toEqual([]);
    const clair = (h: string) => { const v = parseInt(h.slice(1), 16); return 0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255); };
    for (const cle of ['floor', 'wall', 'object'] as const) {
      expect(clair(soiree(MAQUETTE)[cle])).toBeGreaterThan(clair(MAQUETTE[cle]) * 0.65);
      expect(clair(soiree(MAQUETTE)[cle])).toBeLessThan(clair(MAQUETTE[cle]) * 0.95);
    }
  });

  it('les lampes de chevet brillent, même sur le mur ouvert du côté de l’œil', () => {
    const vue = dessine(st().rooms.find((r) => /chambre/i.test(r.name))!.id);
    const neuves = vue.props.essai.fixtures.filter((f: { id: string }) => f.id.startsWith('ecl-')).map((f: { id: string }) => f.id);
    expect(neuves).toHaveLength(2);
    // La pièce fait le tour : elles ne s'éteignent sous aucun angle.
    const props = vue.props as React.ComponentProps<typeof Iso3DView>;
    for (const theta of [0, 90, 180, 270]) {
      act(() => t.unmount());
      monter(<Iso3DView {...props} value={{ ...props.value!, theta }} />);
      const v = t.root.findByType(Iso3DView);
      act(() => { v.findAll((n) => typeof n.type === 'string' && typeof n.props.onLayout === 'function')[0].props.onLayout({ nativeEvent: { layout: { width: 380, height: 290 } } }); });
      const brillent = marques(v, 'halo-');
      expect([theta, neuves.filter((id: string) => !brillent.has(id))]).toEqual([theta, []]);
    }
  });

  it('chaque carte montre les vraies lampes de son idée : une ou deux, celle qui pend d’abord', () => {
    ouvrir();
    const colonnes = t.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'lampes-de-la-carte');
    expect(colonnes.length).toBeGreaterThan(8);
    const piece = lirePieceAEclairer(plan(), sejour().id)!;
    const idees = proposerEclairage(piece);
    colonnes.slice(0, idees.length).forEach((col, i) => {
      const vus = col.parent!.findAllByType(VignetteLuminaire).map((v) => v.props.luminaire.modele);
      expect(vus.length).toBeGreaterThan(0);
      expect(vus.length).toBeLessThan(3);
      const poses = idees[i].points.map((q) => q.luminaire.modele);
      for (const m of vus) expect(poses).toContain(m);
      if (idees[i].points.some((q) => q.kind === 'dcl')) expect(modeleDe(vus[0])!.pose).not.toBe('encastre');
    });
  });

  it.each([[393, 1], [375, 1], [430, 1], [320, 1], [393, 1.3]])('la rangée des styles, à %d points, lettre × %s : coupée au milieu d’un bouton, ou entière', (vue, f) => {
    const mots = [98, 63, 78, 68, 52, 29].map((x) => x * f);
    const { ecart, marge } = bandeFranche(mots, vue, 18);
    let x = 18;
    for (const m of mots) {
      const l = m + 2 * marge;
      if (x + l > vue) { expect((vue - x) / l).toBeGreaterThan(0.35); expect((vue - x) / l).toBeLessThan(0.65); break; }
      x += l + ecart;
    }
  });

  it('la barre lumineuse se montre allumée, au-dessus d’une table', () => {
    ouvrir();
    const barre = t.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'barre-sur-la-table');
    expect(barre.length).toBeGreaterThan(0);
    for (const b of barre) expect(b.findAllByType(VignetteLuminaire).map((v) => [v.props.luminaire.modele, v.props.deFace])).toEqual([['barre', true]]);
  });

  it('« ruban lumineux » pour tout le monde ; « bande LED » pour qui a allumé l’Électricité', () => {
    const lus = (modeElec: boolean) => {
      act(() => useUsage.setState({ charge: true, choisi: true, modeElec }));
      ouvrir();
      const x = [...textes(t), ...boutons(t).map((b) => String(b.props.accessibilityHint))].join(' ');
      act(() => t.unmount());
      return x;
    };
    const [simple, elec] = [lus(false), lus(true)];
    expect(simple).toMatch(/ruban lumineux/);
    expect(simple).not.toMatch(/LED/);
    expect(elec).toMatch(/une bande LED/);
    expect(elec).not.toMatch(/ruban lumineux/);
    act(() => useUsage.setState({ modeElec: false }));
  });

  it('en thème sombre, la case d’une lampe reste claire : un modèle noir s’y voit', () => {
    act(() => useScanStore.setState({ themePref: 'dark' }));
    ouvrir();
    const col = t.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'lampes-de-la-carte')[0];
    const fond = StyleSheet.flatten((col.children[0] as TestRenderer.ReactTestInstance).props.style).backgroundColor;
    expect(luminance(String(fond))).toBeGreaterThan(0.5);
    act(() => useScanStore.setState({ themePref: 'light' }));
  });

  it('une carte touchée change la pièce aussitôt, sans rien écrire au plan', () => {
    ouvrir();
    const avant = t.root.findByType(Iso3DView).props.essai;
    const plafond = st().ceiling;
    appuyer(t, boutons(t).filter((b) => b.props.accessibilityHint && !b.props.accessibilityState.selected)[0].props.accessibilityLabel);
    expect(t.root.findByType(Iso3DView).props.essai).not.toEqual(avant);
    expect(st().ceiling).toBe(plafond);
    expect(st().dirty).toBe(false);
  });

  it('un style change les luminaires, pas le nombre d’idées à néant', () => {
    ouvrir();
    for (const x of STYLES_DE_LUMIERE) {
      appuyer(t, `Style ${x.nom.toLowerCase()}`);
      const modeles = t.root.findByType(Iso3DView).props.essai.ceiling.map((c: { luminaire?: { modele: string } }) => modeleDe(c.luminaire?.modele)).filter(Boolean);
      expect(modeles.length).toBeGreaterThan(0);
    }
  });

  it('la ligne au nombre voulu : on compte, elle se voit', () => {
    ouvrir();
    appuyer(t, 'Un spot de plus');
    expect(textes(t)).toContain('5 spots en ligne');
    const spots = () => t.root.findByType(Iso3DView).props.essai.ceiling.filter((c: { kind: string }) => c.kind === 'spot').length;
    expect(spots()).toBe(5);
    for (let i = 0; i < 12; i++) appuyer(t, 'Un spot de moins');
    expect(spots()).toBe(2);
  });

  /*
    « REMPLACER LES LAMPES » FAISAIT CROIRE À UN ACHAT (deux lecteurs neufs sur deux, arrêtés au dernier geste). Le bouton dit
    toujours la même chose, et où : dans le plan. Ce qui s'en va est compté juste au-dessus.
  */
  it('un seul bouton, un seul mot : « Mettre ces lampes » ; les lampes qui s’en vont sont comptées', () => {
    const poses: PoseDEclairage[] = [];
    ouvrir((p) => poses.push(p));
    // Celles de l'exemple n'ont pas de modèle choisi : elles partent quand même, et cela se dit.
    appuyer(t, 'Mettre ces lampes');
    expect(poses).toHaveLength(1);
    expect(poses[0].retirer.length).toBeGreaterThan(1);
    expect(textes(t).join(' ')).toContain(`Elles prennent la place de vos ${poses[0].retirer.length} lampes. Vous pourrez annuler.`);
    act(() => t.unmount());
    act(() => useScanStore.setState({ ceiling: [], fixtures: st().fixtures.filter((f) => f.kind !== 'applique') }));
    ouvrir((p) => poses.push(p));
    appuyer(t, 'Mettre ces lampes');
    expect(poses[1].retirer).toEqual([]);
    expect(textes(t).join(' ')).not.toMatch(/la place de/);
    expect(boutons(t).filter((b) => /haut|3D/.test(b.props.accessibilityLabel))).toEqual([]);
    expect(poses[0].ceiling.length + poses[0].fixtures.length).toBeGreaterThan(0);
  });

  it('en mode Électricité, une commande refaite ne se compte pas comme une lampe', () => {
    act(() => useUsage.setState({ charge: true, choisi: true, modeElec: true }));
    const poses: PoseDEclairage[] = [];
    // Équipé par « Normes auto » : ses commandes se refont ; celles posées à la main, jamais.
    act(() => {
      const { fixtures, ceiling } = installer({ ...st(), fixtures: [], ceiling: [] } as never);
      useScanStore.setState({ fixtures, ceiling });
    });
    monter(<EclairageSheet roomId={sejour().id} plan={{ ...plan(), electricite: true }} onPoser={(p) => poses.push(p)} onClose={jest.fn()} />);
    const noms = [...new Set(boutons(t).filter((b) => b.props.accessibilityHint).map((b) => String(b.props.accessibilityLabel)))];
    const lampes = new Set([...st().ceiling, ...st().fixtures.filter((f) => f.kind === 'applique')].map((x) => x.id));
    let refaites = 0;
    for (const nom of noms) {
      appuyer(t, nom);
      appuyer(t, 'Mettre ces lampes');
      const p = poses[poses.length - 1];
      const parties = p.retirer.filter((x) => lampes.has(x)).length;
      refaites += p.retirer.length - parties;
      expect(textes(t).join(' ')).toContain(parties > 1 ? `la place de vos ${parties} lampes.` : 'la place de votre lampe.');
    }
    expect(refaites).toBeGreaterThan(0);
    act(() => useUsage.setState({ modeElec: false }));
  });

  it('des lampes déjà choisies : on propose d’abord de les garder', () => {
    const r = sejour().id;
    const table = st().ceiling.find((c) => c.roomId === r && c.kind === 'dcl')!;
    act(() => st().reglerLuminaires({ [table.id]: { modele: 'dome', descente: 0.5 } }));
    const poses: PoseDEclairage[] = [];
    ouvrir((p) => poses.push(p));
    expect(textes(t)).toEqual(expect.arrayContaining(['Garder mes lampes', 'Tout changer']));
    const cartes = () => [...new Set(boutons(t).filter((b) => b.props.accessibilityHint).map((b) => b.props.accessibilityLabel))];
    expect(cartes().length).toBeGreaterThan(6);
    appuyer(t, 'Mettre ces lampes');
    expect(poses[0].retirer).toEqual([]);
    expect(poses[0].ceiling.length + poses[0].fixtures.filter((f) => f.kind === 'applique').length).toBeGreaterThan(0);
    act(() => st().poserEclairage(poses[0]));
    expect(st().ceiling.find((c) => c.id === table.id)).toMatchObject({ at: table.at, luminaire: { modele: 'dome' } });
  });

  it('toutes les pièces d’un seul geste : un seul « Annuler »', () => {
    const poses: PoseDEclairage[] = [];
    ouvrir((p) => poses.push(p));
    const b = t.root.findAll((n) => typeof n.type !== 'string' && n.props.accessibilityRole === 'switch' && typeof n.props.onPress === 'function' && /autres pièces/.test(n.props.accessibilityLabel))[0];
    act(() => b.props.onPress());
    appuyer(t, 'Mettre ces lampes');
    expect(textes(t).join(' ')).toContain(`Elles prennent la place de vos ${poses[0].retirer.length} lampes. Vous pourrez annuler.`);
    const avant = st().ceiling;
    act(() => st().poserEclairage(poses[0]));
    const eclairees = new Set(st().ceiling.filter((c) => c.luminaire).map((c) => c.roomId));
    expect(eclairees.size).toBeGreaterThan(3);
    const ids = [...st().ceiling, ...st().fixtures].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    act(() => st().undo());
    expect(st().ceiling).toEqual(avant);
  });

  it('ni prix ni jargon à l’écran', () => {
    ouvrir();
    expect(textes(t).filter((x) => /€|lux\b|lumen|kelvin|DCL|volume [012]|norme/i.test(x))).toEqual([]);
  });
});

describe('régler un luminaire', () => {
  const lampe = () => st().ceiling.find((c) => c.kind === 'dcl')!;
  it('modèle, finition, blanc, intensité : chaque appui s’applique, chacun s’annule', () => {
    const id = lampe().id;
    monter(<LuminaireDuPlan id={id} onClose={jest.fn()} />);
    const lu = () => st().ceiling.find((c) => c.id === id)!.luminaire!;
    appuyer(t, 'Dôme en métal');
    expect(lu().modele).toBe('dome');
    appuyer(t, modeleDe('dome')!.finitions[1].nom);
    expect(lu().finition).toBe(modeleDe('dome')!.finitions[1].id);
    appuyer(t, 'Blanc neutre');
    expect(lu().blanc).toBe(4000);
    appuyer(t, 'Intensité 50 %');
    expect(lu().intensite).toBe(0.5);
    const [taille, descente] = [lu().taille!, lu().descente!];
    appuyer(t, 'Plus grand');
    expect(lu().taille).toBeGreaterThan(taille);
    appuyer(t, 'Plus haut');
    expect(lu().descente).toBeLessThan(descente);
    act(() => { for (let i = 0; i < 6; i++) st().undo(); });
    expect(st().ceiling.find((c) => c.id === id)!.luminaire).toBeUndefined();
  });

  it('un spot encastré n’a pas de hauteur à régler', () => {
    act(() => { st().addCeiling('spot', st().rooms[0].id, { x: 1, z: 1 }); });
    monter(<LuminaireDuPlan id={st().ceiling[st().ceiling.length - 1].id} onClose={jest.fn()} />);
    expect(boutons(t).some((b) => b.props.accessibilityLabel === 'Plus haut')).toBe(false);
  });

  it('« Toute la ligne » donne les mêmes réglages à tous, en un seul geste', () => {
    const r = st().rooms[0].id;
    act(() => { for (const x of [1, 2, 3]) st().addCeiling('spot', r, { x, z: 1 }, { row: 'ln-1', axe: 'longueur' }); });
    const ligne = () => st().ceiling.filter((c) => c.row === 'ln-1');
    monter(<LuminaireDuPlan id={ligne()[0].id} onClose={jest.fn()} />);
    appuyer(t, 'Spot carré');
    expect(ligne().map((c) => c.luminaire?.modele)).toEqual(['spot-carre', undefined, undefined]);
    const b = t.root.findAll((n) => typeof n.type !== 'string' && n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function').find((n) => n.findAllByType(Text).some((x) => x.props.children === 'Toute la ligne'))!;
    act(() => b.props.onPress());
    expect(ligne().map((c) => c.luminaire?.modele)).toEqual(['spot-carre', 'spot-carre', 'spot-carre']);
    act(() => st().undo());
    expect(ligne().map((c) => c.luminaire?.modele)).toEqual(['spot-carre', undefined, undefined]);
  });
});
