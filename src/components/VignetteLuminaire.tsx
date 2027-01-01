/** L'image d'un luminaire, calculée après la première image de la feuille (voir `VignetteMeuble`). */
import React, { useEffect, useState } from 'react';
import { Image, PixelRatio, StyleSheet, View } from 'react-native';
import type { LuminaireComplet } from '../geometry/luminaires';
import { vignetteDuLuminaire, vignetteDuLuminaireEnCache } from '../geometry/vignetteLuminaire';
import { apresLaPremiereImage } from '../ui/fileVignettes';

export function VignetteLuminaire({
  luminaire,
  largeur,
  hauteur,
  devant = false,
  deFace = false,
}: {
  luminaire: LuminaireComplet;
  /** En points d'écran. */
  largeur: number;
  hauteur: number;
  /** Calculée avant les autres : celle qu'on règle. */
  devant?: boolean;
  /** De face plutôt que de biais. */
  deFace?: boolean;
}) {
  const finesse = Math.min(2, PixelRatio.get() || 1);
  const [lw, lh] = [Math.round(largeur * finesse), Math.round(hauteur * finesse)];
  const [uri, setUri] = useState<string | null>(() => vignetteDuLuminaireEnCache(luminaire, lw, lh, deFace));
  const cle = `${JSON.stringify(luminaire)}|${lw}|${lh}|${deFace}`;
  useEffect(() => {
    const deja = vignetteDuLuminaireEnCache(luminaire, lw, lh, deFace);
    if (deja) {
      setUri(deja);
      return;
    }
    let vivant = true;
    const annuler = apresLaPremiereImage(() => vivant && setUri(vignetteDuLuminaire(luminaire, lw, lh, deFace)), devant);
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
