/**
 * LA PLUS GRANDE LARGEUR QUI TIENT, EN TÊTE — vote 62. Le mot disait combien il
 * manquait ; « Largeur » proposait ensuite 73, 83, 93, 140, sans dire lesquelles
 * ne tenaient pas. Et l'on dit « la porte », « la fenêtre » (vote 61).
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { PromptSheet, type PromptData } from '../src/components/Sheet';
import { OuvertureSheet } from '../src/components/MurNeufSheet';
import { segLength } from '../src/geometry/floorplan';
import { CATALOGUE } from '../src/geometry/modelesOuvertures';
import * as place from '../src/geometry/placeDesOuvertures';
import { cleDuDernierRetour, meublesDuDernierRetour, useScanStore } from '../src/store/scanStore';
import { libelleDuGeste, libelleDuRetour } from '../src/store/libelleDuGeste';
import { largeursDuModele } from '../src/ui/cotesCourantes';
import { wcDuPatron } from '../tools/epreuves/wcDuPatron';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());
const st = () => useScanStore.getState();
const baie = (id: string) => st().openings.find((o) => o.id === id)!;
const proposees = (id: string, courantes: number[]) => place.largeursProposees(baie(id), st().walls, st().openings, courantes, st().rooms);

it('tous les modèles, sur tous les murs de l’exemple : ce qui est proposé tient vraiment, le reste dit pourquoi', () => {
  st().ouvrirExemple();
  let reduites = 0;
  for (const w of [...st().walls]) {
    for (const { cle } of CATALOGUE) {
      const n = st().openings.length;
      const id = st().addOpening(w.id, cle, undefined, true) as unknown as string | undefined;
      if (!id) continue;
      const courantes = largeursDuModele(cle);
      const choix = proposees(id, courantes);
      const posees = st().openings;
      // Rien ne se perd : chaque largeur du commerce est là, ou c'est le maximum.
      for (const v of courantes) expect(choix.some((x) => Math.abs(x.v - v) < 0.0051)).toBe(true);
      const serre = choix.some((x) => x.trop);
      expect(choix.map((x) => !!x.max)).toEqual(choix.map((_, k) => serre && k === 0));
      if (serre) reduites++;
      for (const x of choix) {
        if (x.trop) {
          expect(x.trop).toMatch(/ \d+ cm au plus/);
          continue;
        }
        st().resizeOpening(id, x.v);
        expect([cle, x.v, Math.abs(segLength(baie(id)) - x.v) < 0.0051]).toEqual([cle, x.v, true]);
        // Une porte qui glisse s'y range ; sauf si aucune largeur où l'on passe ne le permet.
        if (x.max && x.v < place.largeurMaxDe(baie(id), st().walls, st().openings) - 0.02) expect(place.conseilDeLaPorte(baie(id), st().walls, st().openings, st().rooms)?.manque).toBeUndefined();
        useScanStore.setState({ openings: posees });
      }
      useScanStore.setState({ openings: posees.filter((o) => o.id !== id) });
      expect(st().openings).toHaveLength(n);
    }
  }
  expect(reduites).toBeGreaterThan(5);
});

it('un mur où tout tient : les largeurs du commerce, sans un mot de plus', () => {
  st().ouvrirExemple();
  const o = st().openings.find((x) => x.type === 'door' && place.largeurMaxDe(x, st().walls, st().openings) > 1)!;
  expect(proposees(o.id, [0.63, 0.73, 0.83, 0.93])).toEqual([0.63, 0.73, 0.83, 0.93].map((v) => ({ v })));
});

const boutons = (t: TestRenderer.ReactTestRenderer) => t.root.findAll((n) => n.props?.accessibilityRole === 'button' && typeof n.props.onPress === 'function');
const mots = (t: TestRenderer.ReactTestRenderer) =>
  t.root.findAll((n) => typeof n.type === 'string' && (n.type as string) === 'Text').map((n) => n.children.filter((x) => typeof x === 'string').join(''));

it('dans la feuille « Largeur » : le maximum se choisit, une pâlie touchée dit pourquoi sans rien changer', () => {
  const rendu = jest.fn();
  const data: PromptData = {
    title: 'Largeur de la porte', value: '0,73', unit: 'm', numeric: true, onSubmit: rendu,
    choix: [{ label: '68 cm, le maximum ici', value: '0,68', large: true }, { label: '83', value: '0,83', trop: '83 cm ne tient pas : 68 cm au plus sur ce mur.' }],
  };
  let t!: TestRenderer.ReactTestRenderer;
  act(() => { t = TestRenderer.create(<PromptSheet data={data} onClose={() => {}} />); });
  const b = (m: RegExp) => boutons(t).find((n) => m.test(n.props.accessibilityLabel))!;
  act(() => b(/83/).props.onPress());
  act(() => jest.advanceTimersByTime(500));
  expect(rendu).not.toHaveBeenCalled();
  expect(mots(t)).toContain('83 cm ne tient pas : 68 cm au plus sur ce mur.');
  expect(b(/83/).props.accessibilityHint).toBe('83 cm ne tient pas : 68 cm au plus sur ce mur.');
  act(() => b(/68/).props.onPress());
  expect(b(/68/).props.accessibilityState).toEqual({ selected: true });
  act(() => t.unmount());
});

it('dans la feuille des mesures, pareil', () => {
  const { mur } = wcDuPatron(useScanStore);
  const id = (st().addOpening as (...x: unknown[]) => string)(mur.id, 'porte', [0, 1], true);
  const max = Math.round(place.largeurMaxDe(baie(id), st().walls, st().openings) * 100);
  expect(max).toBeLessThan(93);
  let t!: TestRenderer.ReactTestRenderer;
  act(() => { t = TestRenderer.create(<OuvertureSheet ouverture={baie(id)} walls={st().walls} openings={st().openings} sol={0} onClose={() => {}} onAppliquer={() => {}} />); });
  const champ = () => t.root.findAll((n) => n.props?.testID === 'champ-largeur' && n.props.value !== undefined)[0].props.value;
  const avant = champ();
  act(() => boutons(t).find((n) => n.props.accessibilityLabel === 'Largeur 93')!.props.onPress());
  expect(champ()).toBe(avant);
  expect(mots(t)).toContain(`93 cm ne tient pas : ${max} cm au plus sur ce mur.`);
  act(() => boutons(t).find((n) => n.props.accessibilityLabel === `Largeur ${max}, le maximum ici`)!.props.onPress());
  expect(champ()).toBe(String(max));
  act(() => t.unmount());
});

describe('« Annulé : … » dit la porte ou la fenêtre (vote 61)', () => {
  const annule = () => {
    st().undo();
    return libelleDuRetour(cleDuDernierRetour()!, meublesDuDernierRetour());
  };
  beforeEach(() => st().ouvrirExemple());
  const porte = () => st().openings.find((o) => o.type === 'door')!;
  const fenetre = () => st().openings.find((o) => o.type === 'window' && o.yCenter - o.height / 2 > 0.3)!;

  it('geste par geste', () => {
    st().resizeOpening(porte().id, 0.7);
    expect(annule()).toBe('taille de la porte');
    st().resizeOpening(fenetre().id, 0.7);
    expect(annule()).toBe('taille de la fenêtre');
    const f = fenetre().id;
    st().removeOpening(f);
    expect(annule()).toBe('suppression de la fenêtre');
    st().addOpening(st().walls.find((w) => segLength(w) > 3)!.id, 'porte', undefined, true);
    expect(annule()).toBe('pose de la porte');
    // Ce qu'elle redevient, puis ce qu'elle est : on nomme celle qu'on voyait.
    st().setModeleOuverture(porte().id, 'coulissante');
    expect(annule()).toBe('type de la porte');
    st().setOpeningType(porte().id, 'opening');
    expect(annule()).toBe('type de la porte');
  });

  it('« menuiserie » n’est plus écrit nulle part dans un « Annulé »', () => {
    for (const cle of ['addOpening', 'removeOpening', 'dupliquerOuverture', 'opening:x', 'coterOuverture', 'deplacerOuverture', 'nature:x']) {
      expect(libelleDuGeste(cle)).not.toMatch(/menuiserie/);
      expect(libelleDuRetour(cle, null)).not.toMatch(/menuiserie/);
    }
  });
});
