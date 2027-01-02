/**
 * LES IDÉES DE MEUBLES — le second étage, au-dessus de `poseMeubles`.
 *
 * `poseMeubles` sait OÙ va un meuble. Ici on décide QUOI mettre, et COMMENT
 * vivre la pièce : recevoir à table, regarder un film, travailler, dormir à deux.
 *
 *   1. DES PROGRAMMES, un par façon de vivre. Une liste d'étapes, le meuble qui
 *      commande d'abord ; chaque étape dit ce qu'elle aimerait, puis plus petit.
 *   2. ON ESSAIE, de la place du meuble qui commande à la dernière plante, et à
 *      plusieurs endroits. Ce qui ne tient pas ne se pose pas ; un programme à
 *      qui il manque l'essentiel n'est pas proposé.
 *   3. ON CHOISIT des idées DIFFÉRENTES : pas le même salon poussé d'un mètre.
 *
 * CE QUI EST DÉJÀ LÀ COMPTE : un canapé posé tient le rôle du canapé, et l'idée
 * complète autour. Sans hasard : la même pièce rend les mêmes idées.
 */
import { pointInPolygon } from './appearance';
import { catalogItem } from './catalogue';
import type { Pt } from './floorplan';
import { aContreJour, articleDe, juger, places, poseDe, tient, type Article, type MeublePose, type PieceAMeubler } from './poseMeubles';

export type UsageDeMeubles = 'sejour' | 'cuisine' | 'chambre' | 'enfant' | 'bureau' | 'sdb' | 'wc' | 'entree' | 'dressing' | 'buanderie' | 'rangement' | 'garage' | 'exterieur' | 'libre';

export interface PieceAVivre extends PieceAMeubler {
  usage: UsageDeMeubles;
  hauteur: number;
  /** La cuisine se fait dans cette pièce : séjour ouvert, studio. */
  cuisineOuverte?: boolean;
  /** Un séjour, et pas de cuisine au logement : quelques idées en ont une, qui le disent. */
  cuisineAussi?: boolean;
  /** Personne n'a de chambre ailleurs : il faut un lit ici. */
  dormirIci?: boolean;
  /** Un WC existe déjà dans une autre pièce. */
  wcAilleurs?: boolean;
  /** Le lave-linge a sa place ailleurs. */
  lingeAilleurs?: boolean;
  /** Passe-t-il par les portes jusqu'ici ? Absent : on n'en sait rien, tout passe. */
  passe?: (a: Article) => boolean;
}

/** `attributes` : ce que la 3D doit savoir de plus, le côté d'un canapé d'angle. */
export type MeubleDIdee = MeublePose & { cle: string; attributes?: string[] };
export interface IdeeDeMeubles {
  id: string;
  nom: string;
  /** Ce qui la distingue, en deux ou trois mots. Vide : le nom suffit. */
  detail: string;
  poses: MeubleDIdee[];
  note: number;
}

// ------------------------------------------------------------ les rôles

type Role =
  | 'canape' | 'basse' | 'meubleTv' | 'tele' | 'fauteuil' | 'table' | 'siege' | 'buffet' | 'livres' | 'tapis' | 'lampe' | 'plante' | 'toile'
  | 'lit' | 'litEnfant' | 'chevet' | 'armoire' | 'commode' | 'coiffeuse' | 'boutDeLit' | 'bureau' | 'siegeBureau' | 'ecran' | 'caisson' | 'jouets'
  | 'cuisine' | 'ilot' | 'tabouret' | 'bain' | 'douche' | 'vasque' | 'miroir' | 'wc' | 'linge' | 'seche-linge' | 'piano' | 'colonne' | 'seche' | 'lavemains'
  | 'console' | 'chaussures' | 'bancEntree' | 'etagere' | 'voiture' | 'etabli' | 'velo' | 'etendoir' | 'bac' | 'sport' | 'jeu'
  | 'canapeDehors' | 'transat' | 'parasol' | 'jardiniere' | 'barbecue';

/** Ce que chaque meuble du catalogue vient faire. L'ordre compte : le premier qui convient. */
const ROLES: [RegExp, Role][] = [
  [/^canapeJardin/, 'canapeDehors'], [/^(canape|convertible|meridienne|banquetteLit)/, 'canape'], [/^(tableBasse|tablesGigognes|boutCanape|pouf)/, 'basse'],
  [/^meubleTv/, 'meubleTv'], [/^tv(Pied|Bras|Cadre)?$/, 'tele'], [/^fauteuil(Bureau|Jeu)$/, 'siegeBureau'], [/^fauteuil(Relax|Scandinave|Cannele|Coque|Oreilles|Bascule|Suspendu)?$/, 'fauteuil'],
  [/^chaise(Jardin|Coque|Cannee|Houssee|Barreaux|Luge|Metal|Pliante)?$|^banquette|^bancTable/, 'siege'], [/^table(Repas|Pliante|Ronde|Ovale|Extensible|Haute|Jardin|Treteaux|Croisee|Metal|Cannelee|Marbre)/, 'table'],
  [/^(buffet|vitrine)/, 'buffet'], [/^(biblio|casiers)/, 'livres'], [/^tapis/, 'tapis'], [/^lampadaire/, 'lampe'], [/^(plante|grandVase|monstera|palmier|olivier|ficusLyre|sansevieria|cactus|bouquetSec)/, 'plante'],
  [/^(grandeToile|triptyque|tableau|affiche|cadres|murDeCadres)/, 'toile'], [/^lit(Enfant|Bebe|Superpose|Gigogne|Mezzanine)/, 'litEnfant'], [/^lit/, 'lit'],
  [/^chevet/, 'chevet'], [/^(armoire(2p|Coulissante)?|dressing|vestiaire)$/, 'armoire'], [/^(commode|tableLanger)/, 'commode'], [/^coiffeuse/, 'coiffeuse'], [/^bancLit/, 'boutDeLit'],
  [/^(bureau|secretaire)/, 'bureau'], [/^ecran/, 'ecran'], [/^caisson$/, 'caisson'], [/^coffreJouets/, 'jouets'], [/^armoireBureau/, 'livres'],
  [/^ilot/, 'ilot'], [/^tabouret/, 'tabouret'], [/^(meuble(Bas|Angle|Haut)|evier|plaque|fourBas|colonne(Cuisine|Four)|frigo|hotte)/, 'cuisine'],
  [/^baignoire/, 'bain'], [/^douche/, 'douche'], [/^(lavabo|meubleVasque|doubleVasque)/, 'vasque'], [/^miroir/, 'miroir'], [/^wc/, 'wc'], [/^laveMains/, 'lavemains'],
  [/^(ll|colonneLinge)$/, 'linge'], [/^sl$/, 'seche-linge'], [/^piano/, 'piano'], [/^(colonneSdb|etagereSdb|meubleWc)/, 'colonne'], [/^secheServiettes/, 'seche'],
  [/^console/, 'console'], [/^(meubleChaussures|portemanteau|pateres)/, 'chaussures'], [/^bancEntree/, 'bancEntree'], [/^etagereMetal/, 'etagere'],
  [/^voiture/, 'voiture'], [/^etabli/, 'etabli'], [/^velo$/, 'velo'], [/^etendoir/, 'etendoir'], [/^bacLaver/, 'bac'], [/^(courseMaison|veloAppart)/, 'sport'], [/^(babyfoot|billard)/, 'jeu'],
  [/^(transat|bainSoleil)/, 'transat'], [/^parasol/, 'parasol'], [/^(jardiniere|potager)/, 'jardiniere'], [/^barbecue/, 'barbecue'],
];

/** Le rôle d'un meuble, du catalogue ou du relevé. */
export function roleDe(m: MeublePose): Role | null {
  if (m.cle) return ROLES.find(([r]) => r.test(m.cle!))?.[1] ?? null;
  const [L, h] = [Math.max(m.width, m.depth), m.haut - m.bas];
  switch (m.category) {
    case 'sofa': return 'canape';
    case 'bed': return Math.min(m.width, m.depth) < 1.1 ? 'litEnfant' : 'lit';
    case 'chair': return 'siege';
    case 'table': return h < 0.6 ? 'basse' : 'table';
    case 'television': return 'tele';
    case 'toilet': return 'wc';
    case 'bathtub': return h > 1.2 ? 'douche' : 'bain';
    case 'washer': case 'dryer': return 'linge';
    case 'stove': case 'oven': case 'refrigerator': case 'dishwasher': return 'cuisine';
    case 'sink': return m.depth >= 0.55 ? 'cuisine' : 'vasque';
    case 'storage': return h > 1.7 ? 'armoire' : h > 1.1 ? 'livres' : h < 0.6 && L > 1 ? 'meubleTv' : L > 1.2 ? 'buffet' : 'commode';
    default: return null;
  }
}

// ------------------------------------------------------------ les programmes

interface Etape {
  role: Role;
  /** Du plus voulu au plus modeste. */
  choix: string[];
  /** Combien il en faut dans la pièce, ceux qui y sont compris. */
  n?: number;
  /** Combien suffisent ; absent : l'étape peut manquer. */
  min?: number;
  /** Ce qu'elle apporte à l'idée. */
  vaut?: number;
  /** À partir de cette surface (m²) : ce qui habille une grande pièce encombre une petite. */
  de?: number;
  /** Les sièges qui viennent AVEC la table, tous ensemble, du plus au moins. */
  sieges?: { cle: string; n: number[] };
}
interface Programme {
  famille: string;
  nom: string;
  etapes: Etape[];
  /** Ce qu'on dit sous le nom, s'il est là. */
  dit?: Role[];
  /** Le goût : plus c'est haut, plus tôt on le propose. */
  gout?: number;
  /** Sous cette surface (m²), ou au-dessus, il n'a pas de sens. */
  de?: number;
  a?: number;
  /** La cuisine qu'il préfère : sur un mur, sur deux, ou sur un autre mur. */
  cuisine?: number;
  /** Son nom promet CE meuble-là : un autre, déjà posé dans ce rôle, et l'idée n'est plus vraie. */
  promet?: true;
  /** N'a de sens que si la cuisine reste à faire. */
  neuve?: true;
}

