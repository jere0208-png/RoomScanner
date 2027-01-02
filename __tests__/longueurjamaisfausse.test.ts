/**
 * UNE LONGUEUR TAPÉE NE COUPE JAMAIS DEUX PIÈCES L'UNE DE L'AUTRE.
 *
 * Constat (02/01/2027) : T3, mur nord du séjour, 5,33 → 5,73. La chambre 2
 * partait quarante centimètres plus loin, l'entrée restait : un vide entre les
 * deux, et la porte donnait dessus, sans un mot. À 5,53, « Deux murs se
 * superposent ». On regardait la taille des pièces, jamais ce qui les relie.
 *
 * Ici, chaque mur de chaque logement et de plans de tuiles tirés au hasard (ils
 * se rejouent : graine), de −0,50 à +1 m. Rien n'est demandé au code qu'on
 * essaie : les portes se sondent des deux côtés, les vides se cherchent en
 * balayant le plan. `PLANS=10` : dix fois plus de plans.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';
import { longueurCotee, pointOnSeg, roomParts, segLength } from '../src/geometry/floorplan';
import { MODELES_DE_PIECE } from '../src/screens/result/AddRoomSheet';
import { hasard } from '../tools/epreuves/plansReleves';
import { defauts, voirLePlan } from '../tools/epreuves/defautsDuGeste';

const st = () => useScanStore.getState();
const mot = () => useAstuce.getState().courante?.texte ?? '';
const LOGEMENTS: Record<string, () => void> = {
  exemple: () => st().ouvrirExemple(),
  studio: () => st().ouvrirLogement('studio'),
  t2: () => st().ouvrirLogement('t2'),
  t3: () => st().ouvrirLogement('t3'),
};
const FOIS = Number(process.env.PLANS ?? 1);
const voir = () => voirLePlan(st());
const contenu = () => JSON.stringify([st().walls, st().openings, st().rooms, st().fixtures, st().objects, st().ceiling], (_, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v));

/** `poussees` : une pièce au moins part d'un bloc ; `avecUneAutre` : et une autre, qui longe, change de taille ; `cedent` : l'ancienne règle, aucune ne part. */
const bilan = { essais: 0, poussees: 0, avecUneAutre: 0, cedent: 0, seules: 0, refus: 0 };
/** Tape la longueur, et rend ce qui cloche. Le plan est remis comme il était. */
const taper = (cas: string, id: string, d: number): string[] => {
  const depart = st();
  useAstuce.setState({ courante: null, file: [] });
  const w = st().walls.find((x) => x.id === id)!;
  const nom = cas.startsWith('graine') ? `mur ${st().walls.indexOf(w)}` : w.id;
  const lue = () => longueurCotee(st().walls, st().walls.find((x) => x.id === id)!, roomParts(st().walls, st().rooms));
  const voulue = Math.round((lue() + d) * 100) / 100;
  if (voulue < 0.6) return [];
  const [avant, plan] = [voir(), contenu()];
  st().setWallLength(w.id, voulue, { auNu: false });
  const apres = voir();
  const mal = defauts(avant, apres);
  const partent = [...avant.ou].some(([n, p]) => Math.abs((avant.aires.get(n) ?? 0) - (apres.aires.get(n) ?? 0)) < 0.01 && Math.abs(p - (apres.ou.get(n) ?? 0)) > 0.01);
  bilan.essais++;
  if (contenu() === plan) {
    bilan.refus++;
    if (!mot()) mal.push('rien ne bouge, sans un mot');
  } else {
    // Tapée, elle est tenue ; ou l'app dit pourquoi elle ne l'est pas.
    const lu = st().walls.some((x) => x.id === id) ? lue() : NaN;
    if (!(Math.abs(lu - voulue) < 0.011) && !/en tout/.test(mot())) mal.push(`${voulue.toFixed(2)} tapé, ${lu.toFixed(2)} lu`);
    const unMot = /change(nt)? aussi de taille/.test(mot());
    bilan[partent ? (unMot ? 'avecUneAutre' : 'poussees') : unMot ? 'cedent' : 'seules']++;
    st().undo();
    if (contenu() !== plan) mal.push('un « Annuler » ne défait pas tout');
  }
  useScanStore.setState(depart);
  return mal.length > 0 ? [`${cas}, ${nom} ${voulue.toFixed(2)} (${d > 0 ? '+' : ''}${d.toFixed(2)}) : ${mal.join(' ; ')} « ${mot()} »`] : [];
};
const ids = () => st().walls.filter((w) => w.nature !== 'gardecorps' && st().rooms.some((r) => r.wallIds?.includes(w.id))).map((w) => w.id);
const dire = () => {
  if (process.env.BILAN) console.log(JSON.stringify(bilan));
  Object.assign(bilan, { essais: 0, poussees: 0, avecUneAutre: 0, cedent: 0, seules: 0, refus: 0 });
};
afterEach(dire);

