import React from 'react';
import { Platform } from 'react-native';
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

/**
 * UN GROUPE NE RÉPOND PAS POUR LUI-MÊME. Sur l'iPhone, quand aucun de ses
 * tracés ne prend le doigt, un `<G>` se teste à son tour sur leur réunion, tracés
 * muets compris, sans leur pair-impair et au mauvais endroit dès qu'il est tourné
 * ou agrandi (`RNSVGGroup.hitTest`). La couche du poché avalait ainsi les appuis
 * au milieu des pièces, et rien dessous ne répondait. Là-bas, « none » ne fait
 * taire que ce test : les enfants gardent leurs gestes. Sur une page web il les
 * ferait taire aussi, d'où la réserve.
 */
export const GROUPE_MUET = Platform.OS === 'ios' ? ('none' as const) : undefined;

export function SurLaFeuille({ f, children }: { f: PoseDeLaFeuille; children: React.ReactNode }) {
  return (
    <Encre.Provider value={f.encre}>
      <G transform={f.transform} pointerEvents={GROUPE_MUET}>{children}</G>
    </Encre.Provider>
  );
}

/**
 * LE CADRE D'UNE LIGNE À VISER. Sur l'iPhone, un groupe n'écoute le doigt que
 * dans le cadre de ses tracés, SANS l'épaisseur de leurs traits
 * (`RNSVGGroup.pathBounds`) : une ligne transparente, même large, y était
 * sourde de part et d'autre du mur ou du ruban qu'elle entoure. Cette bande
 * vide et muette donne au groupe son épaisseur ; la ligne répond toujours seule.
 * La bande exacte, pas son rectangle : le groupe se teste aussi dedans, et un
 * mur en biais aurait pris toute la pièce.
 */
function BandeMuette({ traits, large }: { traits: number[][]; large: number }) {
  const d = traits
    .filter(([x1, y1, x2, y2]) => x1 !== x2 || y1 !== y2)
    .map(([x1, y1, x2, y2]) => {
      const k = large / 2 / Math.hypot(x2 - x1, y2 - y1);
      const [nx, ny] = [(y1 - y2) * k, (x2 - x1) * k];
      return `M${x1 + nx} ${y1 + ny}L${x2 + nx} ${y2 + ny}L${x2 - nx} ${y2 - ny}L${x1 - nx} ${y1 - ny}Z`;
    })
    .join('');
  return d ? <Path d={d} fill="none" pointerEvents="none" /> : null;
}

/** Les traits droits d'un tracé « M x y L x y… » : tout ce que les rubans et les lampes écrivent. */
function traitsDroits(d: string): number[][] {
  const out: number[][] = [];
  let ici: number[] | null = null;
  for (const [, l, x, y] of d.matchAll(/([ML])\s*(-?[\d.]+(?:e-?\d+)?)[ ,]+(-?[\d.]+(?:e-?\d+)?)/g)) {
    const la = [Number(x), Number(y)];
    if (l === 'L' && ici) out.push([...ici, ...la]);
    ici = la;
  }
  return out;
}

/** Une ligne à viser : `corps`, ce qui est dessiné (sur la feuille), `marge` et `mini`, en points d'écran. */
export function LigneAViser({ corps = 0, marge = 0, mini = 0, ...p }: LineProps & { corps?: number; marge?: number; mini?: number }) {
  const e = React.useContext(Encre);
  const large = Math.max(mini / e, corps + marge / e);
  return (
    <>
      {p.pointerEvents === 'none' ? null : <BandeMuette traits={[[p.x1, p.y1, p.x2, p.y2].map(Number)]} large={large} />}
      <Line {...p} stroke="transparent" strokeWidth={large} />
    </>
  );
}

export function TraceAViser({ large, ...p }: PathProps & { large: number }) {
  const e = React.useContext(Encre);
  return (
    <>
      <BandeMuette traits={traitsDroits(String(p.d))} large={large / e} />
      <Path {...p} fill="none" stroke="transparent" strokeWidth={large / e} />
    </>
  );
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
