/**
 * DEUX TÉLÉPHONES QUI SE CROISENT NE S'ÉCRASENT PAS.
 *
 * L'app lit la version en ligne, puis envoie la sienne. Si l'autre téléphone
 * dépose entre les deux, sa version était écrasée. L'app annonce maintenant
 * celle dont elle part, et le serveur refuse si ce n'est plus la bonne.
 *
 * Le client du serveur est le vrai ; seul le réseau est joué, avec les règles
 * de `server/api.php` (éprouvées par server/tests/abonnement-au-depot-test.php).
 */
const mockDisque = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockDisque.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    mockDisque.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockDisque.delete(k);
  }),
}));

import { SERVEUR } from '../src/config/serveur';
import { resetPersistCache, useScanStore, type SavedScan } from '../src/store/scanStore';
import { useAccountStore } from '../src/store/accountStore';

const QUI = { identifiant: 'c1', jeton: 'j' };
const enLigne = new Map<string, { nom: string; contenu: string; maj: number }>();
let depots: Record<string, unknown>[] = [];
/** Ce que fait l'autre téléphone, juste avant que notre dépôt n'arrive. */
let entreTemps: (() => void) | null = null;
let serveurDAvant = false;

const repondre = (c: Record<string, unknown>) => {
  const scan = String(c.scan ?? '');
  const la = enLigne.get(scan);
  if (c.action === 'catalogue') {
    return { ok: true, plans: [...enLigne].map(([s, x]) => ({ scan: s, nom: x.nom, maj: x.maj, taille: 1 })) };
  }
  if (c.action === 'reprendre') return la ? { ok: true, ...la } : { ok: false, raison: 'Plan introuvable.' };
  if (c.action !== 'deposer') return { ok: true };
  depots.push(c);
  entreTemps?.();
  entreTemps = null;
  const ici = enLigne.get(scan);
  const maj = Number(c.maj);
  const passe = serveurDAvant || c.depart === undefined ? maj >= (ici?.maj ?? 0) : c.depart === (ici?.maj ?? 0);
  if (passe) enLigne.set(scan, { nom: String(c.nom), contenu: String(c.contenu), maj });
  if (serveurDAvant) return { ok: true };
  return passe ? { ok: true, ecrit: true, maj } : { ok: false, ecrit: false, maj: ici?.maj ?? 0, raison: 'Ce plan a changé en ligne entre-temps.' };
};

const st = () => useScanStore.getState();
const plan = (updatedAt: number, client: string): SavedScan =>
  ({
    id: 'p', name: 'Maison Leroy', createdAt: 1, updatedAt, modelPath: null, client,
    rooms: [], walls: [], openings: [], objects: [],
  }) as SavedScan;
const retoucher = (updatedAt: number, client: string) =>
  useScanStore.setState({ saves: st().saves.map((x) => (x.id === 'p' ? { ...x, updatedAt, client } : x)) });
const ailleurs = (maj: number, client: string) => () =>
  enLigne.set('p', { nom: 'Maison Leroy', maj, contenu: JSON.stringify(plan(maj, client)) });
const deposer = () => st().deposerAuCompte('p', QUI);
const clientEnLigne = () => JSON.parse(enLigne.get('p')!.contenu).client;
const clients = () => st().saves.map((x) => x.client).sort();

beforeEach(() => {
  mockDisque.clear();
  enLigne.clear();
  depots = [];
  entreTemps = null;
  serveurDAvant = false;
  resetPersistCache();
  SERVEUR.url = 'https://exemple.test';
  global.fetch = jest.fn(async (_u: unknown, init: unknown) => {
    const dit = repondre(JSON.parse((init as { body: string }).body));
    return { json: async () => dit };
  }) as never;
  useAccountStore.setState({ charge: true, compte: { id: 'c1', methode: 'email' } as never, jeton: 'j', pro: true });
  useScanStore.setState({
    saves: [plan(1000, 'départ')],
    savesCharges: true,
    currentSaveId: null,
    screen: 'home',
    brouillon: null,
    choixGarde: null,
    envoiEnLigne: { enAttente: [], dernierEnvoi: null },
  });
});
afterEach(() => {
  SERVEUR.url = '';
});

it('l’app annonce la version dont elle part : aucune, puis celle qu’elle a déposée', async () => {
  await deposer();
  retoucher(2000, 'suite');
  await deposer();
  expect(depots.map((d) => [d.depart, d.maj])).toEqual([[0, 1000], [1000, 2000]]);
  expect(clientEnLigne()).toBe('suite');
  expect(st().envoiEnLigne.enAttente).toEqual([]);
  expect(st().saves).toHaveLength(1);
});

it('l’autre dépose entre la lecture et l’envoi : sa version reste, puis on garde les deux', async () => {
  await deposer();
  retoucher(9000, 'retouche ici');
  entreTemps = ailleurs(5000, 'l’autre');
  await deposer();
  expect(clientEnLigne()).toBe('l’autre');
  // Pas en ligne, et pas dit en ligne.
  expect(st().envoiEnLigne.enAttente).toEqual(['p']);
  await st().mettreEnLigneCeQuiManque();
  expect(clients()).toEqual(['l’autre', 'retouche ici']);
  expect(clientEnLigne()).toBe('l’autre');
});

it('les deux tirent la même date : celle de l’autre ne passe pas pour la nôtre', async () => {
  await deposer();
  retoucher(9000, 'retouche ici');
  entreTemps = ailleurs(9000, 'l’autre');
  await deposer();
  await st().mettreEnLigneCeQuiManque();
  expect(clientEnLigne()).toBe('l’autre');
  expect(clients()).toEqual(['l’autre', 'retouche ici']);
});

it('le même plan, monté pour la première fois par deux téléphones à la fois', async () => {
  entreTemps = ailleurs(700, 'l’autre');
  await deposer();
  expect(clientEnLigne()).toBe('l’autre');
  await st().mettreEnLigneCeQuiManque();
  expect(clients()).toEqual(['départ', 'l’autre']);
});

it('un serveur d’avant, qui ne connaît ni `depart` ni `ecrit` : tout marche comme avant', async () => {
  serveurDAvant = true;
  await deposer();
  retoucher(2000, 'suite');
  await deposer();
  expect(clientEnLigne()).toBe('suite');
  expect(st().envoiEnLigne.enAttente).toEqual([]);
  expect(st().envoiEnLigne.dernierEnvoi).not.toBeNull();
  await st().mettreEnLigneCeQuiManque();
  expect(depots).toHaveLength(2);
  expect(st().saves).toHaveLength(1);
});
