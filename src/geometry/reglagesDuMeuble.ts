/**
 * CE QUI SE RÈGLE SUR UN MEUBLE — ses tailles du commerce, ses matières, ses
 * dessins. Une seule liste, lue par « Décorer », par la fiche du plan et par la
 * pose au mur ; un seul calcul pour l'appliquer.
 */
import type { ObjectData } from 'react-native-room-scan';
import { catalogItem } from './catalogue';
import { BOIS, HOUSSES, METAUX, PLATEAUX } from './matieresAuChoix';
import { LINGE_DE_LIT } from './modeles3d';
import { POTS, SUJETS, type Sujet } from './modelesDeco3d';
import { CREDENCES, CREDENCES_AU_MUR, TETES_DE_LIT, TETE_D_OFFICE, teteEnBois, teteSeule } from './modelesFinitions3d';
import {
  BORNES_ETAGERE,
  PLANCHES,
  POUCES,
  SOUS_LA_TELE,
  cotesDeLaTele,
  hauteurDeLEtagere,
  planDeLEtagere,
  estEnVerre,
  EPAISSEUR_DU_VERRE,
  poucesDeLaTele,
  type PoseDeTele,
} from './modelesReglables3d';
import { avecPrecision, decorFixe, portesDuMeubleHaut, precision, precisionsDe } from './precisions';

