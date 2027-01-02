/**
 * UN LOGEMENT EN PETIT — sa maquette, meublée, sans un mot. Toutes sont à la
 * même échelle : on voit lequel est grand avant de lire. Images faites depuis
 * l'app (`tools/essai-web/vignettes-logements.js`) : au trait, à cette taille,
 * on ne voyait pas qu'ils étaient meublés.
 */
import React from 'react';
import { Image, View } from 'react-native';
import type { CleDeLogement } from '../data/logements';
import { estSombre, useTheme } from '../theme';

/** Ceux de « Dessiner » : les logements tout prêts, et l'appartement d'exemple. */
export type CleDeVignette = CleDeLogement | 'exemple';

const IMAGES: Record<CleDeVignette, { clair: number; sombre: number }> = {
  studio: { clair: require('../assets/logements/studio-clair.png'), sombre: require('../assets/logements/studio-sombre.png') },
  t2: { clair: require('../assets/logements/t2-clair.png'), sombre: require('../assets/logements/t2-sombre.png') },
  t3: { clair: require('../assets/logements/t3-clair.png'), sombre: require('../assets/logements/t3-sombre.png') },
  exemple: { clair: require('../assets/logements/exemple-clair.png'), sombre: require('../assets/logements/exemple-sombre.png') },
};
/** La place du plus grand : les noms restent alignés à côté de toutes. */
const HAUTEUR = 51;
const LARGEUR = 62;

export function VignetteLogement({ cle }: { cle: CleDeVignette }) {
  const c = useTheme();
  return (
    <View style={{ height: HAUTEUR, width: LARGEUR, alignItems: 'center', justifyContent: 'center' }}>
      <Image source={IMAGES[cle][estSombre(c) ? 'sombre' : 'clair']} accessibilityElementsHidden importantForAccessibility="no" />
    </View>
  );
}
