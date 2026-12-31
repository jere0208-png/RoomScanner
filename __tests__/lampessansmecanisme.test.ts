/**
 * UN PARTICULIER CHOISIT SES LAMPES, PAS SES COMMANDES — hors du mode
 * Électricité, une idée d'éclairage ne donne aucun second mécanisme aux
 * commandes déjà posées, et ne fait pas du plan un plan d'électricien : la
 * norme ne se réveille pas pour une suspension.
 */
import type { CeilingFixture } from '../src/geometry/ceiling';
import { COMMANDES_MURALES, type Fixture } from '../src/geometry/electrical';
import { planFrameAngle, roomParts } from '../src/geometry/floorplan';
import { estEquipe, numeroDeCopie, SECONDE } from '../src/geometry/origineDesLampes';
import { avecLaPose, lirePieceAEclairer, poseDeLaProposition, poseDuLogement, type PlanAEclairer } from '../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../src/geometry/propositionsLumiere';
import { installer } from '../tools/placement-elec/installer';
import { LOGEMENTS, planDuBanc, type PlanDuBanc } from '../tools/placement-elec/logements';

type Pose = { fixtures: Fixture[]; ceiling: CeilingFixture[] };
const vu = (p: PlanDuBanc, x: Pose, electricite: boolean) =>
  ({ ...p, ...x, parts: roomParts(p.walls, p.rooms as never), trame: planFrameAngle(p.walls), electricite }) as never as PlanAEclairer;
const groupes = (i: { points: { couche: string }[] }) => new Set(i.points.map((q) => q.couche)).size;
/** Toutes les idées de chaque pièce, l'une après l'autre, à deux groupes de lampes en dernier : ce que fait quelqu'un qui essaie. */
const essayer = (p: PlanDuBanc, depart: Pose, electricite: boolean): Pose =>
  p.rooms.reduce<Pose>((y, r) => {
    const piece = lirePieceAEclairer(vu(p, depart, electricite), r.id);
    const idees = piece ? proposerEclairage(piece).sort((a, b) => groupes(a) - groupes(b)) : [];
    return idees.reduce<Pose>((z, i) => avecLaPose(z, poseDeLaProposition(vu(p, z, electricite), r.id, i)) as Pose, y);
  }, depart);
const commandes = (x: Pose) => x.fixtures.filter((f) => COMMANDES_MURALES.includes(f.kind));
const plans = LOGEMENTS.map(planDuBanc);

it('sur un plan équipé, les commandes de l’électricien restent telles quelles', () => {
  let gagnes = 0;
  for (const p of plans) {
    const equipe = installer(p, []);
    const avant = commandes(equipe);
    const deja = new Set(avant.map((f) => f.id));
    const particulier = essayer(p, equipe, false);
    expect(commandes(particulier).filter((f) => deja.has(f.id))).toEqual(avant);
    expect(commandes(particulier).filter((f) => f.id.startsWith(SECONDE) || f.group)).toEqual(avant.filter((f) => f.group));
    gagnes += commandes(essayer(p, equipe, true)).filter((f) => f.id.startsWith(SECONDE)).length;
  }
  // Le même geste, en mode Électricité, sépare bien les groupes : le banc sait voir la différence.
  expect(gagnes).toBeGreaterThan(5);
});

it('sur un plan nu, essayer toutes les idées laisse une commande au plus par pièce, et aucun plan d’électricien', () => {
  for (const p of plans) {
    const nu: Pose = { fixtures: [], ceiling: [] };
    const x = essayer(p, nu, false);
    expect(estEquipe(x)).toBe(false);
    expect(commandes(x).length).toBeLessThanOrEqual(p.rooms.length);
    expect(commandes(x).filter((f) => f.id.startsWith(SECONDE) || f.kind === 'va')).toEqual([]);
    const piece = p.rooms.find((r) => lirePieceAEclairer(vu(p, nu, false), r.id));
    if (!piece) continue;
    const plan = vu(p, nu, false);
    const tout = avecLaPose(nu, poseDuLogement(plan, piece.id, proposerEclairage(lirePieceAEclairer(plan, piece.id)!)[0])) as Pose;
    expect(estEquipe(tout)).toBe(false);
  }
});

it('la copie d’un second mécanisme reste un second mécanisme', () => {
  expect(numeroDeCopie(`${SECONDE}-7`, 'fx-1-0').startsWith(SECONDE)).toBe(true);
  expect(numeroDeCopie('ecl-inter-7', 'fx-1-0')).toBe('ecl-fx-1-0');
});
