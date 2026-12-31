/**
 * LA LUMIÈRE SUR LE PLAN — une pièce, ses meubles, et les taches que font ses
 * lampes. Aucun nombre : on choisit avec les yeux.
 */
import React, { useMemo } from 'react';
import Svg, { Circle, ClipPath, Defs, G, Line, Polygon, Polyline, Rect } from 'react-native-svg';
import { luminance } from '../geometry/appearance';
import { faisceauAuSol } from '../geometry/dessinEclairage';
import type { Pt } from '../geometry/floorplan';
import { empriseDe, modeleDe } from '../geometry/luminaires';
import type { PieceAEclairer, PointPropose } from '../geometry/propositionsLumiere';
import { useTheme } from '../theme';
import { bleuFenetre } from '../ui/encreElec';

/** La couleur d'une lumière allumée, sur clair comme sur sombre. */
const LUEUR = '#FFC23D';
const CORPS = '#E39A00';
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
      </Defs>
      <Polygon points={poly(piece.contour)} fill={nuit ? '#151A22' : '#FFFFFF'} />
      <G clipPath={`url(#${cle})`}>
        {(piece.meubles ?? []).map((m) => {
          const [a, b] = [Math.cos(m.yaw), Math.sin(m.yaw)];
          const coins = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => ({
            x: m.cx + (a * u * m.width - b * v * m.depth) / 2,
            z: m.cz + (b * u * m.width + a * v * m.depth) / 2,
          }));
          return <Polygon key={m.id} points={poly(coins)} fill={nuit ? '#28313E' : '#EEF0F3'} stroke={nuit ? '#465163' : '#C5CBD4'} strokeWidth={0.8} strokeLinejoin="round" />;
        })}
        {/* LES TACHES D'ABORD : la lumière passe sur les meubles, sous les lampes. */}
        {points.map((p, i) => {
          const h = faisceauAuSol(p, piece.hauteur);
          if (h.trace) return <Polyline key={i} points={poly(h.trace)} fill="none" stroke={LUEUR} strokeOpacity={0.42} strokeWidth={h.rayon * 2 * k} strokeLinejoin="round" />;
          const q = t(p.at);
          return (
            <G key={i}>
              <Circle cx={q.x} cy={q.y} r={h.rayon * k} fill={LUEUR} fillOpacity={nuit ? 0.2 : 0.24} />
              <Circle cx={q.x} cy={q.y} r={h.rayon * k * 0.6} fill={LUEUR} fillOpacity={nuit ? 0.24 : 0.3} />
            </G>
          );
        })}
      </G>
      <Polygon points={poly(piece.contour)} fill="none" stroke={c.ink} strokeWidth={mur} strokeLinejoin="round" />
      {piece.ouvertures.map((o, i) => {
        const [a, b] = [t(o.a), t(o.b)];
        return <Line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={o.type === 'window' ? bleuFenetre(c) : nuit ? '#151A22' : '#FFFFFF'} strokeWidth={mur} />;
      })}
      {points.map((p, i) => {
        if (p.trace) return <Polyline key={i} points={poly(p.ferme ? [...p.trace, p.trace[0]] : p.trace)} fill="none" stroke={CORPS} strokeWidth={2} strokeLinejoin="round" />;
        const q = t(p.at);
        const e = empriseDe(p.luminaire);
        const m = modeleDe(p.luminaire.modele);
        if (p.mur) return <Circle key={i} cx={q.x + p.mur.nx * 4} cy={q.y + p.mur.nz * 4} r={3.4} fill={CORPS} />;
        if (m?.long || e.long > e.large * 1.5) {
          const L = Math.max(10, e.long * k);
          return (
            <G key={i} transform={`translate(${q.x} ${q.y}) rotate(${((p.luminaire.angle ?? 0) * 180) / Math.PI})`}>
              <Rect x={-L / 2} y={-2.2} width={L} height={4.4} rx={2.2} fill={CORPS} />
            </G>
          );
        }
        if (p.kind === 'spot') return <Circle key={i} cx={q.x} cy={q.y} r={2.9} fill={CORPS} stroke={nuit ? '#151A22' : '#FFFFFF'} strokeWidth={1} />;
        return <Circle key={i} cx={q.x} cy={q.y} r={Math.max(4.5, (e.long * k) / 2)} fill={nuit ? '#FFE7AE' : '#FFF6DC'} stroke={CORPS} strokeWidth={2} />;
      })}
    </Svg>
  );
});
