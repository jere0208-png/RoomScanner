/**
 * UN PLAN COUPÉ EN DESCENDANT REVIENT AU LANCEMENT SUIVANT — relevé du
 * testeur « robustesse ».
 *
 * Trois plans au compte, un téléphone neuf, le réseau qui lâche pendant le
 * deuxième : deux plans sur trois, pas un mot, et la reprise se déclarait
 * faite. Le troisième restait au serveur, et personne n'allait plus jamais
 * l'y chercher.
 *
 * Mais tout échec n'est pas passager : un plan absent du serveur, illisible
 * ou rangé sous un autre identifiant ne descendra jamais. Celui-là ne fait
 * pas redemander le catalogue à chaque ouverture.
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
jest.mock('../src/config/serveur', () => ({ SERVEUR: { url: 'https://serveur.test' } }));

import { useScanStore } from '../src/store/scanStore';
import { useAccountStore } from '../src/store/accountStore';
import { useAstuce } from '../src/ui/astuce';

const st = () => useScanStore.getState();
const plan = (id: string) =>
  JSON.stringify({
    id,
    name: `Chantier ${id}`,
    createdAt: 1,
    updatedAt: 1,
    modelPath: null,
    rooms: [],
    openings: [],
    objects: [],
    walls: [{ id: 'w', type: 'wall', a: { x: 0, z: 0 }, b: { x: 3, z: 0 }, height: 2.5, yCenter: 1.25 }],
  });

/** Ce que rend le serveur pour le plan 2 ; les autres descendent toujours. */
let plan2: () => Promise<unknown>;
let demandes: string[] = [];
const descend = async () => ({ ok: true, nom: '', maj: 1, contenu: plan('2') });

beforeEach(() => {
  mockDisque.clear();
  demandes = [];
  (globalThis as { fetch?: unknown }).fetch = jest.fn(async (_u: string, o: { body: string }) => {
    const { action, scan } = JSON.parse(o.body) as { action: string; scan?: string };
    demandes.push(scan ? `${action}:${scan}` : action);
    const corps =
      action === 'catalogue'
        ? { ok: true, plans: ['1', '2', '3'].map((id) => ({ scan: id, nom: '', maj: 1, taille: 1 })) }
        : scan === '2'
          ? await plan2()
          : { ok: true, nom: '', maj: 1, contenu: plan(scan!) };
    return { json: async () => corps };
  });
  useAccountStore.setState({ compte: { identifiant: 'essai', nom: 'Essai' }, jeton: 'faux' } as never);
  useScanStore.setState({ saves: [], savesCharges: true });
  useAstuce.setState({ courante: null } as never);
});

const ids = () => st().saves.map((s) => s.id).sort();

describe('un échec passager laisse la reprise à refaire', () => {
  it.each<[string, () => Promise<unknown>]>([
    ['le réseau lâche', async () => Promise.reject(new Error('coupé'))],
    ['le serveur rend une page d’erreur', async () => null],
    ['sa base est injoignable', async () => ({ ok: false, raison: 'Base injoignable.' })],
    ['le jeton est refusé', async () => ({ ok: false, raison: 'Jeton invalide.' })],
  ])('%s : le plan manquant descend au lancement suivant', async (_nom, panne) => {
    plan2 = panne;
    expect(await st().repriseAuBesoin()).toBe(2);
    expect(ids()).toEqual(['1', '3']);

    demandes = [];
    plan2 = descend;
    expect(await st().repriseAuBesoin()).toBe(1);
    expect(ids()).toEqual(['1', '2', '3']);
    // Ce qui était déjà là n'est pas retéléchargé.
    expect(demandes).toEqual(['catalogue', 'reprendre:2']);

    // Tout est revenu : on n'y retourne plus.
    demandes = [];
    expect(await st().repriseAuBesoin()).toBe(0);
    expect(demandes).toEqual([]);
  });

  it('les plans revenus s’annoncent quand même, à chaque fois', async () => {
    plan2 = async () => Promise.reject(new Error('coupé'));
    await st().repriseAuBesoin();
    expect(JSON.stringify(useAstuce.getState())).toContain('2 plans récupérés');
    plan2 = descend;
    await st().repriseAuBesoin();
    expect(JSON.stringify(useAstuce.getState())).toContain('1 plan récupéré');
  });
});

describe('un plan qui ne descendra jamais ne relance rien', () => {
  it.each<[string, () => Promise<unknown>]>([
    ['absent du serveur', async () => ({ ok: false, raison: 'Plan introuvable.' })],
    ['sans contenu', async () => ({ ok: true, nom: '', maj: 1 })],
    ['illisible', async () => ({ ok: true, nom: '', maj: 1, contenu: '{"id":"2","wal' })],
    ['rangé sous un autre identifiant', async () => ({ ok: true, nom: '', maj: 1, contenu: plan('ailleurs') })],
  ])('%s', async (_nom, reponse) => {
    plan2 = reponse;
    expect(await st().repriseAuBesoin()).toBe(2);
    demandes = [];
    expect(await st().repriseAuBesoin()).toBe(0);
    expect(demandes).toEqual([]);
  });
});
