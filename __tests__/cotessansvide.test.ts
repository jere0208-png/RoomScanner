/**
 * « COTES » NE LAISSE NI VIDE NI ALERTE (choix 101, voté).
 *
 * Constat (02/01/2027) : l'entrée du T2 ou du T3 élargie de quinze centimètres,
 * deux de ses voisines se décollaient, « Deux murs se superposent » ; à quarante,
 * un vide où personne n'entre. Il se comble : la voisine qui longe s'allonge, et
 * l'app la nomme. Ici, chaque pièce de chaque logement et de plans de tuiles au
 * hasard (graine), dans les deux sens. `PLANS=10` : dix fois plus de plans.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';
import { estDessine, roomParts } from '../src/geometry/floorplan';
import { rectangleDe } from '../src/geometry/retailler';
import { checkPlan } from '../src/geometry/diagnostics';
import { MODELES_DE_PIECE } from '../src/screens/result/AddRoomSheet';
import { hasard } from '../tools/epreuves/plansReleves';
import { defauts, voirLePlan } from '../tools/epreuves/defautsDuGeste';

const st = () => useScanStore.getState();
const mot = () => useAstuce.getState().courante?.texte ?? '';
const voir = () => voirLePlan(st());
const contenu = () => JSON.stringify([st().walls, st().openings, st().rooms, st().fixtures, st().objects, st().ceiling], (_, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v));
const LOGEMENTS: Record<string, () => void> = {
  exemple: () => st().ouvrirExemple(),
  studio: () => st().ouvrirLogement('studio'),
  t2: () => st().ouvrirLogement('t2'),
  t3: () => st().ouvrirLogement('t3'),
};
const FOIS = Number(process.env.PLANS ?? 1);

/** `vides` : il en reste un, et l'app dit entre qui ; `refus` : rien n'a bougé, et elle dit pourquoi. */
const bilan = { essais: 0, justes: 0, unMot: 0, vides: 0, refus: 0 };
afterEach(() => {
  if (process.env.BILAN) console.log(JSON.stringify(bilan));
  Object.assign(bilan, { essais: 0, justes: 0, unMot: 0, vides: 0, refus: 0 });
});

/** L'écran n'offre « Cotes » qu'à un rectangle. */
const seCotent = () => st().rooms.filter((r) => rectangleDe(st().walls.filter((w) => r.wallIds?.includes(w.id))));
/** « Cotes », comme l'écran : ce que la pièce mesure, plus `dx` et `dz`. Le plan est remis comme il était. */
const coter = (cas: string, id: string, dx: number, dz: number): string[] => {
  const depart = st();
  const part = () => roomParts(st().walls, st().rooms).find((p) => p.roomId === id)!;
  const pts = () => part().surface!.nu ?? part().surface!.pts;
  const taille = (k: 'x' | 'z') => Math.max(...pts().map((p) => p[k])) - Math.min(...pts().map((p) => p[k]));
  const [L, P] = [Math.round((taille('x') + dx) * 100) / 100, Math.round((taille('z') + dz) * 100) / 100];
  if (L < 0.6 || P < 0.6) return [];
  useAstuce.setState({ courante: null, file: [] });
  const [avant, plan] = [voir(), contenu()];
  st().resizeRoom(id, L, P, { auNu: estDessine(part().walls) || !!part().surface!.nu });
  const apres = voir();
  const dit = mot();
  const mal = defauts(avant, apres).filter((x) => !(x.startsWith('un vide') && dit.startsWith('Un vide reste')));
  const vide = dit.startsWith('Un vide reste');
  const moi = depart.rooms.find((r) => r.id === id)!.name;
  bilan.essais++;
  if (contenu() === plan) {
    bilan.refus++;
    if (!dit) mal.push('rien ne bouge, sans un mot');
  } else {
    if (Math.abs(taille('x') - L) > 0.011 || Math.abs(taille('z') - P) > 0.011) mal.push(`${L} × ${P} tapé, ${taille('x').toFixed(2)} × ${taille('z').toFixed(2)} lu`);
    const changees = [...avant.aires].filter(([n, a]) => n !== moi && Math.abs(a - (apres.aires.get(n) ?? 0)) > 0.05).map(([n]) => n);
    if (changees.length > 0 && !/change(nt)? aussi de taille/.test(dit)) mal.push(`${changees.join(', ')} change sans un mot`);
    for (const n of changees) if (!dit.includes(n)) mal.push(`${n} n'est pas nommée`);
    bilan[vide ? 'vides' : changees.length > 0 ? 'unMot' : 'justes']++;
    st().undo();
    if (contenu() !== plan) mal.push('un « Annuler » ne défait pas tout');
  }
  useScanStore.setState(depart);
  return mal.length > 0 ? [`${cas}, ${moi} ${dx} / ${dz} : ${mal.join(' ; ')} « ${dit} »`] : [];
};
const PAS = [[0.15, 0], [0, 0.15], [0.4, 0], [0, 0.4], [1, 0], [0, 1], [-0.15, 0], [0, -0.15], [-0.4, 0], [0, -0.4], [0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]];

