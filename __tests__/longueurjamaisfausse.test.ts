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
import { insidePoly, longueurCotee, pointOnSeg, roomParts, segLength, type Pt } from '../src/geometry/floorplan';
import { checkPlan } from '../src/geometry/diagnostics';
import { MODELES_DE_PIECE } from '../src/screens/result/AddRoomSheet';
import { hasard } from '../tools/epreuves/plansReleves';
import { superposes } from '../tools/epreuves/superposes';

const st = () => useScanStore.getState();
const mot = () => useAstuce.getState().courante?.texte ?? '';
const LOGEMENTS: Record<string, () => void> = {
  exemple: () => st().ouvrirExemple(),
  studio: () => st().ouvrirLogement('studio'),
  t2: () => st().ouvrirLogement('t2'),
  t3: () => st().ouvrirLogement('t3'),
};
const FOIS = Number(process.env.PLANS ?? 1);
const contenu = () => JSON.stringify([st().walls, st().openings, st().rooms, st().fixtures, st().objects, st().ceiling], (_, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v));

/** Ce qu'on voit du plan : où donne chaque porte, qui touche qui, les vides, les alertes. */
const voir = () => {
  const { walls, rooms, openings } = st();
  const parts = roomParts(walls, rooms);
  const sols = parts.map((p) => ({ nom: rooms.find((r) => r.id === p.roomId)?.name ?? p.roomId, id: p.roomId, pts: p.surface?.pts ?? [], aire: p.surface?.area ?? 0 }));
  const ou = (p: Pt) => sols.find((s) => s.pts.length > 2 && insidePoly(p, s.pts))?.nom ?? 'dehors';
  const portes = new Map(
    openings.filter((o) => o.type !== 'window').map((o) => {
      const l = segLength(o) || 1;
      const n = { x: -(o.b.z - o.a.z) / l, z: (o.b.x - o.a.x) / l };
      const sonde = (t: number, k: number) => ou({ x: o.a.x + (o.b.x - o.a.x) * t + n.x * k, z: o.a.z + (o.b.z - o.a.z) * t + n.z * k });
      return [o.id, [0.1, 0.5, 0.9].map((t) => [sonde(t, 0.2), sonde(t, -0.2)].sort().join(' / ')).filter((x, i, l2) => l2.indexOf(x) === i).join(' puis ')] as const;
    }),
  );
  const longs = new Set(walls.filter((w) => segLength(w) > 0.02).map((w) => w.id));
  const touchent = new Set(
    rooms.flatMap((r, i) => rooms.slice(i + 1).filter((q) => r.wallIds?.some((w) => q.wallIds?.includes(w) && longs.has(w))).map((q) => [r.name, q.name].sort().join(' et '))),
  );
  /** Ce qui sépare deux pièces, en balayant tous les dix centimètres dans les deux sens : le plus large, pour chaque paire. */
  const vides = new Map<string, number>();
  for (const [k, o] of [['x', 'z'], ['z', 'x']] as const) {
    const tous = sols.flatMap((s) => s.pts.map((p) => p[o]));
    for (let v = Math.min(...tous) + 0.0513; v < Math.max(...tous); v += 0.1) {
      const bouts = sols.flatMap((s) => {
        const c = s.pts.flatMap((p, i) => {
          const q = s.pts[(i + 1) % s.pts.length];
          return p[o] < v !== q[o] < v ? [p[k] + ((q[k] - p[k]) * (v - p[o])) / (q[o] - p[o])] : [];
        }).sort((a, b) => a - b);
        return c.flatMap((x, i) => (i % 2 === 0 ? [{ nom: s.nom, de: x, a: c[i + 1] }] : []));
      }).sort((a, b) => a.de - b.de);
      let la = bouts[0];
      for (const x of bouts.slice(1)) {
        const cle = [la.nom, x.nom].sort().join(' et ');
        vides.set(cle, Math.max(vides.get(cle) ?? 0, x.de - la.a));
        if (x.a > la.a) la = x;
      }
    }
  }
  const alertes = checkPlan(walls, rooms, openings).filter((i) => i.severity === 'alerte' || i.remettre).map((i) => i.message);
  const perdues = openings.filter((o) => [o.a, o.b].some((p) => Math.min(...walls.map((w) => pointOnSeg(p, w.a, w.b).dist)) > 0.02)).map((o) => o.id);
  return { portes, touchent, vides, alertes: [...alertes, ...superposes(walls)], perdues, aires: new Map(sols.map((s) => [s.nom, s.aire])), ou: new Map(sols.map((s) => [s.nom, Math.min(...s.pts.map((p) => p.x + p.z))])) };
};

/** Ce que ce geste a défait. */
const defauts = (avant: ReturnType<typeof voir>, apres: ReturnType<typeof voir>): string[] => {
  const mal: string[] = [];
  for (const [o, l] of avant.portes) if (apres.portes.get(o) !== l) mal.push(`porte ${l} → ${apres.portes.get(o)}`);
  // Une cour ou un décroché de façade (plus de 35 cm déjà là) peut s'élargir ; une fente ne naît pas.
  for (const [p, v] of apres.vides) if (v > (avant.vides.get(p) ?? 0) + 0.02 && (avant.vides.get(p) ?? 0) < 0.35 && (v < 1.2 || avant.touchent.has(p))) mal.push(`un vide de ${(v * 100).toFixed(0)} cm entre ${p}`);
  for (const a of apres.alertes) if (!avant.alertes.includes(a)) mal.push(a);
  for (const o of apres.perdues) if (!avant.perdues.includes(o)) mal.push(`${o} hors des murs`);
  return mal;
};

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
    const unMot = /change(nt)? de taille/.test(mot());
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

// Un vide sans porte y reste permis : il se voit et se comble au doigt (voir `geometry/retailler`).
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
  tirer(37);
  useAstuce.setState({ courante: null, file: [] });
  const plan = contenu();
  // Par sa porte, entre les deux séjours, plus par son rang : il change dès qu'une tuile se pose autrement.
  const porte = st().openings.filter((o) => o.type === 'door')[2];
  const sonMur = st().walls.find((w) => pointOnSeg(porte.a, w.a, w.b).dist < 0.02 && pointOnSeg(porte.b, w.a, w.b).dist < 0.02)!;
  expect(segLength(porte)).toBeCloseTo(0.83, 2);
  st().setWallLength(sonMur.id, 0.76, { auNu: false });
  expect(contenu()).toBe(plan);
  expect(mot()).toBe('Longueur inchangée : 0,76\u00A0m, c’est moins que l’ouverture de ce mur.');
  // Et « Annuler » défait le geste d'avant, pas un essai raté.
  const pieces = st().rooms.length;
  st().undo();
  expect(st().rooms).toHaveLength(pieces - 1);
});
