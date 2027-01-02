/**
 * PERCER UN MUR, EN DEUX GESTES ET PAS EN CINQ.
 *
 * Releve de chantier : « j'ai essaye de creer une ouverture sur un mur, ca
 * devrait proposer directement si on veut une porte, une fenetre, etc. avec
 * un beau pop-up image ».
 *
 * Le bouton « Ouvrir » du menu du mur posait une BAIE, toujours. Pour
 * obtenir une porte il fallait ensuite selectionner l'ouverture, ouvrir son
 * bandeau, entrer dans « Reglages de la menuiserie », declarer la nature,
 * puis corriger la largeur et la hauteur : cinq gestes, et un plan couvert
 * de trous entre-temps.
 *
 * Ce banc suit le parcours ENTIER, depuis l'ecran : on touche « Ouvrir »,
 * la feuille de choix s'ouvre, on touche « Porte », on VALIDE, et c'est une
 * porte aux cotes d'une porte qui se pose sur le mur vise.
 *
 * Demande du patron (30/12/2026) : quinze modeles en vignettes ; toucher choisit
 * et anime, « Ajouter » pose vraiment.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Pressable } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ChoixOuverture } from '../src/components/ChoixOuverture';
import { CATALOGUE, modeleDe, type CleModele } from '../src/geometry/modelesOuvertures';
import { COTES_MENUISERIE, useScanStore } from '../src/store/scanStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

/**
 * Les choix, cherches par leur ETIQUETTE PARLEE — celle que lit la
 * synthese vocale, et la seule chose qu'un banc ait le droit de connaitre
 * d'un dessin.
 */
const choix = (t: TestRenderer.ReactTestRenderer) =>
  t.root
    .findAll(
      (n) =>
        typeof n.props?.accessibilityLabel === 'string' &&
        n.props.accessibilityRole === 'button' &&
        n.props.accessibilityLabel !== 'Fermer',
    )
    .map((n) => n.props as { accessibilityLabel: string; onPress: () => void })
    // Un meme bouton apparait plusieurs fois dans l'arbre d'essai (le
    // composant, puis son noeud d'affichage) : on garde un choix par
    // etiquette, dans l'ordre ou la feuille les propose.
    .filter(
      (p, i, tous) =>
        tous.findIndex((q) => q.accessibilityLabel === p.accessibilityLabel) === i,
    );

/*
  LA FEUILLE SE FERME VRAIMENT.

  Premiere ecriture de ce banc : `onClose={() => {}}`. La feuille restait
  donc a l'ecran, `onClosed` n'arrivait jamais, et le choix — qui attend
  expressement la descente — ne partait pas. Le banc « prouvait » qu'aucune
  menuiserie ne se posait, alors que rien n'avait ete joue. On monte donc la
  feuille comme l'ecran la monte : avec l'etat qui la referme.
*/
const Cadre = ({
  onChoisir,
  actuel = null,
}: {
  onChoisir: (n: CleModele) => void;
  actuel?: CleModele | null;
}) => {
  const [ouverte, setOuverte] = React.useState(true);
  return (
    <ChoixOuverture
      visible={ouverte}
      actuel={actuel}
      onClose={() => setOuverte(false)}
      onChoisir={onChoisir}
    />
  );
};

const monter = (onChoisir: (n: CleModele) => void) => {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => {
    t = TestRenderer.create(<Cadre onChoisir={onChoisir} />);
  });
  return t;
};

