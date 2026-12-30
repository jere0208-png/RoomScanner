import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import { Svg } from 'react-native-svg';
import { reduireLesAnimations } from '../ui/useReduceMotion';
import type { VuePlan } from './FloorplanEditor';

/** Le temps qu'un nom met à se redresser ou à changer de place (ms). */
export const DUREE_DU_NOM = 190;

interface Pt {
  x: number;
  z: number;
}

/**
 * D'OÙ PART UN NOM AU LÂCHER, compté depuis sa place d'arrivée.
 *
 * Sous les doigts, il vient de tourner, de glisser et de grandir avec l'image
 * du plan. Il part de là, au point près, et rejoint sa place : droit, à sa
 * taille. `null` : il y est déjà, rien à animer. `neuf` : ses mots ont changé
 * (« SdE » devient « Salle d'eau »), il paraît au lieu de glisser.
 */
export interface EtatDuNom {
  vue: VuePlan;
  pos: Pt;
  /** Taille de l'écriture à l'écran (1 = dix points et demi pour un nom). */
  taille: number;
  mots: string;
}
export function departDuNom(
  avant: EtatDuNom | null,
  apres: EtatDuNom,
  toPx: (p: Pt) => { x: number; y: number },
): { dx: number; dy: number; tour: number; ech: number; neuf: boolean } | null {
  if (!avant || avant.vue === apres.vue) return null;
  const p = toPx(avant.pos);
  const q = toPx(apres.pos);
  let tour = apres.vue.rot - avant.vue.rot;
  tour = Math.atan2(Math.sin(tour), Math.cos(tour));
  const d = {
    dx: p.x - q.x,
    dy: p.y - q.y,
    tour,
    ech: (avant.taille * (apres.vue.zoom / avant.vue.zoom)) / apres.taille,
    neuf: avant.mots !== apres.mots,
  };
  const enPlace = Math.hypot(d.dx, d.dy) < 0.5 && Math.abs(tour) < 0.003 && Math.abs(d.ech - 1) < 0.01;
  return enPlace && !d.neuf ? null : d;
}

/**
 * LE NOM D'UNE PIÈCE, SUR SON PETIT PAPIER À LUI.
 *
 * Il vivait dans le grand dessin : au lâcher, il se redressait et changeait de
 * place d'un coup, en une image. Le faire glisser dans le dessin aurait fait
 * repeindre le plan entier à chaque image. Sur sa propre vue, c'est la puce
 * graphique qui le mène, et le plan dessous ne bouge pas.
 *
 * Les coordonnées du texte restent celles de la feuille des noms (`viewBox`).
 */
export const NomSurLePlan = React.memo(function NomSurLePlan({
  boite,
  encre,
  ecran,
  etat,
  toPx,
  sourd,
  children,
}: {
  /** L'encombrement du nom, sur sa feuille. */
  boite: { x: number; y: number; w: number; h: number };
  encre: number;
  /** Le centre du nom, à l'écran. */
  ecran: { x: number; y: number };
  etat: EtatDuNom;
  /** Le cadrage de l'écran, pour dire d'où il part. */
  toPx: (p: Pt) => { x: number; y: number };
  sourd: boolean;
  children: React.ReactNode;
}) {
  const dernier = useRef<EtatDuNom | null>(null);
  // Une fois par lâcher : la vue change, le départ se relit.
  const { t, depart } = useMemo(() => {
    const d = reduireLesAnimations() ? null : departDuNom(dernier.current, etat, toPx);
    return { t: new Animated.Value(d ? 0 : 1), depart: d };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etat.vue]);
  useLayoutEffect(() => {
    dernier.current = etat;
  });
  useLayoutEffect(() => {
    if (!depart) return;
    const a = Animated.timing(t, {
      toValue: 1,
      duration: DUREE_DU_NOM,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
      isInteraction: false,
    });
    a.start();
    return () => a.stop();
  }, [t, depart]);
  const w = boite.w * encre;
  const h = boite.h * encre;
  const x = ecran.x - w / 2;
  const y = ecran.y - h / 2;
  // Des mots neufs paraissent à leur place : on ne fait pas glisser un autre texte.
  const d = depart && !depart.neuf ? depart : { dx: 0, dy: 0, tour: 0, ech: 1 };
  const de = (a: number, b: number) => (a === b ? b : t.interpolate({ inputRange: [0, 1], outputRange: [a, b] }));
  return (
    <Animated.View
      pointerEvents={sourd ? 'none' : 'box-none'}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: w,
        height: h,
        opacity: depart?.neuf ? t : 1,
        transform: [
          { translateX: de(x + d.dx, x) },
          { translateY: de(y + d.dy, y) },
          { rotate: d.tour === 0 ? '0deg' : t.interpolate({ inputRange: [0, 1], outputRange: [`${(d.tour * 180) / Math.PI}deg`, '0deg'] }) },
          { scale: de(d.ech, 1) },
        ],
      }}>
      <Svg width={w} height={h} viewBox={`${boite.x} ${boite.y} ${boite.w} ${boite.h}`}>
        {children}
      </Svg>
    </Animated.View>
  );
});
