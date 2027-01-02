/**
 * LE COFFRE, PENDANT LE SCAN : la même lecture qu'à la fin (`lireLeDessus`), les
 * mêmes points, les mêmes seuils, faite de temps en temps sur ce qu'on a déjà vu.
 *
 * Trois réponses. `sur` : il est là, avec ses mesures. `aVoir` : pas encore assez
 * vu, et voici l'endroit. `rien` : rien ici, ou rien que le LiDAR puisse lire.
 *
 * CE QUI EST ANNONCÉ RESTE. Deux lectures de suite doivent donc s'accorder, et les
 * preuves être franches ; ensuite ses mesures s'affinent, il ne s'efface plus.
 * UN ENDROIT ILLISIBLE NE SE RÉCLAME PAS : une vitre, un miroir, l'arrière d'un
 * meuble ne rendent rien, si longtemps qu'on les regarde. Regardé assez, sans
 * rien obtenir, il devient `rien`.
 */
import type { DessusDeMur, ScanResult } from 'react-native-room-scan';
import { COFFRES_LUS } from './coffreLidar';
import { autourDuMur, deplierLeHaut, estUnMeubleHaut, lireLeDessus, ouverturesDe, type PointDuHaut } from './hautDesMurs';

/** Une réponse par mur lu. Mètres, dans le repère de la session (Y en haut). */
export interface LectureEnDirect {
  /** La même d'une lecture à l'autre, même si RoomPlan renomme le mur. */
  cle: string;
  quoi: 'coffre' | 'retour';
  etat: 'sur' | 'aVoir' | 'rien';
  /** Seulement si `sur` : la boîte entière. `axe` : celui de sa largeur, à plat. */
  volume?: { centre: [number, number, number]; axe: [number, number]; largeur: number; hauteur: number; avance: number };
  /** Seulement si `aVoir`. */
  manque?: { centre: [number, number, number]; axe: [number, number]; largeur: number; quoi: 'plafond' | 'dessous' };
}

/** Assez de regards nets, de près, pour savoir que ce qui ne rend rien n'en rendra pas. */
const ASSEZ_REGARDE = 15;
/** Au-delà de ce qu'exige la fin du scan (`coffreDuMur`) : une annonce ne se reprend pas. */
const FRANC = { plein: 0.85, creux: 0.25, dessous: 25 };

type Lu = Omit<LectureEnDirect, 'cle'> & { franc?: boolean; place: [number, number]; axe: [number, number] };

/** Le plus long bout de mur dont le haut n'a rien rendu de couché. */
function trouDuPlafond(p: readonly PointDuHaut[], longueur: number): { u: number; large: number } {
  const n = Math.max(1, Math.round(longueur / 0.2));
  const vus = new Array<number>(n).fill(0);
  for (const x of p) if (x.quoi === 3 && x.w > 0.7) vus[Math.min(n - 1, Math.floor((x.u / longueur) * n))]++;
  let [de, k] = [0, 0];
  for (let i = 0; i < n; i++) {
    let j = i;
    while (j < n && vus[j] < 3) j++;
    if (j - i > k) [de, k] = [i, j - i];
    i = j;
  }
  return k === 0 ? { u: longueur / 2, large: longueur } : { u: ((de + k / 2) / n) * longueur, large: (k / n) * longueur };
}

/** Les baies et les meubles que RoomPlan rend au même instant, dans le même repère. */
type Autour = Pick<ScanResult, 'surfaces' | 'objects'>;

