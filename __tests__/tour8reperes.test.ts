/**
 * TOUR 8 — LES REPÈRES NE BOUGENT PLUS. Un électricien étiquette un vrai
 * tableau : si C4 devient C5 parce qu'on ajoute une prise 20 A, l'étiquette
 * ment. Un numéro écrit reste, un circuit retiré laisse son trou, un circuit
 * ajouté prend la suite — sur le plan, au schéma, au PDF, au tableur et sur le
 * tableau dessiné.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import type { CeilingFixture } from '../src/geometry/ceiling';
import type { Fixture, FixtureKind } from '../src/geometry/electrical';
import { listeDuLogement } from '../src/geometry/listedulogement';
import { circuitsDuDifferentiel, planCircuits, planDifferentials, type Circuit } from '../src/geometry/nfc15100';
import { rendreLesReperes, reperesLus, suivreLesReperes, type Reperes } from '../src/geometry/reperes';
import { circuitMarks, differentielMarks, pointMarks, schemaRows } from '../src/geometry/schema';
import { etiquettesDuTableau, tableauDepuisLePlan } from '../src/geometry/tableauFini';
import { buildMetreCsv } from '../src/export/csv';
import { boardRows, buildMaterialPdf } from '../src/export/pdf';
import { useScanStore } from '../src/store/scanStore';

let k = 0;
const app = (kind: FixtureKind, piece = 'Séjour', plus: Partial<Fixture> = {}): Fixture & { piece: string } => ({
  id: `f${++k}`, kind, wallId: 'm', along: 1, height: 0.3, side: 1, piece, ...plus,
});
const lampe = (piece = 'Séjour'): CeilingFixture => ({ id: `h${++k}`, kind: 'dcl', roomId: piece, at: { x: 0, z: 0 } }) as CeilingFixture;
const plusieurs = <T,>(n: number, f: () => T) => Array.from({ length: n }, f);

/** Un logement qu'on retouche : ses circuits et ses différentiels tels que l'app les montre. */
class Logement {
  reperes: Reperes | null = null;
  constructor(public murs: Fixture[], public plafond: CeilingFixture[] = [], public surface = 60) {}
  circuits(): Circuit[] {
    const piece = (f: Fixture) => (f as Fixture & { piece: string }).piece;
    return planCircuits(this.murs, piece, (f) => piece(f) === 'Cuisine', piece, this.plafond, (id) => id, 2, this.surface, this.reperes);
  }
  diffs() {
    return planDifferentials(this.circuits(), this.surface, this.reperes);
  }
  /** Ce que l'écran fait après chaque geste. */
  montrer() {
    this.reperes = suivreLesReperes(this.circuits(), this.diffs(), this.reperes, false);
    return this;
  }
  enregistrer() {
    this.reperes = suivreLesReperes(this.circuits(), this.diffs(), this.reperes, true);
    return this;
  }
  /** « C4 » de chaque circuit, par libellé. */
  marques(): Record<string, string> {
    const m = circuitMarks(this.circuits());
    return Object.fromEntries(this.circuits().map((c) => [c.label, m.get(c.id)!]));
  }
  /** Le circuit et le différentiel de chaque appareil. */
  parAppareil(): Map<string, string> {
    const cs = this.circuits();
    const ds = this.diffs();
    const sous = new Map<string, string>();
    ds.forEach((d, i) => circuitsDuDifferentiel(d, cs).forEach((c) => sous.set(c.id, differentielMarks(ds)[i])));
    const ids = new Map(cs.map((c) => [circuitMarks(cs).get(c.id)!, sous.get(c.id) ?? 'coffret']));
    return new Map([...pointMarks(cs)].map(([id, m]) => [id, `${m} ${ids.get(m)}`]));
  }
}
/** Une plaque, un lave-linge, des prises, de la lumière, deux RJ45. */
const t2 = () =>
  new Logement(
    [
      app('prise32', 'Cuisine'),
      app('prise20', 'Salle de bain', { usage: 'LL' }),
      ...plusieurs(5, () => app('prise', 'Cuisine')),
      ...plusieurs(16, () => app('prise')),
      app('rj45'),
      app('rj45', 'Chambre'),
    ],
    [...plusieurs(3, () => lampe()), ...plusieurs(3, () => lampe('Chambre'))],
  );

describe('un plan jamais enregistré', () => {
  it('se numérote dans l’ordre du tableau, et ne garde rien', () => {
    const p = t2().montrer();
    expect(p.reperes).toBeNull();
    expect(Object.values(p.marques())).toEqual(p.circuits().map((_, i) => `C${i + 1}`));
    // Une prise 20 A de plus se range à sa place : rien n'est encore collé.
    p.murs.push(app('prise20', 'Cuisine', { usage: 'LV' }));
    expect(p.marques()['Lave-vaisselle — Cuisine']).toBe('C3');
  });
});

