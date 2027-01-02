/**
 * UNE MENUISERIE VUE DE FACE — un pan de mur, le sol, la porte ou la fenêtre
 * posée dedans ; et qui S'OUVRE quand on la choisit.
 *
 * Relevé du patron : « au clic sur un élément comme la porte de ton listing,
 * celle-ci devrait s'animer pour s'ouvrir et se fermer une seule fois ».
 *
 * CE QUI BOUGE EST À PART. Le mur et la baie sont un dessin fixe ; chaque
 * panneau est une vue à lui, qu'on tourne sur son gond, qu'on glisse ou qu'on
 * lève. Le mouvement se joue donc sans redessiner une seule ligne : c'est le
 * téléphone qui déplace l'image, pas l'app (voir `useNativeDriver`).
 *
 * Tout se cote dans une case de 92 × 70 ; `largeur` la porte à l'écran.
 */
import React from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Line, Path, Rect, Stop } from 'react-native-svg';
import { estSombre, useTheme } from '../theme';
import type { CleModele } from '../geometry/modelesOuvertures';

export const CASE = { l: 92, h: 70 };
const SOL = 62;

type Mouvement =
  /** Tourne sur son gond, de ce côté-là. */
  | { gond: 'gauche' | 'droite' }
  /** Glisse de `dx`, `dy` (unités de la case). */
  | { dx?: number; dy?: number };

interface Panneau {
  x: number;
  y: number;
  l: number;
  h: number;
  bouge?: Mouvement;
  dessin: (id: string) => React.ReactNode;
}

interface Dessin {
  /** La baie elle-même : ce qu'on voit derrière quand elle s'ouvre. */
  baie: React.ReactNode;
  panneaux: Panneau[];
  /** Ce qui passe devant les panneaux : un rail, un caisson, une flèche. */
  devant?: React.ReactNode;
  /** Le panneau ne se voit que là : il rentre dans le mur, ou monte au plafond. */
  fenetre?: { x: number; y: number; l: number; h: number };
}

const BLANC = '#FFFFFF';
const FILET = '#C7CDD6';
const FONCE = '#3B424D';
/** Le trait d'un battant blanc : sans lui, blanc sur cadre blanc, la porte disparaît. */
const MOULURE = '#A3A8B1';

/** Le cadre blanc de la menuiserie, et l'ombre qu'il porte sur le mur. */
const cadre = (x: number, y: number, l: number, h: number) => (
  <>
    <Rect x={x - 2.6} y={y - 1.2} width={l + 5.2} height={h + (y + h >= 60 ? 1.2 : 5)} rx={1.6} fill="#3A3226" opacity={0.13} />
    <Rect x={x - 2} y={y - 2} width={l + 4} height={h + (y + h >= 60 ? 2 : 4)} rx={1} fill={BLANC} />
  </>
);
/** La pièce d'à côté, vue par la porte ouverte. */
const piece = (x: number, y: number, l: number, h: number) => (
  <>
    <Rect x={x} y={y} width={l} height={h} fill="#B9B3A8" />
    <Rect x={x} y={y + h - 5} width={l} height={5} fill="#A88F6C" />
  </>
);
/** Le dehors, vu par la fenêtre ouverte. */
const dehors = (x: number, y: number, l: number, h: number) => <Rect x={x} y={y} width={l} height={h} fill="#DCEEF8" />;
/** L'appui qui déborde sous une fenêtre. */
const appui = (x: number, l: number) => (
  <>
    <Rect x={x} y={48} width={l} height={1.4} rx={0.6} fill="#3A3226" opacity={0.14} />
    <Rect x={x} y={46} width={l} height={2.4} rx={0.6} fill={BLANC} />
  </>
);

