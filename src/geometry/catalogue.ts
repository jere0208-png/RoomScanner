/**
 * Le catalogue de mobilier.
 *
 * RoomPlan ne reconnaît qu'une poignée de meubles, et seulement ceux qui
 * étaient là au moment du scan. Un logement vide se scanne pourtant très
 * bien — et c'est même le cas le plus courant quand on prépare des travaux.
 * D'où ce catalogue : des meubles qu'on pose soi-même, aux dimensions
 * usuelles du commerce, quitte à les retailler ensuite.
 *
 * Chaque entrée porte une **catégorie RoomPlan** (`bed`, `refrigerator`,
 * `sink`…) et non un type maison : c'est elle qui commande le symbole du
 * plan 2D, le nom français et le volume 3D. Un meuble posé à la main est
 * ainsi, pour tout le reste de l'app, un meuble comme un autre.
 *
 * Les cotes sont celles du meuble courant, en mètres, vues de dessus :
 * largeur × profondeur, plus la hauteur pour la 3D.
 */

export interface CatalogItem {
  key: string;
  label: string;
  /** Catégorie RoomPlan : elle décide du symbole et du nom affiché. */
  category: string;
  /** Largeur, profondeur, hauteur (m). */
  w: number;
  d: number;
  h: number;
  /** Hauteur du dessous du meuble (m) : 0 sauf s'il est suspendu. */
  base?: number;
  /**
   * PLUS AUCUNE ENTRÉE NE LE PORTE — relevé du patron : « enlève les
   * mobiliers aux noms IKEA, fais un catalogue de notre propre source,
   * avec nos noms (basiques) ». Le champ reste pour que les anciens plans
   * enregistrés se relisent ; le banc `mobiliermaison` tient qu'il reste
   * vide.
   */
  marque?: string;
  /** La matière dominante : c'est elle qui habille la 3D. */
  matiere?: 'bois' | 'tissu' | 'blanc' | 'ceramique' | 'sombre';
}

export interface CatalogFamily {
  name: string;
  /**
   * Des articles d'une autre famille qui ont aussi leur place ici : le
   * lave-linge vit en salle d'eau, et tout autant à la buanderie ; une chambre
   * d'enfant a son armoire. `dAbord` les montre en tête, `aussi` à la suite.
   * « Tout » ne les répète pas.
   */
  dAbord?: string[];
  aussi?: string[];
  items: CatalogItem[];
}

/**
 * LA CLÉ DU MEUBLE SUR MESURE — correctif de l'audit : le catalogue n'avait
 * pas le meuble de chacun (la bibliothèque du menuisier, le buffet de
 * famille). Il se pose à ses cotes, avec le nom qu'on lui donne ; le meuble
 * posé garde ce nom (`nom`), puisque aucune entrée du catalogue ne le porte.
 */
export const SUR_MESURE = 'sur-mesure';

/**
 * CE QU'EST UN MEUBLE SUR MESURE, D'APRÈS SON NOM — revue « novice » : un
 * « Canapé » à ses cotes était rangé parmi les placards. Il s'y dessinait, et
 * surtout il passait toujours la porte : un placard se livre en kit, un
 * canapé non. On ne lit que le mot de tête (« bibliothèque du bureau » reste
 * un rangement) ; sans mot connu, un rangement, comme avant.
 */
export function natureSurMesure(nom: string): Pick<CatalogItem, 'category' | 'matiere'> & { forme?: string } {
  const mots = nom
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’']/g, ' ')
    .trim()
    .replace(/^((mon|ma|mes|notre|le|la|l|un|une|petite?|grande?|gros(se)?|vieux|vieille|nouveau|nouvelle|future?) )+/, '');
  if (/^(canape|sofa|clic|convertible|banquette|meridienne)\b/.test(mots)) return { category: 'sofa', matiere: 'tissu' };
  if (/^fauteuil de bureau\b/.test(mots)) return { category: 'chair', matiere: 'tissu', forme: 'fauteuilbureau' };
  if (/^fauteuil\b/.test(mots)) return { category: 'chair', matiere: 'tissu', forme: 'fauteuil' };
  if (/^(chaise|tabouret|banc)s?\b/.test(mots)) return { category: 'chair', matiere: 'bois' };
  if (/^(lit|sommier|matelas)s?\b/.test(mots)) return { category: 'bed', matiere: 'bois' };
  if (/^(table|bureau)\b(?! de (chevet|nuit))/.test(mots)) return { category: 'table', matiere: 'bois' };
  const forme = FORMES_DE_RANGEMENT.find(([motif]) => motif.test(mots))?.[1];
  return { category: 'storage', matiere: 'bois', ...(forme ? { forme } : {}) };
}

/**
 * LE RANGEMENT SE DESSINE COMME ON LE NOMME — tour 3, testeur 3D : une
 * « Commode » et une « Bibliothèque » sur mesure sortaient en meubles à
 * portes. La forme voyage dans la clé (`sur-mesure:commode`), que les modèles
 * lisent comme celle du catalogue ; sans mot connu, l'emprise décide.
 */
const FORMES_DE_RANGEMENT: [RegExp, string][] = [
  [/^(bibliotheque|vitrine)s?\b/, 'biblio'],
  [/^commode\b/, 'commode'],
  [/^(table de (chevet|nuit)|chevet)\b/, 'chevet'],
  [/^(armoire|penderie|dressing|placard)s?\b(?! de toilette)/, 'armoire'],
  [/^(buffet|bahut|enfilade)\b/, 'buffet'],
  [/^meuble (de )?(tv|tele|television)\b/, 'meubletv'],
];
export const cleSurMesure = (forme?: string): string => (forme ? `${SUR_MESURE}:${forme}` : SUR_MESURE);

