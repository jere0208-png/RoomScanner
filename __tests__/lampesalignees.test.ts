/**
 * PILE EN FACE, OU FRANCHEMENT À CÔTÉ : un rang de spots presque en face d'une lampe se met en face, d'un bloc.
 */
import { lirePieceAEclairer } from '../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../src/geometry/propositionsLumiere';
import { pieceAuHasard } from '../tools/eclairage/hasard';
import { planDuBanc } from '../tools/eclairage/logements';
import { fautesDe, pairesPresqueAlignees } from '../tools/eclairage/regles';

const pieces = Array.from({ length: 400 }, (_, i) => {
  const { l, p } = pieceAuHasard(i + 1);
  return lirePieceAEclairer(planDuBanc(l, p), 'piece');
}).filter((p) => !!p);
const idees = pieces.map((p) => ({ p, ps: proposerEclairage(p) }));

it('presque alignées : moins d’une idée sur dix, et moins d’une conseillée sur vingt', () => {
  const toutes = idees.flatMap(({ p, ps }) => ps.map((q) => pairesPresqueAlignees(p, q).length > 0));
  const tetes = idees.filter(({ ps }) => ps.length).map(({ p, ps }) => pairesPresqueAlignees(p, ps[0]).length > 0);
  const part = (x: boolean[]) => x.filter(Boolean).length / x.length;
  expect(part(toutes)).toBeLessThan(0.1);
  expect(part(tetes)).toBeLessThan(0.05);
});

it('glisser ne coûte rien : ni règle cassée, ni choix en moins', () => {
  expect(idees.flatMap(({ p, ps }) => ps.flatMap((q) => [...fautesDe(p, q)].map((f) => `${q.nom} : ${f}`)))).toEqual([]);
  expect(idees.reduce((t, x) => t + x.ps.length, 0) / idees.length).toBeGreaterThan(9.5);
});
