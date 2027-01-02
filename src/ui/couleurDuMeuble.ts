/**
 * LE NUANCIER D'UN MEUBLE : « D'origine » y montre SA couleur, le bleu du canapé bleu. Le
 * même gris pour tous disait « gris », et le canapé qu'on regardait juste au-dessus disait
 * le contraire. Partout où la couleur d'un meuble se choisit : « Décorer », sa fiche, le mur.
 */
import type { ObjectData } from 'react-native-room-scan';
import { teinteDAppareil } from '../geometry/appearance';
import { modeleVu } from '../geometry/furniture';
import { couleurDOrigine } from '../geometry/modeles3d';
import { TEINTES_MEUBLES, TEINTE_ORIGINE } from './habillage';
import type { Peinture } from './peintures';

/** `releve` : le plan montre les couleurs lues au scan. La sienne passe alors devant celle du modèle. */
export function teintesDuMeuble(o: ObjectData, releve = false): Peinture[] {
  const lue = releve ? teinteDAppareil(o.category, o.color, modeleVu(o)) : undefined;
  const hex = lue ?? couleurDOrigine({ ...o, modele: modeleVu(o) });
  return hex ? TEINTES_MEUBLES.map((t) => (t.cle === TEINTE_ORIGINE ? { ...t, hex } : t)) : TEINTES_MEUBLES;
}
