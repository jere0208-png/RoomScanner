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

/**
 * Combien de tranches avant d'attendre une image. Entre les autres, on laisse
 * seulement passer ce qui est arrivé (un appui) : à une tranche par image, une
 * seconde de calcul en prenait cinq, et « 3D » arrivait avant la maquette.
 */
const SUITE = 5;

/**
 * Le même partage, pour ce que personne n'attend encore : `occupe` vrai (un doigt
 * sur l'écran), on patiente sans rien calculer. Rend de quoi l'arrêter.
 */
export function auRepos<T>(calcul: ParEtapes<T>, occupe: () => boolean, fini: (valeur: T) => void): () => void {
  let h: ReturnType<typeof setTimeout> | undefined;
  let suite = 0;
  const tranche = () => {
    if (occupe()) {
      h = setTimeout(tranche, 120);
      return;
    }
    const debut = Date.now();
    let e = calcul.next();
    while (!e.done && Date.now() - debut < TRANCHE) e = calcul.next();
    if (e.done) fini(e.value);
    else h = setTimeout(tranche, ++suite % SUITE ? 0 : 16);
  };
  tranche();
  return () => clearTimeout(h);
}