const degrades = (id: string) => (
  <Defs>
    <LinearGradient id={`b${id}`} x1="0" y1="0" x2="1" y2="0">
      <Stop offset="0" stopColor="#FAF9F6" />
      <Stop offset="1" stopColor="#ECEAE4" />
    </LinearGradient>
    <LinearGradient id={`v${id}`} x1="0" y1="0" x2="0" y2="1">
      <Stop offset="0" stopColor="#BFD9E8" />
      <Stop offset="1" stopColor="#E6F0F5" />
    </LinearGradient>
  </Defs>
);
const verre = (id: string, x: number, y: number, l: number, h: number, k: React.Key = 0) => (
  <React.Fragment key={k}>
    <Rect x={x} y={y} width={l} height={h} fill={`url(#v${id})`} />
    <Path d={`M${x + l * 0.15} ${y + h}L${x + l * 0.55} ${y}H${x + l * 0.75}L${x + l * 0.35} ${y + h}Z`} fill={BLANC} opacity={0.35} />
  </React.Fragment>
);
const poignee = (x: number, y: number, bec: -1 | 0 | 1 = 0, couleur = FONCE) => (
  <>
    <Rect x={x - 0.8} y={y - 3} width={1.6} height={6} rx={0.8} fill={couleur} />
    {bec !== 0 && <Rect x={bec > 0 ? x - 0.6 : x - 4} y={y - 1} width={4.6} height={1.5} rx={0.7} fill={couleur} />}
  </>
);

/** Une porte blanche, comme elle se pose, à deux panneaux moulurés ; `main` : le bord de la poignée. */
const portePleine = (l: number, h: number, main: 'gauche' | 'droite') => (id: string) => (
  <>
    <Rect x={0} y={0} width={l} height={h} fill={`url(#b${id})`} stroke={MOULURE} strokeWidth={0.6} />
    <Rect x={l * 0.16} y={h * 0.08} width={l * 0.68} height={h * 0.36} fill="none" stroke={MOULURE} strokeWidth={0.7} />
    <Rect x={l * 0.16} y={h * 0.55} width={l * 0.68} height={h * 0.37} fill="none" stroke={MOULURE} strokeWidth={0.7} />
    {main === 'gauche' ? poignee(2.4, h / 2, 1) : poignee(l - 2.4, h / 2, -1)}
  </>
);
/** Un vantail blanc et son vitrage ; `main` : où est la poignée, s'il en a une. */
const vantail = (l: number, h: number, main?: 'gauche' | 'droite') => (id: string) => (
  <>
    <Rect x={0.35} y={0.35} width={l - 0.7} height={h - 0.7} fill={BLANC} stroke={FILET} strokeWidth={0.7} />
    {verre(id, 2.6, 2.6, l - 5.2, h - 5.2)}
    {main && poignee(main === 'gauche' ? 1.4 : l - 1.4, h / 2)}
  </>
);

/** Un panneau de placard : plein, un profilé d'aluminium à chaque bord. */
const panneauDePlacard = () => (
  <>
    <Rect x={0.4} y={0} width={27.2} height={47} fill="#F4F5F7" stroke={FILET} strokeWidth={0.8} />
    <Path d="M1.6 0V47M26.4 0V47" stroke="#9AA3AF" strokeWidth={1.2} />
  </>
);

