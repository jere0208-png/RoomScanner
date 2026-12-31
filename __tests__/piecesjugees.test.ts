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

const porte = (...seg: [number, number, number, number]) => ({ type: 'door' as const, seg });
const seule = (nom: string, forme: [number, number], baies: LogementDuBanc['baies'], meubles?: LogementDuBanc['pieces'][number]['meubles']) =>
  poser({ nom, pieces: [{ id: 'p', nom, au: [0, 0], forme, meubles }], baies });

it('porte contre l’angle : la commande sur l’autre mur, sous la main et loin de la baignoire', () => {
  // La poignée tombe à 12 cm du coin : rien ne tient à côté d'elle.
  const { r, plan } = seule('Salle d’eau', [2.4, 2.4], [porte(1.55, 0, 2.28, 0)], [['baignoire', 1.0, 2.0]]);
  const f = r.fixtures.find((x) => x.kind === 'inter')!;
  const w = plan.walls.find((x) => x.id === f.wallId)!;
  expect(w.a.x).toBeCloseTo(2.4, 5);
  const duCoin = w.a.z < w.b.z ? f.along : 2.4 - f.along;
  expect(duCoin).toBeGreaterThanOrEqual(0.15);
  expect(duCoin).toBeLessThanOrEqual(0.3);
});

describe('le réfrigérateur qui n’est pas encore là', () => {
  it.each([[3, 4], [2.4, 3.2], [4, 4]])('cuisine nue de %s sur %s : une place de 60 cm au bout du plan, sa prise en bas', (w, d) => {
    const { r, plan } = seule('Cuisine', [w, d], [porte(0, 0.3, 0, 1.13)]);
    const frigo = r.fixtures.filter((f) => f.usage === 'FRI');
    expect(frigo).toHaveLength(1);
    const [f] = frigo;
    expect(f.kind).toBe('prise');
    expect(f.height).toBeLessThan(0.4);
    const mur = r.fixtures.filter((g) => g !== f && g.wallId === f.wallId && g.side === f.side);
    // Ni la crédence, ni la plaque, ni le lave-vaisselle ne tombent dans sa largeur.
    for (const g of mur) expect(Math.abs(g.along - f.along)).toBeGreaterThan(g.kind === 'prise32' ? 0.55 : 0.3);
    const plan110 = r.fixtures.filter((g) => r.pour.get(g.id) === 'Plan de travail');
    const len = (() => { const m = plan.walls.find((x) => x.id === f.wallId)!; return Math.hypot(m.b.x - m.a.x, m.b.z - m.a.z); })();
    if (plan110.some((g) => g.wallId === f.wallId)) expect(Math.min(f.along, len - f.along)).toBeLessThan(0.6);
    expect(r.rapport.join('\n')).toMatch(/réfrigérateur/);
    expect(installer({ ...plan, fixtures: r.fixtures }, r.ceiling).neuves.size).toBe(0);
  });

  it('aucune place pour lui : le rapport le dit', () => {
    const { r } = seule('Cuisine', [1.5, 1.6], [porte(0, 0.3, 0, 1.13)], [['evier', 0.6, 1.3, 180], ['meubleBas40', 1.25, 1.3, 180], ['plaque', 1.2, 0.5, 90]]);
    expect(r.fixtures.some((f) => f.usage === 'FRI')).toBe(false);
    expect(r.rapport.join('\n')).toMatch(/pas de place pour un réfrigérateur/);
  });
});

it('la RJ45 : une par chambre, rien de plus quand le séjour n’est pas au plan', () => {
  const { r } = banc('10');
  expect(r.fixtures.filter((f) => rjOf(f.kind) > 0)).toHaveLength(3);
  expect(r.constats.some((c) => /RJ45 sur 4/.test(c.message))).toBe(true);
});

it('une seule pièce à vivre, nommée « Chambre » : ses deux RJ45 sous une plaque', () => {
  const { r } = banc('13');
  const rj = r.fixtures.filter((f) => rjOf(f.kind) > 0);
  expect(rj.map((f) => f.kind)).toEqual(['rj2']);
  expect(r.rapport.join('\n')).toMatch(/Chambre : .*deux RJ45/);
});

it('séjour à quatre accès : deux commandes, celle de l’entrée et la plus éloignée, et la phrase le dit', () => {
  const { r, plan } = banc('08');
  const mur = (id: string) => plan.walls.find((w) => w.id === id)!;
  const va = r.fixtures.filter((f) => f.kind === 'va' && f.wallId.startsWith('sej'));
  expect(va).toHaveLength(2);
  // L'une au mur de l'entrée (x = 1,70), l'autre au mur de la cuisine (x = 7,10).
  expect(va.map((f) => +mur(f.wallId).a.x.toFixed(2)).sort()).toEqual([1.7, 7.1]);
  const phrase = r.rapport.find((l) => l.startsWith('Séjour'))!;
  expect(phrase).toMatch(/va-et-vient à l’entrée et à l’accès le plus éloigné/);
  expect(phrase).not.toMatch(/aux deux accès/);
});

it('l’ordre des portes ne change rien : la première commande est du côté de l’entrée', () => {
  const l = LOGEMENTS.find((x) => x.nom.startsWith('08'))!;
  const { r, plan } = poser({ ...l, baies: [...l.baies].reverse() });
  const va = r.fixtures.filter((f) => f.kind === 'va' && f.wallId.startsWith('sej'));
  expect(va.map((f) => +plan.walls.find((w) => w.id === f.wallId)!.a.x.toFixed(2)).sort()).toEqual([1.7, 7.1]);
});

it('garage : une double à hauteur d’établi', () => {
  const { r } = banc('12');
  const g = r.fixtures.filter((f) => f.wallId.startsWith('gar') && socketsOf(f.kind) > 0 && !f.usage);
  expect(g.map((f) => [f.kind, f.height])).toEqual([['prise2', 1.1]]);
  expect(r.rapport.join('\n')).toMatch(/Garage : une double à hauteur d’établi/);
});