describe('un plan enregistré', () => {
  it('garde exactement les numéros qu’il montrait', () => {
    const p = t2();
    const [avant, appareils] = [p.marques(), p.parAppareil()];
    p.enregistrer();
    expect(p.marques()).toEqual(avant);
    expect(p.parAppareil()).toEqual(appareils);
  });

  it('une prise 20 A ajoutée prend le numéro d’après, et rien d’autre ne bouge', () => {
    const p = t2().enregistrer();
    const [avant, appareils, n] = [p.marques(), p.parAppareil(), p.circuits().length];
    p.murs.unshift(app('prise20', 'Cuisine', { usage: 'LV' }));
    p.montrer();
    const { ['Lave-vaisselle — Cuisine']: neuf, ...reste } = p.marques();
    expect(neuf).toBe(`C${n + 1}`);
    expect(reste).toEqual(avant);
    for (const [id, m] of appareils) expect([id, p.parAppareil().get(id)]).toEqual([id, m]);
  });

  it('un circuit retiré laisse son trou, et ce qui vient après ne le prend pas', () => {
    const p = t2().enregistrer();
    const n = p.circuits().length;
    const { ['Lave-linge — Salle de bain']: parti, ...avant } = p.marques();
    p.murs = p.murs.filter((f) => f.usage !== 'LL');
    p.montrer();
    expect(p.marques()).toEqual(avant);
    p.murs.push(app('prise20', 'Cuisine', { usage: 'LV' }));
    p.montrer();
    expect(Object.values(p.marques())).not.toContain(parti);
    expect(p.marques()['Lave-vaisselle — Cuisine']).toBe(`C${n + 1}`);
    // Le même appareil qui revient (« Annuler ») retrouve le sien.
    const lave = t2().enregistrer();
    const [marques, murs] = [lave.marques(), lave.murs];
    lave.murs = murs.filter((f) => f.usage !== 'LL');
    lave.montrer().murs = murs;
    expect(lave.montrer().marques()).toEqual(marques);
  });

  it('retirer une prise n’en fait pas glisser une autre d’un circuit à l’autre', () => {
    const p = t2().enregistrer();
    const avant = p.parAppareil();
    const dixieme = p.murs.filter((f) => f.kind === 'prise')[5];
    p.murs = p.murs.filter((f) => f !== dixieme);
    p.montrer();
    for (const [id, m] of p.parAppareil()) expect([id, m]).toEqual([id, avant.get(id)]);
    // La place libérée sert à la suivante, sans circuit de plus.
    p.murs.push(app('prise'));
    p.montrer();
    expect(p.circuits()).toHaveLength(Object.keys(p.marques()).length);
    expect(Object.keys(p.marques()).filter((l) => l.startsWith('Prises '))).toHaveLength(3);
  });

  it('« Prises 2 » reste « Prises 2 » quand « Prises 1 » s’en va', () => {
    const p = t2().enregistrer();
    const [un, deux] = p.circuits().filter((c) => /^Prises \d/.test(c.label));
    p.murs = p.murs.filter((f) => !un.fixtureIds.includes(f.id));
    p.montrer();
    expect(p.circuits().find((c) => c.fixtureIds.includes(deux.fixtureIds[0]))!.label).toBe('Prises 2');
  });

  it('un circuit écrit garde son numéro, même rejoint par un ajout plus gros que lui', () => {
    const p = new Logement([app('prise32', 'Cuisine')], plusieurs(8, () => lampe())).enregistrer();
    const collee = p.plafond[0];
    const avant = p.parAppareil().get(collee.id);
    // Quatre points de plus : un circuit neuf, vu seulement à l'écran.
    p.plafond = [...p.plafond, ...plusieurs(4, () => lampe())];
    p.montrer();
    // Il ne reste qu'un point de l'ancien : les nouveaux l'y rejoignent.
    p.plafond = p.plafond.filter((l, i) => i === 0 || i > 7);
    p.montrer();
    expect(p.parAppareil().get(collee.id)).toBe(avant);
  });

  it('un second circuit d’éclairage vidé ne fait pas couper celui qui reste', () => {
    const quatre = (piece: string) => plusieurs(4, () => lampe(piece));
    const p = new Logement([app('prise32', 'Cuisine')], [...quatre('Séjour'), ...quatre('Cuisine'), ...quatre('Chambre')]).enregistrer();
    const avant = p.parAppareil();
    expect(p.circuits().filter((c) => c.nature === 'eclairage')).toHaveLength(2);
    p.plafond = p.plafond.slice(0, 8);
    p.montrer();
    for (const [id, m] of p.parAppareil()) expect([id, m]).toEqual([id, avant.get(id)]);
    // Un seul circuit d'éclairage ne suffit pas : le premier point nouveau en ouvre un second.
    p.plafond = p.plafond.slice(0, 6).concat(lampe('Chambre'));
    p.montrer();
    expect(p.circuits().filter((c) => c.nature === 'eclairage')).toHaveLength(2);
    for (const l of p.plafond.slice(0, 6)) expect(p.parAppareil().get(l.id)).toBe(avant.get(l.id));
  });

  it('un numéro seulement vu à l’écran se redonne ; écrit, jamais', () => {
    const p = t2().enregistrer();
    const n = p.circuits().length;
    const [a, b, c] = ['LV', 'SL', 'FO'].map((usage) => app('prise20', 'Cuisine', { usage }));
    const de = (f: Fixture) => p.parAppareil().get(f.id)!.split(' ')[0];
    p.murs.push(a, b);
    p.montrer();
    expect([de(a), de(b)]).toEqual([`C${n + 1}`, `C${n + 2}`]);
    // Le premier s'en va : le second garde le numéro qu'on vient de lire.
    p.murs = p.murs.filter((f) => f !== a);
    p.montrer();
    expect(de(b)).toBe(`C${n + 2}`);
    p.murs = p.murs.filter((f) => f !== b);
    p.montrer().murs.push(c);
    p.montrer();
    expect(de(c)).toBe(`C${n + 1}`);
    // Enregistré puis retiré : le numéro ne sert plus.
    p.enregistrer().murs = p.murs.filter((f) => f !== c);
    p.montrer().murs.push(a);
    p.montrer();
    expect(de(a)).toBe(`C${n + 2}`);
  });
});

