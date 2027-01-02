/**
 * LES ENDROITS RESTÉS OUVERTS, ET CE QUI LES FERME.
 *
 * Le trait orange de la page de fin de scan (`manquants.ts`) disparaissait à
 * « Continuer avec ce plan » : la pièce n'avait ni nom ni surface, et rien ne
 * disait plus où il manquait un mur (inventaire du 02/01/2027, n° 1). Le plan
 * garde donc l'endroit ouvert sous les yeux, tant qu'il l'est.
 *
 * Il se lit dans les murs, sans rien retenir du scan : un plan rouvert demain
 * le montre encore. Seul ce qui se ferme POUR DE BON se montre : un mur en
 * attente au milieu d'une pièce (un épi, un retour) n'est pas un oubli.
 */
import { pointInPolygon } from './appearance';
import { AIRE_SANS_PORTE, facesFermees, pointOnSeg, segLength, trousDuRelevé, type Pt, type TrouDeReleve, type WallSeg } from './floorplan';
import { cotesManquants, type Cote } from './manquants';

export interface Fermeture {
  /** Le chemin du mur à poser, d'un bout ouvert à l'autre. */
  pts: Pt[];
  /** Les bouts de murs à allonger pour que le coin tombe d'équerre. */
  allonges: { wallId: string; bout: 'a' | 'b'; vers: Pt }[];
  /** Deux bouts face à face, ou un coin raté : le magasin sait déjà le combler, porte comprise. */
  trou?: TrouDeReleve;
}

/**
 * FERMER D'OFFICE QUAND LE MUR EST QUASI CERTAIN — éteint, aux votes : c'est
 * au patron de dire si l'app ferme sans qu'on touche rien. Allumé, le message
 * « Pièce fermée » porte son « Annuler ».
 */
export const FERMETURE_DOFFICE = false;

const dist = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z);
const PRES = 0.05;
/** Deux bouts décalés de moins que ça se font face : le plus court s'allonge. */
const DECALAGE = 0.25;

/** Les côtés qui s'enchaînent ne font qu'un mur à poser. */
function enChaines(cotes: readonly Cote[]): Pt[][] {
  const out: Pt[][] = [];
  for (const c of cotes) {
    const fin = out[out.length - 1];
    if (fin && dist(fin[fin.length - 1], c.a) < 1e-6) fin.push(c.b);
    else out.push([c.a, c.b]);
  }
  return out;
}

/**
 * LE SCAN S'ARRÊTE TROP TÔT, jamais trop tard : entre deux murs qui n'ont pas
 * tout à fait la même longueur, le plus court s'allonge, et le mur neuf tombe
 * d'équerre. Tendu d'un bout à l'autre, il partait de biais.
 */
function dEquerre(pts: Pt[], murs: readonly WallSeg[]): Pick<Fermeture, 'pts' | 'allonges'> {
  if (pts.length !== 2) return { pts, allonges: [] };
  const [p, q] = pts;
  const L = dist(p, q);
  const d = { x: (q.x - p.x) / L, z: (q.z - p.z) / L };
  const hote = (k: Pt) => {
    for (const w of murs) {
      for (const bout of ['a', 'b'] as const) {
        if (dist(w[bout], k) > 1e-3) continue;
        const [de, l] = [w[bout === 'a' ? 'b' : 'a'], segLength(w) || 1];
        const u = { x: (w[bout].x - de.x) / l, z: (w[bout].z - de.z) / l };
        if (Math.abs(u.x * d.x + u.z * d.z) < 0.26) return { wallId: w.id, bout, u };
      }
    }
    return null;
  };
  const essayer = (k: Pt, autre: Pt) => {
    const h = hote(k);
    const de = h ? (autre.x - k.x) * h.u.x + (autre.z - k.z) * h.u.z : 0;
    return h && de > 0.01 && de < DECALAGE ? { h, vers: { x: k.x + h.u.x * de, z: k.z + h.u.z * de } } : null;
  };
  const a = essayer(p, q);
  if (a) return { pts: [a.vers, q], allonges: [{ wallId: a.h.wallId, bout: a.h.bout, vers: a.vers }] };
  const b = essayer(q, p);
  if (b) return { pts: [p, b.vers], allonges: [{ wallId: b.h.wallId, bout: b.h.bout, vers: b.vers }] };
  return { pts, allonges: [] };
}

