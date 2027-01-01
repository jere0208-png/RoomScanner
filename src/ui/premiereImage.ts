import { useEffect, useRef, useState } from 'react';
import * as Natif from 'react-native-room-scan';

/**
 * UNE VUE 3D NE SE DÉCOUVRE QU'UNE FOIS DESSINÉE — la maquette comme la visite.
 * Ce qui tient sa place (le voile, la silhouette, le plan) attend l'image annoncée
 * par le natif (`onPremiereImage`), aussi longtemps qu'il faut : à froid, l'iPhone
 * simulé a mis jusqu'à vingt-six secondes, et les délais d'avant (2,5 s, 8 s)
 * ouvraient sur le vide.
 *
 * Un seul secours, pour un module natif qui n'annonce pas sûrement : lui pourrait
 * laisser son voile sur une vue déjà là.
 */
export const SECOURS_PREMIERE_IMAGE = 20000;

/** Le natif qui dit quand la carte graphique est libre annonce toujours sa première image. */
export const premiereImageSure = () =>
  typeof Natif.laCarteSeDit === 'function' && Natif.laCarteSeDit();

/** `decouvrir` au bout du secours, sauf si l'annonce est sûre. Rend de quoi l'annuler. */
export function secoursDePremiereImage(decouvrir: () => void): () => void {
  if (premiereImageSure()) return () => {};
  const h = setTimeout(decouvrir, SECOURS_PREMIERE_IMAGE);
  return () => clearTimeout(h);
}

/**
 * ET SI ELLE NE VIENT JAMAIS — mémoire pleine, dessin refusé. On ne découvre
 * toujours pas le vide : on le dit, et l'on montre la sortie. L'image peut encore
 * arriver (vingt-six secondes vues à froid), donc rien n'est abandonné.
 */
export const PLUS_LONG_QUE_PREVU = 'C’est plus long que prévu. Votre plan est intact : vous pouvez y revenir.';

/** Vrai quand on `attend` depuis plus longtemps que le secours. */
export function usePlusLongQuePrevu(attend: boolean): boolean {
  const [long, setLong] = useState(false);
  useEffect(() => {
    if (!attend) return;
    const h = setTimeout(() => setLong(true), SECOURS_PREMIERE_IMAGE);
    return () => {
      clearTimeout(h);
      setLong(false);
    };
  }, [attend]);
  return attend && long;
}

/*
  UNE ATTENTE BRÈVE NE SE DIT PAS, et une attente dite ne clignote pas. À régler
  sur un vrai iPhone : l'iPhone simulé attend bien plus longtemps.
*/
/** De l'appui à « Préparation de la 3D… » (ms). */
export const DELAI_AVANT_DE_LE_DIRE = 500;
/** Ce qui est dit reste au moins ce temps-là (ms). */
export const TENUE_MINIMALE = 500;

/**
 * Faut-il dire l'attente ? `attend` : elle dure. `suite` : ce qu'on attendait est
 * là, et le mot finit sa demi-seconde ; sans suite, on a renoncé, et il s'en va.
 */
export function useAttenteDite(attend: boolean, suite: boolean): boolean {
  const [dite, setDite] = useState(false);
  const depuis = useRef(0);
  useEffect(() => {
    if (attend) {
      const h = setTimeout(() => {
        depuis.current = Date.now();
        setDite(true);
      }, DELAI_AVANT_DE_LE_DIRE);
      return () => clearTimeout(h);
    }
    const reste = suite ? depuis.current + TENUE_MINIMALE - Date.now() : 0;
    if (reste <= 0) {
      setDite(false);
      return;
    }
    const h = setTimeout(() => setDite(false), reste);
    return () => clearTimeout(h);
  }, [attend, suite]);
  return dite && (attend || suite);
}
