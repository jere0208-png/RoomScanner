/**
 * LES LAMPES D'UNE IDÉE, EN IMAGE — « je ne vois pas où on choisit vraiment les lampes elles-mêmes » (un lecteur neuf,
 * devant des cartes qui ne montraient que des halos vus d'en haut). À côté du petit plan, les vrais modèles posés : deux
 * au plus, celui qu'on regarde d'abord. L'image dit aussi le mot : une barre lumineuse se voit.
 */
import React, { useMemo } from 'react';
import { View } from 'react-native';
import { luminance } from '../geometry/appearance';
import { luminaireDe, modeleDe, type LuminaireComplet, type PointDeLumiere } from '../geometry/luminaires';
import type { PointPropose } from '../geometry/propositionsLumiere';
import { radius, useTheme } from '../theme';
import { VignetteLuminaire } from './VignetteLuminaire';

/** L'air autour des cases. */
const CASE = 6;
/** En thème sombre, la case reste claire : une barre noire y disparaissait. */
const CASE_DU_SOIR = '#D3D9E4';
/** Ce que l'œil voit d'abord : ce qui pend ou se pose, puis au mur, puis le ruban ; le spot, à fleur, en dernier. */
const RANG = { dcl: 0, mural: 1, led: 2, spot: 3 } as Record<string, number>;

/** Les modèles d'une idée, chacun une fois, dans l'ordre où on les remarque. Un modèle long se montre
 * court : une barre de deux mètres, dans une case, n'est qu'un trait. */
export function lampesMontrees(points: readonly Pick<PointPropose, 'kind' | 'luminaire'>[], combien = 2): LuminaireComplet[] {
  const vus = new Set<string>();
  return [...points]
    .sort((a, b) => (RANG[a.kind] ?? 0) - (RANG[b.kind] ?? 0))
    .flatMap(({ kind, luminaire: { modele, finition } }) => {
      const m = modeleDe(modele);
      if (!m || vus.has(modele)) return [];
      vus.add(modele);
      return [luminaireDe({ modele, ...(finition ? { finition } : {}), ...(m.long ? { taille: m.taille.min } : {}) }, kind as PointDeLumiere, { hauteur: 2.5 })];
    })
    .slice(0, combien);
}

export const LampesDeLaCarte = React.memo(function LampesDeLaCarte({ points, largeur, hauteur }: { points: readonly PointPropose[]; largeur: number; hauteur: number }) {
  const lampes = useMemo(() => lampesMontrees(points), [points]);
  const c = useTheme();
  const h = Math.floor((hauteur - 3 * CASE) / 2);
  return (
    <View testID="lampes-de-la-carte" style={{ width: largeur, height: hauteur, alignItems: 'center', justifyContent: 'center', gap: CASE }}>
      {lampes.map((l) => (
        // Une case chacune : l'une au-dessus de l'autre, deux suspensions se lisaient comme un seul objet.
        <View key={l.modele} style={{ padding: 4, borderRadius: radius.md, backgroundColor: luminance(c.bg) < 0.3 ? CASE_DU_SOIR : c.surface }}>
          <VignetteLuminaire luminaire={l} largeur={largeur - 8} hauteur={h - 8} />
        </View>
      ))}
    </View>
  );
});
