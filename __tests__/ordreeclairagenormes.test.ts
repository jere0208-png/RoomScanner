/**
 * CHOISIR SES LAMPES D'ABORD, PUIS « NORMES AUTO » : le même résultat que
 * l'inverse. Les idées d'éclairage posent un seul interrupteur, à l'entrée ;
 * « Normes auto » le prenait pour un choix de l'électricien, et la chambre
 * restait sans commande au lit, le séjour sans commande au second accès.
 */
import type { CeilingFixture } from '../src/geometry/ceiling';
import { COMMANDES_MURALES, type Fixture } from '../src/geometry/electrical';
import { planFrameAngle, roomParts } from '../src/geometry/floorplan';
import { fixturePlacement } from '../src/geometry/nfc15100';
import { avecLaPose, lirePieceAEclairer, poseDuLogement, seRemplace } from '../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../src/geometry/propositionsLumiere';
import { useScanStore } from '../src/store/scanStore';
import { installer } from '../tools/placement-elec/installer';
import { LOGEMENTS, planDuBanc, type PlanDuBanc } from '../tools/placement-elec/logements';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

type Pose = { fixtures: Fixture[]; ceiling: CeilingFixture[] };
const partsDe = (p: PlanDuBanc) => roomParts(p.walls, p.rooms as never);
const normes = (p: PlanDuBanc, x: Pose) => installer({ ...p, fixtures: x.fixtures }, x.ceiling);
const eclairer = (p: PlanDuBanc, x: Pose): Pose => {
  const plan = { ...p, ...x, parts: partsDe(p), trame: planFrameAngle(p.walls) } as never as Parameters<typeof poseDuLogement>[0];
  const ici = p.rooms.find((r) => lirePieceAEclairer(plan, r.id))!.id;
  return avecLaPose(plan as never, poseDuLogement(plan, ici, proposerEclairage(lirePieceAEclairer(plan, ici)!)[0])) as Pose;
};
const pieceDe = (p: PlanDuBanc, x: Pose) =>
  fixturePlacement(x.fixtures, p.walls, p.rooms.map((r) => ({ ...r, area: 0, outline: partsDe(p).find((q) => q.roomId === r.id)?.surface?.pts })) as never);
const murales = (x: Pose) => x.fixtures.filter((f) => COMMANDES_MURALES.includes(f.kind));
/** Les commandes, sans leur nom : la nature et la place. */
const lues = (p: PlanDuBanc, x: Pose) => {
  const ou = pieceDe(p, x);
  // L'idée retenue peut changer avec le détecteur déjà au plafond, donc le nombre de groupes de lampes :
  // on compare ici les accès. Les groupes, à idée égale, sont dans `doubleallumage`.
  return murales(x).filter((f) => !f.id.startsWith('ecl-bis')).map((f) => `${ou.get(f.id)} ${f.kind === 'inter2' ? 'inter' : f.kind} ${f.wallId} ${f.along.toFixed(2)} ${f.height.toFixed(2)}`).sort();
};
const VIDE: Pose = { fixtures: [], ceiling: [] };
const depart = (p: PlanDuBanc): Pose => ({ fixtures: p.fixtures, ceiling: [] });

it.each(LOGEMENTS.map((l) => [l.nom, l] as const))('%s : les mêmes commandes dans les deux ordres, et un second appui n’ajoute rien', (_, l) => {
  const p = planDuBanc(l);
  const lampesDApres = normes(p, eclairer(p, depart(p)));
  const lampesDAvant = eclairer(p, normes(p, depart(p)));
  expect(lues(p, lampesDApres)).toEqual(lues(p, lampesDAvant));
  // Chaque lampe s'allume de tous les accès de sa pièce.
  const ou = pieceDe(p, lampesDApres);
  for (const r of p.rooms) {
    // Deux mécanismes sous une plaque : un par groupe de lampes (voir `doubleallumage`).
    const cmd = murales(lampesDApres).filter((f) => ou.get(f.id) === r.id);
    const plaque = (f: Fixture) => f.group ?? f.id;
    const plaques = [...new Set(cmd.map(plaque))].sort();
    const lampes = [
      ...lampesDApres.ceiling.filter((c) => c.roomId === r.id && seRemplace(c)),
      ...lampesDApres.fixtures.filter((f) => f.kind === 'applique' && ou.get(f.id) === r.id),
    ];
    for (const c of lampes) expect(cmd.filter((f) => c.commands?.includes(f.id)).map(plaque).sort()).toEqual(plaques);
  }
  const encore = normes(p, lampesDApres);
  expect(encore.neuves.size).toBe(0);
  expect(encore.ceiling).toEqual(lampesDApres.ceiling);
  expect(encore.fixtures).toEqual(lampesDApres.fixtures);
});

it('le banc a bien des va-et-vient à ajouter', () => {
  const n = LOGEMENTS.map(planDuBanc).reduce((s, p) => s + murales(normes(p, eclairer(p, depart(p)))).filter((f) => f.kind === 'va').length, 0);
  expect(n).toBeGreaterThan(10);
});

it.each(['déplacé', 'posé à la main'])('l’interrupteur %s ne bouge pas, ne change pas de nature, et n’en appelle pas un autre', (cas) => {
  for (const p of LOGEMENTS.map(planDuBanc)) {
    const e = eclairer(p, depart(p));
    const main: Pose = {
      fixtures: e.fixtures.map((f, i) => (!COMMANDES_MURALES.includes(f.kind) ? f : cas === 'déplacé' ? { ...f, along: f.along + 0.05 } : { ...f, id: `inter-main-${i}` })),
      ceiling: e.ceiling,
    };
    if (cas !== 'déplacé') main.ceiling = main.ceiling.map((c) => ({ ...c, commands: (c.commands ?? []).map((k) => main.fixtures[e.fixtures.findIndex((f) => f.id === k)].id) }));
    const avant = murales(main);
    const avaient = new Set(avant.map((f) => pieceDe(p, main).get(f.id)));
    const apres = normes(p, main);
    const ou = pieceDe(p, apres);
    expect(murales(apres).filter((f) => avaient.has(ou.get(f.id)))).toEqual(avant);
  }
});

it('au magasin : l’interrupteur devient va-et-vient et les lampes suivent, en un seul « Annuler »', () => {
  const inter = { id: 'ecl-inter-1', kind: 'inter', wallId: 'w', along: 1, height: 1.1 } as Fixture;
  const applique = { id: 'ecl-a', kind: 'applique', wallId: 'w', along: 2, height: 1.8, commands: [inter.id] } as Fixture;
  const lampe = { id: 'ecl-l', kind: 'dcl', roomId: 'r', at: { x: 1, z: 1 }, commands: [inter.id] } as CeilingFixture;
  useScanStore.setState({ ...VIDE, fixtures: [inter, applique], ceiling: [lampe] } as never);
  const va = { ...inter, id: 'va-2', kind: 'va', along: 3 } as Fixture;
  useScanStore.getState().poserDAuto([va], [], [{ ceilingId: 'ecl-a', commandeId: 'va-2' }, { ceilingId: 'ecl-l', commandeId: 'va-2' }], [{ ...inter, kind: 'va' }]);
  const st = useScanStore.getState();
  expect(st.fixtures.map((f) => f.kind)).toEqual(['va', 'applique', 'va']);
  expect(st.fixtures[1].commands).toEqual([inter.id, 'va-2']);
  expect(st.ceiling[0].commands).toEqual([inter.id, 'va-2']);
  st.undo();
  expect(useScanStore.getState().fixtures).toEqual([inter, applique]);
  expect(useScanStore.getState().ceiling).toEqual([lampe]);
});
