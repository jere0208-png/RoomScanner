/**
 * L'EXEMPLE SE CRÉE DEPUIS « DESSINER » — demande du patron (02/01/2027) :
 * « dans Dessiner fais en sorte qu'on puisse générer le plan d'exemple ». Créé
 * là, c'est un plan ordinaire : dans « Mes plans » sans y avoir touché, et il
 * s'y renomme, se copie, se jette comme un autre. « Voir un exemple », à
 * l'accueil, ne laisse toujours rien tant qu'on n'y touche pas.
 */
jest.mock('@react-native-async-storage/async-storage', () => {
  const m = new Map<string, string>();
  return {
    getItem: jest.fn(async (k: string) => m.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => void m.set(k, v)),
    removeItem: jest.fn(async (k: string) => void m.delete(k)),
    multiRemove: jest.fn(async () => undefined),
    getAllKeys: jest.fn(async () => [...m.keys()]),
  };
});
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { createHash } from 'crypto';
import empreintes from '../src/assets/logements/empreintes.json';
import { appartementExemple, NOM_EXEMPLE } from '../src/data/exemple';
import { roomParts, totalArea } from '../src/geometry/floorplan';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useAccountStore } from '../src/store/accountStore';
import { horsCorbeille, useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import { rangerLeTravail } from '../src/ui/miseDeCote';
import { dernierPlan } from '../src/ui/recherche';

const st = () => useScanStore.getState();
const noms = () => horsCorbeille(st().saves).map((x) => x.name).sort();
let arbre: TestRenderer.ReactTestRenderer | null = null;
const fermer = () => {
  act(() => arbre?.unmount());
  arbre = null;
};
beforeEach(() => {
  jest.useFakeTimers();
  st().reset();
  useScanStore.setState({ saves: [], storageLoaded: true } as never);
});
afterEach(() => {
  fermer();
  jest.useRealTimers();
});

/** « Dessiner », puis la tuile de l'exemple. */
function creer() {
  rangerLeTravail();
  st().commencerAuClavier();
  act(() => {
    arbre = TestRenderer.create(<ResultScreen />);
  });
  const tuile = arbre!.root.findAll((n) => /^Appartement exemple, /.test(n.props.accessibilityLabel ?? '') && typeof n.props.onPress === 'function')[0];
  act(() => tuile.props.onPress());
  fermer();
  return st().currentSaveId!;
}

describe.each([['en électricité', true], ['chez un particulier', false]])('%s', (_, modeElec) => {
  beforeEach(() => useUsage.setState({ modeElec: modeElec as boolean }));
  afterAll(() => useUsage.setState({ modeElec: true }));

  it('créé, il est dans « Mes plans » sans y toucher, et n’en part jamais seul', () => {
    const id = creer();
    expect(st()).toMatchObject({ scanName: NOM_EXEMPLE, planVierge: false, dirty: false, canUndo: false });
    expect(st().saves.map((x) => [x.id, x.name, x.supprimeLe, x.retouche])).toEqual([[id, NOM_EXEMPLE, undefined, undefined]]);
    expect(st().saves[0].walls).toEqual(appartementExemple().walls);
    expect(st().saves[0].fixtures).toEqual(appartementExemple().fixtures);
    rangerLeTravail();
    st().purgerLesEchus(Date.now() + 365 * 24 * 3600 * 1000);
    expect(noms()).toEqual([NOM_EXEMPLE]);
    expect(dernierPlan(st().saves)?.id).toBe(id);
  });

  it('on en crée autant qu’on veut, sans toucher au précédent', () => {
    const premier = creer();
    st().renameCurrent('Chez Léa');
    st().retirerLesMeubles([st().objects[0].id]);
    rangerLeTravail();
    const garde = JSON.stringify(st().saves.find((x) => x.id === premier));
    creer();
    creer();
    expect(noms()).toEqual([NOM_EXEMPLE, `${NOM_EXEMPLE} 2`, 'Chez Léa'].sort());
    expect(JSON.stringify(st().saves.find((x) => x.id === premier))).toBe(garde);
    expect(st().objects).toHaveLength(appartementExemple().objects.length);
  });

  it('copié, jeté, restauré, effacé : comme un autre, et rien ne revient seul', () => {
    const id = creer();
    st().duplicateSave(id);
    expect(noms()).toEqual([NOM_EXEMPLE, `Copie de ${NOM_EXEMPLE}`]);
    st().mettreALaCorbeille(id);
    expect(noms()).toEqual([`Copie de ${NOM_EXEMPLE}`]);
    st().restaurerDeLaCorbeille(id);
    expect(noms()).toHaveLength(2);
    st().mettreALaCorbeille(id);
    st().viderLaCorbeille();
    expect(st().saves.map((x) => x.id)).not.toContain(id);
    // « Voir un exemple » regardé : rien de plus.
    st().ouvrirExemple();
    rangerLeTravail();
    expect(noms()).toEqual([`Copie de ${NOM_EXEMPLE}`]);
    creer();
    expect(noms()).toEqual([NOM_EXEMPLE, `Copie de ${NOM_EXEMPLE}`]);
  });
});

it('sans abonnement, il compte comme un plan dessiné, et rien ne ferme la porte', () => {
  useAccountStore.setState({ pro: false, plansUtilises: 3 } as never);
  creer();
  creer();
  expect(useAccountStore.getState().plansUtilises).toBe(5);
  expect(useAccountStore.getState().peutCreerPlan()).toBe(true);
});

it('la tuile dit vrai, et sa vignette est la sienne (sinon : tools/essai-web/vignettes-logements.js)', () => {
  const { walls, rooms, openings, objects } = appartementExemple();
  expect(Math.round(totalArea(roomParts(walls, rooms))!.area)).toBe(46);
  expect(rooms.filter((r) => r.name === 'Chambre')).toHaveLength(1);
  const lu = createHash('sha1').update(JSON.stringify([walls, openings, objects])).digest('hex').slice(0, 12);
  expect((empreintes as Record<string, string>).exemple).toBe(lu);
});