describe('les différentiels', () => {
  const diffs = (p: Logement) => p.diffs().map((d, i) => `${differentielMarks(p.diffs())[i]} ${d.type} ${d.circuits.length}`);

  it('un circuit reste sous le sien ; le nouveau va sous le moins chargé du bon type', () => {
    const p = t2().enregistrer();
    const avant = p.parAppareil();
    p.murs.push(app('prise20', 'Cuisine', { usage: 'FO' }), app('volet'), ...plusieurs(10, () => app('prise', 'Chambre')));
    p.montrer();
    for (const [id, m] of avant) expect([id, p.parAppareil().get(id)]).toEqual([id, m]);
    const four = p.murs.find((f) => f.usage === 'FO')!;
    const [, sous] = p.parAppareil().get(four.id)!.split(' ');
    expect(p.diffs()[differentielMarks(p.diffs()).indexOf(sous)].type).toBe('A');
    const ac = p.diffs().filter((d) => d.type === 'AC').map((d) => d.circuits.length);
    expect(Math.max(...ac) - Math.min(...ac)).toBeLessThanOrEqual(1);
  });

  it('au neuvième circuit, un différentiel de plus prend le numéro d’après', () => {
    const p = t2().enregistrer();
    const n = p.diffs().length;
    const avant = p.parAppareil();
    p.murs.push(...plusieurs(8, () => app('prise20', 'Cuisine')));
    p.montrer();
    expect(differentielMarks(p.diffs())).toEqual([...plusieurs(n, () => '').map((_, i) => `ID${i + 1}`), `ID${n + 1}`]);
    expect(p.diffs()[n]).toMatchObject({ type: 'A', label: 'Différentiel type A 2' });
    for (const d of p.diffs()) expect(d.circuits.length).toBeLessThanOrEqual(8);
    for (const [id, m] of avant) expect([id, p.parAppareil().get(id)]).toEqual([id, m]);
  });

  it('la borne a le sien ; retirée, son numéro reste pris', () => {
    const p = t2().enregistrer();
    const n = p.diffs().length;
    const borne = app('sortieCable', 'Garage', { usage: 'VE' });
    p.murs.push(borne);
    p.enregistrer();
    expect(p.parAppareil().get(borne.id)).toContain(`ID${n + 1}`);
    p.murs = p.murs.filter((f) => f !== borne);
    p.montrer();
    expect(p.diffs()).toHaveLength(n);
    p.murs.push(app('sortieCable', 'Garage', { usage: 'VE' }));
    p.montrer();
    expect(differentielMarks(p.diffs())[n]).toBe(`ID${n + 2}`);
  });

  it('un logement agrandi au-delà de 100 m² gagne un différentiel sans déplacer un circuit', () => {
    const p = t2().enregistrer();
    const [avant, n] = [p.parAppareil(), p.diffs().length];
    p.surface = 120;
    p.montrer();
    expect(p.parAppareil()).toEqual(avant);
    expect(diffs(p)[n]).toBe(`ID${n + 1} AC 0`);
    p.murs.push(app('volet'));
    p.montrer();
    expect(diffs(p)[n]).toBe(`ID${n + 1} AC 1`);
  });
});

