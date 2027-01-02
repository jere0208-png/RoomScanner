/**
 * LE CONTRÔLE DES GESTES DIT QUAND IL N'A RIEN SAISI. Le geste « coin » visait depuis
 * les noms de pièces ; un nom a changé de place, et il tirait la douche. Quelque chose
 * bougeait à l'écran, donc l'essai passait : on a jugé des films où aucun mur ne bouge.
 */
const { rienSaisi, GESTES } = require('../tools/essai-web/controle-gestes');

const plan = (mur: string, meuble: string) => ({ mur, meuble });

test('il a pris ce qu’il visait : rien à dire', () => {
  expect(rienSaisi('coin', 'mur', plan('a', 'x'), plan('b', 'x'))).toBeNull();
  // Le meuble qui suit son mur n'est pas une erreur.
  expect(rienSaisi('coin', 'mur', plan('a', 'x'), plan('b', 'y'))).toBeNull();
  expect(rienSaisi('zoom', undefined, plan('a', 'x'), plan('a', 'x'))).toBeNull();
});

test('il a pris autre chose, ou rien : il le dit', () => {
  expect(rienSaisi('coin', 'mur', plan('a', 'x'), plan('a', 'y'))).toBe('le geste « coin » a pris un meuble, pas un mur');
  expect(rienSaisi('meuble', 'meuble', plan('a', 'x'), plan('b', 'x'))).toBe('le geste « meuble » a pris un mur, pas un meuble');
  expect(rienSaisi('coin', 'mur', plan('a', 'x'), plan('a', 'x'))).toMatch(/n’a rien saisi/);
});

test('chaque geste qui choisit quelque chose dit ce qu’il doit saisir', () => {
  for (const [nom, g] of Object.entries<{ choisir?: unknown; saisit?: string }>(GESTES)) {
    if (g.choisir) expect([nom, g.saisit]).toEqual([nom, expect.stringMatching(/^(mur|meuble)$/)]);
  }
});
