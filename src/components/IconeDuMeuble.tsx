/**
 * LA SILHOUETTE DU MEUBLE CHOISI, devant son nom : le dessin même du plan.
 *
 * Un fauteuil servait pour tous : touché une table, on lisait « Table à
 * manger » à côté d'un fauteuil. Le symbole du plan est la seule image qui
 * existe pour CHAQUE sorte de meuble, et c'est celle qu'on vient de toucher.
 */
import React from 'react';
import Svg, { Path } from 'react-native-svg';
import type { ObjectData } from 'react-native-room-scan';
import { meridienneDe, modeleVu, symboleDuMeuble } from '../geometry/furniture';

const COTE = 26;

export function IconeDuMeuble({ meuble, teinte }: { meuble: ObjectData; teinte: string }) {
  const grand = Math.max(meuble.width, meuble.depth);
  // Une télé, un miroir : quelques centimètres d'épaisseur, et plus rien à voir. On leur en donne un peu.
  const l = Math.max(meuble.width, grand * 0.3);
  const p = Math.max(meuble.depth, grand * 0.3);
  const k = (COTE - 2) / Math.max(l, p);
  const [w, d] = [l * k, p * k];
  const { corps, traits } = symboleDuMeuble(meuble.category, w, d, meridienneDe(meuble), modeleVu(meuble));
  const emprise = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([x, y]) => ({ x: (x * w) / 2, y: (y * d) / 2 }));
  // Demi-tour : le plan dessine un meuble dos en bas ; seul, on attend la tête du lit et le dossier en haut.
  const trace = [...(corps ? [emprise] : []), ...traits]
    .map((t) => t.map((q, i) => `${i ? 'L' : 'M'}${(COTE / 2 - q.x).toFixed(1)} ${(COTE / 2 - q.y).toFixed(1)}`).join(''))
    .join('');
  return (
    <Svg width={COTE} height={COTE}>
      <Path d={trace} fill={teinte} fillOpacity={0.14} stroke={teinte} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
}
