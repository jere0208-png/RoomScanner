/**
 * LE CATALOGUE DE MOBILIER.
 *
 * Une recherche plutôt qu'un mode d'emploi : à trente entrées, on sait ce
 * qu'on cherche, et faire défiler la liste prend plus de temps que de le
 * taper. Le filtre ignore accents et casse — « evier » doit trouver
 * « Évier », sinon il vaudrait mieux ne pas en avoir.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * ET LA TUILE SE PREND EN MAIN — le glisser-poser, cinquième des dix
 * améliorations.
 *
 * Toucher une tuile posait le meuble au CENTRE d'une pièce qu'il fallait
 * d'abord désigner dans une liste. Trois décisions pour un geste qui n'en
 * demande qu'une, et un meuble jamais là où on le voulait. Maintenant on
 * MAINTIENT la tuile, le catalogue s'écarte, et on lâche le meuble à sa
 * place sur le plan.
 *
 * POURQUOI « MAINTENIR », ET PAS « TIRER TOUT DE SUITE ». Le catalogue
 * défile verticalement ; un glissement immédiat appartient donc à la LISTE,
 * et si la tuile s'en emparait on ne pourrait plus parcourir le catalogue.
 * C'est le geste d'iOS, et il n'y en a pas d'autre de possible : la tuile
 * prend le toucher dès l'appui, puis REND LA MAIN à la liste
 * (`onResponderTerminationRequest`) tant qu'elle n'est pas levée.
 *
 * L'APPUI BREF, LUI, NE CHANGE PAS. Le glisser-poser ajoute un geste, il
 * n'en retire aucun : qui touche une tuile pose toujours le meuble au
 * centre de la pièce, comme hier.
 */
