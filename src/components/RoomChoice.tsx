/**
 * LE CHOIX D'UNE PIÈCE À AJOUTER — des vignettes, pas une liste de pilules.
 *
 * Première version : huit pastilles grises posées deux par deux, qui se
 * touchaient, toutes de la même forme, avec le nom et les cotes empilés
 * dedans. Rien n'y distinguait un WC d'un séjour, et le bouton « Annuler »
 * ressemblait à une neuvième pièce. Le relevé du chantier était juste :
 * « les blocs se touchent, ça manque d'identité et de visuel ».
 *
 * Une pièce, ça a une FORME. Chaque choix porte donc son plan en miniature,
 * à ses vraies proportions — un WC de 1,40 × 1,00 est un timbre-poste, un
 * séjour de 5 × 4 remplit sa vignette — avec le seuil de sa porte dessiné
 * sur le mur du bas. On reconnaît ce qu'on va poser avant d'avoir lu.
 */
import React from 'react';
import { View, useWindowDimensions, type TextStyle } from 'react-native';
import { Text } from './Texte';
import Svg, { Line, Rect } from 'react-native-svg';
import { PLAFOND_BARRE, radius, themedStyles, useTheme, type Palette } from '../theme';
import { Presse } from './Presse';

export interface RoomModel {
  nom: string;
  largeur: number;
  profondeur: number;
}

const fr = (v: number) => v.toFixed(2).replace('.', ',');

/**
 * Le plan de la pièce, en miniature, à ses proportions.
 *
 * La plus grande des pièces proposées remplit la vignette ; les autres se
 * dessinent à la même échelle. C'est ce rapport de taille qui fait qu'on
 * voit la différence entre un dégagement et un séjour sans lire un chiffre.
 */
export function MiniPlan({
  largeur,
  profondeur,
  echelle,
  c,
  W = 92,
  H = 58,
}: {
  largeur: number;
  profondeur: number;
  /** Points par mètre, commune à toutes les vignettes. */
  echelle: number;
  c: Palette;
  W?: number;
  H?: number;
}) {
  const w = Math.max(10, largeur * echelle);
  const h = Math.max(10, profondeur * echelle);
  const x = (W - w) / 2;
  const y = (H - h) / 2;
  // Le seuil : une coupure dans le mur du bas, large de 80 cm au plus.
  const porte = Math.min(w * 0.45, 0.8 * echelle);
  return (
    <Svg width={W} height={H}>
      <Rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={2}
        fill={c.blueSoft}
        stroke={c.blue}
        strokeWidth={2}
      />
      {/* Le seuil, en blanc par-dessus le mur : la pièce a une entrée. */}
      <Line
        x1={x + w / 2 - porte / 2}
        y1={y + h}
        x2={x + w / 2 + porte / 2}
        y2={y + h}
        stroke={c.surface}
        strokeWidth={3}
      />
    </Svg>
  );
}

/** Ce qui n'a pas encore de forme : un cadre en tirets. */
export function DessinSurMesure({ c, W, H }: { c: Palette; W: number; H: number }) {
  return (
    <Svg width={W} height={H}>
      <Rect x={W * 0.17} y={H * 0.15} width={W * 0.66} height={H * 0.7} rx={2} fill="none" stroke={c.inkFaint} strokeWidth={2} strokeDasharray="5 4" />
    </Svg>
  );
}

/** La ligne sous le nom : en grands caractères elle passe à deux lignes, coupée au point, qui ne reste pas pendu. */
function LigneDeTuile({ style, children }: { style: TextStyle; children: string }) {
  const grand = useWindowDimensions().fontScale > 1.05;
  return (
    <Text
      style={style}
      numberOfLines={grand ? 2 : 1}
      maxFontSizeMultiplier={PLAFOND_BARRE}
      adjustsFontSizeToFit={!grand}
      minimumFontScale={0.8}>
      {grand ? children.replace(' · ', '\n') : children}
    </Text>
  );
}

/**
 * UN LOGEMENT À CHOISIR : sa maquette, son nom, ce qu'il contient. Coupé au
 * point, qui ne reste pas pendu en bout de ligne.
 */
export function TuileDeChoix({ dessin, nom, sous, label, onPress }: { dessin: React.ReactNode; nom: string; sous: string; label?: string; onPress: () => void }) {
  const styles = getStyles(useTheme());
  return (
    <Presse style={[styles.carte, styles.carteLogement]} accessibilityRole="button" accessibilityLabel={`${label ?? nom}, ${sous}`} onPress={onPress}>
      {dessin}
      <View style={styles.motsDuLogement}>
        <Text style={styles.nomDuLogement} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE} adjustsFontSizeToFit minimumFontScale={0.8}>
          {nom}
        </Text>
        <Text style={styles.sous} numberOfLines={2} maxFontSizeMultiplier={PLAFOND_BARRE} adjustsFontSizeToFit minimumFontScale={0.8}>
          {sous.replace(' · ', '\n')}
        </Text>
      </View>
    </Presse>
  );
}

