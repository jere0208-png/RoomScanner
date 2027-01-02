/**
 * LE TIROIR DES PIÈCES (choix 50) — on touche une pièce, elle s'accroche au
 * plan ; on la glisse vers le haut, elle se pose où l'on veut.
 *
 * Il reste ouvert : un appartement se monte d'affilée, une pièce par appui. La
 * rangée défile de côté ; c'est donc en sortant VERS LE HAUT qu'on prend une
 * pièce. Lâchée sur le tiroir, rien ne se pose. Un appel au milieu du geste la
 * laisse à la dernière place vue.
 */
import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { CroixFermer } from '../../components/CroixFermer';
import { DELAI_EN_LISTE, Presse } from '../../components/Presse';
import { DessinSurMesure, MiniPlan, type RoomModel } from '../../components/RoomChoice';
import { Text } from '../../components/Texte';
import { PLAFOND_TITRE } from '../../components/EnTetePage';
import { PLAFOND_BARRE, radius, themedStyles, useTheme, type Palette } from '../../theme';
import { haptic } from '../../ui/haptic';
import { MODELES_DE_PIECE } from './AddRoomSheet';

type Point = { x: number; y: number };

/**
 * LE DOIGT MONTE, MÊME EN BIAIS : IL PREND LA PIÈCE — superviseur compréhension,
 * 02/01/2027 : sous 45°, la rangée défilait et rien ne se posait. Un balayage de
 * côté reste sous 25° ; au-delà de 30°, on vise le plan. Et cela se décide avant
 * dix points : ensuite l'iPhone a donné le doigt à la rangée, pour de bon.
 */
export const prendLaPiece = (dx: number, dy: number) => dy < -5 && -dy > 0.58 * Math.abs(dx);
/** Lâchée à moins de ces points du départ : c'était un appui, le doigt a tremblé. */
const TREMBLE = 12;

const fr = (v: number) => v.toFixed(2).replace('.', ',');
/** Les vignettes à la même échelle : un WC est un timbre-poste. */
const ECHELLE = 44 / Math.max(...MODELES_DE_PIECE.map((m) => Math.max(m.largeur, m.profondeur)));
const [L_DESSIN, H_DESSIN] = [64, 40];
/** « Salle de bains » entier, même en grand texte. */
const useLargeurDeTuile = () => Math.round(96 * Math.min(PLAFOND_BARRE, Math.max(1, useWindowDimensions().fontScale)));

interface Prise {
  onPrendre: (m: RoomModel) => void;
  onSuivre: (m: RoomModel, page: Point) => void;
  onLacher: (m: RoomModel, page: Point | null) => void;
}

function TuileAPrendre({ m, pris, onPoser, ...prise }: { m: RoomModel; pris: boolean; onPoser: (m: RoomModel) => void } & Prise) {
  const c = useTheme();
  const s = getStyles(c);
  const largeur = useLargeurDeTuile();
  // Le responder naît une fois : ce qui change passe par la référence, sinon il perd le doigt qu'il tenait.
  const live = useRef({ ...prise, onPoser });
  live.current = { ...prise, onPoser };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_e, g) => g.numberActiveTouches === 1 && prendLaPiece(g.dx, g.dy),
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: (e) => {
          haptic('leger');
          live.current.onPrendre(m);
          live.current.onSuivre(m, { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY });
        },
        onPanResponderMove: (e) => live.current.onSuivre(m, { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }),
        onPanResponderRelease: (e, g) => {
          live.current.onLacher(m, { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY });
          if (Math.hypot(g.dx, g.dy) < TREMBLE) live.current.onPoser(m);
        },
        onPanResponderTerminate: () => live.current.onLacher(m, null),
      }),
    [m],
  );
  const cotes = `${fr(m.largeur)} × ${fr(m.profondeur)}`;
  return (
    <View {...pan.panHandlers} style={pris && s.prise}>
      <Presse
        style={[s.tuile, { width: largeur }]}
        accessibilityRole="button"
        accessibilityLabel={`${m.nom}, ${cotes} m`}
        accessibilityHint="S’accroche au plan, avec sa porte et sa fenêtre."
        unstable_pressDelay={DELAI_EN_LISTE}
        onPress={() => onPoser(m)}>
        <MiniPlan largeur={m.largeur} profondeur={m.profondeur} echelle={ECHELLE} c={c} W={L_DESSIN} H={H_DESSIN} />
        <Mots nom={m.nom} sous={cotes} />
      </Presse>
    </View>
  );
}

function Mots({ nom, sous }: { nom: string; sous: string }) {
  const s = getStyles(useTheme());
  return (
    <>
      <Text style={s.nom} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE} adjustsFontSizeToFit minimumFontScale={0.8}>
        {nom}
      </Text>
      <Text style={s.cotes} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE} adjustsFontSizeToFit minimumFontScale={0.8}>
        {sous}
      </Text>
    </>
  );
}

