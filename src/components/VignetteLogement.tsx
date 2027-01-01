/**
 * UN LOGEMENT EN PETIT — ses murs, son jour, ses meubles, sans un mot. Les
 * trois sont à la même échelle : on voit lequel est grand avant de lire.
 */
import React from 'react';
import Svg, { G, Line, Path, Rect } from 'react-native-svg';
import { logementNu, type CleDeLogement } from '../data/logements';
import { WALL_T } from '../geometry/floorplan';
import { useTheme } from '../theme';

/** Le plus grand des trois, d'un mur à l'autre (m) : il remplit la vignette. */
const LARGEUR_M = 10.2 + 2 * WALL_T;
const HAUTEUR_M = 6.6 + 2 * WALL_T;

export const VignetteLogement = React.memo(function VignetteLogement({ cle, largeur }: { cle: CleDeLogement; largeur: number }) {
  const c = useTheme();
  const { walls, openings, objects } = logementNu(cle);
  const k = largeur / LARGEUR_M;
  const hauteur = Math.ceil(HAUTEUR_M * k);
  const xs = walls.flatMap((w) => [w.a.x, w.b.x]);
  const zs = walls.flatMap((w) => [w.a.z, w.b.z]);
  const [L, P] = [Math.max(...xs), Math.max(...zs)];
  const X = (x: number) => +(largeur / 2 + (x - L / 2) * k).toFixed(2);
  const Z = (z: number) => +(hauteur / 2 + (z - P / 2) * k).toFixed(2);
  // Une façade s'épaissit vers le dehors ; un refend est à son axe.
  const facade = Math.max(1.8, WALL_T * 1.6 * k);
  const trait = (w: { a: { x: number; z: number }; b: { x: number; z: number } }) => ({ x1: X(w.a.x), y1: Z(w.a.z), x2: X(w.b.x), y2: Z(w.b.z) });
  return (
    <Svg width={largeur} height={hauteur}>
      <Rect x={X(0)} y={Z(0)} width={L * k} height={P * k} fill={c.surface} />
      {objects
        .filter((o) => o.height > 0.05 && o.transform[13] < 1.2)
        .map((o) => {
          const t = o.transform;
          const [w, d] = [o.width / 2, o.depth / 2];
          const coin = (a: number, b: number) => `${X(t[12] + t[0] * a + t[8] * b)} ${Z(t[14] + t[2] * a + t[10] * b)}`;
          return <Path key={o.id} d={`M${coin(-w, -d)}L${coin(w, -d)}L${coin(w, d)}L${coin(-w, d)}Z`} fill={c.blueSoft} stroke={c.blue} strokeWidth={0.7} strokeLinejoin="round" />;
        })}
      <G>
        {walls.map((w) => (
          <Line key={w.id} {...trait(w)} stroke={c.ink} strokeWidth={w.deuxFaces ? facade * 0.7 : facade} strokeLinecap="square" />
        ))}
        {openings.map((o) => (
          <Line key={o.id} {...trait(o)} stroke={o.type === 'window' ? c.sky : c.surface} strokeWidth={facade} />
        ))}
      </G>
    </Svg>
  );
});