const un = (role: Role, choix: string | string[], o: Partial<Etape> = {}): Etape => ({ role, choix: Array.isArray(choix) ? choix : [choix], ...o });
const il_faut = (role: Role, choix: string | string[], o: Partial<Etape> = {}): Etape => un(role, choix, { min: o.n ?? 1, vaut: 3, ...o });

const AUTOUR_DU_CANAPE: Etape[] = [un('basse', ['tableBasse', 'boutCanape', 'pouf'], { vaut: 1.2 }), un('meubleTv', ['meubleTv', 'meubleTvSuspendu'], { vaut: 2 }), un('tele', 'tv'), un('tapis', ['tapis', 'tapisRond'])];
const FINIR: Etape[] = [un('livres', ['casiers4', 'biblio'], { de: 26 }), un('piano', 'piano', { de: 36 }), un('commode', 'commodeLarge', { de: 32 }), un('fauteuil', 'fauteuil', { n: 2, de: 30 }), un('toile', ['grandeToile', 'tableauMural']), un('lampe', 'lampadaire'), un('plante', ['planteHaute', 'plante'])];
const CANAPES = ['canape4', 'canape3', 'canape2', 'meridienne'];
/** Une table et ses chaises se posent d'un bloc : face à face, jamais trois d'un côté. */
const aTable = (choix: string | string[], n: number[], o: Partial<Etape> = {}): Etape => il_faut('table', choix, { sieges: { cle: 'chaise', n }, ...o });
const siPlace = (choix: string | string[], n: number[], vaut = 2): Etape => un('table', choix, { sieges: { cle: 'chaise', n }, vaut });

const SEJOUR: Programme[] = [
  { famille: 'salon', nom: 'Coin canapé', gout: 1, a: 24, dit: ['fauteuil', 'livres'], etapes: [il_faut('canape', CANAPES.slice(1)), ...AUTOUR_DU_CANAPE, un('fauteuil', 'fauteuil'), un('livres', ['casiers4', 'biblio', 'casiers2']), ...FINIR] },
  { famille: 'repas-salon', nom: 'Repas et séjour', gout: 2, de: 15, dit: ['siege', 'fauteuil'], etapes: [il_faut('canape', CANAPES.slice(1)), AUTOUR_DU_CANAPE[0], aTable(['tableRepas', 'tableRonde'], [4]), ...AUTOUR_DU_CANAPE, un('fauteuil', 'fauteuil'), un('buffet', ['buffet', 'vitrine']), ...FINIR] },
  { famille: 'tablee', promet: true, nom: 'Grande tablée', gout: 1.6, de: 17, dit: ['siege', 'canape'], etapes: [aTable(['tableExtensible', 'tableOvale'], [8, 6]), un('canape', ['canape2', 'meridienne', 'canape3'], { vaut: 2.5 }), un('buffet', ['buffet', 'vitrine']), ...AUTOUR_DU_CANAPE, ...FINIR] },
  { famille: 'angle', promet: true, nom: 'Canapé d’angle', gout: 1.5, de: 14, dit: ['siege', 'livres'], etapes: [il_faut('canape', 'canapeAngle'), ...AUTOUR_DU_CANAPE, siPlace(['tableRonde', 'tableRepas'], [4, 2], 2), un('livres', ['biblio', 'casiers2']), ...FINIR] },
  { famille: 'face', nom: 'Canapé et deux fauteuils', gout: 1.2, de: 15, dit: ['siege'], etapes: [il_faut('canape', CANAPES.slice(1)), il_faut('fauteuil', 'fauteuil', { n: 2 }), ...AUTOUR_DU_CANAPE, siPlace(['tableRonde', 'tableRepas'], [4, 2], 2), ...FINIR] },
  { famille: 'lecture', nom: 'Coin lecture', gout: 0.9, dit: ['canape', 'siege'], etapes: [il_faut('livres', ['casiers4', 'biblio']), il_faut('fauteuil', 'fauteuilRelax', { n: 1 }), un('livres', 'biblio', { n: 2 }), un('lampe', 'lampadaire', { vaut: 1.5 }), un('canape', ['canape3', 'canape2'], { vaut: 2 }), un('basse', ['tableBasse', 'boutCanape']), siPlace(['tableRonde'], [4, 2], 1.5), un('tapis', ['tapis', 'tapisRond']), un('plante', ['planteHaute', 'plante'])] },
  { famille: 'travail', nom: 'Séjour et bureau', gout: 1, de: 13, dit: ['canape', 'siege'], etapes: [il_faut('canape', ['canape3', 'canape2']), il_faut('bureau', ['bureau160', 'bureau']), il_faut('siegeBureau', 'fauteuilBureau'), un('ecran', 'ecran'), ...AUTOUR_DU_CANAPE, siPlace(['tableRonde'], [4, 2], 1.5), un('livres', ['biblio', 'casiers2']), ...FINIR] },
  { famille: 'repas', nom: 'Salle à manger', gout: 0.5, a: 22, dit: ['siege'], etapes: [aTable(['tableOvale', 'tableRepas', 'tableRonde'], [6, 4]), il_faut('buffet', ['buffet', 'vitrine']), un('buffet', 'vitrine', { n: 2 }), un('toile', ['triptyque', 'tableauMural']), un('plante', ['planteHaute', 'plante'])] },
];

const STUDIO: Programme[] = [
  { famille: 'convertible', promet: true, nom: 'Canapé-lit', gout: 2, dit: ['siege', 'bureau'], etapes: [il_faut('canape', 'canapeConvertible'), siPlace(['tableRonde', 'tableRepas'], [4, 2], 2), un('armoire', ['armoire', 'armoire2p'], { vaut: 2 }), ...AUTOUR_DU_CANAPE, ...FINIR] },
  { famille: 'escamotable', promet: true, nom: 'Lit qui se range', gout: 1.5, dit: ['canape', 'siege'], etapes: [il_faut('lit', 'litEscamotable'), un('canape', ['canape2', 'meridienne'], { vaut: 2 }), siPlace(['tableRonde', 'tableRepas'], [4, 2], 2), un('armoire', ['armoire', 'armoire2p'], { vaut: 1.5 }), ...FINIR] },
  { famille: 'coin-nuit', nom: 'Coin nuit', gout: 1.6, dit: ['canape', 'siege'], etapes: [il_faut('lit', ['lit140', 'lit120']), un('chevet', 'chevet'), un('canape', ['canape2', 'meridienne'], { vaut: 2 }), un('basse', ['tableBasse', 'boutCanape']), siPlace(['tableRonde'], [2], 2), un('armoire', ['armoire', 'armoire2p'], { vaut: 2 }), un('meubleTv', ['meubleTvSuspendu']), un('tele', 'tv'), un('plante', 'plante')] },
  { famille: 'studio-travail', promet: true, nom: 'Vivre et travailler', gout: 1, dit: ['canape', 'table'], etapes: [il_faut('canape', 'canapeConvertible'), il_faut('bureau', 'bureau'), il_faut('siegeBureau', 'fauteuilBureau'), un('ecran', 'ecran'), un('armoire', ['armoire', 'armoire2p'], { vaut: 2 }), siPlace(['tableRonde'], [2], 1.5), ...AUTOUR_DU_CANAPE, un('plante', 'plante')] },
];

