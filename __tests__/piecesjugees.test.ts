/**
 * LES AUTRES PIÈCES, OUVERTES UNE PAR UNE avec la question « le patron la
 * poserait-il telle quelle ? ». Trois réponses étaient non : la cuisine nue où
 * les prises de la crédence tombaient à l'aplomb de la future plaque, la RJ45
 * seule au ras du sol à un mètre du bureau, le tableau dans la chambre d'enfant.
 */
import { FIXTURES, rjOf, socketsOf } from '../src/geometry/electrical';
import { installer } from '../tools/placement-elec/installer';
import { LOGEMENTS, planDuBanc, type LogementDuBanc } from '../tools/placement-elec/logements';

const poser = (l: LogementDuBanc) => {
  const plan = planDuBanc(l);
  return { plan, r: installer(plan) };
};
const banc = (n: string) => poser(LOGEMENTS.find((l) => l.nom.startsWith(n))!);

it.each([[3, 4], [2.4, 3.2], [4, 4]])('cuisine nue de %s sur %s : aucune prise au-dessus de la future plaque', (w, d) => {
  const { r } = poser({ nom: 'nue', pieces: [{ id: 'c', nom: 'Cuisine', au: [0, 0], forme: [w, d] }], baies: [{ type: 'door', seg: [0, 0.3, 0, 1.13] }] });
  const plaque = r.fixtures.find((f) => f.kind === 'prise32')!;
  const dessus = r.fixtures.filter((f) => f.wallId === plaque.wallId && f.side === plaque.side && f.height > 0.9 && socketsOf(f.kind) > 0);
  // Une plaque fait 60 cm : la moitié, et la largeur de l'appareillage.
  for (const f of dessus) expect(Math.abs(f.along - plaque.along)).toBeGreaterThan(0.3 + FIXTURES[f.kind].w / 2);
});

it('la seconde RJ45 d’un logement se met contre la première, même au bureau', () => {
  const { r } = banc('10');
  const rj = r.fixtures.filter((f) => rjOf(f.kind) > 0);
  const seule = rj.filter((f) => f.kind === 'rj45' && !r.fixtures.some((g) => g !== f && g.wallId === f.wallId && g.side === f.side && Math.abs(g.height - f.height) < 0.01 && Math.abs(g.along - f.along) < 0.2));
  expect(rj.length).toBeGreaterThan(2);
  expect(seule).toEqual([]);
  // Contre, pas dessus.
  for (const f of rj) for (const g of r.fixtures) if (g !== f && g.wallId === f.wallId && g.side === f.side && Math.abs(g.height - f.height) < 0.05) expect(Math.abs(g.along - f.along)).toBeGreaterThan((FIXTURES[f.kind].w + FIXTURES[g.kind].w) / 2 - 0.02);
});

it('rien que des chambres au plan : pas de tableau, et le contrôle le rappelle', () => {
  const { r } = banc('10');
  expect(r.fixtures.some((f) => f.kind === 'tableau')).toBe(false);
  expect(r.constats.map((c) => c.message).join('\n')).toMatch(/tableau/i);
});
