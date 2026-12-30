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
import { StyleSheet } from 'react-native';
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

  /*
    Relevé du patron : « la croix devrait avoir un encadrement circulaire pour
    mieux la voir ». Un écran qui dessine la sienne en sort : on l'interdit.
    Restent nues celles qui RETIRENT quelque chose (un meuble, un mur, une
    photo) et celles d'une ligne de texte, qui ne ferment aucune fenêtre.
  */
  it('vit dans son rond : personne ne dessine la sienne', () => {
    const permis = ['CroixFermer.tsx', 'CloseCross.tsx', 'AstuceHote.tsx', 'StripBar.tsx', 'SupportSheet.tsx', 'FloorplanEditor.tsx', 'LibraryScreen.tsx'];
    const fautifs = fichiers(SRC).filter((f) => /<CloseCross/.test(fs.readFileSync(f, 'utf8')) && !permis.includes(path.basename(f)));
    expect(fautifs.map((f) => path.basename(f))).toEqual([]);
  });

  it('se voit : 36 points dans une fenêtre, 44 sur une image, et 48 sous le doigt', () => {
    for (const [lieu, taille] of [['feuille', 36], ['page', 36], ['image', 44]] as const) {
      const t = poser(<CroixFermer lieu={lieu} onFermer={rien} />);
      const b = t.root.findAll((n) => n.props.accessibilityLabel === 'Fermer' && typeof n.props.hitSlop === 'number')[0];
      const st = StyleSheet.flatten(b.props.style);
      expect([lieu, st.width, st.height]).toEqual([lieu, taille, taille]);
      expect(st.backgroundColor).toBeTruthy();
      expect(taille + 2 * b.props.hitSlop).toBeGreaterThanOrEqual(48);
      act(() => t.unmount());
    }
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
