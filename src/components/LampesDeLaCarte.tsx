/**
 * LES LAMPES D'UNE IDÉE, EN IMAGE — « je ne vois pas où on choisit vraiment les lampes elles-mêmes » (un lecteur neuf,
 * devant des cartes qui ne montraient que des halos vus d'en haut). À côté du petit plan, les vrais modèles posés : deux
 * au plus, celui qu'on regarde d'abord. L'image dit aussi le mot : une barre lumineuse se voit.
 */
import React, { useMemo } from 'react';
import { View } from 'react-native';
import { luminaireDe, modeleDe, type LuminaireComplet, type PointDeLumiere } from '../geometry/luminaires';
import type { PointPropose } from '../geometry/propositionsLumiere';
import { VignetteLuminaire } from './VignetteLuminaire';

/** Ce que l'œil voit d'abord : ce qui pend ou se pose, puis au mur, puis le ruban ; le spot, à fleur, en dernier. */
const RANG = { dcl: 0, mural: 1, led: 2, spot: 3 } as Record<string, number>;

/** Les modèles d'une idée, chacun une fois, dans l'ordre où on les remarque. À leur taille courante : l'image sert à tous. */
export function lampesMontrees(points: readonly Pick<PointPropose, 'kind' | 'luminaire'>[], combien = 2): LuminaireComplet[] {
  const vus = new Set<string>();
  return [...points]
    .sort((a, b) => (RANG[a.kind] ?? 0) - (RANG[b.kind] ?? 0))
    .flatMap(({ kind, luminaire: { modele, finition } }) => {
      if (vus.has(modele) || !modeleDe(modele)) return [];
      vus.add(modele);
      return [luminaireDe({ modele, ...(finition ? { finition } : {}) }, kind as PointDeLumiere, { hauteur: 2.5 })];
    })
    .slice(0, combien);
}

export const LampesDeLaCarte = React.memo(function LampesDeLaCarte({ points, largeur, hauteur }: { points: readonly PointPropose[]; largeur: number; hauteur: number }) {
  const lampes = useMemo(() => lampesMontrees(points), [points]);
  const h = Math.floor((hauteur - 8) / 2);
  return (
    <View testID="lampes-de-la-carte" style={{ width: largeur, height: hauteur, alignItems: 'center', justifyContent: 'center' }}>
      {lampes.map((l) => <VignetteLuminaire key={l.modele} luminaire={l} largeur={largeur} hauteur={h} />)}
    </View>
  );
});