const DESSINS: Record<CleModele, Dessin> = {
  porte: {
    baie: (<>{cadre(34, 12, 24, 50)}{piece(34, 12, 24, 50)}</>),
    panneaux: [{ x: 34, y: 12, l: 24, h: 50, bouge: { gond: 'droite' }, dessin: portePleine(24, 50, 'gauche') }],
  },
  double: {
    baie: (<>{cadre(23, 12, 46, 50)}{piece(23, 12, 46, 50)}</>),
    panneaux: [
      { x: 23, y: 12, l: 23, h: 50, bouge: { gond: 'gauche' }, dessin: portePleine(23, 50, 'droite') },
      { x: 46, y: 12, l: 23, h: 50, bouge: { gond: 'droite' }, dessin: portePleine(23, 50, 'gauche') },
    ],
  },
  vitree: {
    baie: (<>{cadre(34, 12, 24, 50)}{piece(34, 12, 24, 50)}</>),
    panneaux: [
      {
        x: 34, y: 12, l: 24, h: 50, bouge: { gond: 'droite' },
        dessin: (id) => (
          <>
            <Rect x={0} y={0} width={24} height={50} fill="#2F343C" />
            {[0, 1, 2, 3].map((r) => [0, 1].map((k) => verre(id, 2.5 + k * 10, 2.5 + r * 11.6, 9, 10.4, `${r}${k}`)))}
            {poignee(1.4, 26, 0, '#D5DAE0')}
          </>
        ),
      },
    ],
  },
  galandage: {
    baie: (
      <>
        {/* Le caisson, dans le mur : c'est là que la porte disparaît. */}
        <Rect x={46} y={12} width={23} height={50} fill={BLANC} opacity={0.4} stroke="#7C8694" strokeWidth={0.8} strokeDasharray="2.5 2" />
        {cadre(23, 12, 22, 50)}
        {piece(23, 12, 22, 50)}
      </>
    ),
    fenetre: { x: 23, y: 12, l: 22, h: 50 },
    panneaux: [
      {
        x: 28, y: 12, l: 23, h: 50, bouge: { dx: 15 },
        dessin: (id) => (
          <>
            <Rect x={0.3} y={0} width={22.4} height={50} fill={`url(#b${id})`} stroke={MOULURE} strokeWidth={0.6} />
            {/* Une poignée cuvette : rien ne dépasse, elle rentre dans le mur. */}
            <Rect x={2.2} y={22.5} width={2.6} height={7.5} rx={1.3} fill={FONCE} />
          </>
        ),
      },
    ],
    devant: <Fleche x={57.5} y={37} sens={1} />,
  },
  coulissante: {
    baie: (<>{piece(38, 13, 22, 49)}</>),
    panneaux: [
      {
        x: 28, y: 9, l: 27, h: 53, bouge: { dx: -16 },
        dessin: (id) => (
          <>
            <Rect x={0.6} y={5.2} width={26.4} height={48} fill="#3A3226" opacity={0.16} />
            <Rect x={0} y={4} width={26} height={48.4} fill={`url(#b${id})`} stroke={MOULURE} strokeWidth={0.6} />
            <Path d="M8.7 4V52.4M17.3 4V52.4" stroke={MOULURE} strokeWidth={0.6} />
            <Rect x={21.6} y={24} width={1.6} height={9} rx={0.8} fill={FONCE} />
            {[5, 21].map((x) => (
              <React.Fragment key={x}>
                <Rect x={x - 0.6} y={2} width={1.2} height={5} fill={FONCE} />
                <Circle cx={x} cy={2} r={1.9} fill={FONCE} />
              </React.Fragment>
            ))}
          </>
        ),
      },
    ],
    devant: <Rect x={10} y={8.7} width={54} height={1.2} rx={0.6} fill="#6B7480" />,
  },
  entree: {
    baie: (<>{cadre(33, 10, 26, 52)}{piece(33, 10, 26, 52)}</>),
    panneaux: [
      {
        x: 33, y: 10, l: 26, h: 52, bouge: { gond: 'gauche' },
        dessin: (id) => (
          <>
            <Rect x={0} y={0} width={26} height={52} fill="#4A4D52" />
            {verre(id, 4, 5, 4.5, 38)}
            <Path d="M11 13H24M11 26H24M11 39H24" stroke="#35383D" strokeWidth={0.8} />
            <Rect x={21.3} y={14} width={1.7} height={24} rx={0.85} fill="#D5DAE0" />
          </>
        ),
      },
    ],
  },
  deux: {
    baie: (<>{cadre(23, 17, 46, 28)}{dehors(23, 17, 46, 28)}</>),
    panneaux: [
      { x: 23, y: 17, l: 23, h: 28, bouge: { gond: 'gauche' }, dessin: vantail(23, 28) },
      { x: 46, y: 17, l: 23, h: 28, bouge: { gond: 'droite' }, dessin: vantail(23, 28, 'gauche') },
    ],
    devant: appui(20, 52),
  },
  un: {
    baie: (<>{cadre(33, 17, 26, 28)}{dehors(33, 17, 26, 28)}</>),
    panneaux: [{ x: 33, y: 17, l: 26, h: 28, bouge: { gond: 'droite' }, dessin: vantail(26, 28, 'gauche') }],
    devant: appui(30, 32),
  },
  hublot: {
    baie: (
      <>
        <Circle cx={46} cy={33.4} r={15.6} fill="#3A3226" opacity={0.13} />
        <Circle cx={46} cy={32} r={15} fill={BLANC} />
        <Circle cx={46} cy={32} r={12.4} fill="#DCEEF8" />
      </>
    ),
    panneaux: [
      {
        x: 33, y: 19, l: 26, h: 26, bouge: { gond: 'gauche' },
        dessin: (id) => (
          <>
            <Circle cx={13} cy={13} r={12.2} fill={`url(#v${id})`} stroke={BLANC} strokeWidth={1.6} />
            <Path d="M6.4 21.4L15 2.6L19 3.6L10.4 23.4Z" fill={BLANC} opacity={0.35} />
          </>
        ),
      },
    ],
  },
  portefenetre: {
    baie: (<>{cadre(26, 10, 40, 52)}{dehors(26, 10, 40, 52)}</>),
    panneaux: [
      { x: 26, y: 10, l: 20, h: 52, bouge: { gond: 'gauche' }, dessin: vantail(20, 52) },
      { x: 46, y: 10, l: 20, h: 52, bouge: { gond: 'droite' }, dessin: vantail(20, 52, 'gauche') },
    ],
  },
  baie2: {
    baie: (<>{cadre(12, 12, 68, 50)}{dehors(12, 12, 68, 50)}</>),
    panneaux: [
      { x: 12, y: 12, l: 36, h: 50, dessin: vantail(36, 50) },
      { x: 44, y: 12, l: 36, h: 50, bouge: { dx: -31 }, dessin: vantail(36, 50, 'droite') },
    ],
  },
  baie3: {
    baie: (<>{cadre(7, 12, 78, 50)}{dehors(7, 12, 78, 50)}</>),
    panneaux: [
      { x: 7, y: 12, l: 28, h: 50, dessin: vantail(28, 50) },
      { x: 32, y: 12, l: 28, h: 50, bouge: { dx: -23 }, dessin: vantail(28, 50) },
      { x: 57, y: 12, l: 28, h: 50, bouge: { dx: -46 }, dessin: vantail(28, 50, 'droite') },
    ],
  },
  placard: {
    baie: (
      <>
        {cadre(18, 12, 56, 50)}
        <Rect x={18} y={12} width={56} height={50} fill="#B9B3A8" />
        {/* L'intérieur : une tablette, une tringle. */}
        <Path d="M18 22H74" stroke="#8F8878" strokeWidth={1.4} />
        <Path d="M18 26.5H74" stroke="#8F8878" strokeWidth={0.8} />
      </>
    ),
    panneaux: [
      // Deux panneaux pleins et leurs profilés, sans poignée ; celui de devant glisse sur l'autre.
      { x: 19, y: 15, l: 28, h: 47, dessin: panneauDePlacard },
      { x: 45, y: 15, l: 28, h: 47, bouge: { dx: -25 }, dessin: panneauDePlacard },
    ],
    // Le bandeau qui cache le rail.
    devant: <Rect x={18} y={12} width={56} height={4} fill={BLANC} stroke={FILET} strokeWidth={0.6} />,
  },
  garage: {
    baie: (<>{cadre(14, 16, 64, 46)}<Rect x={14} y={16} width={64} height={46} fill="#8E8A83" /><Rect x={14} y={56} width={64} height={6} fill="#6F6B65" /></>),
    fenetre: { x: 14, y: 16, l: 64, h: 46 },
    panneaux: [
      {
        x: 14, y: 16, l: 64, h: 46, bouge: { dy: -38 },
        dessin: (id) => (
          <>
            {[0, 1, 2, 3].map((r) => (
              <Rect key={r} x={0} y={r * 11.5} width={64} height={11.5} fill="#F4F5F7" stroke={FILET} strokeWidth={0.8} />
            ))}
            {[0, 1, 2, 3].map((k) => verre(id, 4 + k * 15, 3, 11, 5.5, k))}
          </>
        ),
      },
    ],
  },
  passage: {
    baie: (
      <>
        <Rect x={31} y={12} width={30} height={50} fill="#F6F3EE" />
        <Path d="M31 62V12H35.5V57.5Z" fill="#CFC9BE" />
        <Path d="M35.5 57.5H61V62H31Z" fill="#CDB48F" />
      </>
    ),
    panneaux: [],
  },
};