/** Un mur, tout de suite. `null` : le natif n'a pas dit où il est. */
export function lireMaintenant(d: DessusDeMur, autour?: Autour): Lu | null {
  if (!d.place || d.sommet === undefined) return null;
  const [cx, cz, ux, uz] = d.place;
  const n: [number, number] = [-uz * d.cote, ux * d.cote];
  const au = (u: number, y: number, w: number): [number, number, number] => [
    cx + ux * (u - d.longueur / 2) + n[0] * w, d.sommet! + y, cz + uz * (u - d.longueur / 2) + n[1] * w,
  ];
  const axe: [number, number] = [ux, uz];
  const points = deplierLeHaut(d.points);
  const devant = autour ? autourDuMur(d, d.sommet, autour) : undefined;
  const l = lireLeDessus(points, d.longueur, d.bave, devant ? ouverturesDe(devant) : []);
  const ici = { quoi: 'coffre' as const, place: [cx, cz] as [number, number], axe };
  if (l.coffre && l.plafond !== undefined) {
    // Ce qui ne se posera pas ne s'annonce pas.
    if (!COFFRES_LUS.poser) return { ...ici, etat: 'rien' };
    if (devant && estUnMeubleHaut(l, devant)) return { ...ici, etat: 'rien' };
    const { de, a, avance, bas } = l.coffre;
    const b = l.boite!;
    return {
      ...ici, etat: 'sur', franc: b.plein >= FRANC.plein && b.creux < FRANC.creux && b.dessous >= FRANC.dessous,
      volume: { centre: au((de + a) / 2, (l.plafond + bas) / 2, avance / 2), axe, largeur: a - de, hauteur: l.plafond - bas, avance },
    };
  }
  // Cet endroit-là a-t-il été assez regardé ? Un bout de mur bien vu ne dit rien de l'autre.
  const encore = (u: number) => {
    const r = d.regards ?? [];
    return (r[Math.max(0, Math.min(r.length - 1, Math.floor((u / d.longueur) * r.length)))] ?? 0) < ASSEZ_REGARDE;
  };
  if (l.etat === 'pasVu') {
    const t = trouDuPlafond(points, d.longueur);
    if (encore(t.u)) return { ...ici, etat: 'aVoir', manque: { centre: au(t.u, 0, 0.4), axe, largeur: t.large, quoi: 'plafond' } };
  }
  if (COFFRES_LUS.poser && (l.raison === 'sansDessous' || l.raison === 'loin') && l.face && encore((l.face.de + l.face.a) / 2)) {
    const { de, a, avance } = l.face;
    return { ...ici, etat: 'aVoir', manque: { centre: au((de + a) / 2, Math.min(0, l.plafond ?? 0), avance / 2), axe, largeur: a - de, quoi: 'dessous' } };
  }
  // Une face nette au-dessus d'une baie, et pas de dessous : presque sûrement un coffre, et rien pour le mesurer.
  if (COFFRES_LUS.poser && l.boite?.surBaie && l.boite.refus === 'sansDessous' && l.boite.plein >= FRANC.plein && encore((l.boite.de + l.boite.a) / 2)) {
    const { de, a, avance } = l.boite;
    return { ...ici, etat: 'aVoir', manque: { centre: au((de + a) / 2, Math.min(0, l.plafond ?? 0), avance / 2), axe, largeur: a - de, quoi: 'dessous' } };
  }
  return { ...ici, etat: 'rien' };
}

/** Ce qu'on a annoncé, et ce qu'on attend de revoir une fois avant de l'annoncer. */
export class SuiviDesCoffres {
  private connus: { cle: string; place: [number, number]; axe: [number, number]; vu?: LectureEnDirect['volume']; dit?: LectureEnDirect['volume'] }[] = [];

  /** Une lecture de plus : la réponse de chaque mur lu. */
  suivre(murs: readonly DessusDeMur[], autour?: Autour): LectureEnDirect[] {
    const out: LectureEnDirect[] = [];
    for (const d of murs) {
      const l = lireMaintenant(d, autour);
      if (!l) continue;
      // Le même mur : même ligne, à quinze centimètres, et son milieu dans les parages.
      let c = this.connus.find((x) => {
        const [dx, dz] = [l.place[0] - x.place[0], l.place[1] - x.place[1]];
        return Math.abs(x.axe[0] * l.axe[0] + x.axe[1] * l.axe[1]) > 0.985 && Math.abs(dz * x.axe[0] - dx * x.axe[1]) < 0.15 && Math.hypot(dx, dz) < d.longueur / 2;
      });
      if (!c) this.connus.push((c = { cle: `coffre-${this.connus.length + 1}`, place: l.place, axe: l.axe }));
      const v = l.volume;
      if (v && l.franc && (accord(v, c.dit) || (!c.dit && accord(v, c.vu)))) c.dit = v;
      c.vu = v && l.franc ? v : undefined;
      if (c.dit) out.push({ cle: c.cle, quoi: 'coffre', etat: 'sur', volume: c.dit });
      // Une boîte vue une seule fois ne se dit pas encore : ni annonce, ni reproche.
      else if (l.etat === 'aVoir') out.push({ cle: c.cle, quoi: 'coffre', etat: 'aVoir', manque: l.manque });
      else out.push({ cle: c.cle, quoi: 'coffre', etat: 'rien' });
    }
    return out;
  }
}

type Volume = NonNullable<LectureEnDirect['volume']>;
/** Deux lectures du même volume : à trois centimètres sur ce qu'il avance et sur sa hauteur ; il peut encore s'allonger. */
const accord = (a: Volume, b: Volume | undefined): boolean =>
  b !== undefined && Math.abs(a.avance - b.avance) < 0.03 && Math.abs(a.hauteur - b.hauteur) < 0.03 && a.largeur > b.largeur - 0.15 &&
  Math.hypot(a.centre[0] - b.centre[0], a.centre[2] - b.centre[2]) < 0.15 + Math.abs(a.largeur - b.largeur) / 2;
