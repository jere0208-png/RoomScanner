/**
 * LES MURS DE PIERRE — un refend de 45 à 65 cm, relevé de ses deux côtés.
 *
 * `fusionnerMursDoubles` réunit deux faces jusqu'à 45 cm. Au-delà, l'écart est
 * celui d'un placard : rien, dans la forme, ne les distingue. Les deux faces
 * restaient donc deux murs, et la porte percée dedans ne donnait que sur l'une
 * des deux pièces ; à 45 cm juste, la fusion prenait une face et pas l'autre,
 * et une pièce disparaissait (contre-expertise, 31/12/2026).
 *
 * CE QUI LES DISTINGUE : ON A MARCHÉ D'UNE PIÈCE À L'AUTRE. Un scan se fait
 * d'une traite, le logement se tient. Si une porte prise entre les deux faces
 * réunit deux parties du logement que rien d'autre ne réunit, on la traverse :
 * c'est un mur. La porte d'un placard, elle, ne réunit rien que le couloir ne
 * réunisse déjà (sauf si le relevé a manqué l'autre porte de la chambre : à un
 * seul battant, il passe alors pour un mur). Et si une partie de la ligne est déjà un mur à deux faces, le
 * reste de la ligne, à la même épaisseur, l'est aussi : on décide pour tout le
 * refend, pas face par face.
 *
 * LE FILET : la décision ne s'applique que si chaque pièce du plan d'avant se
 * retrouve, à sa taille, et si celle qui s'ajoute n'est pas un recoin.
 */
import {
  AIRE_SANS_PORTE, detectRooms, insidePoly, piecesSansNom, preEquerrage, segLength,
  type BandeDeRefend, type DetectedRoom, type Pt, type WallSeg,
} from './floorplan';

/** En deçà, la fusion ordinaire décide ; un peu moins, pour les lignes à cheval (m). */
const EPAIS_MIN = 0.4;
const FUSION_ORDINAIRE = 0.45;
/** Le plus épais des murs de pierre qu'on relève, au bruit près (m). */
const EPAIS_MAX = 0.65;
/** Une pièce qui s'ajoute n'est pas un recoin (m²). */
const PIECE_RETROUVEE = 2;

/** Une porte plus large qu'un battant est une façade de placard autant qu'un passage (m). */
const UN_BATTANT = 1.05;

interface Plan { walls: WallSeg[]; openings: WallSeg[] }
interface Piece { pts: Pt[]; aire: number; exact: boolean }

const milieu = (o: WallSeg): Pt => ({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 });
const passe = (o: WallSeg) => (o.type === 'door' || o.type === 'opening') && !o.placard && !o.garage;

const piecesDe = (p: Plan, trouvees: DetectedRoom[]): Piece[] =>
  piecesSansNom(p.walls, trouvees.map((r, i) => ({ id: `${i}`, name: '', wallIds: r.wallIds }))).map((r) => ({
    pts: r.surface?.pts ?? [], aire: r.surface?.area ?? 0, exact: !!r.surface?.exact,
  }));

const chez = (p: Pt, pieces: readonly Piece[]) => pieces.findIndex((r) => r.pts.length >= 3 && insidePoly(p, r.pts));

/** Les parties du logement que ses portes réunissent : un numéro par pièce. */
function parties(plan: Plan, pieces: readonly Piece[]): number[] {
  const de = pieces.map((_, i) => i);
  const tete = (i: number): number => (de[i] === i ? i : tete(de[i]));
  for (const o of plan.openings) {
    if (!passe(o)) continue;
    const L = segLength(o) || 1;
    const n = { x: -(o.b.z - o.a.z) / L, z: (o.b.x - o.a.x) / L };
    const m = milieu(o);
    const [i, j] = [0.35, -0.35].map((d) => chez({ x: m.x + n.x * d, z: m.z + n.z * d }, pieces));
    if (i >= 0 && j >= 0) de[tete(i)] = tete(j);
  }
  return de.map((_, i) => tete(i));
}

