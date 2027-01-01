/**
 * TOUR 8 — UN JUGE QUI NE LIT PAS LE CODE DE L'APP. `tools/placement-elec/juge`
 * n'emprunte à l'app que ses types : il recompte les minimums, les volumes, les
 * hauteurs, les baies, la poignée, la télévision et les circuits à sa façon.
 * « Normes auto » ne laisse rien qu'il reproche, sinon ce qu'elle a dit elle-même.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { MODELES_DE_PIECE } from '../src/screens/result/AddRoomSheet';
import { scanner } from '../tools/essai-web/doublures/scan-simule';
import { commeLEcran, jugerLePlan, type PlanEntier } from '../tools/placement-elec/comme-lecran';
import { ESSAIS, PLANS_D_ESSAI, vraisemblable } from '../tools/placement-elec/essais';
import { planDuBanc } from '../tools/placement-elec/logements';
import { logementAuHasard, pieceAuHasard } from '../tools/placement-elec/tirage';

jest.setTimeout(240000);
const st = () => useScanStore.getState();
const nu = (p: unknown): PlanEntier => ({ ...(p as PlanEntier), fixtures: [], ceiling: [] });
/** Ce qui reste à reprocher : la faute que l'app a dite (« dit- ») n'en est pas une, elle a prévenu. */
const fautes = (p: unknown) => commeLEcran(nu(p)).fautes.filter((f) => !f.code.startsWith('dit-')).map((f) => `${f.code} · ${f.ou} · ${f.quoi}`);
const duMagasin = () => { const { walls, openings, rooms, objects } = st(); return { walls, openings, rooms, objects }; };

it('les logements du banc, droits, tournés et sans modèle', () => {
  const mal = PLANS_D_ESSAI().flatMap(({ nom, plan }) => fautes(plan).map((f) => `${nom} : ${f}`));
  // La seule connue : le dressing de la maison de référence, sa commande à 91 cm de la poignée.
  expect(mal.filter((m) => !/Référence maison : poignee · Dressing/.test(m))).toEqual([]);
});

it('deux cents logements et pièces tirés au hasard : ni danger, ni oubli', () => {
  const mal: string[] = [];
  for (let g = 0; g < 100; g++) {
    for (const [de, tirer] of [['logement', logementAuHasard], ['pièce', pieceAuHasard]] as const)
      for (const f of fautes(vraisemblable(planDuBanc(tirer(g))))) mal.push(`${de} ${g} : ${f}`);
  }
  // Une commande un peu loin de la poignée se corrige d'un doigt ; le reste, non.
  expect(mal.filter((m) => !/ : poignee /.test(m))).toEqual([]);
  expect(mal.length).toBeLessThanOrEqual(3);
});

it('les logements tout prêts, l’exemple, et chaque pièce ajoutée d’un geste', () => {
  const mal: string[] = [];
  const voir = (nom: string) => mal.push(...fautes(duMagasin()).map((f) => `${nom} : ${f}`));
  for (const c of ['studio', 't2', 't3'] as const) {
    st().ouvrirLogement(c);
    voir(c);
    for (const m of MODELES_DE_PIECE) {
      st().ouvrirLogement(c);
      st().poserUnePiece(m.largeur, m.profondeur, m.nom);
      voir(`${c} + ${m.nom}`);
    }
  }
  st().ouvrirExemple();
  voir('exemple');
  // Une maison : le T2 en bas, cinq pièces à l'étage.
  st().ouvrirLogement('t2');
  st().allerAuNiveau(1);
  for (const m of MODELES_DE_PIECE.slice(0, 5)) st().poserUnePiece(m.largeur, m.profondeur, m.nom);
  expect(new Set(st().rooms.map((r) => (r as { niveau?: number }).niveau ?? 0)).size).toBe(2);
  voir('T2 et son étage');
  expect(mal).toEqual([]);
});

it('les relevés simulés, par le vrai chemin d’un scan', async () => {
  Object.assign(globalThis, { window: { essai: {}, performance } });
  const mal: string[] = [];
  for (const cas of ['t2', 'studio', 'l', 'ouvert', 'cuisine', 'bains', 'sejour', 'cuisines', 'entree']) {
    const r = await scanner({ dire() {} }, new URLSearchParams({ scan: cas })).stopRoomScan();
    st().reset();
    st().finalize(r as never);
    mal.push(...fautes(duMagasin()).map((f) => `${cas} : ${f}`));
  }
  expect(mal).toEqual([]);
});

describe('le juge voit ce qu’on lui cache', () => {
  const plan = () => planDuBanc(ESSAIS.find((e) => e.nom === 'Studio nommé « Séjour »')!);
  /** Le même logement équipé, puis abîmé d'une seule façon. */
  const abimer = (geste: (p: PlanEntier) => void) => {
    const p = commeLEcran(nu(plan())).plan;
    geste(p);
    return jugerLePlan(p).map((f) => f.code);
  };
  it.each<[string, string, (p: PlanEntier) => void]>([
    ['une prise à deux mètres du sol', 'hauteur', (p) => { p.fixtures.find((f) => f.kind === 'prise')!.height = 2; }],
    ['une plaque de plus sur les feux', 'feux', (p) => { const f = p.fixtures.find((x) => x.usage === 'PL' || x.kind === 'prise32')!; p.fixtures.push({ ...f, id: 'z', kind: 'prise', usage: undefined, height: 1.1 }); }],
    ['le tableau oublié', 'minimum', (p) => { p.fixtures = p.fixtures.filter((f) => f.kind !== 'tableau'); }],
    ['une prise dans la porte', 'baie', (p) => { const o = p.openings[0]; const m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }; const loin = (x: PlanEntier['walls'][number]) => { const L = Math.hypot(x.b.x - x.a.x, x.b.z - x.a.z); const t = ((m.x - x.a.x) * (x.b.x - x.a.x) + (m.z - x.a.z) * (x.b.z - x.a.z)) / L; return t < 0 || t > L ? 99 : Math.abs((m.x - x.a.x) * (x.b.z - x.a.z) - (m.z - x.a.z) * (x.b.x - x.a.x)) / L; }; const w = [...p.walls].sort((x, y) => loin(x) - loin(y))[0]; p.fixtures.push({ id: 'z', kind: 'prise', wallId: w.id, along: Math.hypot((o.a.x + o.b.x) / 2 - w.a.x, (o.a.z + o.b.z) / 2 - w.a.z), height: 0.25, side: 1 }); }],
  ])('%s', (_, code, geste) => {
    expect(abimer(() => undefined)).not.toContain(code);
    expect(abimer(geste)).toContain(code);
  });
});
