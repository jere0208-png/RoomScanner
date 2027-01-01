/**
 * LES ICÔNES DE L'ACCUEIL — un trait de 1,5 point quelle que soit leur taille.
 *
 * Modèle choisi par le patron (maquette du 29/12) : un trait mince et régulier
 * dans un rond blanc. Les icônes pleines du reste de l'app pesaient trop dans
 * une page qui n'a que quatre gestes. Elles sont muettes : c'est le bouton
 * qui les porte que la synthèse vocale nomme.
 */
import React from 'react';
import Svg, { Path } from 'react-native-svg';

const DOSSIER = 'M3 7a2.5 2.5 0 0 1 2.5-2.5h3.2a2 2 0 0 1 1.6.8l.9 1.2a2 2 0 0 0 1.6.8h5.7A2.5 2.5 0 0 1 21 9.8v7.2a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17Z';

const TRAITS = {
  /** Une pièce, dans le viseur de la caméra. */
  scanner:
    'M3 7.5V5.5A2.5 2.5 0 0 1 5.5 3h2M16.5 3h2A2.5 2.5 0 0 1 21 5.5v2M21 16.5v2a2.5 2.5 0 0 1-2.5 2.5h-2M7.5 21h-2A2.5 2.5 0 0 1 3 18.5v-2M12 6.8l4.6 2.6v5.2L12 17.2l-4.6-2.6V9.4ZM12 12v5.2M12 12l4.6-2.6M12 12 7.4 9.4',
  /** Un plan que le crayon termine. */
  dessiner: 'M20.5 8.5v-3a2 2 0 0 0-2-2h-13a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h3M3.5 10.5h7v-7M12 20.8l.9-3.5 6-6a1.8 1.8 0 0 1 2.6 2.6l-6 6Z',
  /** Un dossier. */
  plans: DOSSIER,
  /** Un dossier de plus : le même, un petit « + » dedans (voir « Mes plans »). */
  nouveauDossier: `${DOSSIER}M12 10.8v5.4M9.3 13.5h5.4`,
  /** Un plan : des murs, deux passages. Le dossier, lui, en contient plusieurs. */
  plan: 'M5.5 3.5h13a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2ZM3.5 11.5h4M11.5 3.5v8h2M17.5 11.5h3M11.5 16v4.5',
  /** Un rouleau de peintre. */
  decorer: 'M5 3.5h11a1.5 1.5 0 0 1 1.5 1.5v3A1.5 1.5 0 0 1 16 9.5H5A1.5 1.5 0 0 1 3.5 8V5A1.5 1.5 0 0 1 5 3.5ZM17.5 6.5H19A1.8 1.8 0 0 1 20.8 8.3v2.4a1.8 1.8 0 0 1-1.8 1.8h-7a1.8 1.8 0 0 0-1.8 1.8v1.2M9.2 15.5h2a1 1 0 0 1 1 1v3.2a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-3.2a1 1 0 0 1 1-1Z',
  /** Quelqu'un qui marche : la visite, comme le bouton « Visiter » du plan. */
  visiter: 'M13.2 2.9a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4ZM12.6 9l-3.1 1.6-1 3M12.6 9l-1.1 5.2 3.2 2.6 1.1 4.2M11.5 14.2l-1 3.4L7.6 21M12.6 9l2.3 2.9 2.9 1',
  /** Un fauteuil. */
  meubler: 'M6.2 10.4V7.5A2.5 2.5 0 0 1 8.7 5h6.6a2.5 2.5 0 0 1 2.5 2.5v2.9M5 10.4a1.8 1.8 0 0 1 1.8 1.8v2h10.4v-2a1.8 1.8 0 1 1 2.8 1.5v2.8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2.8a1.8 1.8 0 0 1 1-3.3ZM7 18.5V20M17 18.5V20',
  chercher: 'M10.8 4a6.8 6.8 0 1 0 0 13.6 6.8 6.8 0 0 0 0-13.6ZM15.8 15.8 20.5 20.5',
  envoyer: 'M12 15V3.5M7.8 7.4 12 3.3l4.2 4.1M5 12v6a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 18v-6',
  jeter: 'M4 6.5h16M9 6.5V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v1.5M6 6.5l.8 12a2 2 0 0 0 2 1.9h6.4a2 2 0 0 0 2-1.9l.8-12M10 11v5M14 11v5',
  aide: 'M4 20l1.3-3.6A8.5 8.5 0 1 1 8 19.2ZM9.7 9.6a2.4 2.4 0 1 1 3.6 2.1c-.8.5-1.3.9-1.3 1.8M12 16.2h.01',
  exemple: 'M3.5 10.8 12 4l8.5 6.8M5.5 9.3V18a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V9.3M9.8 20v-5.2h4.4V20',
  cube: 'M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9ZM12 12v9M12 12l7.8-4.5M12 12 4.2 7.5',
  eclair: 'M13 3 5 13.5h6L10.5 21 19 10.5h-6.2Z',
  reglages: 'M4 7.5h9M17.5 7.5H20M4 16.5h2.5M11 16.5h9M15.2 5.2a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6ZM8.8 14.2a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6Z',
  cadenas: 'M7 10.5h10a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-5.5a2 2 0 0 1 2-2ZM8 10.5V7.8a4 4 0 0 1 8 0v2.7',
} as const;

export type CleIcone = keyof typeof TRAITS;

export function IconeAccueil({ quoi, couleur, taille = 26 }: { quoi: CleIcone; couleur: string; taille?: number }) {
  return (
    <Svg width={taille} height={taille} viewBox="0 0 24 24">
      <Path d={TRAITS[quoi]} stroke={couleur} strokeWidth={36 / taille} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