const DEUX_CHEVETS = un('chevet', 'chevet', { n: 2, vaut: 0.8 });
const RANGER = ['armoireCoulissante', 'armoire', 'armoire2p'];
const CHAMBRE: Programme[] = [
  { famille: 'grand-lit', nom: 'Grand lit', gout: 2, dit: ['armoire', 'boutDeLit'], etapes: [il_faut('lit', ['lit180', 'lit160', 'lit140']), DEUX_CHEVETS, un('armoire', RANGER, { vaut: 2 }), un('boutDeLit', 'bancLit'), un('tapis', 'tapis'), un('toile', ['triptyque', 'tableauMural']), un('plante', ['plante'])] },
  { famille: 'lit-bureau', nom: 'Dormir et travailler', gout: 1.5, dit: ['bureau', 'armoire'], etapes: [il_faut('lit', ['lit160', 'lit140', 'lit120', 'lit90']), il_faut('bureau', ['bureau', 'bureauEnfant']), il_faut('siegeBureau', 'fauteuilBureau'), un('chevet', 'chevet', { n: 2 }), un('armoire', ['armoire', 'armoire2p'], { vaut: 2 }), un('ecran', 'ecran'), un('toile', ['tableauMural']), un('tapis', 'tapis')] },
  { famille: 'dressing', nom: 'Lit et dressing', gout: 1.4, de: 10, dit: ['coiffeuse', 'commode'], etapes: [il_faut('lit', ['lit160', 'lit140']), il_faut('armoire', ['dressing']), un('armoire', ['dressing', 'armoire2p'], { n: 2, vaut: 1.2 }), DEUX_CHEVETS, un('coiffeuse', 'coiffeuse', { vaut: 1.2 }), un('commode', ['commodeLarge', 'commode']), un('tapis', 'tapis'), un('toile', ['triptyque', 'tableauMural'])] },
  { famille: 'lecture-nuit', nom: 'Lit et coin lecture', gout: 1, de: 11, dit: ['armoire'], etapes: [il_faut('lit', ['lit160', 'lit140']), il_faut('fauteuil', 'fauteuil'), DEUX_CHEVETS, un('lampe', 'lampadaire'), un('armoire', ['armoire', 'armoire2p'], { vaut: 2 }), un('livres', ['biblio', 'casiers2']), un('commode', 'commode'), un('tapis', 'tapis'), un('plante', 'plante')] },
  { famille: 'deux-lits', nom: 'Deux lits', gout: 0.6, dit: ['armoire', 'commode'], etapes: [il_faut('lit', 'lit90', { n: 2 }), un('chevet', 'chevet', { n: 2 }), un('armoire', ['armoire', 'armoire2p'], { vaut: 2 }), un('commode', 'commode'), un('tapis', ['tapisRond', 'tapis'])] },
  { famille: 'petit-lit', nom: 'Lit et rangements', gout: 0.5, a: 11, dit: ['bureau'], etapes: [il_faut('lit', ['lit140', 'lit120', 'lit90']), un('chevet', 'chevet'), un('commode', ['commodeLarge', 'commode'], { vaut: 1.5 }), un('armoire', ['armoire', 'armoire2p'], { vaut: 2 }), un('livres', ['casiers2'])] },
];
const ENFANT: Programme[] = [
  { famille: 'enfant', nom: 'Lit et bureau', gout: 2, dit: ['armoire', 'jouets'], etapes: [il_faut('lit', ['lit90']), il_faut('bureau', 'bureauEnfant'), un('siege', 'chaise', { vaut: 1 }), un('armoire', ['armoire2p'], { vaut: 2 }), un('jouets', 'coffreJouets'), un('tapis', ['tapisRond', 'tapis']), un('livres', ['casiers2', 'biblio'])] },
  { famille: 'superposes', promet: true, nom: 'Lits superposés', gout: 1.5, dit: ['bureau', 'jouets'], etapes: [il_faut('litEnfant', 'litSuperpose'), un('bureau', 'bureauEnfant', { vaut: 2 }), un('siege', 'chaise'), un('armoire', ['armoire', 'armoire2p'], { vaut: 2 }), un('jouets', 'coffreJouets'), un('tapis', ['tapisRond', 'tapis']), un('livres', ['casiers2'])] },
  { famille: 'mezzanine', promet: true, nom: 'Lit en hauteur', gout: 1.2, dit: ['bureau', 'jouets'], etapes: [il_faut('litEnfant', 'litMezzanine'), un('bureau', 'bureauEnfant', { vaut: 2 }), un('siege', 'chaise'), un('commode', 'commode', { vaut: 1.5 }), un('livres', ['casiers4', 'casiers2']), un('jouets', 'coffreJouets'), un('tapis', ['tapisRond', 'tapis'])] },
  { famille: 'bebe', promet: true, nom: 'Chambre de bébé', gout: 1, dit: ['fauteuil', 'armoire'], etapes: [il_faut('litEnfant', 'litBebe'), il_faut('commode', 'tableLanger'), un('fauteuil', 'fauteuil', { vaut: 1.5 }), un('armoire', ['armoire2p'], { vaut: 1.5 }), un('jouets', 'coffreJouets'), un('tapis', 'tapisRond')] },
  { famille: 'deux-enfants', nom: 'Deux lits', gout: 0.9, dit: ['bureau', 'armoire'], etapes: [il_faut('lit', 'lit90', { n: 2 }), un('chevet', 'chevet'), un('armoire', ['armoire2p'], { vaut: 2 }), un('bureau', 'bureauEnfant', { vaut: 1.5 }), un('siege', 'chaise'), un('jouets', 'coffreJouets'), un('tapis', 'tapisRond')] },
];
const POSTE = [un('ecran', 'ecran'), un('caisson', 'caisson')];
const BUREAU: Programme[] = [
  { famille: 'poste', promet: true, nom: 'Grand bureau', gout: 2, dit: ['livres', 'fauteuil'], etapes: [il_faut('bureau', ['bureau160', 'bureau']), il_faut('siegeBureau', 'fauteuilBureau'), ...POSTE, un('livres', ['biblio', 'armoireBureau'], { n: 2, vaut: 1.2 }), un('fauteuil', 'fauteuil'), un('tapis', ['tapis', 'tapisRond']), un('plante', 'plante')] },
  { famille: 'bureau-angle', promet: true, nom: 'Bureau d’angle', gout: 1.4, dit: ['livres', 'canape'], etapes: [il_faut('bureau', 'bureauAngle'), il_faut('siegeBureau', 'fauteuilBureau'), un('livres', ['armoireBureau', 'biblio'], { vaut: 1.2 }), un('canape', ['meridienne', 'canape2']), un('toile', 'tableauMural'), un('plante', 'plante')] },
  { famille: 'deux-postes', nom: 'Deux bureaux', gout: 1.5, dit: ['livres'], etapes: [il_faut('bureau', ['bureau'], { n: 2 }), il_faut('siegeBureau', 'fauteuilBureau', { n: 2 }), un('ecran', 'ecran', { n: 2 }), un('livres', ['biblio', 'casiers2'], { vaut: 1.2 }), un('plante', 'plante')] },
  { famille: 'amis', nom: 'Bureau et chambre d’amis', gout: 1.2, dit: ['armoire', 'livres'], etapes: [il_faut('canape', 'canapeConvertible'), il_faut('bureau', ['bureau']), il_faut('siegeBureau', 'fauteuilBureau'), ...POSTE, un('livres', ['biblio', 'casiers2']), un('armoire', ['armoire2p']), un('plante', 'plante')] },
];
const SDB = (p: PieceAVivre): Programme[] => {
  const fin: Etape[] = [...(p.wcAilleurs ? [] : [un('wc', ['wcSuspendu', 'wc'], { min: 1, vaut: 2 })]), un('miroir', ['miroirLed', 'miroirRond']), un('seche', 'secheServiettes'), un('colonne', ['colonneSdb', 'etagereSdb']), ...(p.lingeAilleurs ? [] : [un('linge', 'll', { vaut: 1.2 })])];
  const vasque = il_faut('vasque', ['meubleVasque', 'lavabo']);
  const deux = il_faut('vasque', ['doubleVasque', 'meubleVasque']);
  return [
    { famille: 'douche', promet: true, nom: 'Grande douche', gout: 2, dit: ['linge', 'colonne'], etapes: [il_faut('douche', ['doucheItalienne', 'douche', 'doucheAngle']), deux, ...fin] },
    { famille: 'baignoire', nom: 'Baignoire', gout: 1.6, dit: ['linge', 'colonne'], etapes: [il_faut('bain', ['baignoireDouche', 'baignoire']), vasque, ...fin] },
    { famille: 'les-deux', nom: 'Baignoire et douche', gout: 1.5, de: 5, dit: ['linge'], etapes: [il_faut('bain', ['baignoire']), il_faut('douche', ['doucheItalienne', 'douche']), deux, ...fin] },
    { famille: 'ilot-bain', promet: true, nom: 'Baignoire au milieu', gout: 1, de: 9, dit: ['douche'], etapes: [il_faut('bain', 'baignoireIlot'), un('douche', ['doucheItalienne', 'douche'], { vaut: 2 }), deux, ...fin] },
    { famille: 'petite-douche', promet: true, nom: 'Petite douche', gout: 0.5, a: 6, dit: ['linge'], etapes: [il_faut('douche', ['douche', 'doucheAngle']), vasque, ...fin] },
  ];
};
const WC: Programme[] = [
  { famille: 'wc', nom: 'WC et lave-mains', gout: 1, etapes: [il_faut('wc', ['wcSuspendu']), il_faut('lavemains', 'laveMains')] },
  { famille: 'wc-range', nom: 'WC et rangement', gout: 0.8, etapes: [il_faut('wc', ['wc']), il_faut('colonne', ['meubleWc', 'etagereSdb'])] },
  { famille: 'wc-seul', nom: 'WC suspendu', gout: 0.5, etapes: [il_faut('wc', ['wcSuspendu', 'wc'])] },
];
const ENTREE: Programme[] = [
  { famille: 'ranger', nom: 'Tout ranger', gout: 1.5, dit: ['miroir'], etapes: [il_faut('armoire', ['vestiaire', 'armoire2p']), un('miroir', ['miroir']), un('chaussures', 'meubleChaussures', { vaut: 1.2 }), un('plante', 'plante')] },
  { famille: 'se-chausser', nom: 'S’asseoir et se chausser', gout: 1.6, dit: ['miroir'], etapes: [il_faut('bancEntree', 'bancEntree'), il_faut('chaussures', ['meubleChaussures', 'portemanteau', 'pateres']), un('miroir', ['miroir'])] },
  { famille: 'console', nom: 'Console et miroir', gout: 1.3, dit: ['chaussures'], etapes: [il_faut('console', 'console'), il_faut('miroir', ['miroirRond', 'miroir']), un('chaussures', ['portemanteau', 'pateres', 'meubleChaussures']), un('plante', 'plante')] },
  { famille: 'galerie', nom: 'Petite bibliothèque', gout: 0.7, dit: ['toile'], etapes: [il_faut('livres', ['biblio', 'casiers2']), un('livres', ['biblio', 'casiers2'], { n: 3, vaut: 1 }), un('toile', ['tableauMural', 'affiche'])] },
];
const DRESSING: Programme[] = [
  { famille: 'dressing', nom: 'Deux rangs d’habits', gout: 2, dit: ['commode', 'miroir'], etapes: [il_faut('armoire', ['dressing', 'armoire', 'armoire2p'], { n: 2 }), un('commode', 'commode'), un('miroir', ['miroirSurPied', 'miroir'])] },
  { famille: 'coiffeuse', nom: 'Habits et coiffeuse', gout: 1.5, dit: ['miroir'], etapes: [il_faut('armoire', ['dressing', 'armoire', 'armoire2p']), il_faut('coiffeuse', 'coiffeuse'), un('miroir', 'miroirSurPied'), un('tapis', 'tapisRond')] },
  { famille: 'simple', promet: true, nom: 'Armoire et commode', gout: 1, etapes: [il_faut('armoire', ['armoireCoulissante', 'armoire', 'armoire2p']), il_faut('commode', ['commodeLarge', 'commode']), un('miroir', ['miroir'])] },
];
const BUANDERIE: Programme[] = [
  { famille: 'linge', nom: 'Laver et sécher', gout: 2, dit: ['etagere'], etapes: [il_faut('linge', 'll'), il_faut('seche-linge', 'sl'), un('bac', 'bacLaver', { vaut: 1.5 }), un('etagere', 'etagereMetal')] },
  { famille: 'etendre', nom: 'Laver et étendre', gout: 1.5, dit: ['etagere'], etapes: [il_faut('linge', 'll'), il_faut('etendoir', 'etendoir'), un('bac', 'bacLaver'), un('etagere', 'etagereMetal')] },
  { famille: 'colonne', nom: 'L’un sur l’autre', gout: 1.2, dit: ['etagere'], etapes: [il_faut('linge', 'colonneLinge'), un('bac', 'bacLaver', { vaut: 1.5 }), un('etagere', 'etagereMetal', { n: 2 })] },
];
const RANGEMENT: Programme[] = [
  { famille: 'etageres', nom: 'Étagères', gout: 1.5, etapes: [il_faut('etagere', 'etagereMetal', { n: 2 }), un('etagere', 'etagereMetal', { n: 4 })] },
  { famille: 'provisions', nom: 'Étagères et lave-linge', gout: 1, dit: ['bac'], etapes: [il_faut('etagere', 'etagereMetal'), il_faut('linge', 'll'), un('bac', 'bacLaver')] },
  { famille: 'une-etagere', nom: 'Une étagère', gout: 0.3, etapes: [il_faut('etagere', 'etagereMetal')] },
];
const GARAGE: Programme[] = [
  { famille: 'auto', nom: 'La voiture et les outils', gout: 2, dit: ['velo'], etapes: [il_faut('voiture', 'voiture'), un('etabli', 'etabli', { vaut: 2 }), un('etagere', 'etagereMetal', { n: 2 }), un('velo', 'velo')] },
  { famille: 'atelier', nom: 'Atelier', gout: 1.5, dit: ['velo'], etapes: [il_faut('etabli', 'etabli'), il_faut('etagere', 'etagereMetal', { n: 2 }), un('etabli', 'etabli', { n: 2 }), un('velo', 'velo', { n: 2 }), un('etagere', 'etagereMetal', { n: 4 })] },
  { famille: 'buanderie', nom: 'Vélos et linge', gout: 1, etapes: [il_faut('velo', 'velo'), il_faut('linge', 'll'), un('velo', 'velo', { n: 2 }), un('etagere', 'etagereMetal', { n: 3 })] },
];
const DEHORS_A_TABLE = { cle: 'chaiseJardin', n: [4, 2] };
const DEHORS: Programme[] = [
  { famille: 'repas-dehors', nom: 'Repas dehors', gout: 2, dit: ['siege', 'barbecue'], etapes: [il_faut('table', ['tableJardin', 'tableJardinRonde'], { sieges: DEHORS_A_TABLE }), un('barbecue', 'barbecue'), un('jardiniere', 'jardiniere', { n: 2 }), un('parasol', 'parasol')] },
  { famille: 'salon-dehors', nom: 'Salon de jardin', gout: 1.6, dit: ['jardiniere'], etapes: [il_faut('canapeDehors', 'canapeJardin'), un('basse', ['tableBasse', 'boutCanape']), un('jardiniere', 'jardiniere', { n: 2 }), un('siege', 'chaiseJardin', { n: 1 })] },
  { famille: 'soleil', nom: 'Au soleil', gout: 1.3, dit: ['jardiniere'], etapes: [il_faut('transat', ['bainSoleil', 'transat'], { n: 1 }), un('transat', ['bainSoleil', 'transat'], { n: 2, vaut: 1.5 }), un('parasol', 'parasol'), un('jardiniere', 'jardiniere')] },
  { famille: 'potager', nom: 'Petit potager', gout: 1, dit: ['siege'], etapes: [il_faut('jardiniere', ['potager', 'jardiniere']), un('jardiniere', ['potager', 'jardiniere'], { n: 3, vaut: 1.5 }), un('table', 'tableJardinRonde', { vaut: 1.5, sieges: { cle: 'chaiseJardin', n: [2] } })] },
];
const LIBRE: Programme[] = [
  { ...BUREAU[0], gout: 1.6 }, { ...CHAMBRE[0], nom: 'Chambre', gout: 1.5 }, { ...SEJOUR[0], nom: 'Petit séjour', gout: 1.4, a: undefined }, { ...BUREAU[3], gout: 1.1 },
  { famille: 'sport', nom: 'Salle de sport', gout: 1, dit: ['miroir'], etapes: [il_faut('sport', ['courseMaison']), il_faut('sport', ['veloAppart'], { n: 2 }), un('miroir', 'miroir'), un('plante', 'plante')] },
  { famille: 'jeux', promet: true, nom: 'Salle de jeux', gout: 0.9, dit: ['canape'], etapes: [il_faut('jeu', ['billard', 'babyfoot']), un('canape', ['canape2'], { vaut: 2 }), un('meubleTv', ['meubleTvSuspendu']), un('tele', 'tv'), un('plante', 'plante')] },
  { ...DRESSING[0], gout: 0.7 },
];

