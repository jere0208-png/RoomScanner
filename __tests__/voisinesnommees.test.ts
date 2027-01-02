/**
 * TOUTE PIÈCE QUI CHANGE DE TAILLE EST NOMMÉE, sauf celle qu'on règle.
 *
 * Séjour, chambre, salle de bains et cuisine posés au tiroir : 4,00 tapé au mur
 * de cinq mètres du séjour rognait la chambre de 10,20 à 7,20 m² sans un mot, et
 * 2,50 la laissait à 0,90 m de large. L'app dit qui change, par tous les
 * chemins ; et si une pièce devenait trop étroite pour servir, c'est le mur
 * de l'autre côté qui avance, quand il le peut.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';
import { longueurCotee, roomParts, segLength, type Pt } from '../src/geometry/floorplan';
import { rectangleDe } from '../src/geometry/retailler';
import { voisineQuiCede } from '../src/store/libelleDuGeste';
import { MODELES_DE_PIECE } from '../src/screens/result/AddRoomSheet';
import { hasard } from '../tools/epreuves/plansReleves';
import { defauts, voirLePlan } from '../tools/epreuves/defautsDuGeste';

const st = () => useScanStore.getState();
const mot = () => useAstuce.getState().courante?.texte ?? '';
const contenu = () => JSON.stringify([st().walls, st().openings, st().rooms, st().fixtures, st().objects, st().ceiling], (_, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v));
const poser = (...noms: string[]) => {
  st().commencerAuClavier();
  for (const n of noms) {
    const m = MODELES_DE_PIECE.find((x) => x.nom === n)!;
    st().poserUnePiece(m.largeur, m.profondeur, m.nom);
  }
};
const LOGEMENTS: Record<string, () => void> = {
  'quatre tuiles': () => poser('Séjour', 'Chambre', 'Salle de bains', 'Cuisine'),
  'sept tuiles': () => poser('Séjour', 'Cuisine', 'Chambre', 'Salle de bains', 'WC', 'Balcon', 'Placard'),
  exemple: () => st().ouvrirExemple(),
  studio: () => st().ouvrirLogement('studio'),
  t2: () => st().ouvrirLogement('t2'),
  t3: () => st().ouvrirLogement('t3'),
};
/** Chaque pièce : sa surface, et son côté le plus court (les plans d'ici sont d'aplomb). */
const pieces = () =>
  new Map(roomParts(st().walls, st().rooms).map((p) => {
    const pts: Pt[] = p.surface?.nu ?? p.surface?.pts ?? [];
    const e = (k: 'x' | 'z') => Math.max(...pts.map((q) => q[k])) - Math.min(...pts.map((q) => q[k]));
    return [p.roomId, { nom: st().rooms.find((r) => r.id === p.roomId)!.name, aire: p.surface?.area ?? 0, court: Math.min(e('x'), e('z')) }] as const;
  }));
/** En dessous, la pièce ne sert plus : un lit, un plan de travail, un passage n'y tiennent plus. */
const ETROIT: [RegExp, number][] = [[/chambre|ch\.|séjour|salon|bureau/i, 1.8], [/cuisine/i, 1.5], [/bain|eau|sdb/i, 1.1], [/entrée|couloir|dégagement|wc|toilettes/i, 0.8]];
const mini = (nom: string) => ETROIT.find(([re]) => re.test(nom))?.[1] ?? 0;

