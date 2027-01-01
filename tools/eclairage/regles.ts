/**
 * LE JUGE, ÉCRIT À PART — ce qui ne se discute pas, vérifié sur le plan rendu,
 * sans une ligne du moteur : s'il se trompe dans ses calculs, le juge ne se
 * trompe pas avec lui. Et deux comptes : les pièces à moins de trois idées, les
 * idées jumelles.
 */
import { axeDeLaPiece } from '../../src/geometry/eclairagePiece';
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
      if (bas < (sur || chevet ? 1.12 : 2.08)) out.add('on y passe la tête');
      // D'une porte à l'autre, on marche : rien n'y pend, sauf bien haut.
      const portes = piece.ouvertures.filter((o) => o.type === 'door' || o.type === 'opening').map((o) => ({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }));
      if (!sur && !chevet && bas < 2.3 && portes.some((a, i) => portes.some((b, k) => {
        if (k <= i) return false;
        const L2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1;
        const t = Math.max(0, Math.min(1, ((q.at.x - a.x) * (b.x - a.x) + (q.at.z - a.z) * (b.z - a.z)) / L2));
        return d(q.at, { x: a.x + t * (b.x - a.x), z: a.z + t * (b.z - a.z) }) < rond(q) + 0.35;
      }))) out.add('une suspension sur le passage');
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
  // Le pas de chaque rang : là où des places restent libres, un voisin dit quel est le vrai.
  const pasDesRangs = [...rangs.values()].filter((r) => r.length > 2).map((r) => Math.min(...r.slice(1).map((q, i) => d(q, r[i])).filter((x) => Math.abs(x - 0.2) > 0.02)));
  if (equerre) for (const r of rangs.values()) {
    if (r.length < 3) continue;
    const e = r.slice(1).map((q, i) => d(q, r[i])).filter((x) => Math.abs(x - 0.2) > 0.02);
    const min = Math.min(...e);
    const paires = e.length < r.length - 1;
    const auPas = (pas: number) => e.every((x) => Math.abs(x / pas - Math.round(x / pas)) <= 0.04);
    if (!paires && !auPas(min / 2) && !pasDesRangs.some((pas) => pas < min - 0.05 && auPas(pas))) out.add('écarts inégaux dans un rang');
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
  if (mots < 2 || mots > 7 || p.nom.length > 42) out.add('nom trop long ou trop court');
  if (/€|prix|lux|lumen|kelvin|\bIP\d|volume|norme|DCL|NF C|undefined|NaN/i.test(`${p.nom} ${p.raison}`)) out.add('jargon');
  if (![p.note, p.lux, ...p.points.flatMap((q) => [q.at.x, q.at.z])].every(Number.isFinite)) out.add('nombre impossible');
  return [...out];
}

/** LES PLATEAUX d'une pièce : les deux plus grandes tables où l'on mange, et l'îlot. */
export function lesPlateaux(piece: PieceAEclairer): { m: MeubleDePiece; quoi: 'table' | 'îlot' }[] {
  if (/^(chambre|sdb|wc|exterieur)$/.test(piece.usage)) return [];
  const ms = [...(piece.meubles ?? [])].sort((a, b) => b.width * b.depth - a.width * a.depth);
  const haut = (m: MeubleDePiece) => m.haut >= 0.65 && m.haut <= 1.15 && Math.min(m.width, m.depth) >= 0.6 && Math.max(m.width, m.depth) >= 0.8;
  const tables = ms.filter((m) => m.category === 'table' && haut(m) && !/basse|bout|console|bureau|coiffeuse/i.test(m.modele ?? '')).slice(0, 2);
  const ilot = piece.usage === 'cuisine' || piece.cuisineOuverte ? ms.find((m) => /^ilot/i.test(m.modele ?? '')) : undefined;
  return [...tables.map((m) => ({ m, quoi: 'table' as const })), ...(ilot ? [{ m: ilot, quoi: 'îlot' as const }] : [])];
}
/** Ce meuble a-t-il SA lampe, à portée ? Celle du milieu de la pièce, à deux mètres du sol, n'est pas celle de la table. */
export const pendAuDessus = (m: MeubleDePiece, ps: PointPropose[], hauteur: number) => ps.some((q) => { const v = vuDe(m, q.at); return q.kind === 'dcl' && !q.mur && (q.luminaire.descente ?? 0) > 0 && hauteur - q.luminaire.descente! < m.haut + 1.05 && v.u < m.width / 2 && v.v < m.depth / 2; });