const CUISINE: Programme[] = [
  { famille: 'cuisine-table', nom: 'Cuisine et table', gout: 2, cuisine: 0, dit: ['siege'], etapes: [aTable(['tableRepas', 'tableRonde'], [4, 2]), un('plante', 'plante')] },
  { famille: 'cuisine-ilot', nom: 'Cuisine et îlot', gout: 1.9, cuisine: 2, dit: ['tabouret'], etapes: [il_faut('ilot', ['ilotRepas', 'ilot']), un('tabouret', 'tabouret', { n: 3 }), un('plante', 'plante')] },
  { famille: 'cuisine-haute', neuve: true, nom: 'Cuisine sur deux murs', gout: 1.5, cuisine: 1, dit: ['tabouret'], etapes: [un('table', 'tableHaute', { vaut: 2, sieges: { cle: 'tabouret', n: [4, 2] } }), un('plante', 'plante')] },
  { famille: 'cuisine-ronde', promet: true, nom: 'Cuisine et table ronde', gout: 1.2, cuisine: 2, dit: ['siege'], etapes: [aTable(['tableRonde'], [4, 2]), un('buffet', 'vitrine'), un('plante', 'plante')] },
  { famille: 'cuisine-mange-debout', promet: true, nom: 'Cuisine et table haute', gout: 1, cuisine: 0, dit: ['tabouret'], etapes: [aTable('tableHaute', [4, 2], { sieges: { cle: 'tabouret', n: [4, 2] } }), un('plante', 'plante')] },
  { famille: 'cuisine-seule', neuve: true, nom: 'Cuisine en ligne', gout: 0.5, cuisine: 0, etapes: [un('plante', 'plante')] },
];

function programmesDe(p: PieceAVivre): Programme[] {
  switch (p.usage) {
    case 'sejour': return p.dormirIci ? [...STUDIO, ...SEJOUR] : SEJOUR;
    case 'cuisine': return CUISINE;
    case 'chambre': return CHAMBRE;
    case 'enfant': return ENFANT;
    case 'bureau': return BUREAU;
    case 'sdb': return SDB(p);
    case 'wc': return WC;
    case 'entree': return ENTREE;
    case 'dressing': return DRESSING;
    case 'buanderie': return BUANDERIE;
    case 'rangement': return RANGEMENT;
    case 'garage': return GARAGE;
    case 'exterieur': return DEHORS;
    default: return LIBRE;
  }
}

// ------------------------------------------------------------ petits outils

const article = (cle: string): Article => articleDe(catalogItem(cle)!);
const axes = (yaw: number) => ({ ex: { x: Math.cos(yaw), z: Math.sin(yaw) }, ez: { x: -Math.sin(yaw), z: Math.cos(yaw) } });
/** Un point du repère d'un meuble (l'avant est vers −z), rendu au plan. */
const auPlan = (m: { cx: number; cz: number; yaw: number }, x: number, z: number): Pt => {
  const { ex, ez } = axes(m.yaw);
  return { x: m.cx + ex.x * x + ez.x * z, z: m.cz + ex.z * x + ez.z * z };
};
const aireDe = (pts: Pt[]) => Math.abs(pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p.x * q.z - q.x * p.z; }, 0)) / 2;
const plat = (m: MeublePose) => m.haut < 0.05 || m.bas > 1.9;
const auSol = (m: MeublePose) => !plat(m) && m.bas < 1.2;
const LEGERS = new Set<Role>(['siege', 'siegeBureau', 'tabouret', 'plante', 'lampe', 'basse', 'tapis', 'toile', 'tele', 'ecran', 'miroir', 'seche', 'caisson', 'parasol']);

