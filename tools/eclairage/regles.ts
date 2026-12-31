/**
 * LE JUGE, ÉCRIT À PART — ce qui ne se discute pas, vérifié sur le plan rendu,
 * sans une ligne du moteur : s'il se trompe dans ses calculs, le juge ne se
 * trompe pas avec lui. Et deux comptes : les pièces à moins de trois idées, les
 * idées jumelles.
 */
import { empriseDe, modeleDe } from '../../src/geometry/luminaires';
import type { Pt } from '../../src/geometry/floorplan';
import type { MeubleDePiece, PieceAEclairer, PointPropose, PropositionDEclairage } from '../../src/geometry/propositionsLumiere';

const d = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
export function dedans(p: Pt, c: Pt[]): boolean {
  let r = false;
  c.forEach((a, i) => {
    const b = c[(i + 1) % c.length];
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) r = !r;
  });
  return r;
}
const auSegment = (p: Pt, a: Pt, b: Pt) => {
  const L2 = d(a, b) ** 2 || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / L2));
  return d(p, { x: a.x + t * (b.x - a.x), z: a.z + t * (b.z - a.z) });
};
const auMur = (p: Pt, c: Pt[]) => Math.min(...c.map((a, i) => auSegment(p, a, c[(i + 1) % c.length])));
/** Le point vu du meuble : le long de sa largeur, de sa profondeur. */
const vuDe = (m: MeubleDePiece, p: Pt) => {
  const [x, z] = [p.x - m.cx, p.z - m.cz];
  return { u: Math.abs(x * Math.cos(m.yaw) + z * Math.sin(m.yaw)), v: Math.abs(-x * Math.sin(m.yaw) + z * Math.cos(m.yaw)) };
};
/** Le rayon d'une lampe ronde ; une barre se juge à son axe. */
const rond = (q: PointPropose) => (modeleDe(q.luminaire.modele)?.long ? 0.05 : empriseDe(q.luminaire).long / 2);

