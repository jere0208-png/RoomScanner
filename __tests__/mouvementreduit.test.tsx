/**
 * « RÉDUIRE LES ANIMATIONS » VAUT PARTOUT.
 *
 * La levée de la maquette, les feuilles et les fourmis le respectaient déjà ;
 * les messages, les fondus, les anneaux de pose et la page des notifications
 * glissaient encore pour qui a demandé à iOS que rien ne bouge.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import * as fs from 'fs';
import * as path from 'path';
import React from 'react';
import { AccessibilityInfo, Animated, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { AstuceHote, ECHO_ASTUCE } from '../src/components/AstuceHote';
import { BulleHote } from '../src/components/BulleHote';
import { Presse } from '../src/components/Presse';
import { Text } from '../src/components/Texte';
import { useNaissances } from '../src/components/Vivant';
import { astuce, useAstuce } from '../src/ui/astuce';
import { useBulle } from '../src/ui/bulle';
import { dureeDuMouvement, useReduceMotion } from '../src/ui/useReduceMotion';

const A11y = AccessibilityInfo as unknown as { isReduceMotionEnabled: jest.Mock };

/** Monte de quoi lire le réglage : la mémoire du module suit. */
async function regler(reduit: boolean) {
  A11y.isReduceMotionEnabled.mockImplementation(() => Promise.resolve(reduit));
  const Lecteur = () => {
    useReduceMotion();
    return null;
  };
  let t!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    t = TestRenderer.create(<Lecteur />);
  });
  act(() => t.unmount());
}

let arbre: TestRenderer.ReactTestRenderer | null = null;
const monter = (e: React.ReactElement) => {
  act(() => {
    arbre = TestRenderer.create(e);
  });
  return arbre!;
};

afterEach(async () => {
  act(() => arbre?.unmount());
  arbre = null;
  act(() => {
    useAstuce.setState({ courante: null, file: [] });
    useBulle.getState().cacher();
  });
  jest.restoreAllMocks();
  await regler(false);
});

/** Toutes les durées demandées pendant `faire`. */
function durees(faire: () => void): number[] {
  const vues: number[] = [];
  const vrai = Animated.timing;
  const espion = jest.spyOn(Animated, 'timing').mockImplementation((v, c) => {
    // L'écho de la pastille se prépare toujours, mais ne part pas (`immobile`).
    if (c.duration !== ECHO_ASTUCE) vues.push(c.duration ?? 500);
    return vrai(v, c);
  });
  faire();
  espion.mockRestore();
  return vues;
}

const poseUnMot = () => {
  monter(<AstuceHote />);
  act(() => astuce('Plan enregistré.'));
};
const poseUneBulle = () => {
  monter(<BulleHote />);
  act(() => useBulle.getState().montrer('Aucun meuble à afficher', 100, 300));
};

describe('les messages', () => {
  it.each([
    ['le message d’en haut', poseUnMot],
    ['la bulle', poseUneBulle],
  ])('%s paraît sans glisser', async (_nom, faire) => {
    await regler(true);
    const vues = durees(faire);
    expect(vues.length).toBeGreaterThan(0);
    expect(vues.every((d) => d === 0)).toBe(true);
  });

  it('et ils glissent toujours pour les autres', async () => {
    await regler(false);
    expect(durees(poseUneBulle).some((d) => d > 0)).toBe(true);
  });
});

describe('le plan', () => {
  function Compte({ ids }: { ids: string[] }) {
    const nes = useNaissances(ids);
    return <Text>{nes.size}</Text>;
  }
  const lu = (t: TestRenderer.ReactTestRenderer) => String(t.root.findByType(Text).props.children);

  it.each([
    [true, '0'],
    [false, '1'],
  ])('réduit = %s : un appareil posé lève %s anneau', async (reduit, attendu) => {
    jest.useFakeTimers();
    await regler(reduit);
    const t = monter(<Compte ids={['a']} />);
    const deux = ['a', 'b'];
    act(() => t.update(<Compte ids={deux} />));
    expect(lu(t)).toBe(attendu);
    act(() => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
  });
});

describe('la gelée', () => {
  it('ne s’enfonce ni ne rebondit, et son voile est immédiat', async () => {
    await regler(true);
    const t = monter(
      <Presse accessibilityLabel="Oui" onPress={() => {}}>
        <View />
      </Presse>,
    );
    const ressorts = jest.spyOn(Animated, 'spring');
    const p = (t.root.findByType(Presse).children[0] as TestRenderer.ReactTestInstance).props;
    const e = { nativeEvent: {} };
    const vues = durees(() => {
      act(() => p.onPressIn(e));
      act(() => p.onPressOut(e));
    });
    expect(ressorts).not.toHaveBeenCalled();
    expect(vues).toEqual([0, 0]);
  });
});

it('une durée suit le réglage', async () => {
  await regler(true);
  expect(dureeDuMouvement(240)).toBe(0);
  await regler(false);
  expect(dureeDuMouvement(240)).toBe(240);
});

/**
 * UN FICHIER NEUF QUI ANIME LIT LE RÉGLAGE. Un seul en est dispensé : la ligne
 * qu'on glisse pour supprimer n'anime rien d'elle-même, elle finit le geste du
 * doigt.
 */
it('tout fichier qui anime connaît le réglage', () => {
  const DISPENSES = ['GlisserPourSupprimer.tsx'];
  const fichiers = (d: string): string[] =>
    fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
      const p = path.join(d, e.name);
      return e.isDirectory() ? fichiers(p) : /\.tsx?$/.test(e.name) ? [p] : [];
    });
  const fautifs = fichiers(path.join(__dirname, '..', 'src'))
    .filter((f) => {
      const src = fs.readFileSync(f, 'utf8');
      return (
        /Animated\.(timing|spring|loop|decay)\(|LayoutAnimation\./.test(src) &&
        !/reduireLesAnimations|useReduceMotion|useMoinsDeMouvement|dureeDuMouvement|isReduceMotionEnabled/.test(src)
      );
    })
    .map((f) => path.basename(f))
    .filter((f) => !DISPENSES.includes(f));
  expect(fautifs).toEqual([]);
});

/** Une boucle ne s'arrête jamais : lampes et prises de la maquette battaient encore. Chacune lit le réglage juste avant de partir. */
it('aucune boucle ne part sans lire le réglage', () => {
  const dossier = path.join(__dirname, '..', 'src', 'components');
  const fautives = fs
    .readdirSync(dossier)
    .filter((f) => f.endsWith('.tsx'))
    .flatMap((f) =>
      fs.readFileSync(path.join(dossier, f), 'utf8').split('Animated.loop(').slice(0, -1)
        .filter((avant) => !/[rR]edui|immobile|calme/.test(avant.split('\n').slice(-14).join('\n')))
        .map(() => f),
    );
  expect(fautives).toEqual([]);
});