describe('cent gestes de suite', () => {
  // Un tirage qui se rejoue : le même plan, les mêmes gestes, à chaque épreuve.
  it.each([1, 2, 3, 4])('tirage %i : aucun appareil ne change de circuit ni de différentiel', (graine) => {
    let x = graine * 7919;
    const de = (n: number) => (x = (x * 48271) % 2147483647) % n;
    const p = t2().enregistrer();
    const collees = new Map(p.parAppareil());
    const donnes = new Map<string, Set<string>>();
    for (let g = 0; g < 100; g++) {
      const piece = ['Séjour', 'Cuisine', 'Chambre'][de(3)];
      const geste = de(6);
      if (geste === 0) p.murs.push(app('prise20', piece, { usage: ['LV', 'FO', 'SL'][de(3)] }));
      else if (geste === 1) p.murs.push(app('prise', piece));
      else if (geste === 2) p.plafond = [...p.plafond, lampe(piece)];
      else if (geste === 3) p.murs.push(app('sortieCable', piece, de(2) ? { usage: 'CH' } : {}));
      else if (geste === 4 && p.murs.length > 0) p.murs = p.murs.filter((_, i) => i !== de(p.murs.length));
      else if (p.plafond.length > 0) p.plafond = p.plafond.filter((_, i) => i !== de(p.plafond.length));
      p.montrer();
      const ici = p.parAppareil();
      for (const [id, m] of ici) if (collees.has(id)) expect([g, id, m]).toEqual([g, id, collees.get(id)]);
      const cs = p.circuits();
      expect(new Set(circuitMarks(cs).values()).size).toBe(cs.length);
      for (const c of cs) if (c.nature === 'eclairage' || /^Prises \d/.test(c.label)) expect(c.points).toBeLessThanOrEqual(c.nature === 'eclairage' ? 8 : 12);
      // Un numéro enregistré n'a jamais désigné que des circuits de même nature.
      if (de(5) === 0) {
        p.enregistrer();
        for (const [id, m] of p.parAppareil()) collees.set(id, m);
        for (const c of p.circuits()) donnes.set(`C${c.numero}`, (donnes.get(`C${c.numero}`) ?? new Set()).add(c.nature));
      }
    }
    for (const natures of donnes.values()) expect(natures.size).toBe(1);
  });
});

describe('le PDF, le tableur et le tableau dessiné disent le même numéro', () => {
  it('avec un trou et un circuit de plus', () => {
    const p = t2().enregistrer();
    p.murs = p.murs.filter((f) => f.usage !== 'LL');
    p.murs.push(app('prise20', 'Cuisine', { usage: 'LV' }));
    p.montrer();
    const circuits = p.circuits();
    const differentials = p.diffs();
    const lv = p.marques()['Lave-vaisselle — Cuisine'];
    const sous = p.parAppareil().get(p.murs[p.murs.length - 1].id)!.split(' ')[1];
    expect(schemaRows(circuits, differentials, p.murs).find((r) => r.mark === lv)).toMatchObject({ label: 'Lave-vaisselle — Cuisine', under: sous });
    const rail = etiquettesDuTableau(tableauDepuisLePlan(circuits, differentials));
    expect([...rail.values()].map((e) => e.repere).filter((r) => /^(C|Q)/.test(r)).sort()).toEqual(
      circuits.filter((c) => c.breaker !== null).map((c) => `C${c.numero}`).sort(),
    );
    expect([...rail.values()].map((e) => e.repere).filter((r) => r.startsWith('ID'))).toEqual(differentielMarks(differentials));
    const liste = { rooms: [], circuits, differentials, board: [], issues: [] };
    const legendes = boardRows(liste).flatMap((r) => r.modules.map((m) => m.legende));
    expect(legendes.some((l) => l.startsWith(`${lv} · Lave-vaisselle — Cuisine`))).toBe(true);
    // Le tableau de tirage aussi : c'est lui qu'on suit pour passer les fils.
    const c = circuits.find((x) => `C${x.numero}` === lv)!;
    const pull = [{ circuitId: c.id, label: c.label, runs: 1, conduit: 20, conduitLength: 9, cableLength: 9, fils: 3, conducteurs: [] }];
    const pdf = Array.from(buildMaterialPdf('Essai', liste, { pull, buy: [] } as never), (o) => String.fromCharCode(o)).join('');
    expect(pdf.split(`(${lv} · Lave-vaisselle`).length - 1).toBe(2);
    const csv = buildMetreCsv('Essai', [], liste);
    expect(csv).toContain(`${lv} · Lave-vaisselle — Cuisine;`);
    expect(csv).toMatch(new RegExp(`${sous} · Différentiel type A 1;A;40;[^\\r]*${lv} Lave-vaisselle`));
  });
});