export function RoomChoice({
  modeles,
  onChoose,
  onCustom,
  compact = false,
}: {
  modeles: RoomModel[];
  onChoose: (m: RoomModel) => void;
  /** « Sur mesure » : on saisit soi-même la largeur et la profondeur. */
  onCustom: () => void;
  /**
   * Trois par rangée, vignettes plus basses — la page du plan vierge doit
   * tout montrer sans défiler (relevé du patron).
   */
  compact?: boolean;
}) {
  const c = useTheme();
  const styles = getStyles(c);
  // Une seule échelle pour toutes : c'est ce qui rend les tailles
  // comparables d'une vignette à l'autre.
  const plusGrand = Math.max(
    ...modeles.map((m) => Math.max(m.largeur, m.profondeur)),
    1,
  );
  const echelle = (compact ? 36 : 46) / plusGrand;
  // Douze tuiles : sur un petit écran, quatre par rangée, et la page tient sans défiler.
  const ecran = useWindowDimensions();
  const quatre = compact && ecran.height < 700 && ecran.fontScale <= 1.05;
  const W = quatre ? 60 : compact ? 76 : 92;
  const H = compact ? 44 : 58;
  return (
    <View style={styles.grille}>
      {modeles.map((m) => (
        <Presse
          key={m.nom}
          style={[styles.carte, compact && styles.carteCompacte, quatre && styles.carteSerree]}
          accessibilityLabel={m.nom}
          onPress={() => onChoose(m)}>
          <MiniPlan
            largeur={m.largeur}
            profondeur={m.profondeur}
            echelle={echelle}
            c={c}
            W={W}
            H={H}
          />
          <Text style={[styles.nom, quatre && styles.nomSerre]} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE} adjustsFontSizeToFit minimumFontScale={0.8}>
            {m.nom}
          </Text>
          <LigneDeTuile style={styles.cotes}>{`${fr(m.largeur)} × ${fr(m.profondeur)} m`}</LigneDeTuile>
        </Presse>
      ))}
      {/*
        SUR MESURE — parce qu'aucun catalogue ne couvre un chantier.
        Elle ferme la grille, dessinée en tirets : on voit qu'elle n'a pas
        encore de forme, c'est à l'électricien de la donner.
      */}
      <Presse
        style={[styles.carte, compact ? styles.carteCompacte : styles.carteLibre, quatre && styles.carteSerree]}
        accessibilityLabel="Sur mesure"
        onPress={onCustom}>
        <DessinSurMesure c={c} W={W} H={H} />
        <Text style={[styles.nom, quatre && styles.nomSerre]} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE} adjustsFontSizeToFit minimumFontScale={0.8}>
          Sur mesure
        </Text>
        <LigneDeTuile style={styles.cotes}>{quatre ? 'Vos mesures' : 'À vos dimensions'}</LigneDeTuile>
      </Presse>
    </View>
  );
}

const getStyles = themedStyles((c: Palette) => ({
  grille: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    // L'écart entre deux cartes, dans les deux sens : c'est lui qui manquait.
    gap: 10,
    paddingVertical: 4,
  },
  carte: {
    width: '31%' as const,
    minWidth: 104,
    flexGrow: 1,
    alignItems: 'center' as const,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: radius.md,
    backgroundColor: c.surfaceSunken,
    borderWidth: 1,
    borderColor: c.line,
  },
  carteLibre: { backgroundColor: c.surface },
  // Trois par rangée quoi qu'il arrive, sans plancher de largeur.
  carteCompacte: { width: '30%' as const, minWidth: 0, paddingVertical: 8 },
  carteSerree: { width: '22%' as const, paddingHorizontal: 2 },
  /*
    DEUX PAR RANGÉE, LA MAQUETTE À GAUCHE : à trois, debout, l'appartement
    d'exemple demandait une rangée de plus et poussait « Sur mesure » hors de l'écran.
  */
  carteLogement: { width: '45%' as const, minWidth: 0, flexDirection: 'row' as const, gap: 8, paddingVertical: 3, paddingHorizontal: 8 },
  motsDuLogement: { flex: 1, minWidth: 0 },
  nomDuLogement: { color: c.ink, fontSize: 14, fontWeight: '600' as const },
  nom: { color: c.ink, fontSize: 13.5, fontWeight: '600' as const, marginTop: 6 },
  nomSerre: { fontSize: 12 },
  cotes: { color: c.inkFaint, fontSize: 11.5, fontWeight: '600' as const, textAlign: 'center' as const },
  sous: { color: c.inkFaint, fontSize: 11, lineHeight: 14, fontWeight: '600' as const },
}));
