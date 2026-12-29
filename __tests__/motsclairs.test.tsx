/**
 * LES MOTS QUE COMPREND QUELQU'UN QUI N'EST PAS ÉLECTRICIEN.
 *
 * Relevé du patron, après une passe globale sur l'application : « on doit
 * penser utilisateur simple, sans professionnalisme forcément. On doit rendre
 * la chose ludique. »
 *
 * LA PAGE PRO PARLAIT MAL À QUELQU'UN QUI N'EST PAS DU MÉTIER (le ticket et la
 * page des gammes aussi : ils sont partis avec le devis).
 *
 *   Elle vendait « Meubles, 3D et cotes au centimètre » et
 *      « Tous les exports : PDF, DXF, CSV ». Or RIEN DE TOUT ÇA N'EST
 *      VERROUILLÉ : le seul palier de l'application est le NOMBRE de plans.
 *      Un utilisateur gratuit se voyait donc vendre ce qu'il était déjà en
 *      train d'utiliser — c'est le pire endroit pour dire une chose fausse,
 *      celui où l'on demande de l'argent.
 *
 * Ce banc le tient par la MESURE : il lit le code
 * source des écrans pour vérifier qu'aucun ne consulte l'abonnement. Le jour
 * où l'export sera vraiment réservé, cette épreuve tombera — et c'est
 * exactement ce qu'on veut, puisque la page pourra alors le promettre.
 */
const mockCoffre = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockCoffre.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    mockCoffre.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockCoffre.delete(k);
  }),
}));

jest.mock('react-native-room-scan', () => ({
  RoomScan: {
    isSupported: jest.fn(async () => true),
    viewModel: jest.fn(async () => false),
  },
  scanEvents: {
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    removeAllListeners: jest.fn(),
  },
  laserEvents: {
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    removeAllListeners: jest.fn(),
  },
  RoomScanView: 'RoomScanView',
  RoomScanCanvas: undefined,
}));

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { PaywallScreen } from '../src/screens/PaywallScreen';
import { useAccountStore } from '../src/store/accountStore';

beforeAll(() => jest.useFakeTimers());
afterAll(() => jest.useRealTimers());

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});
beforeEach(() => {
  mockCoffre.clear();
});

const mots = (t: TestRenderer.ReactTestRenderer): string[] =>
  t.root
    .findAllByType(Text)
    .map((n) =>
      (Array.isArray(n.props.children) ? n.props.children : [n.props.children])
        .filter((x: unknown) => typeof x === 'string' || typeof x === 'number')
        .join(''),
    )
    .filter((s) => s.length > 0);

/** Toutes les phrases de l'écran, collées : on y cherche une idée, pas un mot. */
const prose = (t: TestRenderer.ReactTestRenderer) => mots(t).join(' § ');

describe('la page Pro ne vend que ce qu’elle verrouille vraiment', () => {
  const ouvrir = async () => {
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      /*
        LA PAGE VIT DANS UN `Modal`, et un modal fermé ne rend RIEN. La
        première écriture de ce banc montait la page sans la lever : deux
        épreuves passaient au vert sur une chaîne vide, ce qui est pire
        qu'un rouge — elles auraient laissé passer n'importe quelle promesse.
      */
      useAccountStore.setState({
        pro: false,
        plansUtilises: 0,
        paywallVisible: true,
      });
      t = TestRenderer.create(<PaywallScreen />);
    });
    await act(async () => {});
    arbre = t;
    return t;
  };

  /**
   * L'ABONNEMENT N'EST LU QU'À LA PORTE, mesuré sur le code et non sur la
   * mémoire : les écrans qui rendent la 3D, les cotes et l'aperçu des
   * exports ne consultent jamais `pro` eux-mêmes — la seule barrière est
   * `exportOuvert`, au moment d'envoyer.
   */
  const lireSource = (chemin: string) =>
    readFileSync(join(__dirname, '..', 'src', chemin), 'utf8');

  it('aucun écran ne réserve la 3D ni l’aperçu à l’abonné', () => {
    for (const f of ['screens/ResultScreen.tsx', 'screens/ExportScreen.tsx']) {
      const src = lireSource(f);
      expect(`${f} : ${/\bst?\.pro\b/.test(src)}`).toBe(`${f} : false`);
    }
  });

  it('seules les FEUILLES du dossier se floutent, par une seule porte', () => {
    /*
      LA RÈGLE A BOUGÉ, À LA DEMANDE DU PATRON : « sans abonnement, donne-lui
      la possibilité de voir son PDF flouté, avec de gros filigranes
      EchoPlan ». L'écran d'export lit donc l'abonnement — UNE fois, par
      `useDossierNet`, et pour le seul aperçu des feuilles. Le plan, la 3D,
      les cotes et la composition du dossier restent libres et nets.
    */
    const src = lireSource('screens/ExportScreen.tsx');
    expect(src.match(/useDossierNet\(\)/g)?.length).toBe(1);
    expect(src).not.toMatch(/<Iso3DView[^>]*net/);
    expect(src).not.toMatch(/<PlanPreview[^>]*net/);
  });

  it('donc elle ne promet pas la 3D ni les meubles comme un déblocage', async () => {
    /*
      C'EST LA CONSÉQUENCE DE L'ÉPREUVE DU DESSUS, et c'est elle qui compte :
      promettre de débloquer ce qui n'est pas bloqué, c'est mentir à celui à
      qui l'on demande de l'argent. Ce qui est vraiment réservé, c'est
      d'ENVOYER son plan et de le sauvegarder en ligne.
    */
    const lus = prose(await ouvrir());
    expect(lus).not.toMatch(/Tous les exports/i);
    expect(lus).not.toMatch(/Meubles, 3D et cotes au centimètre/i);
  });

  it('elle dit ce qui est RÉSERVÉ : les exports, la sauvegarde', async () => {
    const lus = prose(await ouvrir()).toLowerCase();
    expect(lus).toMatch(/pdf/);
    expect(lus).toMatch(/dxf/);
    expect(lus).toMatch(/sauvegard/);
    // Le devis et les prix du magasin sont partis : on ne les vend plus.
    expect(lus).not.toMatch(/devis|magasin/);
    expect(lus).toMatch(/liste du matériel/);
  });

  it('et elle dit ce qui est GRATUIT, avant de demander de l’argent', async () => {
    /*
      Le contrôle en sens inverse d'une page de vente honnête : si elle ne
      nomme que ce qu'on gagne à payer, elle laisse croire que le reste est
      fermé. Scanner, mesurer, meubler et explorer sont gratuits sans
      limite — c'est vrai, c'est généreux, et ça se dit.
    */
    expect(prose(await ouvrir()).toLowerCase()).toMatch(
      /premier logement|gratuit/,
    );
  });
});
