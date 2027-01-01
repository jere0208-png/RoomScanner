/**
 * LA PAGE DE FIN DE SCAN — « Votre plan est prêt », le plan, deux boutons.
 *
 * Demande du patron (30/12/2026) : « je ne vois pas trop l'intérêt d'une
 * notation, on devrait avoir une page très professionnelle présentant le plan
 * avec la possibilité de refaire un scan ou alors de continuer avec
 * celui-ci ». Maquettes acceptées : `fin-1-plan`, `fin-2-3d`, `fin-3-incomplet`.
 *
 * LE PLAN N'EST PAS ICI : c'est celui de `ResultScreen`, dans une carte. Il
 * ne se dessine qu'une fois, et « Continuer » n'attend rien. Ce fichier ne
 * tient que ce qu'il y a autour : le titre, les deux boutons, et la page
 * d'un scan qui n'a vu aucun mur.
 */
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './Texte';
import Svg, { Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hauteurLue, nomDuNiveau } from '../geometry/floorplan';
import { themedStyles, useTheme, type Palette } from '../theme';
import { moinsBonQuAvant, type FinDuScan } from '../store/finDuScan';
import { annoncer } from '../ui/annoncer';
import { ceQuOnRefait } from '../ui/refaire';
import { motPieceACote, titrePieceACote } from '../ui/pieceACote';
import { Presse } from './Presse';
import { PLAFOND_TITRE } from './EnTetePage';

const INSECABLE = '\u00a0';
const enM = (x: number) => x.toFixed(2).replace('.', ',');

/** Ce que la page lit d'une pièce pour en dire le plafond. */
interface PieceLue {
  aire: number;
  plafond: Parameters<typeof hauteurLue>[0];
}

/**
 * LE PLAFOND, S'IL A ÉTÉ MESURÉ — et sur la moitié du plan au moins : une
 * hauteur lue dans la seule entrée ne vaut pas pour le logement. Des pièces
 * de hauteurs différentes se disent de la plus basse à la plus haute.
 */
export function direLePlafond(pieces: readonly PieceLue[]): string | null {
  const lues = pieces.flatMap((p) => {
    const h = hauteurLue(p.plafond);
    return h === undefined ? [] : [{ h, aire: p.aire }];
  });
  const somme = (l: readonly { aire: number }[]) => l.reduce((s, x) => s + x.aire, 0);
  if (lues.length === 0 || somme(lues) < somme(pieces) / 2) return null;
  const bas = Math.min(...lues.map((x) => x.h));
  const haut = Math.max(...lues.map((x) => x.h));
  // À cinq centimètres près, c'est le même plafond : la mesure, pas la maison.
  if (haut - bas <= 0.05) {
    const h = lues.reduce((s, x) => s + x.h * x.aire, 0) / (somme(lues) || 1);
    return `plafond à ${enM(h || bas)} m`;
  }
  return `plafonds de ${enM(bas)} à ${enM(haut)} m`;
}

/** Le titre, la phrase et le rang des boutons : tout ce que la page dit. */
export function motsDeLaFin(
  fin: FinDuScan,
  plan: { pieces: number; surface: string | null; plafond: string | null; traits: number },
): { titre: string; phrase: string; remplace?: string; precision?: string } {
  // Le bouton « Garder le plan d'avant » le dit déjà.
  const remplace = fin.avant && !moinsBonQuAvant(fin) ? { remplace: ceQuOnRefait(fin).ligne } : {};
  // Ce qui est posé à côté se dit toujours, et avant le reste.
  const precision = fin.aCote ? motPieceACote(fin.aCote.length) : fin.incomplet ? undefined : fin.precision;
  const bas = { ...remplace, ...(precision ? { precision } : {}) };
  if (fin.incomplet || fin.phraseDAbord) {
    const un = plan.traits === 1;
    const traits = un ? 'Le trait orange n’a pas été vu.' : 'Les traits orange n’ont pas été vus.';
    // Sans trait calculable, on n'en parle pas : on dit ce qu'on sait.
    return {
      titre: fin.titre ?? (plan.traits > 0 ? (un ? 'Il manque un mur' : 'Il manque des murs') : 'Une pièce n’est pas fermée'),
      phrase: plan.traits > 0 && !fin.phraseDAbord ? traits : fin.phrase ?? 'Il lui manque un mur.',
      ...bas,
    };
  }
  return {
    titre: fin.aCote ? titrePieceACote(fin.aCote.length) : 'Votre plan est prêt',
    phrase: [
      ...(fin.genre === 'etage' ? [nomDuNiveau(fin.niveau)] : []),
      ...(plan.pieces > 0 ? [`${plan.pieces} pièce${plan.pieces > 1 ? 's' : ''}`] : []),
      ...(plan.surface ? [`${plan.surface} m²`] : []),
      ...(plan.plafond ? [plan.plafond] : []),
    ]
      .map((m) => m.replace(/ /g, INSECABLE))
      // Le point part avec ce qu'il annonce : en texte grossi, il restait seul au bout de la ligne.
      .join(` ·${INSECABLE}`),
    ...bas,
  };
}

