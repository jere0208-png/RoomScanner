/**
 * LES IDÉES, D'UNE PIÈCE À L'AUTRE — défaut 5 du débutant (01/01/2027) : la
 * douche choisie, l'onglet du WC touché, « Mettre ces meubles » : la douche
 * était perdue. Un choix tient tant que la feuille est ouverte, il se voit sur
 * l'onglet, et le bouton pose tout ce qui a été choisi.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import type { ObjectData } from 'react-native-room-scan';
import TestRenderer, { act } from 'react-test-renderer';
import { EclairageSheet } from '../src/components/EclairageSheet';
import { IdeesMeublesSheet } from '../src/components/IdeesMeublesSheet';
import { Iso3DView } from '../src/components/Iso3DView';
import { roomParts } from '../src/geometry/floorplan';
import { pieceDesIdees, type PlanAMeubler, type PoseDeMeubles } from '../src/geometry/pieceAVivre';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const plan = (): PlanAMeubler => {
  const s = st();
  return { walls: s.walls, openings: s.openings, rooms: s.rooms, parts: roomParts(s.walls, s.rooms), objects: s.objects };
};
const id = (nom: RegExp) => st().rooms.find((r) => nom.test(r.name))!.id;
const chez = (roomId: string) => st().objects.filter((o) => o.roomId === roomId);

let t: TestRenderer.ReactTestRenderer;
const touches = () => t.root.findAll((n) => typeof n.type !== 'string' && typeof n.props.onPress === 'function' && !!n.props.accessibilityLabel);
const noms = () => [...new Set(touches().map((x) => x.props.accessibilityLabel as string))];
const appuyer = (nom: string | RegExp) => {
  const b = touches().find((x) => (typeof nom === 'string' ? x.props.accessibilityLabel === nom : nom.test(x.props.accessibilityLabel)));
  if (!b) throw new Error(`Pas de ${nom} parmi ${noms().join(' | ')}`);
  act(() => { b.props.onPress(); });
};
const reflechir = () => { for (let i = 0; i < 400 && jest.getTimerCount() > 0; i++) act(() => { jest.advanceTimersByTime(5); }); };

beforeEach(() => {
  jest.useFakeTimers();
  act(() => {
    st().reset();
    st().ouvrirExemple();
    useScanStore.setState({ objects: [], dirty: true, scanName: 'Essai' });
    st().commitCurrent();
  });
});
afterEach(() => { act(() => t?.unmount()); jest.useRealTimers(); });

describe('les idées de meubles gardent le choix de chaque pièce', () => {
  const onPoser = jest.fn<void, [PoseDeMeubles]>();
  const onClose = jest.fn();
  function Hote({ depart }: { depart: string }) {
    const [piece, setPiece] = React.useState<string | null>(depart);
    const p = React.useRef(plan()).current;
    return <IdeesMeublesSheet roomId={piece} plan={p} pieces={st().rooms.map((r) => ({ id: r.id, name: r.name }))} onPiece={setPiece} onPoser={onPoser} onClose={onClose} />;
  }
  const ouvrir = (depart: string) => {
    onPoser.mockClear();
    onClose.mockClear();
    act(() => { t = TestRenderer.create(<Hote depart={depart} />); });
    reflechir();
  };
  const onglets = () => st().rooms.map((r) => r.name);
  const cartes = () => touches().filter((x) => x.props.accessibilityState?.selected !== undefined && !onglets().some((n) => x.props.accessibilityLabel.startsWith(n)));
  const prise = () => cartes().find((x) => x.props.accessibilityState.selected)!.props.accessibilityLabel as string;
  const choisirUneIdee = (n = 0) => {
    const nom = [...new Set(cartes().map((x) => x.props.accessibilityLabel as string))].filter((x) => !/^Ma pièce/.test(x))[n];
    appuyer(nom);
    return nom;
  };
  const allerA = (nom: string) => { appuyer(new RegExp(`^${nom}`)); reflechir(); };

  it('choisir ici, choisir là, et tout se pose d’un seul bouton, sous un seul « Annuler »', () => {
    const [a, b] = [st().rooms.find((r) => r.id === id(/chambre/i))!, st().rooms.find((r) => r.id === id(/s[ée]jour|salon/i))!];
    ouvrir(a.id);
    const dans = choisirUneIdee(1);
    allerA(b.name);
    expect(prise()).toMatch(/^Ma pièce/);
    choisirUneIdee();
    // On revient : le choix est là, et la maquette le montre.
    allerA(a.name);
    expect(prise()).toBe(dans);
    expect((t.root.findByType(Iso3DView).props.meublesEssai as ObjectData[]).some((o) => o.roomId === a.id)).toBe(true);
    appuyer('Mettre ces meubles');
    const pose = onPoser.mock.calls[0][0];
    for (const r of [a, b]) expect(pose.ajouter.filter((o) => o.roomId === r.id).length).toBeGreaterThan(0);
    act(() => st().poserMeubles(pose));
    for (const r of [a, b]) expect(chez(r.id).length).toBeGreaterThan(0);
    act(() => st().undo());
    expect(st().objects).toEqual([]);
  });

  it('sur une pièce sans choix, le bouton pose quand même celui d’à côté, jamais « Garder ma pièce »', () => {
    const [a, b] = [id(/chambre/i), id(/s[ée]jour|salon/i)].map((x) => st().rooms.find((r) => r.id === x)!);
    ouvrir(a.id);
    choisirUneIdee();
    allerA(b.name);
    expect(noms()).not.toContain('Garder ma pièce');
    appuyer('Mettre ces meubles');
    expect(new Set(onPoser.mock.calls[0][0].ajouter.map((o) => o.roomId))).toEqual(new Set([a.id]));
  });

  it('l’onglet dit quelle pièce a un choix ; « Ma pièce » l’efface', () => {
    const a = st().rooms.find((r) => r.id === id(/chambre/i))!;
    const b = st().rooms.find((r) => r.id === id(/s[ée]jour|salon/i))!;
    ouvrir(a.id);
    expect(noms().filter((n) => /idée choisie/.test(n))).toEqual([]);
    choisirUneIdee();
    allerA(b.name);
    expect(noms().filter((n) => /idée choisie/.test(n))).toEqual([`${a.name}, idée choisie`]);
    allerA(a.name);
    appuyer(/^Ma pièce/);
    expect(noms().filter((n) => /idée choisie/.test(n))).toEqual([]);
    appuyer('Garder ma pièce');
    expect(onPoser).not.toHaveBeenCalled();
  });

  it('la deuxième page d’idées et « Garder mes meubles » éteint se retrouvent aussi', () => {
    act(() => { st().ouvrirExemple(); });
    const [a, b] = [id(/s[ée]jour|salon/i), id(/chambre/i)].map((x) => st().rooms.find((r) => r.id === x)!);
    ouvrir(a.id);
    appuyer('Garder mes meubles');
    reflechir();
    if (noms().includes('D’autres idées')) appuyer('D’autres idées');
    const dans = choisirUneIdee();
    const bouton = noms().find((n) => /^Remplacer m/.test(n))!;
    expect(bouton).toBeTruthy();
    allerA(b.name);
    // Ce qui part se dit, même vu d'une autre pièce.
    expect(noms()).toContain(bouton);
    allerA(a.name);
    expect(prise()).toBe(dans);
    expect(touches().find((x) => x.props.accessibilityLabel === 'Garder mes meubles')!.props.accessibilityState.checked).toBe(false);
  });

  it('tous les logements, toutes les pièces : un choix dans chacune, tout se pose, chacun chez soi', () => {
    for (const r of st().rooms) {
      if (r === st().rooms[0]) ouvrir(r.id);
      else allerA(r.name);
      if (cartes().some((x) => !/^Ma pièce/.test(x.props.accessibilityLabel))) choisirUneIdee();
    }
    const marques = noms().filter((n) => /idée choisie/.test(n)).length;
    expect(marques).toBeGreaterThan(2);
    appuyer('Mettre ces meubles');
    const pose = onPoser.mock.calls[0][0];
    expect(new Set(pose.ajouter.map((o) => o.roomId)).size).toBe(marques);
    act(() => st().poserMeubles(pose));
    expect(new Set(st().objects.map((o) => o.id)).size).toBe(pose.ajouter.length);
    // Un logement n'a qu'un lave-linge : la seconde pièce sait ce que la première a pris.
    expect(pose.ajouter.filter((o) => o.category === 'washer').length).toBeLessThanOrEqual(1);
  });
});

describe('où s’ouvrent les idées', () => {
  it('là d’où l’on vient ; sinon la première pièce encore vide ; sinon la première', () => {
    act(() => { st().ouvrirExemple(); });
    const ids = st().rooms.map((r) => r.id);
    const pleine = ids.filter((x) => chez(x).length > 0);
    expect(pieceDesIdees(plan(), ids, pleine[1])).toBe(pleine[1]);
    act(() => useScanStore.setState({ objects: st().objects.filter((o) => o.roomId !== pleine[1]) }));
    const vide = ids.find((x) => chez(x).length === 0)!;
    expect(pieceDesIdees(plan(), ids, null)).toBe(vide);
    expect(pieceDesIdees(plan(), ids, 'effacée')).toBe(vide);
    expect(pieceDesIdees(plan(), pleine.filter((x) => x !== vide && chez(x).length > 0), null)).toBe(pleine.find((x) => x !== vide && chez(x).length > 0));
  });
});

describe('les idées d’éclairage', () => {
  it('passer d’un style à l’autre et revenir rend l’idée choisie', () => {
    const p = { ...plan(), ceiling: [], fixtures: [] } as unknown as React.ComponentProps<typeof EclairageSheet>['plan'];
    act(() => { t = TestRenderer.create(<EclairageSheet roomId={id(/s[ée]jour|salon/i)} plan={p} onPoser={jest.fn()} onClose={jest.fn()} />); });
    const styles = ['Tous les styles', 'Style moderne', 'Style chic'];
    const cartes = () => touches().filter((x) => x.props.accessibilityState?.selected !== undefined && !/tyle/.test(x.props.accessibilityLabel));
    const uniques = [...new Set(cartes().map((x) => x.props.accessibilityLabel as string))].filter((n) => !/spots en ligne/.test(n));
    for (const nom of uniques) {
      appuyer('Tous les styles');
      appuyer(nom);
      for (const s of [...styles, 'Tous les styles']) appuyer(s);
      expect(cartes().find((x) => x.props.accessibilityState.selected)!.props.accessibilityLabel).toBe(nom);
    }
  });
});
