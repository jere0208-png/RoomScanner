/**
 * LA PIÈCE MEUBLÉE, VUE DE HAUT — la vignette des « Idées de meubles ». La pièce
 * entière, ses portes, ses fenêtres, et chaque meuble sous le symbole qu'il a
 * déjà sur le plan. Aucun mot : le nom est sous l'image.
 */
import React from 'react';
import Svg, { G, Line, Polygon, Polyline, Rect } from 'react-native-svg';
import type { ObjectData } from 'react-native-room-scan';
import { luminance } from '../geometry/appearance';
import type { Pt } from '../geometry/floorplan';
import { meridienneDe, modeleVu, symboleDuMeuble, traceFerme } from '../geometry/furniture';
import { useTheme } from '../theme';
import { bleuFenetre } from '../ui/encreElec';

const JOUR = { sol: '#F1E6D6', meuble: '#FFFFFF', neuf: '#BFD3FF', trait: '#4B5566', mur: '#0F131B' };
const NUIT = { sol: '#39414F', meuble: '#5B6678', neuf: '#2F62D9', trait: '#D5DCE8', mur: '#DCE3EE' };

export interface PieceDessinee {
  contour: Pt[];
  portes: { a: Pt; b: Pt }[];
  fenetres: { a: Pt; b: Pt }[];
}

/** Ce qui est au sol d'abord, ce qui est au mur ensuite : un tapis ne couvre pas la table. */
const bas = (o: ObjectData) => o.transform[13] - o.height / 2;

export const PlanMeuble = React.memo(function PlanMeuble({
  piece,
  meubles,
  neufs,
  largeur,
  hauteur,
  marge = 9,
}: {
  piece: PieceDessinee;
  meubles: readonly ObjectData[];
  /** Parmi eux, ceux que l'idée apporte : bleus, pour les voir au milieu des siens. */
  neufs?: readonly ObjectData[];
  /** En points d'écran. */
  largeur: number;
  hauteur: number;
  marge?: number;
}) {
  const c = useTheme();
  const t = luminance(c.bg) < 0.3 ? NUIT : JOUR;
  const xs = piece.contour.map((p) => p.x);
  const zs = piece.contour.map((p) => p.z);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const k = Math.min((largeur - 2 * marge) / (x1 - x0), (hauteur - 2 * marge) / (z1 - z0));
  const ici = (x: number, z: number) => ({ x: largeur / 2 + (x - (x0 + x1) / 2) * k, y: hauteur / 2 + (z - (z0 + z1) / 2) * k });
  const contour = piece.contour.map((p) => ici(p.x, p.z)).map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const mur = Math.max(2, Math.min(5, 0.09 * k));
  return (
    <Svg width={largeur} height={hauteur}>
      <Polygon points={contour} fill={t.sol} />
      {[...meubles].sort((a, b) => bas(a) - bas(b) || b.width * b.depth - a.width * a.depth).map((o) => {
        const q = ici(o.transform[12], o.transform[14]);
        const [w, d] = [o.width * k, o.depth * k];
        const dessin = symboleDuMeuble(o.category, w, d, meridienneDe(o), modeleVu(o));
        const fond = neufs?.includes(o) ? t.neuf : t.meuble;
        const cap = (Math.atan2(o.transform[2], o.transform[0]) * 180) / Math.PI;
        return (
          <G key={o.id} transform={`translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) rotate(${cap.toFixed(1)})`}>
            {dessin.corps ? <Rect x={-w / 2} y={-d / 2} width={w} height={d} fill={fond} stroke={t.trait} strokeWidth={0.8} /> : null}
            {dessin.traits.map((trace, i) => (
              <Polyline
                key={i}
                points={trace.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
                fill={traceFerme(trace) ? fond : 'none'}
                stroke={t.trait}
                strokeWidth={0.8}
                strokeLinejoin="round"
              />
            ))}
          </G>
        );
      })}
      <Polygon points={contour} fill="none" stroke={t.mur} strokeWidth={mur} strokeLinejoin="round" />
      {[...piece.portes, ...piece.fenetres].map((o, i) => {
        const [a, b] = [ici(o.a.x, o.a.z), ici(o.b.x, o.b.z)];
        return <Line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={i >= piece.portes.length ? bleuFenetre(c) : t.sol} strokeWidth={mur} />;
      })}
    </Svg>
  );
});

/** Le signe des idées de meubles : une pièce, son canapé, sa table. */
export function SigneDesMeubles({ taille = 36, couleur }: { taille?: number; couleur?: string }) {
  const c = useTheme();
  const trait = couleur ?? c.ink;
  return (
    <Svg width={taille} height={taille} viewBox="0 0 36 36">
      <Rect x={4} y={5} width={28} height={26} rx={3} fill="none" stroke={trait} strokeWidth={2.6} />
      <Rect x={9} y={10} width={13} height={6} rx={2} fill={trait} />
      <Rect x={12} y={19} width={7} height={4} rx={1.2} fill={trait} opacity={0.55} />
      <Rect x={25} y={17} width={3.5} height={9} rx={1.2} fill={trait} />
    </Svg>
  );
}