/** Les murs qu'une fermeture pose, et ceux qu'elle allonge. */
export function avecLesFermetures<W extends WallSeg>(murs: readonly W[], fermetures: readonly Fermeture[], neuf: (a: Pt, b: Pt, k: number) => W): W[] {
  const allonges = fermetures.flatMap((f) => f.allonges);
  let k = 0;
  return [
    ...murs.map((w) => allonges.filter((x) => x.wallId === w.id).reduce((v, x) => ({ ...v, [x.bout]: { ...x.vers } }), w)),
    ...fermetures.flatMap((f) => f.pts.slice(1).map((b, i) => neuf({ ...f.pts[i] }, { ...b }, k++))),
  ];
}

/** Ce que ferme ce lot, compté au dixième de mètre carré : de nouvelles pièces, hors des gaines. */
function ferme(murs: readonly WallSeg[], lot: readonly Fermeture[]): number {
  const pieces = (l: readonly WallSeg[]) => facesFermees([...l]).filter((x) => x.area >= AIRE_SANS_PORTE).length;
  /*
    Le mur neuf peut arriver au milieu d'un autre (le bout pend au plan) : on
    coupe l'autre à cet endroit, sans quoi la face ne se referme pas ici alors
    que le magasin, lui, la trouvera.
  */
  const apres = avecLesFermetures(murs, lot, (a, b, k) => ({ id: `~${k}`, type: 'wall', a, b, height: 2.5, yCenter: 1.25 } as WallSeg));
  const noeuds = lot.flatMap((f) => f.pts);
  const coupes = apres.flatMap((w) => {
    const dessus = noeuds
      .map((p) => ({ p, ...pointOnSeg(p, w.a, w.b) }))
      .filter((x) => x.dist < 0.15)
      .map((x) => x.p)
      .sort((m, n) => dist(w.a, m) - dist(w.a, n));
    const fil = [w.a, ...dessus.filter((p) => dist(p, w.a) > 0.15 && dist(p, w.b) > 0.15), w.b].map((p) => dessus.find((n) => dist(n, p) < 0.15) ?? p);
    return fil.slice(1).map((b, i) => ({ ...w, id: `${w.id}#${i}`, a: fil[i], b }));
  });
  return pieces(coupes) - pieces(murs);
}

/** Les pièces déjà fermées : ce qui pend dedans est un épi, pas un oubli. */
const dedans = (murs: readonly WallSeg[], pts: readonly Pt[]) => {
  const faces = facesFermees([...murs]);
  return pts.slice(1).some((b, i) => {
    const m = { x: (pts[i].x + b.x) / 2, z: (pts[i].z + b.z) / 2 };
    return faces.some((f) => pointInPolygon(m, f.outline));
  });
};

/**
 * LE MUR QUI MANQUE ENTRE DEUX COINS DÉJÀ PRIS — la façade d'une pièce tenue
 * par deux cloisons : aucun bout de mur ne pend, et rien ne se voyait. Deux
 * murs se répondent dans le même axe, de part et d'autre du vide. Une cour se
 * lit pareil : il faut donc un meuble dedans pour dire qu'il y avait une pièce.
 */
function entreDeuxCoins(murs: readonly WallSeg[], meubles: readonly Pt[], deja: readonly Fermeture[]): Pt[] | null {
  const neuf = (a: Pt, b: Pt, k: number) => ({ id: `+${k}`, type: 'wall', a, b, height: 2.5, yCenter: 1.25 }) as WallSeg;
  const dehors = (l: readonly WallSeg[]) => {
    const faces = facesFermees([...l]);
    return meubles.filter((m) => !faces.some((f) => pointInPolygon(m, f.outline))).length;
  };
  const avant = dehors(avecLesFermetures(murs, deja, neuf));
  if (avant === 0) return null;
  const bouts = murs.flatMap((w) => {
    const l = segLength(w) || 1;
    const u = { x: (w.b.x - w.a.x) / l, z: (w.b.z - w.a.z) / l };
    return [{ id: w.id, p: w.a, u: { x: -u.x, z: -u.z } }, { id: w.id, p: w.b, u }];
  });
  const paires: { pts: Pt[]; d: number }[] = [];
  bouts.forEach((m, i) =>
    bouts.slice(i + 1).forEach((n) => {
      const d = dist(m.p, n.p);
      if (m.id === n.id || d < 0.6 || d > 8) return;
      const v = { x: (n.p.x - m.p.x) / d, z: (n.p.z - m.p.z) / d };
      // À deux degrés près : au-delà, les deux murs ne sont plus la même façade.
      if (m.u.x * v.x + m.u.z * v.z < 0.9994 || n.u.x * v.x + n.u.z * v.z > -0.9994) return;
      const milieu = [0.25, 0.5, 0.75].map((t) => ({ x: m.p.x + v.x * d * t, z: m.p.z + v.z * d * t }));
      if (murs.some((w) => milieu.some((p) => pointOnSeg(p, w.a, w.b).dist < 0.15))) return;
      paires.push({ pts: [m.p, n.p], d });
    }),
  );
  paires.sort((a, b) => a.d - b.d);
  return paires.find((x) => dehors(avecLesFermetures(murs, [...deja, { pts: x.pts, allonges: [] }], neuf)) < avant)?.pts ?? null;
}