export const CATALOGUE: CatalogFamily[] = [
  /*
    LE CATALOGUE MAISON — relevé du patron : « enlève les mobiliers aux
    noms IKEA, fais un catalogue de notre propre source, avec nos noms
    (basiques). Mais fais un catalogue complet. Ils ne servent pas à
    redécorer mais à imaginer la pièce seulement. »

    Les COTES du commerce restent — c'est elles qui font le réalisme d'un
    plan — mais les noms redeviennent à nous. Et tout le mobilier partage
    UN style de mise en ambiance (voir `furniture3d`) : coussins blancs,
    bois clair, couverture beige — la panoplie du home staging, pas un
    magasin de déco.

    LES FAMILLES PAR USAGE, LE SÉJOUR D'ABORD — planche acceptée par le patron
    (31/12/2026) : deux lecteurs cherchaient un canapé et ne voyaient que des
    lits, « Séjour » coupé au bord.
  */
  {
    name: 'Séjour',
    items: [
      { key: 'canape2', label: 'Canapé 2 places', category: 'sofa', w: 1.8, d: 0.88, h: 0.8 },
      { key: 'canape3', label: 'Canapé 3 places', category: 'sofa', w: 2.28, d: 0.95, h: 0.83 },
      { key: 'canape4', label: 'Canapé 4 places', category: 'sofa', w: 2.8, d: 0.98, h: 0.85 },
      { key: 'canapeAngle', label: 'Canapé d’angle', category: 'sofa', w: 2.6, d: 1.6, h: 0.85 },
      { key: 'canapeConvertible', label: 'Canapé convertible', category: 'sofa', w: 1.95, d: 0.95, h: 0.85 },
      { key: 'convertibleOuvert', label: 'Convertible ouvert', category: 'sofa', w: 1.95, d: 2.2, h: 0.85 },
      { key: 'meridienne', label: 'Méridienne', category: 'sofa', w: 1.7, d: 0.78, h: 0.8 },
      { key: 'canapeCourbe', label: 'Canapé arrondi', category: 'sofa', w: 2.4, d: 1.1, h: 0.78 },
      { key: 'canapeScandinave', label: 'Canapé à pieds fins', category: 'sofa', w: 1.95, d: 0.84, h: 0.82 },
      { key: 'canapeModulable', label: 'Canapé modulable', category: 'sofa', w: 2.85, d: 1.02, h: 0.7 },
      { key: 'canapePanoramique', label: 'Canapé en U', category: 'sofa', w: 3.4, d: 2.1, h: 0.84 },
      { key: 'canapeCannele', label: 'Canapé cannelé', category: 'sofa', w: 2.1, d: 0.86, h: 0.78 },
      { key: 'banquetteLit', label: 'Banquette-lit', category: 'sofa', w: 2.0, d: 0.9, h: 0.78 },
      { key: 'pouf', label: 'Pouf', category: 'pouf', w: 0.5, d: 0.5, h: 0.42 },
      { key: 'lampadaire', label: 'Lampadaire', category: 'lampe', w: 0.4, d: 0.4, h: 1.65 },
      { key: 'console', label: 'Console', category: 'table', w: 1.0, d: 0.35, h: 0.8 },
      { key: 'fauteuil', label: 'Fauteuil', category: 'chair', w: 0.8, d: 0.85, h: 0.95 },
      { key: 'fauteuilRelax', label: 'Fauteuil relax', category: 'chair', w: 0.8, d: 1.55, h: 1.0 },
      { key: 'fauteuilScandinave', label: 'Fauteuil à pieds fins', category: 'chair', w: 0.72, d: 0.8, h: 0.82 },
      { key: 'fauteuilCannele', label: 'Fauteuil cannelé', category: 'chair', w: 0.8, d: 0.78, h: 0.78 },
      { key: 'fauteuilCoque', label: 'Fauteuil coque', category: 'chair', w: 0.78, d: 0.76, h: 0.76 },
      { key: 'fauteuilOreilles', label: 'Fauteuil à oreilles', category: 'chair', w: 0.76, d: 0.84, h: 1.05 },
      { key: 'fauteuilBascule', label: 'Fauteuil à bascule', category: 'chair', w: 0.66, d: 0.9, h: 0.95 },
      { key: 'fauteuilSuspendu', label: 'Fauteuil suspendu', category: 'chair', w: 1.0, d: 1.0, h: 1.95 },
      { key: 'tableBasse', label: 'Table basse', category: 'table', w: 1.18, d: 0.78, h: 0.45 },
      { key: 'tableBasseGalet', label: 'Table basse galet', category: 'table', w: 1.2, d: 0.72, h: 0.38 },
      { key: 'tableBasseTambour', label: 'Table basse tambour', category: 'table', w: 0.8, d: 0.8, h: 0.38 },
      { key: 'tableBasseVerre', label: 'Table basse en verre', category: 'table', w: 1.1, d: 0.65, h: 0.42 },
      { key: 'tableBasseBloc', label: 'Table basse bloc', category: 'table', w: 1.2, d: 0.8, h: 0.36 },
      { key: 'tablesGigognes', label: 'Tables gigognes', category: 'table', w: 1.05, d: 0.75, h: 0.45 },
      { key: 'boutCanape', label: 'Bout de canapé', category: 'table', w: 0.55, d: 0.55, h: 0.45 },
      { key: 'tableRepas', label: 'Table à manger', category: 'table', w: 1.6, d: 0.9, h: 0.75 },
      { key: 'tableRonde', label: 'Table ronde', category: 'table', w: 1.2, d: 1.2, h: 0.75 },
      { key: 'tableOvale', label: 'Table ovale', category: 'table', w: 1.8, d: 1.0, h: 0.75 },
      { key: 'tableExtensible', label: 'Table extensible', category: 'table', w: 2.4, d: 0.95, h: 0.75 },
      { key: 'tableTreteaux', label: 'Table à tréteaux', category: 'table', w: 1.8, d: 0.9, h: 0.75 },
      { key: 'tableCroisee', label: 'Table à pieds croisés', category: 'table', w: 1.8, d: 0.95, h: 0.75 },
      { key: 'tableMetal', label: 'Table à pieds métal', category: 'table', w: 2.0, d: 0.95, h: 0.75 },
      { key: 'tableCannelee', label: 'Table à pied cannelé', category: 'table', w: 1.2, d: 1.2, h: 0.75 },
      { key: 'tableMarbre', label: 'Table bistrot ronde', category: 'table', w: 1.1, d: 1.1, h: 0.74 },
      { key: 'chaise', label: 'Chaise', category: 'chair', w: 0.45, d: 0.45, h: 0.9 },
      { key: 'chaiseCoque', label: 'Chaise coque', category: 'chair', w: 0.47, d: 0.52, h: 0.82 },
      { key: 'chaiseCannee', label: 'Chaise cannée', category: 'chair', w: 0.45, d: 0.52, h: 0.84 },
      { key: 'chaiseHoussee', label: 'Chaise en velours', category: 'chair', w: 0.5, d: 0.55, h: 0.84 },
      { key: 'chaiseBarreaux', label: 'Chaise à barreaux', category: 'chair', w: 0.48, d: 0.5, h: 0.92 },
      { key: 'chaiseLuge', label: 'Chaise à pied luge', category: 'chair', w: 0.46, d: 0.55, h: 0.84 },
      { key: 'chaiseMetal', label: 'Chaise en métal', category: 'chair', w: 0.45, d: 0.5, h: 0.84 },
      { key: 'chaisePliante', label: 'Chaise pliante', category: 'chair', w: 0.45, d: 0.5, h: 0.8 },
      { key: 'bancTable', label: 'Banc de table', category: 'chair', w: 1.4, d: 0.35, h: 0.46 },
      { key: 'tv', label: 'Télévision murale', category: 'television', w: 1.23, d: 0.08, h: 0.71, base: 1.0 },
      { key: 'tvPied', label: 'Télévision sur pied', category: 'television', w: 1.23, d: 0.27, h: 0.78, base: 0.45 },
      { key: 'tvBras', label: 'Télévision sur bras', category: 'television', w: 1.23, d: 0.42, h: 0.71, base: 1.0 },
      { key: 'tvCadre', label: 'Télévision cadre', category: 'television', w: 1.27, d: 0.05, h: 0.75, base: 1.0 },
      { key: 'barreDeSon', label: 'Barre de son', category: 'television', w: 1.0, d: 0.1, h: 0.06, base: 0.45 },
      { key: 'meubleTv', label: 'Meuble TV', category: 'storage', w: 1.8, d: 0.42, h: 0.4 },
      { key: 'buffet', label: 'Buffet', category: 'storage', w: 1.8, d: 0.45, h: 0.85 },
      { key: 'vitrine', label: 'Vitrine', category: 'storage', w: 0.9, d: 0.42, h: 1.9 },
      { key: 'biblio', label: 'Bibliothèque haute', category: 'storage', w: 0.8, d: 0.28, h: 2.02 },
      { key: 'casiers2', label: 'Étagère à casiers 2×2', category: 'storage', w: 0.77, d: 0.39, h: 0.77 },
      { key: 'casiers4', label: 'Étagère à casiers 4×4', category: 'storage', w: 1.47, d: 0.39, h: 1.47 },
      { key: 'tapis', label: 'Tapis', category: 'tapis', w: 2.0, d: 1.4, h: 0.02 },
      { key: 'tapisRond', label: 'Tapis rond', category: 'tapis', w: 1.6, d: 1.6, h: 0.02 },
      { key: 'tapisUni', label: 'Tapis uni', category: 'tapis', w: 2.4, d: 1.7, h: 0.02 },
      { key: 'tapisMotif', label: 'Tapis à motif', category: 'tapis', w: 2.4, d: 1.7, h: 0.02 },
      { key: 'tapisOrient', label: 'Tapis d’Orient', category: 'tapis', w: 2.4, d: 1.7, h: 0.02 },
      { key: 'tapisJute', label: 'Tapis en jute', category: 'tapis', w: 2.4, d: 1.7, h: 0.02 },
      { key: 'tapisGalet', label: 'Tapis galet', category: 'tapis', w: 2.2, d: 1.6, h: 0.022 },
      { key: 'tapisCouloir', label: 'Tapis de couloir', category: 'tapis', w: 0.8, d: 2.5, h: 0.02 },
      { key: 'plante', label: 'Plante verte', category: 'plante', w: 0.45, d: 0.45, h: 1.4 },
      { key: 'piano', label: 'Piano droit', category: 'piano', w: 1.5, d: 0.6, h: 1.25 },
      { key: 'aquarium', label: 'Aquarium', category: 'aquarium', w: 1.0, d: 0.4, h: 1.3 },
      { key: 'poeleBois', label: 'Poêle à bois', category: 'poele', w: 0.5, d: 0.45, h: 1.1 },
      { key: 'poeleGranules', label: 'Poêle à granulés', category: 'poele', w: 0.5, d: 0.55, h: 1.1 },
      { key: 'cheminee', label: 'Cheminée', category: 'fireplace', w: 1.3, d: 0.55, h: 2.4 },
      { key: 'meubleTvSuspendu', label: 'Meuble TV suspendu', category: 'storage', w: 1.6, d: 0.38, h: 0.35, base: 0.3 },
      { key: 'etagereFlottante', label: 'Étagère flottante', category: 'storage', w: 1.0, d: 0.22, h: 0.27, base: 1.3 },
      { key: 'etagereEquerres', label: 'Étagère sur équerres', category: 'storage', w: 1.0, d: 0.24, h: 0.68, base: 1.15 },
      { key: 'etagereTablettes', label: 'Trois tablettes', category: 'storage', w: 0.8, d: 0.22, h: 1.0, base: 1.0 },
      { key: 'etagereCremaillere', label: 'Étagère à crémaillère', category: 'storage', w: 1.2, d: 0.28, h: 1.9, base: 0.3 },
      { key: 'etagereAngle', label: 'Étagère d’angle', category: 'storage', w: 0.35, d: 0.35, h: 1.7 },
      { key: 'tablePliante', label: 'Table pliante', category: 'table', w: 1.4, d: 0.8, h: 0.75 },
      { key: 'claustra', label: 'Claustra', category: 'claustra', w: 1.2, d: 0.08, h: 2.3 },
      { key: 'paravent', label: 'Paravent', category: 'paravent', w: 1.5, d: 0.35, h: 1.7 },
    ],
  },
  /*
    LA DÉCORATION — relevé du patron : « complète le catalogue par des
    variétés de décorations, meubles, pour plaire à chacun ». Ce qui fait
    qu'une pièce est habitée : un tableau, des cadres, un miroir rond, une
    horloge, un vase, des plantes, des rideaux. Ce qui s'accroche au mur
    est posé à sa hauteur (`base`).
  */
  {
    name: 'Cuisine',
    aussi: ['tableRepas', 'tableRonde', 'tableExtensible', 'tablePliante', 'chaise', 'bancTable', 'll'],
    items: [
      { key: 'meubleBas40', label: 'Meuble bas 40', category: 'storage', w: 0.4, d: 0.6, h: 0.9 },
      { key: 'meubleBas', label: 'Meuble bas 60', category: 'storage', w: 0.6, d: 0.6, h: 0.9 },
      { key: 'meubleBas80', label: 'Meuble bas 80', category: 'storage', w: 0.8, d: 0.6, h: 0.9 },
      { key: 'meubleBas120', label: 'Meuble bas 120', category: 'storage', w: 1.2, d: 0.6, h: 0.9 },
      { key: 'meubleAngle', label: 'Meuble d’angle', category: 'storage', w: 0.95, d: 0.95, h: 0.9 },
      { key: 'colonneCuisine', label: 'Colonne de cuisine', category: 'storage', w: 0.6, d: 0.6, h: 2.1 },
      { key: 'meubleHaut40', label: 'Meuble haut 40', category: 'storage', w: 0.4, d: 0.35, h: 0.7, base: 1.4 },
      { key: 'meubleHaut', label: 'Meuble haut 80', category: 'storage', w: 0.8, d: 0.35, h: 0.7, base: 1.4 },
      { key: 'meubleHaut120', label: 'Meuble haut 120', category: 'storage', w: 1.2, d: 0.35, h: 0.7, base: 1.4 },
      { key: 'ilot', label: 'Îlot central', category: 'storage', w: 1.2, d: 0.9, h: 0.9 },
      { key: 'ilotRepas', label: 'Îlot coin repas', category: 'storage', w: 1.8, d: 0.95, h: 0.9 },
      { key: 'evier', label: 'Évier', category: 'sink', w: 0.8, d: 0.6, h: 0.9 },
      { key: 'evierDouble', label: 'Évier double', category: 'sink', w: 1.2, d: 0.6, h: 0.9 },
      /*
        LA CUISSON D'AUJOURD'HUI — relevé du patron : « aujourd'hui la plaque
        de cuisson n'est plus sur un four […] on ne met rien qui ne se vend
        plus ». La plaque est encastrée dans le plan, sur ses tiroirs ; le
        four est sous un plan de travail à lui, ou en colonne. Les anciens
        articles restent lisibles (voir `RETIRES`).
      */
      { key: 'plaque', label: 'Plaque de cuisson', category: 'stove', w: 0.6, d: 0.6, h: 0.9 },
      { key: 'plaque80', label: 'Plaque de cuisson 80', category: 'stove', w: 0.8, d: 0.6, h: 0.9 },
      { key: 'fourBas', label: 'Four encastré', category: 'oven', w: 0.6, d: 0.6, h: 0.9 },
      { key: 'microOndes', label: 'Micro-ondes', category: 'oven', w: 0.5, d: 0.4, h: 0.3, base: 1.0 },
      { key: 'frigo', label: 'Réfrigérateur', category: 'refrigerator', w: 0.6, d: 0.65, h: 1.85 },
      { key: 'frigoBas', label: 'Petit réfrigérateur', category: 'refrigerator', w: 0.55, d: 0.6, h: 0.85 },
      { key: 'frigoEncastre', label: 'Réfrigérateur encastré', category: 'refrigerator', w: 0.6, d: 0.6, h: 2.1 },
      { key: 'congelateur', label: 'Congélateur', category: 'refrigerator', w: 0.6, d: 0.65, h: 1.7 },
      { key: 'lv45', label: 'Lave-vaisselle 45', category: 'dishwasher', w: 0.45, d: 0.6, h: 0.9 },
      { key: 'lv', label: 'Lave-vaisselle', category: 'dishwasher', w: 0.6, d: 0.6, h: 0.9 },
      { key: 'hotte', label: 'Hotte', category: 'storage', w: 0.6, d: 0.5, h: 0.4, base: 1.7 },
      { key: 'hotteInclinee', label: 'Hotte inclinée', category: 'storage', w: 0.8, d: 0.4, h: 0.9, base: 1.5 },
      { key: 'frigoUs', label: 'Réfrigérateur américain', category: 'refrigerator', w: 0.91, d: 0.72, h: 1.78 },
      { key: 'caveVin', label: 'Cave à vin', category: 'refrigerator', w: 0.6, d: 0.6, h: 0.85 },
      { key: 'colonneFour', label: 'Colonne four', category: 'oven', w: 0.6, d: 0.6, h: 2.1 },
      { key: 'tabouret', label: 'Tabouret de bar', category: 'chair', w: 0.4, d: 0.4, h: 0.75 },
      { key: 'tabouretDossier', label: 'Tabouret à dossier', category: 'chair', w: 0.45, d: 0.46, h: 0.92 },
      { key: 'tabouretMetal', label: 'Tabouret en métal', category: 'chair', w: 0.42, d: 0.42, h: 0.66 },
      { key: 'tableHaute', label: 'Table haute', category: 'table', w: 1.2, d: 0.6, h: 1.05 },
      { key: 'banquetteAngle', label: 'Banquette d’angle', category: 'chair', w: 1.6, d: 1.3, h: 0.85 },
      { key: 'desserte', label: 'Desserte', category: 'desserte', w: 0.6, d: 0.4, h: 0.85 },
      { key: 'poubelle', label: 'Poubelle de tri', category: 'poubelle', w: 0.45, d: 0.36, h: 0.65 },
      { key: 'meubleHautVitre', label: 'Meuble haut vitré', category: 'storage', w: 0.8, d: 0.35, h: 0.7, base: 1.4 },
      { key: 'etagereCuisine', label: 'Étagère à bocaux', category: 'storage', w: 0.8, d: 0.22, h: 0.3, base: 1.5 },
      // Ce qui se pose sur un meuble (voir `posesSurMeubles`), ici et plus bas.
      { key: 'credence', label: 'Crédence', category: 'credence', w: 1.8, d: 0.02, h: 0.55, base: 0.9 },
      { key: 'vaisselle', label: 'Vaisselle', category: 'objet', w: 0.46, d: 0.72, h: 0.13 },
      { key: 'machineCafe', label: 'Machine à café', category: 'objet', w: 0.24, d: 0.4, h: 0.34 },
      { key: 'bouilloire', label: 'Bouilloire', category: 'objet', w: 0.22, d: 0.16, h: 0.25 },
      { key: 'grillePain', label: 'Grille-pain', category: 'objet', w: 0.3, d: 0.18, h: 0.21 },
      { key: 'corbeilleFruits', label: 'Corbeille de fruits', category: 'objet', w: 0.32, d: 0.32, h: 0.17 },
    ],
  },
  {
    name: 'Chambre',
    aussi: ['coussins', 'plaid', 'boiteRangement', 'panierTresse', 'paravent'],
    items: [
      { key: 'lit90', label: 'Lit simple 90', category: 'bed', w: 0.96, d: 1.99, h: 0.9 },
      { key: 'lit120', label: 'Lit 120', category: 'bed', w: 1.26, d: 1.99, h: 0.95 },
      { key: 'lit140', label: 'Lit double 140', category: 'bed', w: 1.46, d: 1.99, h: 0.95 },
      { key: 'lit160', label: 'Lit 160', category: 'bed', w: 1.66, d: 2.09, h: 1.0 },
      { key: 'lit180', label: 'Grand lit 180', category: 'bed', w: 1.86, d: 2.09, h: 1.0 },
      { key: 'litCoffre', label: 'Lit coffre 160', category: 'bed', w: 1.66, d: 2.09, h: 1.0 },
      { key: 'litEscamotable', label: 'Lit escamotable', category: 'bed', w: 1.5, d: 2.15, h: 2.15 },
      { key: 'litBois', label: 'Lit à barreaux', category: 'bed', w: 1.68, d: 2.08, h: 1.0 },
      { key: 'litPlateforme', label: 'Lit plateforme', category: 'bed', w: 1.84, d: 2.16, h: 0.8 },
      { key: 'litCapitonne', label: 'Lit capitonné', category: 'bed', w: 1.72, d: 2.1, h: 1.25 },
      { key: 'litMetal', label: 'Lit en métal', category: 'bed', w: 1.44, d: 1.98, h: 1.05 },
      { key: 'litBaldaquin', label: 'Lit à baldaquin', category: 'bed', w: 1.72, d: 2.12, h: 2.05 },
      { key: 'teteLit', label: 'Tête de lit', category: 'tetelit', w: 1.66, d: 0.08, h: 1.15 },
      { key: 'chevet', label: 'Table de chevet', category: 'storage', w: 0.46, d: 0.35, h: 0.55 },
      { key: 'commode', label: 'Commode', category: 'storage', w: 0.8, d: 0.48, h: 1.0 },
      { key: 'commodeLarge', label: 'Commode large', category: 'storage', w: 1.6, d: 0.48, h: 0.8 },
      { key: 'armoire2p', label: 'Armoire 2 portes', category: 'storage', w: 1.0, d: 0.58, h: 2.01 },
      { key: 'armoire', label: 'Armoire 3 portes', category: 'storage', w: 1.5, d: 0.58, h: 2.2 },
      { key: 'armoireCoulissante', label: 'Armoire coulissante', category: 'storage', w: 2.0, d: 0.65, h: 2.2 },
      { key: 'dressing', label: 'Dressing', category: 'storage', w: 1.8, d: 0.6, h: 2.2 },
      { key: 'coiffeuse', label: 'Coiffeuse', category: 'table', w: 1.0, d: 0.45, h: 1.4 },
      { key: 'miroirSurPied', label: 'Miroir sur pied', category: 'miroir', w: 0.55, d: 0.45, h: 1.65 },
      { key: 'lampeChevet', label: 'Lampe de chevet', category: 'lampe', w: 0.26, d: 0.26, h: 0.45, base: 0.55 },
      { key: 'portant', label: 'Portant à vêtements', category: 'portant', w: 1.2, d: 0.45, h: 1.6 },
      { key: 'bancLit', label: 'Banc de bout de lit', category: 'chair', w: 1.2, d: 0.4, h: 0.45 },
    ],
  },
  /* L'ENFANT — demande du patron : « combler un max de demandes ». Sa chambre a ses meubles à elle. */
  {
    name: 'Salle d’eau',
    items: [
      { key: 'baignoire', label: 'Baignoire', category: 'bathtub', w: 1.7, d: 0.75, h: 0.6 },
      { key: 'baignoireDouche', label: 'Baignoire-douche', category: 'bathtub', w: 1.7, d: 0.75, h: 2.0 },
      { key: 'baignoireIlot', label: 'Baignoire îlot', category: 'bathtub', w: 1.7, d: 0.8, h: 0.58 },
      { key: 'baignoireAngle', label: 'Baignoire d’angle', category: 'bathtub', w: 1.4, d: 1.4, h: 0.58 },
      { key: 'douche', label: 'Douche', category: 'bathtub', w: 0.9, d: 0.9, h: 2.0 },
      { key: 'doucheAngle', label: 'Douche d’angle', category: 'bathtub', w: 0.9, d: 0.9, h: 2.0 },
      { key: 'lavabo', label: 'Lavabo', category: 'sink', w: 0.6, d: 0.45, h: 0.85 },
      { key: 'laveMains', label: 'Lave-mains', category: 'sink', w: 0.42, d: 0.24, h: 0.85 },
      { key: 'meubleVasque', label: 'Meuble vasque', category: 'sink', w: 0.8, d: 0.5, h: 0.85 },
      { key: 'miroirLed', label: 'Miroir éclairé', category: 'miroir', w: 0.8, d: 0.04, h: 0.6, base: 1.1 },
      { key: 'secheServiettes', label: 'Sèche-serviettes', category: 'radiateur', w: 0.5, d: 0.1, h: 1.2, base: 0.3 },
      { key: 'doucheItalienne', label: 'Douche à l’italienne', category: 'bathtub', w: 1.2, d: 0.9, h: 2.0 },
      { key: 'paroiDouche', label: 'Paroi de douche', category: 'paroi', w: 0.9, d: 0.04, h: 2.0 },
      { key: 'rideauDouche', label: 'Rideau de douche', category: 'rideaudouche', w: 1.7, d: 0.1, h: 2.0 },
      { key: 'tapisBain', label: 'Tapis de bain', category: 'tapis', w: 0.8, d: 0.5, h: 0.02 },
      { key: 'porteServiettes', label: 'Porte-serviettes', category: 'porteserviettes', w: 0.6, d: 0.1, h: 0.55, base: 0.65 },
      { key: 'portePapier', label: 'Porte-papier', category: 'portepapier', w: 0.15, d: 0.11, h: 0.16, base: 0.6 },
      { key: 'doubleVasque', label: 'Double vasque', category: 'sink', w: 1.2, d: 0.5, h: 0.85 },
      { key: 'colonneSdb', label: 'Colonne de rangement', category: 'storage', w: 0.4, d: 0.35, h: 1.8 },
      { key: 'etagereSdb', label: 'Étagère de bain', category: 'storage', w: 0.45, d: 0.35, h: 1.7 },
      { key: 'meubleWc', label: 'Meuble sur WC', category: 'storage', w: 0.65, d: 0.25, h: 1.8 },
      { key: 'armoireToilette', label: 'Armoire de toilette', category: 'storage', w: 0.6, d: 0.15, h: 0.7, base: 1.2 },
      { key: 'wcSuspendu', label: 'WC suspendu', category: 'toilet', w: 0.4, d: 0.7, h: 1.1 },
      { key: 'wc', label: 'WC', category: 'toilet', w: 0.4, d: 0.7, h: 0.8 },
      { key: 'll', label: 'Lave-linge', category: 'washer', w: 0.6, d: 0.6, h: 0.85 },
      { key: 'sl', label: 'Sèche-linge', category: 'dryer', w: 0.6, d: 0.6, h: 0.85 },
      { key: 'colonneLinge', label: 'Lave et sèche-linge', category: 'washer', w: 0.6, d: 0.62, h: 1.75 },
      { key: 'panierLinge', label: 'Panier à linge', category: 'panier', w: 0.45, d: 0.35, h: 0.62 },
      { key: 'serviettes', label: 'Serviettes pliées', category: 'objet', w: 0.34, d: 0.24, h: 0.17 },
    ],
  },
  {
    name: 'Enfant',
    aussi: ['lit90', 'lit120', 'chevet', 'armoire2p', 'commode', 'biblio', 'casiers2', 'bureau', 'tapisRond', 'boiteRangement'],
    items: [
      { key: 'litEnfant', label: 'Lit d’enfant', category: 'bed', w: 0.78, d: 1.48, h: 0.65 },
      { key: 'litBebe', label: 'Lit bébé', category: 'bed', w: 0.66, d: 1.24, h: 0.85 },
      { key: 'litSuperpose', label: 'Lits superposés', category: 'bed', w: 0.98, d: 2.0, h: 1.6 },
      { key: 'litGigogne', label: 'Lit gigogne', category: 'bed', w: 2.0, d: 0.98, h: 0.8 },
      { key: 'litMezzanine', label: 'Lit mezzanine', category: 'bed', w: 2.06, d: 0.98, h: 1.85 },
      { key: 'bureauEnfant', label: 'Bureau d’enfant', category: 'table', w: 0.9, d: 0.52, h: 0.86 },
      { key: 'tableLanger', label: 'Table à langer', category: 'storage', w: 0.9, d: 0.72, h: 0.98 },
      { key: 'coffreJouets', label: 'Coffre à jouets', category: 'storage', w: 0.8, d: 0.45, h: 0.85 },
      { key: 'chaiseHaute', label: 'Chaise haute', category: 'chair', w: 0.52, d: 0.56, h: 0.98 },
    ],
  },
  {
    name: 'Bureau',
    aussi: ['biblio', 'casiers2', 'casiers4', 'etagereFlottante', 'etagereEquerres', 'etagereCremaillere', 'canapeConvertible'],
    items: [
      { key: 'bureau', label: 'Bureau', category: 'table', w: 1.2, d: 0.6, h: 0.75 },
      { key: 'bureau160', label: 'Grand bureau 160', category: 'table', w: 1.6, d: 0.8, h: 0.73 },
      { key: 'bureauAngle', label: 'Bureau d’angle', category: 'table', w: 1.6, d: 1.4, h: 0.75 },
      { key: 'bureauDebout', label: 'Bureau assis-debout', category: 'table', w: 1.4, d: 0.7, h: 1.1 },
      { key: 'bureauTreteaux', label: 'Bureau à tréteaux', category: 'table', w: 1.4, d: 0.7, h: 0.74 },
      { key: 'bureauMetal', label: 'Bureau pieds métal', category: 'table', w: 1.3, d: 0.6, h: 0.74 },
      { key: 'bureauTiroirs', label: 'Bureau à tiroirs', category: 'table', w: 1.1, d: 0.55, h: 0.76 },
      { key: 'bureauMural', label: 'Bureau mural', category: 'table', w: 0.9, d: 0.55, h: 0.5, base: 0.74 },
      { key: 'secretaire', label: 'Secrétaire', category: 'table', w: 0.8, d: 0.45, h: 1.1 },
      { key: 'bureauJeu', label: 'Bureau de jeu', category: 'table', w: 1.5, d: 0.75, h: 0.75 },
      { key: 'fauteuilBureau', label: 'Fauteuil de bureau', category: 'chair', w: 0.6, d: 0.6, h: 1.1 },
      { key: 'fauteuilJeu', label: 'Fauteuil de jeu', category: 'chair', w: 0.68, d: 0.66, h: 1.3 },
      { key: 'caisson', label: 'Caisson', category: 'storage', w: 0.42, d: 0.55, h: 0.6 },
      { key: 'armoireBureau', label: 'Armoire de bureau', category: 'storage', w: 0.9, d: 0.42, h: 1.95 },
      { key: 'ecran', label: 'Écran d’ordinateur', category: 'television', w: 0.6, d: 0.2, h: 0.45, base: 0.75 },
      { key: 'lampeBureau', label: 'Lampe de bureau', category: 'lampe', w: 0.2, d: 0.2, h: 0.45, base: 0.75 },
      { key: 'ordinateur', label: 'Ordinateur portable', category: 'objet', w: 0.34, d: 0.3, h: 0.22 },
      { key: 'imprimante', label: 'Imprimante', category: 'imprimante', w: 0.45, d: 0.42, h: 0.22, base: 0.75 },
      { key: 'tableauBlanc', label: 'Tableau blanc', category: 'cadre', w: 1.2, d: 0.08, h: 0.9, base: 0.95 },
    ],
  },
  {
    name: 'Entrée',
    items: [
      { key: 'meubleChaussures', label: 'Meuble à chaussures', category: 'storage', w: 0.8, d: 0.25, h: 1.2 },
      { key: 'portemanteau', label: 'Portemanteau', category: 'portemanteau', w: 0.45, d: 0.45, h: 1.75 },
      { key: 'pateres', label: 'Patères', category: 'portemanteau', w: 0.8, d: 0.1, h: 0.12, base: 1.65 },
      { key: 'vestiaire', label: 'Vestiaire', category: 'storage', w: 1.0, d: 0.42, h: 1.95 },
      { key: 'bancEntree', label: 'Banc', category: 'chair', w: 0.9, d: 0.35, h: 0.45 },
      { key: 'miroir', label: 'Miroir', category: 'miroir', w: 0.6, d: 0.04, h: 1.6, base: 0.2 },
      { key: 'porteParapluies', label: 'Porte-parapluies', category: 'parapluies', w: 0.26, d: 0.26, h: 0.75 },
    ],
  },
  /*
    LE CONFORT — ce qu'on trouve aujourd'hui dans un logement sans y penser :
    de quoi chauffer, rafraîchir, avoir de l'eau chaude. Relevé du patron :
    « tout ce qu'on peut trouver aujourd'hui dans un appartement ».
  */
  {
    name: 'Buanderie et garage',
    dAbord: ['ll', 'sl', 'colonneLinge', 'panierLinge', 'congelateur'],
    items: [
      { key: 'bacLaver', label: 'Bac à laver', category: 'sink', w: 0.6, d: 0.55, h: 0.88 },
      { key: 'etendoir', label: 'Étendoir', category: 'etendoir', w: 1.75, d: 0.56, h: 1.0 },
      { key: 'planche', label: 'Planche à repasser', category: 'repassage', w: 1.35, d: 0.4, h: 0.98 },
      { key: 'etagereMetal', label: 'Étagère métallique', category: 'storage', w: 0.9, d: 0.42, h: 1.8 },
      { key: 'etabli', label: 'Établi', category: 'etabli', w: 1.5, d: 0.62, h: 1.5 },
      { key: 'ballonThermo', label: 'Ballon thermo', category: 'chauffeEau', w: 0.62, d: 0.68, h: 1.9 },
      { key: 'pompeAChaleur', label: 'Pompe à chaleur', category: 'pompeachaleur', w: 1.0, d: 0.4, h: 0.85 },
      { key: 'velo', label: 'Vélo', category: 'velo', w: 1.75, d: 0.6, h: 1.05 },
      { key: 'voiture', label: 'Voiture', category: 'voiture', w: 1.8, d: 4.3, h: 1.5 },
    ],
  },
  /* LE DEHORS — le balcon, la terrasse, le jardin : on y vit aussi. */
  {
    name: 'Balcon et jardin',
    items: [
      { key: 'tableJardin', label: 'Table de jardin', category: 'table', w: 1.4, d: 0.8, h: 0.74 },
      { key: 'tableJardinRonde', label: 'Table de balcon', category: 'table', w: 0.7, d: 0.7, h: 0.74 },
      { key: 'chaiseJardin', label: 'Chaise de jardin', category: 'chair', w: 0.55, d: 0.55, h: 0.88 },
      { key: 'canapeJardin', label: 'Canapé de jardin', category: 'sofa', w: 1.6, d: 0.78, h: 0.78 },
      { key: 'transat', label: 'Transat', category: 'transat', w: 0.62, d: 1.5, h: 0.9 },
      { key: 'bainSoleil', label: 'Bain de soleil', category: 'transat', w: 0.68, d: 1.95, h: 0.85 },
      { key: 'jardiniere', label: 'Jardinière', category: 'plante', w: 1.0, d: 0.35, h: 0.75 },
      { key: 'potager', label: 'Bac potager', category: 'plante', w: 1.2, d: 0.8, h: 1.05 },
      { key: 'parasol', label: 'Parasol', category: 'parasol', w: 2.0, d: 2.0, h: 2.3 },
      { key: 'barbecue', label: 'Barbecue', category: 'barbecue', w: 0.9, d: 0.55, h: 1.0 },
      { key: 'spa', label: 'Spa', category: 'spa', w: 2.0, d: 2.0, h: 0.88 },
      { key: 'piscine', label: 'Piscine hors sol', category: 'piscine', w: 4.6, d: 4.6, h: 1.3 },
      { key: 'abri', label: 'Abri de jardin', category: 'abri', w: 2.5, d: 2.0, h: 2.2 },
    ],
  },
  /* LE SPORT, LES JEUX, LES ANIMAUX. */
  {
    name: 'Décoration',
    aussi: ['tapis', 'tapisRond', 'tapisUni', 'tapisMotif', 'tapisOrient', 'tapisJute', 'tapisGalet', 'tapisCouloir', 'plante', 'miroir', 'corbeilleFruits'],
    items: [
      { key: 'tableauMural', label: 'Tableau', category: 'cadre', w: 0.8, d: 0.03, h: 0.6, base: 1.25 },
      { key: 'cadresPhotos', label: 'Cadres photo', category: 'cadre', w: 1.0, d: 0.03, h: 0.42, base: 1.4 },
      { key: 'miroirRond', label: 'Miroir rond', category: 'miroir', w: 0.7, d: 0.03, h: 0.7, base: 1.2 },
      { key: 'miroirArche', label: 'Miroir arche', category: 'miroir', w: 0.8, d: 0.03, h: 1.7, base: 0.1 },
      { key: 'miroirGalet', label: 'Miroir galet', category: 'miroir', w: 0.7, d: 0.03, h: 0.95, base: 1.0 },
      { key: 'miroirOvale', label: 'Miroir ovale', category: 'miroir', w: 0.55, d: 0.03, h: 0.9, base: 1.0 },
      { key: 'miroirVerriere', label: 'Miroir verrière', category: 'miroir', w: 0.9, d: 0.03, h: 1.2, base: 0.9 },
      { key: 'miroirSoleil', label: 'Miroir soleil', category: 'miroir', w: 0.8, d: 0.03, h: 0.8, base: 1.1 },
      { key: 'horloge', label: 'Horloge murale', category: 'horloge', w: 0.4, d: 0.05, h: 0.4, base: 1.75 },
      { key: 'grandVase', label: 'Grand vase', category: 'vase', w: 0.3, d: 0.3, h: 0.9 },
      { key: 'planteHaute', label: 'Grande plante', category: 'plante', w: 0.7, d: 0.7, h: 1.9 },
      { key: 'planteSuspendue', label: 'Plante suspendue', category: 'plante', w: 0.4, d: 0.4, h: 0.8, base: 1.4 },
      { key: 'monstera', label: 'Monstera', category: 'plante', w: 0.8, d: 0.8, h: 1.1 },
      { key: 'palmier', label: 'Palmier', category: 'plante', w: 1.1, d: 1.1, h: 1.9 },
      { key: 'olivier', label: 'Olivier', category: 'plante', w: 0.7, d: 0.7, h: 1.6 },
      { key: 'ficusLyre', label: 'Figuier lyre', category: 'plante', w: 0.7, d: 0.7, h: 1.7 },
      { key: 'sansevieria', label: 'Sansevieria', category: 'plante', w: 0.36, d: 0.36, h: 0.85 },
      { key: 'cactus', label: 'Cactus', category: 'plante', w: 0.36, d: 0.36, h: 0.9 },
      { key: 'bouquetSec', label: 'Vase de pampas', category: 'vase', w: 0.45, d: 0.45, h: 1.2 },
      { key: 'rideaux', label: 'Rideaux', category: 'rideau', w: 1.8, d: 0.12, h: 2.4 },
      { key: 'rideauxDoubles', label: 'Rideaux et voilage', category: 'rideau', w: 2.0, d: 0.18, h: 2.4 },
      { key: 'voilage', label: 'Voilage', category: 'rideau', w: 1.8, d: 0.1, h: 2.4 },
      { key: 'storeEnrouleur', label: 'Store enrouleur', category: 'rideau', w: 1.2, d: 0.08, h: 1.4, base: 1.0 },
      { key: 'storeBateau', label: 'Store bateau', category: 'rideau', w: 1.2, d: 0.12, h: 1.4, base: 1.0 },
      { key: 'storeVenitien', label: 'Store vénitien', category: 'rideau', w: 1.2, d: 0.07, h: 1.4, base: 1.0 },
      { key: 'tableauPortrait', label: 'Tableau vertical', category: 'cadre', w: 0.5, d: 0.03, h: 0.7, base: 1.3 },
      { key: 'grandeToile', label: 'Grande toile', category: 'cadre', w: 1.2, d: 0.03, h: 0.8, base: 1.1 },
      { key: 'affiche', label: 'Affiche encadrée', category: 'cadre', w: 0.5, d: 0.02, h: 0.7, base: 1.35 },
      { key: 'triptyque', label: 'Triptyque', category: 'cadre', w: 1.2, d: 0.03, h: 0.5, base: 1.3 },
      { key: 'vaseFleurs', label: 'Vase de fleurs', category: 'vase', w: 0.26, d: 0.26, h: 0.42 },
      { key: 'petitePlante', label: 'Petite plante', category: 'plante', w: 0.22, d: 0.22, h: 0.3 },
      { key: 'coussins', label: 'Coussins', category: 'objet', w: 0.78, d: 0.24, h: 0.4 },
      { key: 'plaid', label: 'Plaid', category: 'objet', w: 0.46, d: 0.36, h: 0.08 },
      { key: 'panierTresse', label: 'Panier tressé', category: 'objet', w: 0.34, d: 0.26, h: 0.2 },
      { key: 'boiteRangement', label: 'Boîte de rangement', category: 'objet', w: 0.32, d: 0.26, h: 0.18 },
      { key: 'livresPoses', label: 'Pile de livres', category: 'objet', w: 0.27, d: 0.2, h: 0.11 },
      { key: 'bougies', label: 'Bougies', category: 'objet', w: 0.28, d: 0.13, h: 0.17 },
      { key: 'cadrePose', label: 'Cadre à poser', category: 'objet', w: 0.18, d: 0.1, h: 0.24 },
      { key: 'enceinte', label: 'Enceinte', category: 'objet', w: 0.16, d: 0.16, h: 0.2 },
      { key: 'murDeCadres', label: 'Mur de cadres', category: 'cadre', w: 1.6, d: 0.025, h: 1.1, base: 1.0 },
    ],
  },
  {
    name: 'Confort',
    items: [
      { key: 'radiateur', label: 'Radiateur', category: 'radiateur', w: 0.8, d: 0.1, h: 0.6, base: 0.15 },
      { key: 'radiateurVertical', label: 'Radiateur vertical', category: 'radiateur', w: 0.45, d: 0.1, h: 1.8, base: 0.15 },
      { key: 'radiateurHuile', label: 'Radiateur mobile', category: 'radiateur', w: 0.5, d: 0.28, h: 0.62 },
      { key: 'clim', label: 'Climatiseur', category: 'climatiseur', w: 0.8, d: 0.22, h: 0.3, base: 2.0 },
      { key: 'climMobile', label: 'Climatiseur mobile', category: 'climatiseur', w: 0.42, d: 0.45, h: 0.75 },
      { key: 'ventilateur', label: 'Ventilateur', category: 'ventilateur', w: 0.44, d: 0.4, h: 1.25 },
      { key: 'cumulus', label: 'Chauffe-eau', category: 'chauffeEau', w: 0.56, d: 0.56, h: 1.4, base: 0.6 },
      { key: 'chaudiere', label: 'Chaudière murale', category: 'chaudiere', w: 0.45, d: 0.35, h: 0.8, base: 1.2 },
    ],
  },
  /* LA BUANDERIE, LE CELLIER, LE GARAGE — le linge, l'atelier, le chauffage, ce qui roule. */
  {
    name: 'Sport et animaux',
    items: [
      { key: 'courseMaison', label: 'Tapis de course', category: 'sport', w: 0.8, d: 1.75, h: 1.4 },
      { key: 'veloAppart', label: 'Vélo fixe', category: 'sport', w: 0.56, d: 1.15, h: 1.35 },
      { key: 'babyfoot', label: 'Baby-foot', category: 'jeu', w: 1.45, d: 1.1, h: 0.92 },
      { key: 'billard', label: 'Billard', category: 'jeu', w: 2.4, d: 1.35, h: 0.82 },
      { key: 'panierChien', label: 'Panier pour chien', category: 'animal', w: 0.85, d: 0.65, h: 0.22 },
      { key: 'arbreChat', label: 'Arbre à chat', category: 'animal', w: 0.6, d: 0.5, h: 1.5 },
    ],
  },
  /* RESTER CHEZ SOI — ce qu'on installe pour une personne âgée ou handicapée. */
  {
    name: 'Accessibilité',
    items: [
      { key: 'barreAppui', label: 'Barre d’appui', category: 'barreappui', w: 0.5, d: 0.08, h: 0.08, base: 0.8 },
      { key: 'siegeDouche', label: 'Siège de douche', category: 'siege', w: 0.4, d: 0.4, h: 0.42, base: 0.4 },
      { key: 'litMedical', label: 'Lit médicalisé', category: 'bed', w: 1.02, d: 2.1, h: 1.0 },
      { key: 'fauteuilRoulant', label: 'Fauteuil roulant', category: 'fauteuilroulant', w: 0.65, d: 1.05, h: 0.92 },
    ],
  },
];

