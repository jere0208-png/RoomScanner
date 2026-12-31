/**
 * LE PRO AU RETOUR DANS L'APP — ni oublié, ni repris à tort.
 *
 * 1. Un achat validé plus tard (« Demander l'achat », la banque) ne donnait
 *    le Pro qu'au prochain lancement : l'abonnement se relit maintenant à
 *    chaque retour au premier plan.
 * 2. Relu plus souvent, il ne doit pas retirer le Pro qu'on vient de payer,
 *    si l'App Store répond encore « aucun » dans les minutes qui suivent.
 * 3. Et un abonnement vraiment fini doit toujours s'arrêter.
 *
 * Le module natif est en doublet ; `src/native/account` est le vrai.
 */
const mockMagasin = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockMagasin.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    mockMagasin.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockMagasin.delete(k);
  }),
}));
jest.mock('../src/net/coffrePlans', () => ({
  deposerPlan: jest.fn(async () => true),
  catalogueDesPlans: jest.fn(async () => []),
  reprendrePlan: jest.fn(async () => null),
}));
// Les écrans en façade : on ne regarde ici que le câblage d'App.
jest.mock('../src/screens/HomeScreen', () => ({ HomeScreen: () => null }));
jest.mock('../src/screens/ScanScreen', () => ({ ScanScreen: () => null }));
jest.mock('../src/screens/ResultScreen', () => ({ ResultScreen: () => null }));
jest.mock('../src/screens/LibraryScreen', () => ({ LibraryScreen: () => null }));
jest.mock('../src/screens/ExportScreen', () => ({ ExportScreen: () => null }));
jest.mock('../src/screens/CameraScreen', () => ({ CameraScreen: () => null }));
jest.mock('../src/screens/SignInScreen', () => ({ SignInScreen: () => null }));
jest.mock('../src/screens/PaywallScreen', () => ({ PaywallScreen: () => null }));
jest.mock('../src/components/SurprisePro', () => ({ SurprisePro: () => null }));

import React from 'react';
import { AppState, NativeModules } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import App from '../App';
import { SERVEUR } from '../src/config/serveur';
import { useAccountStore } from '../src/store/accountStore';

const CLE = 'roomscanner.compte.v1';
const COMPTE = { id: 'email:sam@exemple.fr', methode: 'email' as const };
const DEPART = new Date('2026-03-02T10:00:00Z').getTime();
const MINUTE = 60_000;
const AUCUN = { aucun: true };
const abonne = () => ({ produit: 'echoplan.pro.mensuel', expiration: Date.now() + 30 * 24 * 60 * MINUTE, reconduit: true });

const appStore = {
  accountMarker: jest.fn(async () => null),
  setAccountMarker: jest.fn(async () => true),
  purchasePro: jest.fn(async (): Promise<boolean | 'attente'> => true),
  proExpiry: jest.fn(async (): Promise<unknown> => AUCUN),
};
const natifs = NativeModules as Record<string, unknown>;
const ac = () => useAccountStore.getState();
const laisser = async () => {
  for (let i = 0; i < 60; i++) await Promise.resolve();
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(DEPART);
  mockMagasin.clear();
  natifs.RoomScanAccount = appStore;
  appStore.purchasePro.mockReset();
  appStore.purchasePro.mockImplementation(async () => true);
  appStore.proExpiry.mockReset();
  appStore.proExpiry.mockImplementation(async () => AUCUN);
  useAccountStore.setState({
    charge: true,
    compte: COMPTE,
    invite: false,
    jeton: null,
    pro: false,
    proVia: null,
    proEcheance: null,
    paywallVisible: false,
    achatRecent: null,
    proDuServeur: null,
  });
});
afterEach(() => {
  SERVEUR.url = '';
  delete natifs.RoomScanAccount;
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('au retour au premier plan', () => {
  let etats: ((e: string) => void)[] = [];
  let arbre: TestRenderer.ReactTestRenderer | null = null;

  const ouvrirLApp = async (local: Record<string, unknown>) => {
    mockMagasin.set(CLE, JSON.stringify(local));
    etats = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, f: (e: string) => void) => {
      etats.push(f);
      return { remove: () => undefined };
    }) as never);
    await act(async () => {
      arbre = TestRenderer.create(<App />);
      await laisser();
    });
  };
  const revenir = () =>
    act(async () => {
      for (const f of etats) f('background');
      for (const f of etats) f('active');
      await laisser();
    });
  afterEach(() => {
    act(() => arbre?.unmount());
    arbre = null;
  });

  it('l’achat validé entre-temps donne le Pro, sans relancer l’app', async () => {
    await ouvrirLApp({ compte: COMPTE });
    act(() => ac().ouvrirPaywall());
    expect(ac().pro).toBe(false);
    // Le parent accepte pendant qu'EchoPlan est rangée.
    appStore.proExpiry.mockImplementation(async () => abonne());
    await revenir();
    expect(ac().pro).toBe(true);
    expect(ac().proVia).toBe('abonnement');
    // La page qui le vendait se referme.
    expect(ac().paywallVisible).toBe(false);
  });

  it('un abonnement fini pendant l’absence s’arrête', async () => {
    appStore.proExpiry.mockImplementation(async () => abonne());
    await ouvrirLApp({ compte: COMPTE, pro: true, proVia: 'abonnement' });
    expect(ac().pro).toBe(true);
    appStore.proExpiry.mockImplementation(async () => AUCUN);
    await revenir();
    expect(ac().pro).toBe(false);
  });

  it('juste après l’achat, un « aucun » en retard ne retire rien', async () => {
    await ouvrirLApp({ compte: COMPTE });
    await act(async () => {
      await ac().acheterPro();
      await laisser();
    });
    await revenir();
    expect(ac().pro).toBe(true);
  });
});

