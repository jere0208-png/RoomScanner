/**
 * LA PIÈCE NEUVE AU BOUT DU DOIGT (choix 50) : ses murs en pointillés bleus,
 * son nom, sa surface, sa cote, sa porte et sa fenêtre, là où elle se posera.
 * Un seul calque : le plan dessous ne se redessine pas (voir `store/planEnVol`).
 */
import React from 'react';
import { G, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import type { Pt, WallSeg } from '../geometry/floorplan';
import { WALL_T } from '../geometry/floorplan';
import { usePieceAPoser } from '../store/planEnVol';
import { useTheme } from '../theme';
import { frM2 } from '../ui/mots';

interface Repere {
  toPx: (p: Pt) => { x: number; y: number };
  scale: number;
}

/** La porte ouverte : son vantail et l'arc qu'il balaie, du côté `vers`. */
function vantail(o: WallSeg, vers: Pt, toPx: Repere['toPx']): string {
  const [p, q] = o.pivot === 'b' ? [o.b, o.a] : [o.a, o.b];
  const l = Math.hypot(q.x - p.x, q.z - p.z) || 1;
  let n = { x: -(q.z - p.z) / l, z: (q.x - p.x) / l };
  if ((vers.x - p.x) * n.x + (vers.z - p.z) * n.z < 0) n = { x: -n.x, z: -n.z };
  const [P, Q, E] = [toPx(p), toPx(q), toPx({ x: p.x + n.x * l, z: p.z + n.z * l })];
  const r = Math.hypot(Q.x - P.x, Q.y - P.y);
  const sens = (E.x - P.x) * (Q.y - P.y) - (E.y - P.y) * (Q.x - P.x) > 0 ? 1 : 0;
  return `M ${P.x} ${P.y} L ${E.x} ${E.y} A ${r} ${r} 0 0 ${sens} ${Q.x} ${Q.y}`;
}

export function PieceNeuveEnVol({ mapping }: { mapping: Repere }) {
  const c = useTheme();
  const piece = usePieceAPoser((s) => s.piece);
  if (!piece || piece.contour.length < 3) return null;
  const pts = piece.contour.map(mapping.toPx);
  const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
  const centre = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
  const enMetres = piece.contour.reduce((m, p) => ({ x: m.x + p.x / pts.length, z: m.z + p.z / pts.length }), { x: 0, z: 0 });
  const trait = Math.max(3, Math.min(6, WALL_T * mapping.scale * 0.6));
  // La cote du côté le plus bas à l'écran : le doigt ne la couvre pas.
  const bas = pts
    .map((p, i) => ({ p, q: pts[(i + 1) % pts.length], a: piece.contour[i], b: piece.contour[(i + 1) % pts.length] }))
    .filter((s) => Math.hypot(s.a.x - s.b.x, s.a.z - s.b.z) > 0.5)
    .sort((s, t) => t.p.y + t.q.y - (s.p.y + s.q.y))[0];
  const mot = (x: number, y: number, texte: string, corps: number, teinte: string, gras: '600' | '700') =>
    [3, 0].map((lisere) => (
      <SvgText
        key={`${texte}${lisere}`}
        x={x}
        y={y}
        fontSize={corps}
        fontWeight={gras}
        textAnchor="middle"
        fill={lisere ? c.surface : teinte}
        stroke={lisere ? c.surface : 'none'}
        strokeWidth={lisere}
        strokeLinejoin="round">
        {texte}
      </SvgText>
    ));
  return (
    <G pointerEvents="none" testID="piece-neuve-en-vol">
      <Polygon points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill={c.blue} fillOpacity={0.12} stroke={c.bleuTexte} strokeWidth={trait} strokeDasharray={`${trait * 2} ${trait * 1.3}`} />
      {piece.baies.map(({ o, chezElle }) => {
        const [a, b] = [mapping.toPx(o.a), mapping.toPx(o.b)];
        // Aux toilettes, la porte s'ouvre de l'autre côté de la cloison.
        const milieu = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
        const vers = chezElle ? enMetres : { x: 2 * milieu.x - enMetres.x, z: 2 * milieu.z - enMetres.z };
        return (
          <G key={o.type}>
            <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={c.surface} strokeWidth={Math.max(trait, WALL_T * mapping.scale) + 2} />
            {o.type === 'door' ? (
              <Path d={vantail(o, vers, mapping.toPx)} fill="none" stroke={c.bleuTexte} strokeWidth={1.6} />
            ) : (
              <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={c.bleuTexte} strokeWidth={2} />
            )}
          </G>
        );
      })}
      {mot(centre.x, centre.y - 2, piece.nom || 'Pièce', 13, c.bleuTexte, '700')}
      {mot(centre.x, centre.y + 12, `${frM2(piece.aire)} m²`, 11, c.inkSoft, '600')}
      {bas
        ? mot(
            (bas.p.x + bas.q.x) / 2,
            (bas.p.y + bas.q.y) / 2 + trait + 14,
            `${(Math.hypot(bas.a.x - bas.b.x, bas.a.z - bas.b.z) - WALL_T).toFixed(2).replace('.', ',')} m`,
            11.5,
            c.bleuTexte,
            '700',
          )
        : null}
    </G>
  );
}
