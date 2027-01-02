/**
 * LES LAMPES SUR LE PLAN D'UN PARTICULIER — une petite lampe claire, à sa place
 * et à sa taille. Ni symbole d'électricien, ni pointillé, ni numéro : ce qu'on
 * voit au plafond en levant la tête (voir `geometry/lampes`).
 *
 * L'électricien, lui, garde ses symboles (`CeilingLayer`, `FixtureLayer`).
 */
import React, { useMemo, useRef } from 'react';
import { PanResponder, View, type GestureResponderEvent } from 'react-native';
import { Circle, G, Path, Polyline, Rect } from 'react-native-svg';
import type { Fixture } from '../geometry/electrical';
import type { DessinDeLampe } from '../geometry/lampes';
import { niveauDe, roomParts, type WallSeg } from '../geometry/floorplan';
import { phraseDuCaisson } from '../geometry/ecarterDuCaisson';
import { dUnSeulTenant, murEntier, pieceEnFace } from '../geometry/murEntier';
import { useScanStore } from '../store/scanStore';
import type { Palette } from '../theme';
import type { CadrageEcran } from '../ui/feuilleDuPlan';
import { astuce } from '../ui/astuce';
import { creerPrise } from '../ui/geste';
import { haptic, releaseHaptic } from '../ui/haptic';
import { GROUPE_MUET, LigneAViser, RondAViser, TraceAViser } from './SurLaFeuille';

/** La lampe : blanche, éblouie, cernée de chaud — la même que dans la page des idées. */
export const LAMPE = '#FFF8E7';
export const CERNE = '#F5A300';
const LUEUR = '#FFC24B';
/** En points d'écran : jamais plus petite que ça, même tout le logement à l'écran. */
const RAYON_MINI = 2.6;
const MARGE_DU_DOIGT = 8;
const DOIGT_MINI = 14;

/** Le rayon d'une lampe ronde à l'écran ; la cible du doigt et la poignée en partent. */
export const rayonALEcran = (d: DessinDeLampe, echelle: number): number =>
  d.forme === 'rond' ? Math.max(RAYON_MINI, d.r * echelle) : d.forme === 'barre' ? Math.max(RAYON_MINI + 2, (d.long * echelle) / 2) : RAYON_MINI;