interface Carreaux { x0: number; z0: number; nx: number; nz: number; dedans: Uint8Array }
const CARREAU = 0.12;
/** La pièce vide en carreaux : elle ne bouge pas, on ne la quadrille qu'une fois pour toutes ses idées. */
const carrelees = new WeakMap<Pt[], Carreaux | null>();
function carreauxDe(contour: Pt[]): Carreaux | null {
  const deja = carrelees.get(contour);
  if (deja !== undefined) return deja;
  const xs = contour.map((p) => p.x);
  const zs = contour.map((p) => p.z);
  const [x0, z0] = [Math.min(...xs), Math.min(...zs)];
  const [nx, nz] = [Math.ceil((Math.max(...xs) - x0) / CARREAU), Math.ceil((Math.max(...zs) - z0) / CARREAU)];
  const g = nx * nz > 30000 ? null : { x0, z0, nx, nz, dedans: new Uint8Array(nx * nz) };
  if (g) for (let k = 0; k < nx * nz; k++) if (pointInPolygon({ x: x0 + ((k % nx) + 0.5) * CARREAU, z: z0 + (Math.floor(k / nx) + 0.5) * CARREAU }, contour)) g.dedans[k] = 1;
  carrelees.set(contour, g);
  return g;
}

/**
 * JUSQU'OÙ L'ON VA À PIED depuis les portes, à vingt-cinq centimètres de tout.
 * Le moteur de pose garantit d'aller d'une porte à l'autre ; ici, d'aller
 * jusqu'au lit, à l'armoire, au canapé.
 */
function aPied(piece: PieceAMeubler, meubles: MeublePose[]): ((m: MeublePose) => boolean) | null {
  if (piece.portes.length === 0) return null;
  const LARGE = 0.24;
  const g = carreauxDe(piece.contour);
  if (!g) return null;
  const { x0, z0, nx, nz } = g;
  const libre = g.dedans.slice();
  /** Le premier carreau de `ou` que ce meuble, élargi de `jeu`, couvre ; `vider` : tous, et on les ferme. */
  const couvre = (m: MeublePose, jeu: number, ou: Uint8Array, vider: boolean): boolean => {
    const { ex, ez } = axes(m.yaw);
    const w = m.width / 2 + jeu;
    const d = m.depth / 2 + jeu;
    // Les seuls carreaux qu'il peut couvrir.
    const rx = Math.abs(ex.x) * w + Math.abs(ez.x) * d;
    const rz = Math.abs(ex.z) * w + Math.abs(ez.z) * d;
    const i1 = Math.min(nx - 1, Math.ceil((m.cx + rx - x0) / CARREAU));
    const j1 = Math.min(nz - 1, Math.ceil((m.cz + rz - z0) / CARREAU));
    for (let j = Math.max(0, Math.floor((m.cz - rz - z0) / CARREAU) - 1); j <= j1; j++) {
      const dz = z0 + (j + 0.5) * CARREAU - m.cz;
      for (let i = Math.max(0, Math.floor((m.cx - rx - x0) / CARREAU) - 1); i <= i1; i++) {
        const dx = x0 + (i + 0.5) * CARREAU - m.cx;
        if (!ou[j * nx + i] || Math.abs(dx * ex.x + dz * ex.z) >= w || Math.abs(dx * ez.x + dz * ez.z) >= d) continue;
        if (!vider) return true;
        ou[j * nx + i] = 0;
      }
    }
    return false;
  };
  for (const m of meubles) if (auSol(m) && !LEGERS.has(roleDe(m) ?? 'table')) couvre(m, LARGE, libre, true);
  const vu = new Uint8Array(nx * nz);
  const pile: number[] = [];
  const aller = (n: number) => { if (libre[n] && !vu[n]) { vu[n] = 1; pile.push(n); } };
  for (const o of piece.portes) {
    const mx = (o.a.x + o.b.x) / 2;
    const mz = (o.a.z + o.b.z) / 2;
    const r = Math.ceil(0.6 / CARREAU);
    const ci = Math.floor((mx - x0) / CARREAU);
    const cj = Math.floor((mz - z0) / CARREAU);
    for (let j = Math.max(0, cj - r); j <= Math.min(nz - 1, cj + r); j++)
      for (let i = Math.max(0, ci - r); i <= Math.min(nx - 1, ci + r); i++)
        if (Math.hypot(x0 + (i + 0.5) * CARREAU - mx, z0 + (j + 0.5) * CARREAU - mz) < 0.6) aller(j * nx + i);
  }
  if (pile.length === 0) return null;
  while (pile.length) {
    const k = pile.pop()!;
    const i = k % nx;
    if (i + 1 < nx) aller(k + 1);
    if (i > 0) aller(k - 1);
    if (k + nx < nx * nz) aller(k + nx);
    if (k >= nx) aller(k - nx);
  }
  // On l'atteint par son avant ou ses côtés, à moins de quarante centimètres.
  return (m) => couvre(m, 0.42, vu, false);
}

/**
 * AU MILLIMÈTRE. `juger` laisse deux centimètres de jeu à chacun, ce que le doigt
 * demande ; un miroir en a quatre d'épaisseur, et disparaissait dans l'armoire.
 */
function seTraversent(piece: PieceAMeubler, m: MeublePose): boolean {
  if (m.haut < 0.05) return false;
  return piece.meubles.some((o) => {
    if (o.haut < 0.05 || m.bas >= o.haut - 0.005 || o.bas >= m.haut - 0.005) return false;
    const t = Math.abs(Math.cos(m.yaw - o.yaw));
    // De biais, le cadre ne dit plus la vérité : `juger` a déjà répondu.
    if (t > 0.02 && t < 0.9998) return false;
    const { ex, ez } = axes(m.yaw);
    const [w, d] = t > 0.5 ? [o.width, o.depth] : [o.depth, o.width];
    const [dx, dz] = [o.cx - m.cx, o.cz - m.cz];
    return Math.abs(dx * ex.x + dz * ex.z) < (m.width + w) / 2 - 0.006 && Math.abs(dx * ez.x + dz * ez.z) < (m.depth + d) / 2 - 0.006;
  });
}

/** Ce qui s'accroche AU-DESSUS d'un autre meuble : un tableau sur le canapé, un miroir sur la vasque. */
const AU_DESSUS: Partial<Record<Role, RegExp>> = {
  toile: /^(canape|lit|buffet|commode|meridienne|convertible)/,
  miroir: /^(meubleVasque|doubleVasque|lavabo|console|laveMains)/,
};
function auDessus(piece: PieceAMeubler, a: Article, role: Role, plafond: number): MeublePose | null {
  const de = AU_DESSUS[role];
  if (!de) return null;
  for (const m of piece.meubles) {
    if (!de.test(m.cle ?? '') || a.width > m.width + 0.15) continue;
    const bas = Math.max(a.base ?? 1.2, m.haut + 0.12);
    if (bas + a.height > plafond - 0.05) continue;
    // Au mur, et non au dos d'un canapé posé au milieu de la pièce.
    if (pointInPolygon(auPlan(m, 0, m.depth / 2 + 0.15), piece.contour)) continue;
    const c = auPlan(m, 0, m.depth / 2 - a.depth / 2);
    const p: MeublePose = { ...poseDe(a, { x: c.x, z: c.z, yaw: m.yaw }), bas, haut: bas + a.height };
    const d = juger(piece, p);
    if (d.length === 0 && !seTraversent(piece, p)) return p;
  }
  return null;
}

/*
  CHACUN SON COIN. `juger` dit ce qui se touche ; ici, ce qui se gêne à l'usage :
  on recule sa chaise sans heurter le canapé, et la table n'est pas sur le tapis
  du salon.
*/
const SALON = new Set<Role>(['canape', 'basse', 'fauteuil', 'bureau', 'lit', 'litEnfant', 'canapeDehors', 'meubleTv']);
const AUTOUR_DES_CHAISES = 0.78;
const sEmpietent = (a: MeublePose, ja: number, b: MeublePose): boolean => {
  // Presque tout est d'équerre : on compare dans le repère de `a`, `b` tenu pour son cadre.
  const { ex, ez } = axes(a.yaw);
  const t = Math.abs(Math.cos(a.yaw - b.yaw));
  const [w, d] = [b.width * t + b.depth * Math.sqrt(1 - t * t), b.depth * t + b.width * Math.sqrt(1 - t * t)];
  const [dx, dz] = [b.cx - a.cx, b.cz - a.cz];
  return Math.abs(dx * ex.x + dz * ex.z) < (a.width + w) / 2 + ja - 0.02 && Math.abs(dx * ez.x + dz * ez.z) < (a.depth + d) / 2 + ja - 0.02;
};
/** Un canapé va avec ce qu'il a devant lui : une table basse, et de quoi passer. */
const avecDevant = (m: MeublePose): MeublePose => {
  if (roleDe(m) !== 'canape') return m;
  const c = auPlan(m, 0, -0.6);
  return { ...m, cx: c.x, cz: c.z, depth: m.depth + 1.2 };
};
function seGenent(m: MeublePose, role: Role, autres: MeublePose[]): boolean {
  return autres.some((o) => {
    const r = roleDe(o);
    if (!r) return false;
    if (role === 'table') return SALON.has(r) && sEmpietent(m, AUTOUR_DES_CHAISES, avecDevant(o));
    if (r === 'table') return (SALON.has(role) && sEmpietent(o, AUTOUR_DES_CHAISES, avecDevant(m))) || (role === 'tapis' && sEmpietent(o, 0.3, m));
    return false;
  });
}