export const CATALOG_ITEMS = CATALOGUE.flatMap((f) => f.items);
const PAR_CLE = new Map(CATALOG_ITEMS.map((i) => [i.key, i]));

/** Tout ce que montre une famille : ses articles, et ceux qu'elle emprunte. */
export function articlesDeLaFamille(f: CatalogFamily): CatalogItem[] {
  const lire = (cles: string[] = []) => cles.map((k) => PAR_CLE.get(k)).filter((i): i is CatalogItem => !!i);
  return [...lire(f.dAbord), ...f.items, ...lire(f.aussi)];
}

/**
 * LES RAYONS D'UNE GRANDE FAMILLE — le séjour et la décoration ont dépassé la
 * cinquantaine d'articles : sous leur puce, les canapés ensemble, puis les
 * fauteuils, puis les tables. Rien à toucher de plus, on lit les titres.
 */
const RAYONS: [string, (i: CatalogItem) => boolean][] = [
  ['Canapés', (i) => i.category === 'sofa'],
  ['Lits', (i) => i.category === 'bed' || i.category === 'tetelit'],
  ['Bureaux', (i) => /^(bureau|secretaire)/.test(i.key) && i.category === 'table'],
  ['Fauteuils et poufs', (i) => /^(fauteuil|pouf)/.test(i.key)],
  ['Tables basses', (i) => /^(tableBasse|tablesGigognes|boutCanape|console)/.test(i.key)],
  ['Tables', (i) => i.category === 'table'],
  ['Chaises et bancs', (i) => i.category === 'chair'],
  ['Télévisions', (i) => i.category === 'television'],
  ['Étagères', (i) => /^(etagere|biblio|casiers)/.test(i.key)],
  ['Rangements', (i) => i.category === 'storage' || i.category === 'portant'],
  ['Séparer la pièce', (i) => i.category === 'claustra' || i.category === 'paravent'],
  ['Tapis', (i) => i.category === 'tapis'],
  ['Rideaux et stores', (i) => i.category === 'rideau'],
  ['Miroirs', (i) => i.category === 'miroir'],
  ['Tableaux et cadres', (i) => i.category === 'cadre'],
  ['À poser sur un meuble', (i) => i.category === 'objet' || /^(vaseFleurs|petitePlante)$/.test(i.key)],
  ['Plantes et vases', (i) => i.category === 'plante' || i.category === 'vase'],
];
/** La cuisine et la salle d'eau se lisent déjà dans leur ordre ; en deçà, un titre pour trois articles encombre. */
const EN_RAYONS = new Set(['Séjour', 'Chambre', 'Bureau', 'Décoration']);