export const LampesLayer = React.memo(function LampesLayer({
  dessins,
  mapping,
  choisies,
  enAnneau,
  onChoisir,
  c,
}: {
  dessins: readonly DessinDeLampe[];
  mapping: Pick<CadrageEcran, 'scale' | 'toPx'>;
  /** La lampe tenue en main, ou toute sa ligne. */
  choisies?: ReadonlySet<string>;
  /** Un vase, dessous : la lampe ne le cache pas (voir `lampesSurUnObjet`). */
  enAnneau?: ReadonlySet<string>;
  onChoisir?: (id: string, e?: GestureResponderEvent) => void;
  c: Palette;
}) {
  const trait = Math.min(1.6, Math.max(0.7, mapping.scale * 0.022));
  return (
    <>
      {dessins.map((d) => {
        const prise = choisies?.has(d.id);
        const plein = enAnneau?.has(d.id) ? 'none' : LAMPE;
        const toucher = onChoisir ? (e: GestureResponderEvent) => onChoisir(d.id, e) : undefined;
        if (d.forme === 'trait') {
          const pts = (d.ferme ? [...d.pts, d.pts[0]] : d.pts).map(mapping.toPx);
          const points = pts.map((p) => `${p.x},${p.y}`).join(' ');
          return (
            // Ses dessins ne se touchent pas : l'iPhone compterait leur intérieur, et un ruban qui fait le tour de la pièce en prendrait tous les appuis.
            <G key={d.id} testID={`lampe-${d.id}`} pointerEvents={GROUPE_MUET}>
              {prise && <Polyline pointerEvents="none" points={points} fill="none" stroke={c.blue} strokeWidth={trait * 6} strokeOpacity={0.35} strokeLinejoin="round" />}
              <Polyline pointerEvents="none" points={points} fill="none" stroke={LUEUR} strokeOpacity={0.28} strokeWidth={trait * 5} strokeLinejoin="round" />
              <Polyline pointerEvents="none" points={points} fill="none" stroke={CERNE} strokeWidth={trait * 2.6} strokeLinejoin="round" />
              <Polyline pointerEvents="none" points={points} fill="none" stroke={LAMPE} strokeWidth={trait * 1.4} strokeLinejoin="round" />
              {toucher && <TraceAViser d={pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ')} large={18} accessible accessibilityLabel="Lampe" onPress={toucher} />}
            </G>
          );
        }
        const q = mapping.toPx(d.at);
        const r = rayonALEcran(d, mapping.scale);
        if (d.forme === 'barre') {
          const l = Math.max(3.2, d.large * mapping.scale);
          // La barre se projette par ses deux bouts : le plan peut être tourné.
          const u = mapping.toPx({ x: d.at.x + Math.cos(d.angle), z: d.at.z + Math.sin(d.angle) });
          const tour = (Math.atan2(u.y - q.y, u.x - q.x) * 180) / Math.PI;
          const barre = (e: number) => ({ x: -r - e, y: -l / 2 - e, width: 2 * (r + e), height: l + 2 * e, rx: l / 2 + e });
          return (
            <G key={d.id} testID={`lampe-${d.id}`} pointerEvents={GROUPE_MUET} transform={`translate(${q.x} ${q.y}) rotate(${tour})`}>
              <Rect pointerEvents="none" {...barre(trait * 2.4)} fill={LUEUR} fillOpacity={0.28} />
              {prise && <Rect pointerEvents="none" {...barre(trait * 3)} fill="none" stroke={c.blue} strokeWidth={trait * 1.6} />}
              <Rect pointerEvents="none" {...barre(0)} fill={plein} stroke={CERNE} strokeWidth={trait} />
              {/* La barre, pas le rond qui la contient : de près, il couvrait le mur et le meuble vasque. */}
              {toucher && <LigneAViser x1={-r} y1={0} x2={r} y2={0} corps={l} marge={2 * MARGE_DU_DOIGT} mini={DOIGT_MINI} strokeLinecap="round" accessible accessibilityLabel="Lampe" onPress={toucher} />}
            </G>
          );
        }
        return (
          <G key={d.id} testID={`lampe-${d.id}`} pointerEvents={GROUPE_MUET}>
            <Circle pointerEvents="none" cx={q.x} cy={q.y} r={r + trait * 2.4} fill={LUEUR} fillOpacity={0.28} />
            {prise && <Circle pointerEvents="none" cx={q.x} cy={q.y} r={r + trait * 3} fill="none" stroke={c.blue} strokeWidth={trait * 1.6} />}
            <Circle pointerEvents="none" cx={q.x} cy={q.y} r={r} fill={plein} stroke={CERNE} strokeWidth={trait} />
            {toucher && <RondAViser cx={q.x} cy={q.y} corps={r} marge={MARGE_DU_DOIGT} mini={DOIGT_MINI} accessible accessibilityLabel="Lampe" onPress={toucher} />}
          </G>
        );
      })}
    </>
  );
});

/** La lampe à côté de son nom, dans la liste de ce qu'il y a sous le doigt. */
export const SigneDeLampe = () => <Path d="M9 21h6v-1.5H9V21Zm3-19a7 7 0 0 0-4 12.7V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.3A7 7 0 0 0 12 2Z" fill={CERNE} />;

/** UNE APPLIQUE GLISSE LE LONG DE SON MUR, à la hauteur où elle est. */
export function PoigneeDApplique({ f, wall, center, rayon, mapping }: {
  f: Fixture;
  wall: WallSeg;
  center: { x: number; y: number };
  rayon: number;
  mapping: Pick<CadrageEcran, 'deltaToMeters'>;
}) {
  const vif = useRef({ f, wall, mapping });
  vif.current = { f, wall, mapping };
  // Le mur entier de sa pièce : une pièce accolée derrière l'arrêtait au milieu.
  const depart = useRef<{ mur: WallSeg; piece: string | null; along: number } | null>(null);
  const seuil = useRef(creerPrise()).current;
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: () => {
          seuil.reprendre();
          const { f: a, wall: w } = vif.current;
          const st = useScanStore.getState();
          const murs = st.walls.filter((x) => niveauDe(x) === niveauDe(w));
          const parts = roomParts(murs, st.rooms);
          const e = murEntier(murs, parts, w.id, pieceEnFace(w, a.side, parts)?.roomId);
          depart.current = e
            ? { mur: e.mur, piece: e.piece, along: dUnSeulTenant({ walls: [], fixtures: [a] }, e).fixtures[0].along }
            : { mur: w, piece: null, along: a.along };
          haptic('accroche');
        },
        onPanResponderMove: (_e, g) => {
          if (!seuil.franchi(g.dx, g.dy)) return;
          const { f: a, mapping: m } = vif.current;
          if (!depart.current) return;
          const { mur: w, piece, along } = depart.current;
          const d = m.deltaToMeters(g.dx, g.dy);
          const L = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) || 1;
          const pas = (d.x * (w.b.x - w.a.x) + d.z * (w.b.z - w.a.z)) / L;
          useScanStore.getState().surLeMur(w.id, piece, (st) => st.moveFixture(a.id, along + pas, a.height));
        },
        onPanResponderRelease: () => {
          releaseHaptic('accroche');
          // Jamais sur un autre appareil du même mur.
          const la = depart.current;
          if (!la) return;
          const st = useScanStore.getState();
          st.surLeMur(la.mur.id, la.piece, (ici) => ici.rangerLAppareil(vif.current.f.id));
          if (useScanStore.getState().ecarte !== vif.current.f.id) return;
          st.clearEcarte();
          astuce(phraseDuCaisson([vif.current.f])!, { icone: 'elec', famille: 'historique', action: { label: 'Annuler', faire: () => useScanStore.getState().undo() } });
        },
        onPanResponderTerminate: () => releaseHaptic('accroche'),
      }),
    [seuil],
  );
  return (
    <View
      testID="poignee-applique"
      style={{ position: 'absolute', left: center.x - rayon - 10, top: center.y - rayon - 10, width: (rayon + 10) * 2, height: (rayon + 10) * 2 }}
      {...pan.panHandlers}
    />
  );
}
