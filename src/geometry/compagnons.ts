/**
 * CE QUI VA AVEC UN AUTRE MEUBLE, sans être posé dessus.
 *
 * LE TAPIS DE BAIN, LE RIDEAU, LA PAROI SUIVENT LEUR DOUCHE ou leur baignoire :
 * comme la lampe sur son chevet (`posesSurMeubles`) et les chaises d'une table
 * (`tablee`), personne ne le déclare. Ce qui la touche par-devant est à elle.
 *
 * LA TÊTE DE LIT ET LA CRÉDENCE S'HABILLENT : choisies là où il y a un lit, une
 * cuisine, elles deviennent les leurs. À leur largeur, elles bougent, se copient
 * et s'annulent avec eux ; il n'y a rien à aligner.
 */
import type { ObjectData } from 'react-native-room-scan';
import type { CatalogItem } from './catalogue';
import type { Pt } from './floorplan';
import { modeleVu } from './furniture';
import { TETE_D_OFFICE } from './modelesFinitions3d';
import { precision } from './precisions';
import { aUneCredence, porteUneTete } from './reglagesDuMeuble';

const SUIT = /^(tapisBain|rideauDouche|paroiDouche)$/;
/** Une douche, une baignoire : du catalogue, ou relevée. */
export const estUnBain = (o: Pick<ObjectData, 'category' | 'modele'>): boolean => /^(bathtub|shower)$/i.test(o.category) && !SUIT.test(o.modele ?? '');
/** La douche a déjà ses vitres : un rideau, une paroi de plus n'y vont qu'à défaut d'une autre. */
export const dejaFerme = (cle: string | undefined): boolean => /^(douche|doucheAngle|doucheItalienne|baignoireDouche)$/.test(cle ?? '');
/** Assez près pour être à elle (m). */
const TOUCHE = 0.16;

const capDe = (o: ObjectData) => Math.atan2(o.transform[2], o.transform[0]);
const chez = (p: ObjectData, q: Pt): Pt => {
  const [c, s] = [Math.cos(capDe(p)), Math.sin(capDe(p))];
  const [x, z] = [q.x - p.transform[12], q.z - p.transform[14]];
  return { x: x * c + z * s, z: z * c - x * s };
};
const centre = (o: ObjectData): Pt => ({ x: o.transform[12], z: o.transform[14] });

/** La douche ou la baignoire de ce tapis, de ce rideau, s'il en touche une. */
export function sonBain(o: ObjectData, objets: readonly ObjectData[]): ObjectData | null {
  if (!SUIT.test(o.modele ?? '')) return null;
  let mieux: { p: ObjectData; d: number } | null = null;
  for (const p of objets) {
    if (p.id === o.id || !estUnBain(p) || Math.abs(p.transform[13] - p.height / 2 - o.transform[13] + o.height / 2) > 1) continue;
    const q = chez(p, centre(o));
    // L'écart entre les deux emprises, l'objet droit ou en travers.
    const tour = capDe(o) - capDe(p);
    const [c, s] = [Math.abs(Math.cos(tour)), Math.abs(Math.sin(tour))];
    const d = Math.max(Math.abs(q.x) - p.width / 2 - (o.width * c + o.depth * s) / 2, Math.abs(q.z) - p.depth / 2 - (o.width * s + o.depth * c) / 2);
    // De côté, son milieu reste devant elle : le tapis du lavabo voisin n'est pas à la baignoire.
    if (d > TOUCHE || (Math.abs(q.x) > p.width / 2 && Math.abs(q.z) > p.depth / 2)) continue;
    if (!mieux || d < mieux.d) mieux = { p, d };
  }
  return mieux?.p ?? null;
}

/** Là où son bain l'emmène : d'un bloc, du même côté, à la même distance de ses bords. */
export function suivreSonBain(o: ObjectData, avant: ObjectData, apres: ObjectData): ObjectData {
  const q = chez(avant, centre(o));
  // Agrandi, il pousse ce qui est devant lui ; ce qui le longe garde sa part de la largeur.
  const bord = (v: number, a: number, b: number) => (Math.abs(v) > a / 2 - 0.06 ? v + (Math.sign(v) * (b - a)) / 2 : (v * b) / a);
  const [x, z] = [bord(q.x, avant.width, apres.width), bord(q.z, avant.depth, apres.depth)];
  const tour = capDe(apres) - capDe(avant);
  const cap = capDe(o) + tour;
  const [c, s] = [Math.cos(capDe(apres)), Math.sin(capDe(apres))];
  const t = [...o.transform];
  [t[0], t[2], t[8], t[10]] = [Math.cos(cap), Math.sin(cap), -Math.sin(cap), Math.cos(cap)];
  t[12] = apres.transform[12] + x * c - z * s;
  t[14] = apres.transform[14] + x * s + z * c;
  // Le sol a changé (un autre étage), ou le bord de la baignoire où tient sa paroi.
  const dessous = (m: ObjectData) => m.transform[13] - m.height / 2;
  const surLeBord = dessous(o) - dessous(avant) > 0.2;
  t[13] += dessous(apres) - dessous(avant) + (surLeBord ? apres.height - avant.height : 0);
  // À sa largeur, le rideau y reste.
  const width = Math.abs(o.width - avant.width) < 0.02 && Math.abs(Math.sin(capDe(o) - capDe(avant))) < 0.1 ? apres.width : o.width;
  return { ...o, width, transform: t, roomId: apres.roomId };
}

