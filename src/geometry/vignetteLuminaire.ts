/**
 * LE LUMINAIRE EN VIGNETTE — son vrai modèle (`luminaires3d`), dans sa finition,
 * vu d'un peu dessous comme on le voit chez soi. Même rendu que les meubles du
 * catalogue (`vignette3d`), calculé une fois par réglage.
 */
import { hauteurDuCorps, modeleDe, type LuminaireComplet } from './luminaires';
import { fabriquerLuminaire } from './luminaires3d';
import { base64, encoderPng, rendreLeModele, type ImageRGBA } from './vignette3d';

const RAD = Math.PI / 180;
/** Ce qu'on montre du câble (m) : entier, il réduirait le luminaire à un point. */
const CABLE = 0.16;
/** Un bout de ruban (m) : le vrai court le long des murs. */
const BOUT = { points: [{ x: -0.09, z: 0 }, { x: 0.09, z: 0 }], ferme: false };
/** Le jour vient de l'œil : d'en haut, tout ce qui regarde le sol serait gris. */
const JOUR = [-0.42, 0.3, -0.86];

export function rendreLeLuminaire(l: LuminaireComplet, largeur: number, hauteur: number, deFace = false, sombre = false): ImageRGBA {
  const m = modeleDe(l.modele)!;
  const court = m.descente ? { ...l, descente: Math.min(l.descente ?? m.descente.defaut, hauteurDuCorps(m, l.taille) + CABLE) } : l;
  const droit = { ...court, angle: 0 };
  // Un spot encastré est à fleur : il se regarde presque d'en dessous.
  const tangage = m.pose === 'encastre' ? -58 : m.pose === 'mural' ? 8 : m.pose === 'ruban' ? -40 : -16;
  return rendreLeModele(fabriquerLuminaire(droit, m.pose === 'ruban' ? BOUT : undefined), largeur, hauteur, 4, 2, {
    // Au mur, le modèle nous tourne le dos : on passe de l'autre côté.
    lacet: ((deFace ? 0 : m.long ? -24 : m.id === 'spot-carre' ? 0 : -30) + (m.pose === 'mural' ? 180 : 0)) * RAD,
    lumiere: m.pose === 'mural' ? [-JOUR[0], JOUR[1], JOUR[2]] : JOUR,
    tangage: tangage * RAD,
    nuances: true,
    // Un noir se détache d'une case noire, comme pour les meubles (voir `surCaseSombre`).
    sombre,
  });
}

const CACHE = new Map<string, string>();
const cleDe = (l: LuminaireComplet, largeur: number, hauteur: number, deFace: boolean, sombre: boolean) =>
  `${l.modele}|${l.finition}|${l.taille}|${l.blanc}|${l.descente ?? ''}|${largeur}|${hauteur}${deFace ? '|face' : ''}${sombre ? '|sombre' : ''}`;

export const vignetteDuLuminaireEnCache = (l: LuminaireComplet, largeur: number, hauteur: number, deFace = false, sombre = false): string | null =>
  CACHE.get(cleDe(l, largeur, hauteur, deFace, sombre)) ?? null;

export function vignetteDuLuminaire(l: LuminaireComplet, largeur: number, hauteur: number, deFace = false, sombre = false): string {
  const cle = cleDe(l, largeur, hauteur, deFace, sombre);
  const deja = CACHE.get(cle);
  if (deja) return deja;
  const uri = `data:image/png;base64,${base64(encoderPng(rendreLeLuminaire(l, largeur, hauteur, deFace, sombre)))}`;
  if (CACHE.size > 200) CACHE.clear();
  CACHE.set(cle, uri);
  return uri;
}
