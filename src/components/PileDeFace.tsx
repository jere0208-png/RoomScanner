/**
 * LA PILE VUE DE FACE — des meubles l'un sur l'autre, chacun à sa hauteur,
 * relié à son nom. Deux lecteurs sur deux désignent le meuble haut tout de
 * suite ; la liste seule montrait deux lignes à la même icône.
 */
import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import type { BoiteDeFace } from '../geometry/empiles';
import { frCategory } from '../geometry/furniture';
import { useTheme } from '../theme';
import { Presse } from './Presse';

const LARGE = 118;
/** Le bord du dessin, et la place du trait qui mène au nom. */
const MARGE = 8;
/** En deçà (un tapis, une plaque), un meuble ne serait qu'un trait. */
const MINCE = 5;

export function PileDeFace({ face, lignes, hauteur, montre, onMontrer, onChoisir }: {
  /** Les meubles, du plus haut au plus bas. */
  face: BoiteDeFace[];
  /** Le meuble de chaque ligne de la carte, en regard ; `null` : autre chose. */
  lignes: (string | null)[];
  hauteur: number;
  montre: string | null;
  onMontrer: (id: string | null) => void;
  onChoisir: (id: string) => void;
}) {
  const c = useTheme();
  const u0 = Math.min(...face.map((b) => b.u0));
  const u1 = Math.max(...face.map((b) => b.u1));
  const bas = Math.min(0, ...face.map((b) => b.y0));
  const k = Math.min((LARGE - 2 * MARGE) / (u1 - u0), (hauteur - 2 * MARGE) / (Math.max(2.2, ...face.map((b) => b.y1)) - bas));
  const x = (u: number) => LARGE / 2 - 4 + (u - (u0 + u1) / 2) * k;
  const y = (v: number) => hauteur - MARGE - (v - bas) * k;
  const cadre = (b: BoiteDeFace) => {
    const h = Math.max(MINCE, y(b.y0) - y(b.y1));
    return { x: x(b.u0), y: y(b.y0) - h, w: x(b.u1) - x(b.u0), h };
  };
  const trait = (b: BoiteDeFace, teinte: string) => {
    const q = cadre(b);
    const m = q.x + q.w / 2;
    if (Math.min(q.w, q.h) < 14) return null;
    if (/washer|dryer/i.test(b.category)) return <Circle cx={m} cy={q.y + q.h / 2 + 2} r={Math.min(q.w, q.h) * 0.28} stroke={teinte} strokeWidth={1.3} fill="none" />;
    if (/^meubleTv/.test(b.modele ?? '')) {
      // Deux portes, la niche ouverte au milieu : celui que montrent « Décorer » et la 3D.
      const [g, d, yB] = [q.x + q.w / 3, q.x + (q.w * 2) / 3, q.y + q.h * 0.3];
      return (
        <G>
          <Rect x={g} y={q.y + 2} width={d - g} height={q.h - 4} fill={teinte} fillOpacity={0.22} />
          <Path d={`M${g} ${q.y}V${q.y + q.h}M${d} ${q.y}V${q.y + q.h}M${(q.x + g) / 2 - 2.5} ${yB}h5M${(q.x + q.w + d) / 2 - 2.5} ${yB}h5`} stroke={teinte} strokeWidth={1.2} fill="none" />
        </G>
      );
    }
    if (/storage/i.test(b.category)) {
      // Les poignées du côté de la main : en bas d'un meuble haut, en haut d'un meuble bas.
      const z = b.y0 > 1 ? q.y + q.h * 0.82 : q.y + q.h * 0.18;
      return <Path d={`M${m} ${q.y}V${q.y + q.h}M${m - 5} ${z - 3}v6M${m + 5} ${z - 3}v6`} stroke={teinte} strokeWidth={1.2} fill="none" />;
    }
    if (/oven|dishwasher/i.test(b.category)) return <Path d={`M${q.x + 4} ${q.y + 4.5}H${q.x + q.w - 4}M${q.x + 5} ${q.y + 8}H${q.x + q.w - 5}V${q.y + q.h - 3.5}H${q.x + 5}Z`} stroke={teinte} strokeWidth={1.1} fill="none" />;
    if (/refrigerator/i.test(b.category)) return <Path d={`M${q.x} ${q.y + q.h * 0.35}H${q.x + q.w}`} stroke={teinte} strokeWidth={1.2} />;
    return null;
  };
  // Le petit devant le grand : il reste visible, et sous le doigt. Celui qu'on tient passe devant tous.
  const aire = (b: BoiteDeFace) => (b.u1 - b.u0) * (b.y1 - b.y0);
  const devant = [...face].sort((a, b) => Number(a.id === montre) - Number(b.id === montre) || aire(b) - aire(a));
  const pas = hauteur / lignes.length;
  return (
    // Le dessin double les noms d'à côté : VoiceOver lit les noms.
    <View style={{ width: LARGE, height: hauteur }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={LARGE} height={hauteur}>
        <Line x1={2} x2={LARGE - 12} y1={y(0) + 0.7} y2={y(0) + 0.7} stroke={c.ink} strokeWidth={1.6} strokeLinecap="round" />
        {lignes.map((id, i) => {
          const b = face.find((q) => q.id === id);
          if (!b) return null;
          const q = cadre(b);
          const [a, z] = [q.y + q.h / 2, pas * (i + 0.5)];
          return <Path key={b.id} d={`M${q.x + q.w} ${a}C${LARGE - 6} ${a} ${LARGE - 10} ${z} ${LARGE} ${z}`} stroke={id === montre ? c.blue : c.lineStrong} strokeWidth={1.2} fill="none" />;
        })}
        {devant.map((b) => {
          const vif = b.id === montre;
          const q = cadre(b);
          const teinte = vif ? c.blue : c.inkSoft;
          return (
            <G key={b.id} opacity={montre && !vif ? 0.4 : 1}>
              <Rect x={q.x} y={q.y} width={q.w} height={q.h} rx={2} fill={vif ? c.blueSoft : c.surface} stroke={teinte} strokeWidth={vif ? 2 : 1.3} />
              {trait(b, teinte)}
            </G>
          );
        })}
      </Svg>
      {devant.map((b) => {
        const q = cadre(b);
        return (
          <Presse
            key={b.id}
            fixe
            opacite={1}
            testID={`face-${b.id}`}
            accessibilityRole="button"
            accessibilityLabel={frCategory(b.category)}
            style={{ position: 'absolute', left: q.x, top: q.y, width: q.w, height: q.h }}
            onPressIn={() => onMontrer(b.id)}
            onPressOut={() => onMontrer(null)}
            onPress={() => onChoisir(b.id)}>
            <View />
          </Presse>
        );
      })}
    </View>
  );
}
