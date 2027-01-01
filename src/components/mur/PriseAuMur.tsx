/**
 * CE QUI SE PREND AU DOIGT, sur un mur : l'objet lui-même, ou un de ses bouts.
 * Une zone transparente posée dessus ; ailleurs, le doigt tourne la vue.
 */
import React, { useRef } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import type { Cadre } from '../../geometry/cotesDuMur';
import { estUnGlissement } from '../../ui/geste';

export interface GesteAuMur {
  /** Le doigt se pose, en points dans la vue. */
  prendre: (x: number, y: number) => void;
  tirer: (x: number, y: number) => void;
  /** Un second doigt : l'objet s'arrête où on le voit, jusqu'au lâcher. */
  arreter: () => void;
  /** `glisse` : faux pour un simple appui. */
  lacher: (glisse: boolean) => void;
}

export function PriseAuMur({
  zone,
  nom,
  indice,
  choisie,
  geste,
  children,
  testID,
}: {
  zone: Cadre;
  nom: string;
  indice?: string;
  choisie?: boolean;
  geste: GesteAuMur;
  children?: React.ReactNode;
  testID?: string;
}) {
  const vif = useRef({ zone, geste });
  vif.current = { zone, geste };
  const etat = useRef({ ox: 0, oy: 0, glisse: false, fini: true });
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // Une fois l'objet en main, rien ne le reprend : ni la vue, ni une feuille.
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: (e) => {
        const n = e.nativeEvent;
        const z = vif.current.zone;
        // La zone suit l'objet ; la page, elle, ne bouge pas : c'est là que le doigt se lit.
        etat.current = { ox: n.pageX - n.locationX - z.x, oy: n.pageY - n.locationY - z.y, glisse: false, fini: false };
        vif.current.geste.prendre(n.pageX - etat.current.ox, n.pageY - etat.current.oy);
      },
      onPanResponderMove: (e, g) => {
        const s = etat.current;
        if (s.fini) return;
        if (e.nativeEvent.touches.length > 1) {
          vif.current.geste.arreter();
          return;
        }
        if (!s.glisse && !estUnGlissement(g.dx, g.dy, 4)) return;
        s.glisse = true;
        vif.current.geste.tirer(e.nativeEvent.pageX - s.ox, e.nativeEvent.pageY - s.oy);
      },
      onPanResponderRelease: () => finir(),
      onPanResponderTerminate: () => finir(),
    }),
  ).current;
  const finir = useRef(() => {
    if (etat.current.fini) return;
    etat.current.fini = true;
    vif.current.geste.lacher(etat.current.glisse);
  }).current;
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="button"
      accessibilityLabel={nom}
      accessibilityHint={indice}
      accessibilityState={{ selected: !!choisie }}
      onAccessibilityTap={() => vif.current.geste.lacher(false)}
      style={[s.zone, { left: zone.x, top: zone.y, width: zone.w, height: zone.h }]}
      {...pan.panHandlers}>
      {children}
    </View>
  );
}

const s = StyleSheet.create({ zone: { position: 'absolute', alignItems: 'center', justifyContent: 'center' } });
