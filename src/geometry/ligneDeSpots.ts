/**
 * UNE LIGNE DE SPOTS AU NOMBRE VOULU — ce que faisait « Combien de spots ? » :
 * l'utilisateur dit combien, l'app les répartit. C'est la dernière carte de la
 * page des propositions, et la seule où l'on compte soi-même.
 */
import { modelesDuRole } from './choixDuLuminaire';
import { spreadPoints } from './ceiling';
import type { StyleDeLuminaire } from './luminaires';
import type { PieceAEclairer, PropositionDEclairage } from './propositionsLumiere';

export const SPOTS_MINI = 2;
export const SPOTS_MAXI = 12;

export function ligneDeSpots(piece: PieceAEclairer, n: number, style: StyleDeLuminaire = 'epure'): PropositionDEclairage | null {
  const humide = piece.usage === 'sdb' || piece.usage === 'exterieur';
  const choix = modelesDuRole('spot', style, { humide })[0];
  const points = spreadPoints(piece.contour, Math.max(SPOTS_MINI, Math.min(SPOTS_MAXI, Math.round(n))), piece.trame, 'longueur');
  if (!choix || points.length === 0) return null;
  const luminaire = {
    modele: choix.modele.id,
    ...(choix.finition ? { finition: choix.finition } : {}),
    blanc: piece.usage === 'sejour' || piece.usage === 'chambre' ? (2700 as const) : (3000 as const),
  };
  return {
    id: 'au-nombre',
    famille: 'ligne', familles: ['ligne'],
    nom: 'Ligne de spots',
    raison: 'Le nombre que vous voulez, bien répartis.',
    note: 0,
    styles: [style],
    points: points.map((at) => ({ kind: 'spot' as const, at, luminaire, couche: 'general' as const, rang: 0, axe: 'longueur' as const })),
    lux: 0,
    creux: 0,
  };
}