import React from 'react';
import {
  Animated,
  Dimensions,
  Image,
  Keyboard,
  Modal,
  PanResponder,
  PixelRatio,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { Text } from '../../components/Texte';
import { IconeAccueil } from '../../components/IconeAccueil';
import Svg, { Path as SvgPath } from 'react-native-svg';
import { estSombre, PLAFOND_BARRE, useTheme } from '../../theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardInset } from '../../components/Sheet';
import { CATALOGUE, articlesDeLaFamille, catalogItem, cleSurMesure, famillesDuMeuble, natureSurMesure, rayonsDe, type CatalogItem } from '../../geometry/catalogue';
import { meridienneDe, symboleDuMeuble } from '../../geometry/furniture';
import { SigneDesMeubles } from '../../components/PlanMeuble';
import { useDerniersMeubles } from '../../store/derniersMeubles';
import { lampesCherchees, quelquesLampes, titreDesLampes } from '../../geometry/chercherLampes';
import { luminaireDe, type ModeleDeLuminaire } from '../../geometry/luminaires';
import { VignetteLuminaire } from '../../components/VignetteLuminaire';
import { RegardDuCatalogue, type Place } from './regardDuCatalogue';
import { vignetteDuMeuble, vignetteEnCache } from '../../geometry/vignette3d';
import { estUnTap } from '../../ui/geste';
import { haptic } from '../../ui/haptic';
import { sansMotSeul } from '../../ui/mots';
import { dureeDuMouvement, reduireLesAnimations } from '../../ui/useReduceMotion';
import { fr } from './format';
import { getStyles, largeurDeVignette } from './styles';
import { CroixFermer } from '../../components/CroixFermer';
import { DELAI_EN_LISTE, Presse } from '../../components/Presse';

/** Recherche sans accent, ni casse, ni lettre liée : « evier » doit trouver « Évier ». */
const sansAccent = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe');

/**
 * Ce qu'on tape pour dire la même chose — revue « Théo » : « tv » ne
 * trouvait pas la télévision.
 */
const SYNONYMES: Record<string, string[]> = {
  frigo: ['refrigerateur'],
  sdb: ['salle de bain', 'salle d’eau', 'baignoire', 'douche'],
  wc: ['toilette'],
  sofa: ['canape'],
  divan: ['canape'],
  salon: ['sejour'],
  // Ce qu'on dit chez soi, que le catalogue nomme autrement (peaufinage MEUBLES).
  placard: ['armoire', 'dressing', 'colonne'],
  penderie: ['armoire', 'dressing', 'portant'],
  machine: ['lave-linge', 'lave-vaisselle', 'seche-linge'],
  cuisiniere: ['plaque', 'four'],
  gaziniere: ['plaque', 'four'],
  ballon: ['chauffe-eau'],
  thermodynamique: ['ballon thermo'],
  appartement: ['velo fixe'],
  cumulus: ['chauffe-eau'],
  clic: ['convertible'],
  clac: ['convertible'],
  bz: ['convertible'],
  matelas: ['lit'],
  berceau: ['lit bebe'],
  bebe: ['lit bebe', 'langer', 'chaise haute'],
  ordinateur: ['ordinateur', 'ecran'],
  pc: ['ordinateur', 'ecran'],
  laptop: ['ordinateur portable'],
  luminaire: ['lampe', 'lampadaire'],
  toilettes: ['wc', 'porte-papier'],
  vasque: ['lavabo', 'meuble vasque'],
  etageres: ['etagere', 'bibliotheque', 'casiers'],
  rangement: ['boite de rangement', 'panier tresse', 'armoire', 'commode', 'buffet', 'casiers', 'colonne', 'coffre', 'vestiaire', 'etagere'],
  /*
    L'ÉQUIPEMENT D'UN LOGEMENT, DIT COMME ON LE DIT — demande du patron :
    « combler un max de demandes ». Le mot de la vente, celui de la maison.
  */
  psyche: ['miroir sur pied'],
  coulissant: ['coulissante'],
  sureleve: ['mezzanine'],
  jouet: ['coffre a jouets'],
  freezer: ['congelateur'],
  surgelateur: ['congelateur'],
  encastrable: ['encastre'],
  integre: ['encastre'],
  bar: ['haute', 'coin repas'],
  chariot: ['desserte'],
  roulotte: ['desserte'],
  dechets: ['poubelle'],
  ordures: ['poubelle'],
  // Les mots d'avant, et ceux du marchand (défaut 10 du débutant).
  frigidaire: ['refrigerateur'],
  semainier: ['commode'],
  chiffonnier: ['commode'],
  bahut: ['buffet'],
  enfilade: ['buffet'],
  glace: ['miroir'],
  pendule: ['horloge'],
  sommier: ['lit'],
  malle: ['coffre a jouets'],
  comptoir: ['coin repas', 'table haute'],
  gueridon: ['bout de canape', 'bistrot'],
  ecritoire: ['secretaire'],
  bergere: ['fauteuil a oreilles'],
  bbq: ['barbecue'],
  plancha: ['barbecue'],
  convertible: ['banquette-lit'],
  recyclage: ['poubelle'],
  aspirante: ['hotte'],
  extracteur: ['hotte'],
  vaisselier: ['vitrine', 'buffet'],
  rallonge: ['extensible'],
  allonge: ['extensible'],
  relaxation: ['relax'],
  insert: ['cheminee', 'poele'],
  pellet: ['granules'],
  foyer: ['cheminee', 'poele'],
  moquette: ['tapis'],
  carpette: ['tapis'],
  lingerie: ['buanderie'],
  essoreuse: ['lave-linge'],
  sechoir: ['etendoir', 'seche-linge'],
  tancarville: ['etendoir'],
  fer: ['repasser'],
  repassage: ['repasser'],
  corbeille: ['corbeille', 'panier', 'poubelle'],
  bassin: ['bac a laver', 'piscine'],
  cabine: ['douche'],
  jacuzzi: ['spa'],
  pare: ['baignoire-douche'],
  balneo: ['spa', 'baignoire'],
  copieur: ['imprimante'],
  scanner: ['imprimante'],
  photocopieuse: ['imprimante'],
  classeur: ['armoire de bureau', 'caisson'],
  archives: ['armoire de bureau'],
  manteaux: ['portemanteau', 'pateres', 'vestiaire', 'penderie'],
  manteau: ['portemanteau', 'pateres', 'vestiaire'],
  parapluie: ['parapluies'],
  convecteur: ['radiateur'],
  chauffage: ['radiateur', 'poele', 'cheminee', 'chaudiere', 'pompe a chaleur'],
  pac: ['pompe a chaleur'],
  climatisation: ['climatiseur', 'pompe a chaleur'],
  atelier: ['etabli', 'etagere metallique'],
  bricolage: ['etabli'],
  outils: ['etabli', 'etagere metallique'],
  bicyclette: ['velo'],
  vtt: ['velo'],
  auto: ['voiture'],
  automobile: ['voiture'],
  cabanon: ['abri'],
  cabane: ['abri'],
  chaise: ['transat', 'bain de soleil'],
  chilienne: ['transat'],
  legumes: ['potager'],
  musculation: ['sport'],
  gym: ['sport'],
  fitness: ['sport'],
  niche: ['panier pour chien', 'arbre a chat'],
  griffoir: ['arbre a chat'],
  handicap: ['accessibilite'],
  pmr: ['accessibilite'],
  medical: ['medicalise', 'accessibilite'],
  hopital: ['medicalise'],
  /*
    LES FORMES VARIÉES, DITES COMME AU MAGASIN. Une télé se cherche en pouces :
    toute diagonale mène aux télévisions, où la taille se choisit.
  */
  ...Object.fromEntries(['32', '40', '43', '50', '55', '60', '65', '70', '75', '77', '83', '85', 'pouce', 'pouces'].map((p) => [p, ['television']])),
  son: ['barre de son'],
  enceinte: ['enceinte', 'barre de son'],
  hautparleur: ['enceinte', 'barre de son'],
  cafetiere: ['machine a cafe'],
  expresso: ['machine a cafe'],
  espresso: ['machine a cafe'],
  the: ['bouilloire'],
  toaster: ['grille-pain'],
  fruits: ['corbeille de fruits'],
  livre: ['pile de livres', 'bibliotheque'],
  livres: ['pile de livres', 'bibliotheque'],
  bouquet: ['vase de fleurs', 'pampas'],
  tulipes: ['vase de fleurs'],
  serviette: ['serviettes', 'porte-serviettes'],
  // Ce qui finit une pièce.
  chevet: ['table de chevet', 'tete de lit'],
  cloison: ['claustra', 'paravent'],
  separation: ['claustra', 'paravent'],
  separateur: ['claustra', 'paravent'],
  separer: ['claustra', 'paravent'],
  lattes: ['claustra', 'tete de lit'],
  tasseaux: ['claustra'],
  paroie: ['paroi de douche'],
  vitre: ['paroi de douche', 'vitrine'],
  derouleur: ['porte-papier'],
  toilette: ['wc', 'porte-papier'],
  descente: ['tapis de bain'],
  pliable: ['pliante'],
  pliant: ['pliante'],
  abattant: ['table pliante'],
  encoignure: ['etagere d’angle'],
  coin: ['d’angle', 'coin repas'],
  boite: ['boite de rangement'],
  carton: ['boite de rangement'],
  osier: ['panier'],
  couverture: ['plaid'],
  jete: ['plaid'],
  oreiller: ['coussins'],
  couverts: ['vaisselle'],
  assiette: ['vaisselle'],
  verre: ['vaisselle', 'vitre', 'verriere'],
  faience: ['credence'],
  carrelage: ['credence'],
  linge: ['serviettes', 'panier a linge'],
  bougie: ['bougies'],
  soundbar: ['barre de son'],
  galbe: ['arrondi'],
  courbe: ['arrondi'],
  panoramique: ['canape en u'],
  scandinave: ['pieds fins'],
  clip: ['banquette-lit'],
  chesterfield: ['capitonne'],
  rocking: ['bascule'],
  berceuse: ['bascule'],
  oeuf: ['fauteuil suspendu'],
  hamac: ['suspendu'],
  gamer: ['de jeu'],
  gaming: ['de jeu'],
  bistrot: ['ronde', 'pliante', 'metal'],
  ronde: ['ronde', 'pied cannele'],
  rotin: ['cannee', 'miroir soleil', 'panier'],
  mikado: ['croises'],
  industriel: ['metal', 'verriere', 'cremaillere'],
  tablette: ['etagere', 'tablettes'],
  equerre: ['equerres'],
  persan: ['orient'],
  kilim: ['orient', 'motif'],
  berbere: ['tapis'],
  couloir: ['couloir', 'entree'],
  voile: ['voilage'],
  jalousie: ['venitien'],
  japonais: ['enrouleur'],
  occultant: ['rideaux', 'store'],
  tringle: ['rideaux', 'rideau de douche'],
  poster: ['affiche'],
  photo: ['cadre a poser', 'cadres photo', 'mur de cadres'],
  toile: ['tableau', 'grande toile'],
  ficus: ['figuier', 'plante'],
  philodendron: ['monstera'],
  kentia: ['palmier'],
  succulente: ['cactus'],
  fleurs: ['vase de fleurs', 'pampas', 'vase', 'plante'],
  fleur: ['vase de fleurs', 'pampas', 'vase', 'plante'],
  arbre: ['arbre', 'olivier', 'figuier', 'palmier'],
};

/*
  « SALLE DE BAIN » SE DIT AUSSI — agent testeur MEUBLES : la famille
  s'appelle « Salle d'eau », et « salle de bain » ne trouvait rien.
*/
const EXPRESSIONS: [RegExp, string][] = [
  [/\bsalles? de bains?\b/g, 'salle d’eau'],
  // Mot à mot, « table de nuit » cherchait une nuit : ces noms-là se lisent d'un bloc.
  [/\btables? de (nuit|chevet)\b/g, 'table chevet'],
  [/\btables? de salle a manger\b/g, 'table manger'],
  [/\btables? de maquillage\b/g, 'coiffeuse'],
  [/\btables? a repasser\b/g, 'planche repasser'],
  [/\bchaises? de bureau\b/g, 'fauteuil bureau'],
  [/\bchaises? longues?\b/g, 'transat'],
  [/\blits? (2|deux) places?\b/g, 'lit double'],
  [/\blits? (1|une) places?\b/g, 'lit simple'],
  [/\blits? cabanes?\b/g, 'lit enfant'],
  [/\bcanapes?[ -]lits?\b/g, 'convertible'],
  [/\bsalons? de jardin\b/g, 'jardin'],
  [/\bplans? de travail\b/g, 'meuble bas'],
  [/\bballons? d['’ ]?eau chaude\b/g, 'chauffe-eau'],
  [/\bmeubles? (de|pour) (la )?(?=tv|tele)/g, 'meuble '],
  // Seul leur meuble s'écrit « TV » : il passait devant les télévisions.
  [/\b(ecrans? plats?|home[ -]cinema|tvs?|teles?|telev\w*)\b/g, 'television'],
  [/\bmange[ -]debout\b/g, 'table haute'],
  [/\bmeubles? sous[ -](vasque|lavabo)s?\b/g, 'meuble vasque'],
  [/\b(range|rangement a)[ -]chaussures?\b/g, 'meuble chaussures'],
  [/\b(porte|range|casier a|etagere a)[ -](bouteilles?|vins?)\b/g, 'cave vin'],
  [/\brepose[ -]pieds?\b/g, 'pouf'],
];

/** « chaises » trouve « Chaise », « tableaux » trouve « Tableau ». */
const singulier = (m: string) => (m.length > 3 && /[sx]$/.test(m) ? m.slice(0, -1) : m);

/** Les synonymes, au singulier : « fleur » et « fleurs » disent la même chose, et trouvent pareil. */
const AUTREMENT_DIT = new Map<string, string[]>();
for (const [mot, dits] of Object.entries(SYNONYMES)) {
  const cle = singulier(mot);
  AUTREMENT_DIT.set(cle, [...new Set([...(AUTREMENT_DIT.get(cle) ?? []), ...dits.map(sansAccent)])]);
}

/**
 * À UNE FAUTE PRÈS — peaufinage MEUBLES : « armore », « bibliotheqe »,
 * « refrigirateur » ne trouvaient rien. Un mot tapé de cinq lettres ou plus
 * se reconnaît au début d'un mot du catalogue à une lettre près (deux à
 * partir de neuf lettres) : une lettre oubliée, en trop, ou remplacée.
 */
function aUneFautePres(tape: string, mot: string): boolean {
  if (tape.length < 5) return false;
  const tolere = tape.length >= 9 ? 2 : 1;
  // On compare au début du mot du catalogue : « frigi » doit trouver « frigo… ».
  const debut = mot.slice(0, tape.length + tolere);
  const n = tape.length;
  const m = debut.length;
  let prec = Array.from({ length: m + 1 }, (_, j) => j);
  let mini = Infinity;
  for (let i = 1; i <= n; i++) {
    const cour = [i];
    for (let j = 1; j <= m; j++) {
      cour[j] = Math.min(prec[j] + 1, cour[j - 1] + 1, prec[j - 1] + (tape[i - 1] === debut[j - 1] ? 0 : 1));
    }
    prec = cour;
  }
  // Le mot tapé peut s'arrêter avant la fin du mot du catalogue (préfixe).
  for (let j = Math.max(0, n - tolere); j <= m; j++) mini = Math.min(mini, prec[j]);
  return mini <= tolere;
}

/**
 * MOT PAR MOT — revue « Théo » : « table manger » et « canape angle » ne
 * trouvaient rien, parce que la recherche voulait la suite exacte. Chaque
 * mot tapé doit se retrouver, dans n'importe quel ordre.
 */
/*
  AU PLURIEL, ET PAR PIÈCE — agent testeur MEUBLES : « chaises »,
  « canapés », « meubles hauts » ne trouvaient rien (la recherche voulait le
  mot exact, au singulier), ni « cuisine » ou « chambre » (le nom de la
  famille n'était pas lu). `famille` : le nom de la famille du catalogue.
*/
export function matchItem(item: CatalogItem, quete: string, famille = ''): boolean {
  return rangTrouve(item, motsDe(quete), famille) !== null;
}

/** Ce qu'on a tapé, mot par mot, au singulier. */
function motsDe(quete: string): string[] {
  let q = sansAccent(quete.trim());
  for (const [motif, dit] of EXPRESSIONS) q = q.replace(motif, dit);
  // Le « d » ou le « l » d'une élision ne cherche rien.
  return q.replace(/\b[dl]['’]/g, '').split(/[\s'’-]+/).filter(Boolean).map(singulier);
}

/** Un article, prêt à être cherché. Gardé : chaque lettre tapée relit tout le catalogue. */
interface Fiche { famille: string; texte: string; entiers: Set<string>; debuts: string[]; mots: string[] }
/** Ces catégories sont en anglais : « store » trouvait quarante rangements (« storage ») et deux plaques (« stove »). */
const MOT_DU_CODE = /^(storage|stove|sink|chair|bed|sofa|refrigerator|oven|dishwasher|washer|dryer|toilet|bathtub)$/;
const FICHES = new WeakMap<CatalogItem, Fiche>();
function ficheDe(item: CatalogItem, famille: string): Fiche {
  const gardee = FICHES.get(item);
  if (gardee?.famille === famille) return gardee;
  const nom = sansAccent(item.label);
  const texte = sansAccent(`${item.label} ${MOT_DU_CODE.test(item.category) ? '' : item.category} ${famille}`);
  const fiche = {
    famille,
    texte,
    // « Évier » est le mot entier ; « sous-évier » en est un autre.
    entiers: new Set(nom.split(/[\s'’(),]+/).filter(Boolean).map(singulier)),
    // « Meuble TV » se trouve aussi par « télévision », après elles.
    debuts: nom.replace(/\btv\b/, 'television').split(/[\s'’(),-]+/).filter(Boolean),
    mots: texte.split(/[\s'’-]+/).filter(Boolean),
  };
  FICHES.set(item, fiche);
  return fiche;
}

/**
 * LE MOT EXACT D'ABORD : « plante » montrait « Chaise pliante » avant les
 * plantes. 0 : un mot du nom ; 1 : le début d'un mot ; 2 : ailleurs, la
 * famille, un synonyme ; 3 : à une faute près. De plusieurs mots tapés, le
 * moins bien trouvé décide. `null` : rien.
 *
 * Entre deux rangs : « rideau » veut d'abord ceux de la fenêtre, le rideau de douche
 * ensuite (0,5), sauf si l'on tape « douche » ; « assiettes » la vaisselle (1,5), pas
 * le lave-vaisselle, dont elle n'est qu'un bout du nom.
 */
const VA_AVEC_UN_AUTRE = /^(rideauDouche|paroiDouche|tapisBain|teteLit)$/;
function rangTrouve(item: CatalogItem, mots: readonly string[], famille: string): number | null {
  const { texte, entiers, debuts, mots: tous } = ficheDe(item, famille);
  let pire = 0;
  for (const m of mots) {
    const rang = entiers.has(m)
      ? VA_AVEC_UN_AUTRE.test(item.key) && !mots.some((x) => x !== m && x.length > 2 && entiers.has(x)) ? 0.5 : 0
      : debuts.some((t) => t.startsWith(m))
        ? 1
        : texte.includes(m) || AUTREMENT_DIT.get(m)?.some((s) => texte.includes(s))
          ? !texte.includes(m) && AUTREMENT_DIT.get(m)?.some((s) => entiers.has(singulier(s))) ? 1.5 : 2
          // Un mot connu n'est pas une faute de frappe : « glace » n'est pas « place ».
          : !AUTREMENT_DIT.has(m) && tous.some((t) => aUneFautePres(m, t))
            ? 3
            : null;
    if (rang === null) return null;
    pire = Math.max(pire, rang);
  }
  return pire;
}

/**
 * Les familles trouvées, le mot exact d'abord : une même famille revient plus bas
 * avec ce qu'elle a de moins sûr. À rang égal, l'ordre du catalogue.
 */
export function rangerLaRecherche<F extends { name: string }>(
  resultats: readonly { famille: F; trouves: CatalogItem[] }[],
  quete: string,
): { famille: F; trouves: CatalogItem[] }[] {
  const mots = motsDe(quete);
  const classes = resultats.map(({ famille, trouves }) => ({
    famille,
    trouves: trouves.map((i) => ({ i, rang: rangTrouve(i, mots, famillesDuMeuble(i.key).join(' ')) })),
  }));
  const suite: { famille: F; trouves: CatalogItem[] }[] = [];
  for (const rang of [0, 0.5, 1, 1.5, 2, 3]) {
    for (const { famille, trouves } of classes) {
      const siens = trouves.filter((t) => t.rang === rang).map((t) => t.i);
      if (siens.length === 0) continue;
      const avant = suite[suite.length - 1];
      if (avant?.famille === famille) avant.trouves.push(...siens);
      else suite.push({ famille, trouves: siens });
    }
  }
  return suite;
}

/**
 * CE QU'IL FAUT MAINTENIR POUR LEVER UNE TUILE (ms).
 *
 * Trois cent vingt millisecondes : celui d'iOS pour un glisser-poser. Plus
 * court, on lève des tuiles en voulant défiler ; plus long, le geste paraît
 * ne pas répondre et on recommence.
 */
export const ATTENTE_LEVEE = 320;

/**
 * LE MEUBLE TEL QU'ON LE VERRA EN 3D — relevé du patron : « change
 * l'affichage des icônes des meubles lors du choix par ce que l'on voit
 * réellement dans le plan 3D ». Le même modèle que la maquette, de trois
 * quarts (`vignette3d`). En attendant qu'elle soit prête : le symbole du
 * plan, vu de dessus.
 */
export function FurnitureThumb({
  item,
  echelle = 1,
  regard,
  place,
  premiere = true,
}: {
  item: CatalogItem;
  echelle?: number;
  /** Dans le catalogue : elle attend son tour, et garde sa place vide tant qu'elle est loin. Seule, elle se fait tout de suite. */
  regard?: RegardDuCatalogue;
  place?: Place;
  /** Des toutes premières : son symbole n'attend pas. */
  premiere?: boolean;
}) {
  const W = 74 * echelle;
  const H = 52 * echelle;
  const finesse = Math.min(2, PixelRatio.get() || 1);
  const lw = Math.round(W * finesse);
  const lh = Math.round(H * finesse);
  // En thème sombre, ses noirs se détachent de la case : une image par thème.
  const sombre = estSombre(useTheme());
  const meuble = { key: item.key, category: item.category, w: item.w, d: item.d, h: item.h, ...(sombre ? { sombre } : {}) };
  const [montree, setImage] = React.useState<{ uri: string | null; sombre: boolean }>(() => ({ uri: vignetteEnCache(meuble, lw, lh), sombre }));
  const faite = montree.sombre === sombre ? montree.uri : null;
  React.useEffect(() => {
    if (faite) return;
    const fabriquer = () => vignetteDuMeuble(meuble, lw, lh);
    const montrer = () => setImage({ uri: fabriquer(), sombre });
    if (regard && place) return regard.attendre(place, fabriquer, montrer);
    const t = setTimeout(montrer, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.key, lw, lh, regard, place, sombre]);
  // Sa vignette prête, elle n'écoute plus : le défilement ne la redessine pas.
  const [proche, setProche] = React.useState(premiere || !regard);
  // Prête mais pas encore montrée, elle se montre dès qu'on s'en approche.
  const image = faite ?? (proche ? vignetteEnCache(meuble, lw, lh) : null);
  React.useEffect(() => {
    if (proche || image || !regard || !place) return;
    const voir = () => {
      if (regard.proche(place)) setProche(true);
    };
    voir();
    regard.attentifs.add(voir);
    return () => {
      regard.attentifs.delete(voir);
    };
  }, [proche, image, regard, place]);
  if (image) {
    return (
      <Image
        source={{ uri: image }}
        style={{ width: W, height: H }}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
        testID={`vignette-${item.key}`}
      />
    );
  }
  if (!proche) return <View style={{ width: W, height: H }} />;
  return <SymboleDuMeuble item={item} W={W} H={H} echelle={echelle} />;
}

/** Trois vignettes par rangée ; deux en grands caractères. */
const colonnesDuCatalogue = (_ecran: number, fontScale: number) => (fontScale > 1.1 ? 2 : 3);

/** La silhouette du meuble, vue de dessus : le symbole même du plan, d'un seul tracé. */
function SymboleDuMeuble({ item, W, H, echelle }: { item: CatalogItem; W: number; H: number; echelle: number }) {
  const c = useTheme();
  // Emprise mise à l'échelle de la vignette, marges comprises.
  const k = Math.min((W - 14 * echelle) / item.w, (H - 14 * echelle) / item.d);
  const w = item.w * k;
  const d = item.d * k;
  const symbole = symboleDuMeuble(item.category, w, d, meridienneDe({ modele: item.key }), item.key);
  const emprise = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([x, y]) => ({ x: (x * w) / 2, y: (y * d) / 2 }));
  const trace = [...(symbole.corps ? [emprise] : []), ...symbole.traits]
    .map((t) => t.map((q, i) => `${i ? 'L' : 'M'}${(W / 2 + q.x).toFixed(1)} ${(H / 2 + q.y).toFixed(1)}`).join(''))
    .join('');
  return (
    <Svg width={W} height={H}>
      <SvgPath d={trace} fill={c.blueSoft} stroke={c.blue} strokeWidth={1.1 * echelle} strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
}

/** Les tuiles montées d'un coup, avant que la suite n'arrive par paquets. */
const PREMIERES = 24;
/** La suite, par paquets : chaque paquet coûte une mise en page de la liste, il en faut peu. */
const PAQUET = 24;
/**
 * UNE TUILE QUI SE LAISSE PRENDRE.
 *
 * Elle s'empare du toucher dès l'appui — sans quoi le premier mouvement
 * partirait à la liste et on ne pourrait jamais lever un meuble — mais elle
 * la REND tant qu'elle n'est pas levée : le catalogue défile comme avant.
 */
const TuileMeuble = React.memo(function Tuile({
  item,
  famille,
  rang,
  rangs,
  premiere,
  regard,
  onPick,
  onLever,
  onSuivre,
  onFin,
}: {
  item: CatalogItem;
  /** Où elle est dans la liste : sa famille, sa rangée, et le nombre de rangées. */
  famille: string;
  rang: number;
  rangs: number;
  /** Des toutes premières : sa vignette n'attend pas. */
  premiere: boolean;
  regard: RegardDuCatalogue;
  onPick: (item: CatalogItem) => void;
  onLever: (item: CatalogItem, page: { x: number; y: number }) => void;
  onSuivre: (item: CatalogItem, page: { x: number; y: number }) => void;
  onFin: (item: CatalogItem, page: { x: number; y: number } | null) => void;
}) {
  const teinte = useTheme();
  const styles = getStyles(teinte);
  const { width: ecran, fontScale } = useWindowDimensions();
  const place = React.useMemo(() => ({ famille, rang, rangs }), [famille, rang, rangs]);
  const leve = React.useRef(false);
  const renonce = React.useRef(false);
  const minuteur = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const depart = React.useRef({ x: 0, y: 0 });
  const [enMain, setEnMain] = React.useState(false);
  // La tuile s'enfonce sous le doigt puis se soulève quand elle est prise :
  // c'est le seul retour qui dit « je l'ai » avant que la main ne bouge.
  const prise = React.useRef(new Animated.Value(0)).current;

  const eteindre = React.useCallback(() => {
    if (minuteur.current) clearTimeout(minuteur.current);
    minuteur.current = null;
    leve.current = false;
    renonce.current = false;
    setEnMain(false);
    Animated.timing(prise, {
      toValue: 0,
      duration: 120,
      useNativeDriver: true,
    }).start();
  }, [prise]);

  /*
    LES POSITIONS VIENNENT DE `nativeEvent`, PAS DE `gestureState`.

    Le geste se joue à l'ÉCHELLE DE LA PAGE : le meuble part d'une fenêtre
    et atterrit sur le plan qui est dessous. `gestureState` ne connaît que
    des déplacements ; `pageX/pageY` donnent le point, qui est la seule
    chose dont l'atterrissage ait besoin.
  */
  const pan = React.useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => !leve.current,
        onPanResponderGrant: (e) => {
          const { pageX, pageY } = e.nativeEvent;
          depart.current = { x: pageX, y: pageY };
          leve.current = false;
          renonce.current = false;
          if (!reduireLesAnimations()) Animated.timing(prise, {
            toValue: 0.5,
            duration: ATTENTE_LEVEE,
            useNativeDriver: true,
          }).start();
          minuteur.current = setTimeout(() => {
            if (renonce.current) return;
            leve.current = true;
            setEnMain(true);
            haptic('leger');
            if (!reduireLesAnimations()) Animated.spring(prise, {
              toValue: 1,
              friction: 6,
              tension: 120,
              useNativeDriver: true,
            }).start();
            onLever(item, depart.current);
          }, ATTENTE_LEVEE);
        },
        onPanResponderMove: (e) => {
          const { pageX, pageY } = e.nativeEvent;
          if (leve.current) {
            onSuivre(item, { x: pageX, y: pageY });
            return;
          }
          // Avant la levée, un vrai glissement appartient à la liste : on
          // renonce, et la tuile rendra la main à la première demande.
          if (
            !estUnTap(pageX - depart.current.x, pageY - depart.current.y)
          ) {
            renonce.current = true;
            if (minuteur.current) clearTimeout(minuteur.current);
            minuteur.current = null;
            Animated.timing(prise, {
              toValue: 0,
              duration: 100,
              useNativeDriver: true,
            }).start();
          }
        },
        onPanResponderRelease: (e) => {
          const { pageX, pageY } = e.nativeEvent;
          const etaitLeve = leve.current;
          eteindre();
          if (etaitLeve) {
            onFin(item, { x: pageX, y: pageY });
            return;
          }
          if (
            !renonce.current &&
            estUnTap(pageX - depart.current.x, pageY - depart.current.y)
          ) {
            onPick(item);
          }
        },
        onPanResponderTerminate: () => {
          const etaitLeve = leve.current;
          eteindre();
          if (etaitLeve) onFin(item, null);
        },
      }),
    // Les rappels sont stables à la vie de la fenêtre : un PanResponder
    // reconstruit en cours de geste perd le toucher qu'il tenait.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [item.key],
  );

  React.useEffect(
    () => () => {
      if (minuteur.current) clearTimeout(minuteur.current);
    },
    [],
  );

  return (
    <Animated.View
      // Sans `accessible`, VoiceOver lisait le nom sans pouvoir poser le meuble : la vignette est un geste, pas un bouton d'iOS.
      accessible
      onAccessibilityTap={() => onPick(item)}
      accessibilityRole="button"
      accessibilityLabel={`${item.label}, ${fr(item.w, 2)} sur ${fr(
        item.d,
        2,
      )} mètres`}
      accessibilityHint="Toucher pour poser au centre d'une pièce, maintenir pour glisser sur le plan"
      style={[
        styles.catCard,
        // Agrandis, « Bibliothèque » se cassait et « Meuble TV suspendu » se coupait :
        // deux vignettes larges par rangée. À taille normale, toujours trois.
        { width: largeurDeVignette(ecran, colonnesDuCatalogue(ecran, fontScale)) },
        enMain && styles.catCardEnMain,
        {
          transform: [
            {
              scale: prise.interpolate({
                inputRange: [0, 0.5, 1],
                outputRange: [1, 0.94, 1.1],
              }),
            },
          ],
        },
      ]}
      {...pan.panHandlers}>
      <FurnitureThumb item={item} regard={regard} place={place} premiere={premiere} />
      {/*
        LE NOM EN ENTIER — quatre noms sur dix étaient coupés : « Armoire
        2 por… » et « Armoire 3 por… » se confondaient. Deux lignes plutôt
        qu'un texte rétréci, qui deviendrait illisible sur les plus longs ;
        la rangée étire ses vignettes à la même hauteur.
      */}
      <Text style={styles.catName} numberOfLines={2} maxFontSizeMultiplier={1.3}>
        {item.label}
      </Text>
      <Text style={styles.catDims} maxFontSizeMultiplier={1.3}>
        {`${fr(item.w, 2)} × ${fr(item.d, 2)}\u00A0m`}
      </Text>
    </Animated.View>
  );
  // Ses gestes sont pris une fois pour toutes (voir `pan`) : seule sa place dans la liste la redessine.
}, (a, b) => a.item === b.item && a.famille === b.famille && a.rang === b.rang && a.rangs === b.rangs && a.premiere === b.premiere);

const SANS_PLAQUE_EN_TETE: readonly string[] = [];
const TITRE_AJOUT = 'Ajouter un meuble';

export function FurnitureSheet({
  visible,
  quete,
  onQuete,
  onClose,
  onPick,
  enMaquette = false,
  onGlisser,
  onLacher,
  poseValide = true,
  titre = TITRE_AJOUT,
  familleConseillee = null,
  plaqueEnTete = SANS_PLAQUE_EN_TETE,
  onIdees,
  onLampes,
}: {
  /**
   * LA FAMILLE DE LA PIÈCE CHOISIE — peaufinage MEUBLES : depuis la chambre,
   * le catalogue s'ouvre sur les meubles de chambre (« Tout » rend le reste).
   */
  familleConseillee?: string | null;
  /**
   * LES FAMILLES QUE LA PLAQUE DE CUISSON OUVRE — tranché par les superviseurs :
   * dans une cuisine où le scan n'en a pas vu, elle est la première à prendre.
   * Sans message, et rien ne se pose tout seul.
   */
  plaqueEnTete?: readonly string[];
  /** Le titre de la feuille : « Remplacer … par » quand on remplace un meuble. */
  titre?: string;
  /** Ouvre les idées : l'app meuble la pièce d'un coup. Absent quand on remplace un meuble. */
  onIdees?: () => void;
  /** Mener à la pose des lampes, quand la recherche en nomme une. Absent : on remplace un meuble. */
  onLampes?: (modeles: ModeleDeLuminaire[]) => void;
  visible: boolean;
  quete: string;
  onQuete: (q: string) => void;
  onClose: () => void;
  onPick: (item: CatalogItem) => void;
  /** Ouvert par-dessus la 3D : un meuble s'y touche, il ne se glisse pas. */
  enMaquette?: boolean;
  /** Le meuble est en main, à ce point de l'écran. */
  onGlisser?: (item: CatalogItem, page: { x: number; y: number }) => void;
  /** Le doigt s'est levé : ici, ou nulle part si le geste a été interrompu. */
  onLacher?: (item: CatalogItem, page: { x: number; y: number } | null) => void;
  /**
   * Le meuble en main tomberait-il quelque part ?
   *
   * L'écran seul le sait — il voit le plan ET le doigt. Le fantôme s'en
   * sert pour le DIRE AVANT le lâcher : un refus qui n'arrive qu'après coup
   * se vit comme une panne, et l'on recommence trois fois le même geste.
   */
  poseValide?: boolean;
}) {
  const teinte = useTheme();
  const styles = getStyles(teinte);
  const [enMain, setEnMain] = React.useState<CatalogItem | null>(null);
  const [doigt, setDoigt] = React.useState<{ x: number; y: number } | null>(
    null,
  );
  /*
    UNE FAMILLE À LA FOIS, SI L'ON VEUT — relevé du patron : « peaufine
    l'aspect ameublement ». Le catalogue a dépassé les quatre-vingt-dix
    articles ; une rangée de puces mène droit à la décoration ou au jardin
    sans faire défiler les cuisines. « Tout » rend la liste entière.
  */
  const recents = useDerniersMeubles((e) => e.cles);
  React.useEffect(() => {
    if (visible) void useDerniersMeubles.getState().charger();
  }, [visible]);
  /*
    LA RANGÉE DES DERNIERS CHOIX NE BOUGE PAS SOUS LE DOIGT : elle se fige à
    l'ouverture, et montre le nouveau choix la fois suivante.
  */
  const figes = React.useRef<{ ouverte: boolean; cles: string[] }>({ ouverte: false, cles: [] });
  if (!visible) figes.current.ouverte = false;
  else if (!figes.current.ouverte || figes.current.cles.length === 0) figes.current = { ouverte: true, cles: recents };
  const choisir = (item: CatalogItem) => {
    useDerniersMeubles.getState().retenir(item.key);
    onPick(item);
  };
  const rangee = React.useRef<ScrollView>(null);
  const [familleChoisie, setFamilleChoisie] = React.useState<string | null>(null);
  /*
    DÈS QU'ON TAPE, ON CHERCHE PARTOUT : la fenêtre rouvre sur la dernière
    famille, et après une lampe « vase » répondait « Rien dans Chambre ». Une
    puce touchée ensuite trie encore les résultats ; le mot effacé, on retrouve
    la famille qu'on feuilletait.
  */
  const avantDeChercher = React.useRef<string | null>(null);
  const chercher = (mot: string) => {
    if (mot.trim() && !quete.trim()) avantDeChercher.current = familleChoisie;
    if (mot.trim() !== quete.trim()) setFamilleChoisie(mot.trim() ? null : avantDeChercher.current);
    // « Tout » est la première puce : allumée hors de l'écran, elle ne dirait rien.
    if (mot.trim() && familleChoisie) rangee.current?.scrollTo?.({ x: 0, animated: false });
    onQuete(mot);
  };
  /*
    LE CLAVIER NE CACHE PLUS LES MEUBLES QU'ON CHERCHE — relevé du patron :
    « la zone de texte gêne l'affichage du listing meubles ». La fenêtre
    était centrée sur l'écran entier : on tapait « frig », le clavier
    montait et recouvrait la liste. Clavier ouvert, elle se cale en haut de
    l'écran et s'arrête au clavier ; la liste prend la place qui reste et
    défile dedans. La consigne et le lien du meuble sur mesure s'effacent le
    temps de la frappe : c'est de la place pour les résultats.
  */
  const clavier = useKeyboardInset();
  const marges = useSafeAreaInsets();
  const auClavier = clavier > 0;
  const hauteurEcran = Dimensions.get('window').height;
  /*
    LE MEUBLE SUR MESURE — correctif de l'audit. Quatre champs : un nom, et
    les trois cotes au centimètre, comme on les relève au mètre ruban. Le
    bouton ne pose que des cotes de meuble (de 5 cm à 6 m).
  */
  /** Le curseur est dans la recherche, et non dans « sur mesure ». */
  const [queteEnCours, setQueteEnCours] = React.useState(false);
  const [mesure, setMesure] = React.useState<{ ouvert: boolean; nom: string; l: string; p: string; h: string }>({
    ouvert: false,
    nom: '',
    l: '',
    p: '',
    h: '',
  });
  const enMetres = (v: string) => {
    const n = Number(v.replace(',', '.').trim());
    return isFinite(n) && n >= 5 && n <= 600 ? Math.round(n) / 100 : null;
  };
  const cotesSurMesure = {
    w: enMetres(mesure.l),
    d: enMetres(mesure.p),
    h: enMetres(mesure.h),
  };
  const champsDeCote = React.useRef<Partial<Record<'l' | 'p' | 'h', TextInput | null>>>({});
  const surMesurePret = cotesSurMesure.w !== null && cotesSurMesure.d !== null && cotesSurMesure.h !== null;
  const poserSurMesure = () => {
    /*
      IL MANQUE UNE COTE : le curseur y va. Le bouton restait éteint sans rien
      dire — deux cotes sur trois remplies, comme sur l'étiquette du magasin,
      et rien ne se passait (revue « novice »).
    */
    const manque = !cotesSurMesure.w ? 'l' : !cotesSurMesure.d ? 'p' : !cotesSurMesure.h ? 'h' : null;
    if (manque) {
      champsDeCote.current[manque]?.focus();
      return;
    }
    haptic('leger');
    const { forme, ...nature } = natureSurMesure(mesure.nom);
    onPick({
      key: cleSurMesure(forme),
      label: mesure.nom.trim() || 'Meuble sur mesure',
      ...nature,
      w: cotesSurMesure.w!,
      d: cotesSurMesure.d!,
      h: cotesSurMesure.h!,
    });
    setMesure({ ouvert: false, nom: '', l: '', p: '', h: '' });
  };
  /*
    LE CATALOGUE S'EFFACE, IL NE SE FERME PAS.

    Fermer la fenêtre romprait le toucher en cours — et le meuble tomberait
    au premier centimètre. On la rend seulement TRANSPARENTE : le plan, qui
    est dessous, réapparaît, et le doigt continue de tenir sa tuile.
  */
  const voile = React.useRef(new Animated.Value(1)).current;
  React.useEffect(() => {
    Animated.timing(voile, {
      toValue: enMain ? 0 : 1,
      duration: dureeDuMouvement(enMain ? 160 : 130),
      useNativeDriver: true,
    }).start();
  }, [enMain, voile]);

  // Une fenêtre qu'on rouvre ne garde pas un meuble en main de la fois d'avant.
  React.useEffect(() => {
    if (!visible) {
      setEnMain(null);
      setDoigt(null);
      setFamilleChoisie(null);
      setMesure((m) => ({ ...m, ouvert: false }));
    } else if (familleConseillee && !quete.trim()) {
      setFamilleChoisie(familleConseillee);
    }
    // Seulement à l'ouverture : la puce choisie ensuite reste celle de l'utilisateur.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const lever = (item: CatalogItem, page: { x: number; y: number }) => {
    /* Le clavier de la recherche couvre la moitié basse de l'écran : on ne
       tire pas un meuble sur un plan qu'il cache. */
    Keyboard.dismiss();
    setEnMain(item);
    setDoigt(page);
    onGlisser?.(item, page);
  };
  const suivre = (item: CatalogItem, page: { x: number; y: number }) => {
    setDoigt(page);
    onGlisser?.(item, page);
  };
  const finir = (
    item: CatalogItem,
    page: { x: number; y: number } | null,
  ) => {
    setEnMain(null);
    setDoigt(null);
    // Sans plan où lâcher (on remplace un meuble), la tuile levée se choisit.
    if (onLacher) {
      if (page) useDerniersMeubles.getState().retenir(item.key);
      onLacher(item, page);
    } else if (page) choisir(item);
  };

  /*
    UNE RECHERCHE SANS RÉSULTAT DIT QUOI FAIRE — tournée des testeurs :
    « vélo », « mon canapé », et la fenêtre se vidait sans un mot. Le meuble
    sur mesure répond justement à ce cas, mais son lien s'efface clavier
    ouvert, au moment même où l'on cherche : à zéro résultat la place est
    libre, il revient.

    ET « AUCUN MEUBLE » NE SE DIT QUE SI C'EST VRAI. Ouvert depuis la
    cuisine, le catalogue ne montre que la cuisine : y chercher un lit ne
    trouve rien ICI. On le dit ainsi, et l'on propose de lever la famille
    plutôt que d'envoyer dessiner un meuble qui existe deux puces plus loin.
  */
  /*
    LE LAVE-LINGE EST AUSSI À LA BUANDERIE : une famille choisie montre ce
    qu'elle emprunte aux autres ; « Tout » ne montre chaque article qu'une fois.
  */
  const resultats = React.useMemo(() => CATALOGUE.map((famille) => ({
    famille,
    trouves: (familleChoisie !== famille.name
      ? famille.items
      : quete.trim() || !plaqueEnTete.includes(famille.name)
        ? articlesDeLaFamille(famille)
        : [catalogItem('plaque')!, ...articlesDeLaFamille(famille).filter((i) => i.key !== 'plaque')]
    ).filter((i) => matchItem(i, quete, famillesDuMeuble(i.key).join(' '))),
  })).filter((r) => r.trouves.length > 0), [quete, familleChoisie, plaqueEnTete]);
  const enVue = resultats.filter((r) => !familleChoisie || r.famille.name === familleChoisie);
  const classes = React.useMemo(
    () => (quete.trim() ? rangerLaRecherche(resultats.filter((r) => !familleChoisie || r.famille.name === familleChoisie), quete) : []),
    [resultats, familleChoisie, quete],
  );
  /*
    LA FENÊTRE D'ABORD, LA SUITE JUSTE APRÈS : deux douzaines de tuiles, puis
    le reste par paquets entre deux images, pendant qu'on regarde les
    premières.
  */
  const { width: ecran, fontScale } = useWindowDimensions();
  const colonnes = Math.max(1, colonnesDuCatalogue(ecran, fontScale));
  /*
    CE QU'ON LIT, TITRE PAR TITRE : une rangée de derniers choix (sans recherche,
    et jamais devant la plaque que la cuisine attend), puis la famille choisie
    rayon par rayon, ou toutes les familles à la suite.
  */
  const derniers = quete.trim() || (familleChoisie && plaqueEnTete.includes(familleChoisie))
    ? []
    : figes.current.cles.map((k) => catalogItem(k)).filter((i): i is CatalogItem => !!i).slice(0, colonnes);
  const montres: { cle: string; titre: string; trouves: CatalogItem[] }[] = quete.trim()
    ? classes.map((r, i) => ({ cle: classes.findIndex((x) => x.famille === r.famille) === i ? r.famille.name : `${r.famille.name}/${i}`, titre: r.famille.name, trouves: r.trouves }))
    : [
    ...(derniers.length > 0 ? [{ cle: 'derniers', titre: 'Derniers choix', trouves: derniers }] : []),
    ...enVue.flatMap((r) =>
      familleChoisie
        ? [
            // La plaque que la cuisine ouverte attend reste la première, hors des rayons du séjour.
            ...(r.trouves[0].key === 'plaque' ? [{ cle: 'plaque', titre: 'Cuisine', trouves: r.trouves.slice(0, 1) }] : []),
            ...rayonsDe(r.famille.name, r.trouves[0].key === 'plaque' ? r.trouves.slice(1) : r.trouves).map((x) => ({ cle: `${r.famille.name}/${x.nom}`, titre: x.nom, trouves: x.articles })),
          ]
        : [{ cle: r.famille.name, titre: r.famille.name, trouves: r.trouves }],
    ),
  ];
  const regard = React.useRef(new RegardDuCatalogue()).current;
  const enTout = montres.reduce((n, r) => n + r.trouves.length, 0);
  /*
    UNE AUTRE LISTE REPART DES PREMIÈRES — banc du 01/01/2027 : la recherche effacée,
    les deux cent soixante-dix tuiles revenaient d'un bloc, 80 ms sous le doigt. Une
    recherche qu'on précise garde les siennes : elles sont déjà là.
  */
  const cherche = quete.trim();
  const [combien, setCombien] = React.useState(PREMIERES);
  const montree = React.useRef({ famille: familleChoisie, cherche });
  const autreListe = montree.current.famille !== familleChoisie || !cherche.startsWith(montree.current.cherche);
  montree.current = { famille: familleChoisie, cherche };
  if (autreListe && combien !== PREMIERES) setCombien(PREMIERES);
  React.useEffect(() => {
    if (!visible) {
      setCombien(PREMIERES);
      regard.enHaut();
      regard.cadres.clear();
      return;
    }
    if (combien >= enTout) return;
    let t: ReturnType<typeof setTimeout>;
    // La suite ne se monte pas pendant que la liste bouge, sauf si l'on arrive au bout.
    const monter = () => {
      if (regard.occupe()) t = setTimeout(monter, 80);
      else setCombien((n) => n + PAQUET);
    };
    t = setTimeout(monter, 24);
    return () => clearTimeout(t);
  }, [visible, combien, enTout, regard]);
  const debuts: number[] = [];
  montres.reduce((n, r) => {
    debuts.push(n);
    return n + r.trouves.length;
  }, 0);
  const liste = React.useRef<ScrollView>(null);
  // Une autre famille, une autre recherche : la liste repart d'en haut.
  React.useEffect(() => {
    regard.enHaut();
    liste.current?.scrollTo?.({ y: 0, animated: false });
  }, [familleChoisie, quete, regard]);
  /** On cherche une lampe : elles se posent par les idées d'éclairage, et le catalogue y mène. */
  const lampes = React.useMemo(() => (onLampes ? lampesCherchees(quete) : []), [onLampes, quete]);
  const nullePart = resultats.length === 0 && lampes.length === 0;
  const ailleurs = resultats.length > 0 && enVue.length === 0 && lampes.length === 0;
  // Le formulaire ouvert, l'issue est prise : sur un petit écran, clavier
  // sorti, la phrase repousserait le bouton « Poser » sous les touches.
  const dire = !(auClavier && mesure.ouvert);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}>
      {/*
        LE VOILE ET LA CARTE NE SONT PAS DES BOUTONS POUR VOICEOVER. Sur iOS un
        élément accessible cache tout ce qu'il contient : le catalogue entier se
        lisait d'un bloc, et aucun meuble ne pouvait se choisir. Le « Z » à deux
        doigts referme, comme les autres feuilles.
      */}
      <Pressable
        accessible={false}
        style={[
          styles.modalBackdrop,
          auClavier && { justifyContent: 'flex-start', paddingTop: marges.top + 8, paddingBottom: clavier + 8 },
        ]}
        onPress={onClose}>
        <Animated.View style={[styles.catVoile, { opacity: voile }]}>
          <Pressable
            accessible={false}
            accessibilityViewIsModal
            onAccessibilityEscape={onClose}
            style={[
              styles.modalCard,
              { paddingBottom: 0 },
              /*
                BORNÉE MÊME SANS CLAVIER — « Meuble sur mesure » ouvert sur un
                petit iPhone, la fenêtre, centrée, dépassait des deux bouts : le
                titre et la croix étaient hors de l'écran. La liste cède la place.
              */
              { maxHeight: auClavier ? hauteurEcran - clavier - marges.top - 16 : hauteurEcran - 2 * Math.max(marges.top, 28) },
            ]}
            onPress={() => {}}>
            <CroixFermer coin style={styles.croixDeCarte} onFermer={onClose} />
            <Text accessibilityRole="header" style={[styles.modalTitle, styles.titreSousCroix, { flexShrink: 0 }]} numberOfLines={2} maxFontSizeMultiplier={1.3}>
              {titre}
            </Text>
            {!auClavier && (
              <Text style={styles.catAide} maxFontSizeMultiplier={1.3}>
                {titre !== TITRE_AJOUT && !onGlisser
                  ? 'Le nouveau meuble prend la même place.'
                  : enMaquette
                  ? 'Touchez celui que vous voulez poser.'
                  : 'Touchez-le, ou glissez-le sur le plan.'}
              </Text>
            )}
            {onIdees && !auClavier && !quete.trim() && !mesure.ouvert ? (
              <Presse
                accessibilityRole="button"
                accessibilityLabel="Des idées pour toute la pièce"
                style={[surMesure.idees, { backgroundColor: teinte.blueSoft }]}
                onPress={() => {
                  haptic('leger');
                  onIdees();
                }}>
                <SigneDesMeubles taille={28} couleur={teinte.bleuTexte} />
                <Text style={[surMesure.ideesMot, { color: teinte.bleuTexte }]} maxFontSizeMultiplier={1.3}>{sansMotSeul('Des idées pour toute la pièce')}</Text>
              </Presse>
            ) : null}
            {/* « Sur mesure » se remplit au clavier : la recherche lui cède sa place. */}
            {!(auClavier && mesure.ouvert && !queteEnCours) && (
              // Clavier sorti, le conseil s'en va : le champ garde son air sous la croix.
              <View style={[styles.catSearch, styles.catLoupe, auClavier && { marginTop: 18 }]}>
                <IconeAccueil quoi="chercher" couleur={teinte.inkSoft} taille={20} />
                <TextInput
                  style={styles.catSaisie}
                  maxFontSizeMultiplier={PLAFOND_BARRE}
                  onFocus={() => setQueteEnCours(true)}
                  onBlur={() => setQueteEnCours(false)}
                  value={quete}
                  onChangeText={chercher}
                  accessibilityLabel="Rechercher un meuble"
                  placeholder="Rechercher un meuble…"
                  placeholderTextColor={teinte.inkFaint}
                  autoCorrect={false}
                  clearButtonMode="while-editing"
                />
              </View>
            )}
            {dire && nullePart && (
              <Text style={[vide.texte, vide.seul, { color: teinte.inkFaint }]}>Aucun meuble à ce nom.</Text>
            )}
            {dire && ailleurs && (
              <View style={vide.ligne}>
                <Text style={[vide.texte, { color: teinte.inkFaint }]}>{`Rien dans ${familleChoisie}.`}</Text>
                <Presse
                  accessibilityRole="button"
                  accessibilityLabel="Chercher partout"
                  hitSlop={8}
                  style={surMesure.ouvrir}
                  onPress={() => {
                    haptic('leger');
                    setFamilleChoisie(null);
                  }}>
                  <Text style={[surMesure.ouvrirTexte, { color: teinte.bleuTexte }]}>Chercher partout</Text>
                </Presse>
              </View>
            )}
            {(!auClavier || mesure.ouvert || nullePart) && (
            <Presse
              accessibilityRole="button"
              accessibilityLabel="Meuble sur mesure"
              accessibilityState={{ expanded: mesure.ouvert }}
              style={surMesure.ouvrir}
              onPress={() => {
                haptic('leger');
                // Le nom qu'on vient de chercher en vain est celui du meuble : on ne le retape pas.
                setMesure((m) => ({ ...m, ouvert: !m.ouvert, nom: nullePart && !m.ouvert ? quete.trim() : m.nom }));
              }}>
              <Text style={[surMesure.ouvrirTexte, { color: teinte.bleuTexte }]}>
                {mesure.ouvert ? 'Fermer le meuble sur mesure' : '+ Meuble sur mesure, à vos dimensions'}
              </Text>
            </Presse>
            )}
            {mesure.ouvert && (
              <View style={[surMesure.cadre, { backgroundColor: teinte.surfaceSunken }]}>
                <TextInput
                  accessibilityLabel="Nom du meuble"
                  maxFontSizeMultiplier={PLAFOND_BARRE}
                  style={[styles.catSearch, surMesure.nom]}
                  value={mesure.nom}
                  onChangeText={(nom) => setMesure((m) => ({ ...m, nom }))}
                  placeholder="Nom (ex. : bibliothèque)"
                  placeholderTextColor={teinte.inkFaint}
                />
                <View style={surMesure.cotes}>
                  {(
                    [
                      ['l', 'Largeur (cm)', 'Larg.'],
                      ['p', 'Profondeur (cm)', 'Prof.'],
                      ['h', 'Hauteur (cm)', 'Haut.'],
                    ] as const
                  ).map(([cle, nom, court]) => (
                    <TextInput
                      key={cle}
                      ref={(champ) => {
                        champsDeCote.current[cle] = champ;
                      }}
                      accessibilityLabel={nom}
                      // Trois champs par rangée : grossi, « Larg. cm » perdait son unité.
                      maxFontSizeMultiplier={1}
                      style={[styles.catSearch, surMesure.cote]}
                      value={mesure[cle]}
                      onChangeText={(v) => setMesure((m) => ({ ...m, [cle]: v }))}
                      placeholder={`${court} cm`}
                      placeholderTextColor={teinte.inkFaint}
                      keyboardType="number-pad"
                    />
                  ))}
                </View>
                <Presse
                  accessibilityRole="button"
                  accessibilityLabel="Poser le meuble sur mesure"
                  style={[surMesure.poser, { backgroundColor: surMesurePret ? teinte.blue : teinte.line }]}
                  onPress={poserSurMesure}>
                  <Text style={[surMesure.poserTexte, !surMesurePret && { color: teinte.inkSoft }]}>Poser</Text>
                </Presse>
              </View>
            )}
            {dire && (
            <ScrollView
              ref={rangee}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              // Un défilement rétrécit d'office : dans la fenêtre bornée, la rangée
              // s'écrasait avant la liste, jusqu'à un liseré sans mot. Elle garde sa
              // hauteur, ou s'en va tout entière quand « Poser » a besoin de la place.
              style={[familles.rangee, { flexShrink: 0 }]}
              contentContainerStyle={familles.contenu}>
              {[null, ...CATALOGUE.map((f) => f.name)].map((nom) => {
                const choisie = familleChoisie === nom;
                return (
                  <Presse
                    unstable_pressDelay={DELAI_EN_LISTE}
                    key={nom ?? 'tout'}
                    accessibilityRole="button"
                    accessibilityLabel={`Famille ${nom ?? 'Tout'}`}
                    accessibilityState={{ selected: choisie }}
                    onLayout={(e) => {
                      // À l'ouverture, la famille choisie d'office se montre :
                      // « Salle d'eau » restait hors de l'écran, à droite.
                      if (nom && nom === familleConseillee && !quete.trim()) {
                        rangee.current?.scrollTo?.({ x: Math.max(0, e.nativeEvent.layout.x - 60), animated: false });
                      }
                    }}
                    style={[
                      familles.puce,
                      { backgroundColor: choisie ? teinte.blue : teinte.surfaceSunken },
                    ]}
                    onPress={() => {
                      haptic('leger');
                      setFamilleChoisie(nom);
                    }}>
                    <Text maxFontSizeMultiplier={PLAFOND_BARRE} style={[familles.texte, choisie ? familles.texteChoisi : { color: teinte.ink }]}>
                      {nom ?? 'Tout'}
                    </Text>
                  </Presse>
                );
              })}
            </ScrollView>
            )}
            <ScrollView
              style={[styles.catScroll, { flexShrink: 1 }]}
              // La marge du bas défile avec la liste : rien ne s'arrête net avant le bord.
              contentContainerStyle={{ paddingBottom: 20 }}
              keyboardShouldPersistTaps="handled"
              ref={liste}
              onContentSizeChange={(_, h) => {
                regard.contenu = h;
              }}
              scrollEventThrottle={32}
              onScrollBeginDrag={() => regard.tient(true)}
              onScrollEndDrag={() => regard.tient(false)}
              onLayout={(e) => {
                regard.hauteur = e.nativeEvent.layout.height;
                regard.previent();
              }}
              onScroll={(e) => {
                regard.glisse(e.nativeEvent.contentOffset.y);
              }}>
              {lampes.length > 0 ? (
                <Presse
                  accessibilityRole="button"
                  accessibilityLabel={`Choisir une lampe : ${titreDesLampes(lampes)}`}
                  style={[lampe.carte, { backgroundColor: teinte.blueSoft }]}
                  onPress={() => {
                    haptic('leger');
                    Keyboard.dismiss();
                    onLampes!(lampes);
                  }}>
                  <View style={lampe.rang}>
                    {quelquesLampes(lampes, ecran < 390 ? 3 : 4).map((l) => (
                      <View key={l.id} style={[lampe.case, { backgroundColor: teinte.surfaceSunken }]}>
                        <VignetteLuminaire luminaire={luminaireDe({ modele: l.id, ...(l.long ? { taille: l.taille.min } : {}) }, l.points[0], { hauteur: 2.5 })} largeur={LAMPE} hauteur={LAMPE} devant />
                      </View>
                    ))}
                  </View>
                  <Text style={[lampe.nom, { color: teinte.ink }]} maxFontSizeMultiplier={1.3}>{sansMotSeul(titreDesLampes(lampes))}</Text>
                  <Text style={[surMesure.ideesMot, { color: teinte.bleuTexte }]} maxFontSizeMultiplier={1.3}>Choisir une lampe</Text>
                </Presse>
              ) : null}
              {montres.map(({ cle, titre: nom, trouves }, f) => debuts[f] < combien && (
                <View
                  key={cle}
                  onLayout={(e) => {
                    const { y, height } = e.nativeEvent.layout;
                    regard.cadres.set(cle, { y, h: height });
                    regard.previent();
                  }}>
                  <Text style={styles.elecFamily}>{nom}</Text>
                  <View style={styles.catGrid}>
                    {trouves.slice(0, combien - debuts[f]).map((item, k, la) => (
                      <TuileMeuble
                        key={item.key}
                        item={item}
                        famille={cle}
                        rang={Math.floor(k / colonnes)}
                        rangs={Math.ceil(la.length / colonnes)}
                        premiere={debuts[f] + k < PREMIERES / 2}
                        regard={regard}
                        onPick={choisir}
                        onLever={lever}
                        onSuivre={suivre}
                        onFin={finir}
                      />
                    ))}
                  </View>
                </View>
              ))}
            </ScrollView>
          </Pressable>
        </Animated.View>
      </Pressable>
      {/*
        LE MEUBLE EN MAIN — sous le doigt, jamais dessous au sens propre : il
        est décalé vers le haut, sinon le pouce cache exactement ce qu'on
        cherche à placer.
      */}
      {enMain && doigt ? (
        <View style={styles.catFantomeCadre} pointerEvents="none">
          <View
            style={[
              styles.catFantome,
              !poseValide && styles.catFantomeRefus,
              // Par le bas : un nom sur deux lignes monte, il ne passe pas sous le doigt.
              { left: doigt.x - 55, bottom: hauteurEcran - doigt.y - 14 },
            ]}>
            <FurnitureThumb item={enMain} echelle={1.5} />
            <Text style={styles.catFantomeNom} numberOfLines={2} maxFontSizeMultiplier={1.3}>
              {poseValide ? enMain.label : 'Pas ici'}
            </Text>
          </View>
        </View>
      ) : null}
    </Modal>
  );
}

/** La rangée des familles, sous la recherche. */
const surMesure = StyleSheet.create({
  ouvrir: { paddingVertical: 8 },
  ouvrirTexte: { fontSize: 14, fontWeight: '600' },
  idees: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, marginTop: 10 },
  ideesMot: { flexShrink: 1, fontSize: 15, fontWeight: '700' },
  cadre: { borderRadius: 14, padding: 10, gap: 8, marginBottom: 6 },
  // La marge de la barre de recherche poussait « Poser » sous le clavier.
  nom: { paddingVertical: 8, marginTop: 0, marginBottom: 0 },
  cotes: { flexDirection: 'row', gap: 6 },
  cote: { flex: 1, paddingVertical: 8, paddingHorizontal: 8, marginTop: 0, marginBottom: 0 },
  poser: { height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  poserTexte: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
});

/** Le côté d'une lampe montrée par la recherche. */
const LAMPE = 54;
const lampe = StyleSheet.create({
  carte: { borderRadius: 14, padding: 12, gap: 4, marginTop: 8 },
  rang: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  case: { borderRadius: 10, padding: 4 },
  nom: { fontSize: 15, fontWeight: '700' },
});

/** La recherche sans résultat : le ton de « Aucun plan ne porte ce nom. », à l'accueil. */
const vide = StyleSheet.create({
  ligne: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10 },
  texte: { fontSize: 14 },
  seul: { marginTop: 6 },
});

const familles = StyleSheet.create({
  // Jusqu'aux bords de la fenêtre : la pastille coupée dit qu'il y en a d'autres.
  rangee: { flexGrow: 0, marginTop: 8, marginBottom: 2, marginHorizontal: -20 },
  contenu: { gap: 7, paddingHorizontal: 20 },
  puce: { paddingHorizontal: 10, minHeight: 30, paddingVertical: 4, borderRadius: 15, justifyContent: 'center' },
  texte: { fontSize: 13, fontWeight: '600' },
  texteChoisi: { color: '#FFFFFF' },
});
