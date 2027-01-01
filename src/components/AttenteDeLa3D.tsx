/**
 * LA 3D SE PRÉPARE, ET LE PLAN LE DIT — « 3D » s'allumait, rien ne bougeait : deux
 * lecteurs sur deux ont cru que c'était fini, et que la 3D était un plan à plat.
 * Les pièces respirent, comme sur le voile de la visite, et un mot reste jusqu'à
 * l'image (votes du 01/01/2027).
 *
 * La teinte se pose PAR-DESSUS le plan, sans le redessiner : à son plus fort, les
 * meubles gris et les symboles rouges se lisent encore (voir l'épreuve).
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { PLAFOND_BARRE, estSombre, ombreBouton, radius, themedStyles, useTheme, type Palette } from '../theme';
import type { Pt } from '../geometry/floorplan';
import { useReduceMotion } from '../ui/useReduceMotion';
import type { CadrageDuPlan } from '../ui/vueMaquette';
import { Presse } from './Presse';
import { Text } from './Texte';

/** Le plus fort de la respiration. Le plus faible est le plan nu. */
export const TEINTE_DE_L_ATTENTE = {
  clair: { couleur: '#0062F4', voile: 0.25 },
  sombre: { couleur: '#8AB0FF', voile: 0.22 },
};

export const PREPARATION_DE_LA_3D = 'Préparation de la 3D…';
export const LA_3D_TARDE = 'La 3D prend plus de temps que prévu.';

export const PiecesQuiRespirent = React.memo(function PiecesQuiRespirent({
  cadrage,
  pieces,
}: {
  /** Là où le plan est dessiné à l'instant ; il ne bouge plus tant qu'on attend. */
  cadrage: CadrageDuPlan;
  pieces: Pt[][];
}) {
  const teinte = TEINTE_DE_L_ATTENTE[estSombre(useTheme()) ? 'sombre' : 'clair'];
  const reduit = useReduceMotion();
  const souffle = useRef(new Animated.Value(reduit ? 0.5 : 0)).current;
  useEffect(() => {
    if (reduit) {
      souffle.setValue(0.5);
      return;
    }
    const vers = (toValue: number) => Animated.timing(souffle, { toValue, duration: 700, useNativeDriver: true });
    const boucle = Animated.loop(Animated.sequence([vers(1), vers(0)]));
    boucle.start();
    return () => boucle.stop();
  }, [reduit, souffle]);
  const d = useMemo(
    () =>
      pieces
        .map((pts) => `${pts.map((p, i) => { const q = cadrage.toPx(p); return `${i === 0 ? 'M' : 'L'}${q.x} ${q.y}`; }).join(' ')} Z`)
        .join(' '),
    [pieces, cadrage],
  );
  return (
    <Animated.View testID="pieces-qui-respirent" pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: souffle }]}>
      <Svg style={StyleSheet.absoluteFill}>
        <Path d={d} fill={teinte.couleur} fillOpacity={teinte.voile} />
      </Svg>
    </Animated.View>
  );
});

/** Sous le plan ; et s'il descend trop bas, juste au-dessus des outils. */
export function MotDeLAttente({
  cadrage,
  pieces,
  bas,
  tarde,
  onRester,
}: {
  cadrage: CadrageDuPlan;
  pieces: Pt[][];
  /** Ce que tiennent les outils, au bas de l'écran. */
  bas: number;
  tarde: boolean;
  onRester: () => void;
}) {
  const styles = getStyles(useTheme());
  const [cadre, setCadre] = useState(0);
  const [haut, setHaut] = useState(0);
  const pied = useMemo(() => Math.max(0, ...pieces.flat().map((p) => cadrage.toPx(p).y)), [pieces, cadrage]);
  const sous = pied + 30;
  const top = cadre > 0 && haut > 0 ? Math.max(0, Math.min(sous, cadre - bas - haut - 12)) : sous;
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.zone]} onLayout={(e) => setCadre(e.nativeEvent.layout.height)}>
      <View
        testID="attente-de-la-3d"
        style={[styles.carte, tarde && styles.carteHaute, { top }]}
        onLayout={(e) => setHaut(e.nativeEvent.layout.height)}>
        <Text style={styles.mot} maxFontSizeMultiplier={PLAFOND_BARRE}>{tarde ? LA_3D_TARDE : PREPARATION_DE_LA_3D}</Text>
        {tarde && (
          <Presse accessibilityRole="button" accessibilityLabel="Rester en 2D" hitSlop={6} style={styles.bouton} onPress={onRester}>
            <Text style={styles.boutonTexte} maxFontSizeMultiplier={PLAFOND_BARRE}>Rester en 2D</Text>
          </Presse>
        )}
      </View>
    </View>
  );
}

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    // Au-dessus du plan et de la maquette (voir `planPose`).
    zone: { zIndex: 5, alignItems: 'center' },
    carte: {
      position: 'absolute',
      maxWidth: 340,
      paddingHorizontal: 20,
      paddingVertical: 11,
      borderRadius: radius.lg,
      backgroundColor: c.surface,
      alignItems: 'center',
      ...ombreBouton,
    },
    carteHaute: { paddingVertical: 14, gap: 12 },
    mot: { color: c.ink, fontSize: 15, lineHeight: 20, fontWeight: '600', textAlign: 'center' },
    bouton: { minHeight: 44, paddingHorizontal: 22, borderRadius: radius.pill, backgroundColor: c.blue, justifyContent: 'center' },
    boutonTexte: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  }),
);