/** Les fautes d'une proposition, en clair. Vide : rien à dire. */
export function fautesDe(piece: PieceAEclairer, p: PropositionDEclairage): string[] {
  const out = new Set<string>();
  const H = piece.hauteur;
  const meubles = piece.meubles ?? [];
  const plafond = p.points.filter((q) => !q.mur && !q.trace);
  const spots = plafond.filter((q) => q.kind === 'spot');
  for (const q of p.points) {
    const m = modeleDe(q.luminaire.modele);
    if (!m || !m.points.includes(q.kind)) { out.add('luminaire impossible'); continue; }
    const t = q.luminaire.taille;
    if (t !== undefined && (t < m.taille.min - 1e-6 || t > m.taille.max + 1e-6)) out.add('taille impossible');
    if ((piece.usage === 'sdb' || piece.usage === 'exterieur') && !m.humide) out.add('luminaire de pièce sèche');
    if (q.trace) {
      if (q.trace.some((k) => !dedans(k, piece.contour))) out.add('ruban hors de la pièce');
      continue;
    }
    if (q.mur) {
      if (auMur(q.at, piece.contour) > 0.06) out.add('applique décollée du mur');
      if (q.mur.hauteur > H - 0.15) out.add('applique dans le plafond');
      const devant = { x: q.at.x + q.mur.nx * 0.1, z: q.at.z + q.mur.nz * 0.1 };
      if (!dedans(devant, piece.contour)) out.add('applique tournée vers dehors');
      if (piece.ouvertures.some((o) => auSegment(q.at, o.a, o.b) < 0.08)) out.add('applique sur une ouverture');
      if ((piece.zonesHumides ?? []).some((z) => dedans(devant, z.pts))) out.add('applique dans la douche');
      if (meubles.some((x) => { const v = vuDe(x, devant); return x.haut > q.mur!.hauteur && x.bas < q.mur!.hauteur && !/miroir|cadre|rideau/.test(x.category) && v.u < x.width / 2 && v.v < x.depth / 2; })) out.add('applique derrière un meuble');
      if (/^(cuisine|sejour)$/.test(piece.usage) && meubles.some((x) => { const v = vuDe(x, devant); return /^(sink|stove|cooktop|oven|refrigerator)$/.test(x.category) && v.u < x.width / 2 + 0.1 && v.v < x.depth / 2 + 0.1; })) out.add('applique au milieu de la cuisine');
      continue;
    }
    if (!dedans(q.at, piece.contour)) { out.add('hors de la pièce'); continue; }
    if (q.kind === 'dcl' && !m.long && auMur(q.at, piece.contour) < rond(q)) out.add('il touche le mur');
    if (q.kind === 'spot' && auMur(q.at, piece.contour) < 0.19) out.add('spot collé au mur');
    if ((piece.plafond ?? []).some((x) => d(x.at, q.at) < 0.3)) out.add('sur un appareil du plafond');
    if (piece.plafondEn && piece.plafondEn(q.at) < H - 0.1) out.add('dans la pente');
    if (meubles.some((x) => { const v = vuDe(x, q.at); return x.haut > 1.95 && x.bas < 1.6 && x.category === 'storage' && v.u < x.width / 2 && v.v < x.depth / 2; })) out.add('au-dessus d’une armoire');
    if (q.kind === 'spot' && piece.usage === 'chambre') {
      // La tête d'un lit est du côté de son dos.
      for (const x of meubles) if (x.category === 'bed' && auMur({ x: x.cx, z: x.cz }, piece.contour) < x.depth / 2 + 0.15) {
        const [a, b] = [q.at.x - x.cx, q.at.z - x.cz];
        // Un lit tourné à l'envers dans le relevé a quand même sa tête au mur.
        const bout = (k: number) => auMur({ x: x.cx - Math.sin(x.yaw) * k, z: x.cz + Math.cos(x.yaw) * k }, piece.contour);
        const sens = bout(x.depth / 2) < bout(-x.depth / 2) - 0.1 ? -1 : 1;
        const v = sens * (-a * Math.sin(x.yaw) + b * Math.cos(x.yaw));
        if (Math.abs(a * Math.cos(x.yaw) + b * Math.sin(x.yaw)) < x.width / 2 && v > -x.depth / 2 && v < -x.depth / 2 + 0.8) out.add('un spot au-dessus de l’oreiller');
      }
    }
    if (q.kind === 'dcl' && q.luminaire.descente) {
      const bas = H - q.luminaire.descente;
      const sur = meubles.find((x) => { const v = vuDe(x, q.at); return x.haut > 0.3 && x.bas < 1.2 && v.u < x.width / 2 + 0.05 && v.v < x.depth / 2 + 0.05; });
      const chevet = piece.usage === 'chambre' && bas < 1.6 && q.couche === 'tache';
      if (bas < (sur || chevet ? 1.12 : 1.99)) out.add('on y passe la tête');
      for (const x of meubles) {
        if (chevet || x.category !== 'table' || x.haut < 0.6 || x.haut > 1.15 || x.bas > 0.4) continue;
        const v = vuDe(x, q.at);
        if (v.u > x.width / 2 + rond(q) || v.v > x.depth / 2 + rond(q)) continue;
        if (Math.min(v.u, v.v) > 0.06) out.add('suspension à moitié sur une table');
      }
    }
  }
  spots.forEach((a, i) => spots.forEach((b, k) => { if (k > i) { const e = d(a.at, b.at); if (Math.abs(e - 0.2) > 0.02 && e < 0.5) out.add('deux spots se touchent'); } }));
  plafond.forEach((a, i) => plafond.forEach((b, k) => {
    if (k <= i || (a.kind === 'spot' && b.kind === 'spot') || modeleDe(a.luminaire.modele)?.long || modeleDe(b.luminaire.modele)?.long) return;
    const r = (a.kind === 'spot' ? 0.1 : rond(a)) + (b.kind === 'spot' ? 0.1 : rond(b));
    if (d(a.at, b.at) < r + 0.08) out.add('deux lampes l’une dans l’autre');
  }));
  // Dans un rang, les écarts sont égaux, ou un multiple quand une place reste libre.
  const rangs = new Map<number, Pt[]>();
  for (const q of plafond) if (q.rang !== undefined) rangs.set(q.rang, [...(rangs.get(q.rang) ?? []), q.at]);
  const equerre = piece.contour.length === 4 && piece.contour.every((k, i) => {
    const [a, b] = [piece.contour[(i + 3) % 4], piece.contour[(i + 1) % 4]];
    return Math.abs((a.x - k.x) * (b.x - k.x) + (a.z - k.z) * (b.z - k.z)) < 0.02 * d(a, k) * d(b, k);
  });
  if (equerre) for (const r of rangs.values()) {
    if (r.length < 3) continue;
    const e = r.slice(1).map((q, i) => d(q, r[i])).filter((x) => Math.abs(x - 0.2) > 0.02);
    const min = Math.min(...e);
    const paires = e.length < r.length - 1;
    if (!paires && e.some((x) => Math.abs((2 * x) / min - Math.round((2 * x) / min)) > 0.08)) out.add('écarts inégaux dans un rang');
  }
  // Aucun coin oublié : de partout, une lampe à moins de quatre mètres et demi.
  if (piece.usage !== 'exterieur') {
    const [xs, zs] = [piece.contour.map((q) => q.x), piece.contour.map((q) => q.z)];
    for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) {
      const q = { x: Math.min(...xs) + ((Math.max(...xs) - Math.min(...xs)) * i) / 12, z: Math.min(...zs) + ((Math.max(...zs) - Math.min(...zs)) * j) / 12 };
      if (!dedans(q, piece.contour)) continue;
      const loin = Math.min(...p.points.map((x) => (x.trace ? Math.min(...x.trace.map((k, n) => auSegment(q, k, x.trace![(n + 1) % x.trace!.length]))) : d(x.at, q))));
      if (loin > 4.5) out.add('un bout de la pièce sans lampe');
    }
  }
  const aire = Math.abs(piece.contour.reduce((s, a, i) => { const b = piece.contour[(i + 1) % piece.contour.length]; return s + a.x * b.z - b.x * a.z; }, 0)) / 2;
  if (p.points.length > 6 + aire * 1.1) out.add('trop de lampes');
  const mots = p.nom.split(' ').length;
  if (mots < 2 || mots > 7 || p.nom.length > 38) out.add('nom trop long ou trop court');
  if (/€|prix|lux|lumen|kelvin|\bIP\d|volume|norme|DCL|NF C|undefined|NaN/i.test(`${p.nom} ${p.raison}`)) out.add('jargon');
  if (![p.note, p.lux, ...p.points.flatMap((q) => [q.at.x, q.at.z])].every(Number.isFinite)) out.add('nombre impossible');
  return [...out];
}

/** Deux idées qu'on ne distingue pas : autant de lampes, de même sorte, aux mêmes endroits. */
export function jumelles(a: PropositionDEclairage, b: PropositionDEclairage): boolean {
  const sorte = (q: PointPropose) => `${q.kind}${modeleDe(q.luminaire.modele)?.long ? 'l' : ''}${(q.luminaire.descente ?? 0) > 0 ? 's' : ''}`;
  if (a.points.length !== b.points.length || a.points.map(sorte).sort().join() !== b.points.map(sorte).sort().join()) return false;
  return a.points.every((p) => b.points.some((q) => sorte(p) === sorte(q) && d(p.at, q.at) < 0.22));
}
