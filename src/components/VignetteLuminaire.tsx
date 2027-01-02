/** L'image d'un luminaire, calculée après la première image de la feuille (voir `VignetteMeuble`). */
import React, { useEffect, useState } from 'react';
import { Image, PixelRatio, StyleSheet, View } from 'react-native';
import type { LuminaireComplet } from '../geometry/luminaires';
import { vignetteDuLuminaire, vignetteDuLuminaireEnCache } from '../geometry/vignetteLuminaire';
import { estSombre, useTheme } from '../theme';
import { apresLaPremiereImage } from '../ui/fileVignettes';

export function VignetteLuminaire({
  luminaire,
  largeur,
  hauteur,
  devant = false,
  deFace = false,
  caseClaire = false,
}: {
  luminaire: LuminaireComplet;
  /** En points d'écran. */
  largeur: number;
  hauteur: number;
  /** Calculée avant les autres : celle qu'on règle. */
  devant?: boolean;
  /** De face plutôt que de biais. */
  deFace?: boolean;
  /** Sa case reste claire en thème sombre : ses noirs restent noirs. */
  caseClaire?: boolean;
}) {
  // En thème sombre, ses noirs se détachent de la case, comme ceux des meubles.
  const sombre = estSombre(useTheme()) && !caseClaire;
  const finesse = Math.min(2, PixelRatio.get() || 1);
  const [lw, lh] = [Math.round(largeur * finesse), Math.round(hauteur * finesse)];
  const [uri, setUri] = useState<string | null>(() => vignetteDuLuminaireEnCache(luminaire, lw, lh, deFace, sombre));
  const cle = `${JSON.stringify(luminaire)}|${lw}|${lh}|${deFace}|${sombre}`;
  useEffect(() => {
    const deja = vignetteDuLuminaireEnCache(luminaire, lw, lh, deFace, sombre);
    if (deja) {
      setUri(deja);
      return;
    }
    let vivant = true;
    const annuler = apresLaPremiereImage(() => vivant && setUri(vignetteDuLuminaire(luminaire, lw, lh, deFace, sombre)), devant);
    return () => {
      vivant = false;
      annuler();
    };
    // La clé dit tout ce dont l'image dépend.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);
  return (
    <View style={{ width: largeur, height: hauteur }} pointerEvents="none">
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="contain" accessibilityIgnoresInvertColors /> : null}
    </View>
  );
}
