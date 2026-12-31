/**
 * DEUX GROUPES DE LAMPES, DEUX ACCÈS — une suspension sur la table et des spots
 * à part : c'est pour les allumer séparément. Le double allumage devenait un
 * va-et-vient, et tout s'allumait ensemble. Un électricien pose un va-et-vient
 * par groupe, deux mécanismes sous la même plaque à chaque accès.
 */
import type { CeilingFixture } from '../src/geometry/ceiling';
import { buyingList } from '../src/geometry/conduits';
import { COMMANDES_MURALES, ENTRAXE, type Fixture } from '../src/geometry/electrical';
import { planFrameAngle, roomParts } from '../src/geometry/floorplan';
import { listeDuLogement } from '../src/geometry/listedulogement';
import { fixturePlacement } from '../src/geometry/nfc15100';
import { avecLaPose, lirePieceAEclairer, poseDeLaProposition, seRemplace, type PlanAEclairer } from '../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../src/geometry/propositionsLumiere';
import { installer } from '../tools/placement-elec/installer';
import { LOGEMENTS, planDuBanc, type PlanDuBanc } from '../tools/placement-elec/logements';

type Pose = { fixtures: Fixture[]; ceiling: CeilingFixture[] };
const depart = (p: PlanDuBanc): Pose => ({ fixtures: p.fixtures, ceiling: [] });
const partsDe = (p: PlanDuBanc) => roomParts(p.walls, p.rooms as never);
const normes = (p: PlanDuBanc, x: Pose) => installer({ ...p, fixtures: x.fixtures }, x.ceiling);
const vu = (p: PlanDuBanc, x: Pose) => ({ ...p, ...x, parts: partsDe(p), trame: planFrameAngle(p.walls), electricite: true }) as never as PlanAEclairer;
/** Dans chaque pièce, la première idée à `n` groupes de lampes ; à défaut, la première. Lues sur le plan nu : les mêmes dans les deux ordres. */
const eclairer = (p: PlanDuBanc, x: Pose, n = 2): Pose => {
  let nom = 0;
  return p.rooms.reduce<Pose>((y, r) => {
    const piece = lirePieceAEclairer(vu(p, depart(p)), r.id);
    const idees = piece ? proposerEclairage(piece) : [];
    const groupes = (i: (typeof idees)[number]) => new Set(i.points.map((q) => q.couche)).size;
    const idee = idees.find((i) => (n > 1 ? groupes(i) > 1 : groupes(i) === 1)) ?? idees[0];
    return idee ? (avecLaPose(y, poseDeLaProposition(vu(p, y), r.id, idee, (k) => `ecl-${k}-${++nom}-${Math.random()}`)) as Pose) : y;
  }, x);
};
const pieceDe = (p: PlanDuBanc, x: Pose) =>
  fixturePlacement(x.fixtures, p.walls, p.rooms.map((r) => ({ ...r, area: 0, outline: partsDe(p).find((q) => q.roomId === r.id)?.surface?.pts })) as never);
const murales = (x: Pose) => x.fixtures.filter((f) => COMMANDES_MURALES.includes(f.kind));
const dire = (f: Fixture) => `${f.kind} ${f.wallId} ${f.along.toFixed(3)} ${f.height.toFixed(2)}${f.group ? ' plaque double' : ''}`;
const lues = (x: Pose) => murales(x).map(dire).sort();
/** Chaque lampe, et ce qui l'allume : la touche compte sur un double allumage. */
const allumages = (x: Pose) => {
  const par = new Map(murales(x).map((f) => [f.id, f]));
  const de = (l: { commands?: string[]; touche?: number }) =>
    (l.commands ?? []).map((k) => par.get(k)!).map((f) => dire(f) + (f.kind === 'inter2' ? ` touche ${l.touche ?? 1}` : '')).sort().join(' + ');
  return [
    ...x.ceiling.filter(seRemplace).map((c) => `${c.roomId} ${c.at.x.toFixed(2)};${c.at.z.toFixed(2)} : ${de(c)}`),
    ...x.fixtures.filter((f) => f.kind === 'applique').map((f) => `${f.wallId} ${f.along.toFixed(2)} : ${de(f)}`),
  ].sort();
};
/*
  Les circuits d'éclairage se remplissent dans l'ordre des appareils au plan : la
  chambre peut passer du premier au second. On compte donc les deux plans rangés
  pareil, pour ne comparer que ce qui est posé.
*/
const range = (x: Pose): Pose => {
  const cle = (f: Fixture) => `${f.wallId} ${f.side} ${f.along.toFixed(2)} ${f.height.toFixed(2)} ${f.kind} ${f.usage ?? ''}`;
  const ou = (c: CeilingFixture) => `${c.roomId} ${c.kind} ${c.at.x.toFixed(2)} ${c.at.z.toFixed(2)}`;
  return { fixtures: [...x.fixtures].sort((a, b) => cle(a).localeCompare(cle(b))), ceiling: [...x.ceiling].sort((a, b) => ou(a).localeCompare(ou(b))) };
};
const materiel = (p: PlanDuBanc, pose: Pose) => {
  const x = range(pose);
  const { pull } = listeDuLogement(p.walls, p.rooms as never, x.fixtures, x.ceiling, p.openings, p.objects);
  return {
    achats: buyingList(pull, x.fixtures, x.ceiling, p.openings).filter((l) => /meca-|plaque|boite|fil-|icta/.test(l.code ?? '')).map((l) => `${l.quantity} ${l.unit} ${l.label}`).sort(),
    eclairage: pull.filter((r) => r.nature === 'eclairage').map((r) => ({ departs: r.runs, gaine: r.conduitLength, cable: r.cableLength, fils: r.fils, brins: r.brins.map((b) => b.role) })),
  };
};
it.each(LOGEMENTS.map((l) => [l.nom, l] as const))('%s : les deux groupes restent séparés, pareil dans les deux ordres', (_, l) => {
  const p = planDuBanc(l);
  const apres = normes(p, eclairer(p, depart(p)));
  const avant = eclairer(p, normes(p, depart(p)));
  expect(lues(apres)).toEqual(lues(avant));
  expect(allumages(apres)).toEqual(allumages(avant));
  expect(materiel(p, apres)).toEqual(materiel(p, avant));
  // Un second appui, dans un ordre comme dans l'autre, ne change rien.
  for (const x of [apres, avant]) {
    const encore = normes(p, x);
    expect(encore.neuves.size).toBe(0);
    expect(lues(encore)).toEqual(lues(x));
    expect(allumages(encore)).toEqual(allumages(x));
  }
});