/** Rien ne peut pendre au-dessus de ce plateau : un ventilateur à moins d'1,50 m, ou un appareil au-dessus. */
const plafondPris = (piece: PieceAEclairer, m: MeubleDePiece) =>
  (piece.plafond ?? []).some((o) => d(o.at, { x: m.cx, z: m.cz }) < (o.kind === 'ventilateur' ? 1.75 : 0.75));
/** LE PLATEAU A SA LAMPE : une qui pend ; et là où rien ne peut pendre, des spots posés pour lui, au-dessus de lui. */
export const estServi = (piece: PieceAEclairer, m: MeubleDePiece, ps: PointPropose[]) =>
  pendAuDessus(m, ps, piece.hauteur) ||
  (plafondPris(piece, m) && ps.some((q) => { const v = vuDe(m, q.at); return q.kind === 'spot' && q.couche === 'tache' && !q.mur && v.u < m.width / 2 && v.v < m.depth / 2; }));

/** Combien de plateaux ont leur lampe. Une table et un îlot l'un dans l'autre comptent pour un : la lampe de l'une pend sur l'autre par hasard. */
export function combienServis(piece: PieceAEclairer, ps: PointPropose[]): number {
  const plateaux = lesPlateaux(piece);
  const mele = (a: MeubleDePiece, b: MeubleDePiece) => Array.from({ length: 49 }, (_, i) => {
    const [u, v] = [((i % 7) / 6 - 0.5) * a.width, (Math.floor(i / 7) / 6 - 0.5) * a.depth];
    const k = vuDe(b, { x: a.cx + u * Math.cos(a.yaw) - v * Math.sin(a.yaw), z: a.cz + u * Math.sin(a.yaw) + v * Math.cos(a.yaw) });
    return k.u < b.width / 2 && k.v < b.depth / 2;
  }).some(Boolean);
  const lots = plateaux.reduce<(typeof plateaux)[]>((out, x) => {
    const ami = out.find((lot) => lot.some((y) => mele(x.m, y.m) || mele(y.m, x.m)));
    if (ami) ami.push(x); else out.push([x]);
    return out;
  }, []);
  return lots.filter((lot) => lot.some((x) => estServi(piece, x.m, ps))).length;
}

/**
 * LES FAUTES DU CHOIX ENTIER : ce que la conseillée oublie, ce que les mots
 * promettent sans le poser. Venues d'un contre-expert : l'auteur du moteur
 * n'avait pas pensé à les regarder.
 */
