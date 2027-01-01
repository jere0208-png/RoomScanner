/** Jusqu'où un meuble de mur s'étire (m). `null` : il ne se tire pas, il change de taille (une télé, un radiateur). */
export interface BornesDeLargeur {
  min: number;
  max: number;
}

const LARGEURS: [RegExp, BornesDeLargeur | null][] = [
  [/^etagere(flottante|equerres|tablettes|bureau)$/, { min: 0.2, max: 3 }],
  // Une crémaillère a deux rails au moins, à quarante centimètres.
  [/^etagerecremaillere$/, { min: 0.4, max: 3 }],
  [/^etagerecuisine$/, { min: 0.3, max: 2 }],
  [/^(tv|barredeson|ecran)/, null],
  [/^meubletvsuspendu$/, { min: 0.8, max: 3 }],
  [/^meublehaut/, { min: 0.3, max: 1.2 }],
  [/^armoiretoilette$/, { min: 0.4, max: 1.4 }],
  [/^pateres$/, { min: 0.3, max: 2 }],
  [/^(miroirrond|horloge)$/, { min: 0.2, max: 1.2 }],
  [/^miroir/, { min: 0.3, max: 2 }],
  [/^cadresphotos$/, { min: 0.6, max: 2 }],
  [/^(tableau|grandetoile|affiche|triptyque)/, { min: 0.2, max: 2 }],
  [/^(rideaux|voilage|store)/, { min: 0.4, max: 4 }],
  [/^(radiateur|clim|secheserviettes|chaudiere|cumulus)/, null],
];

/** La largeur permise d'un modèle ; trente centimètres à trois mètres quand on ne sait rien de lui. */
export function bornesDeLargeur(modele: string | undefined): BornesDeLargeur | null {
  const m = (modele ?? '').replace('sur-mesure:', '').toLowerCase();
  const regle = LARGEURS.find(([r]) => r.test(m));
  return regle ? regle[1] : { min: 0.3, max: 3 };
}