/** Jusqu'où un meuble de mur s'étire (m). `null` : il ne se tire pas, il change de taille (une télé, un radiateur). */
export interface BornesDeLargeur {
  min: number;
  max: number;
  /** Rond : il n'a qu'une cote, sa hauteur suit sa largeur. */
  rond?: boolean;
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
  [/^(miroirrond|horloge)$/, { min: 0.2, max: 1.2, rond: true }],
  [/^miroirsoleil$/, { min: 0.3, max: 2, rond: true }],
  [/^miroir/, { min: 0.3, max: 2 }],
  [/^cadresphotos$/, { min: 0.6, max: 2 }],
  [/^(tetelit|credence)$/, { min: 0.4, max: 4 }],
  [/^porteserviettes$/, { min: 0.3, max: 1.2 }],
  [/^portepapier$/, null],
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

// ------------------------------------------------------- ce qui se choisit

/** Un choix d'une rangée : sa valeur écrite, son nom, sa couleur quand il en a une. */
export interface Choix {
  valeur: string;
  nom: string;
  hex?: string;
}

/** Une rangée de la fiche : des choix à toucher, ou un nombre qu'on monte et descend. */
export type Reglage =
  | { sorte: 'choix'; cle: string; nom: string; choix: Choix[]; valeur: string | null }
  | { sorte: 'nombre'; cle: string; nom: string; valeur: number; min: number; max: number; pas: number; unite: string };

export type MeubleARegler = Pick<ObjectData, 'modele' | 'width' | 'depth' | 'height' | 'attributes' | 'teinte'> & { category?: string };

/** Ce qu'un réglage change au meuble. `dessous` : de combien son dessous monte (m). `sansTeinte` : la couleur choisie cachait cette matière. */
export interface Regle {
  modele?: string;
  width: number;
  depth: number;
  height: number;
  attributes: string[];
  dessous: number;
  sansTeinte?: boolean;
}

const cleDe = (modele: string | undefined) => (modele ?? '').replace('sur-mesure:', '').toLowerCase();
const nus = (l: readonly { valeur: string; nom: string; hex: string }[]): Choix[] => l.map(({ valeur, nom, hex }) => ({ valeur, nom, ...(hex ? { hex } : {}) }));
const mots = (...l: [string, string][]): Choix[] => l.map(([valeur, nom]) => ({ valeur, nom }));

const NOM_DU_SUJET: Record<Sujet, string> = { paysage: 'Paysage', formes: 'Formes', botanique: 'Botanique', aplats: 'Aplats', lignes: 'Arc-en-ciel', photo: 'Montagnes', soleil: 'Soleil' };
const IMAGES: Choix[] = SUJETS.map((valeur) => ({ valeur, nom: NOM_DU_SUJET[valeur] }));

/*
  LES MATIÈRES ET LES DESSINS, article par article : la précision écrite, son
  titre, ce qu'on propose, et ce que le modèle est quand on n'a rien choisi.
  Une rangée n'est là que si elle CHANGE l'image (épreuve `reglagesdumeuble`).
*/
const MATIERES: [RegExp, string, string, Choix[], string][] = [
  // Les sièges.
  [/^(canape(2|3|4|angle|courbe|scandinave|modulable|panoramique|convertible)|convertibleouvert|meridienne|banquettelit|fauteuil(scandinave|coque|oreilles|bascule|suspendu|relax)?|chaise)$/, 'Housse', 'Revêtement', nus(HOUSSES), 'tissu'],
  [/^(canapecannele|fauteuilcannele|chaisehoussee|litcapitonne)$/, 'Housse', 'Revêtement', nus(HOUSSES), 'velours'],
  [/^(chaiseluge|tabouretdossier)$/, 'Housse', 'Revêtement', nus(HOUSSES), 'cuir'],
  [/^(canapescandinave|fauteuil(scandinave|bascule)|bureautiroirs|secretaire|chaisecoque|chaisebarreaux|banctable|litbois|litplateforme)$/i, 'Bois', 'Bois', nus(BOIS), ''],
  [/^(chaise|chaisecannee|chaisepliante|banquettelit|fauteuiloreilles|litbaldaquin|tabletreteaux|bureautreteaux|tablerepas|tableronde|tablebasse|boutcanape|storevenitien|tvcadre)$/, 'Bois', 'Bois', nus(BOIS), ''],
  // Les tables.
  [/^(table(treteaux|croisee|metal|cannelee|marbre|bassegalet|bassetambour|sgigognes)|bureau(treteaux|metal))$/, 'Plateau', 'Plateau', nus(PLATEAUX), ''],
  [/^tablebassebloc$/, 'Plateau', 'Plateau', nus(PLATEAUX.filter((p) => p.valeur !== 'verre')), 'marbre'],
  [/^(table(croisee|metal|marbre|sgigognes)|bureaumetal|canapecannele|fauteuil(cannele|coque|suspendu)|chaise(houssee|luge)|tabouretdossier|banctable|litmetal|rideaux|voilage|rideauxdoubles|miroir(arche|galet|ovale|verriere))$/, 'Metal', 'Métal', nus(METAUX), ''],
  // Le lit fait.
  [/^lit(90|120|140|160|180|bois|plateforme|capitonne|metal|baldaquin)$/, 'Linge', 'Linge de lit', Object.entries(LINGE_DE_LIT).map(([valeur, l]) => ({ valeur, nom: l.nom, hex: l.couette })), 'ecru'],
  // La décoration.
  [/^tapis$/, 'Motif', 'Motif', mots(['berbere', 'Berbère'], ['uni', 'Uni'], ['bordure', 'Bordure'], ['rayures', 'Rayures'], ['damier', 'Damier'], ['arches', 'Arches'], ['orient', 'Orient'], ['jute', 'Jute']), 'berbere'],
  [/^tapis(uni|motif|orient|jute|couloir)$/, 'Motif', 'Motif', mots(['uni', 'Uni'], ['bordure', 'Bordure'], ['rayures', 'Rayures'], ['damier', 'Damier'], ['arches', 'Arches'], ['orient', 'Orient'], ['berbere', 'Berbère'], ['jute', 'Jute']), ''],
  [/^tapisrond$/, 'Motif', 'Motif', mots(['cercles', 'Cercles'], ['uni', 'Uni'], ['jute', 'Jute']), 'cercles'],
  [/^(rideaux|rideauxdoubles)$/, 'Etoffe', 'Étoffe', mots(['lin', 'Lin'], ['velours', 'Velours']), 'lin'],
  [/^(rideaux|rideauxdoubles)$/, 'Ouverture', 'Ouverture', mots(['ouverts', 'Ouverts'], ['mi', 'À demi'], ['fermes', 'Fermés']), 'mi'],
  [/^voilage$/, 'Ouverture', 'Ouverture', mots(['ouverts', 'Ouvert'], ['mi', 'À demi'], ['fermes', 'Fermé']), 'fermes'],
  [/^store(enrouleur|bateau)$/, 'Descente', 'Position', mots(['15', 'Relevé'], ['60', 'À demi'], ['100', 'Baissé']), '60'],
  [/^storevenitien$/, 'Descente', 'Position', mots(['25', 'Relevé'], ['60', 'À demi'], ['100', 'Baissé']), '100'],
  [/^(tableaumural|tableauportrait|grandetoile|affiche)$/, 'Sujet', 'Image', IMAGES, ''],
  [/^(tableaumural|tableauportrait|grandetoile|affiche|murdecadres)$/, 'Cadre', 'Cadre', [...nus(BOIS), { valeur: 'laiton', nom: 'Laiton', hex: '#B8925A' }], ''],
  [/^(monstera|palmier|olivier|cactus|sansevieria|ficuslyre)$/, 'Pot', 'Pot', nus(POTS), ''],
  [/^bouquetsec$/, 'Pot', 'Vase', nus(POTS.filter((p) => p.valeur !== 'panier')), ''],
  // La télévision.
  [/^tvcadre$/, 'Ecran', 'À l’écran', [...IMAGES, { valeur: 'eteint', nom: 'Éteint' }], 'paysage'],
  [/^tvpied$/, 'Pied', 'Pied', mots(['ecarte', 'Deux pieds'], ['central', 'Central']), 'ecarte'],
  [/^tv(pied|bras|cadre)?$/, 'BarreDeSon', 'Barre de son', mots(['non', 'Sans'], ['oui', 'Avec']), 'non'],
  // Ce qui finit une pièce.
  [/^tetelit$/, 'Tete', 'Style', nus(TETES_DE_LIT.map((t) => ({ ...t, hex: '' }))), TETE_D_OFFICE],
  [/^credence$/, 'Credence', 'Matière', nus(CREDENCES), 'carreaux'],
  [/^(tablepliante|etagereangle|claustra|paravent)$/, 'Bois', 'Bois', nus(BOIS), ''],
  [/^paravent$/, 'Motif', 'Panneaux', mots(['toile', 'Toile'], ['cannage', 'Cannage'], ['lattes', 'Persiennes']), 'toile'],
  [/^paroidouche$/, 'Paroi', 'Style', mots(['simple', 'Verre clair'], ['verriere', 'Verrière']), 'simple'],
  [/^rideaudouche$/, 'Ouverture', 'Ouverture', mots(['ouverts', 'Ouvert'], ['mi', 'À demi'], ['fermes', 'Fermé']), 'mi'],
  [/^rideaudouche$/, 'Motif', 'Motif', mots(['uni', 'Uni'], ['rayures', 'Rayures']), 'uni'],
  [/^tapisbain$/, 'Motif', 'Motif', mots(['cotes', 'Côtes'], ['bordure', 'Bordure'], ['rayures', 'Rayures']), 'cotes'],
  [/^plaid$/, 'Motif', 'Motif', mots(['uni', 'Uni'], ['rayures', 'Rayures']), 'uni'],
  [/^(paroidouche|rideaudouche)$/, 'Metal', 'Métal', nus(METAUX), 'acier'],
  [/^(porteserviettes|portepapier)$/, 'Metal', 'Métal', nus(METAUX), 'noir'],
  [/^(coussins|plaid)$/, 'Housse', 'Tissu', nus(HOUSSES.filter((h) => h.valeur !== 'cuir')), 'tissu'],
  // L'étagère.
  [/^etagere(flottante|equerres|tablettes|cremaillere|bureau)$/, 'Garniture', 'Dessus', mots(['melange', 'Mélange'], ['livres', 'Livres'], ['plantes', 'Plantes'], ['objets', 'Objets'], ['vide', 'Vide']), 'melange'],
  [/^etagere(flottante|equerres|tablettes|cremaillere|bureau)$/, 'Matiere', 'Matière', nus(PLANCHES), 'chene'],
  [/^etagere(flottante|equerres|tablettes|bureau)$/, 'Support', 'Fixation', mots(['cache', 'Cachée'], ['equerres', 'Équerres métal'], ['equerresbois', 'Équerres bois']), 'cache'],
];

/** Le même article dans une autre taille : il garde sa place et ses choix, il change de nom et de cotes. */
const FRERES: [RegExp, string, Choix[]][] = [
  [/^lit(90|120|140|160|180)$/, 'Couchage', mots(['lit90', '90'], ['lit120', '120'], ['lit140', '140'], ['lit160', '160'], ['lit180', '180'])],
  [/^canape(2|3|4)$/, 'Places', mots(['canape2', '2'], ['canape3', '3'], ['canape4', '4'])],
  [/^bureau(160)?$/, 'Largeur', mots(['bureau', '120 cm'], ['bureau160', '160 cm'])],
];

/** Les tailles du commerce : largeur, et profondeur ou hauteur quand elle suit. En mètres, dans le sens du dessin. */
type Taille = { nom: string; w: number; d?: number; h?: number };
const couchages = (marge: number, long: number): Taille[] => [90, 140, 160, 180, 200].map((l) => ({ nom: String(l), w: l / 100 + marge, d: l < 160 ? long - 0.1 : long }));
const larges = (...l: [string, number, number?][]): Taille[] => l.map(([nom, w, d]) => ({ nom, w, ...(d ? { d } : {}) }));
const ronds = (...l: [string, number][]): Taille[] => l.map(([nom, w]) => ({ nom, w, d: w }));
const formats = (...l: [number, number][]): Taille[] => l.map(([w, h]) => ({ nom: `${w} × ${h}`, w: w / 100, h: h / 100 }));
/** Une largeur et la hauteur qui va avec, nommées comme on les lit sur l'étiquette. */
const cadres = (...l: [number, number][]): Taille[] => l.map(([w, h]) => ({ nom: w === h ? `${w} cm` : `${w} × ${h}`, w: w / 100, h: h / 100 }));
const TAILLES: [RegExp, string, Taille[]][] = [
  [/^(miroirrond|miroirsoleil)$/, 'Taille', cadres([40, 40], [60, 60], [70, 70], [80, 80], [100, 100])],
  [/^horloge$/, 'Taille', cadres([25, 25], [40, 40], [60, 60], [80, 80])],
  [/^miroir$/, 'Taille', cadres([40, 120], [50, 150], [60, 160], [80, 180])],
  [/^miroirarche$/, 'Taille', cadres([50, 120], [60, 150], [80, 170], [90, 190])],
  [/^miroirgalet$/, 'Taille', cadres([50, 70], [70, 95], [90, 120])],
  [/^miroirovale$/, 'Taille', cadres([40, 65], [55, 90], [70, 115])],
  [/^miroirverriere$/, 'Taille', cadres([60, 90], [90, 120], [120, 150], [150, 120])],
  [/^miroirled$/, 'Taille', cadres([60, 80], [80, 60], [100, 70], [120, 70], [140, 80])],
  [/^cadresphotos$/, 'Taille', cadres([75, 32], [100, 42], [140, 59])],
  [/^triptyque$/, 'Taille', cadres([90, 40], [120, 50], [160, 65])],
  [/^tableaublanc$/, 'Taille', cadres([60, 45], [90, 60], [120, 90], [180, 120])],
  [/^meubletvsuspendu$/, 'Longueur', larges(['120 cm', 1.2], ['160 cm', 1.6], ['200 cm', 2], ['240 cm', 2.4])],
  [/^litbois$/, 'Couchage', couchages(0.08, 2.08)],
  [/^litplateforme$/, 'Couchage', couchages(0.24, 2.16)],
  [/^litcapitonne$/, 'Couchage', couchages(0.12, 2.1)],
  [/^litbaldaquin$/, 'Couchage', couchages(0.12, 2.12)],
  [/^litmetal$/, 'Couchage', couchages(0.04, 2.08)],
  [/^canape(courbe|scandinave|cannele)$/, 'Places', larges(['2', 1.55], ['3', 2.1], ['4', 2.65])],
  [/^canapemodulable$/, 'Places', larges(['2', 1.9], ['3', 2.85], ['4', 3.8])],
  [/^(tablerepas|tabletreteaux|tablecroisee|tablemetal)$/, 'Couverts', larges(['4', 1.2, 0.8], ['6', 1.6, 0.9], ['8', 2, 0.95], ['10', 2.4, 1])],
  [/^(tableronde|tablecannelee|tablemarbre)$/, 'Couverts', ronds(['2', 0.8], ['4', 1.1], ['6', 1.35], ['8', 1.6])],
  [/^bureau(treteaux|metal|tiroirs|mural|jeu)$/, 'Largeur', larges(['90 cm', 0.9], ['110 cm', 1.1], ['130 cm', 1.3], ['150 cm', 1.5], ['180 cm', 1.8])],
  [/^tapis(uni|motif|orient|jute|galet)?$/, 'Taille', larges(['170 × 120', 1.7, 1.2], ['230 × 160', 2.3, 1.6], ['290 × 200', 2.9, 2], ['340 × 240', 3.4, 2.4])],
  [/^tapisrond$/, 'Taille', ronds(['120 cm', 1.2], ['160 cm', 1.6], ['200 cm', 2], ['250 cm', 2.5])],
  [/^tapiscouloir$/, 'Longueur', larges(['150 cm', 0.7, 1.5], ['250 cm', 0.8, 2.5], ['350 cm', 0.8, 3.5])],
  [/^(tableaumural|tableauportrait|grandetoile|affiche)$/, 'Format', formats([30, 40], [40, 50], [50, 70], [60, 80], [70, 100], [80, 120], [100, 140])],
  [/^(rideaux|voilage|rideauxdoubles)$/, 'Largeur', larges(['140 cm', 1.4], ['180 cm', 1.8], ['200 cm', 2], ['240 cm', 2.4], ['300 cm', 3])],
  [/^tetelit$/, 'Largeur', larges(['90', 0.96], ['120', 1.26], ['140', 1.46], ['160', 1.66], ['180', 1.86], ['200', 2.06])],
  [/^tapisbain$/, 'Taille', larges(['60 × 40', 0.6, 0.4], ['80 × 50', 0.8, 0.5], ['100 × 60', 1, 0.6], ['120 × 70', 1.2, 0.7])],
  [/^rideaudouche$/, 'Largeur', larges(['90 cm', 0.9], ['120 cm', 1.2], ['170 cm', 1.7], ['200 cm', 2])],
  [/^paroidouche$/, 'Largeur', larges(['70 cm', 0.7], ['80 cm', 0.8], ['90 cm', 0.9], ['120 cm', 1.2], ['140 cm', 1.4])],
  [/^porteserviettes$/, 'Largeur', larges(['45 cm', 0.45], ['60 cm', 0.6], ['80 cm', 0.8])],
  [/^claustra$/, 'Largeur', larges(['60 cm', 0.6], ['90 cm', 0.9], ['120 cm', 1.2], ['180 cm', 1.8], ['240 cm', 2.4])],
  [/^paravent$/, 'Volets', larges(['2', 1], ['3', 1.5], ['4', 2])],
  [/^tablepliante$/, 'Position', larges(['Repliée', 0.3, 0.8], ['Un côté', 0.86, 0.8], ['Ouverte', 1.4, 0.8])],
  [/^etagereangle$/, 'Côté', larges(['30 cm', 0.3, 0.3], ['35 cm', 0.35, 0.35], ['45 cm', 0.45, 0.45])],
  [/^(paniertresse|boiterangement)$/, 'Taille', [{ nom: 'Petit', w: 0.24, d: 0.18, h: 0.13 }, { nom: 'Moyen', w: 0.33, d: 0.26, h: 0.19 }, { nom: 'Grand', w: 0.42, d: 0.32, h: 0.26 }]],
  [/^coussins$/, 'Nombre', larges(['1', 0.44, 0.22], ['2', 0.78, 0.24], ['3', 1.12, 0.24])],
  [/^plaid$/, 'Taille', larges(['Petit', 0.36, 0.3], ['Moyen', 0.46, 0.36], ['Grand', 0.62, 0.36])],
  [/^vaisselle$/, 'Couverts', larges(['1', 0.46, 0.4], ['2', 0.46, 0.72], ['4', 1.06, 0.72], ['6', 1.66, 0.72], ['8', 2.26, 0.72])],
  [/^store/, 'Largeur', larges(['60 cm', 0.6], ['90 cm', 0.9], ['120 cm', 1.2], ['150 cm', 1.5], ['180 cm', 1.8])],
];

/** Les tailles du commerce d'un modèle, s'il en a. */
export const taillesDuModele = (cle: string): readonly Taille[] => TAILLES.find(([r]) => r.test(cle.toLowerCase()))?.[2] ?? [];

const poseDe = (m: string): PoseDeTele | null => (m === 'tv' ? 'mur' : m === 'tvpied' ? 'pied' : m === 'tvbras' ? 'bras' : m === 'tvcadre' ? 'cadre' : null);
export const estUneEtagere = (m: string) => /^etagere(flottante|equerres|tablettes|cremaillere|bureau)$/.test(m);
const estUnMeubleHaut = (m: string) => /^meublehaut/.test(m);
/** Un meuble haut de cuisine (m) : sa largeur est celle qu'on étire déjà au mur. */
const BORNES_MEUBLE_HAUT = {
  Largeur: { ...bornesDeLargeur('meubleHaut')!, pas: 0.05 },
  Hauteur: { min: 0.3, max: 1.2, pas: 0.05 },
  Profondeur: { min: 0.2, max: 0.6, pas: 0.01 },
};
const cm = (v: number) => Math.round(v * 1000) / 10;
const nombre = (cle: string, nom: string, v: number, b: { min: number; max: number; pas: number }): Reglage => ({ sorte: 'nombre', cle, nom, valeur: cm(v), min: cm(b.min), max: cm(b.max), pas: cm(b.pas), unite: 'cm' });
const proche = (a: number, b: number) => Math.abs(a - b) < 0.016;
/** Un tableau couché se choisit dans les mêmes formats, tournés. Un tapis posé dans l'autre sens aussi. */
const tourne = (o: MeubleARegler, t: Taille): Taille =>
  t.h !== undefined && o.width > o.height && /^(tableau(mural|portrait)|grandetoile|affiche)$/.test(cleDe(o.modele)) ? { ...t, w: t.h, h: t.w } : t.d !== undefined && !/couloir/.test(cleDe(o.modele)) && o.depth > o.width && t.w > t.d && /^tapis/.test(cleDe(o.modele)) ? { ...t, w: t.d, d: t.w } : t;

/** Un lit fait, à une ou deux places, relevé ou du catalogue : il prend une autre tête, à sa largeur. */
export const porteUneTete = (o: MeubleARegler): boolean => {
  const m = cleDe(o.modele);
  return m ? /^lit(90|120|140|160|180|coffre|bois|plateforme|capitonne|metal|baldaquin)$/.test(m) : /^bed$/i.test(o.category ?? '') && o.width >= 0.8 && o.depth >= 1.45;
};
/** Ce qui appelle une crédence au mur derrière lui (voir `revetements`). */
export const aUneCredence = (o: MeubleARegler): boolean => {
  const m = cleDe(o.modele);
  return (m ? /^(evier(double)?|plaque(80)?|fourbas|fouretplaque)$/.test(m) : /^(stove|cooktop|oven)$/i.test(o.category ?? '')) && o.height >= 0.75 && o.height <= 1.1;
};
/** Une tête de lit qu'on voit au-dessus des oreillers (m). */
const TETE_HAUTE = 1.15;

/** Tout ce qui se choisit sur ce meuble, du plus gros au plus fin. Vide pour ce qui n'a pas de variante. */
export function reglagesDuMeuble(o: MeubleARegler): Reglage[] {
  const m = cleDe(o.modele);
  const dits = precisionsDe(o.modele, o.attributes);
  const liste: Reglage[] = [];
  const pose = poseDe(m);
  if (pose) {
    const p = poucesDeLaTele(o.width, pose);
    liste.push({ sorte: 'choix', cle: 'Pouces', nom: 'Diagonale', choix: POUCES.map((n) => ({ valeur: String(n), nom: `${n}″` })), valeur: String(POUCES.find((n) => Math.abs(n - p) <= 1) ?? '') || null });
  }
  for (const [r, nom, choix] of FRERES) if (r.test(m)) liste.push({ sorte: 'choix', cle: 'Modele', nom, choix, valeur: choix.find((c) => c.valeur.toLowerCase() === m)?.valeur ?? null });
  for (const [r, nom, tailles] of TAILLES) {
    if (!r.test(m)) continue;
    const prise = tailles.find((t) => {
      const v = tourne(o, t);
      return proche(v.w, o.width) && (v.d === undefined || proche(v.d, o.depth)) && (v.h === undefined || proche(v.h, o.height));
    });
    liste.push({ sorte: 'choix', cle: 'Taille', nom, choix: tailles.map((t) => ({ valeur: t.nom, nom: t.nom })), valeur: prise?.nom ?? null });
  }
  if (estUneEtagere(m)) {
    const plan = planDeLEtagere(o.depth, o.height, dits);
    const B = BORNES_ETAGERE;
    liste.push({ sorte: 'nombre', cle: 'Tablettes', nom: 'Tablettes', valeur: plan.tablettes, min: 1, max: B.tablettes.max, pas: 1, unite: '' });
    liste.push(nombre('Longueur', 'Longueur', o.width, { ...B.longueur, min: m === 'etagerecremaillere' ? 0.4 : B.longueur.min }));
    if (plan.tablettes > 1) liste.push(nombre('Ecart', 'Écart', plan.ecart, B.ecart));
    liste.push(nombre('Profondeur', 'Profondeur', o.depth, B.profondeur), nombre('Epaisseur', 'Épaisseur', plan.epaisseur, estEnVerre(dits) ? EPAISSEUR_DU_VERRE : B.epaisseur));
  }
  if (estUnMeubleHaut(m)) {
    const p = portesDuMeubleHaut(o.width, dits);
    if (p.max > p.min) liste.push({ sorte: 'nombre', cle: 'Portes', nom: 'Portes', valeur: p.nombre, min: p.min, max: p.max, pas: 1, unite: '' });
    const B = BORNES_MEUBLE_HAUT;
    liste.push(nombre('Largeur', 'Largeur', o.width, B.Largeur), nombre('Hauteur', 'Hauteur', o.height, B.Hauteur), nombre('Profondeur', 'Profondeur', o.depth, B.Profondeur));
  }
  if (porteUneTete(o)) {
    const tete = precision(dits, 'Tete');
    liste.push({ sorte: 'choix', cle: 'Tete', nom: 'Tête de lit', choix: [{ valeur: 'origine', nom: 'D’origine' }, ...TETES_DE_LIT.map(({ valeur, nom }) => ({ valeur, nom }))], valeur: tete ?? 'origine' });
  }
  for (const [r, cle, nom, choix, defaut] of MATIERES) {
    if (!r.test(m)) continue;
    const v = cle === 'Tete' ? teteSeule(precision(dits, cle), precision(dits, 'Housse')) : precision(dits, cle) ?? defaut;
    liste.push({ sorte: 'choix', cle, nom, choix, valeur: choix.some((c) => c.valeur === v) ? v : null });
  }
  if (porteUneTete(o) || m === 'tetelit') {
    const tete = m === 'tetelit' ? teteSeule(precision(dits, 'Tete'), precision(dits, 'Housse')) : precision(dits, 'Tete');
    const deja = (cle: string) => liste.some((r) => r.cle === cle);
    if (teteEnBois(tete) && !deja('Bois')) liste.push({ sorte: 'choix', cle: 'Bois', nom: 'Bois de la tête', choix: nus(BOIS), valeur: precision(dits, 'Bois') ?? 'chene' });
    else if (tete && !teteEnBois(tete) && !deja('Housse')) liste.push({ sorte: 'choix', cle: 'Housse', nom: 'Revêtement de la tête', choix: nus(HOUSSES), valeur: precision(dits, 'Housse') ?? 'tissu' });
  }
  if (aUneCredence(o)) {
    const c = precision(dits, 'Credence');
    liste.push({ sorte: 'choix', cle: 'Credence', nom: 'Crédence au mur', choix: [{ valeur: 'office', nom: 'Accordée à la cuisine' }, { valeur: 'assortie', nom: 'Assortie au sol' }, ...nus(CREDENCES_AU_MUR), { valeur: 'sans', nom: 'Sans crédence' }], valeur: c ?? 'office' });
  }
  const support = precision(dits, 'Support');
  if (estUneEtagere(m) && (support === 'equerres' || support === 'cremaillere')) {
    liste.push({ sorte: 'choix', cle: 'Metal', nom: 'Métal', choix: nus(METAUX), valeur: precision(dits, 'Metal') ?? 'noir' });
  }
  return liste;
}

/**
 * CE QU'UN MEUBLE PORTE, et qui se choisit comme un objet : la crédence derrière
 * le plan de travail, la tête du lit. `ote` : le choix qui l'enlève, elle seule.
 */
export type Habillage = 'Credence' | 'Tete';
export const HABILLAGES: Record<Habillage, { article: string; nom: string; note: string; ote: string }> = {
  Credence: { article: 'credence', nom: 'Crédence', note: 'Derrière le plan de travail', ote: 'sans' },
  Tete: { article: 'teteLit', nom: 'Tête de lit', note: 'À la largeur du lit', ote: 'origine' },
};
/** Ses réglages à elle, sans ceux du meuble qui la porte. */
export const reglagesDeLHabillage = (o: MeubleARegler, quoi: Habillage): Reglage[] =>
  reglagesDuMeuble(o).filter((r) => r.cle === quoi || (quoi === 'Tete' && / de la tête$/.test(r.nom)));

/** Une couleur choisie couvre le bois ou le plateau : choisir une matière rend la sienne au meuble. */
const couvre = (m: string, cle: string) =>
  cle === 'Plateau' || cle === 'Cadre' || (cle === 'Matiere' && estUneEtagere(m)) || (cle === 'Pot') || (cle === 'Metal' && /^miroir/.test(m)) || (cle === 'Bois' && !MATIERES.some(([r, c]) => c === 'Housse' && r.test(m)));
export const laTeinteCouvre = (modele: string | undefined, cle: string): boolean => couvre(cleDe(modele), cle);

/**
 * LE MEUBLE, UN RÉGLAGE CHANGÉ. Une télé garde le centre de son écran, une
 * étagère son bas, un tableau son milieu : ce qu'on regarde ne saute pas.
 */
export function appliquerLeReglage(o: MeubleARegler, cle: string, valeur: string | number): Regle {
  const m = cleDe(o.modele);
  const attributes = [...(o.attributes ?? [])];
  const meme: Regle = { width: o.width, depth: o.depth, height: o.height, attributes, dessous: 0 };
  const au = (v: number) => Math.round(v * 1000) / 1000;
  const pose = poseDe(m);
  if (pose && (cle === 'Pouces' || cle === 'BarreDeSon')) {
    const avait = precision(attributes, 'BarreDeSon') === 'oui';
    const barre = cle === 'BarreDeSon' ? valeur === 'oui' : avait;
    const t = cotesDeLaTele(cle === 'Pouces' ? Number(valeur) : poucesDeLaTele(o.width, pose), pose, barre);
    // L'écran est en haut de la caisse, la barre dessous : c'est lui qu'on garde en place.
    const sous = (b: boolean) => (b && pose !== 'pied' ? SOUS_LA_TELE : 0);
    const dessous = pose === 'pied' ? 0 : au((o.height + sous(avait)) / 2 - (t.h + sous(barre)) / 2);
    return { ...meme, width: cle === 'Pouces' ? t.w : o.width, depth: t.d, height: t.h, dessous, attributes: cle === 'Pouces' ? attributes : avecPrecision(attributes, cle, barre ? 'oui' : null) };
  }
  if (cle === 'Credence') return { ...meme, attributes: avecPrecision(attributes, cle, valeur === 'office' ? null : valeur) };
  if (cle === 'Tete' && m !== 'tetelit') {
    // Le lit garde sa hauteur d'avant sous la main : « D'origine » la lui rend.
    const avant = precision(attributes, 'HautDOrigine');
    if (valeur === 'origine') {
      const nu = avecPrecision(avecPrecision(attributes, cle, null), 'HautDOrigine', null);
      const height = avant ? Number(avant) / 1000 : o.height;
      return { ...meme, attributes: nu, height, dessous: 0 };
    }
    // Il a déjà la sienne : un autre style garde la hauteur qu'on lui a choisie.
    if (avant) return { ...meme, attributes: avecPrecision(attributes, cle, valeur) };
    return { ...meme, attributes: avecPrecision(avecPrecision(attributes, 'HautDOrigine', Math.round(o.height * 1000)), cle, valeur), height: Math.max(o.height, TETE_HAUTE) };
  }
  if (cle === 'Modele') {
    const neuf = catalogItem(String(valeur));
    const vieux = catalogItem(o.modele ?? '');
    if (!neuf) return meme;
    // Une cote qu'on a changée à la main est un choix : seules celles du catalogue passent à celles du nouveau.
    const choisie = (v: number, du: number | undefined, au: number) => (du !== undefined && !proche(v, du) ? v : au);
    const tete = precision(attributes, 'Tete') ? avecSaTete(o, neuf.h) : null;
    return { ...meme, modele: neuf.key, width: neuf.w, depth: choisie(o.depth, vieux?.d, neuf.d), height: tete?.height ?? choisie(o.height, vieux?.h, neuf.h), attributes: tete?.attributes ?? attributes };
  }
  if (cle === 'Taille') {
    const t = TAILLES.find(([r]) => r.test(m))?.[2].find((x) => x.nom === valeur);
    if (!t) return meme;
    const v = tourne(o, t);
    const height = v.h ?? o.height;
    // « 140 » dit une largeur : un lit qu'on a allongé à la main garde sa longueur.
    const allonge = /^lit/.test(m) && ![catalogItem(o.modele ?? '')?.d, ...(TAILLES.find(([r]) => r.test(m))?.[2].map((x) => x.d) ?? [])].some((d) => d !== undefined && proche(d, o.depth));
    return { ...meme, width: au(v.w), depth: au(allonge ? o.depth : v.d ?? o.depth), height: au(height), dessous: au((o.height - height) / 2) };
  }
  if (estUneEtagere(m)) {
    const avant = precisionsDe(o.modele, attributes);
    const plan = planDeLEtagere(o.depth, o.height, avant);
    const v = Number(valeur) / 100;
    const haute = (attrs: string[], depth = o.depth, ecart = plan.ecart || 0.28): Regle => ({
      ...meme,
      depth,
      attributes: attrs,
      height: au(hauteurDeLEtagere(depth, precisionsDe(o.modele, attrs), ecart)),
    });
    if (cle === 'Longueur') {
      // Elle pousse des deux côtés : ce qui est posé reste où il est sur le mur.
      return { ...meme, width: au(v), attributes: decorFixe(attributes, (v - o.width) / 2) };
    }
    if (cle === 'Profondeur') return haute(attributes, au(v));
    if (cle === 'Ecart') return haute(attributes, o.depth, v);
    if (cle === 'Epaisseur') return haute(avecPrecision(attributes, 'Epaisseur', Math.round(v * 1000)));
    if (cle === 'Tablettes') {
      // À une seule planche il n'y a plus d'écart : on retient celui qu'on avait, pour la suivante.
      const garde = Number(precision(attributes, 'Ecart')) / 1000;
      const ecart = plan.ecart || garde || 0.28;
      const autant = avecPrecision(avecPrecision(attributes, 'Tablettes', Number(valeur)), 'Ecart', Number(valeur) === 1 && (plan.ecart || garde) ? Math.round(ecart * 1000) : null);
      return haute(autant, o.depth, ecart);
    }
    if (cle === 'Support' || cle === 'Garniture') return haute(avecPrecision(attributes, cle, valeur));
  }
  // Son dessous ne bouge pas : il grandit vers le plafond, et la crédence garde sa place.
  if (estUnMeubleHaut(m) && cle in BORNES_MEUBLE_HAUT) return { ...meme, [{ Largeur: 'width', Hauteur: 'height', Profondeur: 'depth' }[cle]!]: au(Number(valeur) / 100) };
  return { ...meme, attributes: avecPrecision(attributes, cle, valeur), ...(o.teinte && couvre(m, cle) ? { sansTeinte: true } : {}) };
}

/**
 * LA TÊTE CHOISIE PASSE AU LIT SUIVANT, à sa hauteur : un autre couchage la rabaissait
 * de 1,15 m à 0,90. Un lit plus haut qu'elle, à baldaquin, garde la sienne.
 */
function avecSaTete(o: MeubleARegler, origine: number): { attributes: string[]; height: number } {
  const avant = precision(o.attributes, 'HautDOrigine');
  const attributes = avecPrecision(o.attributes, 'HautDOrigine', Math.round(origine * 1000));
  // À la hauteur du lit qu'il remplace, personne ne l'a choisie.
  const choisie = avant && proche(Number(avant) / 1000, o.height) ? TETE_HAUTE : o.height;
  return { attributes, height: origine > TETE_HAUTE ? Math.max(origine, choisie) : choisie };
}

/** Un lit pour un autre : `item` garde la tête, son style, sa matière et sa hauteur. `null` : rien à garder. */
export function teteQuiReste(o: MeubleARegler, item: { key: string; h: number }): { attributes: string[]; height: number } | null {
  const tete = precision(o.attributes, 'Tete');
  if (!tete || !porteUneTete(o) || !porteUneTete({ ...o, modele: item.key })) return null;
  const sien = (modele: string | undefined, cle: string) => MATIERES.some(([r, c]) => c === cle && r.test(cleDe(modele)));
  const gardees = (o.attributes ?? []).filter((a) => /^(Tete|HautDOrigine):/i.test(a) || (/^(Housse|Bois):/i.test(a) && !sien(o.modele, a.slice(0, a.indexOf(':'))) && !sien(item.key, a.slice(0, a.indexOf(':')))));
  const r = avecSaTete({ ...o, attributes: gardees }, item.h);
  return { attributes: [...sansLesChoix(o.attributes), ...r.attributes], height: r.height };
}

/** Les précisions qu'on a choisies pour un meuble : elles ne passent pas à celui qui le remplace. */
const CHOISIES = new Set([...MATIERES.map(([, cle]) => cle), 'Metal', 'Tete', 'HautDOrigine', 'Tablettes', 'Epaisseur', 'Ecart', 'Decor', 'Portes'].map((c) => c.toLowerCase()));
export const sansLesChoix = (attributs: readonly string[] | undefined): string[] =>
  (attributs ?? []).filter((a) => !CHOISIES.has(a.slice(0, a.indexOf(':')).toLowerCase()));