/** Le second lit, à côté du premier : même tête, de quoi passer entre les deux. */
function litJumeau(piece: PieceAMeubler, a: Article): MeublePose | null {
  const l = piece.meubles.find((m) => m.cle === a.cle);
  if (!l) return null;
  for (const jour of [0.9, 0.7, 0.55, 1.2, 1.6]) {
    for (const k of [-1, 1]) {
      const c = auPlan(l, k * (l.width + jour), 0);
      const p = poseDe(a, { x: c.x, z: c.z, yaw: l.yaw });
      if (!juger(piece, p).some((d) => d.grave || d.sorte === 'fenetre')) return p;
    }
  }
  return null;
}

/** Les chaises d'une table, face à face, tournées vers elle. */
function autourDe(t: MeublePose, a: Article, n: number): MeublePose[] | null {
  const [x, z] = [t.width / 2 + a.depth / 2 + 0.03, t.depth / 2 + a.depth / 2 + 0.03];
  const ronde = /Ronde/.test(t.cle ?? '');
  const parCote = ronde ? 1 : Math.min(3, Math.floor((t.width - 0.1) / (a.width + 0.12)));
  const bouts = ronde || t.width >= 1.75;
  const places: [number, number, number][] = [];
  const rang = (k: number) => { for (let i = 0; i < k; i++) { const u = (t.width / k) * (i + 0.5) - t.width / 2; places.push([u, -z, Math.PI], [u, z, 0]); } };
  if (ronde) { places.push([0, -z, Math.PI], [0, z, 0], [-x, 0, Math.PI / 2], [x, 0, -Math.PI / 2]); if (n > 4) return null; places.length = n; }
  else if (n / 2 <= parCote) rang(n / 2);
  else if (bouts && (n - 2) / 2 <= parCote) { rang((n - 2) / 2); places.push([-x, 0, Math.PI / 2], [x, 0, -Math.PI / 2]); }
  else return null;
  return places.map(([u, v, cap]) => { const c = auPlan(t, u, v); return poseDe(a, { x: c.x, z: c.z, yaw: t.yaw + cap }); });
}

/** Tourné d'un quart de tour : un petit lit longe le mur, sa tête dans l'angle. */
const LE_LONG = /^(lit90|litBebe|litEnfant)$/;
function leLongDuMur(piece: PieceAMeubler, a: Article, rang: number): MeublePose[] {
  const couche: Article = { ...a, cle: 'coffreJouets', width: a.depth, depth: a.width };
  return places(piece, couche, rang + 2).flatMap((c) => {
    const m = poseDe(couche, c);
    // La tête va au mur de côté ; sans mur de côté, ce n'est pas un coin de nuit.
    const k = [-1, 1].find((q) => !pointInPolygon(auPlan(m, q * (m.width / 2 + 0.15), 0), piece.contour));
    if (!k) return [];
    const p = { ...poseDe(a, { x: c.x, z: c.z, yaw: c.yaw - (k * Math.PI) / 2 }) };
    return juger(piece, p).some((d) => d.grave || d.sorte === 'fenetre') ? [] : [p];
  });
}

/** L'îlot, en face du plan de travail : un mètre pour passer, un tiroir ouvert. */
function enFaceDuPlan(piece: PieceAMeubler, a: Article): MeublePose | null {
  const bas = piece.meubles.filter((m) => roleDe(m) === 'cuisine' && m.bas < 0.5);
  const cap = bas.find((m) => /^evier/.test(m.cle ?? '') || m.category === 'sink')?.yaw ?? bas[0]?.yaw;
  const rangee = bas.filter((m) => Math.cos(m.yaw - cap) > 0.99);
  if (!rangee.length) return null;
  const { ex } = axes(cap);
  const u = rangee.map((m) => m.cx * ex.x + m.cz * ex.z);
  const milieu = { cx: rangee.reduce((q, m) => q + m.cx, 0) / rangee.length, cz: rangee.reduce((q, m) => q + m.cz, 0) / rangee.length, yaw: cap };
  const long = Math.max(...u) - Math.min(...u);
  for (const jour of [1.05, 0.95, 0.9]) for (const d of [0, -0.25, 0.25, -0.5, 0.5]) {
    const c = auPlan(milieu, d * long, -(0.3 + jour + a.depth / 2));
    const p = poseDe(a, { x: c.x, z: c.z, yaw: cap });
    // On passe aussi derrière : un tabouret, et quelqu'un.
    if (juger(piece, p).some((x) => x.grave) || ![-1, 0, 1].every((k) => pointInPolygon(auPlan(p, (k * a.width) / 2, -(a.depth / 2 + 0.75)), piece.contour))) continue;
    return p;
  }
  return null;
}

/** Un mur sur son flanc, à droite (1) ou à gauche (−1) ? */
const auFlanc = (piece: PieceAMeubler, m: MeublePose, k: 1 | -1): boolean => !pointInPolygon(auPlan(m, k * (m.width / 2 + 0.15), 0), piece.contour);
/** Le retour d'un bureau d'angle est à sa droite : on s'assied dans le creux. */
function dansLeCreux(piece: PieceAMeubler, a: Article): MeublePose | null {
  const b = piece.meubles.find((m) => m.cle === 'bureauAngle');
  if (!b) return null;
  const c = auPlan(b, -b.width * 0.19, b.depth / 2 - 0.65 - 0.22);
  return poseDe(a, { x: c.x, z: c.z, yaw: b.yaw + Math.PI });
}
/** La méridienne d'un canapé d'angle longe le mur quand il y en a un. */
const tourneDuBonCote = (piece: PieceAMeubler, m: MeubleDIdee): MeubleDIdee =>
  m.cle === 'canapeAngle' && auFlanc(piece, m, -1) && !auFlanc(piece, m, 1) ? { ...m, attributes: ['SofaAngle:gauche'] } : m;

// ------------------------------------------------------------ la cuisine

/** Une rangée, du frigo à la cuisson, de la plus complète à la plus petite. */
const RANGEES = [
  ['frigo', 'meubleBas80', 'evier', 'lv', 'meubleBas80', 'plaque', 'fourBas'],
  ['frigo', 'evier', 'lv', 'meubleBas80', 'plaque', 'meubleBas'],
  ['frigo', 'evier', 'lv', 'meubleBas80', 'plaque'],
  ['frigo', 'evier', 'lv45', 'meubleBas', 'plaque'],
  ['frigo', 'evier', 'meubleBas', 'plaque'],
  ['frigoBas', 'evier', 'meubleBas40', 'plaque'],
  ['frigoBas', 'evier', 'plaque'],
];
const COUPEES: [string[], string[]][] = [
  [['evier', 'lv', 'meubleBas80'], ['frigo', 'meubleBas', 'plaque', 'fourBas']],
  [['evier', 'lv', 'meubleBas'], ['frigo', 'meubleBas', 'plaque']],
  [['evier', 'meubleBas'], ['frigo', 'plaque', 'meubleBas40']],
];

/** La rangée posée d'un bloc, meubles hauts compris. Devant une fenêtre : ni frigo, ni meuble haut. */
function poserLaRangee(piece: PieceAMeubler, hauteur: number, cles: string[], rang: number): MeublePose[] | null {
  const arts = cles.map(article);
  const long = arts.reduce((s, a) => s + a.width, 0);
  const prof = Math.max(...arts.map((a) => a.depth));
  const bloc: Article = { cle: 'evier', category: 'sink', width: long + 0.005 * cles.length, depth: prof, height: 0.9 };
  const place = places(piece, bloc, rang + 1)[rang];
  if (!place || place.defauts.some((d) => d.onEnSort)) return null;
  let mieux: { poses: MeublePose[]; gene: number } | null = null;
  for (const sens of [1, -1]) {
    const c = { cx: place.x, cz: place.z, yaw: place.yaw };
    let s = -bloc.width / 2;
    const bas: MeublePose[] = [];
    const ordre = sens > 0 ? arts : [...arts].reverse();
    for (const a of ordre) {
      const q = auPlan(c, s + a.width / 2 + 0.0025, prof / 2 - a.depth / 2);
      bas.push(poseDe(a, { x: q.x, z: q.z, yaw: place.yaw }));
      s += a.width + 0.005;
    }
    const gene = bas.reduce((n, m) => n + (m.haut > 1 && juger(piece, m).some((d) => d.sorte === 'fenetre') ? 2 : 0), 0) + bas.reduce((n, m) => n + (m.cle === 'evier' && juger(piece, m).some((d) => d.sorte === 'fenetre') ? -0.5 : 0), 0);
    // La plaque ne se cale pas dans un angle : il faut de quoi poser à côté.
    const bout = bas.find((m) => /^plaque/.test(m.cle!) && (m === bas[0] || m === bas[bas.length - 1]));
    const cale = bout && [-1, 1].some((k) => !pointInPolygon(auPlan(bout, k * (bout.width / 2 + 0.2), 0), piece.contour)) ? 0.8 : 0;
    if (!mieux || gene + cale < mieux.gene) mieux = { poses: bas, gene: gene + cale };
  }
  if (mieux!.gene >= 2) return null;
  const poses = mieux!.poses;
  if (hauteur < 2.15) return poses;
  // Au-dessus : la hotte sur la plaque, des meubles hauts ailleurs.
  const hauts: MeublePose[] = [];
  const poser = (a: Article, m: MeublePose, dx: number) => {
    const q = auPlan(m, dx, m.depth / 2 - a.depth / 2);
    const p = poseDe(a, { x: q.x, z: q.z, yaw: m.yaw });
    if (juger({ ...piece, meubles: [...piece.meubles, ...poses, ...hauts] }, p).every((d) => d.sorte === 'recul' && !d.grave)) hauts.push(p);
  };
  for (const m of poses) {
    if (m.haut > 1) continue;
    if (/^plaque/.test(m.cle!)) { poser(article('hotte'), m, 0); continue; }
    poser({ ...article(m.width > 0.7 ? 'meubleHaut' : 'meubleHaut40'), width: m.width }, m, 0);
  }
  return [...poses, ...hauts];
}