export function rayonsDe(famille: string, articles: CatalogItem[]): { nom: string; articles: CatalogItem[] }[] {
  if (!EN_RAYONS.has(famille)) return [{ nom: famille, articles }];
  const range = new Map<string, CatalogItem[]>();
  for (const i of articles) {
    const nom = RAYONS.find(([, dedans]) => dedans(i))?.[0] ?? 'Et aussi';
    range.set(nom, [...(range.get(nom) ?? []), i]);
  }
  return [...RAYONS.map(([n]) => n), 'Et aussi'].flatMap((nom) => (range.has(nom) ? [{ nom, articles: range.get(nom)! }] : []));
}

/** Toutes les familles où l'article se trouve, la sienne d'abord : c'est ce que lit la recherche. */
export function famillesDuMeuble(key: string): string[] {
  const chez = CATALOGUE.filter((f) => f.items.some((i) => i.key === key));
  return [...chez, ...CATALOGUE.filter((f) => f.dAbord?.includes(key))].map((f) => f.name);
}

/** Ce que le catalogue ne propose plus : les plans déjà faits gardent leur meuble et son nom. */
const RETIRES: CatalogItem[] = [
  // La même image que l'étagère flottante : « Étagère sur équerres » l'a remplacée.
  { key: 'etagereBureau', label: 'Étagère murale', category: 'storage', w: 0.8, d: 0.25, h: 0.25, base: 1.5 },
  { key: 'four', label: 'Four', category: 'oven', w: 0.6, d: 0.6, h: 0.6, base: 0.6 },
  { key: 'fourEtPlaque', label: 'Plaque et four', category: 'stove', w: 0.6, d: 0.6, h: 0.9 },
];