describe('la feuille « qu’est-ce qu’on perce ? »', () => {
  it('offre les quinze modeles, chacun avec sa cote', () => {
    const t = monter(() => {});
    const mots = choix(t).map((c) => c.accessibilityLabel);
    for (const m of CATALOGUE) expect(mots.some((x) => x.startsWith(m.nomLong))).toBe(true);
    // La cote de depart est DITE, pas seulement dessinee : elle sera posee
    // telle quelle, et c'est ce qu'on corrige ensuite.
    expect(mots.find((m) => m.startsWith('Porte,'))).toContain('83');
    act(() => t.unmount());
  });

  it.each(CATALOGUE.map((m) => [m.nomLong, m.cle] as const))(
    'choisit « %s » au toucher, ne la rend qu’une fois validee',
    (mot, cle) => {
      const vus: string[] = [];
      const t = monter((n) => vus.push(n));
      act(() => choix(t).find((x) => x.accessibilityLabel.startsWith(`${mot},`))!.onPress());
      act(() => {
        jest.advanceTimersByTime(1500);
      });
      expect(vus).toEqual([]);
      act(() => choix(t).find((x) => x.accessibilityLabel.startsWith('Ajouter'))!.onPress());
      // Le choix voyage APRES la fermeture (iOS ne presente qu'une fenetre
      // modale a la fois) : on laisse la descente se jouer.
      act(() => {
        jest.advanceTimersByTime(400);
      });
      expect(vus).toEqual([cle]);
      act(() => t.unmount());
    },
  );

  /*
    LE CONTROLE EN SENS INVERSE : sans lui, une feuille qui appellerait
    `onChoisir` toute seule — au montage, par exemple — passerait pour juste.
  */
  it('ne pose rien tant que personne n’a touche', () => {
    const vus: string[] = [];
    const t = monter((n) => vus.push(n));
    act(() => {
      jest.advanceTimersByTime(400);
    });
    expect(vus).toEqual([]);
    act(() => t.unmount());
  });

  it('a bien un dessin par choix, et pas trois fois le meme', () => {
    // Une icone repetee n'informe pas : elle decore. Chaque vignette porte
    // donc son propre trace.
    const t = monter(() => {});
    const traces = t.root
      .findAllByType(Pressable)
      .filter((n) => typeof n.props.accessibilityLabel === 'string')
      .map((n) => JSON.stringify(n.props.children));
    expect(new Set(traces).size).toBe(traces.length);
    act(() => t.unmount());
  });
});

describe('les cotes posees', () => {
  it('sont celles du batiment courant, pas une fraction du mur', () => {
    // Le catalogue est la source unique : la feuille l'affiche, le store le
    // pose. Deux listes se seraient contredites au premier changement.
    expect(COTES_MENUISERIE.door.largeur).toBeCloseTo(0.83, 2);
    expect(COTES_MENUISERIE.window.allege).toBeCloseTo(0.95, 2);
    expect(COTES_MENUISERIE.opening.allege).toBeCloseTo(0, 3);
  });

  it('arrivent vraiment au plan quand la feuille rend son choix', () => {
    useScanStore.setState({
      walls: [
        {
          id: 'm1',
          type: 'wall',
          a: { x: 0, z: 0 },
          b: { x: 4, z: 0 },
          height: 2.5,
          yCenter: 1.25,
          roomId: 'r1',
        },
      ],
      openings: [],
    });
    const t = monter((n) => useScanStore.getState().addOpening('m1', n));
    const porte = choix(t).find((c) => c.accessibilityLabel.startsWith('Porte,'))!;
    act(() => porte.onPress());
    act(() => choix(t).find((c) => c.accessibilityLabel.startsWith('Ajouter'))!.onPress());
    act(() => {
      jest.advanceTimersByTime(400);
    });
    const o = useScanStore.getState().openings[0];
    expect(o.type).toBe('door');
    expect(modeleDe(o, 0)).toBe('porte');
    expect(Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z)).toBeCloseTo(0.83, 2);
    act(() => t.unmount());
  });
});

/*
  « SES COTES NE CHANGENT PAS », au-dessus de « 90 × 215 » : spécialiste UX,
  31/12/2026. Les tailles du catalogue servent à AJOUTER.
*/
it('changer de modèle ne montre aucune taille ; ajouter les montre toutes', () => {
  const tailles = (actuel: CleModele | null) => {
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      t = TestRenderer.create(<ChoixOuverture visible actuel={actuel} onClose={() => {}} onChoisir={() => {}} />);
    });
    const n = JSON.stringify(t.toJSON()).match(/\d+ × \d+|Ø \d+/g)?.length ?? 0;
    act(() => t.unmount());
    return n;
  };
  expect(tailles('porte')).toBe(0);
  expect(tailles(null)).toBeGreaterThanOrEqual(CATALOGUE.length);
});

/*
  UN APPUI, PAS DEUX : toucher le modèle puis « Changer pour : … » en demandait
  deux (relevé du patron, 02/01/2027). Ajouter garde son bouton : il perce un mur.
*/
it('« Changer de modèle » s’applique au toucher et se ferme ; « Ajouter » attend son bouton', () => {
  const touche = (actuel: CleModele | null) => {
    const choisis: unknown[] = [];
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      t = TestRenderer.create(<Cadre actuel={actuel} onChoisir={(m) => choisis.push(m)} />);
    });
    act(() => choix(t).find((c) => /galandage/i.test(c.accessibilityLabel))!.onPress());
    act(() => void jest.advanceTimersByTime(3000));
    act(() => t.unmount());
    return choisis;
  };
  expect(touche('porte')).toEqual(['galandage']);
  expect(touche(null)).toEqual([]);
});
