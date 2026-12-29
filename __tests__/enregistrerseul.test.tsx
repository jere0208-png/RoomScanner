/**
 * « ENREGISTRER » NE PARAÎT QUE LÀ OÙ LUI SEUL ENREGISTRE.
 *
 * Il clignotait une seconde et demie à chaque geste, sur un plan qui
 * s'enregistre tout seul (demande du patron : alléger). Mais le retirer sans
 * plus aurait perdu du travail : un plan OUVERT déjà modifié (relevé repris,
 * retour de l'export) n'était jamais enregistré tant qu'on n'y touchait pas.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { useAstuce } from '../src/ui/astuce';
import { useAlerte } from '../src/ui/alerte';
import { NOM_EXEMPLE } from '../src/data/exemple';

const st = () => useScanStore.getState();
let arbre: TestRenderer.ReactTestRenderer | null = null;

beforeEach(() => {
  jest.useFakeTimers();
  useUsage.setState({ modeElec: false });
  useAstuce.setState({ courante: null, file: [] });
  act(() => {
    st().reset();
    useScanStore.setState({ saves: [], panne: null } as never);
    st().commencerAuClavier();
    st().addRoomBox(5, 4, 'Séjour');
  });
});
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  jest.useRealTimers();
});

const monter = () => {
  act(() => {
    arbre = TestRenderer.create(<ResultScreen />);
  });
  act(() => {
    for (const n of arbre!.root.findAllByType(View)) {
      n.props.onLayout?.({ nativeEvent: { layout: { width: 390, height: 520 } } });
    }
  });
  return arbre!;
};
const bouton = (t: TestRenderer.ReactTestRenderer, label: string) =>
  t.root.findAll((n) => n.props?.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];

describe('« Enregistrer »', () => {
  it('un plan ouvert déjà modifié s’enregistre sans qu’on y touche, et sans bouton', () => {
    expect(st().dirty).toBe(true);
    const t = monter();
    expect(bouton(t, 'Enregistrer')).toBeUndefined();
    act(() => jest.advanceTimersByTime(2500));
    expect(st().dirty).toBe(false);
    expect(st().saves).toHaveLength(1);
  });

  it('l’exemple modifié garde le bouton, et ne promet pas de s’enregistrer', () => {
    act(() => useScanStore.setState({ scanName: NOM_EXEMPLE }));
    const t = monter();
    act(() => jest.advanceTimersByTime(2500));
    expect(st().saves).toHaveLength(0);
    expect(bouton(t, 'Enregistrer')).toBeDefined();
    expect(JSON.stringify(t.toJSON())).not.toContain('Enregistrement automatique');
  });

  it('la retouche d’un plan client, en électricité, attend sa décision', () => {
    act(() => {
      st().commitCurrent();
      useUsage.setState({ modeElec: true });
      useScanStore.setState({ dirty: true });
    });
    const t = monter();
    act(() => jest.advanceTimersByTime(2500));
    expect(st().dirty).toBe(true);
    expect(bouton(t, 'Enregistrer')).toBeDefined();
  });

  it('après une écriture ratée, le bouton que nomme le message est là', () => {
    const t = monter();
    act(() => useScanStore.setState({ panne: 'NSFileWriteOutOfSpaceError', dirty: true } as never));
    expect(bouton(t, 'Enregistrer')).toBeDefined();
    act(() => useAlerte.setState({ courante: null } as never));
  });
});

describe('retirer un mur', () => {
  it('se fait sans question, dit ce qui part, et « Annuler » rend tout', () => {
    const mur = st().walls[0].id;
    act(() => {
      st().addOpening(mur, 'door');
    });
    const avant = { murs: st().walls.length, baies: st().openings.length };
    expect(avant.baies).toBe(1);
    const t = monter();
    act(() => bouton(t, 'Édition').props.onPress());
    act(() => {
      jest.advanceTimersByTime(500);
    });
    const edition = t.root.findAll((n) => typeof n.props?.onSelectWall === 'function')[0];
    act(() => edition.props.onSelectWall(mur));
    act(() => edition.props.onDeleteWall(mur));
    expect(useAlerte.getState().courante).toBeNull();
    expect(st().walls).toHaveLength(avant.murs - 1);
    const dit = useAstuce.getState().courante!;
    expect(dit.texte).toBe('Mur retiré, avec 1 ouverture.');
    act(() => dit.action!.faire());
    expect(st().walls).toHaveLength(avant.murs);
    expect(st().openings).toHaveLength(avant.baies);
  });
});

describe('le télémètre laser', () => {
  it.each([false, true])('n’est proposé qu’en mode Électricité (%s)', (modeElec) => {
    useUsage.setState({ modeElec });
    const t = monter();
    act(() => bouton(t, 'Édition').props.onPress());
    act(() => {
      jest.advanceTimersByTime(500);
    });
    const edition = t.root.findAll((n) => typeof n.props?.onSelectWall === 'function')[0];
    act(() => edition.props.onSelectWall(st().walls[0].id));
    expect(bouton(t, 'Mesures')).toBeDefined();
    expect(!!bouton(t, 'Laser')).toBe(modeElec);
  });
});
