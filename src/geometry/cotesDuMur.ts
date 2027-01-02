/**
 * OÙ ÉCRIRE LES DISTANCES D'UN OBJET AU MUR — vote 47 : « traits de bord à bord,
 * sur l'objet lui-même et jusqu'au sol, jamais à travers un autre objet ni sous la
 * main ; seize points du bord de l'écran ».
 *
 * Les traits vivent sur le mur (en mètres) ; les étiquettes, à l'écran (en points).
 * Le tout se recalcule à chaque image du doigt : des additions, rien de plus.
 */
import { type CleDeDistance, type Distance, type FaceDePose, type Place, type Pose, type Repere } from './poserAuMur';

export interface PointEcran {
  sx: number;
  sy: number;
}
export interface Cadre {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface CoteAuMur {
  cle: CleDeDistance;
  valeur: number;
  de: PointEcran;
  a: PointEcran;
  /** Le trait du sol passe à côté de ce qui est dessous : un pointillé rejoint l'objet. */
  rappel?: { de: PointEcran; a: PointEcran };
  /** Le chiffre n'a pas trouvé de place contre son trait : un fil les relie. */
  fil?: { de: PointEcran; a: PointEcran };
  etiquette: Cadre;
}

/** Le bord de l'écran que rien n'approche. */
const BORD = 16;
/** La place que prend un bout de doigt, autour de son centre. */
const DOIGT = 44;
/** Un trait se pose à cinq centimètres du bord de l'objet : il n'en longe pas l'arête. */
const RETRAIT = 0.05;
/** Plus loin de l'objet, un aplomb n'est plus le sien (m) : l'autre côté d'un lit, sa table de nuit comprise. */
const A_COTE = 1.2;
/** Plus loin de son trait, un chiffre n'est plus à lui : un fil le ramène. */
const COLLE = 16;

/**
 * L'APLOMB OÙ COMPTER LA HAUTEUR : sous l'objet, là où rien n'est posé entre lui et
 * le sol ; sinon juste à côté de ce qui le gêne. Mur plein : au milieu de l'objet.
 * `vu` : ce qui tient à l'écran. De près, au-dessus d'un lit, le trait passait derrière le
 * bord et son chiffre restait seul (superviseur, 02/01/2027).
 */
export function aplombLibre(face: FaceDePose, p: Pose, reperes: Repere[], sauf?: string, vu: (x: number) => boolean = () => true): { x: number; dehors: boolean } {
  const [x0, x1] = [p.x - p.w / 2, p.x + p.w / 2];
  // Une fenêtre, une porte n'arrêtent pas un trait ; un meuble, si.
  const genants = reperes.filter((r) => r.id !== sauf && r.genre === 'meuble' && r.y0 < p.y - 0.01);
  const libre = (x: number) => x >= 0 && x <= face.len && !genants.some((r) => x > r.x0 - 0.02 && x < r.x1 + 0.02);
  const r = Math.min(RETRAIT, p.w / 4);
  const dessous = [x0 + r, x1 - r, p.x, ...genants.flatMap((g) => [g.x0 - 0.04, g.x1 + 0.04])].filter((x) => x >= x0 && x <= x1 && libre(x));
  if (dessous.length > 0) return { x: dessous.find(vu) ?? dessous[0], dehors: false };
  const acote = genants
    .flatMap((g) => [g.x0 - RETRAIT, g.x1 + RETRAIT])
    .filter((x) => libre(x) && vu(x) && Math.min(Math.abs(x - x0), Math.abs(x - x1)) < A_COTE)
    .sort((a, b) => Math.min(Math.abs(a - x0), Math.abs(a - x1)) - Math.min(Math.abs(b - x0), Math.abs(b - x1)));
  return acote.length > 0 ? { x: acote[0], dehors: true } : { x: p.x, dehors: false };
}

const aire = (a: Cadre, b: Cadre) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

const cadreDuTrait = (p: PointEcran, q: PointEcran): Cadre => ({ x: Math.min(p.sx, q.sx), y: Math.min(p.sy, q.sy), w: Math.abs(q.sx - p.sx), h: Math.abs(q.sy - p.sy) });
/** Ce qui sépare deux cadres (points) ; zéro s'ils se touchent. */
const ecart = (a: Cadre, b: Cadre) =>
  Math.hypot(Math.max(0, b.x - a.x - a.w, a.x - b.x - b.w), Math.max(0, b.y - a.y - a.h, a.y - b.y - b.h));
/** Du bord du chiffre au milieu de son trait. */
const filVers = (c: Cadre, milieu: PointEcran): CoteAuMur['fil'] => ({
  de: { sx: Math.min(c.x + c.w, Math.max(c.x, milieu.sx)), sy: Math.min(c.y + c.h, Math.max(c.y, milieu.sy)) },
  a: milieu,
});

/** La largeur d'une étiquette, à la taille de texte du moment. */
export const largeurDeCote = (texte: string, grossi: number): number => Math.round(texte.length * 8 * grossi + 22);

export function cotesDuMur(o: {
  face: FaceDePose;
  pose: Pose;
  reperes: Repere[];
  distances: Distance[];
  sauf?: string;
  /** Un point du mur, à l'écran. */
  versLEcran: (p: Place) => PointEcran;
  /** L'objet à l'écran, et ce qui s'y touche (poignées). */
  objet: Cadre;
  prises?: Cadre[];
  doigt?: { x: number; y: number } | null;
  /** Ce qui reste d'écran entre les boutons du haut et la barre du bas. */
  zone: { x0: number; x1: number; y0: number; y1: number };
  ecrire: (v: number) => string;
  /** La taille du texte choisie sur l'iPhone. */
  grossi?: number;
}): CoteAuMur[] {
  const g = o.grossi ?? 1;
  const h = Math.round(28 * g);
  const main: Cadre | null = o.doigt ? { x: o.doigt.x - DOIGT / 2, y: o.doigt.y - DOIGT / 2, w: DOIGT, h: DOIGT } : null;
  // La longueur en dernier : seule elle peut glisser le long de son trait sans se perdre.
  const ordre: CleDeDistance[] = ['sol', 'gauche', 'droite', 'longueur'];
  // Les traits d'abord, tous : un chiffre se place en sachant où passent les autres.
  const lignes = ordre.flatMap((cle) => {
    const d = o.distances.find((x) => x.cle === cle);
    if (!d) return [];
    let [de, a] = [d.de, d.a];
    let rappel: CoteAuMur['rappel'];
    if (cle === 'sol') {
      const ap = aplombLibre(o.face, o.pose, o.reperes, o.sauf, (x) => {
        const { sx } = o.versLEcran({ x, y: o.pose.y });
        return sx > o.zone.x0 + BORD && sx < o.zone.x1 - BORD;
      });
      [de, a] = [{ x: ap.x, y: 0 }, { x: ap.x, y: o.pose.y }];
      if (ap.dehors) {
        const bout = ap.x < o.pose.x ? o.pose.x - o.pose.w / 2 : o.pose.x + o.pose.w / 2;
        rappel = { de: o.versLEcran({ x: bout, y: o.pose.y }), a: o.versLEcran(a) };
      }
    }
    const [p, q] = [o.versLEcran(de), o.versLEcran(a)];
    return [{ d, p, q, rappel, trait: cadreDuTrait(p, q) }];
  });
  const placer = (rang: typeof lignes) => {
    const occupe: Cadre[] = [o.objet, ...(o.prises ?? [])];
    const ecrits: Cadre[] = [];
    let total = 0;
    let serre = false;
    const cotes = rang.map(({ d, p, q, rappel, trait }): CoteAuMur => {
      const autres = lignes.filter((x) => x.d !== d).map((x) => x.trait);
      const w = largeurDeCote(o.ecrire(d.valeur), g);
      // Le mur déborde de l'écran : le chiffre se tient au milieu de ce qu'on VOIT de son trait.
      const vu = (v: number) => Math.min(o.zone.x1, Math.max(o.zone.x0, v));
      const [g0, g1] = [vu(p.sx), vu(q.sx)].sort((a, b) => a - b);
      const [mx, my] = [(g0 + g1) / 2, (p.sy + q.sy) / 2];
      const long = Math.hypot(q.sx - p.sx, q.sy - p.sy);
      const essais: [number, number][] = [];
      if (d.cle === 'sol') {
        for (const t of long > h + 12 ? [0.5, 0.35, 0.65, 0.2, 0.8] : []) essais.push([p.sx + (q.sx - p.sx) * t, p.sy + (q.sy - p.sy) * t]);
        for (const s of [-1, 1]) essais.push([mx + s * (w / 2 + 10), my]);
        essais.push([mx, p.sy + h / 2 + 8]);
      } else {
        const e = h / 2 + 8;
        // Sur son trait, comme la hauteur, dès qu'il en dépasse des deux côtés : on ne se demande plus à qui il est.
        if (d.cle !== 'longueur' && g1 - g0 >= w + 8) essais.push([Math.min(Math.max(mx, o.zone.x0 + BORD + w / 2), o.zone.x1 - BORD - w / 2), my]);
        for (const pas of [1, 2, 3, 4]) for (const s of [-1, 1]) essais.push([mx, my + s * (e + (pas - 1) * (h + 6))]);
        // Collé au plafond, l'objet n'a de place que dessous : la longueur s'y lit.
        if (d.cle === 'longueur') for (const s of [0, -1, 1]) essais.push([mx + s * (w / 2 + 10), o.objet.y + o.objet.h + e]);
        // Son trait trop court entre l'objet et le bord : au-dessus ou au-dessous de l'objet, un fil les relie.
        else for (const y of [o.objet.y - e, o.objet.y + o.objet.h + e]) for (const pas of [0, 1, 2]) essais.push([mx, y + (y < my ? -1 : 1) * pas * (h + 6)]);
      }
      const proches = essais.length;
      let mieux: { c: Cadre; cout: number } | null = null;
      for (let i = 0; i < essais.length; i++) {
        const c: Cadre = {
          x: Math.min(o.zone.x1 - BORD - w, Math.max(o.zone.x0 + BORD, essais[i][0] - w / 2)),
          y: Math.min(o.zone.y1 - h - 4, Math.max(o.zone.y0 + 4, essais[i][1] - h / 2)),
          w,
          h,
        };
        let cout = i * 0.5;
        // L'objet se voit toujours tout entier.
        if (aire(c, o.objet) > 0) cout += 1000;
        for (const x of occupe) cout += aire(c, x);
        // Une poignée mordue ne se prend plus : plutôt un peu plus loin, avec son fil.
        if (o.prises?.some((x) => aire(c, x) > 0)) cout += 250;
        // Deux chiffres l'un sur l'autre ne se lisent plus ni l'un ni l'autre (meuble haut doublé, près du coin).
        if (ecrits.some((x) => aire(c, x) > 0)) cout += 500;
        if (main) cout += 2 * aire(c, main);
        const sien = ecart(c, trait);
        for (const t of autres) {
          cout += 0.5 * aire(c, t);
          // Plus près du trait d'une autre distance, il se lisait pour elle (vote 51).
          if (ecart(c, t) < sien + 1) cout += 120;
        }
        if (sien > COLLE) cout += 60;
        if (!mieux || cout < mieux.cout - 1e-6) mieux = { c, cout };
        // Rien de libre à portée de son trait : la place la plus proche au-dessus ou au-dessous de l'objet, un fil la ramène.
        if (i === proches - 1 && mieux.cout >= 500) {
          serre = true;
          const e = h / 2 + 8;
          const rangs = [0, 1, 2].flatMap((k) => [o.objet.y - e - k * (h + 6), o.objet.y + o.objet.h + e + k * (h + 6)]);
          const colonnes = Array.from({ length: 17 }, (_, k) => mx + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 20);
          essais.push(...rangs.flatMap((y) => colonnes.map((x): [number, number] => [x, y])).sort((u, v) => Math.hypot(u[0] - mx, u[1] - my) - Math.hypot(v[0] - mx, v[1] - my)));
        }
      }
      const etiquette = mieux!.c;
      total += mieux!.cout;
      // Quatre points d'air entre deux étiquettes.
      const air = { x: etiquette.x - 4, y: etiquette.y - 4, w: w + 8, h: h + 8 };
      occupe.push(air);
      ecrits.push(air);
      const loin = ecart(etiquette, trait) > COLLE || autres.some((t) => ecart(etiquette, t) < ecart(etiquette, trait));
      return { cle: d.cle, valeur: d.valeur, de: p, a: q, rappel, fil: loin ? filVers(etiquette, { sx: mx, sy: my }) : undefined, etiquette };
    });
    return { cotes, total, serre };
  };
  const plan = placer(lignes);
  if (!plan.serre) return plan.cotes;
  // À l'étroit, la longueur servie la dernière partait loin de l'objet, et son fil croisait les autres : elle choisit d'abord.
  const autre = placer([...lignes].sort((a, b) => Number(b.d.cle === 'longueur') - Number(a.d.cle === 'longueur')));
  return autre.total < plan.total ? autre.cotes.sort((a, b) => ordre.indexOf(a.cle) - ordre.indexOf(b.cle)) : plan.cotes;
}
