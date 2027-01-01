/**
 * LE TEXTE DE L'APP — celui de React Native, qui ne coupe pas une ligne
 * devant « : » ni entre « 12 » et « m » (voir `ui/insecable`).
 *
 * Toute l'app écrit avec lui : une phrase neuve suit la règle sans qu'on y
 * pense, et une épreuve refuse l'autre (`espacesinsecables`).
 */
import React from 'react';
import { Text as TexteNatif } from 'react-native';
import { tenirLesSignes } from '../ui/insecable';

type Enfants = React.ReactNode;

/** Une image ou un mot en gras au milieu d'une phrase : un signe quelconque, qui ne tient à rien. */
const PLACE = '\uFFFC';

function tenir(enfants: Enfants): Enfants {
  if (typeof enfants === 'string') return tenirLesSignes(enfants);
  if (!Array.isArray(enfants)) return enfants;
  /*
    « {n} m » ARRIVE EN DEUX MORCEAUX, « 12 » puis « m » : la phrase se lit
    d'un bout à l'autre, puis chaque morceau reprend sa longueur.
  */
  const morceaux = enfants.map((e) => (typeof e === 'string' || typeof e === 'number' ? String(e) : PLACE));
  const phrase = morceaux.join('');
  const tenue = tenirLesSignes(phrase);
  if (tenue === phrase) return enfants;
  let debut = 0;
  return enfants.map((e, i) => {
    const fin = debut + morceaux[i].length;
    const mot = tenue.slice(debut, fin);
    debut = fin;
    return typeof e === 'string' ? mot : e;
  });
}

export function Text({ children, ...reste }: React.ComponentProps<typeof TexteNatif>) {
  return <TexteNatif {...reste}>{tenir(children)}</TexteNatif>;
}
