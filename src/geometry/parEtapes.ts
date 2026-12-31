/**
 * UN CALCUL LONG, PAR PETITES ÉTAPES. Lire tous les murs d'un relevé prend des
 * secondes sur l'iPhone ; d'un trait, le doigt attendrait. Le calcul s'écrit
 * une fois, `yield` à chaque étape, et se déroule d'un trait ou en rendant la main.
 */
export type ParEtapes<T> = Generator<void, T, void>;

export function dunTrait<T>(calcul: ParEtapes<T>): T {
  for (;;) {
    const e = calcul.next();
    if (e.done) return e.value;
  }
}

/** Ce que ça a coûté (ms) : en tout, et le plus long moment sans rendre la main. */
export interface CoutDuCalcul {
  calcul: number;
  pire: number;
}

/** Une demi-image (ms) : au-delà, on rend la main dès l'étape finie. */
const TRANCHE = 8;

/**
 * Rend la main après chaque tranche, aussi longtemps qu'elle a duré : le doigt
 * garde au moins la moitié du temps. `encore` faux : on s'arrête là, `null`.
 * `occupe` vrai (un doigt sur l'écran) : on patiente sans rien calculer.
 */
export async function enRendantLaMain<T>(calcul: ParEtapes<T>, encore: () => boolean, occupe?: () => boolean): Promise<{ valeur: T; cout: CoutDuCalcul } | null> {
  const cout: CoutDuCalcul = { calcul: 0, pire: 0 };
  while (encore()) {
    if (occupe?.()) {
      await new Promise<void>((suite) => setTimeout(suite, 120));
      continue;
    }
    const debut = Date.now();
    let e = calcul.next();
    while (!e.done && Date.now() - debut < TRANCHE) e = calcul.next();
    const duree = Date.now() - debut;
    cout.calcul += duree;
    cout.pire = Math.max(cout.pire, duree);
    if (e.done) return { valeur: e.value, cout };
    await new Promise<void>((suite) => setTimeout(suite, Math.max(16, duree)));
  }
  return null;
}
