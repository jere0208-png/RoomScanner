/**
 * L'ABONNEMENT PART AVEC LE PLAN, ET NE LE BLOQUE JAMAIS.
 *
 * Le serveur ne savait rien des abonnés de l'App Store. L'app joint à chaque
 * plan déposé la transaction signée par Apple ; valable, le serveur
 * l'inscrit au compte. Dans tous les autres cas, le dépôt se fait quand même.
 *
 * Le serveur se vérifie par ses bancs PHP, qui déroulent le vrai code.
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

import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { NativeModules } from 'react-native';
import { SERVEUR } from '../src/config/serveur';
import { deposerPlan } from '../src/net/coffrePlans';
import { useAccountStore } from '../src/store/accountStore';

const racine = join(__dirname, '..');
const lire = (...p: string[]) => readFileSync(join(racine, ...p), 'utf8');
const natifs = NativeModules as Record<string, unknown>;
const QUI = { identifiant: 'email:sam@exemple.fr', jeton: 'J1' };
const PLAN = { scan: 's1', nom: 'Chez Dupont', maj: 1, contenu: '{}' };
const JWS = 'entete.charge.signature';

let recus: Record<string, unknown>[] = [];
const proExpiry = jest.fn(async (): Promise<unknown> => null);
const compte = { id: QUI.identifiant, methode: 'email' as const };
const laisser = async () => {
  for (let i = 0; i < 40; i++) await Promise.resolve();
};

beforeEach(() => {
  recus = [];
  mockMagasin.clear();
  natifs.RoomScanAccount = {
    proExpiry,
    accountMarker: jest.fn(async () => null),
    setAccountMarker: jest.fn(async () => true),
  };
  SERVEUR.url = 'https://exemple.test';
  global.fetch = jest.fn(async (_u: unknown, init: unknown) => {
    recus.push(JSON.parse((init as { body: string }).body));
    return { json: async () => ({ ok: true }) };
  }) as never;
  useAccountStore.setState({ compte, invite: false, jeton: 'J1', pro: false, proVia: null, achatRecent: null, proDuServeur: null });
});
afterEach(() => {
  SERVEUR.url = '';
  delete natifs.RoomScanAccount;
});

const abonne = () => ({ produit: 'echoplan.pro.mensuel', expiration: Date.now() + 1e9, reconduit: true, preuve: JWS });
const relire = async (dit: unknown) => {
  proExpiry.mockImplementation(async () => dit);
  await useAccountStore.getState().rafraichirEcheance();
  await laisser();
};

describe('l’app', () => {
  it('joint au plan la preuve que ce téléphone tient', async () => {
    await relire(abonne());
    expect(await deposerPlan(QUI, PLAN)).toBe(true);
    expect(recus).toEqual([{ action: 'deposer', ...QUI, ...PLAN, preuve: JWS }]);
  });

  it('dépose sans elle quand l’App Store dit « aucun »', async () => {
    await relire(abonne());
    await relire({ aucun: true });
    expect(await deposerPlan(QUI, PLAN)).toBe(true);
    expect(recus).toEqual([{ action: 'deposer', ...QUI, ...PLAN }]);
  });

  it('ne l’écrit jamais sur le téléphone, et ne la donne qu’au dépôt', async () => {
    await relire(abonne());
    expect(useAccountStore.getState().pro).toBe(true);
    expect(mockMagasin.size).toBeGreaterThan(0);
    expect([...mockMagasin.values()].join()).not.toContain(JWS);
    const sources = (d: string): string[] =>
      readdirSync(d).flatMap((n) => {
        const p = join(d, n);
        return statSync(p).isDirectory() ? sources(p) : /\.tsx?$/.test(n) ? [p] : [];
      });
    const lisent = sources(join(racine, 'src')).filter((f) => readFileSync(f, 'utf8').includes('preuveConnue'));
    expect(lisent.map((f) => f.slice(racine.length + 1)).sort()).toEqual(['src/native/account.ts', 'src/net/coffrePlans.ts']);
  });

  it('la page Confidentialité le dit', () => {
    const page = lire('src', 'screens', 'ConfidentialiteScreen.tsx');
    expect(page).toContain('le reçu signé par Apple');
    expect(page).toContain('que le numéro et la date de fin');
  });
});

describe('un Pro que le serveur connaît s’arrête quand il doit', () => {
  const FIN = Date.now() + 1e9;
  const tenu = (fin: number | null) =>
    useAccountStore.setState({ pro: true, proVia: 'abonnement', proDuServeur: { qui: compte.id, fin } });

  it('payé avec un autre identifiant Apple : il tient jusqu’à sa fin, pas après', async () => {
    tenu(FIN);
    await relire({ aucun: true, rembourse: false });
    expect(useAccountStore.getState().pro).toBe(true);
    // L'app restée ouverte des jours : la fin est passée, sans relance.
    tenu(Date.now() - 1);
    await relire({ aucun: true, rembourse: false });
    expect(useAccountStore.getState().pro).toBe(false);
  });

  it('remboursé sur ce téléphone : il s’arrête, et le lancement suivant ne le rend pas', async () => {
    mockMagasin.set('roomscanner.compte.v1', JSON.stringify({ compte, pro: true, proVia: 'abonnement', jeton: 'J1' }));
    proExpiry.mockImplementation(async () => ({ aucun: true, rembourse: true }));
    global.fetch = jest.fn(async () => {
      await laisser();
      return { json: async () => ({ ok: true, pro: 'abonnement', echeance: FIN, plans: 0 }) };
    }) as never;
    await useAccountStore.getState().charger();
    await laisser();
    expect(useAccountStore.getState().proDuServeur).toEqual({ qui: compte.id, fin: FIN });
    expect(useAccountStore.getState().pro).toBe(false);
  });

  it('le natif regarde la dernière transaction, reprise ou non', () => {
    const swift = lire('modules', 'react-native-room-scan', 'ios', 'RoomScanAccount.swift');
    expect(swift).toContain('await Transaction.latest(for: id)');
    expect(swift).toContain('"rembourse": derniere?.revocationDate != nil');
  });
});

describe('le serveur', () => {
  const api = lire('server', 'api.php');
  const banc = (nom: string) => {
    try {
      return execFileSync('php', [join(racine, 'server', 'tests', nom)], { encoding: 'utf8' });
    } catch (e) {
      const { stdout, stderr, message } = e as { stdout?: string; stderr?: string; message: string };
      return `${message}\n${stdout ?? ''}\n${stderr ?? ''}`;
    }
  };
  let php = false;
  try {
    execFileSync('php', ['-v'], { stdio: 'ignore' });
    php = true;
  } catch {
    php = false;
  }
  const siPhp = php ? it : it.skip;

  siPhp('dépose toujours, inscrit une preuve valable, et refuse deux téléphones qui se croisent', () => {
    expect(banc('abonnement-au-depot-test.php')).toContain('Tout passe.');
  });

  siPhp('ne croit que ce qu’Apple a signé', () => {
    expect(banc('preuve-apple-test.php')).toContain('Tout passe.');
  });

  it('`connecter` et `etat` rendent un Pro dont l’échéance a été contrôlée', () => {
    const lecture = api.slice(api.indexOf('function compteDe('), api.indexOf('function echeanceDe('));
    expect(lecture).toContain("$ligne['pro'] = '';");
    const connecter = api.slice(api.indexOf("if ($action === 'connecter')"), api.indexOf('// Toutes les actions suivantes exigent le jeton.'));
    expect(connecter).toContain('$compte = compteDe($db, $identifiant);');
    expect(connecter).toContain("'echeance' => echeanceDe($compte)");
  });
});
