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
 */
export async function enRendantLaMain<T>(calcul: ParEtapes<T>, encore: () => boolean): Promise<{ valeur: T; cout: CoutDuCalcul } | null> {
  const cout: CoutDuCalcul = { calcul: 0, pire: 0 };
  while (encore()) {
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

/** Quelqu'un attend le résultat : des tranches plus longues, sans pause entre elles (ms). */
const TRANCHE_PRESSEE = 24;
/** Le doigt est posé : on revient voir (ms). */
const PLUS_TARD = 120;

/**
 * LE MÊME, SANS PROMESSE : `peut` faux suspend le calcul là où il en est, jusqu'à ce
 * qu'il redevienne vrai ; `presse` vrai, on ne ménage plus que les images. Rend de quoi
 * l'abandonner. Une erreur passe à `rate` : elle se relira là où elle se voit.
 */
export function parTranches<T>(calcul: ParEtapes<T>, o: { peut: () => boolean; presse: () => boolean; fini: (valeur: T) => void; rate: () => void }): () => void {
  let h: ReturnType<typeof setTimeout> | null = null;
  const tour = () => {
    h = null;
    const presse = o.presse();
    if (!presse && !o.peut()) {
      h = setTimeout(tour, PLUS_TARD);
      return;
    }
    const debut = Date.now();
    const assez = presse ? TRANCHE_PRESSEE : TRANCHE;
    let e: IteratorResult<void, T>;
    try {
      do e = calcul.next();
      while (!e.done && Date.now() - debut < assez);
    } catch {
      return o.rate();
    }
    if (e.done) return o.fini(e.value);
    h = setTimeout(tour, presse ? 0 : Math.max(16, Date.now() - debut));
  };
  h = setTimeout(tour, 0);
  return () => {
    if (h) clearTimeout(h);
    h = null;
  };
}