export function fautesDuChoix(piece: PieceAEclairer, ps: PropositionDEclairage[]): string[] {
  const out = new Set<string>();
  const plateaux = lesPlateaux(piece);
  const servis = (p: PropositionDEclairage) => combienServis(piece, p.points);
  const tete = ps[0];
  if (tete && !tete.complete) for (const q of ps) {
    if (servis(q) > servis(tete) && q.note >= Math.max(...ps.map((x) => x.note)) - 9 && q.points.length <= tete.points.length + 4) out.add(`la conseillée oublie un plateau (${tete.nom} ${tete.note} ; ${q.nom} ${q.note})`);
  }
  for (const p of ps) {
    if (p.complete) continue;
    const allumes = (quoi: string) => plateaux.filter((x) => x.quoi === quoi && estServi(piece, x.m, p.points)).length;
    if (/repas|\btable\b/i.test(p.nom) && !allumes('table')) out.add(`le nom promet une lampe sur la table : ${p.nom}`);
    if (/deux tables/i.test(p.nom) && allumes('table') < 2) out.add(`le nom promet deux tables : ${p.nom}`);
    if (/îlot/i.test(p.nom) && !allumes('îlot')) out.add(`le nom promet une lampe sur l’îlot : ${p.nom}`);
    if (/l’autre table/.test(p.raison) && !/la table/.test(p.raison)) out.add(`« l’autre table » sans la première : ${p.raison}`);
    // « Un spot tous les 1,64 m » : cela se mesure.
    const dit = /un spot tous les (\d+(?:,\d+)?) (m|cm)/i.exec(p.raison);
    if (dit) {
      const pas = parseFloat(dit[1].replace(',', '.')) / (dit[2] === 'cm' ? 100 : 1);
      const rangs = new Map<number, Pt[]>();
      for (const q of p.points) if (q.rang !== undefined) rangs.set(q.rang, [...(rangs.get(q.rang) ?? []), q.at]);
      if ([...rangs.values()].some((r) => r.slice(1).some((q, i) => Math.abs(d(q, r[i]) - pas) > 0.12))) out.add(`l’écart annoncé est faux : ${p.nom}, ${p.raison}`);
    }
    // Des plafonniers de deux tailles dans la même pièce ont l'air d'une erreur.
    const t = p.points.filter((q) => q.kind === 'dcl' && !q.luminaire.descente && !modeleDe(q.luminaire.modele)?.long).map((q) => q.luminaire.taille ?? 0);
    if (t.length > 1 && Math.max(...t) > Math.min(...t) * 1.15) out.add(`des plafonniers dépareillés : ${p.nom}`);
  }
  return [...out];
}

/** DEUX POINTS PRESQUE ALIGNÉS, de 3 à 17 cm : l'œil les voit de travers. Se compte, ne se refuse pas encore. */
export function pairesPresqueAlignees(piece: PieceAEclairer, p: PropositionDEclairage): [PointPropose, PointPropose][] {
  // Une pièce ronde ou hachée : ses spots suivent la forme, pas une ligne.
  if (piece.contour.length > 8) return [];
  // L'axe de la pièce, pas celui du logement : dans une pièce de biais, c'est lui que l'œil suit.
  const axe = axeDeLaPiece(piece.contour, piece.trame);
  const [c, s] = [Math.cos(axe), Math.sin(axe)];
  const pts = p.points.filter((q) => !q.mur && !q.trace).map((q) => ({ x: q.at.x * c + q.at.z * s, z: -q.at.x * s + q.at.z * c, q }));
  return pts.flatMap((a, i) => pts.slice(i + 1).filter((b) => (a.q.rang === undefined || a.q.rang !== b.q.rang) && ([['x', 'z'], ['z', 'x']] as const).some(([u, w]) => {
    const [e, o] = [Math.abs(a[u] - b[u]), Math.abs(a[w] - b[w])];
    // L'œil compare deux VOISINES : une autre lampe entre les deux, il ne le voit plus.
    return e > 0.03 && e < 0.17 && o > 0.4 && o < 3.2 && !pts.some((m) => m !== a && m !== b && Math.abs(m[u] - (a[u] + b[u]) / 2) < 0.25 && (m[w] - a[w]) * (m[w] - b[w]) < 0);
  })).map((b): [PointPropose, PointPropose] => [a.q, b.q]));
}
export const presqueAlignes = (piece: PieceAEclairer, p: PropositionDEclairage): boolean => pairesPresqueAlignees(piece, p).length > 0;

/** Deux idées qu'on ne distingue pas : autant de lampes, de même sorte, aux mêmes endroits. */
export function jumelles(a: PropositionDEclairage, b: PropositionDEclairage): boolean {
  const sorte = (q: PointPropose) => `${q.kind}${modeleDe(q.luminaire.modele)?.long ? 'l' : ''}${(q.luminaire.descente ?? 0) > 0 ? 's' : ''}`;
  if (a.points.length !== b.points.length || a.points.map(sorte).sort().join() !== b.points.map(sorte).sort().join()) return false;
  return a.points.every((p) => b.points.some((q) => sorte(p) === sorte(q) && d(p.at, q.at) < 0.22));
}
