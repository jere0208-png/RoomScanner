import { useEffect, useRef, useState } from 'react';
import { type NativeScrollEvent, type NativeSyntheticEvent, type ViewStyle } from 'react-native';

/**
 * CE QU'ON PINCE SE REDESSINE AU REPOS.
 *
 * Un défilement qui zoome agrandit une image déjà faite : à quatre fois, une
 * étiquette du tableau n'a plus qu'un quart de la finesse de l'écran. Tout
 * redessiner en grand coûterait cent mégaoctets. On ne redessine donc que LA
 * FENÊTRE qu'on regarde, à la finesse de l'écran, quand le doigt s'est arrêté :
 * jamais plus d'un écran de points, et rien pendant le geste, où elle suit le
 * reste.
 */
export interface Fenetre {
  /** Ce qu'on voit du dessin, en points du dessin non agrandi. */
  x: number;
  y: number;
  w: number;
  h: number;
  zoom: number;
  /** Sa taille à l'écran, en points entiers. */
  larg: number;
  haut: number;
}

/** Sans mouvement pendant ce temps, le geste est fini (ms). */
export const REPOS_DU_ZOOM = 140;
/** En deçà, l'image de base suffit. */
export const ZOOM_A_REDESSINER = 1.15;

type Mesures = Pick<NativeScrollEvent, 'contentOffset' | 'layoutMeasurement'> & { zoomScale?: number };

/** La part du dessin (`larg` × `haut`, posé à `marge` dans le défilement) qu'on a sous les yeux ; `null` : rien à redessiner. */
export function fenetreVue(e: Mesures, larg: number, haut: number, marge = { x: 0, y: 0 }): Fenetre | null {
  const zoom = e.zoomScale ?? 1;
  if (zoom < ZOOM_A_REDESSINER) return null;
  const x0 = Math.max(0, e.contentOffset.x / zoom - marge.x);
  const y0 = Math.max(0, e.contentOffset.y / zoom - marge.y);
  const x1 = Math.min(larg, (e.contentOffset.x + e.layoutMeasurement.width) / zoom - marge.x);
  const y1 = Math.min(haut, (e.contentOffset.y + e.layoutMeasurement.height) / zoom - marge.y);
  // `react-native-svg` coupe une taille à l'entier : la fenêtre s'arrondit d'abord.
  const l = Math.floor((x1 - x0) * zoom);
  const h = Math.floor((y1 - y0) * zoom);
  if (!(l > 1) || !(h > 1)) return null;
  return { x: x0, y: y0, w: l / zoom, h: h / zoom, zoom, larg: l, haut: h };
}

export function useFenetreAuRepos(larg: number, haut: number, marge?: { x: number; y: number }) {
  const [fenetre, setFenetre] = useState<Fenetre | null>(null);
  const attente = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(attente.current), []);
  const suivre = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement, zoomScale } = e.nativeEvent;
    clearTimeout(attente.current);
    attente.current = setTimeout(() => setFenetre(fenetreVue({ contentOffset, layoutMeasurement, zoomScale }, larg, haut, marge)), REPOS_DU_ZOOM);
  };
  return { fenetre, suivi: { onScroll: suivre, onScrollEndDrag: suivre, onMomentumScrollEnd: suivre, scrollEventThrottle: 32 } };
}

/**
 * La fenêtre à sa place, dessinée grande et ramenée d'autant : agrandie par le
 * défilement, elle tombe au point près. À PLAT (`scaleX` et `scaleY`), sans quoi
 * iOS la rangerait dans une petite image (voir `aPlat`, dans `EtiquetteDuPlan`).
 */
export const placeDeLaFenetre = (f: Fenetre, marge = { x: 0, y: 0 }): ViewStyle => ({
  position: 'absolute',
  left: marge.x + f.x + (f.w - f.larg) / 2,
  top: marge.y + f.y + (f.h - f.haut) / 2,
  width: f.larg,
  height: f.haut,
  transform: [{ scaleX: 1 / f.zoom }, { scaleY: 1 / f.zoom }],
});

/** Le même dessin, borné à la fenêtre ; `echelle` : points par unité du dessin. */
export const cadrageDeLaFenetre = (f: Fenetre, echelle = 1): string => [f.x, f.y, f.w, f.h].map((v) => v / echelle).join(' ');
