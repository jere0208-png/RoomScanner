/**
 * Volumes de la salle d'eau.
 *
 * C'est le seul endroit de la norme où une erreur est DANGEREUSE et non
 * gênante : une prise à 40 cm d'une baignoire, personne ne la remarque sur
 * un plan, et elle tue. L'app doit donc la signaler — ou se taire
 * franchement, mais elle ne peut pas faire semblant de vérifier.
 *
 * Le découpage de la NF C 15-100, simplifié à ce qu'un plan permet
 * honnêtement de dire :
 *
 * - **volume 0** — l'intérieur de la baignoire ou du receveur. Rien, sauf
 *   du TBTS 12 V IPX7 ;
 *   Une douche SANS receveur n'a que dix centimètres de volume 0, sur
 *   l'emprise de son volume 1 ;
 * - **volume 1** — au-dessus du volume 0, jusqu'à 2,25 m ; sans receveur, à
 *   1,20 m tout autour de la pomme et du raccord. Ni socle, ni
 *   commande ; éclairage en TBTS 12 V seulement, chauffe-eau admis sous
 *   conditions ;
 * - **volume 2** — 60 cm autour du volume 1, jusqu'à 2,25 m. IPX4 exigé,
 *   luminaire de classe II ;
 *   socle interdit sauf rasoir sur transformateur de séparation ;
 * - **hors volume** — l'appareillage ordinaire, à condition que la pièce
 *   soit protégée en 30 mA et raccordée à la liaison équipotentielle
 *   supplémentaire.
 *
 * Ce que ce module NE FAIT PAS, et qu'il faut savoir : il ne connaît ni les
 * parois fixes (qui rabattent les volumes), ni la pomme réelle d'une douche à
 * l'italienne (il prend celle qu'il dessine), ni les indices IP du matériel
 * choisi. Il situe un
 * appareil dans un volume ; il ne délivre pas une attestation.
 */
import { pointInPolygon } from './appearance';
import type { Pt } from './floorplan';

export type Volume = 0 | 1 | 2;

/** Hauteur haute des volumes 1 et 2, en mètres. */
export const VOLUME_HAUT = 2.25;
/** Débord horizontal du volume 2 autour du volume 1. */
export const VOLUME2_DEBORD = 0.6;
/** Sans receveur, le volume 1 fait 1,20 m autour de la pomme et du raccord. */
export const RAYON_SANS_RECEVEUR = 1.2;
/** Le volume 0 d'une douche : la hauteur d'un receveur, ou dix centimètres du sol. */
const FOND_DE_DOUCHE = 0.1;
/** Le bord d'une baignoire dont le relevé donne la hauteur AVEC le pare-douche. */
const BORD_DE_BAIGNOIRE = 0.6;

export interface WetZone {
  /** Emprise au sol de la baignoire ou du receveur ; sans receveur, la pomme et son raccord. */
  pts: Pt[];
  /** Jusqu'où le volume 1 déborde de `pts` : zéro, sauf sans receveur. */
  rayon: number;
  /** Hauteur du bord : au-dessus, on quitte le volume 0. */
  rim: number;
  kind: 'bathtub' | 'shower';
}

/** Meubles qui créent des volumes : baignoire et douche, rien d'autre. */
const MOUILLE = /bathtub|shower/i;

/**
 * Les zones humides d'une pièce, d'après le mobilier posé.
 *
 * Sans baignoire ni douche relevée, il n'y a pas de volume à calculer — et
 * l'app doit le dire plutôt que de rassurer à tort.
 */