const bilan = { essais: 0, nommees: 0, etroites: 0, refus: 0 };
afterEach(() => {
  if (process.env.BILAN) console.log(JSON.stringify(bilan));
  Object.assign(bilan, { essais: 0, nommees: 0, etroites: 0, refus: 0 });
});
/** `reglees` : celles qu'on règle ; une cloison en a deux, et l'une des deux seulement peut changer sans être nommée. */
const essayer = (cas: string, reglees: string[], geste: () => void): string[] => {
  const depart = st();
  useAstuce.setState({ courante: null, file: [] });
  const [avant, vu, plan] = [pieces(), voirLePlan(depart), contenu()];
  geste();
  const [apres, dit] = [pieces(), mot()];
  const mal = defauts(vu, voirLePlan(st())).filter((x) => !(x.startsWith('un vide') && /Un vide reste/.test(dit)) && !(x.startsWith('porte ') && /Plus la place de la porte/.test(dit)))
    // Faute de mieux (`ceQuiSeDefait`) : celle qui donnait dehors a pu glisser devant une voisine ; elle mène encore quelque part.
    .filter((x) => !(/^porte [^→]*dehors/.test(x) && /Un vide reste/.test(dit)));
  bilan.essais++;
  if (contenu() === plan) {
    bilan.refus++;
    if (!dit) mal.push('rien ne bouge, sans un mot');
  } else {
    const change = [...avant].filter(([id, a]) => Math.abs(a.aire - (apres.get(id)?.aire ?? 0)) > 0.06).map(([id, a]) => ({ id, ...a }));
    const tues = change.filter((c) => !dit.includes(c.nom));
    const libre = reglees.length > 0 && tues.filter((c) => reglees.includes(c.id)).length <= 1;
    const mals = tues.filter((c) => !libre || !reglees.includes(c.id));
    if (mals.length > 0) mal.push(`${mals.map((c) => c.nom).join(', ')} change sans être nommée`);
    for (const nom of (dit.match(/(?:^|\. )([^.]*) change(?:nt)? aussi de taille/)?.[1] ?? '').split(/, | et /)) {
      if (nom && !change.some((c) => c.nom === nom) && !/^\d/.test(nom) && ![...avant].some(([id, a]) => a.nom === nom && Math.abs(a.aire - (apres.get(id)?.aire ?? 0)) > 0.01)) mal.push(`${nom} nommée, et n'a pas changé`);
    }
    if (/aussi de taille/.test(dit)) bilan.nommees++;
    const etroites = [...avant].filter(([id, a]) => !reglees.includes(id) && a.court >= mini(a.nom) && (apres.get(id)?.court ?? 9) < mini(a.nom) - 0.005).map(([id, a]) => `${a.nom} ${apres.get(id)?.court.toFixed(2)}`);
    bilan.etroites += etroites.length;
    if (process.env.BILAN && etroites.length > 0) console.log(`ETROIT ${cas} : ${etroites.join()} « ${dit} »`);
    st().undo();
    if (contenu() !== plan) mal.push('un « Annuler » ne défait pas tout');
  }
  useScanStore.setState(depart);
  return mal.length > 0 ? [`${cas} : ${mal.join(' ; ')} « ${dit} »`] : [];
};
const lue = (id: string) => longueurCotee(st().walls, st().walls.find((w) => w.id === id)!, roomParts(st().walls, st().rooms));
const taper = (cas: string, id: string, L: number) =>
  essayer(`${cas}, ${id} ${lue(id).toFixed(2)} → ${L.toFixed(2)}`, st().rooms.filter((r) => r.wallIds?.includes(id)).map((r) => r.id), () => st().setWallLength(id, L, { auNu: false }));
const coter = (cas: string, id: string, L: number, P: number) =>
  essayer(`${cas}, ${st().rooms.find((r) => r.id === id)!.name} à ${L.toFixed(2)} × ${P.toFixed(2)}`, [id], () => st().resizeRoom(id, L, P, { auNu: true }));
const taille = (id: string) => {
  const p = roomParts(st().walls, st().rooms).find((x) => x.roomId === id)!.surface!;
  const pts = p.nu ?? p.pts;
  return (['x', 'z'] as const).map((k) => Math.max(...pts.map((q) => q[k])) - Math.min(...pts.map((q) => q[k])));
};
const seCotent = () => st().rooms.filter((r) => rectangleDe(st().walls.filter((w) => r.wallIds?.includes(w.id))));
const murs = () => st().walls.filter((w) => w.nature !== 'gardecorps' && st().rooms.some((r) => r.wallIds?.includes(w.id))).map((w) => w.id);
const arrondi = (v: number) => Math.round(v * 100) / 100;

