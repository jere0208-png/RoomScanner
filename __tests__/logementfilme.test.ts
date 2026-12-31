/**
 * COMBIEN DE RETOURS INVENTÉS PAR LOGEMENT — voir `tools/epreuves/logementFilme`.
 *
 * Ici, quelques logements, pour que le banc tienne debout. Le tableau (six
 * familles de pièges, cinq de vrais retours, trois conditions) se demande :
 * `MESURER_LOGEMENTS=/chemin/tableau.txt N=40 npx jest --runTestsByPath __tests__/logementfilme.test.ts`.
 * Aucun retour lu n'est tracé tant que l'interrupteur est éteint.
 */
import { hasard } from '../tools/epreuves/scenesDuScan';
import { CONDITIONS_MUR, PIEGES_DU_JUGE, RETOURS, tirerMur } from '../tools/epreuves/scenesDesMurs';
import { filmerLeLogement, jugerLeLogement, mesurerLesLogements } from '../tools/epreuves/logementFilme';
import { RETOURS_LUS } from '../src/geometry/retoursPoses';

if (process.env.MESURER_LOGEMENTS) {
  it('tableau des faux par logement', () => {
    const n = Number(process.env.N ?? 20);
    const lignes = [`condition | déclarés | en plus | faux par logement | logements touchés /${n} | justes | posés | doutes | devant quoi`];
    for (const condition of ['net', 'flou 1 px, dérive ±2 cm', 'scan court']) for (const declares of [0, 1])
      for (const enPlus of [undefined, ...PIEGES_DU_JUGE, ...RETOURS]) {
        const t = mesurerLesLogements(hasard(90001), n, { enPlus, declares, reglages: CONDITIONS_MUR[condition] });
        lignes.push([condition, declares ? 'tous' : 'aucun', enPlus ?? 'rien', t.parLogement.toFixed(2), t.avecFaux, t.justes, t.poses, t.doutes, JSON.stringify(t.fauxPar)].join(' | '));
      }
    require('fs').writeFileSync(process.env.MESURER_LOGEMENTS!, lignes.join('\n'));
  }, 3_600_000);
}

it('chaque piège tient sur son mur', () => {
  const h = hasard(90100);
  for (const f of PIEGES_DU_JUGE) for (let i = 0; i < 200; i++) {
    const s = tirerMur(f, h);
    for (const [a, b] of [...s.boites.map((x) => x.u), ...s.tissus.map((x) => x.u), ...(s.vitre ? [s.vitre] : [])]) {
      expect(a).toBeGreaterThanOrEqual(-1e-9);
      expect(b).toBeLessThanOrEqual(s.L + 1e-9);
      expect(b).toBeGreaterThan(a);
    }
  }
});

it('le même hasard rend le même logement, vingt murs, leurs baies à leur place', () => {
  const [un, deux] = [0, 1].map(() => filmerLeLogement(hasard(90200)));
  expect(un).toEqual(deux);
  expect(un.murs).toHaveLength(20);
  // Quatre portes, vues des deux côtés de leur cloison, et trois fenêtres.
  expect(un.murs.reduce((n, m) => n + m.devant.baies.length, 0)).toBe(4 * 2 + 3);
  for (const { devant } of un.murs) for (const [a, b] of devant.baies) {
    expect(a).toBeGreaterThan(-50);
    expect(b).toBeLessThan(devant.longueur * 1000 + 50);
  }
});

it('un vrai retour se trouve, un meuble déclaré ne passe pas pour un mur', () => {
  expect(RETOURS_LUS.tracer).toBe(false);
  let justes = 0;
  for (const graine of [90300, 90301, 90302]) {
    const gaine = filmerLeLogement(hasard(graine), { enPlus: 'gaine' });
    expect(gaine.murs.filter((m) => m.vrai)).toHaveLength(1);
    justes += jugerLeLogement(gaine).juste ? 1 : 0;
  }
  expect(justes).toBeGreaterThanOrEqual(2);
  for (const enPlus of ['colonneEtroite', 'meubleMince'] as const) {
    const j = jugerLeLogement(filmerLeLogement(hasard(90400), { enPlus, declares: 1 }));
    expect([enPlus, j.fauxPar[enPlus] ?? 0]).toEqual([enPlus, 0]);
  }
});
