/**
 * « NORMES AUTO » RAISONNE EN BESOINS — demande du patron, électricien : « en
 * comprenant la pièce… pas que des simples prises en crédence ; si on doit en
 * mettre plusieurs, privilégier des doubles ou triples ».
 *
 * Les épreuves portent sur les RÈGLES, dans les logements du banc
 * (`tools/placement-elec`), jamais sur des coordonnées.
 */
import { FIXTURES, socketsOf, type Fixture } from '../src/geometry/electrical';
import { plansDeTravailParMur, socleFaceAuPlan } from '../src/geometry/nfc15100';
import type { WallSeg } from '../src/geometry/floorplan';
import { installer, type Installation } from '../tools/placement-elec/installer';
import { LOGEMENTS, planDuBanc, type PlanDuBanc } from '../tools/placement-elec/logements';

const cas = LOGEMENTS.map((l) => {
  const plan = planDuBanc(l);
  return { nom: l.nom, plan, r: installer(plan) };
});
const logement = (n: string) => cas.find((c) => c.nom.startsWith(n))!;
const dansLaPiece = (r: Installation, id: string) => r.fixtures.filter((f) => f.wallId.startsWith(`${id}-`));
const socles = (l: Fixture[]) => l.reduce((n, f) => n + (f.usage ? 0 : socketsOf(f.kind)), 0);
/** Les plaques d'une liste : les appareils d'un même groupe n'en font qu'une. */
const plaques = (l: Fixture[]) => [...new Set(l.map((f) => f.group ?? f.id))].map((g) => l.filter((f) => (f.group ?? f.id) === g));
const auPlanDeTravail = (plan: PlanDuBanc, r: Installation) => {
  const plans = plansDeTravailParMur(plan.walls, plan.rooms as never, plan.objects as never);
  return r.fixtures.filter((f) => socketsOf(f.kind) > 0 && !f.usage && socleFaceAuPlan(f.along, f.height, plans.get(f.wallId)?.plans ?? []) === 'plan');
};

describe('la crédence se groupe', () => {
  const cuisines = ['01', '02', '03', '06', '07', '08', '11', '12'];
  it.each(cuisines)('logement %s : trois plaques au plus, jamais deux simples', (n) => {
    const { plan, r } = logement(n);
    // Une cuisine sans meuble relevé se juge à la hauteur de sa crédence.
    const vus = auPlanDeTravail(plan, r);
    const l = vus.length > 0 ? vus : r.fixtures.filter((f) => /prise/i.test(f.kind) && !f.usage && socketsOf(f.kind) > 0 && f.height > 0.95 && f.height < 1.3);
    expect(socles(l)).toBeGreaterThanOrEqual(4);
    const p = plaques(l);
    expect(p.length).toBeLessThanOrEqual(3);
    expect(p.filter((x) => socles(x) === 1).length).toBeLessThanOrEqual(1);
  });

  it('en L, ce que la plaque de cuisson isole a sa prise : aucun cordon au-dessus des feux', () => {
    const { plan, r } = logement('01');
    const plans = plansDeTravailParMur(plan.walls, plan.rooms as never, plan.objects as never);
    let vu = 0;
    for (const [mur, { plans: l }] of plans) {
      const feux = l.find((w) => w.nature === 'cuisson');
      if (!feux) continue;
      vu += 1;
      const auMur = auPlanDeTravail(plan, r).filter((f) => f.wallId === mur);
      // De l'autre côté des feux, le plan tourne l'angle : c'est l'autre mur qui le sert.
      expect(auMur.length).toBeGreaterThan(0);
    }
    expect(vu).toBeGreaterThan(0);
  });
});

describe('un besoin, une plaque', () => {
  it.each(cas.map((c) => c.nom))('%s : pas deux plaques de prises serrées à la même hauteur', (nom) => {
    const { r } = logement(nom);
    // La télévision a ses plaques côte à côte, prises, RJ45 et antenne : c'est voulu.
    const l = plaques(r.fixtures.filter((f) => r.neuves.has(f.id) && !f.usage && socketsOf(f.kind) > 0 && !/20|32/.test(f.kind)));
    for (const a of l) {
      for (const b of l) {
        if (a === b || a[0].wallId !== b[0].wallId || a[0].side !== b[0].side || Math.abs(a[0].height - b[0].height) > 0.05) continue;
        const ecart = Math.min(...a.flatMap((x) => b.map((y) => Math.abs(x.along - y.along))));
        expect(ecart).toBeGreaterThan(0.45);
      }
    }
  });

  it('un lit double a la même plaque de chaque côté, à la même hauteur', () => {
    const { r } = logement('06');
    const tete = dansLaPiece(r, 'ch1').filter((f) => f.kind === 'prise2' && !f.group);
    const paire = tete.filter((f) => tete.some((g) => g !== f && g.wallId === f.wallId && g.height === f.height));
    expect(paire).toHaveLength(2);
  });

  it('chaque plaque posée pour un besoin dit lequel, en un mot', () => {
    const mots = new Set(cas.flatMap((c) => [...c.r.pour.values()]));
    for (const m of ['Plan de travail', 'Lit', 'Télévision', 'Canapé', 'Table', 'Bureau', 'Miroir', 'Ménage']) expect(mots).toContain(m);
  });
});

describe('ce que l’électricien a posé ne bouge pas', () => {
  it('le logement commencé garde chacun de ses appareils, tel quel', () => {
    const { plan, r } = logement('09');
    expect(plan.fixtures.length).toBeGreaterThan(0);
    for (const f of plan.fixtures) expect(r.fixtures.find((g) => g.id === f.id)).toEqual(f);
  });

  it.each(cas.map((c) => c.nom))('%s : un second appui n’ajoute rien', (nom) => {
    const { plan, r } = logement(nom);
    expect([...installer({ ...plan, fixtures: r.fixtures }, r.ceiling).neuves]).toEqual([]);
  });
});

it('le va-et-vient de la porte et celui du lit allument le même point', () => {
  const { r } = logement('06');
  const va = dansLaPiece(r, 'ch1').filter((f) => f.kind === 'va').map((f) => f.id);
  expect(va).toHaveLength(2);
  expect(r.ceiling.some((c) => va.every((id) => c.commands?.includes(id)))).toBe(true);
});

it('la kitchenette est une cuisine : ses trois socles sont dus', () => {
  expect(socles(dansLaPiece(logement('13').r, 'kit'))).toBeGreaterThanOrEqual(3);
});

it('le rapport parle à celui qui ne connaît pas le métier', () => {
  for (const { r } of cas) expect(r.rapport.join('\n')).not.toMatch(/Poser|Contrôle|PC \d|20 A,/);
});

it('rien ne se pose hors du mur', () => {
  for (const { plan, r } of cas) {
    for (const f of r.fixtures) {
      const w = plan.walls.find((x) => x.id === f.wallId) as WallSeg;
      expect(f.along - FIXTURES[f.kind].w / 2).toBeGreaterThanOrEqual(-0.001);
      expect(f.along + FIXTURES[f.kind].w / 2).toBeLessThanOrEqual(Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) + 0.001);
    }
  }
});
