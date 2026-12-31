import React, { useEffect, useState } from 'react';
import { EnTetePage, PLAFOND_TITRE } from '../components/EnTetePage';
import { RetourGlisse } from '../components/RetourGlisse';
import {
  Linking,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from '../components/Texte';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RoomScan } from 'react-native-room-scan';
import { radius, shadowCard, themedStyles, useTheme, type Palette } from '../theme';
import { useScanStore } from '../store/scanStore';
import { useRoomScan } from '../native/useRoomScan';
import { Presse } from '../components/Presse';

function CameraGlyph({ size = 72, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 72 72">
      <Rect x={8} y={20} width={56} height={38} rx={10} stroke={color} strokeWidth={4} fill="none" />
      <Path d="M26 20 l4 -7 h12 l4 7" stroke={color} strokeWidth={4} strokeLinejoin="round" fill="none" />
      <Circle cx={36} cy={39} r={11} stroke={color} strokeWidth={4} fill="none" />
    </Svg>
  );
}

/**
 * Page dédiée : l'accès caméra est indispensable au scan.
 * Sans autorisation, on ne va pas plus loin.
 */
export function CameraScreen() {
  const setScreen = useScanStore((s) => s.setScreen);
  const { begin } = useRoomScan();
  const c = useTheme();
  const styles = getStyles(c);
  // Le haut suit la marge de l'iPhone, comme l'écran du scan (58 points en dur
  // mordaient sur l'heure des iPhone Pro récents).
  const marges = useSafeAreaInsets();
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    // Si l'utilisateur revient des Réglages avec la caméra accordée, on part.
    RoomScan.cameraStatus().then((s) => {
      if (s === 'granted') begin();
      else if (s === 'denied') setDenied(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ask = async () => {
    const status = await RoomScan.cameraStatus();
    if (status === 'granted') return begin();
    if (status === 'undetermined') {
      const ok = await RoomScan.requestCamera();
      if (ok) return begin();
      setDenied(true);
      return;
    }
    // Refusée précédemment : seul le réglage système peut la rouvrir.
    Linking.openSettings();
  };

  return (
    <RetourGlisse onRetour={() => setScreen('home')} style={[styles.container, { paddingTop: marges.top, paddingBottom: marges.bottom + 12 }]}>
      <EnTetePage onRetour={() => setScreen('home')} />

      <View style={styles.body}>
        <View style={styles.glyphCard}>
          <CameraGlyph color={c.blue} />
        </View>
        <Text accessibilityRole="header" style={styles.title} maxFontSizeMultiplier={PLAFOND_TITRE}>Accès à la caméra</Text>
        <Text style={styles.text} maxFontSizeMultiplier={PLAFOND_TEXTE}>
          Le scan se fait avec la caméra.{'\n'}Aucune image n’est envoyée.
        </Text>
        {/*
          LE BON GESTE, DIT UNE FOIS, sur la seule page vue avant le premier
          scan — pas de tutoriel : une phrase. Un seul passage de pièce en
          pièce donne le plan le mieux aligné. Accès refusé, une seule chose
          compte : le chemin des Réglages prend la place du conseil.
        */}
        {denied ? (
          <Text style={styles.deniedText} maxFontSizeMultiplier={PLAFOND_TEXTE}>Autorisez-la dans les Réglages.</Text>
        ) : (
          <Text style={styles.geste} maxFontSizeMultiplier={PLAFOND_TEXTE}>Passez de pièce en pièce, sans terminer.</Text>
        )}
      </View>

      <Presse style={styles.cta} accessibilityRole="button" onPress={ask}>
        <Text style={styles.ctaText} maxFontSizeMultiplier={PLAFOND_TITRE}>
          {denied ? 'Ouvrir les Réglages' : 'Autoriser la caméra'}
        </Text>
      </Presse>
      {!denied && <Text style={styles.hint} maxFontSizeMultiplier={PLAFOND_TEXTE}>Le scan démarre dès que l’accès est accordé.</Text>}
    </RetourGlisse>
  );
}

/** La page ne défile pas : au double, « Autorisez-la dans les Réglages » passait sous le bouton. */
const PLAFOND_TEXTE = 1.6;

const getStyles = themedStyles((c: Palette) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: c.bg,
  },
  body: { flex: 1, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  glyphCard: {
    width: 120,
    height: 120,
    borderRadius: 32,
    backgroundColor: c.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 26,
    ...shadowCard,
  },
  title: { color: c.ink, fontSize: 25, fontWeight: '700', letterSpacing: -0.4, textAlign: 'center' },
  text: {
    color: c.inkSoft,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 12,
  },
  geste: {
    color: c.ink,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 12,
    fontWeight: '600',
  },
  deniedText: {
    color: c.dangerTexte,
    fontSize: 13.5,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 16,
    fontWeight: '600',
  },
  cta: {
    marginHorizontal: 20,
    backgroundColor: c.blue,
    borderRadius: radius.pill,
    paddingVertical: 17,
    alignItems: 'center',
    shadowColor: c.blue,
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  ctaText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  hint: {
    color: c.inkFaint,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 12,
  },
}));