export function FinEnTete({ titre, phrase, remplace, precision }: ReturnType<typeof motsDeLaFin>) {
  const s = getStyles(useTheme());
  const marges = useSafeAreaInsets();
  // La page arrive toute seule, au bout de l'assemblage : VoiceOver la lit.
  useEffect(() => {
    // Une phrase garde son point ; « 2 pièces · 48 m² » en prend un.
    annoncer([titre, phrase, remplace, precision].filter(Boolean).map((x) => x!.replace(/\.$/, '')).join('. '));
  }, [titre, phrase, remplace, precision]);
  return (
    <View style={[s.tete, { paddingTop: Math.max(marges.top, 20) + 12 }]}>
      <Text style={s.titre} accessibilityRole="header" maxFontSizeMultiplier={PLAFOND_TITRE}>
        {titre}
      </Text>
      {/* Sans plafond, la phrase et les boutons prenaient la place du plan : 126 points de large sur un petit iPhone. */}
      <Text style={s.phrase} maxFontSizeMultiplier={PLAFOND_TITRE}>
        {phrase}
      </Text>
      {[remplace, precision].filter(Boolean).map((mot) => (
        <Text key={mot} style={s.phrase} maxFontSizeMultiplier={PLAFOND_TITRE}>
          {mot}
        </Text>
      ))}
    </View>
  );
}

/** Ce que « Refaire » épargne, dit à VoiceOver : la pastille du scan le redit à tous. */
const indice = (fin: FinDuScan): string =>
  fin.genre !== 'neuf'
    ? 'Le reste du plan ne change pas'
    : `${moinsBonQuAvant(fin) ? 'Le plan d’avant' : 'Ce plan'} reste jusqu’à la fin du nouveau scan`;

export function FinBoutons({
  fin,
  // Moins bon que l'ancien, il ne le remplace pas : le second bouton y ramène. Jamais trois boutons.
  suite = moinsBonQuAvant(fin) ? 'Garder le plan d’avant' : 'Continuer avec ce plan',
  onRefaire,
  onCompleter,
  onContinuer,
}: {
  fin: FinDuScan;
  suite?: string;
  onRefaire: () => void;
  onCompleter?: () => void;
  onContinuer: () => void;
}) {
  const s = getStyles(useTheme());
  const marges = useSafeAreaInsets();
  const boutons = [
    { mot: suite, faire: onContinuer, indice: undefined as string | undefined },
    fin.completer && onCompleter
      ? { mot: 'Scanner ce qui manque', faire: onCompleter, indice: 'Ce plan ne change pas' }
      : { mot: ceQuOnRefait(fin).bouton, faire: onRefaire, indice: indice(fin) },
  ];
  // Il manque des murs : refaire devient le geste attendu.
  if (fin.incomplet) boutons.reverse();
  return (
    <View style={[s.pied, { paddingBottom: Math.max(marges.bottom, 16) + 8 }]}>
      {boutons.map((b, i) => (
        <Presse
          key={b.mot}
          style={[s.bouton, i === 0 ? s.plein : s.blanc]}
          accessibilityRole="button"
          accessibilityLabel={b.mot}
          accessibilityHint={b.indice}
          onPress={b.faire}>
          <Text style={[s.mot, i === 0 && s.motPlein]} maxFontSizeMultiplier={PLAFOND_TITRE}>
            {b.mot}
          </Text>
        </Presse>
      ))}
    </View>
  );
}

/** Un scan qui n'a pas vu un seul mur : rien à montrer, et quoi faire. */
export function FinSansMur({ fin, onRefaire, onDessiner }: { fin: FinDuScan; onRefaire: () => void; onDessiner: () => void }) {
  const c = useTheme();
  const s = getStyles(c);
  return (
    <View style={s.page}>
      <FinEnTete titre="Aucun mur vu" phrase="Balayez lentement, du sol au plafond." />
      <View style={[s.carte, s.vide]} accessible={false}>
        <Svg width="62%" height="50%" viewBox="0 0 200 160">
          <Rect x={4} y={4} width={192} height={152} rx={3} fill="none" stroke={c.amber} strokeWidth={4} strokeDasharray="10 9" strokeLinecap="round" />
        </Svg>
      </View>
      <FinBoutons fin={{ ...fin, incomplet: true }} suite="Dessiner le plan" onRefaire={onRefaire} onContinuer={onDessiner} />
    </View>
  );
}

/** La carte du plan, partagée avec `ResultScreen` : l'ombre dehors, l'arrondi dedans. */
export const carteDeFin = (c: Palette) => getStyles(c).carte;
export const dansLaCarteDeFin = (c: Palette) => getStyles(c).dansLaCarte;

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: c.bg },
    tete: { paddingHorizontal: 18, paddingBottom: 18 },
    titre: { fontSize: 26, lineHeight: 32, fontWeight: '700', letterSpacing: -0.4, color: c.ink },
    phrase: { marginTop: 3, fontSize: 15, lineHeight: 20, fontWeight: '500', color: c.inkSoft },
    carte: {
      flex: 1,
      marginHorizontal: 16,
      borderRadius: 24,
      backgroundColor: c.surface,
      shadowColor: '#0B0D12',
      shadowOpacity: 0.07,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 6 },
      elevation: 3,
    },
    dansLaCarte: { borderRadius: 24, overflow: 'hidden' },
    vide: { alignItems: 'center', justifyContent: 'center' },
    pied: { paddingHorizontal: 16, paddingTop: 24, gap: 12 },
    bouton: { minHeight: 54, borderRadius: 18, paddingHorizontal: 20, paddingVertical: 10, alignItems: 'center', justifyContent: 'center' },
    plein: { backgroundColor: c.blue },
    blanc: {
      backgroundColor: c.surface,
      shadowColor: '#0B0D12',
      shadowOpacity: 0.05,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 2 },
      elevation: 1,
    },
    mot: { fontSize: 17, fontWeight: '700', textAlign: 'center', color: c.ink },
    motPlein: { color: '#FFFFFF' },
  }),
);
