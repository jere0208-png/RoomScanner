/**
 * UNE PIÈCE AJOUTÉE AU BORD DU LOGEMENT PROLONGE SA FAÇADE.
 *
 * Constat (01/01/2027) : elle y laissait une marche de 3 à 7 cm. Le trait d'un
 * mur relevé est sa face, celui d'un mur dessiné son axe ; posés l'un au bout de
 * l'autre, leurs faces de dehors se manquaient d'une demi-épaisseur. Et l'aimant
 * poussait parfois la pièce jusque sur la porte d'entrée, à demi murée.
 *
 * Mesuré sur le noir du plan, celui qu'on voit. `TABLEAU=1` : toutes les graines.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { MODELES_DE_PIECE } from '../src/screens/result/AddRoomSheet';
import { faceEntiere, longueurCotee, niveauDe, roomParts, segLength, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { pocheDesMurs } from '../src/geometry/poche';
import { estNoir } from '../tools/epreuves/noirDesMurs';
import { PRETS, RELEVES } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
const TOUT = !!process.env.TABLEAU;
const ici = <T extends object>(l: readonly T[]): T[] => l.filter((x) => niveauDe(x as never) === st().niveauCourant);
const noir = () => pocheDesMurs(ici(st().walls), ici(st().openings), ici(st().rooms) as never).contours;
/** Les marches du noir : des bords de 3 à 12 cm, trop courts pour être un mur. En dessous, trois dixièmes de millimètre sur la feuille. */
const droits = (c: Pt[]) =>
  c.filter((p, i) => {
    const [a, b] = [c[(i - 1 + c.length) % c.length], c[(i + 1) % c.length]];
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return Math.abs((p.x - a.x) * (b.z - a.z) - (p.z - a.z) * (b.x - a.x)) / l > 4e-3;
  });
const marches = (contours: Pt[][]) =>
  contours.map(droits).flatMap((c) => c.map((a, i) => ({ a, b: c[(i + 1) % c.length] })).filter(({ a, b }) => Math.hypot(a.x - b.x, a.z - b.z) > 0.03 && Math.hypot(a.x - b.x, a.z - b.z) < 0.12));
const pres = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z) < 0.03;

const departs: [string, () => void][] = [
  ...Object.entries(PRETS).map(([nom, f]) => [nom, f] as [string, () => void]),
  ...Object.entries(RELEVES).flatMap(([nom, f]) =>
    (TOUT ? [1, 2, 3, 4, 5, 6] : [1, 2]).flatMap((g) => (TOUT ? [-3, -0.4, 0, 0.4, 3] : [-0.4, 0.4]).map((d) => [`${nom}, graine ${g}, tourné de ${d}°`, () => f(g, d)] as [string, () => void])),
  ),
];
const compte: Record<string, Record<string, number>> = {};
afterAll(() => { if (TOUT) console.log(compte); });

it.each(departs)('%s : ni marche en façade, ni porte mordue, ni cote ou mur changé', (nom, ouvrir) => {
  ouvrir();
  const s = st();
  const garde = { walls: s.walls, openings: s.openings, rooms: s.rooms, fixtures: s.fixtures, photos: s.photos, objects: s.objects };
  const avant = marches(noir());
  /** D'une façade à l'autre, dans les deux sens : ce que la pièce devrait mesurer pour s'aligner des deux côtés. */
  const parts0 = roomParts(ici(s.walls), ici(s.rooms) as never);
  const longueurs = parts0.flatMap((p) => p.walls.flatMap((w) => [longueurCotee(ici(s.walls), w, [p]), faceEntiere(w, p) ?? 0]));
  const sols = new Map(roomParts(ici(s.walls), ici(s.rooms) as never).map((p) => [p.roomId, p.surface?.area ?? 0]));
  const mal: string[] = [];
  const k = (compte[nom.split(',')[0]] ??= { essais: 0, marches: 0, baies: 0, cotes: 0, murs: 0 });
  for (const m of MODELES_DE_PIECE) {
    useScanStore.setState(garde);
    const id = st().poserUnePiece(m.largeur, m.profondeur, m.nom)!;
    k.essais++;
    const dessin = noir();
    for (const e of marches(dessin)) {
      if (avant.some((v) => [v.a, v.b].some((p) => pres(p, e.a) || pres(p, e.b)))) continue;
      // Le tableau d'une baie n'est pas une marche.
      if (ici(st().openings).some((o) => [o.a, o.b].some((p) => [e.a, e.b].some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 0.27 && Math.abs(((q.x - p.x) * (o.b.x - o.a.x) + (q.z - p.z) * (o.b.z - o.a.z)) / segLength(o)) < 0.005)))) continue;
      // La pièce n'a pas la longueur du mur à quelques centimètres près : alignée d'un côté, elle garde sa cote.
      const ecart = Math.hypot(e.a.x - e.b.x, e.a.z - e.b.z);
      if (longueurs.some((l) => [m.largeur, m.profondeur].some((c) => Math.abs(Math.abs(l - c) - ecart) < 0.03))) continue;
      k.marches++;
      mal.push(`${m.nom} : une marche de ${(100 * Math.hypot(e.a.x - e.b.x, e.a.z - e.b.z)).toFixed(1)} cm en (${e.a.x.toFixed(2)} ; ${e.a.z.toFixed(2)})`);
    }
    // Le vide d'une baie reste vide, d'un tableau à l'autre et sur toute l'épaisseur de la façade.
    for (const o of ici(st().openings)) {
      const l = segLength(o);
      const u = { x: (o.b.x - o.a.x) / l, z: (o.b.z - o.a.z) / l };
      const bouche = [0.03, 0.25, 0.5, 0.75, l / l - 0.03].some((t) => [-0.2, -0.1, 0, 0.1, 0.2].some((e) => {
        const p = { x: o.a.x + u.x * l * t - u.z * e, z: o.a.z + u.z * l * t + u.x * e };
        return estNoir(p, dessin);
      }));
      if (bouche) { k.baies++; mal.push(`${m.nom} : ${o.type} ${o.id} mordue`); }
    }
    const parts = roomParts(ici(st().walls), ici(st().rooms) as never);
    const nu = parts.find((p) => p.roomId === id)?.surface;
    if (!nu || Math.abs(nu.area - m.largeur * m.profondeur) > 0.012 * (m.largeur + m.profondeur)) { k.cotes++; mal.push(`${m.nom} : ${nu?.area.toFixed(2)} m² au lieu de ${(m.largeur * m.profondeur).toFixed(2)}`); }
    // Aucun mur d'avant n'a bougé : la même droite, et chaque pièce son sol.
    for (const w of garde.walls) {
      const l = segLength(w);
      const loin = (p: Pt) => Math.abs(((p.x - w.a.x) * (w.b.z - w.a.z) - (p.z - w.a.z) * (w.b.x - w.a.x)) / l);
      for (const v of st().walls as WallSeg[]) if (v.id.split('#')[0] === w.id.split('#')[0] && v.id === w.id && Math.max(loin(v.a), loin(v.b)) > 1e-6) { k.murs++; mal.push(`${m.nom} : ${w.id} a bougé`); }
    }
    for (const [r, aire] of sols) if (Math.abs((parts.find((p) => p.roomId === r)?.surface?.area ?? 0) - aire) > 0.02) { k.murs++; mal.push(`${m.nom} : le sol de ${r} a changé`); }
  }
  expect(mal).toEqual([]);
});
