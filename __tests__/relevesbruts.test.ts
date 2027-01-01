/**
 * LES RELEVÉS BRUTS — gardés à chaque fin de scan, dix au plus, envoyables.
 */
const mockMemoire = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockMemoire.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => void mockMemoire.set(k, v)),
  removeItem: jest.fn(async (k: string) => void mockMemoire.delete(k)),
}));
import { fichierDuReleveBrut, garderLeReleveBrut, garderLesHauts, garderLesPoints, hautsDuPlan, lesRelevesBruts, phraseDuReleveBrut } from '../src/ui/relevesBruts';

const releve = (murs: number) =>
  ({
    modelPath: '',
    surfaces: [
      ...Array.from({ length: murs }, (_, i) => ({ id: `w${i}`, type: 'wall' })),
      { id: 'd', type: 'door' },
    ],
    objects: [{ id: 'o' }],
    trajet: [0, 0, 1, 1],
  }) as never;

describe('relevés bruts', () => {
  beforeEach(() => mockMemoire.clear());

  it('garde le résultat natif tel quel, et le rend en fichier', async () => {
    const r = await garderLeReleveBrut(releve(4), 'scan', new Date(2026, 9, 14, 18, 5).getTime());
    expect(r).toMatchObject({ murs: 4, ouvertures: 1, meubles: 1, mode: 'scan' });
    const f = await fichierDuReleveBrut(r!);
    expect(f!.nom).toBe('releve-brut-2026-10-14-18h05.json');
    const j = JSON.parse(f!.contenu);
    expect(j.format).toBe('echoplan-releve-brut');
    expect(j.releve.trajet).toEqual([0, 0, 1, 1]);
    expect(phraseDuReleveBrut(r!)).toBe('14/10 · 18 h 05 · 4 murs, 1 ouverture, 1 meuble');
  });

  it('les points du LiDAR, pour le dernier scan seulement, et jamais avec un autre', async () => {
    const vieux = await garderLeReleveBrut(releve(4), 'scan', 1000);
    await garderLesPoints({ devants: [{ id: 'w0', cases: 'AAAA' }] } as never, 1000);
    const neuf = await garderLeReleveBrut(releve(5), 'scan', 2000);
    const lire = async (r: typeof neuf) => JSON.parse((await fichierDuReleveBrut(r!))!.contenu);
    expect((await lire(vieux)).points).toEqual({ devants: [{ id: 'w0', cases: 'AAAA' }] });
    expect(await lire(neuf)).not.toHaveProperty('points');
    await garderLesPoints({ devants: [], abords: {} }, 2000);
    expect((await lire(neuf)).points).toEqual({ devants: [], abords: {} });
    // L'ancien relevé reste entier, sans ses points : un seul scan les garde.
    expect(await lire(vieux)).toMatchObject({ quand: 1000, releve: { trajet: [0, 0, 1, 1] } });
    expect(await lire(vieux)).not.toHaveProperty('points');
  });

  it('le haut des murs part avec le diagnostic du plan que ce scan a fait, et lui seul', async () => {
    const hauts = [{ id: 'w0', points: 'AAAA' }] as never;
    await garderLesHauts(hauts, 50_000_000);
    expect(await hautsDuPlan({ createdAt: 50_000_900, updatedAt: 50_100_000 })).toEqual({ quand: 50_000_000, hauts });
    // Un passage de plus, des jours après : c'est encore son plan.
    expect(await hautsDuPlan({ createdAt: 1_000, updatedAt: 50_000_900 })).not.toBeNull();
    // Un autre logement, d'avant ou d'après.
    expect(await hautsDuPlan({ createdAt: 1_000, updatedAt: 2_000 })).toBeNull();
    expect(await hautsDuPlan({ createdAt: 90_000_000, updatedAt: 90_000_000 })).toBeNull();
    // Le scan d'après n'a aucun mur arrêté bas : rien ne reste de l'ancien.
    await garderLesHauts([], 60_000_000);
    expect(await hautsDuPlan({ createdAt: 50_000_900, updatedAt: 70_000_000 })).toBeNull();
  });

  it('dix au plus, le plus récent d’abord', async () => {
    for (let i = 0; i < 12; i++) await garderLeReleveBrut(releve(i + 1), 'scan', 1000 + i);
    const l = await lesRelevesBruts();
    expect(l).toHaveLength(10);
    expect(l[0].quand).toBe(1011);
    // Les deux plus anciens ont disparu du stockage.
    expect(mockMemoire.has('releve-brut:1000')).toBe(false);
    expect(mockMemoire.has('releve-brut:1002')).toBe(true);
  });
});