/**
 * LES ENDROITS OUVERTS D'UN PLAN RELEVÉ. Rien sur un plan dessiné : personne
 * n'y a oublié de mur, et le tracé au doigt a déjà son propre aimant.
 */
export function fermeturesDuPlan(walls: readonly WallSeg[], meubles: readonly Pt[] = []): Fermeture[] {
  const murs = walls.filter((w) => w.type === 'wall');
  if (murs.length === 0 || murs.every((w) => w.auNu)) return [];
  const trous = trousDuRelevé([...murs]).filter((t) => !dedans(murs, [t.a, t.b]));
  const chaines = enChaines(cotesManquants(murs, meubles)).filter(
    (pts) => !dedans(murs, pts) && !trous.some((t) => [pts[0], pts[pts.length - 1]].every((p) => dist(p, t.a) < PRES || dist(p, t.b) < PRES)),
  );
  const toutes: Fermeture[] = [
    ...trous.map((t) => ({ pts: t.coin ? [t.a, t.coin, t.b] : [t.a, t.b], allonges: [], trou: t })),
    ...chaines.map((pts) => dEquerre(pts, murs)),
  ];
  const reste = entreDeuxCoins(murs, meubles, toutes);
  if (reste) toutes.push({ pts: reste, allonges: [] });
  // Seul ce qui referme une pièce se montre : sinon l'appui ne tiendrait pas sa promesse.
  return toutes.filter((f) => lotDe(f, toutes, murs).length > 0);
}

/**
 * CE QU'UN APPUI POSE — « un appui ferme la pièce » : deux murs face à face
 * ont deux côtés ouverts, et n'en fermer qu'un laissait la pièce ouverte. On
 * ajoute donc, du plus proche au plus loin, ce qu'il faut pour qu'elle ferme.
 */
export function lotDe(f: Fermeture, toutes: readonly Fermeture[], walls: readonly WallSeg[]): Fermeture[] {
  const murs = walls.filter((w) => w.type === 'wall');
  const milieu = (x: Fermeture) => ({ x: (x.pts[0].x + x.pts[x.pts.length - 1].x) / 2, z: (x.pts[0].z + x.pts[x.pts.length - 1].z) / 2 });
  const autres = toutes.filter((x) => x !== f).sort((a, b) => dist(milieu(a), milieu(f)) - dist(milieu(b), milieu(f)));
  if (ferme(murs, [f]) > 0) return [f];
  for (const x of autres) if (ferme(murs, [f, x]) > 0) return [f, x];
  return autres.length > 1 && ferme(murs, [f, ...autres]) > 0 ? [f, ...autres] : [];
}

/**
 * QUASI CERTAIN : un seul endroit ouvert, un seul mur à poser, droit, entre
 * deux bouts qui se répondent à cinq centimètres près. La taille d'un mur
 * manquant est fausse une fois sur dix (carnet) : dès qu'il faut deviner un
 * angle ou une profondeur, ce n'est plus certain.
 */
export const quasiCertaine = (fermetures: readonly Fermeture[], murs: readonly WallSeg[]): boolean => {
  if (fermetures.length !== 1) return false;
  const [f] = fermetures;
  if (f.trou || f.pts.length !== 2) return false;
  if (f.allonges.some((x) => dist(murs.find((w) => w.id === x.wallId)![x.bout], x.vers) > 0.05)) return false;
  return f.pts.every((p) => murs.some((w) => dist(w.a, p) < 0.06 || dist(w.b, p) < 0.06));
};