it.each(Object.keys(LOGEMENTS))('%s : chaque mur et chaque pièce, du quart de moins au quart de plus', (nom) => {
  LOGEMENTS[nom]();
  const mal: string[] = [];
  for (const id of murs()) for (const k of [0.55, 1.2]) if (lue(id) * k > 0.6) mal.push(...taper(nom, id, arrondi(lue(id) * k)));
  for (const { id } of seCotent()) for (const k of [0.6, 1.2]) {
    const [L, P] = taille(id);
    mal.push(...coter(nom, id, arrondi(L * k), arrondi(P)), ...coter(nom, id, arrondi(L), arrondi(P * k)));
  }
  expect(mal).toEqual([]);
}, 120000);

it('vingt plans au hasard : six murs et trois pièces chacun', () => {
  const mal: string[] = [];
  for (let g = 1; g <= 20; g++) {
    const h = hasard(g * 104729);
    for (let i = 0; i < 9; i++) h();
    const noms = Array.from({ length: 4 + Math.floor(h() * 4) }, () => MODELES_DE_PIECE[Math.floor(h() * MODELES_DE_PIECE.length)].nom);
    poser(...noms);
    const cas = `graine ${g} (${noms.join(', ')})`;
    const k = () => [0.55, 0.7, 0.85, 1.15, 1.3][Math.floor(h() * 5)];
    for (let i = 0; i < 6; i++) {
      const id = murs()[Math.floor(h() * murs().length)];
      const L = arrondi(lue(id) * k());
      if (L > 0.6) mal.push(...taper(cas, id, L));
    }
    for (let i = 0; i < 3; i++) {
      const r = seCotent()[Math.floor(h() * seCotent().length)];
      const [L, P] = taille(r.id);
      mal.push(...(h() < 0.5 ? coter(cas, r.id, arrondi(Math.max(0.7, L * k())), arrondi(P)) : coter(cas, r.id, arrondi(L), arrondi(Math.max(0.7, P * k())))));
    }
  }
  expect(mal).toEqual([]);
}, 60000);

describe('les quatre tuiles du signalement', () => {
  const id = (n: string) => st().rooms.find((r) => r.name === n)!.id;
  /** Le mur du séjour que personne ne partage, en long ou en travers, sur toute sa longueur. */
  const facade = (k: 'x' | 'z') => {
    const r = st().rooms.find((x) => x.name === 'Séjour')!;
    return st().walls.filter((w) => r.wallIds!.includes(w.id) && Math.abs(w.a[k] - w.b[k]) > 1).sort((a, b) => segLength(b) - segLength(a))[0].id;
  };
  beforeEach(() => {
    LOGEMENTS['quatre tuiles']();
    useAstuce.setState({ courante: null, file: [] });
  });

  it('5,00 → 4,00 : la chambre passe de 10,20 à 7,20 m², et l’app le dit', () => {
    st().setWallLength(facade('x'), 4, { auNu: false });
    expect(taille(id('Séjour'))[0]).toBeCloseTo(4, 2);
    expect(taille(id('Chambre'))[0]).toBeCloseTo(2.4, 2);
    // La porte de la salle de bains entrait de deux centimètres dans la cloison : elle se décale.
    expect(mot()).toBe('Porte décalée. Chambre change aussi de taille.');
  });

  it('5,00 → 2,50 : la chambre garde sa largeur, c’est l’autre mur du séjour qui avance', () => {
    st().setWallLength(facade('x'), 2.5, { auNu: false });
    expect(taille(id('Séjour'))[0]).toBeCloseTo(2.5, 2);
    expect(taille(id('Chambre')).map((v) => v.toFixed(2))).toEqual(['3.40', '3.00']);
    // Sa fenêtre et une porte entraient dans le mur qui avance.
    expect(mot()).toBe('Ouvertures décalées.');
  });
});

it('la phrase nomme chacune, et compte au-delà de trois', () => {
  expect(voisineQuiCede(['Chambre'])).toBe('Chambre change aussi de taille.');
  expect(voisineQuiCede(['Chambre', 'WC'])).toBe('Chambre et WC changent aussi de taille.');
  expect(voisineQuiCede(['Chambre', 'WC', 'Entrée'])).toBe('Chambre, WC et Entrée changent aussi de taille.');
});