/** Les lignes de refend dont une porte, ou la part déjà réunie, dit que c'est un mur. */
export function refendsEpais(murs: WallSeg[], plan: Plan): BandeDeRefend[] {
  const tous = preEquerrage(murs).filter((w) => w.type === 'wall');
  const faces = tous.filter((w) => segLength(w) >= 0.6);
  /*
    LE DOUBLAGE ET LA GAINE NE SONT PAS L'ÉPAISSEUR DU MUR. 25 cm de doublage
    devant une cloison de 25 : d'une face à l'autre, 50. Mais au bout du
    doublage un retour rentre vers le mur, et c'est de là qu'il se mesure.
  */
  const avance = (w: WallSeg, versLAutre: Pt, e: number) =>
    [w.a, w.b].some((p) =>
      tous.some((r) =>
        r !== w &&
        ([[r.a, r.b], [r.b, r.a]] as const).some(([pied, loin]) => {
          if (Math.hypot(pied.x - p.x, pied.z - p.z) > 0.1) return false;
          const [dx, dz] = [loin.x - pied.x, loin.z - pied.z];
          const k = dx * versLAutre.x + dz * versLAutre.z;
          return k > 0.08 && k < e - 0.05 && Math.abs(dx * versLAutre.z - dz * versLAutre.x) < 0.08;
        }),
      ),
    );
  let pieces: Piece[] | undefined;
  let groupe: number[] = [];
  const lire = () => {
    if (pieces) return pieces;
    pieces = piecesDe(plan, detectRooms(plan.walls, undefined, plan.openings));
    groupe = parties(plan, pieces);
    return pieces;
  };
  const bandes: (BandeDeRefend & { sur: boolean })[] = [];
  for (let i = 0; i < faces.length; i++) {
    for (let j = 0; j < faces.length; j++) {
      const [w, o] = [faces[i], faces[j]];
      const l = segLength(w);
      if (i === j || l < segLength(o)) continue;
      const u = { x: (w.b.x - w.a.x) / l, z: (w.b.z - w.a.z) / l };
      const t = (p: Pt) => (p.x - w.a.x) * u.x + (p.z - w.a.z) * u.z;
      const brut = (p: Pt) => (p.z - w.a.z) * u.x - (p.x - w.a.x) * u.z;
      const [ca, cb] = [brut(o.a), brut(o.b)];
      const e = Math.abs((ca + cb) / 2);
      if (e < EPAIS_MIN || e > EPAIS_MAX || Math.abs(ca - cb) > 0.08) continue;
      const [t0, t1] = [Math.max(0, Math.min(t(o.a), t(o.b))), Math.min(l, Math.max(t(o.a), t(o.b)))];
      if (t1 - t0 < 0.6) continue;
      const s = Math.sign(ca + cb);
      const n = { x: -u.z * s, z: u.x * s };
      if (avance(w, n, e) || avance(o, { x: -n.x, z: -n.z }, e)) continue;
      const au = (k: number, d: number): Pt => ({ x: w.a.x + u.x * k + n.x * d, z: w.a.z + u.z * k + n.z * d });
      // Une pièce entre les deux : un placard relevé, un couloir étroit.
      const entre = (k: number) => {
        const dedans = chez(au(k, e / 2), lire());
        return dedans >= 0 && dedans !== chez(au(k, -0.25), lire()) && dedans !== chez(au(k, e + 0.25), lire());
      };
      if ([0.25, 0.5, 0.75].some((k) => entre(t0 + (t1 - t0) * k))) continue;
      const sur = plan.openings.some((p) => {
        if (!passe(p) || (p.type === 'door' && segLength(p) > UN_BATTANT)) return false;
        const m = milieu(p);
        const lat = brut(m) * s;
        if (lat < -0.15 || lat > e + 0.15 || t(m) < t0 || t(m) > t1) return false;
        if (Math.abs((p.b.x - p.a.x) * u.x + (p.b.z - p.a.z) * u.z) < 0.9 * segLength(p)) return false;
        const [x, y] = [chez(au(t(m), -0.2), lire()), chez(au(t(m), e + 0.2), lire())];
        return x < 0 || y < 0 ? x !== y : groupe[x] !== groupe[y];
      });
      bandes.push({ o: { ...w.a }, u, n, e, sur });
    }
  }
  if (bandes.length === 0) return [];
  // À la même ligne et à la même épaisseur : le même refend.
  const pareil = (p: BandeDeRefend, q: BandeDeRefend) => {
    if (Math.abs(p.u.x * q.u.x + p.u.z * q.u.z) < 0.99) return false;
    const c = (d: number) => (q.o.x + q.n.x * d - p.o.x) * p.n.x + (q.o.z + q.n.z * d - p.o.z) * p.n.z;
    const [bas, haut] = [c(0), c(q.e)].sort((x, y) => x - y);
    return Math.abs(bas) < 0.08 && Math.abs(haut - p.e) < 0.08;
  };
  const tenues = bandes.filter((b) => {
    if (b.sur) return true;
    if (bandes.some((x) => x.sur && pareil(x, b))) return true;
    // À cheval sur le seuil : la fusion ordinaire en a déjà fait un mur sur une part, et pas sur l'autre.
    return b.e > FUSION_ORDINAIRE - 0.03 && bandes.some((x) => x.e <= FUSION_ORDINAIRE && pareil(x, b)) && bandes.some((x) => x.e > FUSION_ORDINAIRE && pareil(x, b));
  });
  return tenues.filter((b, k) => !tenues.slice(0, k).some((x) => pareil(x, b))).map(({ o, u, n, e }) => ({ o, u, n, e }));
}

