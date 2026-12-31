/**
 * LA LUMIÈRE PART DE L'AMPOULE, ET NE DÉLAVE PAS LES MEUBLES.
 *
 * Relevé du patron : « les meubles dans le nouvel appartement témoin
 * deviennent blancs lorsque la lumière est allumée. Le point lumineux des DCL
 * est mal placé, il doit émettre à partir de l'ampoule et pas de son
 * support ».
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { eclatDe } from '../src/geometry/lumieres';
import { luminaireDe } from '../src/geometry/luminaires';
import { ECLAT_LAMPE } from '../src/ui/maquette';

const lire = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('le halo de la maquette se pose à l’ampoule', () => {
  const eclat = (modele: string, plus: object = {}) => eclatDe(luminaireDe({ modele, ...plus }, modele.startsWith('spot') ? 'spot' : 'dcl', { hauteur: 2.5 }));

  it('une suspension rayonne de son diffuseur, et le suit quand on la descend', () => {
    const [haut, bas] = [0.7, 1.1].map((descente) => eclat('globe-opalin', { descente, taille: 0.3 }).descente);
    expect(haut).toBeCloseTo(0.55, 1);
    expect(bas - haut).toBeCloseTo(0.4, 2);
    // Un spot rayonne au ras du plafond.
    expect(eclat('spot-rond').descente).toBeLessThan(0.1);
  });

  it('un spot fait un faisceau, un globe un halo ; le blanc et la force se voient', () => {
    expect(eclat('spot-rond').demi).toBeGreaterThan(0.2);
    expect(eclat('globe-opalin').demi).toBeUndefined();
    expect(eclat('globe-opalin', { blanc: 4000 }).lueur).not.toBe(eclat('globe-opalin', { blanc: 2700 }).lueur);
    expect(eclat('globe-opalin', { intensite: 0.3 }).force).toBeLessThan(eclat('globe-opalin', { intensite: 1 }).force);
  });

  it('la maquette projette le halo à cette hauteur, plus au support', () => {
    const vue = lire('src/components/Iso3DView.tsx');
    expect(vue).toContain('const source = haut - (eclat?.descente ?? 0.36);');
    expect(vue).not.toContain('y: haut - 0.08, z: cl.at.z');
  });
});

describe('les meubles gardent leur couleur', () => {
  it('le halo est une lueur, pas un voile : il ne couvre plus les meubles de blanc', () => {
    expect(ECLAT_LAMPE.nuit.nappe[1]).toBeLessThanOrEqual(0.35);
    expect(ECLAT_LAMPE.jour.nappe[1]).toBeLessThanOrEqual(0.25);
  });

  /*
    LE JOUR DE LA VISITE NE DÉPEND D'AUCUNE LAMPE — relevé du patron : « sur
    la visite, allumer une pièce rend les murs plus sombres », puis « supprime
    la possibilité d'éclairer la pièce en appuyant sur le bouton lors de la
    visite ». Plus de nuit ni de lampe : le jour est fixe.
  */
  it('le jour de la visite ne baisse jamais : il est fixe', () => {
    const natif = lire('modules/react-native-room-scan/ios/RoomScanVisite.swift');
    expect(natif).not.toContain('nuitAllumee');
    expect(natif).not.toContain('if allume { nuit = true }');
    expect(natif).not.toContain('noeudDuContre?.light = nil');
    expect(natif).toContain('let j = maquette ? Self.JOUR_MAQUETTE : Self.JOUR_VISITE');
  });
});