it('deux accès, deux groupes : un va-et-vient par groupe, sous une plaque double à chaque accès', () => {
  let vus = 0;
  for (const p of LOGEMENTS.map(planDuBanc)) {
    const x = normes(p, eclairer(p, depart(p)));
    const ou = pieceDe(p, x);
    for (const r of p.rooms) {
      const cmd = murales(x).filter((f) => ou.get(f.id) === r.id);
      if (cmd.length !== 4) continue;
      vus += 1;
      expect(cmd.every((f) => f.kind === 'va')).toBe(true);
      const plaques = new Map<string, Fixture[]>();
      for (const f of cmd) plaques.set(f.group!, [...(plaques.get(f.group!) ?? []), f]);
      expect([...plaques.values()].map((l) => l.length)).toEqual([2, 2]);
      for (const [a, b] of plaques.values()) expect(Math.abs(a.along - b.along)).toBeCloseTo(ENTRAXE, 3);
      // Chaque lampe a une commande par plaque ; et les deux groupes n'en partagent aucune.
      const jeux = new Set(
        [...x.ceiling.filter((c) => c.roomId === r.id && seRemplace(c)), ...x.fixtures.filter((f) => f.kind === 'applique' && ou.get(f.id) === r.id)].map((c) => [...c.commands!].sort().join()),
      );
      expect(jeux.size).toBe(2);
      expect(new Set([...jeux].flatMap((j) => j.split(','))).size).toBe(4);
      for (const j of jeux) expect(new Set(j.split(',').map((k) => cmd.find((f) => f.id === k)!.group)).size).toBe(2);
    }
  }
  expect(vus).toBeGreaterThan(5);
});

it('revenir à un seul groupe de lampes retire les mécanismes devenus inutiles', () => {
  for (const p of LOGEMENTS.map(planDuBanc)) {
    const seul = eclairer(p, normes(p, depart(p)), 1);
    const revenu = eclairer(p, normes(p, eclairer(p, depart(p))), 1);
    // Un double allumage reste : l'ôter ne change pas la pose, et la seconde touche resservira.
    const sansTouche = (x: Pose) => lues(x).map((l) => l.replace('inter2', 'inter')).sort();
    expect(sansTouche(revenu)).toEqual(sansTouche(seul));
    // Et chaque lampe garde ce qui l'allume.
    const sans = (x: Pose) => allumages(x).map((l) => l.replace(/inter2/g, 'inter').replace(/ touche \d/g, '')).sort();
    expect(sans(revenu)).toEqual(sans(seul));
  }
});

it('un double allumage dont on ne sait pas les groupes reste tel quel, et le compte rendu le dit', () => {
  let dits = 0;
  for (const p of LOGEMENTS.map(planDuBanc)) {
    const e = eclairer(p, depart(p));
    // Un plan d'avant : rien n'y dit quelle touche allume quoi.
    const ancien: Pose = { fixtures: e.fixtures.map(({ touche: _, ...f }) => f), ceiling: e.ceiling.map(({ touche: _, ...c }) => c) };
    const x = normes(p, ancien);
    const doubles = e.fixtures.filter((f) => f.kind === 'inter2').map((f) => f.id);
    for (const id of doubles) expect(x.fixtures.find((f) => f.id === id)!.kind).toBe('inter2');
    dits += x.rapport.filter((l) => /double allumage gardé/.test(l)).length;
  }
  expect(dits).toBeGreaterThan(3);
});

it.each(['déplacées', 'posées à la main'])('les commandes %s restent ce qu’elles sont, même pour deux groupes de lampes', (cas) => {
  for (const p of LOGEMENTS.map(planDuBanc)) {
    const n = normes(p, depart(p));
    const nom = (id: string) => (cas === 'déplacées' ? id : `el-${id}`);
    const main: Pose = {
      fixtures: n.fixtures.map((f) => (!COMMANDES_MURALES.includes(f.kind) ? f : { ...f, id: nom(f.id), along: f.along + (cas === 'déplacées' ? 0.05 : 0) })),
      ceiling: n.ceiling.map((c) => ({ ...c, commands: c.commands?.map(nom) })),
    };
    const x = eclairer(p, main);
    const avant = new Set(murales(main).map((f) => f.id));
    expect(murales(x).filter((f) => avant.has(f.id))).toEqual(murales(main));
    // Et rien ne s'ajoute à côté, dans une pièce qui a déjà les siennes.
    const ou = pieceDe(p, x);
    const equipees = new Set([...avant].map((id) => ou.get(id)));
    expect(murales(x).filter((f) => !avant.has(f.id) && equipees.has(ou.get(f.id)))).toEqual([]);
  }
});
