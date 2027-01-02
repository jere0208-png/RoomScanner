/**
 * LE PLAN VIERGE, EN PAGE ENTIÈRE.
 *
 * Relevé du patron : « dans “dessiner un plan”, on a un petit pop-up alors
 * que la page entière est dispo. Fais une belle page moderne avec les choix,
 * sans avoir besoin de scroller. Utilise cette image (une maison de verre)
 * en tant qu'icône pour l'écran “Plan vierge, ajouter une pièce”. »
 *
 * UN LOGEMENT MEUBLÉ D'ABORD (01/01/2027) : bâtir un T2 pièce par pièce prenait
 * 110 appuis. Deux titres, des tuiles toutes pareilles, rien d'autre.
 *
 * La page montre d'emblée ce que la feuille cachait derrière un bouton : les
 * gabarits de pièce, à leurs proportions (`RoomChoice`), et « Sur mesure ».
 * Son nom est dans l'en-tête de la page, comme partout (`EnTetePage`) : le
 * redire ici en grand, puis redire le bouton en une phrase, faisait trois fois
 * la même chose.
 *
 * SANS ILLUSTRATION — elle dépassait sous la barre d'état et poussait
 * « Sur mesure » hors de l'écran (relevé du patron : « l'icône dépasse,
 * retire-la »). Les gabarits, trois par rangée, tiennent sur un écran.
 */
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../components/Texte';
import { RoomChoice, TuileDeChoix, type RoomModel } from '../../components/RoomChoice';
import { PLAFOND_TITRE } from '../../components/EnTetePage';
import { themedStyles, useTheme, type Palette } from '../../theme';
import { MODELES_DE_PIECE } from './AddRoomSheet';
import { Presse } from '../../components/Presse';
import { VignetteLogement, type CleDeVignette } from '../../components/VignetteLogement';
import { LOGEMENTS } from '../../data/logements';
import { NOM_EXEMPLE } from '../../data/exemple';

/** Celui de l'accueil, « Un T2 de 46 m² » ; son nom entier est dit, la tuile n'en a pas la place. */
const EXEMPLE = { cle: 'exemple' as const, nom: 'Exemple', sous: 'T2 · 46 m²' };

export function PlanViergePage({
  onLogement,
  onChoose,
  onSurMesure,
  onTracer,
}: {
  /** Studio, T2, T3, ou l'appartement d'exemple : ouvert d'un appui, meublé. */
  onLogement: (cle: CleDeVignette) => void;
  onChoose: (m: RoomModel) => void;
  onSurMesure: () => void;
  /**
   * TRACER SES MURS, COIN APRÈS COIN — relevé du patron : « il est difficile
   * de structurer une pièce à partir de rien, en ajoutant des murs ». Une
   * pièce qui n'est pas un rectangle (un L, un pan coupé, une mansarde) se
   * trace ; c'est donc le premier geste offert.
   */
  onTracer?: () => void;
}) {
  const c = useTheme();
  const s = getStyles(c);
  return (
    // Elle tient sur un écran ; en grands caractères, elle défile plutôt que de couper.
    <ScrollView style={s.ecran} contentContainerStyle={s.page} alwaysBounceVertical={false} testID="plan-vierge-page">
      <Text style={s.titre} accessibilityRole="header" maxFontSizeMultiplier={PLAFOND_TITRE}>Un logement meublé</Text>
      <View style={s.rangee}>
        {[...LOGEMENTS(), EXEMPLE].map((l) => (
          <TuileDeChoix
            key={l.cle}
            nom={l.nom}
            label={l.cle === 'exemple' ? NOM_EXEMPLE : undefined}
            sous={l.sous}
            dessin={<VignetteLogement cle={l.cle} />}
            onPress={() => onLogement(l.cle)}
          />
        ))}
      </View>
      <Text style={[s.titre, s.second]} accessibilityRole="header" maxFontSizeMultiplier={PLAFOND_TITRE}>Une pièce</Text>
      {onTracer && (
        <Presse
          style={s.tracer}
          accessibilityRole="button"
          accessibilityLabel="Tracer les murs au doigt"
          onPress={onTracer}>
          <Text style={s.tracerTitre} maxFontSizeMultiplier={PLAFOND_TITRE}>Tracer les murs au doigt</Text>
        </Presse>
      )}
      <RoomChoice
        modeles={MODELES_DE_PIECE}
        onChoose={(m) => onChoose({ ...m, profondeur: Math.min(m.largeur, m.profondeur) })}
        onCustom={onSurMesure}
        compact
      />
    </ScrollView>
  );
}

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    ecran: { flex: 1, alignSelf: 'stretch' },
    page: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 2, paddingBottom: 6, justifyContent: 'center' },
    titre: { color: c.ink, fontSize: 17, lineHeight: 22, fontWeight: '700', marginBottom: 6 },
    second: { marginTop: 12 },
    rangee: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    tracer: {
      alignSelf: 'stretch',
      minHeight: 56,
      borderRadius: 16,
      backgroundColor: c.blue,
      paddingHorizontal: 16,
      paddingVertical: 12,
      justifyContent: 'center',
      marginBottom: 6,
    },
    tracerTitre: { color: '#FFFFFF', fontSize: 17, fontWeight: '700', textAlign: 'center' },
  }),
);
