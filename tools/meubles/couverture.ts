/**
 * TOUT LE CATALOGUE DEVANT LES IDÉES DE MEUBLES : le rôle de chaque article, et s'il part quand
 * on éteint « Garder mes meubles ». À relire quand le catalogue grandit.
 *   node tools/eclairage/lancer.mjs ../meubles/couverture.ts
 */
import { CATALOGUE } from '../../src/geometry/catalogue';
import { roleDe } from '../../src/geometry/ideesDeMeubles';
import { estFixe } from '../../src/geometry/pieceAVivre';
const par = new Map<string, string[]>();
for (const f of CATALOGUE) for (const i of f.items) {
  const o = { category: i.category, modele: i.key, width: i.w, depth: i.d, height: i.h };
  const k = `${estFixe(o as never) ? 'RESTE' : 'part'} ${roleDe({ cle: i.key, category: i.category, width: i.w, depth: i.d, bas: i.base ?? 0, haut: (i.base ?? 0) + i.h, cx: 0, cz: 0, yaw: 0 }) ?? '-'}`;
  par.set(k, [...(par.get(k) ?? []), i.key]);
}
for (const [k, v] of [...par].sort()) console.log(k.padEnd(20), [...new Set(v)].join(' '));
