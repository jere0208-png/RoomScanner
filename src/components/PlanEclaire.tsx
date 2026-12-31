/**
 * LA LUMIÈRE SUR LE PLAN — la pièce vue de haut, LE SOIR : le sol est sombre, et
 * la lumière tombe là où sont les lampes. Aucun mot à connaître, aucun nombre :
 * on voit ce qui sera éclairé et ce qui restera doux, en clair comme en sombre.
 */
import React, { useMemo } from 'react';
import Svg, { Circle, ClipPath, Defs, G, Line, Polygon, Polyline, RadialGradient, Rect, Stop } from 'react-native-svg';
import { luminance } from '../geometry/appearance';
import { faisceauAuSol } from '../geometry/dessinEclairage';
import type { Pt } from '../geometry/floorplan';
import { empriseDe, modeleDe } from '../geometry/luminaires';
import type { PieceAEclairer, PointPropose } from '../geometry/propositionsLumiere';
import { useTheme } from '../theme';
import { bleuFenetre } from '../ui/encreElec';

/** Le soir, la même pièce dans les deux thèmes. */
const NUIT = { sol: '#343B49', meuble: '#4A5364', trait: '#687388', mur: '#0F131B', murSombre: '#DCE3EE' };
const LUEUR = '#FFD27A';
/** La lampe elle-même : blanche, éblouie, cernée pour se compter d'un regard. */
const LAMPE = '#FFF8E7';
const CERNE = '#F5A300';
let numero = 0;

export const PlanEclaire = React.memo(function PlanEclaire({
  piece,
  points,
  largeur,
  hauteur,
  marge = 9,
}: {
  piece: PieceAEclairer;
  points: PointPropose[];
  /** En points d'écran. */
  largeur: number;
  hauteur: number;
  marge?: number;
}) {
  const c = useTheme();
  const nuit = luminance(c.bg) < 0.3;
  const cle = useMemo(() => `plan-eclaire-${++numero}`, []);
  const xs = piece.contour.map((p) => p.x);
  const zs = piece.contour.map((p) => p.z);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const k = Math.min((largeur - 2 * marge) / (x1 - x0), (hauteur - 2 * marge) / (z1 - z0));
  const t = (p: Pt) => ({ x: largeur / 2 + (p.x - (x0 + x1) / 2) * k, y: hauteur / 2 + (p.z - (z0 + z1) / 2) * k });
  const poly = (pts: Pt[]) => pts.map(t).map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const mur = Math.max(2, Math.min(5, 0.09 * k));
  return (
    <Svg width={largeur} height={hauteur}>
      <Defs>
        <ClipPath id={cle}>
          <Polygon points={poly(piece.contour)} />
        </ClipPath>
        <RadialGradient id={`${cle}-lueur`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={LUEUR} stopOpacity={0.95} />
          <Stop offset="0.4" stopColor={LUEUR} stopOpacity={0.55} />
          <Stop offset="1" stopColor={LUEUR} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Polygon points={poly(piece.contour)} fill={NUIT.sol} />
      <G clipPath={`url(#${cle})`}>
        {(piece.meubles ?? []).map((m) => {
          const [a, b] = [Math.cos(m.yaw), Math.sin(m.yaw)];
          const coins = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => ({
            x: m.cx + (a * u * m.width - b * v * m.depth) / 2,
            z: m.cz + (b * u * m.width + a * v * m.depth) / 2,
          }));
          return <Polygon key={m.id} points={poly(coins)} fill={NUIT.meuble} stroke={NUIT.trait} strokeWidth={0.8} strokeLinejoin="round" />;
        })}
        {/* LES TACHES D'ABORD : la lumière passe sur les meubles, sous les lampes. */}
        {points.map((p, i) => {
          const h = faisceauAuSol(p, piece.hauteur);
          if (h.trace) {
            return (
              <G key={i}>
                {[2, 1.2, 0.5].map((l) => (
                  <Polyline key={l} points={poly(h.trace!)} fill="none" stroke={LUEUR} strokeOpacity={0.26} strokeWidth={h.rayon * l * k} strokeLinejoin="round" />
                ))}
              </G>
            );
          }
          const q = t(p.at);
          return <Circle key={i} cx={q.x} cy={q.y} r={h.rayon * k * 1.15} fill={`url(#${cle}-lueur)`} />;
        })}
      </G>
      <Polygon points={poly(piece.contour)} fill="none" stroke={nuit ? NUIT.murSombre : NUIT.mur} strokeWidth={mur} strokeLinejoin="round" />
      {piece.ouvertures.map((o, i) => {
        const [a, b] = [t(o.a), t(o.b)];
        return <Line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={o.type === 'window' ? bleuFenetre(c) : NUIT.sol} strokeWidth={mur} />;
      })}
      {points.map((p, i) => {
        if (p.trace) return <Polyline key={i} points={poly(p.ferme ? [...p.trace, p.trace[0]] : p.trace)} fill="none" stroke={LAMPE} strokeWidth={2} strokeLinejoin="round" />;
        const q = t(p.at);
        const e = empriseDe(p.luminaire);
        const m = modeleDe(p.luminaire.modele);
        if (p.mur) return <Circle key={i} cx={q.x + p.mur.nx * 4} cy={q.y + p.mur.nz * 4} r={3.6} fill={LAMPE} stroke={CERNE} strokeWidth={1.2} />;
        if (m?.long || e.long > e.large * 1.5) {
          const L = Math.max(10, e.long * k);
          return (
            <G key={i} transform={`translate(${q.x} ${q.y}) rotate(${((p.luminaire.angle ?? 0) * 180) / Math.PI})`}>
              <Rect x={-L / 2} y={-2.2} width={L} height={4.4} rx={2.2} fill={LAMPE} stroke={CERNE} strokeWidth={1.2} />
            </G>
          );
        }
        if (p.kind === 'spot') return <Circle key={i} cx={q.x} cy={q.y} r={3} fill={LAMPE} stroke={CERNE} strokeWidth={1.2} />;
        return <Circle key={i} cx={q.x} cy={q.y} r={Math.max(4.5, (e.long * k) / 2)} fill={LAMPE} stroke={CERNE} strokeWidth={2} />;
      })}
    </Svg>
  );
});

/** Le signe des idées d'éclairage dans un menu : une pièce, le soir, sous ses lampes. */
export function SigneDesIdees({ taille = 36 }: { taille?: number }) {
  return (
    <Svg width={taille} height={taille} viewBox="0 0 36 36">
      <Defs>
        <RadialGradient id="signe-idees" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={LUEUR} stopOpacity={1} />
          <Stop offset="1" stopColor={LUEUR} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x={2} y={4} width={32} height={28} rx={4} fill={NUIT.sol} />
      {[[11, 12], [25, 12], [11, 24], [25, 24]].map(([x, y]) => (
        <G key={`${x}-${y}`}>
          <Circle cx={x} cy={y} r={8} fill="url(#signe-idees)" />
          <Circle cx={x} cy={y} r={2.2} fill={LAMPE} />
        </G>
      ))}
    </Svg>
  );
}
