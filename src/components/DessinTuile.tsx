/**
 * LE DESSIN D'UNE TUILE DE L'ACCUEIL — au trait, ton sur ton.
 *
 * Relevé du patron : « dans les tuiles il y a trop d'espace […] revoir le
 * design de ces tuiles pour quelque chose de mieux construit ». Une pastille
 * de trente points perdue en haut d'un grand aplat ne tenait rien. Le dessin
 * prend cette place et montre ce qu'on obtient : une pièce visée par la
 * caméra, un plan qu'on trace au crayon, un logement meublé, des feuilles rangées.
 * Il ne porte aucune information : la synthèse vocale l'ignore.
 */
import React from 'react';
import Svg, { Path } from 'react-native-svg';

/** Le trait, en points d'écran : le même à toutes les tailles de dessin. */
const TRAIT = 2.4;

/** Dans un cadre de 96 × 72, calé à gauche comme le titre. */
const TRAITS = {
  scan: 'M2 14V5a3 3 0 0 1 3-3h9M82 2h9a3 3 0 0 1 3 3v9M94 58v9a3 3 0 0 1-3 3h-9M14 70H5a3 3 0 0 1-3-3v-9M48 11l30 14v23L48 62 18 48V25ZM48 11v23m0 0 30 14M48 34 18 48',
  dessin: 'M2 8h92M2 3v10M94 3v10M94 30v-6H2v46h50M54 68l4.2-12.7 22.7-22.6 8.5 8.4-22.7 22.6ZM75.2 38.3l8.5 8.5',
  exemple: 'M2 2h92v68H2ZM52 2v22M52 40v30M52 33h42M12 12h18a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H12ZM64 60V48a3 3 0 0 1 3-3h13a3 3 0 0 1 3 3v12ZM33 52a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  plans: 'M22 2h66a6 6 0 0 1 6 6v42M12 12h66a6 6 0 0 1 6 6v42M8 22h60a6 6 0 0 1 6 6v36a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6V28a6 6 0 0 1 6-6ZM14 32h48v28H14ZM33 60V46M33 38v-6M33 46h29',
} as const;

export type CleDessin = keyof typeof TRAITS;

export function DessinTuile({ quoi, trait, hauteur }: { quoi: CleDessin; trait: string; hauteur: number }) {
  return (
    <Svg width={(hauteur * 96) / 72} height={hauteur} viewBox="0 0 96 72">
      <Path d={TRAITS[quoi]} stroke={trait} strokeWidth={(TRAIT * 72) / hauteur} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