it.each(Object.keys(LOGEMENTS))('%s : chaque pièce, treize tailles', (nom) => {
  LOGEMENTS[nom]();
  expect(seCotent().flatMap((r) => PAS.flatMap(([dx, dz]) => coter(nom, r.id, dx, dz)))).toEqual([]);
  // Les toilettes du T3 à 0,66 m : leur porte de 0,73 n'y tient plus, et l'app le dit.
  expect([bilan.vides, bilan.refus]).toEqual([0, nom === 't3' ? 1 : 0]);
});

/** De trois à sept pièces du tiroir ; rend le hasard où il en est. */
const tirer = (graine: number) => {
  const h = hasard(graine * 7919);
  for (let i = 0; i < 9; i++) h();
  st().commencerAuClavier();
  for (let n = 3 + Math.floor(h() * 5); n > 0; n--) {
    const m = MODELES_DE_PIECE[Math.floor(h() * MODELES_DE_PIECE.length)];
    st().poserUnePiece(m.largeur, m.profondeur, m.nom);
  }
  return h;
};
it('quarante plans de tuiles au hasard : chaque pièce, deux tailles au hasard', () => {
  const mal: string[] = [];
  for (let g = 1; g <= 40 * FOIS; g++) {
    const h = tirer(g);
    const cas = `graine ${g} (${st().rooms.map((r) => r.name).join(', ')})`;
    // À deux centimètres près, c'est le choix 88 : voir plus bas.
    const au = () => [Math.round((h() * 1.5 - 0.5) * 100) / 100].map((d) => (Math.abs(d) < 0.03 ? 0.1 : d))[0];
    for (const r of seCotent()) mal.push(...coter(cas, r.id, au(), 0), ...coter(cas, r.id, h() < 0.5 ? 0 : au(), au()));
  }
  expect(mal).toEqual([]);
  // Ni vide laissé, ni taille refusée, sauf une fois sur cent.
  expect((bilan.vides + bilan.refus) / bilan.essais).toBeLessThan(0.01);
}, 120000);

it('rétrécie de deux centimètres, chacune garde ses cotes (choix 88) : ni mot, ni pastille rouge', () => {
  LOGEMENTS.t3();
  const wc = st().rooms.find((r) => r.name === 'WC')!.id;
  const avant = voir();
  useAstuce.setState({ courante: null, file: [] });
  const pts = roomParts(st().walls, st().rooms).find((p) => p.roomId === wc)!.surface!.nu!;
  const taille = (k: 'x' | 'z') => Math.max(...pts.map((p) => p[k])) - Math.min(...pts.map((p) => p[k]));
  st().resizeRoom(wc, taille('x') - 0.02, taille('z'), { auNu: true });
  const apres = voir();
  for (const [n, a] of avant.aires) if (n !== 'WC') expect([n, apres.aires.get(n)]).toEqual([n, expect.closeTo(a, 2)]);
  expect(apres.aires.get('WC')).toBeLessThan(avant.aires.get('WC')! - 0.01);
  expect(mot()).toBe('');
  expect(checkPlan(st().walls, st().rooms, st().openings).filter((i) => i.severity === 'alerte')).toEqual([]);
});
