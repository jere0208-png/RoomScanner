/**
 * LES COTES QU'ON NE DEVRAIT PAS AVOIR À TAPER.
 *
 * Relevé du patron, après la feuille de choix des ouvertures : « optimise
 * des choses qui pourraient prendre plus en facilité et moins de temps,
 * comme cet ajout ».
 *
 * Toutes les cotes de l'application passent par la même feuille de saisie —
 * hauteur sous plafond, hauteur d'un mur, largeur et hauteur d'une
 * menuiserie, allège, position sur le mur. À chaque fois : un clavier
 * numérique, une virgule à placer, sur un chantier, d'une main.
 *
 * Or la moitié de ces cotes ne sont pas des mesures, ce sont des VALEURS DE
 * CATALOGUE. Un passage de porte fait 63, 73, 83 ou 93. Une allège est à 95,
 * ou à 110 au-dessus d'un plan de travail. Un plafond fait 2,50, et 2,70
 * dans l'ancien. Les taper, c'est retaper ce que tout le monde sait.
 *
 * Ce fichier ne décide de rien : il PROPOSE. Le champ reste, et c'est le
 * mètre qui tranche quand le bâtiment n'est pas du catalogue.
 *
 * QUATRE AU PLUS. Au-delà, on relit la liste au lieu de reconnaître sa cote,
 * et la rangée déborde de l'écran d'un téléphone.
 */
import { ficheDe, type CleModele } from '../geometry/modelesOuvertures';
import type { LargeurProposee } from '../geometry/placeDesOuvertures';

export type Nature = 'door' | 'window' | 'opening';

/**
 * Les largeurs de passage du commerce.
 *
 * Une porte : les quatre blocs-portes qu'on trouve en négoce — 63 pour un
 * WC, 73 pour une chambre, 83 pour un séjour ou une porte accessible, 93
 * pour une entrée. Une fenêtre se compte autrement : par vantail. Une baie
 * libre est un passage maçonné, elle n'a pas de dormant qui la contraigne.
 */
export function largeursCourantes(n: Nature): number[] {
  if (n === 'door') return [0.63, 0.73, 0.83, 0.93];
  if (n === 'window') return [0.6, 0.8, 1, 1.2];
  return [0.9, 1.2, 1.4, 1.8];
}

/**
 * Les largeurs d'un MODÈLE du catalogue : une porte double proposait 63, 73,
 * 83 et 93 — les largeurs d'un seul vantail.
 */
export function largeursDuModele(cle: CleModele): number[] {
  if (cle === 'double') return [1.26, 1.46, 1.66];
  // Au-delà d'un mètre, deux vantaux ; au-delà de 1,30, deux panneaux.
  if (cle === 'vitree') return [0.73, 0.83, 0.93, 1.46];
  // Les caissons du commerce : de 63 à 93, et les doubles.
  if (cle === 'coulissante' || cle === 'galandage') return [0.63, 0.73, 0.83, 0.93, 1.46, 1.66];
  if (cle === 'entree') return [0.8, 0.9, 1];
  if (cle === 'hublot') return [0.4, 0.5, 0.6, 0.8];
  if (cle === 'portefenetre') return [0.8, 1.2, 1.4, 1.6];
  if (cle === 'baie2') return [1.8, 2.1, 2.4, 3];
  if (cle === 'baie3') return [2.7, 3, 3.6];
  if (cle === 'placard') return [1.2, 1.5, 1.8, 2.4];
  if (cle === 'garage') return [2.4, 2.5, 3, 5];
  return largeursCourantes(ficheDe(cle).type);
}

/**
 * Les hauteurs de menuiserie.
 *
 * Une porte fait 204 sous linteau ; 215 se rencontre dans le neuf. Une
 * fenêtre suit son allège : 60 pour une fenêtre de salle de bain, 95 et 115
 * pour les courantes, 135 quand elle descend bas. Une baie va du passage
 * (204, 210) au toute-hauteur (250).
 */
export function hauteursCourantes(n: Nature): number[] {
  if (n === 'door') return [2.04, 2.15];
  if (n === 'window') return [0.6, 0.95, 1.15, 1.35];
  return [2.04, 2.1, 2.5];
}

/**
 * Les allèges.
 *
 * Zéro pour une porte-fenêtre, 45 pour une allège basse (une baie de séjour
 * qu'on voit assis), 95 pour la courante, 110 au-dessus d'un plan de
 * travail de cuisine — et c'est cette dernière qui décide d'une prise
 * dessous ou à côté.
 */
export const ALLEGES_COURANTES = [0, 0.45, 0.95, 1.1];

/**
 * Les hauteurs sous plafond.
 *
 * 2,50 partout depuis les années soixante ; 2,70 et au-delà dans l'ancien ;
 * 2,60 dans les logements des années 2000. La quatrième, 2,40, est celle de
 * l'étage d'une maison récente (revue « Léa » : elle manquait, et 2,30 —
 * une sous-pente — se tape à la main).
 */
export const HAUTEURS_SOUS_PLAFOND = [2.4, 2.5, 2.6, 2.7];

/**
 * Une cote, telle qu'elle se lit sur une pastille et telle qu'elle entre
 * dans le champ.
 *
 * Le LIBELLÉ parle la langue du métier : une menuiserie se commande en
 * centimètres — « 83 », pas « 0,83 m » —, un plafond se dit en mètres. La
 * VALEUR est celle du champ, dans la MÊME unité : « 0,93 m » au-dessus de
 * « 63 73 83 » obligeait à convertir (superviseur design, 02/01/2027).
 */
export interface Pastille {
  label: string;
  value: string;
  /** Elle prend toute la ligne. */
  large?: boolean;
  /** Elle ne tient pas : pourquoi. Pâlie, la toucher le dit et ne change rien. */
  trop?: string;
}

export function pastilles(valeurs: number[], unite: 'cm' | 'm'): Pastille[] {
  return valeurs.map((v) => ({
    label:
      unite === 'cm'
        ? String(Math.round(v * 100))
        : v.toFixed(2).replace('.', ','),
    value: unite === 'cm' ? String(Math.round(v * 100)) : v.toFixed(2).replace('.', ','),
  }));
}

/** Les largeurs d'une porte ou d'une fenêtre, celle qui tient en tête (voir `largeursProposees`). */
export function pastillesDeLargeur(largeurs: LargeurProposee[]): Pastille[] {
  return largeurs.map(({ v, max, trop }) => {
    const [p] = pastilles([v], 'cm');
    return { ...p, ...(max ? { label: `${p.label} cm, le maximum ici`, large: true } : {}), ...(trop ? { trop } : {}) };
  });
}

/*
  LE CATALOGUE DE POSE EST DANS LES PROPOSITIONS — vérifié au banc.

  `COTES_MENUISERIE` pose une porte de 83 ; si 83 ne figurait pas parmi les
  pastilles, l'application se contredirait à un centimètre près. On ne
  recopie donc rien ici : le banc compare les deux listes, et c'est lui qui
  interdit de les laisser diverger.
*/