function Fleche({ x, y, sens }: { x: number; y: number; sens: 1 | -1 }) {
  return (
    <Path
      d={`M${x - 6 * sens} ${y}H${x + 5 * sens}M${x + 2 * sens} ${y - 3}L${x + 5 * sens} ${y}L${x + 2 * sens} ${y + 3}`}
      stroke="#1F5BFF"
      strokeWidth={1.5}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

/** Le mouvement d'un panneau, `jeu` allant de 0 (fermé) à 1 (ouvert). */
function ouvrir(jeu: Animated.Value, m: Mouvement, k: number) {
  if ('gond' in m) {
    const vers = m.gond === 'gauche' ? '66deg' : '-66deg';
    return {
      transformOrigin: m.gond === 'gauche' ? ('left' as const) : ('right' as const),
      transform: [{ perspective: 340 }, { rotateY: jeu.interpolate({ inputRange: [0, 1], outputRange: ['0deg', vers] }) }],
    };
  }
  return {
    transform: [
      { translateX: jeu.interpolate({ inputRange: [0, 1], outputRange: [0, (m.dx ?? 0) * k] }) },
      { translateY: jeu.interpolate({ inputRange: [0, 1], outputRange: [0, (m.dy ?? 0) * k] }) },
    ],
  };
}

function VignetteBrute({
  modele,
  largeur,
  jeu,
}: {
  modele: CleModele;
  /** La largeur de la case à l'écran (points). */
  largeur: number;
  /** Absent : le dessin est fixe, rien ne s'anime (toutes les cases sauf la choisie). */
  jeu?: Animated.Value;
}) {
  const sombre = estSombre(useTheme());
  const k = largeur / CASE.l;
  const d = DESSINS[modele];
  const svg = (l: number, h: number, dessin: React.ReactNode) => (
    <Svg width={l * k} height={h * k} viewBox={`0 0 ${l} ${h}`}>
      {dessin}
    </Svg>
  );
  // Une porte descend au sol : la plinthe s'arrête à son cadre.
  const f = d.fenetre;
  const panneaux = d.panneaux.map((p, i) => {
    const place = { position: 'absolute' as const, left: (p.x - (f?.x ?? 0)) * k, top: (p.y - (f?.y ?? 0)) * k, width: p.l * k, height: p.h * k };
    const id = `${modele}${i}`;
    const dessin = svg(p.l, p.h, (<>{degrades(id)}{p.dessin(id)}</>));
    return jeu && p.bouge ? (
      <Animated.View key={i} style={[place, ouvrir(jeu, p.bouge, k)]}>
        {dessin}
      </Animated.View>
    ) : (
      <View key={i} style={place}>
        {dessin}
      </View>
    );
  });
  return (
    <View pointerEvents="none" style={{ width: largeur, height: CASE.h * k }}>
      {svg(
        CASE.l,
        CASE.h,
        <>
          <Rect x={0} y={0} width={CASE.l} height={SOL} fill={sombre ? '#6E6C68' : '#E9E6E0'} />
          <Rect x={0} y={SOL} width={CASE.l} height={CASE.h - SOL} fill={sombre ? '#8C775A' : '#D9C3A2'} />
          <Line x1={0} y1={SOL - 0.9} x2={CASE.l} y2={SOL - 0.9} stroke={sombre ? '#8A8883' : BLANC} strokeWidth={1.8} />
          {d.baie}
        </>,
      )}
      {f ? (
        <View style={[s.coupe, { left: f.x * k, top: f.y * k, width: f.l * k, height: f.h * k }]}>{panneaux}</View>
      ) : (
        panneaux
      )}
      {d.devant ? <View style={StyleSheet.absoluteFill}>{svg(CASE.l, CASE.h, d.devant)}</View> : null}
    </View>
  );
}

/** Une case ne se redessine que si SA largeur ou SON jeu change. */
export const VignetteOuverture = React.memo(VignetteBrute);

const s = StyleSheet.create({ coupe: { position: 'absolute', overflow: 'hidden' } });
