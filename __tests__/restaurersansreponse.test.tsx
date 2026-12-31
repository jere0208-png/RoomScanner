/**
 * « PAS TROUVÉ » N'EST PAS « PAS DE RÉPONSE » — restaurer et acheter.
 *
 * Hors ligne, ou quand on refermait la demande d'identifiant Apple,
 * « Restaurer l'achat » répondait « Aucun abonnement trouvé » à quelqu'un
 * qui avait payé. Et un achat « non vérifié » s'entendait dire « Rien n'a
 * été débité », ce que l'app ne savait pas.
 *
 * Le module natif est en doublet ; `src/native/account` est le vrai.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { NativeModules } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { PaywallScreen } from '../src/screens/PaywallScreen';
import { ProfilScreen } from '../src/screens/ProfilScreen';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';
import { useAlerte } from '../src/ui/alerte';
import { panne } from '../src/ui/panne';

const swift = readFileSync(
  join(__dirname, '..', 'modules/react-native-room-scan/ios/RoomScanAccount.swift'),
  'utf8',
);
const natifs = NativeModules as Record<string, unknown>;
const restorePro = jest.fn(async (_ids: string[]): Promise<boolean | string> => false);
const purchasePro = jest.fn(async (_id: string): Promise<boolean> => true);
const horsLigne = () =>
  Object.assign(new Error('La connexion Internet semble interrompue.'), { code: 'SANS_REPONSE' });

let arbre: TestRenderer.ReactTestRenderer | null = null;
beforeEach(() => {
  restorePro.mockReset();
  restorePro.mockImplementation(async () => false);
  purchasePro.mockReset();
  natifs.RoomScanAccount = { restorePro, purchasePro };
  act(() => {
    useAlerte.setState({ courante: null, file: [] } as never);
    useScanStore.setState({ themePref: 'light' });
    useAccountStore.setState({
      charge: true,
      compte: null,
      invite: true,
      pro: false,
      proVia: null,
      jeton: null,
      paywallVisible: true,
      achatEnCours: false,
      restaurationEnCours: false,
    });
  });
});
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  delete natifs.RoomScanAccount;
});

const dit = () => useAlerte.getState().courante;
const monter = (ecran: React.ReactElement) => {
  act(() => {
    arbre = TestRenderer.create(ecran);
  });
  return arbre!.root.findAll(
    (n) => n.props?.accessibilityLabel === 'Restaurer l’achat' && typeof n.props?.onPress === 'function',
  )[0];
};
const toucher = (b: TestRenderer.ReactTestInstance) =>
  act(async () => {
    await b.props.onPress();
  });

describe.each([
  ['la page Pro', <PaywallScreen key="p" />, 'Aucun abonnement trouvé'],
  ['le profil', <ProfilScreen key="q" />, 'Aucun achat trouvé'],
])('« Restaurer l’achat » depuis %s', (_ou, ecran, titreAucun) => {
  it('l’App Store a répondu, il n’y a rien : on le dit, en un seul appel pour les deux abonnements', async () => {
    await toucher(monter(ecran));
    expect(dit()?.titre).toBe(titreAucun);
    expect(restorePro).toHaveBeenCalledTimes(1);
    expect(restorePro.mock.calls[0][0]).toEqual(['echoplan.pro.mensuel', 'echoplan.pro.annuel']);
  });

  it('hors ligne : pas de réponse, et surtout pas « aucun »', async () => {
    restorePro.mockImplementation(async () => {
      throw horsLigne();
    });
    await toucher(monter(ecran));
    expect(dit()?.titre).toBe('Pas de réponse de l’App Store');
    expect(dit()?.message).toMatch(/^Vérifiez votre accès à internet/);
    expect(useAlerte.getState().file).toHaveLength(0);
  });

  it('demande refermée : on se tait', async () => {
    restorePro.mockImplementation(async () => 'annule');
    await toucher(monter(ecran));
    expect(dit()).toBeNull();
  });

  it('deux appuis : une seule demande, une seule réponse', async () => {
    let finir!: (v: boolean) => void;
    restorePro.mockImplementation(() => new Promise<boolean>((r) => (finir = r)));
    const b = monter(ecran);
    await act(async () => {
      const deux = [b.props.onPress(), b.props.onPress()];
      await Promise.resolve();
      finir(true);
      await Promise.all(deux);
    });
    expect(restorePro).toHaveBeenCalledTimes(1);
    expect(dit()?.titre).toBe('Abonnement restauré');
    expect(useAlerte.getState().file).toHaveLength(0);
    expect(useAccountStore.getState().pro).toBe(true);
  });
});

it('hors ligne, le Pro déjà connu reste, et le verrou se rouvre', async () => {
  useAccountStore.setState({ pro: true, proVia: 'abonnement' });
  restorePro.mockImplementation(async () => {
    throw horsLigne();
  });
  await expect(useAccountStore.getState().restaurerPro()).rejects.toThrow('interrompue');
  expect(useAccountStore.getState().pro).toBe(true);
  expect(useAccountStore.getState().restaurationEnCours).toBe(false);
});

it('le natif lit les droits de l’appareil même sans synchro, et ne dit « non » qu’avec elle', () => {
  const f = swift.slice(swift.indexOf('func restorePro'), swift.indexOf('func proExpiry'));
  expect(f).toContain('_ productIds: [String]');
  const ordre = [
    'try await AppStore.sync()',
    'echec = error',
    'Transaction.currentEntitlements',
    'productIds.contains(transaction.productID)',
    'resolve(true)',
    'guard let raison = echec else {',
    'resolve(false)',
    'StoreKitError.userCancelled',
    'resolve("annule")',
    'reject("SANS_REPONSE"',
  ].map((x) => f.indexOf(x));
  expect(ordre).not.toContain(-1);
  expect([...ordre].sort((a, b) => a - b)).toEqual(ordre);
  expect(
    readFileSync(join(__dirname, '..', 'modules/react-native-room-scan/ios/RoomScan.m'), 'utf8'),
  ).toContain('restorePro:(NSArray *)productIds');
});

describe('« Rien n’a été débité » : seulement quand on le sait', () => {
  it('un achat non vérifié ne l’affirme plus, et mène à « Restaurer l’achat »', async () => {
    purchasePro.mockImplementation(async () => {
      throw Object.assign(new Error('Transaction non vérifiée par l’App Store'), { code: 'achat' });
    });
    act(() => {
      arbre = TestRenderer.create(<PaywallScreen />);
    });
    const acheter = arbre!.root.findAll(
      (n) => n.props?.testID === 'bouton-sabonner' && typeof n.props?.onPress === 'function',
    )[0];
    await toucher(acheter);
    expect(dit()?.message).not.toMatch(/Rien n.a été débité/);
    expect(dit()?.message).toContain('« Restaurer l’achat »');
    expect(panne('achat').message).not.toMatch(/Rien n.a été débité/);
  });

  it('arrêté avant la feuille d’Apple, on rassure', () => {
    expect(panne('achat', { code: 'AVANT_PAIEMENT', message: 'hors ligne' }).message).toMatch(/^Rien n’a été débité\./);
    // Le natif ne rend ce code qu'avant de lancer l'achat.
    const f = swift.slice(swift.indexOf('func purchasePro'), swift.indexOf('func webAuth'));
    expect(f.lastIndexOf('reject("AVANT_PAIEMENT"')).toBeGreaterThan(-1);
    expect(f.lastIndexOf('"AVANT_PAIEMENT"')).toBeLessThan(f.indexOf('produit.purchase()'));
  });
});
