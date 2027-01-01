/**
 * LA PETITE FEUILLE D'UNE SORTIE — ce qu'on obtient, dessiné avec SON plan.
 *
 * Demande du patron, modèle à l'appui (21st.dev, « File Card Collections ») :
 * un listing plus net et plus moderne. Une feuille blanche par sortie, son
 * contenu en gris léger, et l'étiquette de son format en couleur, au coin.
 * Seul le principe est repris : le dessin est le nôtre.
 *
 * Sa demande d'avant tient toujours (« une option par ligne, avec des images
 * pour une compréhension visuelle ») : la feuille du PDF, de l'image, du DXF
 * et de la 3D porte le logement qu'on vient de relever. Sans plan, un
 * logement d'exemple tient lieu — le dessin ne reste jamais blanc.
 */
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './Texte';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { type Palette } from '../theme';
import { luminance } from '../geometry/appearance';

/** Les sorties de l'app, une petite feuille chacune. */
export type Sortie = 'pdf' | 'obj' | 'materiel' | 'csv' | 'dxf' | 'image';

type P = { x: number; z: number };
export interface MurDuFond {
  a: P;
  b: P;
}

/** Un deux-pièces d'exemple, quand le relevé n'a pas encore de murs. */
export const PLAN_EXEMPLE: MurDuFond[] = [
  { a: { x: 0, z: 0 }, b: { x: 5.6, z: 0 } },
  { a: { x: 5.6, z: 0 }, b: { x: 5.6, z: 4.2 } },
  { a: { x: 5.6, z: 4.2 }, b: { x: 0, z: 4.2 } },
  { a: { x: 0, z: 4.2 }, b: { x: 0, z: 0 } },
  { a: { x: 2.6, z: 0 }, b: { x: 2.6, z: 2.9 } },
];

/**
 * LE FOND DES CARTES — le même pour toutes (revue « clair-20 ») : ce qui
 * distingue une sortie, c'est sa feuille, pas sa carte. Un cran sous la
 * fenêtre en clair, un cran au-dessus en sombre.
 */
export const fondDeCarte = (c: Palette): string => (luminance(c.bg) < 0.3 ? '#232B37' : c.surfaceSunken);

/**
 * Le plan ramené dans une boîte : les murs, mis à l'échelle et centrés.
 * Rend des segments en coordonnées de la boîte.
 */
export function cadrerLePlan(
  murs: MurDuFond[],
  boite: { x: number; y: number; w: number; h: number },
): { x1: number; y1: number; x2: number; y2: number }[] {
  const source = murs.length > 0 ? murs : PLAN_EXEMPLE;
  const xs = source.flatMap((m) => [m.a.x, m.b.x]);
  const zs = source.flatMap((m) => [m.a.z, m.b.z]);
  const x0 = Math.min(...xs);
  const z0 = Math.min(...zs);
  const lw = Math.max(Math.max(...xs) - x0, 0.5);
  const lh = Math.max(Math.max(...zs) - z0, 0.5);
  const k = Math.min(boite.w / lw, boite.h / lh);
  const ox = boite.x + (boite.w - lw * k) / 2;
  const oy = boite.y + (boite.h - lh * k) / 2;
  return source.map((m) => ({
    x1: ox + (m.a.x - x0) * k,
    y1: oy + (m.a.z - z0) * k,
    x2: ox + (m.b.x - x0) * k,
    y2: oy + (m.b.z - z0) * k,
  }));
}

/** Le mot et la teinte de l'étiquette. Blanc dessus : au moins 4,5 de contraste. */
export const ETIQUETTES: Record<Sortie, { mot: string; teinte: string }> = {
  pdf: { mot: 'PDF', teinte: '#D92D20' },
  image: { mot: 'PNG', teinte: '#14803C' },
  obj: { mot: 'OBJ', teinte: '#6D3FD1' },
  dxf: { mot: 'DXF', teinte: '#1D5BD8' },
  csv: { mot: 'CSV', teinte: '#0F766E' },
  materiel: { mot: 'PDF', teinte: '#D92D20' },
};

/** La feuille, en points. L'étiquette la déborde un peu, à droite. */
export const FEUILLE = { w: 48, h: 60 };

/*
  DU PAPIER, DONC BLANC LA NUIT AUSSI : ces encres ne suivent pas le thème.
  À l'encre du thème sombre, le plan devenait clair sur blanc : invisible.
*/
const ENCRE = '#3A4150';
const GRIS = '#D5D9E0';
const PALE = '#EDEFF3';

