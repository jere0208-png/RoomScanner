/**
 * UNE PORTE DANS UN DOUBLAGE.
 *
 * Un doublage arrêté laisse 7 à 20 cm de vide entre sa face et la cloison. Une
 * porte posée dessus faisait de ce vide une « pièce » : le plan se passait alors
 * du décroché, et la cloison entière glissait de 10 à 22 cm (`releveSoude`).
 *
 * Personne n'ouvre une porte sur un vide de 15 cm : elle traverse les deux.
 * Là où elle est, doublage, vide et cloison ne font qu'UN MUR ÉPAIS, à sa vraie
 * épaisseur ; la porte est dedans et relie les deux pièces.
 */
import { detectRooms, segLength, splitAtJunctions, type Pt, type WallSeg } from './floorplan';

/** Plus de fond que cela, ce peut être un placard peu profond : on n'y touche pas (m). */
const FOND_MAX = 0.2;
/** Ce que le vide doit avoir de plus que sa porte (m). Une gaine technique de 60 × 20 a une porte de sa largeur. */
const PLUS_LONG = 0.5;
const PRES = 0.05;

interface Releve { walls: WallSeg[]; openings: WallSeg[] }

function percerUn(murs: WallSeg[], baies: WallSeg[]): Releve | null {
  const portes = baies.filter((o) => o.type !== 'window');
  if (portes.length === 0) return null;
  const parId = new Map(murs.map((w) => [w.id, w]));
  for (const f of detectRooms(murs, 0.05, portes)) {
    const bords = f.wallIds.flatMap((id) => parId.get(id) ?? []);
    const long = bords.reduce((m, w) => (segLength(w) > segLength(m) ? w : m), bords[0]);
    const L = long ? segLength(long) : 0;
    if (L < PRES) continue;
    const u = { x: (long.b.x - long.a.x) / L, z: (long.b.z - long.a.z) / L };
    const t = (p: Pt) => (p.x - long.a.x) * u.x + (p.z - long.a.z) * u.z;
    const d = (p: Pt) => (p.z - long.a.z) * u.x - (p.x - long.a.x) * u.z;
    const en = (p: Pt, a: number): Pt => ({ x: p.x - u.z * (a - d(p)), z: p.z + u.x * (a - d(p)) });
    const [ts, ds] = [f.outline.map(t), f.outline.map(d)];
    const [t0, t1] = [Math.min(...ts), Math.max(...ts)];
    const rives = [Math.min(...ds), Math.max(...ds)];
    // Une bande : tout son contour est sur l'une ou l'autre de ses deux rives.
    if (rives[1] - rives[0] < PRES || ds.some((x) => Math.min(x - rives[0], rives[1] - x) > PRES)) continue;
    const surLaRive = (w: WallSeg, k: number) => Math.abs(d(w.a) - rives[k]) < PRES && Math.abs(d(w.b) - rives[k]) < PRES;
    const cotes = [0, 1].map((k) => bords.filter((w) => surLaRive(w, k)));
    if (cotes.some((c) => c.length === 0)) continue;
    const demi = cotes.map((c) => Math.max(...c.map((w) => (w.deuxFaces ? (w.epaisseur ?? 0) / 2 : 0))));
    if (rives[1] - rives[0] - demi[0] - demi[1] > FOND_MAX) continue;

    const dansLaBande = (o: WallSeg) => {
      const m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
      return Math.abs(d(o.a) - d(o.b)) < 0.2 * segLength(o) && t(m) > t0 && t(m) < t1 && d(m) > rives[0] - 0.1 && d(m) < rives[1] + 0.1;
    };
    const siennes = portes.filter(dansLaBande);
    if (siennes.length === 0 || t1 - t0 < Math.max(...siennes.map(segLength)) + PLUS_LONG) continue;

    /*
      LAQUELLE EST LA CLOISON ? Celle qui continue au-delà du vide. Si aucune ne
      continue, le doublage est du côté où l'on a vu la porte ; si les deux
      continuent, ce n'est pas un doublage arrêté.
    */
    const continue_ = (k: number) => murs.some((w) => !bords.includes(w) && surLaRive(w, k)
      && [t(w.a), t(w.b)].some((x) => Math.min(Math.abs(x - t0), Math.abs(x - t1)) < PRES));
    const suite = [continue_(0), continue_(1)];
    if (suite[0] && suite[1]) continue;
    const ou = siennes.reduce((s, o) => s + (d(o.a) + d(o.b)) / 2, 0) / siennes.length;
    const fond = suite[0] ? 0 : suite[1] ? 1 : ou - rives[0] < rives[1] - ou ? 1 : 0;
    const [face, cloison] = [cotes[1 - fond], cotes[fond]];

    // Le mur épais : d'une face vue à l'autre, sur son axe.
    const [bas, haut] = [rives[0] - demi[0], rives[1] + demi[1]];
    const axe = (bas + haut) / 2;
    const noeuds = [
      ...face.flatMap((w) => [w.a, w.b]),
      // Une cloison de la voisine qui bute là suit le mur ; aux deux bouts, la cloison reste où elle est.
      ...cloison.flatMap((w) => [w.a, w.b]).filter((p) => t(p) > t0 + PRES && t(p) < t1 - PRES),
    ];
    const place = (p: Pt) => (noeuds.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 0.02) ? en(p, axe) : p);
    const walls = murs
      .filter((w) => !cloison.includes(w))
      .map((w) => ({ ...w, a: place(w.a), b: place(w.b), ...(face.includes(w) ? { epaisseur: haut - bas, deuxFaces: true } : {}) }));
    return {
      walls: splitAtJunctions(walls),
      openings: baies.map((o) => (dansLaBande(o) ? { ...o, a: en(o.a, axe), b: en(o.b, axe) } : o)),
    };
  }
  return null;
}

/** Les murs soudés et leurs baies, chaque doublage percé d'une porte devenu un mur épais. Les mêmes listes s'il n'y en a pas. */
export function percerLesDoublages(murs: WallSeg[], baies: WallSeg[]): Releve {
  let r: Releve = { walls: murs, openings: baies };
  for (let tour = 0; tour < 8; tour++) {
    const suivant = percerUn(r.walls, r.openings);
    if (!suivant) break;
    r = suivant;
  }
  return r;
}