it.each(Object.keys(LOGEMENTS))('%s : chaque mur, de −0,50 à +1 m', (nom) => {
  LOGEMENTS[nom]();
  expect(ids().flatMap((id) => [-0.5, -0.3, 0.05, 0.2, 0.4, 0.6, 1].flatMap((d) => taper(nom, id, d)))).toEqual([]);
});

/** De trois à six pièces du tiroir ; rend le hasard où il en est. */
const tirer = (graine: number) => {
  const h = hasard(graine * 7919);
  for (let i = 0; i < 9; i++) h();
  st().commencerAuClavier();
  for (let n = 3 + Math.floor(h() * 4); n > 0; n--) {
    const m = MODELES_DE_PIECE[Math.floor(h() * MODELES_DE_PIECE.length)];
    st().poserUnePiece(m.largeur, m.profondeur, m.nom);
  }
  return h;
};

it('trente-deux plans de tuiles au hasard : chaque mur, une longueur au hasard', () => {
  const mal: string[] = [];
  for (let g = 1; g <= 32 * FOIS; g++) {
    const h = tirer(g);
    const cas = `graine ${g} (${st().rooms.map((r) => r.name).join(', ')})`;
    for (const id of ids()) mal.push(...taper(cas, id, Math.round((h() * 1.5 - 0.5) * 100) / 100 || 0.1));
  }
  expect(mal).toEqual([]);
}, 120000);

it('sept tuiles, chaque mur : 1,33 tapé au petit mur du séjour le laissait à 0,93, et le placard grandissait', () => {
  const mal = [['Séjour', 'Cuisine', 'Chambre', 'Salle de bains', 'WC', 'Balcon', 'Placard'], ['Séjour', 'WC', 'Chambre', 'Placard', 'Salle de bains', 'Cuisine'], ['Entrée', 'Séjour', 'WC', 'Chambre', 'Chambre', 'Placard']].flatMap((noms) => {
    st().commencerAuClavier();
    for (const nom of noms) {
      const m = MODELES_DE_PIECE.find((x) => x.nom === nom)!;
      st().poserUnePiece(m.largeur, m.profondeur, m.nom);
    }
    return ids().flatMap((id) => [-0.4, -0.2, 0.4, 0.7].flatMap((d) => taper(noms.join(', '), id, d)));
  });
  expect(mal).toEqual([]);
});

// Le reste (vides, alertes, treize tailles) : voir `cotessansvide`.
it('« Cotes » d’une pièce ne délie aucune porte : les toilettes du T3 élargies de quarante centimètres', () => {
  const mal: string[] = [];
  for (const nom of Object.keys(LOGEMENTS)) {
    LOGEMENTS[nom]();
    for (const r of st().rooms) for (const [dx, dz] of [[0.4, 0], [0, 0.4], [0.15, 0], [0, 0.15], [-0.3, 0], [0, -0.3]]) {
      const depart = st();
      const pts = roomParts(st().walls, st().rooms).find((p) => p.roomId === r.id)!.surface!.pts;
      const taille = (k: 'x' | 'z') => Math.max(...pts.map((p) => p[k])) - Math.min(...pts.map((p) => p[k]));
      if (taille('x') + dx < 0.6 || taille('z') + dz < 0.6) continue;
      const avant = voir();
      st().resizeRoom(r.id, taille('x') + dx, taille('z') + dz);
      const dits = defauts(avant, voir()).filter((x) => x.startsWith('porte '));
      if (dits.length > 0) mal.push(`${nom}, ${r.name} ${dx} / ${dz} : ${dits.join(' ; ')}`);
      useScanStore.setState(depart);
    }
  }
  expect(mal).toEqual([]);
});

it('0,76 m pour un mur qui porte une porte de 0,83 : rien ne bouge, et l’app dit pourquoi', () => {
  tirer(2);
  const plan = contenu();
  const porteurs = st().openings.filter((o) => o.type === 'door' && segLength(o) > 0.76).flatMap((o) => st().walls.filter((w) => [o.a, o.b].every((p) => pointOnSeg(p, w.a, w.b).dist < 0.01)));
  const refuses = porteurs.filter((w) => {
    const depart = st();
    useAstuce.setState({ courante: null, file: [] });
    st().setWallLength(w.id, 0.76, { auNu: false });
    if (contenu() === plan) return true;
    useScanStore.setState(depart);
    return false;
  });
  expect(refuses.length).toBeGreaterThan(0);
  useAstuce.setState({ courante: null, file: [] });
  st().setWallLength(refuses[0].id, 0.76, { auNu: false });
  expect(contenu()).toBe(plan);
  expect(mot()).toBe('Longueur inchangée : 0,76\u00A0m, c’est moins que l’ouverture de ce mur.');
  // Et « Annuler » défait le geste d'avant, pas un essai raté.
  const pieces = st().rooms.length;
  st().undo();
  expect(st().rooms).toHaveLength(pieces - 1);
});