export function PetiteFeuille({ kind, murs, style }: { kind: Sortie; murs: MurDuFond[]; style?: object }) {
  const dessin = useMemo(() => DESSINS[kind](murs), [kind, murs]);
  const { mot, teinte } = ETIQUETTES[kind];
  return (
    <View style={[styles.feuille, style]} pointerEvents="none">
      <Svg width={FEUILLE.w} height={FEUILLE.h}>
        <Rect x={0.5} y={0.5} width={FEUILLE.w - 1} height={FEUILLE.h - 1} rx={8} fill="#FFFFFF" stroke="#DFE3EA" strokeWidth={1} />
        {dessin}
      </Svg>
      <View style={[styles.etiquette, { backgroundColor: teinte }]}>
        {/* Un dessin, pas du texte à lire : il ne grandit pas avec lui. */}
        <Text style={styles.etiquetteMot} allowFontScaling={false}>
          {mot}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  feuille: { width: FEUILLE.w, height: FEUILLE.h },
  etiquette: { position: 'absolute', right: -7, bottom: 7, borderRadius: 5, paddingHorizontal: 5, paddingVertical: 2 },
  etiquetteMot: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '800', letterSpacing: 0.3 },
});

const trait = (x: number, y: number, w: number, fill = PALE) => (
  <Rect key={`${x}-${y}`} x={x} y={y} width={w} height={3} rx={1.5} fill={fill} />
);

const DESSINS: Record<Sortie, (murs: MurDuFond[]) => React.ReactNode> = {
  /* Le plan coté, et ses lignes de métré. */
  pdf: (murs) => (
    <G>
      {trait(8, 8, 18, GRIS)}
      {cadrerLePlan(murs, { x: 8, y: 16, w: 32, h: 21 }).map((s, i) => (
        <Line key={i} {...s} stroke={ENCRE} strokeWidth={1.5} strokeLinecap="round" />
      ))}
      {trait(8, 44, 14)}
      {trait(8, 50, 10)}
    </G>
  ),
  /* La vue, dans son cadre, avec une ligne de légende. */
  image: (murs) => (
    <G>
      <Rect x={6} y={7} width={36} height={30} rx={5} fill="#E9F2FF" />
      {cadrerLePlan(murs, { x: 11, y: 12, w: 26, h: 20 }).map((s, i) => (
        <Line key={i} {...s} stroke="#2F6BE6" strokeWidth={1.5} strokeLinecap="round" />
      ))}
      {trait(8, 44, 14)}
      {trait(8, 50, 10)}
    </G>
  ),
  /* Les murs levés, en perspective cavalière : le plan devient volume. */
  obj: (murs) => (
    <G>
      {cadrerLePlan(murs, { x: 6, y: 0, w: 28, h: 26 })
        .map((s) => ({ s, prof: s.y1 + s.y2 }))
        .sort((a, b) => a.prof - b.prof)
        .map(({ s }, i) => {
          const p = (x: number, y: number, haut: number) => `${x + y * 0.28} ${20 + y * 0.6 - haut}`;
          const face = Math.abs(s.x2 - s.x1) >= Math.abs(s.y2 - s.y1);
          return (
            <Path
              key={i}
              d={`M${p(s.x1, s.y1, 0)} L${p(s.x2, s.y2, 0)} L${p(s.x2, s.y2, 9)} L${p(s.x1, s.y1, 9)} Z`}
              fill={face ? '#F4F0FE' : '#DDD2FA'}
              stroke="#6D3FD1"
              strokeWidth={0.9}
              strokeLinejoin="round"
            />
          );
        })}
    </G>
  ),
  /* Des lignes d'articles, cochées. */
  materiel: () => (
    <G>
      {[10, 20, 30, 40].map((y, i) => (
        <G key={y}>
          <Circle cx={11} cy={y + 1.5} r={3} fill={i % 2 ? '#F2B544' : '#2F6BE6'} />
          {trait(18, y, i % 2 ? 16 : 21, GRIS)}
        </G>
      ))}
    </G>
  ),
  /* Un tableur : l'en-tête plein, les cases dessous. */
  csv: () => (
    <G>
      {[0, 1, 2].map((k) => (
        <G key={k}>
          <Rect x={7 + k * 12} y={9} width={10} height={6} rx={2} fill="#9CCFC6" />
          {[20, 28, 36, 44].map((y) => (
            <Rect key={y} x={7 + k * 12} y={y} width={10} height={4} rx={1.5} fill={k === 0 ? GRIS : PALE} />
          ))}
        </G>
      ))}
    </G>
  ),
  /* L'écran noir d'un logiciel de dessin, ses calques en couleurs. */
  dxf: (murs) => (
    <G>
      <Rect x={6} y={7} width={36} height={32} rx={5} fill="#1B2029" />
      {cadrerLePlan(murs, { x: 11, y: 12, w: 26, h: 22 }).map((s, i) => (
        <Line key={i} {...s} stroke={['#52D1F0', '#F5D54A', '#FFFFFF'][i % 3]} strokeWidth={1.3} strokeLinecap="round" />
      ))}
      {trait(8, 46, 12)}
    </G>
  ),
};