describe('gardés avec le plan', () => {
  const st = () => useScanStore.getState();
  const marques = () => {
    const s = st();
    const { liste } = listeDuLogement(s.walls, s.rooms, s.fixtures, s.ceiling, s.openings, s.objects, s.reperes);
    return new Map([...pointMarks(liste.circuits)]);
  };
  const four = () => ({ ...st().fixtures.find((f) => f.kind === 'prise20')!, id: `four-${++k}`, usage: 'FO' });
  /** L'exemple, enregistré par une version d'avant : sans repères. */
  const ancien = () => {
    st().ouvrirExemple();
    useScanStore.setState({ dirty: true, scanName: 'Chantier' });
    st().commitCurrent();
    const id = st().currentSaveId!;
    useScanStore.setState({ saves: st().saves.map((s) => (s.id === id ? { ...s, reperes: undefined, updatedAt: 1234 } : s)), reperes: null });
    return id;
  };

  it('un plan d’avant prend ses numéros à l’ouverture, sans se dire modifié', () => {
    const id = ancien();
    const avant = marques();
    st().openSave(id);
    expect(st().dirty).toBe(false);
    expect(st().canUndo).toBe(false);
    expect(marques()).toEqual(avant);
    const garde = st().saves.find((s) => s.id === id)!;
    expect(garde.updatedAt).toBe(1234);
    expect(reperesLus(garde.reperes)).toEqual(st().reperes);
  });

  it('« Annuler » et « Refaire » rendent le circuit et son numéro', () => {
    st().openSave(ancien());
    const [avant, n] = [marques(), st().reperes!.circuits.length];
    const f = four();
    st().poserDAuto([f], []);
    st().retenirLesReperes();
    expect(marques().get(f.id)).toBe(`C${n + 1}`);
    st().undo();
    st().retenirLesReperes();
    expect(marques()).toEqual(avant);
    expect(st().dirty).toBe(false);
    st().redo();
    st().retenirLesReperes();
    expect(marques().get(f.id)).toBe(`C${n + 1}`);
  });

  it('imprimé puis annulé, un numéro ne se redonne pas', () => {
    st().openSave(ancien());
    const n = st().reperes!.circuits.length;
    st().poserDAuto([four()], []);
    st().ecrireLesReperes();
    st().undo();
    const autre = four();
    st().poserDAuto([autre], []);
    expect(marques().get(autre.id)).toBe(`C${n + 2}`);
  });

  it('enregistré, fermé, rouvert : les mêmes numéros, trou compris', () => {
    const id = ancien();
    st().openSave(id);
    st().removeFixture(st().fixtures.find((f) => f.kind === 'prise20')!.id);
    st().poserDAuto([four()], []);
    st().retenirLesReperes();
    const vus = marques();
    st().commitCurrent();
    st().reset();
    expect(st().reperes).toBeNull();
    st().openSave(id);
    expect(marques()).toEqual(vus);
    // La copie est la même installation : mêmes étiquettes.
    st().openSave(st().duplicateSave(id)!);
    expect(marques()).toEqual(vus);
  });

  it('des repères illisibles ne coûtent pas le plan', () => {
    expect(reperesLus({ circuits: 'x' })).toBeNull();
    expect(reperesLus(undefined)).toBeNull();
    const id = ancien();
    useScanStore.setState({ saves: st().saves.map((s) => (s.id === id ? { ...s, reperes: { circuits: 3 } as never } : s)) });
    st().openSave(id);
    expect(st().fixtures.length).toBeGreaterThan(0);
    expect(st().reperes!.circuits.length).toBeGreaterThan(0);
  });

  it('sans repères gardés d’un côté, ceux de l’autre restent', () => {
    expect(rendreLesReperes(null, null)).toBeNull();
    const r: Reperes = { circuits: [], differentiels: [], fixe: { c: 3, d: 1 } };
    expect(rendreLesReperes(null, r)).toBe(r);
    expect(rendreLesReperes(r, { ...r, fixe: { c: 5, d: 1 } })!.fixe).toEqual({ c: 5, d: 1 });
  });
});
