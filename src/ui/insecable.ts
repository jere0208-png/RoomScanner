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

/** Au-delà (« porte-serviettes »), une tuile étroite le casserait au milieu d'un mot. */
const TRAIT_TENU = 15;
const COMPOSE = /(^|[^\p{L}\d@_/.-])(\p{L}+(?:-\p{L}+)+)(?![\p{L}\d@_/-]|\.\p{L})/gu;

/**
 * « SÉJOUR-CUISINE » NE SE COUPE PAS DANS UNE PHRASE — superviseur design,
 * 02/01/2027 : « Table pliante posée : Séjour- / cuisine ». Dans une phrase, un
 * mot composé passe entier à la ligne : tout nom de pièce, celui qu'on a tapé
 * compris, sans que chaque phrase ait à y penser. Seul dans sa tuile, ou en
 * deux mots, il garde sa coupe au trait : là, elle lui sert.
 */
export function tenirLesTraits(texte: string): string {
  if (!texte.includes('-') || !/\S\s+\S+\s+\S/.test(texte)) return texte;
  return texte.replace(COMPOSE, (tout, avant: string, mot: string) =>
    mot.length > TRAIT_TENU ? tout : avant + mot.replace(/-/g, '\u2011'),
  );
}
