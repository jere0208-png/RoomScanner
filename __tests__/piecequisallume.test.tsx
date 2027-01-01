/**
 * LA PIÈCE S'ALLUME PENDANT LE SCAN — choix du patron, « fais le B ».
 *
 * La règle elle-même se déroule en vrai Swift (`tools/essais-swift/habillage.swift`),
 * et l'identité des données à l'octet près aussi (`tools/essais-swift/direct`).
 * Ici : ce que le téléphone fait sentir, ce que le diagnostic en dit, et les
 * branchements qu'aucun essai ne peut voir sans iPhone.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
jest.mock('../src/ui/haptic', () => ({ haptic: jest.fn() }));

import React from 'react';
import { readFileSync } from 'fs';
import { join } from 'path';
import TestRenderer, { act } from 'react-test-renderer';
import type { MesuresDuScan } from 'react-native-room-scan';
import { CompteurVivant } from '../src/components/CompteurVivant';
import { haptic } from '../src/ui/haptic';
import { phrasesDesMesures } from '../src/geometry/reliefs';
import { frCategory } from '../src/geometry/furniture';

const natif = (f: string) =>
  readFileSync(join(__dirname, '../modules/react-native-room-scan/ios', f), 'utf8');
const corps = (s: string, debut: string) => {
  const i = s.indexOf(debut);
  expect([debut, i >= 0]).toEqual([debut, true]);
  return s.slice(i, s.indexOf('\n  }\n', i));
};

describe('une seule vibration par trouvaille', () => {
  beforeAll(() => jest.useFakeTimers());
  afterAll(() => jest.useRealTimers());
  const compteur = (n: number, vibre: boolean) => <CompteurVivant valeur={n} libelle="murs" actif vibre={vibre} />;

  it('la pièce s’allume : elle vibre, le compteur se tait ; elle se retire : il reprend', () => {
    const vu = haptic as jest.Mock;
    let t!: TestRenderer.ReactTestRenderer;
    act(() => { t = TestRenderer.create(compteur(1, true)); });
    act(() => t.update(compteur(2, false)));
    expect(vu).not.toHaveBeenCalled();
    act(() => t.update(compteur(2, true)));
    // Reprendre la main ne vibre pas pour ce qui était déjà trouvé.
    expect(vu).not.toHaveBeenCalled();
    act(() => t.update(compteur(3, true)));
    expect(vu).toHaveBeenCalledTimes(1);
    act(() => t.unmount());
  });
});

describe('le premier vrai scan le dira', () => {
  const mesures = (habillage?: MesuresDuScan['habillage']): MesuresDuScan => ({
    secondes: 60,
    relief: { par: 'roomplan', classe: true, plans: 3, relances: 0, premiereAncre: 2, ancresMax: 24, profondeur: 98, profondeurDemandee: false },
    images: { affichees: 3500, mediane: 59, perdues: 40, arrets: 1, pireArret: 130, camera: 60, cameraPire: 55, cameraAttendue: 60, nousParImage: 200, nousPire: 3 },
    habillage,
    suiviLimite: 2, chaleurPire: 1, secondesChaud: 0, ecranFilme: false, economie: false,
  } as MesuresDuScan);
  const base = { secondesAvec: 20, secondesSans: 40, imagesAvec: 58, imagesSans: 60, elements: 14, vagues: 9, vibrations: 8, etiquettes: 2, images: 1200, temps: 0.4, pireTemps: 2.1 };
  const ligne = (h?: MesuresDuScan['habillage']) => phrasesDesMesures(mesures(h)).filter((l) => l.startsWith('Pièce'));

  it('gardée jusqu’au bout, avec sa cadence allumée et éteinte', () => {
    expect(ligne({ ...base, allume: true })).toEqual([
      'Pièce qui s’allume : gardée jusqu’au bout · 14 éléments en 9 fois · 58 images/s allumée · 60 éteinte · 0,4 ms par image, pire 2,1',
    ]);
  });
  it('les noms dits, et ce que chaque endroit est devenu', () => {
    const h = { ...base, allume: true, noms: ['Canapé', 'Télévision'], suites: [
      { quoi: 'dessus', a: 12, duree: 4.5, lu: 84, fin: 'lu' }, { quoi: 'angle', a: 30, duree: 5, lu: 12, fin: 'bloque' },
    ] } as MesuresDuScan['habillage'];
    const dit = phrasesDesMesures(mesures(h));
    expect(dit).toContain('Noms dits : Canapé, Télévision');
    expect(dit).toContain('Endroits : dessus de baie à 12 s, 4,5 s, 84 % (lu) · angle à 30 s, 5 s, 12 % (plus de progrès)');
  });
  it('les noms du scan sont ceux du plan', () => {
    const regle = natif('RoomScanHabillageRegle.swift');
    const i = regle.indexOf('static func nomDuMeuble(');
    const table = regle.slice(i, regle.indexOf('\n  }\n', i));
    for (const c of ['bed', 'sofa', 'bathtub', 'fireplace', 'stairs', 'television', 'refrigerator', 'washerDryer', 'dishwasher', 'stove', 'oven', 'storage', 'toilet']) {
      expect(table).toContain(`case "${c}": return "${frCategory(c)}"`);
    }
  });
  it('retirée : à quelle seconde, et pourquoi', () => {
    expect(ligne({ ...base, allume: false, retire: 'ecran', retireA: 31 })[0]).toContain('retirée à 31 s, écran lent');
    const dit = (retire: 'couche' | 'camera' | 'chaleur' | 'panne') => ligne({ ...base, allume: false, retire, retireA: 8 })[0].split(' · ')[0];
    expect((['couche', 'camera', 'chaleur', 'panne'] as const).map(dit)).toEqual([
      'Pièce qui s’allume : retirée à 8 s, elle ralentissait l’écran',
      'Pièce qui s’allume : retirée à 8 s, caméra lente',
      'Pièce qui s’allume : retirée à 8 s, iPhone chaud',
      'Pièce qui s’allume : éteinte, le scan d’avant s’est arrêté net',
    ]);
    expect(ligne()).toEqual([]);
  });
});

it('les boutons du scan se présentent comme des boutons : VoiceOver et le doigt d’essai les trouvent', () => {
  const ecran = readFileSync(join(__dirname, '../src/screens/ScanScreen.tsx'), 'utf8');
  // Une touche va de `<Presse` à son `onPress` : le rôle est écrit entre les deux.
  const touches = ecran.split(/<Presse\s/).slice(1).map((s) => s.slice(0, s.indexOf('onPress')));
  expect(touches.length).toBeGreaterThan(5);
  const muettes = touches.filter((s) => !s.includes('accessibilityRole="button"'));
  expect(muettes.map((s) => s.match(/accessibilityLabel="([^"]*)"/)?.[1])).toEqual([]);
});

describe('le relevé d’abord', () => {
  const vue = natif('RoomScanHabillage.swift');
  const regle = natif('RoomScanHabillageRegle.swift');
  const m = natif('RoomScanManager.swift');

  it('la couche ne prend aucun appui, et VoiceOver passe au travers', () => {
    expect(vue).toContain('v.isUserInteractionEnabled = false');
    expect(vue).toContain('v.accessibilityElementsHidden = true');
  });

  it('les nombres partent avant le dessin, et rien ne revient de lui au relevé', () => {
    const maj = corps(m, 'didUpdate room: CapturedRoom)');
    expect(maj.indexOf('name: "onScanUpdate"')).toBeGreaterThan(0);
    expect(maj.indexOf('habillage.lire(')).toBeGreaterThan(maj.indexOf('name: "onScanUpdate"'));
    const livrer = corps(m, 'private func livrer(');
    // Au relevé rendu, une seule trace : ses mesures, au diagnostic. `reussi` lui parle, et n'en rapporte rien.
    expect(livrer).toMatch(/\n    habillage\.reussi\(\)\n/);
    expect(livrer.replace('habillage.reussi()', '').match(/habill\w*/g)).toEqual(['habille', 'habillage', 'habillage', 'habille']);
    expect(livrer).toContain('comptes["habillage"] = habille');
    for (const s of [vue, regle]) {
      expect(s).not.toMatch(/import (RoomPlan|ARKit)/);
      expect(s).not.toMatch(/RoomScanManager|RoomScanEvents|\.shared/);
    }
  });

  it('en pause, après « Terminer », abandonné ou en panne : éteinte', () => {
    for (const f of ['func pause()', 'func abandonner()', 'func stop(resolve', 'didEndWith data: CapturedRoomData']) {
      expect([f, corps(m, f).includes('habillage.eteindre()')]).toEqual([f, true]);
    }
  });

  it('l’image d’ARKit repart aussitôt, et rien ne tourne quand rien ne brille', () => {
    expect(corps(m, 'private func oeilDuScan(')).toContain('autoreleasepool');
    const battre = corps(vue, '@objc private func battre(');
    expect(battre.indexOf('invalidate()')).toBeLessThan(battre.indexOf('oeil?('));
  });
});