/** Le plan d'après garde-t-il chaque pièce du plan d'avant, sans en inventer ? */
export function gardeLesPieces(avant: Plan, apres: Plan): boolean {
  const [a, b] = [avant, apres].map((p) => piecesDe(p, detectRooms(p.walls, undefined, p.openings)));
  if (b.length < a.length || b.some((q) => !q.exact)) return false;
  // Une porte passe d'une face à l'axe, jamais plus loin le long du mur.
  const glisse = avant.openings.some((o) => {
    const x = apres.openings.find((q) => q.id === o.id);
    if (!x) return true;
    const [m, k, l] = [milieu(o), milieu(x), segLength(o) || 1];
    return Math.abs((k.x - m.x) * (o.b.x - o.a.x) + (k.z - m.z) * (o.b.z - o.a.z)) / l > 0.15;
  });
  if (glisse) return false;
  const pris = new Set<number>();
  for (const p of a) {
    // Celle qui la recouvre le plus, comptée sur une grille : le même sol, à 3 % près.
    if (!p.exact) continue;
    const xs = p.pts.map((q) => q.x);
    const zs = p.pts.map((q) => q.z);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const voix = b.map(() => 0);
    let dedans = 0;
    for (let i = 1; i < 12; i++) {
      for (let j = 1; j < 12; j++) {
        const q = { x: x0 + ((x1 - x0) * i) / 12, z: z0 + ((z1 - z0) * j) / 12 };
        if (!insidePoly(q, p.pts)) continue;
        dedans++;
        const k = chez(q, b);
        if (k >= 0) voix[k]++;
      }
    }
    const k = voix.indexOf(Math.max(...voix));
    if (dedans === 0 || voix[k] < 0.85 * dedans || pris.has(k)) return false;
    if (Math.abs(b[k].aire - p.aire) > Math.max(0.25, 0.03 * p.aire)) return false;
    pris.add(k);
  }
  return b.every((q, k) => pris.has(k) || q.aire >= Math.max(PIECE_RETROUVEE, AIRE_SANS_PORTE));
}