// ------------------------------------------------------------ l'essai d'un programme

interface Essai {
  poses: MeublePose[];
  note: number;
  /** La part de ce qu'elle voulait qui a trouvé sa place. */
  part: number;
}

/*
  L'APP NE POSE PAS CE QU'ELLE DIRA NE PAS PASSER. Un fauteuil de quatre-vingts
  par une porte de quatre-vingt-trois : sa fiche le refusait aussitôt posé. À
  défaut du modèle voulu, un frère qui entre, du plus grand au plus petit.
*/
const QUI_PASSE: Partial<Record<Role, string[]>> = {
  canape: ['canapeModulable', 'meridienne'],
  fauteuil: ['fauteuilScandinave', 'fauteuilBascule'],
  plante: ['plante'],
  sport: ['veloAppart'],
};
function choixQuiPassent(base: PieceAVivre, prog: Programme, e: Etape): string[] {
  const entre = (cle: string) => base.passe?.(article(cle)) ?? true;
  const oui = e.choix.filter(entre);
  // Une idée qui nomme son meuble (« Canapé-lit ») ne le change pas contre un autre.
  if (oui.length === e.choix.length || (prog.promet && (e.min ?? 0) > 0)) return oui;
  return [...oui, ...(QUI_PASSE[e.role] ?? []).filter((cle) => !e.choix.includes(cle) && entre(cle))];
}

const combien = (meubles: MeublePose[], role: Role) => meubles.filter((m) => roleDe(m) === role).length;
const DEFAUT_ADMIS = new Set<Role>(['table', 'lit', 'canape', 'bain', 'douche', 'vasque', 'wc', 'voiture', 'litEnfant', 'transat', 'jeu', 'armoire', 'bureau']);

/** Un siège se glisse sous un plateau, jamais dans un autre siège. */
const SIEGES = new Set<Role>(['siege', 'siegeBureau', 'tabouret']);
/** Il rend la main entre deux articles essayés : sur un téléphone, l'écran continue de répondre. */
function* essayer(base: PieceAVivre, aire: number, prog: Programme, rang: number, depart: MeublePose[]): Generator<null, Essai | null, void> {
  const poses = [...depart];
  const ici = (): PieceAMeubler => ({ ...base, meubles: [...base.meubles, ...poses] });
  let occupe = [...base.meubles, ...poses].reduce((s, m) => s + (auSol(m) ? m.width * m.depth : 0), 0) / aire;
  let [note, voulait, eu] = [0, 0, 0];
  let premier = true;
  const plein = base.usage === 'sejour' || base.usage === 'bureau' ? 0.4 : base.usage === 'garage' ? 0.7 : 0.55;

  /** Les endroits à essayer pour ce meuble, du meilleur au moins bon. */
  const candidats = (p: PieceAMeubler, a: Article, e: Etape, i: number, ancre: number): { m: MeublePose; gene: number; prix: number }[] => {
    const juste = (m: MeublePose | null) => (m ? [{ m, gene: 0, prix: 0 }] : []);
    const dessus = auDessus(p, a, e.role, base.hauteur);
    if (dessus || e.role === 'toile' || /^miroir(Led|Rond)/.test(a.cle)) return juste(dessus);
    if (e.role === 'lit' && i > 0) return juste(litJumeau(p, a));
    if (e.role === 'siegeBureau') { const creux = dansLeCreux(p, a); if (creux && !p.meubles.some((m) => roleDe(m) === 'siegeBureau')) return juste(creux); }
    if (e.role === 'ilot') return juste(enFaceDuPlan(p, a));
    if (LE_LONG.test(a.cle)) { const l = leLongDuMur(p, a, ancre)[ancre]; if (l) return juste(l); }
    const enAngle = a.cle === 'bureauAngle';
    return places(p, a, ancre + (e.sieges || enAngle ? 8 : 3))
      .filter((q) => !enAngle || auFlanc(p, poseDe(a, q), 1))
      .filter((q) => !q.defauts.some((d) => d.onEnSort || d.sorte === 'fenetre'))
      // À contre-jour, on ne voit que la fenêtre : l'écran a un autre mur, ou l'idée s'en passe.
      .filter((q) => !/^(meubleTv|tele)$/.test(e.role) || !aContreJour(p, poseDe(a, q)))
      // Ce qui accompagne reste avec le sien : pas de chevet sans lit. Une plante va dans un coin.
      .filter((q) => (e.role === 'basse' ? q.relation && q.note < 0.5 : ACCOMPAGNE.has(e.role) ? q.relation : e.role !== 'plante' || q.note < 1.12))
      // On ne mange pas dans les jambes de qui cuisine.
      .filter((q) => e.role !== 'table' || !q.defauts.some((d) => d.avec))
      .map((q) => ({ m: poseDe(a, q), gene: q.defauts.length, prix: q.defauts.length * 1.2 + Math.max(0, q.note) * 0.06 }))
      .filter((q) => !seGenent(q.m, e.role, p.meubles) && !seTraversent(SIEGES.has(e.role) ? { ...p, meubles: p.meubles.filter((m) => SIEGES.has(roleDe(m)!)) } : p, q.m))
      .slice(ancre);
  };

  for (const e of prog.etapes) {
    if (aire < (e.de ?? 0)) continue;
    const voulu = e.n ?? 1;
    const min = e.min ?? 0;
    const choix = choixQuiPassent(base, prog, e);
    const la = ici().meubles.filter((m) => roleDe(m) === e.role);
    const dejaLa = la.length;
    // « Canapé d'angle » n'en est pas un si c'est le canapé droit de la personne qui tient le rôle.
    if (prog.promet && min > 0 && la.some((m) => base.meubles.includes(m) && !e.choix.includes(m.cle ?? ''))) return null;
    // La table est là, sans ses chaises : elles viennent.
    if (e.sieges && dejaLa > 0 && combien(ici().meubles, 'siege') + combien(ici().meubles, 'tabouret') === 0) {
      const a = article(e.sieges.cle);
      const tablee = e.sieges.n.map((n) => autourDe(la[0], a, n)).find((cs) => cs?.every((c) => tient(juger(ici(), c))));
      if (tablee) { poses.push(...tablee); note += tablee.length * 0.2; }
    }
    for (let i = dejaLa; i < voulu; i++) {
      let pose: MeublePose[] | null = null;
      const vaut = e.vaut ?? 0.6;
      voulait += vaut;
      const p = ici();
      // D'abord sans rien à redire ; l'essentiel, lui, accepte une petite gêne.
      const essais: { m: MeublePose; gene: number; prix: number; rangDuChoix: number }[] = [];
      for (const severe of i < min && DEFAUT_ADMIS.has(e.role) ? [true, false] : [true]) {
        // Le second choix ne se cherche que si le premier n'a pas trouvé sa place.
        for (let n = 0; n < (severe ? choix.length : 1) && !pose; n++) {
          if (severe) {
            const a = article(choix[n]);
            if (a.height + (a.base ?? 0) > base.hauteur - 0.02) continue;
            if (i >= min && !LEGERS.has(e.role) && occupe + (a.width * a.depth) / aire > plein) continue;
            essais.push(...candidats(p, a, e, i, premier && i === dejaLa ? rang : 0).map((q) => ({ ...q, rangDuChoix: n })));
            yield null;
          }
          for (const q of essais) {
            if (severe ? q.gene > 0 || q.rangDuChoix !== n : q.gene === 0) continue;
            let avec: MeublePose[] = [];
            if (e.sieges) {
              const a = article(e.sieges.cle);
              const garde = { ...p, meubles: [...p.meubles, q.m] };
              const tablee = e.sieges.n.map((n) => autourDe(q.m, a, n)).find((cs) => cs?.every((c) => tient(juger(garde, c))));
              if (!tablee) continue;
              avec = tablee;
            }
            if (!LEGERS.has(e.role) && q.m.bas < 1.2) {
              const va = aPied(base, [...p.meubles, q.m]);
              if (va && ![...poses, q.m].filter((x) => auSol(x) && !LEGERS.has(roleDe(x) ?? 'table')).every(va)) continue;
            }
            pose = [q.m, ...avec];
            note += vaut * (1 - 0.06 * q.rangDuChoix) - q.prix + avec.length * 0.2;
            eu += vaut;
            break;
          }
        }
        if (pose) break;
      }
      if (!pose) {
        if (i < min) return null;
        break;
      }
      poses.push(...pose);
      occupe += pose.reduce((q, m) => q + (auSol(m) ? m.width * m.depth : 0), 0) / aire;
    }
    premier = false;
  }
  return { poses, note, part: voulait > 0 ? eu / voulait : 1 };
}
const ACCOMPAGNE = new Set<Role>(['siege', 'chevet', 'siegeBureau', 'ecran', 'caisson', 'tabouret', 'basse', 'tapis', 'meubleTv', 'tele', 'boutDeLit']);