export function wetZones(
  objects: readonly {
    category?: string;
    modele?: string;
    width: number;
    depth: number;
    height: number;
    transform: number[];
  }[],
  /**
   * Le niveau du sol dans le repère du relevé (`solDesMurs`) : le bord de la
   * baignoire se compte AU-DESSUS DE LUI. Il se comptait depuis le zéro de
   * la session — sur un vrai relevé, sous le sol, et le bord retombait à dix
   * centimètres.
   */
  floorY = 0,
): WetZone[] {
  const out: WetZone[] = [];
  for (const o of objects) {
    const cat = o.category ?? '';
    if (!MOUILLE.test(cat)) continue;
    const cx = o.transform[12];
    const cz = o.transform[14];
    const yaw = Math.atan2(o.transform[2], o.transform[0]);
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    /*
      LA HAUTEUR DU MEUBLE N'EST PAS CELLE DU BORD : une douche de catalogue
      monte à deux mètres, sa vitre comprise, et tout ce qui était au-dessus
      du receveur se jugeait « dedans ». Une « baignoire » de cette hauteur
      est une douche, comme au dessin (`baignoire`, dans les modèles).
    */
    const haut = o.transform[13] + o.height / 2 - floorY;
    const modele = o.modele ?? '';
    const douche = /^douche/i.test(modele) || /shower/i.test(cat) || (o.height > 1.2 && !/^baignoire/i.test(modele));
    /*
      SANS RECEVEUR, ON MESURE DEPUIS LA POMME. Le plan ne la relève pas : on
      prend celle que la maquette dessine (`douche`, dans les modèles) avec sa
      colonne, et des DEUX côtés, puisque le modèle se retourne selon le mur.
      L'emprise de tout cela est un peu plus large que la vraie : on se trompe
      du côté prudent.
    */
    const sansReceveur = /^doucheitalienne/i.test(modele);
    const xPomme = Math.min(0.5, o.width * 0.45) / 2;
    const zColonne = o.depth / 2 - 0.04;
    const [x0, x1, z0, z1] = sansReceveur
      ? [-xPomme, xPomme, zColonne - 0.32, zColonne]
      : [-o.width / 2, o.width / 2, -o.depth / 2, o.depth / 2];
    const pts = [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
    ].map(([lx, lz]) => ({ x: cx + lx * cos - lz * sin, z: cz + lx * sin + lz * cos }));
    out.push({
      pts,
      rayon: sansReceveur ? RAYON_SANS_RECEVEUR : 0,
      rim: douche
        ? sansReceveur || haut > 0.3
          ? FOND_DE_DOUCHE
          : Math.max(FOND_DE_DOUCHE, haut)
        : Math.max(0.1, haut > 0.9 ? BORD_DE_BAIGNOIRE : haut),
      kind: douche ? 'shower' : 'bathtub',
    });
  }
  return out;
}

/**
 * LES MEUBLES D'UNE PIÈCE, PAR SON CONTOUR — la douche d'une chambre fait des
 * volumes comme celle d'une salle d'eau, et celle d'à côté n'en fait pas : un
 * volume s'arrête à la cloison. Seul le milieu du meuble tranche ; la pièce
 * qu'il déclare ne sert que là où aucun contour n'est fermé.
 */
export function meublesDeLaPiece<T extends { transform: number[]; roomId?: string }>(
  objets: readonly T[],
  piece: { id: string; outline?: Pt[] },
  pieces: readonly { id: string; outline?: Pt[] }[],
): T[] {
  const ferme = (r: { outline?: Pt[] }) => (r.outline?.length ?? 0) >= 3;
  return objets.filter((o) => {
    const p = { x: o.transform[12], z: o.transform[14] };
    if (ferme(piece)) return pointInPolygon(p, piece.outline!);
    if (pieces.some((r) => r.id !== piece.id && ferme(r) && pointInPolygon(p, r.outline!))) return false;
    return !o.roomId || o.roomId === piece.id;
  });
}

/** Distance d'un point à un polygone : 0 s'il est dedans. */
function distToZone(p: Pt, pts: Pt[]): number {
  let dedans = false;
  let best = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (
      a.z > p.z !== b.z > p.z &&
      p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x
    ) {
      dedans = !dedans;
    }
    const ex = b.x - a.x;
    const ez = b.z - a.z;
    const l2 = ex * ex + ez * ez || 1e-9;
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * ex + (p.z - a.z) * ez) / l2));
    best = Math.min(
      best,
      Math.hypot(p.x - (a.x + ex * t), p.z - (a.z + ez * t)),
    );
  }
  return dedans ? 0 : best;
}

/**
 * LE CONTOUR D'UN VOLUME AU SOL — le même débord que `volumeAt`, coins
 * arrondis, arrêté au contour de la pièce : un volume ne traverse pas une
 * cloison.
 */
export function contourDuVolume(zone: WetZone, niveau: 1 | 2, piece?: Pt[]): Pt[] {
  const marge = zone.rayon + (niveau === 2 ? VOLUME2_DEBORD : 0);
  const volume =
    marge === 0
      ? zone.pts
      : Array.from({ length: 32 }, (_, k) => {
          const d = { x: Math.cos((k * Math.PI) / 16), z: Math.sin((k * Math.PI) / 16) };
          const q = zone.pts.reduce((a, b) => (b.x * d.x + b.z * d.z > a.x * d.x + a.z * d.z ? b : a));
          return { x: q.x + d.x * marge, z: q.z + d.z * marge };
        });
  if (!piece || piece.length < 3) return volume;
  // Le volume est convexe : on rabote le contour de la pièce, côté après côté.
  const aire = volume.reduce((s, p, i) => {
    const q = volume[(i + 1) % volume.length];
    return s + p.x * q.z - q.x * p.z;
  }, 0);
  let reste = piece;
  volume.forEach((a, i) => {
    const b = volume[(i + 1) % volume.length];
    const cote = (p: Pt) => Math.sign(aire) * ((b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x));
    reste = reste.flatMap((p, k) => {
      const q = reste[(k + 1) % reste.length];
      const [cp, cq] = [cote(p), cote(q)];
      const t = cp / (cp - cq);
      const coupe = cp >= 0 !== cq >= 0 ? [{ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t }] : [];
      return cp >= 0 ? [p, ...coupe] : coupe;
    });
  });
  return reste;
}

