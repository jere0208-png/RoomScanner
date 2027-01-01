/**
 * LE CATALOGUE DE LUMINAIRES — demande du patron (31/12/2026) : « plus
 * d'ampoules qui tombent, mais un large choix de suspensions ».
 */
import {
  LUMINAIRES,
  bornes,
  empriseDe,
  fluxDe,
  hauteurDuCorps,
  luminaireDe,
  luminaireParDefaut,
  modeleDe,
  modelesPour,
  type PointDeLumiere,
} from '../src/geometry/luminaires';

const POINTS: PointDeLumiere[] = ['dcl', 'spot', 'applique', 'led', 'mural'];
const USAGES = ['sejour', 'chambre', 'bureau', 'cuisine', 'sdb', 'wc', 'circulation', 'exterieur', 'autre', undefined] as const;

describe('le catalogue de luminaires', () => {
  it('offre un vrai choix : une douzaine de suspensions, et de quoi garnir chaque point', () => {
    expect(LUMINAIRES.length).toBeGreaterThanOrEqual(25);
    expect(LUMINAIRES.length).toBeLessThanOrEqual(36);
    expect(LUMINAIRES.filter((m) => m.pose === 'suspendu').length).toBeGreaterThanOrEqual(12);
    for (const p of POINTS) expect(modelesPour(p).length).toBeGreaterThanOrEqual(3);
    // Salle d'eau : chaque point garde un choix, sauf la suspension.
    for (const p of POINTS) expect(modelesPour(p, true).length).toBeGreaterThanOrEqual(1);
  });

  it('ne se répète pas, et chaque fiche se tient', () => {
    expect(new Set(LUMINAIRES.map((m) => m.id)).size).toBe(LUMINAIRES.length);
    expect(new Set(LUMINAIRES.map((m) => m.nom)).size).toBe(LUMINAIRES.length);
    for (const m of LUMINAIRES) {
      expect(m.nom.length).toBeLessThanOrEqual(24);
      expect(m.finitions.length).toBeGreaterThan(0);
      expect(m.taille.defaut).toBeGreaterThanOrEqual(m.taille.min);
      expect(m.taille.defaut).toBeLessThanOrEqual(m.taille.max);
      expect(m.descente !== undefined).toBe(m.pose === 'suspendu');
      expect(m.points.length).toBeGreaterThan(0);
      expect(empriseDe({ modele: m.id }).long).toBeCloseTo(m.taille.defaut);
    }
  });

  it('un point sans luminaire en reçoit un, selon sa pièce, jamais un modèle fragile dans la salle d’eau', () => {
    for (const usage of USAGES) {
      for (const p of POINTS) {
        const l = luminaireParDefaut(p, { usage });
        const m = modeleDe(l.modele)!;
        expect(m.points).toContain(p);
        if (usage === 'sdb' || usage === 'wc' || usage === 'exterieur') expect(m.humide).toBe(true);
      }
    }
    expect(luminaireParDefaut('dcl', { usage: 'sejour' }).modele).not.toBe(luminaireParDefaut('dcl', { usage: 'sdb' }).modele);
  });

  it('où l’on passe, le bas d’une suspension reste à deux mètres dix ; sur une table, elle descend', () => {
    for (const hauteur of [2.7, 3.2, 5]) {
      const passe = luminaireParDefaut('dcl', { usage: 'sejour', hauteur });
      expect(hauteur - passe.descente!).toBeGreaterThanOrEqual(2.09);
      const table = luminaireParDefaut('dcl', { usage: 'sejour', hauteur, surMeuble: true });
      expect(table.descente!).toBeGreaterThanOrEqual(passe.descente!);
    }
  });

  // Vu dans la visite : une boule en papier de 50 cm cachait le mur de la chambre, et son bas passait sous deux mètres.
  it('par défaut, un modèle trop haut pour la pièce se fait plus petit plutôt que de barrer le passage', () => {
    for (const m of LUMINAIRES.filter((x) => x.descente)) {
      for (const hauteur of [2.5, 2.7]) expect({ m: m.id, bas: hauteur - luminaireDe({ modele: m.id }, 'dcl', { hauteur }).descente! >= (hauteur < 2.6 ? 1.99 : 2.09) }).toEqual({ m: m.id, bas: true });
    }
    const papier = luminaireDe({ modele: 'papier' }, 'dcl', { hauteur: 2.5 });
    expect(papier.taille).toBeGreaterThanOrEqual(0.3);
    expect(papier.taille).toBeLessThanOrEqual(0.4);
    // Une taille choisie, elle, n'est jamais retouchée.
    expect(luminaireDe({ modele: 'papier', taille: 0.7 }, 'dcl', { hauteur: 2.5 }).taille).toBe(0.7);
  });

  it('au-dessus d’un lit, il remonte : on voit le mur, et l’on se redresse sans le toucher', () => {
    for (const m of LUMINAIRES.filter((x) => x.descente && x.id !== 'trois-globes')) {
      const lit = luminaireDe({ modele: m.id }, 'dcl', { hauteur: 2.5, usage: 'chambre', surMeuble: true });
      expect({ m: m.id, bas: 2.5 - lit.descente! >= 1.89 }).toEqual({ m: m.id, bas: true });
    }
  });

  it('un réglage hors bornes y revient, et la descente laisse toujours la place du corps et de son câble', () => {
    for (const m of LUMINAIRES.filter((x) => x.descente)) {
      for (const hauteur of [2.2, 2.5, 3.5]) {
        for (const taille of [m.taille.min, m.taille.max]) {
          const b = bornes(m, hauteur, taille).descente!;
          expect(b.min).toBeGreaterThanOrEqual(hauteurDuCorps(m, taille) + 0.079);
          for (const descente of [-1, 0, 99]) {
            const l = luminaireDe({ modele: m.id, taille, descente }, 'dcl', { hauteur });
            expect(l.descente).toBeGreaterThanOrEqual(b.min);
            expect(l.descente).toBeLessThanOrEqual(b.max);
          }
        }
      }
    }
    expect(luminaireDe({ modele: 'dome', taille: NaN, intensite: 9 }, 'dcl')).toMatchObject({ taille: 0.4, intensite: 1 });
  });

  it('un modèle inconnu se lit comme le défaut de la pièce, sans que le choix soit touché', () => {
    const choix = Object.freeze({ modele: 'venu-du-futur', finition: 'or', blanc: 4000 as const });
    const l = luminaireDe(choix, 'dcl', { usage: 'chambre' });
    expect(l.modele).toBe(luminaireParDefaut('dcl', { usage: 'chambre' }).modele);
    expect(l.blanc).toBe(4000);
    expect(choix.modele).toBe('venu-du-futur');
  });

  it('ce qui s’allonge éclaire plus', () => {
    expect(fluxDe({ modele: 'barre', taille: 1.8 })).toBeGreaterThan(fluxDe({ modele: 'barre' }));
    expect(fluxDe({ modele: 'ruban-profile' }, 4)).toBe(3600);
    expect(fluxDe({ modele: 'globe-opalin', taille: 0.5 })).toBe(1055);
  });
});
