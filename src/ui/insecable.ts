/**
 * CE QUI NE SE SÉPARE JAMAIS EN FIN DE LIGNE.
 *
 * Vu à 200 % : « Retirer « / Chambre » ? », « Côté chambre seulement / :
 * l'autre face… ». Un signe double (« : ; ! ? »), un guillemet et une unité
 * tiennent à leur mot ; l'espace qui les en sépare devient insécable.
 *
 * AU MOMENT D'ÉCRIRE, PAS DANS LES PHRASES : sept cents textes du code
 * portaient un espace simple, et la moitié se composent (« ${n} m »). Une
 * espace insécable tapée dans le code ne se voit pas et s'oublie au texte
 * suivant ; `Texte` et le dossier PDF passent donc tout par ici.
 */

const UNITES = 'm²|m³|mm²|cm|mm|km|m|kg|g|kWh|kW|W|kVA|VA|V|mA|A|lx|lm|h|min|s|jours?|mois|ans?|ko|Mo|Go|€|%|°|pt';
/** Le signe attend une fin (blanc, fin de phrase, autre signe) : « 3 :2 » n'est pas du français. */
const AVANT_LE_SIGNE = / (?=(?:[:;!?]+|»)(?:[\s.,)»:;!?…]|$))/g;
const APRES_LE_GUILLEMET = /« /g;
const AVANT_L_UNITE = new RegExp(`(\\d) (?=(?:${UNITES})(?![\\p{L}\\d]))`, 'gu');
/** Sept textes sur dix n'ont rien à tenir : on ne fait pour eux qu'une lecture. */
const A_TENIR = /« | [:;!?»]|\d [\p{L}€%°]/u;

/** La même phrase, de la même longueur : seules des espaces changent de nature. */
export function tenirLesSignes(texte: string): string {
  if (!A_TENIR.test(texte)) return texte;
  return texte
    .replace(AVANT_LE_SIGNE, '\u00a0')
    .replace(APRES_LE_GUILLEMET, '«\u00a0')
    .replace(AVANT_L_UNITE, '$1\u00a0');
}
