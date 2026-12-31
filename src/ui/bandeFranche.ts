/**
 * UNE RANGÉE QUI DÉFILE SE COUPE AU MILIEU D'UN BOUTON — « Ind… » au bord se lisait comme un défaut. Coupé en son
 * milieu, le bouton dit qu'il y en a d'autres. On resserre ou on écarte un peu, jusqu'à ce que le bord tombe là.
 */
export interface Bande {
  /** Entre deux boutons. */
  ecart: number;
  /** De chaque côté du mot. */
  marge: number;
}

/** `mots` : la largeur de chaque mot ; `vue` : celle de l'écran ; `bord` : le retrait du premier bouton. */
export function bandeFranche(mots: readonly number[], vue: number, bord: number, voulue: Bande = { ecart: 8, marge: 14 }): Bande {
  if (!mots.length || !(vue > 0)) return voulue;
  let mieux = voulue;
  let prix = Infinity;
  for (let marge = 10; marge <= 20; marge++) for (let ecart = 6; ecart <= 14; ecart++) {
    let x = bord;
    let coupe = 0.5;
    for (const m of mots) {
      const l = m + 2 * marge;
      // Le bord tombe dans ce bouton : quelle part en reste ? Entre deux boutons, on ne devine pas la suite.
      if (x + l > vue) { coupe = Math.max(0, (vue - x) / l); break; }
      x += l + ecart;
    }
    const p = 100 * Math.max(0, Math.abs(coupe - 0.5) - 0.08) + Math.abs(marge - voulue.marge) + 0.5 * Math.abs(ecart - voulue.ecart);
    if (p < prix) [mieux, prix] = [{ ecart, marge }, p];
  }
  return mieux;
}
