/**
 * LES LAMPES D'UNE IDÉE, EN IMAGE — « je ne vois pas où on choisit vraiment les lampes elles-mêmes » (un lecteur neuf,
 * devant des cartes qui ne montraient que des halos vus d'en haut). À côté du petit plan, les vrais modèles posés : deux
 * au plus, celui qu'on regarde d'abord. L'image dit aussi le mot : une barre lumineuse se voit.
 */
import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';
import { luminance } from '../geometry/appearance';
import { luminaireDe, modeleDe, type LuminaireComplet, type PointDeLumiere } from '../geometry/luminaires';
import type { PointPropose } from '../geometry/propositionsLumiere';
import { radius, useTheme } from '../theme';
import { VignetteLuminaire } from './VignetteLuminaire';

/** L'air autour des cases. */
const CASE = 6;
const BOIS = '#A87B52';
let numero = 0;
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

const pendUneBarre = (l: LuminaireComplet) => {
  const m = modeleDe(l.modele);
  return !!m?.long && !!m.descente && m.forme === 'ligne';
};

/**
 * LA BARRE, ALLUMÉE, DE FACE, AU-DESSUS D'UNE TABLE — seule et de biais, ce n'était qu'un trait noir penché : un lecteur
 * neuf n'y voyait pas une lampe. Sa lumière et la table disent ce qu'elle est, et où elle va.
 */
function BarreSurLaTable({ luminaire, largeur, hauteur }: { luminaire: LuminaireComplet; largeur: number; hauteur: number }) {
  const cle = useMemo(() => `lueur-de-barre-${++numero}`, []);
  // La barre plus courte que la table, de l'air entre les deux, une lueur qui s'éteint : pleine et large, on lisait une banquette.
  const [barre, table, marge, long] = [hauteur * 0.36, hauteur * 0.74, Math.round(largeur * 0.14), Math.round(largeur * 0.72)];
  return (
    <View testID="barre-sur-la-table" style={{ width: largeur, height: hauteur }}>
      <Svg width={largeur} height={hauteur} style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id={cle} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFC24A" stopOpacity={0.8} />
            <Stop offset="1" stopColor="#FFD98F" stopOpacity={0.12} />
          </LinearGradient>
        </Defs>
        <Polygon points={`${marge},${barre} ${largeur - marge},${barre} ${largeur * 0.94},${table} ${largeur * 0.06},${table}`} fill={`url(#${cle})`} />
        <Path d={`M${largeur * 0.12} ${table + 2}V${hauteur - 1}M${largeur * 0.88} ${table + 2}V${hauteur - 1}`} stroke={BOIS} strokeWidth={2} />
        <Rect x={largeur * 0.03} y={table} width={largeur * 0.94} height={3} rx={1} fill={BOIS} />
      </Svg>
      <View style={{ position: 'absolute', left: marge, top: 0 }}>
        <VignetteLuminaire luminaire={luminaire} largeur={long} hauteur={Math.round(barre + 2)} deFace caseClaire />
      </View>
      <View style={{ position: 'absolute', left: marge, right: marge, top: barre - 1, height: 2.5, borderRadius: 1, backgroundColor: '#FFE7B0' }} />
    </View>
  );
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
          {pendUneBarre(l) ? <BarreSurLaTable luminaire={l} largeur={largeur - 8} hauteur={h - 8} /> : <VignetteLuminaire luminaire={l} largeur={largeur - 8} hauteur={h - 8} caseClaire />}
        </View>
      ))}
    </View>
  );
});
