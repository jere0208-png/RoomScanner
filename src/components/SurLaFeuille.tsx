import React from 'react';
import { Circle, G, Line, Path, Rect, type CircleProps, type LineProps, type PathProps, type RectProps } from 'react-native-svg';
import type { PoseDeLaFeuille } from '../ui/feuilleDuPlan';

/**
 * UNE COUCHE DU PLAN, POSÉE À L'ÉCRAN PAR SA FEUILLE — voir `ui/feuilleDuPlan`.
 *
 * Et ce que le DOIGT vise. Un trait grandit avec le papier ; un doigt, non. Les
 * cibles invisibles se comptent donc en points d'écran, quel que soit le
 * zoom : elles lisent l'encre de leur feuille et se redressent seules, sans
 * que la couche qui les porte ait à se redessiner.
 */
const Encre = React.createContext(1);

export function SurLaFeuille({ f, children }: { f: PoseDeLaFeuille; children: React.ReactNode }) {
  return (
    <Encre.Provider value={f.encre}>
      <G transform={f.transform}>{children}</G>
    </Encre.Provider>
  );
}

/** Une ligne à viser : `corps`, ce qui est dessiné (sur la feuille), `marge` et `mini`, en points d'écran. */
export function LigneAViser({ corps = 0, marge = 0, mini = 0, ...p }: LineProps & { corps?: number; marge?: number; mini?: number }) {
  const e = React.useContext(Encre);
  return <Line {...p} stroke="transparent" strokeWidth={Math.max(mini / e, corps + marge / e)} />;
}

export function TraceAViser({ large, ...p }: PathProps & { large: number }) {
  const e = React.useContext(Encre);
  return <Path {...p} fill="none" stroke="transparent" strokeWidth={large / e} />;
}

export function RondAViser({ corps, marge, mini, ...p }: Omit<CircleProps, 'r'> & { corps: number; marge: number; mini: number }) {
  const e = React.useContext(Encre);
  return <Circle {...p} r={Math.max(corps + marge / e, mini / e)} fill="transparent" />;
}

/** Un rectangle dessiné, et sa marge de prise tout autour. */
export function CadreAViser({ x, y, width, height, marge, ...p }: Omit<RectProps, 'x' | 'y' | 'width' | 'height'> & { x: number; y: number; width: number; height: number; marge: number }) {
  const m = marge / React.useContext(Encre);
  return <Rect {...p} x={x - m} y={y - m} width={width + 2 * m} height={height + 2 * m} fill="transparent" />;
}
