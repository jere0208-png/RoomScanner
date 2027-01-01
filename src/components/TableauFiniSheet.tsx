/**
 * LA FENÊTRE DU TABLEAU FINI — le coffret dessiné, puis sa légende.
 *
 * Relevé du patron, photo d'un coffret à l'appui : « avoir un rendu visuel
 * du tableau fini réaliste, avec le tableau que l'on a constitué ». Elle
 * s'ouvre en touchant le tableau sur la maquette 3D, depuis la feuille du
 * tableau, ou depuis la fiche du tableau posé sur le plan.
 *
 * Le dessin tient dans la largeur de l'écran et se pince pour lire les
 * étiquettes ; la légende, dessous, les redit en toutes lettres — repère,
 * organe, usage et pièce —, parce qu'une étiquette de quinze millimètres se
 * lit mal sur un téléphone, même agrandie.
 *
 * Tant qu'aucun tableau n'a été constitué, elle montre celui que le plan
 * appelle (`tableauDepuisLePlan`), et le dit.
 */
import React, { useMemo } from 'react';
import { Modal, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { reduireLesAnimations } from '../ui/useReduceMotion';
import { Text } from './Texte';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dimensionsDuCoffret, implanter, type TableauExistant } from '../geometry/existant';
import { etiquettesDuTableau } from '../geometry/tableauFini';
import { placeDeLaFenetre, useFenetreAuRepos } from '../ui/fenetreAuRepos';
import { SOLAIRES } from '../ui/solaires';
import { radius, themedStyles, useTheme, type Palette } from '../theme';
import { EnTetePage } from './EnTetePage';
import { TableauRealiste, tailleDuDessin, teinteDeLEtiquette } from './TableauRealiste';
import { nommerOrgane } from './TableauVivant';
import { Presse } from './Presse';

export function TableauFiniSheet({
  visible,
  tableau,
  projete,
  onClose,
  onModifier,
}: {
  visible: boolean;
  tableau: TableauExistant | null;
  /** Le tableau vient du plan : rien n'a encore été constitué. */
  projete: boolean;
  onClose: () => void;
  /** Ouvre la construction du tableau (la feuille du tableau). */
  onModifier?: () => void;
}) {
  const c = useTheme();
  const s = getStyles(c);
  const marges = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const lecture = useMemo(() => {
    if (!tableau) return null;
    const impl = implanter(tableau);
    const dims = dimensionsDuCoffret({ rangees: impl.rangees, parRangee: impl.parRangee });
    // La largeur du dessin, cotes comprises (voir `TableauRealiste`).
    const largeurMm = Math.round(dims.largeur * 1000) + 42;
    const ordre = [...impl.modules].sort((a, b) => a.rangee - b.rangee || a.debut - b.debut);
    return { impl, ordre, largeurMm, etiquettes: etiquettesDuTableau(tableau) };
  }, [tableau]);
  if (!visible) return null;
  const echelle = lecture ? Math.max(0.6, (width - 40) / lecture.largeurMm) : 1;
  return (
    <Modal visible={visible} animationType={reduireLesAnimations() ? 'fade' : 'slide'} presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={[s.fond, { paddingTop: marges.top }]}>
        <EnTetePage titre="Le tableau" onRetour={onClose} />
        <Text style={s.sous}>
          {projete
            ? 'Projeté d’après le plan — constituez-le pour le garder.'
            : 'Tel que vous l’avez constitué.'}
        </Text>
        {onModifier ? (
          <Presse
            accessibilityRole="button"
            accessibilityLabel={projete ? 'Constituer le tableau' : 'Modifier le tableau'}
            style={s.modifier}
            onPress={onModifier}>
            <Text style={s.modifierTexte}>{projete ? 'Constituer le tableau' : 'Modifier le tableau'}</Text>
          </Presse>
        ) : null}
        <ScrollView contentContainerStyle={{ paddingBottom: marges.bottom + 24 }}>
          {lecture && tableau ? (
            <>
              <DessinQuOnPince key={echelle} tableau={tableau} echelle={echelle} />
              <Text style={s.section}>Légende</Text>
              {lecture.ordre.map(({ depart: d }) => {
                const e = lecture.etiquettes.get(d.id);
                if (!e) return null;
                const detail = [d.usage, d.piece].filter(Boolean).join(' · ');
                return (
                  <View key={d.id} style={s.ligne} accessible accessibilityLabel={`${e.repere}, ${nommerOrgane(d)}${detail ? `, ${detail}` : ''}`}>
                    <View style={[s.pastille, { backgroundColor: `${teinteDeLEtiquette(d)}22` }]}>
                      <Svg width={18} height={18} viewBox="0 0 24 24">
                        <Path d={SOLAIRES[e.icone]} fill={teinteDeLEtiquette(d)} fillRule="evenodd" />
                      </Svg>
                    </View>
                    <View style={s.ligneTextes}>
                      <Text style={s.ligneNom}>{`${e.repere} · ${nommerOrgane(d)}`}</Text>
                      {detail ? <Text style={s.ligneDetail}>{detail}</Text> : null}
                    </View>
                  </View>
                );
              })}
            </>
          ) : (
            <Text style={s.vide}>Aucun tableau à montrer : posez le tableau sur le plan, ou constituez-le.</Text>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

/** Les marges du dessin dans son défilement ; elles grossissent avec lui. */
const MARGE = { x: 20, y: 16 };

/** Le dessin se pince : les étiquettes se lisent de près, redessinées dès que le doigt s'arrête. */
function DessinQuOnPince({ tableau, echelle }: { tableau: TableauExistant; echelle: number }) {
  const c = useTheme();
  const s = getStyles(c);
  const { l, h } = tailleDuDessin(tableau);
  const { fenetre, suivi } = useFenetreAuRepos(l * echelle, h * echelle, MARGE);
  const entier = useMemo(() => <TableauRealiste tableau={tableau} echelle={echelle} />, [tableau, echelle]);
  return (
    <ScrollView
      testID="dessin-du-tableau"
      horizontal
      maximumZoomScale={4}
      minimumZoomScale={1}
      bouncesZoom
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={s.dessin}
      {...suivi}>
      {entier}
      {fenetre ? (
        <View testID="fenetre-nette" pointerEvents="none" style={[placeDeLaFenetre(fenetre, MARGE), { backgroundColor: c.bg }]}>
          <TableauRealiste tableau={tableau} echelle={echelle} fenetre={fenetre} />
        </View>
      ) : null}
    </ScrollView>
  );
}

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    fond: { flex: 1, backgroundColor: c.bg },
    sous: { color: c.inkSoft, fontSize: 13, textAlign: 'center', marginHorizontal: 20 },
    modifier: {
      marginHorizontal: 20,
      marginTop: 12,
      height: 44,
      borderRadius: radius.pill,
      backgroundColor: c.blue,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modifierTexte: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
    dessin: { paddingHorizontal: MARGE.x, paddingTop: MARGE.y },
    section: {
      color: c.inkSoft,
      fontSize: 13,
      fontWeight: '600',
      textTransform: 'uppercase',
      letterSpacing: 0.4,
      marginTop: 18,
      marginBottom: 6,
      marginHorizontal: 20,
    },
    ligne: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 8,
      paddingHorizontal: 20,
    },
    pastille: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
    ligneTextes: { flex: 1 },
    ligneNom: { color: c.ink, fontSize: 15, fontWeight: '600' },
    ligneDetail: { color: c.inkSoft, fontSize: 13, marginTop: 1 },
    vide: { color: c.inkSoft, fontSize: 14, margin: 20 },
  }),
);