export function TiroirDesPieces({
  bas,
  contreUnMur,
  auPlan,
  onPoser,
  onSuivre,
  onLacher,
  onSurMesure,
  onFermer,
  onHauteur,
}: {
  /** La marge du bas de l'écran. */
  bas: number;
  /** Un mur est choisi : la pièce touchée ira contre lui. */
  contreUnMur: boolean;
  /** La pièce tenue se voit déjà sur le plan : la vignette sous le doigt s'efface. */
  auPlan: boolean;
  onPoser: (m: RoomModel) => void;
  /** Le doigt est au-dessus du plan (`null` : revenu sur le tiroir). */
  onSuivre: (m: RoomModel, page: Point | null) => void;
  /** `page` `null` : le geste est coupé, elle se pose à la dernière place vue. `'nulle part'` : on y renonce. */
  onLacher: (m: RoomModel, page: Point | 'nulle part' | null) => void;
  onSurMesure: () => void;
  onFermer: () => void;
  onHauteur: (h: number) => void;
}) {
  const c = useTheme();
  const s = getStyles(c);
  const largeur = useLargeurDeTuile();
  const ecran = useWindowDimensions();
  const [prise, setPrise] = useState<{ m: RoomModel; page: Point } | null>(null);
  const haut = useRef(0);
  const dehors = (p: Point) => p.y < ecran.height - haut.current && p.y > 0 && p.x > 0 && p.x < ecran.width;
  const gestes: Prise = {
    onPrendre: () => {},
    onSuivre: (m, page) => {
      setPrise({ m, page });
      onSuivre(m, dehors(page) ? page : null);
    },
    onLacher: (m, page) => {
      setPrise(null);
      onLacher(m, page && !dehors(page) ? 'nulle part' : page);
    },
  };
  return (
    <>
      <View
        style={[s.tiroir, { paddingBottom: bas + 10 }]}
        testID="tiroir-des-pieces"
        onLayout={(e) => {
          haut.current = e.nativeEvent.layout.height;
          onHauteur(haut.current);
        }}>
        <View style={s.tete}>
          <View style={s.titres}>
            <Text style={s.titre} accessibilityRole="header" maxFontSizeMultiplier={PLAFOND_TITRE}>
              Ajouter une pièce
            </Text>
            <Text style={s.sousTitre} maxFontSizeMultiplier={PLAFOND_TITRE}>
              {contreUnMur ? 'Contre le mur choisi, ou glissez-la sur le\u00A0plan.' : 'Touchez-la, ou glissez-la sur le\u00A0plan.'}
            </Text>
          </View>
          <CroixFermer onFermer={onFermer} />
        </View>
        <ScrollView
          horizontal
          scrollEnabled={!prise}
          showsHorizontalScrollIndicator={false}
          alwaysBounceVertical={false}
          contentContainerStyle={s.rangee}>
          {MODELES_DE_PIECE.map((m) => (
            <TuileAPrendre key={m.nom} m={m} pris={prise?.m === m} onPoser={onPoser} {...gestes} />
          ))}
          <Presse
            style={[s.tuile, { width: largeur }]}
            accessibilityRole="button"
            accessibilityLabel="Sur mesure"
            accessibilityHint="À vos dimensions"
            unstable_pressDelay={DELAI_EN_LISTE}
            onPress={onSurMesure}>
            <DessinSurMesure c={c} W={L_DESSIN} H={H_DESSIN} />
            <Mots nom="Sur mesure" sous="Vos mesures" />
          </Presse>
        </ScrollView>
      </View>
      {prise && !auPlan ? (
        <View pointerEvents="none" style={[s.fantome, { left: prise.page.x - 48, top: prise.page.y - 84 }]}>
          <MiniPlan largeur={prise.m.largeur} profondeur={prise.m.profondeur} echelle={ECHELLE} c={c} W={L_DESSIN} H={H_DESSIN} />
          <Mots nom={prise.m.nom} sous={`${fr(prise.m.largeur)} × ${fr(prise.m.profondeur)}`} />
        </View>
      ) : null}
    </>
  );
}

const getStyles = themedStyles((c: Palette) => {
  const tuile = {
    minWidth: 96,
    alignItems: 'center' as const,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: radius.md,
  };
  return StyleSheet.create({
    tiroir: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingTop: 14,
      backgroundColor: c.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      shadowColor: '#0B0D12',
      shadowOpacity: 0.16,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: -2 },
      elevation: 12,
    },
    tete: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 18, gap: 10 },
    titres: { flex: 1 },
    titre: { color: c.ink, fontSize: 18, fontWeight: '700', letterSpacing: -0.2 },
    sousTitre: { color: c.inkSoft, fontSize: 14, marginTop: 1 },
    rangee: { paddingHorizontal: 18, paddingTop: 12, gap: 8 },
    tuile: { ...tuile, backgroundColor: c.surfaceSunken },
    prise: { opacity: 0.35 },
    nom: { color: c.ink, fontSize: 13.5, fontWeight: '600', marginTop: 6 },
    cotes: { color: c.inkSoft, fontSize: 11.5, fontWeight: '600' },
    fantome: { ...tuile, position: 'absolute', backgroundColor: c.surface, borderWidth: 1, borderColor: c.blue },
  });
});
