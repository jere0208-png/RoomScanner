/**
 * ON SORT PARTOUT DE LA MÊME FAÇON.
 *
 * Relevé au banc : toutes les feuilles portaient leur croix en haut à droite,
 * sauf « Peindre », « Nom de la pièce », « Ajouter une pièce » et les deux
 * catalogues, qui n'en avaient pas ; et quatre fenêtres écrivaient la leur
 * d'un « ✕ » du clavier, d'une autre taille et d'un autre gris.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import fs from 'fs';
import path from 'path';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AddRoomSheet } from '../src/screens/result/AddRoomSheet';
import { PeintureSheet } from '../src/screens/result/PeintureSheet';
import { RoomNameSheet } from '../src/screens/result/RoomNameSheet';
import { ElecSheet } from '../src/screens/result/ElecSheet';
import { CroixFermer } from '../src/components/CroixFermer';

const SRC = path.join(__dirname, '../src');
const fichiers = (d: string): string[] =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const f = path.join(d, e.name);
    return e.isDirectory() ? fichiers(f) : /\.tsx$/.test(e.name) ? [f] : [];
  });

const marges = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const poser = (n: React.ReactElement) => {
  let t!: ReactTestRenderer;
  act(() => {
    t = renderer.create(<SafeAreaProvider initialMetrics={marges}>{n}</SafeAreaProvider>);
  });
  return t;
};
const rien = () => {};

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => jest.runOnlyPendingTimers());
  jest.useRealTimers();
});

describe('la croix qui ferme', () => {
  it('est un tracé, jamais un caractère du clavier', () => {
    const fautifs = fichiers(SRC).filter((f) => />\s*[✕×]\s*<\/Text>/.test(fs.readFileSync(f, 'utf8')));
    expect(fautifs.map((f) => path.basename(f))).toEqual([]);
  });

  it.each([
    ['Peindre', (f: () => void) => <PeintureSheet visible nomPiece="la pièce" choisie={null} onChoisir={rien} onClose={f} />],
    ['Nom de la pièce', (f: () => void) => <RoomNameSheet visible nomActuel={null} onClose={f} onChoose={rien} onOther={rien} />],
    ['Ajouter une pièce', (f: () => void) => <AddRoomSheet visible accolee={false} onClose={f} onChoose={rien} />],
    ['Ajouter un appareil', (f: () => void) => <ElecSheet visible vue="catalogue" wallId={null} onClose={f} {...({} as any)} />],
  ])('« %s » se ferme par la même croix', (_nom, feuille) => {
    const fermer = jest.fn();
    const t = poser(feuille(fermer));
    const croix = t.root.findAllByType(CroixFermer);
    expect(croix).toHaveLength(1);
    act(() => croix[0].props.onFermer());
    expect(fermer).toHaveBeenCalledTimes(1);
    act(() => t.unmount());
  });

  it('« Autre… » attend que la feuille soit partie pour ouvrir le champ', () => {
    // iOS ne présente qu'une fenêtre à la fois : ouvert trop tôt, le champ
    // ne paraîtrait jamais.
    const autre = jest.fn();
    function Page() {
      const [v, setV] = React.useState(true);
      return <RoomNameSheet visible={v} nomActuel={null} onClose={() => setV(false)} onChoose={rien} onOther={autre} />;
    }
    const t = poser(<Page />);
    act(() => t.root.findAll((n) => n.props.accessibilityLabel === 'Autre nom' && n.props.onPress)[0].props.onPress());
    expect(autre).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(600));
    expect(autre).toHaveBeenCalledTimes(1);
    act(() => t.unmount());
  });
});