/**
 * Dans quel volume tombe un point, à une hauteur donnée.
 *
 * `null` = hors volume. Au-dessus de 2,25 m, tout l'est, même à l'aplomb de la
 * baignoire : c'est ce plan-là qui ferme les volumes 1 et 2, et c'est ce qui
 * permet un plafonnier ordinaire dans une pièce haute.
 */
export function volumeAt(
  p: Pt,
  height: number,
  zones: WetZone[],
): Volume | null {
  let pire: Volume | null = null;
  for (const z of zones) {
    const d = distToZone(p, z.pts);
    let v: Volume | null = null;
    if (height > VOLUME_HAUT + 1e-9) continue;
    if (d <= z.rayon + 1e-6) v = height <= z.rim ? 0 : 1;
    else if (d <= z.rayon + VOLUME2_DEBORD + 1e-9) v = 2;
    if (v === null) continue;
    if (pire === null || v < pire) pire = v;
  }
  return pire;
}

/** Ce que la norme permet, appareil par appareil. */
export interface VolumeVerdict {
  volume: Volume;
  /** `false` = interdit dans ce volume, quel que soit le matériel. */
  allowed: boolean;
  /** Ce qu'il faut respecter quand c'est permis. */
  regle: string;
  /** Le seul matériel admis, quand il tient en un mot : le constat le dit tout de suite. */
  materiel?: string;
}

/*
  Familles d'appareillage, du point de vue des volumes. Un socle, c'est toute
  plaque qui porte une prise : « RJ45 + prise » et « TV + prise » passaient
  pour admises à côté de la douche.
*/
const SOCLE = /prise/i;
/** Tout ce qui s'encastre dans une boîte, courant faible compris. */
const APPAREILLAGE = /^(inter|va|poussoir|volet|thermostat|rj|tv|videophone|tableau|detecteur)/;
const LUMIERE = /^(applique|spot|led|dcl)/;

export function volumeVerdict(
  kind: string,
  volume: Volume,
): VolumeVerdict {
  if (volume === 0) {
    // Le spot de sol d'une douche existe, en très basse tension.
    if (kind === 'spotSol') {
      return { volume, allowed: true, materiel: 'TBTS 12 V, IPX7', regle: 'Volume 0 : TBTS 12 V et IPX7, transformateur hors des volumes.' };
    }
    return {
      volume,
      allowed: false,
      regle:
        'Volume 0 (intérieur de la baignoire ou du receveur) : aucun ' +
        'appareillage, hors TBTS 12 V IPX7.',
    };
  }
  if (SOCLE.test(kind)) {
    return {
      volume,
      allowed: false,
      regle:
        volume === 1
          ? 'Volume 1 : socle de prise interdit.'
          : 'Volume 2 : socle interdit, sauf rasoir sur transformateur de ' +
            'séparation.',
    };
  }
  if (APPAREILLAGE.test(kind)) {
    return {
      volume,
      // Le seul admis est en TBTS 12 V, un matériel que le catalogue n'a pas.
      allowed: false,
      regle: `Volume ${volume} : appareillage interdit, sauf commande en TBTS 12 V. Placez-le hors volume.`,
    };
  }
  if (LUMIERE.test(kind)) {
    if (volume === 2) return { volume, allowed: true, regle: 'Volume 2 : luminaire IPX4, classe II.' };
    /*
      EN VOLUME 1, LA CLASSE II NE SUFFIT PAS : seule la très basse tension y
      éclaire. Un DCL est une boîte en 230 V : il n'a pas de version admise.
    */
    return kind === 'dcl'
      ? { volume, allowed: false, regle: 'Volume 1 : pas de boîte DCL en 230 V. Déplacez-la, ou posez un spot TBTS 12 V.' }
      : { volume, allowed: true, materiel: 'TBTS 12 V seulement', regle: 'Volume 1 : luminaire TBTS 12 V seulement, transformateur hors des volumes. La classe II ne suffit pas.' };
  }
  return {
    volume,
    allowed: volume === 2,
    regle:
      volume === 1
        ? 'Volume 1 : seul le matériel prévu pour y être installé est admis ' +
          '(chauffe-eau sous conditions).'
        : 'Volume 2 : matériel IPX4 au minimum.',
  };
}
