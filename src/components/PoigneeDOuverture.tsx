import React, { useEffect, useMemo, useRef } from 'react';
import { PanResponder, View } from 'react-native';
import { segLength, type Pt, type WallSeg } from '../geometry/floorplan';
import { atterrir, planEnVol, volerLAction } from '../store/planEnVol';
import type { CadrageEcran } from '../ui/feuilleDuPlan';
import { creerPrise } from '../ui/geste';
import { haptic, releaseHaptic } from '../ui/haptic';

/** Ce qu'un doigt attrape en travers du mur (points). */
const PRISE = 44;

/**
 * LA PORTE, LA FENÊTRE CHOISIE SE GLISSE — le long de son mur, et sur un
 * autre mur si le doigt y va. Rien ne se dessine de plus : on la touche, on la
 * tire, comme un meuble. Elle garde ses mesures ; là où elle ne tient pas, elle
 * reste où elle était, et le lâcher dit de combien il s'en faut (`onDire`).
 * Un appui sans glisser rend la main au plan (`onTap`).
 */
export function PoigneeDOuverture({
  o,
  mapping,
  onTap,
  onDire,
}: {
  o: WallSeg;
  mapping: Pick<CadrageEcran, 'deltaToMeters' | 'toPx'>;
  onTap: () => void;
  /** `cible` : là où le doigt l'a lâchée. */
  onDire?: (id: string, mot: string | null, cible: Pt) => void;
}) {
  const vif = useRef({ o, mapping, onTap, onDire });
  vif.current = { o, mapping, onTap, onDire };
  const depart = useRef<{ id: string; c: Pt } | null>(null);
  const vise = useRef<Pt | null>(null);
  const seuil = useRef(creerPrise()).current;
  const poser = useMemo(
    () => () => {
      const p = vise.current;
      const d = depart.current;
      vise.current = null;
      releaseHaptic('butee');
      if (!p || !d) return false;
      let mot: string | null = null;
      atterrir((st) => {
        mot = st.deplacerOuverture(d.id, p);
      });
      vif.current.onDire?.(d.id, mot, p);
      return true;
    },
    [],
  );
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: () => {
          seuil.reprendre();
          vise.current = null;
          const x = vif.current.o;
          depart.current = { id: x.id, c: { x: (x.a.x + x.b.x) / 2, z: (x.a.z + x.b.z) / 2 } };
        },
        onPanResponderMove: (_e, g) => {
          const d = depart.current;
          if (!d) return;
          // Un second doigt se pose : on pince, on ne déplace plus rien.
          if (g.numberActiveTouches > 1) {
            depart.current = null;
            vise.current = null;
            if (planEnVol()) atterrir();
            return;
          }
          if (!seuil.franchi(g.dx, g.dy)) return;
          const pas = vif.current.mapping.deltaToMeters(g.dx, g.dy);
          const p = { x: d.c.x + pas.x, z: d.c.z + pas.z };
          vise.current = p;
          let mot: string | null = null;
          const bouge = volerLAction((st) => {
            mot = st.deplacerOuverture(d.id, p);
          });
          // Revenue d'où elle part : rien à montrer en vol.
          if (!bouge && planEnVol()) atterrir();
          if (mot) haptic('butee', true);
          else releaseHaptic('butee');
        },
        onPanResponderRelease: (_e, g) => {
          // Glissée d'un trait puis tenue : plus aucun mouvement n'est venu le dire.
          const d = depart.current;
          if (d && !vise.current && seuil.franchi(g.dx, g.dy)) {
            const pas = vif.current.mapping.deltaToMeters(g.dx, g.dy);
            vise.current = { x: d.c.x + pas.x, z: d.c.z + pas.z };
          }
          if (!poser() && depart.current && !seuil.hesite(g.dx, g.dy)) vif.current.onTap();
        },
        onPanResponderTerminate: () => {
          poser();
        },
      }),
    [seuil, poser],
  );
  // Une poignée qui s'en va en plein geste pose ce qu'elle montrait.
  useEffect(
    () => () => {
      poser();
    },
    [poser],
  );

  const [a, b] = [mapping.toPx(o.a), mapping.toPx(o.b)];
  const long = Math.max(PRISE, Math.hypot(b.x - a.x, b.y - a.y));
  const angle = segLength(o) > 0 ? (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI : 0;
  return (
    <View
      testID="poignee-ouverture"
      style={{
        position: 'absolute',
        left: (a.x + b.x) / 2 - long / 2,
        top: (a.y + b.y) / 2 - PRISE / 2,
        width: long,
        height: PRISE,
        transform: [{ rotate: `${angle}deg` }],
      }}
      {...pan.panHandlers}
    />
  );
}