// ------------------------------------------------------------ les mots

const NOMBRES = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit'];
const MOTS: Partial<Record<Role, [string, string, 'un' | 'une']>> = {
  canape: ['canapé', 'canapés', 'un'], fauteuil: ['fauteuil', 'fauteuils', 'un'], livres: ['bibliothèque', 'bibliothèques', 'une'], armoire: ['armoire', 'armoires', 'une'],
  commode: ['commode', 'commodes', 'une'], coiffeuse: ['coiffeuse', 'coiffeuses', 'une'], boutDeLit: ['banc', 'bancs', 'un'], bureau: ['bureau', 'bureaux', 'un'], table: ['table', 'tables', 'une'],
  jouets: ['coffre à jouets', 'coffres à jouets', 'un'], linge: ['lave-linge', 'lave-linge', 'un'], colonne: ['colonne', 'colonnes', 'une'], douche: ['douche', 'douches', 'une'], miroir: ['miroir', 'miroirs', 'un'],
  buffet: ['buffet', 'buffets', 'un'], plante: ['plante', 'plantes', 'une'], lampe: ['lampe', 'lampes', 'une'], tapis: ['tapis', 'tapis', 'un'], chevet: ['chevet', 'chevets', 'un'], basse: ['table basse', 'tables basses', 'une'],
  siegeBureau: ['fauteuil de bureau', 'fauteuils de bureau', 'un'], meubleTv: ['meuble télé', 'meubles télé', 'un'], etagere: ['étagère', 'étagères', 'une'], velo: ['vélo', 'vélos', 'un'], barbecue: ['barbecue', 'barbecues', 'un'], jardiniere: ['jardinière', 'jardinières', 'une'], bac: ['bac à laver', 'bacs à laver', 'un'],
  toile: ['tableau', 'tableaux', 'un'], chaussures: ['meuble à chaussures', 'meubles à chaussures', 'un'],
};
function dire(meubles: MeublePose[], dit: Role[] = []): string {
  const mots: string[] = [];
  for (const r of dit) {
    const n = combien(meubles, r);
    if (n === 0 || mots.length >= 2) continue;
    if (r === 'siege' || r === 'tabouret') mots.push(n > 1 ? `${n} places` : '1 place');
    else { const m = MOTS[r]; if (m) mots.push(n === 1 ? `${m[2]} ${m[0]}` : `${NOMBRES[n] ?? n} ${m[1]}`); }
  }
  return mots.join(', ');
}

/**
 * AUTOUR DE CE QUI EST DÉJÀ LÀ, la carte dit ce que l'idée APPORTE : « 4 places »
 * ne distingue rien quand la table est à la personne.
 */
function detailDe(deja: MeublePose[], poses: MeublePose[], dit: Role[] = []): string {
  const tout = dire([...deja, ...poses], dit);
  if (tout === dire(poses, dit)) return tout;
  const roles = Object.keys(MOTS) as Role[];
  const neuf = dire(poses, [...dit, ...roles.filter((r) => !dit.includes(r))]);
  return neuf && `avec ${neuf}`;
}

// ------------------------------------------------------------ les idées

/** Deux idées se ressemblent : les mêmes grands meubles, aux mêmes endroits. */
function pareilles(a: MeubleDIdee[], b: MeubleDIdee[]): boolean {
  const grands = (ms: MeubleDIdee[]) => ms.filter((m) => !LEGERS.has(roleDe(m)!) || ms.length <= 3);
  const [ga, gb] = [grands(a), grands(b)];
  const communs = ga.filter((m) => gb.some((o) => roleDe(o) === roleDe(m) && Math.hypot(o.cx - m.cx, o.cz - m.cz) < 0.6 && Math.abs(o.width - m.width) < 0.5)).length;
  return communs >= Math.max(ga.length, gb.length) * 0.75;
}

/** Les cuisines qu'on peut y faire : sur un mur, sur deux, sur un autre mur. */
function cuisinesDe(piece: PieceAVivre, aire: number): MeublePose[][] {
  const seule = piece.usage === 'cuisine';
  // Dans un séjour, elle laisse la place de vivre.
  const max = seule ? 9 : Math.max(1.95, Math.sqrt(aire) * 0.75);
  const entre = (l: string[]) => l.every((c) => piece.passe?.(article(c)) ?? true);
  const ligne = (r: number) => {
    for (const l of RANGEES.filter(entre)) {
      if (l.reduce((s, c) => s + article(c).width, 0) > max || l.some((c) => article(c).height > piece.hauteur - 0.02)) continue;
      const posee = poserLaRangee(piece, piece.hauteur, l, r);
      if (posee) return [posee];
    }
    return [];
  };
  const surDeux = () => {
    for (const [a, b] of seule && piece.hauteur > 1.9 ? COUPEES.filter(([x, y]) => entre(x) && entre(y)) : []) {
      const un1 = poserLaRangee(piece, piece.hauteur, a, 0);
      const deux = un1 && poserLaRangee({ ...piece, meubles: [...piece.meubles, ...un1] }, piece.hauteur, b, 0);
      if (un1 && deux) return [[...un1, ...deux]];
    }
    return [];
  };
  return [...ligne(0), ...surDeux(), ...ligne(1)];
}

/** Ce qui fait une idée : pas seulement une plante ou un tapis. */
const COMPTE = (m: MeublePose) => !/^(plante|grandVase|tapis|tableau|affiche|grandeToile|triptyque)/.test(m.cle ?? '');
/** En dessous, l'idée est trop maigre pour passer devant les autres. */
const BIEN_GARNIE = 0.6;
/** Combien d'idées d'un séjour reviennent avec une cuisine. */
const AVEC_CUISINE = 2;

/**
 * LES IDÉES D'UNE PIÈCE, UNE À UNE, la meilleure d'abord, toutes différentes et
 * toutes tenables. `null` : on cherche encore, l'écran peut respirer. Rien du
 * tout : aucune ne tient, et il faut le dire.
 */
export function* ideesUneAUne(piece: PieceAVivre): Generator<IdeeDeMeubles | null, void, void> {
  const aire = aireDe(piece.contour);
  if (piece.contour.length < 3 || aire < 0.5) return;
  const aFaire = (piece.usage === 'cuisine' || !!piece.cuisineOuverte) && combien(piece.meubles, 'cuisine') === 0;
  const cuisines = aFaire ? cuisinesDe(piece, aire) : [];
  if (aFaire) yield null;
  if (cuisines.length === 0) { if (aFaire && piece.usage === 'cuisine') return; cuisines.push([]); }
  const rendues: IdeeDeMeubles[] = [];
  const maigres: IdeeDeMeubles[] = [];
  const neuve = (i: IdeeDeMeubles) => !rendues.some((x) => pareilles(x.poses, i.poses));
  const progs = programmesDe(piece).filter((g) => aire >= (g.de ?? 0) && aire <= (g.a ?? 1e9) && (aFaire || !g.neuve)).sort((a, b) => (b.gout ?? 0) - (a.gout ?? 0));
  /*
    LE SÉJOUR D'UN LOGEMENT SANS CUISINE garde ses idées ; les deux premières
    reviennent, juste après, avec une cuisine. On ne l'impose pas : la cuisine
    fermée n'est peut-être pas encore dessinée.
  */
  const ouvertes = piece.cuisineAussi && combien(piece.meubles, 'cuisine') === 0 ? cuisinesDe(piece, aire) : [];
  const essais = progs.flatMap((g, i) => [{ g, rangDuProg: i, avec: cuisines, ouverte: false }, ...(i < AVEC_CUISINE && ouvertes.length ? [{ g, rangDuProg: i, avec: ouvertes, ouverte: true }] : [])]);
  for (const { g, rangDuProg, avec, ouverte } of essais) {
    let mieux: Essai | null = null;
    // D'une idée à l'autre, la cuisine change de mur ; une autre sert si celle-ci ne laisse pas la place.
    for (let i = 0; i < avec.length && !mieux; i++) {
      const c = avec[((g.cuisine ?? rangDuProg) + i) % avec.length];
      for (const rang of [0, 1]) {
        const x = yield* essayer(piece, aire, g, rang, c);
        if (x && (!mieux || x.note > (mieux as Essai).note)) mieux = x;
        if (mieux && (mieux as Essai).part > 0.8) break;
      }
      yield null;
    }
    const e = mieux as Essai | null;
    if (!e || !e.poses.some(COMPTE)) continue;
    const idee: IdeeDeMeubles = { id: ouverte ? `${g.famille}-cuisine` : g.famille, nom: ouverte ? `${g.nom}, avec cuisine` : g.nom, detail: detailDe(piece.meubles, e.poses, g.dit), poses: (e.poses as MeubleDIdee[]).map((m) => tourneDuBonCote(piece, m)), note: e.note };
    if (e.part < BIEN_GARNIE) { maigres.push(idee); continue; }
    if (!neuve(idee)) continue;
    rendues.push(idee);
    yield idee;
  }
  for (const idee of maigres.sort((a, b) => b.note - a.note)) {
    if (!neuve(idee)) continue;
    rendues.push(idee);
    yield idee;
  }
}

/** Les `max` premières, d'un coup : pour le banc et les épreuves. */
export function proposerMeubles(piece: PieceAVivre, { max = 9 }: { max?: number } = {}): IdeeDeMeubles[] {
  const out: IdeeDeMeubles[] = [];
  for (const i of ideesUneAUne(piece)) {
    if (i) out.push(i);
    if (out.length >= max) break;
  }
  return out;
}