/** Ce qui suit ce bain. */
export const sesCompagnons = (p: ObjectData, objets: readonly ObjectData[]): ObjectData[] =>
  estUnBain(p) ? objets.filter((o) => sonBain(o, objets)?.id === p.id) : [];

/**
 * LE BAIN A BOUGÉ, ce qui va avec le suit, dans la même écriture : un seul
 * « Annuler ». Ce que le geste a déjà déplacé n'est pas repris. Rend `apres` tel
 * quel si rien ne suit.
 */
export function emmenerLesCompagnons(avant: readonly ObjectData[], apres: ObjectData[]): ObjectData[] {
  const suivent = avant.filter((o) => SUIT.test(o.modele ?? ''));
  if (suivent.length === 0) return apres;
  const la = new Map(apres.map((o) => [o.id, o]));
  const neufs = new Map<string, ObjectData>();
  for (const o of suivent) {
    if (la.get(o.id) !== o) continue;
    const p = sonBain(o, avant);
    const q = p && la.get(p.id);
    if (!p || !q || q === p || !estUnBain(q)) continue;
    const bouge = q.transform.some((v, i) => Math.abs(v - p.transform[i]) > 1e-9) || q.width !== p.width || q.depth !== p.depth || q.height !== p.height || q.roomId !== p.roomId;
    if (bouge) neufs.set(o.id, suivreSonBain(o, p, q));
  }
  return neufs.size === 0 ? apres : apres.map((o) => neufs.get(o.id) ?? o);
}

/**
 * À LA TAILLE DE CE QUI L'ATTEND : le rideau prend la largeur de la baignoire, la
 * paroi se pose sur son bord. Choisi d'un appui seulement ; lâché au doigt, l'article
 * garde ses cotes.
 */
export function aLaTailleDuBain(item: CatalogItem, duLieu: readonly ObjectData[]): CatalogItem {
  if (!/^(rideauDouche|paroiDouche)$/.test(item.key)) return item;
  const bains = duLieu.filter(estUnBain).sort((a, b) => Number(dejaFerme(a.modele)) - Number(dejaFerme(b.modele)));
  const p = bains[0];
  if (!p) return item;
  if (item.key === 'rideauDouche') return { ...item, w: Math.max(0.6, Math.min(2.4, p.width)) };
  // Basse, c'est une baignoire : la paroi tient sur son bord, du côté du robinet.
  return p.height < 0.9 ? { ...item, w: Math.min(0.8, p.width), h: 1.4, base: p.height } : { ...item, w: Math.min(1.4, p.width) };
}

/**
 * CHOISIE POUR CE LIT, POUR CETTE CUISINE : qui s'habille, de quoi. `vise` : lâchée au
 * doigt, seulement sur ce qu'on vise. Celui qui n'en a pas encore passe devant.
 * `null` : rien à habiller ici, elle se pose au mur comme un objet.
 */
export function aHabiller(cle: string, duLieu: readonly ObjectData[], pres: Pt, vise: boolean): { id: string; cle: 'Tete' | 'Credence'; valeur: string | null } | null {
  const quoi = cle === 'teteLit' ? ('Tete' as const) : cle === 'credence' ? ('Credence' as const) : null;
  if (!quoi) return null;
  const choix = duLieu
    .filter((o) => (quoi === 'Tete' ? porteUneTete({ ...o, modele: modeleVu(o) }) : aUneCredence(o)))
    .map((o) => {
      const q = chez(o, pres);
      return { o, a: precision(o.attributes, quoi), loin: Math.hypot(q.x, q.z), dessus: Math.abs(q.x) < o.width / 2 + 0.3 && Math.abs(q.z) < o.depth / 2 + 0.3 };
    })
    .filter((c) => !vise || c.dessus)
    .sort((p, q) => Number(!!p.a) - Number(!!q.a) || p.loin - q.loin);
  const c = choix[0];
  return c ? { id: c.o.id, cle: quoi, valeur: c.a ? null : quoi === 'Tete' ? TETE_D_OFFICE : 'carreaux' } : null;
}
