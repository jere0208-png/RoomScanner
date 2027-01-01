/**
 * LA BARRE DU BAS ET LE PANNEAU « AFFICHER ».
 *
 * Choix du patron sur maquette : la colonne de droite rognait le plan, et la
 * partie haute lui prenait deux étages. Tout tient désormais dans une capsule
 * de verre au pied de l'écran, le bouton bleu à côté d'elle ; les calques se
 * règlent dans un panneau posé juste au-dessus.
 *
 * LA BARRE NE DÉFILE PAS — relevé du chantier : un rail qui glisse cache ce
 * qu'il contient. Cinq cases au plus, chacune sa part égale de la largeur.
 */
import React from 'react';
import { Animated, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from './Texte';
import { PLAFOND_BARRE, themedStyles, useTheme, type Palette } from '../theme';
import { BackChevron } from './BackChevron';
import { ECART_DOCK, H_DOCK } from './ToolPill';
import { Presse } from './Presse';
import { Verre } from './Verre';

/** La marge de l'habillage au bord de l'écran. */
export const BORD = 12;

export function BarreDuPlan({
  bas,
  reserve,
  anim,
  elements,
}: {
  /** Ligne de fond : au-dessus de l'indicateur d'accueil. */
  bas: number;
  /** Place tenue à droite par le bouton bleu. */
  reserve: number;
  /** L'échange des outils entre lecture et édition : ils s'effacent, reviennent. */
  anim: Animated.Value;
  elements: React.ReactElement[];
}) {
  const s = getStyles(useTheme());
  return (
    <Verre rayon={H_DOCK / 2} style={[s.barre, { bottom: bas, right: reserve }]}>
      <Animated.View style={[s.cases, { opacity: anim }]}>{elements}</Animated.View>
    </Verre>
  );
}

/**
 * CE QUE LE PLAN MONTRE, à effet immédiat. Un appui à côté referme ; la barre
 * reste touchable dessous, et « Afficher » referme aussi.
 */
export function PanneauAfficher({
  bas,
  titre,
  tuiles,
  suite,
  onSuite,
  onClose,
  onHauteur,
}: {
  bas: number;
  titre: string;
  tuiles: React.ReactElement[];
  /** Ce que la dernière ligne ouvre, en toutes lettres. */
  suite: string;
  onSuite: () => void;
  onClose: () => void;
  onHauteur?: (h: number) => void;
}) {
  const c = useTheme();
  const s = getStyles(c);
  /* PETIT ÉCRAN (iPhone SE) : le panneau cachait le bas des pièces qu'on est
     en train de régler. Des tuiles basses, et pas de titre — le bouton
     « Afficher », allumé dessous, dit déjà la même chose. */
  const petit = useWindowDimensions().height < 700;
  return (
    <>
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel="Fermer « Afficher »"
        onPress={onClose}
      />
      <Verre
        rayon={28}
        style={[s.panneau, petit && s.panneauBas, { bottom: bas + H_DOCK + ECART_DOCK }]}
        onLayout={(e) => onHauteur?.(e.nativeEvent.layout.height)}
        testID="panneau-afficher"
        accessibilityLabel={petit ? titre : undefined}
        accessibilityViewIsModal={false}>
        <View style={s.lecture} pointerEvents="none" />
        {!petit && (
          <Text style={s.titre} accessibilityRole="header">
            {titre}
          </Text>
        )}
        <View style={s.tuiles}>
          {petit ? tuiles.map((x) => React.cloneElement(x as React.ReactElement<{ basse?: boolean }>, { basse: true })) : tuiles}
        </View>
        <Presse style={s.suite} accessibilityRole="button" accessibilityLabel={suite} onPress={onSuite}>
          <Text style={s.suiteTexte} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={PLAFOND_BARRE}>
            {suite}
          </Text>
          <View style={s.chevron}>
            <BackChevron size={16} color={c.inkFaint} />
          </View>
        </Presse>
      </Verre>
    </>
  );
}

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    barre: { position: 'absolute', left: BORD, height: H_DOCK, justifyContent: 'center' },
    cases: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
    panneau: {
      position: 'absolute',
      left: BORD,
      right: BORD,
      maxWidth: 480,
      paddingHorizontal: 10,
      paddingTop: 14,
      paddingBottom: 6,
    },
    panneauBas: { paddingTop: 10 },
    /* On y lit des mots : le verre se trouble un peu plus que sous un bouton. */
    lecture: { ...StyleSheet.absoluteFill, borderRadius: 28, backgroundColor: c.surface, opacity: 0.55 },
    titre: { color: c.ink, fontSize: 16, fontWeight: '700', letterSpacing: -0.2, paddingHorizontal: 8, paddingBottom: 8 },
    tuiles: { flexDirection: 'row', flexWrap: 'wrap' },
    suite: { flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: 8, gap: 8 },
    suiteTexte: { flex: 1, color: c.inkSoft, fontSize: 15 },
    chevron: { transform: [{ rotate: '180deg' }] },
  }),
);