describe('le Pro qu’on vient de payer', () => {
  it('tient quelques minutes contre un « aucun », puis l’App Store a le dernier mot', async () => {
    await ac().acheterPro();
    await laisser();
    expect(ac().pro).toBe(true);
    jest.setSystemTime(DEPART + 9 * MINUTE);
    await ac().rafraichirEcheance();
    expect(ac().pro).toBe(true);
    jest.setSystemTime(DEPART + 11 * MINUTE);
    await ac().rafraichirEcheance();
    expect(ac().pro).toBe(false);
  });

  it('tient aussi quand l’app est relancée aussitôt', async () => {
    await ac().acheterPro();
    await laisser();
    // Relancée : la mémoire est vide, seul le disque se souvient.
    useAccountStore.setState({ compte: null, pro: false, proVia: null, achatRecent: null });
    jest.setSystemTime(DEPART + MINUTE);
    await ac().charger();
    await laisser();
    expect(ac().pro).toBe(true);
  });

  it('reculer l’horloge ne prolonge pas un abonnement fini', async () => {
    await ac().acheterPro();
    await laisser();
    jest.setSystemTime(DEPART - 24 * 60 * MINUTE);
    await ac().rafraichirEcheance();
    expect(ac().pro).toBe(false);
  });

  it('ne protège pas un autre compte, et ne laisse pas l’identifiant sur le disque', async () => {
    await ac().acheterPro();
    await laisser();
    useAccountStore.setState({ compte: { id: 'email:autre@exemple.fr', methode: 'email' } });
    await ac().rafraichirEcheance();
    expect(ac().pro).toBe(false);
    ac().deconnecter();
    await laisser();
    expect(mockMagasin.get(CLE)).not.toContain('sam@exemple.fr');
  });
});

describe('l’abonnement que le serveur connaît', () => {
  const serveur = (pro: string) => {
    SERVEUR.url = 'https://exemple.test';
    jest.spyOn(global, 'fetch').mockImplementation((async () => {
      // Plus lent que l'App Store, qui répond sur le téléphone.
      await laisser();
      return { json: async () => ({ ok: true, pro, plans: 0 }) };
    }) as never);
  };
  const LOCAL = JSON.stringify({ compte: COMPTE, pro: true, proVia: 'abonnement', jeton: 'J1' });

  it('payé avec un autre identifiant Apple : le « aucun » de ce téléphone ne le retire pas', async () => {
    mockMagasin.set(CLE, LOCAL);
    serveur('abonnement');
    await ac().charger();
    expect(ac().pro).toBe(true);
    await ac().rafraichirEcheance();
    expect(ac().pro).toBe(true);
  });

  it('fini partout : la réponse du serveur ne ranime pas le Pro que l’App Store vient de retirer', async () => {
    mockMagasin.set(CLE, LOCAL);
    serveur('');
    await ac().charger();
    expect(ac().pro).toBe(false);
  });
});
