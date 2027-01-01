/**
 * LE PREMIER DESSIN, SANS FIGER L'ÉCRAN. Ouvrir un plan de trente pièces tenait le fil
 * JavaScript un dixième de seconde d'un seul tenant, quatre sur un vieux téléphone : ni
 * retour, ni glissement ne répondait. Ici, `calcul` se déroule par tranches, puis
 * l'écran se monte en `startTransition`, que React coupe dès qu'un doigt se pose.
 *
 * `null` tant que rien n'est à montrer : l'appelant garde son écran vide, et le dessin
 * paraît d'un coup, entier. Une fois montré, chaque nouveau `calcul` se fait d'un trait :
 * un geste n'attend jamais, et rien ne clignote.
 */
import { startTransition, useEffect, useRef, useState } from 'react';
import { dunTrait, parTranches, type ParEtapes } from '../geometry/parEtapes';

const oui = () => true;
/** Les épreuves dessinent d'un trait (`jest.setup.js`), sauf `premierdessin`, qui éprouve les tranches. */
const sansTranches = () => !!(globalThis as { planDunTrait?: boolean }).planDunTrait;

export function usePremierDessin<T>(calcul: () => ParEtapes<T>, parEtapes: boolean): T | null {
  const su = useRef<{ calcul: () => ParEtapes<T>; valeur: T } | null>(null);
  const [montre, setMontre] = useState(false);
  const attend = parEtapes && !montre && !sansTranches();
  if (!attend && su.current?.calcul !== calcul) su.current = { calcul, valeur: dunTrait(calcul()) };
  useEffect(() => {
    if (!attend) return undefined;
    return parTranches(calcul(), {
      peut: oui,
      presse: oui,
      fini: (valeur) => {
        su.current = { calcul, valeur };
        startTransition(() => setMontre(true));
      },
      // L'erreur se relit au rendu, là où l'écran de secours la prend.
      rate: () => setMontre(true),
    });
  }, [attend, calcul]);
  return attend ? null : su.current!.valeur;
}