/**
 * LA FAMILLE DU CATALOGUE QUI VA AVEC UNE PIÈCE — peaufinage MEUBLES : on
 * meuble la chambre avec des meubles de chambre. Lue au nom de la pièce ;
 * null quand le nom ne dit rien (le catalogue s'ouvre alors sur « Tout »).
 */
export function familleDeLaPiece(nom: string | undefined | null): string | null {
  const n = (nom ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (!n) return null;
  if (/enfant|bebe|nurserie|salle de jeux/.test(n)) return 'Enfant';
  if (/cuisine|kitchenette/.test(n) && !/sejour|salon/.test(n)) return 'Cuisine';
  if (/chambre|suite|dortoir/.test(n)) return 'Chambre';
  if (/sejour|salon|living|salle a manger/.test(n)) return 'Séjour';
  if (/salle d.?eau|salle de bains?|sdb|douche|bain|\bwc\b|toilettes?/.test(n)) return 'Salle d’eau';
  if (/buanderie|cellier|garage|atelier|cave|lingerie|local technique|chaufferie|sous-sol/.test(n)) return 'Buanderie et garage';
  if (/bureau/.test(n)) return 'Bureau';
  if (/entree|hall|couloir|degagement/.test(n)) return 'Entrée';
  if (/salle de sport/.test(n)) return 'Sport et animaux';
  if (/balcon|terrasse|jardin|loggia/.test(n)) return 'Balcon et jardin';
  if (/placard|dressing/.test(n)) return 'Chambre';
  return null;
}

/**
 * LA FAMILLE D'UN MEUBLE DÉJÀ POSÉ — tour 3 : « Remplacer le canapé »
 * s'ouvrait sur les lits. Le meuble du catalogue connaît sa rangée ; pour un
 * meuble relevé, celle où sa nature est la plus fournie. Un simple rangement
 * vit partout : `null`, et la pièce décide.
 */
export function familleDuMeuble(o: { modele?: string; category: string }): string | null {
  const sienne = CATALOGUE.find((f) => f.items.some((i) => i.key === o.modele));
  if (sienne) return sienne.name;
  if (o.category === 'storage') return null;
  let mieux: { nom: string; n: number } | null = null;
  for (const f of CATALOGUE) {
    const n = f.items.filter((i) => i.category === o.category).length;
    if (n > (mieux?.n ?? 0)) mieux = { nom: f.name, n };
  }
  return mieux?.nom ?? null;
}

export function catalogItem(key: string): CatalogItem | undefined {
  return CATALOG_ITEMS.find((i) => i.key === key) ?? RETIRES.find((i) => i.key === key);
}

/** Les noms du catalogue qui ne sont pas au masculin singulier : « Baignoire posé » se lisait comme une faute. */
const AU_FEMININ =
  /^(affiche|armoire|baignoire|banquette|barre|bibliothèque|bougies|boîte|bouilloire|cave|chaise|chaudière|cheminée|coiffeuse|colonne|commode|console|corbeille|crédence|desserte|double vasque|douche|enceinte|étagère|grande|horloge|hotte|imprimante|jardinière|lampe|machine|méridienne|paroi|patères|petite|pile|piscine|planche|plante|plaque|pompe|poubelle|sansevieria|serviettes|table|tables|télévision|tête|trois tablettes|vaisselle|vitrine|voiture)(?=$|[ -])/i;
const AU_PLURIEL = /^(bougies|cadres|coussins|lits|patères|rideaux|serviettes|tables|trois)(?=$|[ -])/i;

/** « Lavabo posé », « Baignoire posée ». Le nom d'un meuble sur mesure est tapé à la main : son genre ne se sait pas. */
export function motDeLaPose({ key, label }: Pick<CatalogItem, 'key' | 'label'>): string {
  if (!catalogItem(key)) return 'Meuble posé';
  return `${label} ${accorder('posé', label)}`;
}

/** « Posée » pour une table, « posés » pour des rideaux. */
export const accorder = (mot: string, nom: string): string => `${mot}${AU_FEMININ.test(nom) ? 'e' : ''}${AU_PLURIEL.test(nom) ? 's' : ''}`;

/** « la table de chevet », « l’armoire 2 portes », « une chaise » : le nom dans une phrase. */
export function avecArticle(nom: string, article: 'le' | 'un'): string {
  // Un sigle garde ses capitales : « le WC ».
  const bas = /^[A-Z]{2}/.test(nom) ? nom : nom.charAt(0).toLowerCase() + nom.slice(1);
  if (AU_PLURIEL.test(nom)) return `les ${bas}`;
  if (article === 'le' && /^([aeiouyàâéèêëîïôöùûü]|horloge)/i.test(nom)) return `l’${bas}`;
  const f = AU_FEMININ.test(nom);
  return `${article === 'un' ? (f ? 'une' : 'un') : f ? 'la' : 'le'} ${bas}`;
}

/*
  CE QUI SE FIXE AU MUR — agent testeur MEUBLES : un meuble haut de cuisine,
  une télévision, un tableau, un radiateur posés depuis le catalogue
  arrivaient au MILIEU de la pièce, suspendus dans le vide, et il fallait
  les traîner jusqu'au mur. Ceux-là se posent contre le mur le plus proche,
  dos au nu (voir `addObject`). La lampe de chevet, le micro-ondes, l'écran
  d'ordinateur ont un dessous, mais ils sont posés SUR un meuble : ils n'en
  font pas partie.
*/
const MEUBLES_MURAUX = new Set([
  'meubleHaut',
  'meubleHaut40',
  'meubleHaut120',
  'meubleHautVitre',
  'hotte',
  'etagereCuisine',
  'tv',
  'meubleTvSuspendu',
  'etagereFlottante',
  'tableauMural',
  'cadresPhotos',
  'miroirRond',
  'horloge',
  'rideaux',
  'tableauPortrait',
  'grandeToile',
  'affiche',
  'triptyque',
  'miroirLed',
  'secheServiettes',
  'armoireToilette',
  'etagereBureau',
  'miroir',
  'radiateur',
  'clim',
  'cumulus',
  'hotteInclinee',
  'tableauBlanc',
  'pateres',
  'radiateurVertical',
  'chaudiere',
  'barreAppui',
  'siegeDouche',
  'tvBras',
  'tvCadre',
  'etagereEquerres',
  'etagereTablettes',
  'etagereCremaillere',
  'bureauMural',
  'rideauxDoubles',
  'voilage',
  'storeEnrouleur',
  'storeBateau',
  'storeVenitien',
  'miroirArche',
  'miroirGalet',
  'miroirOvale',
  'miroirVerriere',
  'miroirSoleil',
  'murDeCadres',
  'teteLit',
  'credence',
  'porteServiettes',
  'portePapier',
]);

/** Le meuble du catalogue se fixe-t-il au mur ? */
export function seFixeAuMur(key: string | undefined): boolean {
  return !!key && MEUBLES_MURAUX.has(key);
}

/**
 * Matrice de pose d'un meuble du catalogue.
 *
 * `ObjectData` porte une matrice 4×4 colonne-major, comme celles de
 * RoomPlan : les colonnes 0 et 2 donnent l'orientation (ici l'identité, le
 * meuble arrive droit), la colonne 3 la position. `m[13]` est la hauteur du
 * CENTRE du meuble — un meuble suspendu (meuble haut, télévision) est donc
 * posé à `base + h / 2`.
 */
export function catalogTransform(
  item: CatalogItem,
  x: number,
  z: number,
  sol = 0,
): number[] {
  return [
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    x, sol + (item.base ?? 0) + item.h / 2, z, 1,
  ];
}
