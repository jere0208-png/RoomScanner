/**
 * CE QU'« ANNULER » VIENT DE DÉFAIRE, EN TOUTES LETTRES.
 *
 * Revue experte « Édition 2D » : le bouton « Annuler » restaurait un
 * instantané sans un mot. Quand le changement défait était hors de l'écran
 * (plan zoomé ailleurs) ou discret (une épaisseur, une nature de mur, une
 * hauteur), rien ne bougeait à l'œil : on retouchait « Annuler », et l'on
 * défaisait un geste de trop.
 *
 * Le magasin connaît pourtant la nature de chaque geste : `pushHistory`
 * reçoit une clé (`setWallLength:mur-3`, `epaisseur:mur-3`, `removeWall`…).
 * On la garde dans l'instantané, et cette table la traduit. Le préfixe est
 * ce qui précède le premier « : » ou « - » (`teinte-r1` → `teinte`). Une
 * clé inconnue ne dit pas de bêtise : « dernière retouche ».
 */
import type { ObjectData } from 'react-native-room-scan';
import { estVerrouille } from '../geometry/alignement';
import { accorder, avecArticle, motDeLaPose, type CatalogItem } from '../geometry/catalogue';
import { modeleVu, nomDuMeuble } from '../geometry/furniture';
import { sesCompagnons } from '../geometry/compagnons';
import { nomDansLaPile, type PiecesNommees } from '../geometry/empiles';
import { segLength, type WallSeg } from '../geometry/floorplan';
import { deLaBaie, motDeLaBaie } from '../geometry/menuiseries';
import { posesSur } from '../geometry/posesSurMeubles';
import { sousLePlanDeTravail } from '../geometry/cuisineDessinee';
import { siegesDeLaTable } from '../geometry/tablee';
import { astuce } from '../ui/astuce';
import { pluriel } from '../ui/mots';

const LIBELLES: Record<string, string> = {
  // Murs.
  setWallLength: 'longueur du mur',
  setWallAngle: 'angle du mur',
  move: 'coin du mur',
  moveWall: 'déplacement du mur',
  wallHeight: 'hauteur du mur',
  epaisseur: 'épaisseur du mur',
  natureMur: 'type de mur',
  detacher: 'mur détaché',
  addWall: 'ajout du mur',
  removeWall: 'suppression du mur',
  couperMur: 'mur coupé',
  retour: 'retour de mur retiré',
  // Pièces et niveaux.
  height: 'hauteur sous plafond',
  roomName: 'nom de la pièce',
  moveRoom: 'déplacement de la pièce',
  laisserOuElleEst: 'pièce laissée à sa place',
  resizeRoom: 'dimensions de la pièce',
  resizeRoomSide: 'dimensions de la pièce',
  addRoom: 'ajout de la pièce',
  removeRoom: 'suppression de la pièce',
  duplicateRoom: 'copie de la pièce',
  splitRoom: 'pièce coupée',
  mergeRooms: 'pièces fusionnées',
  redetect: 'pièces recalculées',
  recalerNiveau: 'calage du niveau',
  retirerNiveau: 'suppression du niveau',
  ajouterEtage: 'ajout de l’étage',
  ajouterSousSol: 'ajout du sous-sol',
  completerReleve: 'ajout de la pièce',
  // Les mots de la pastille du scan (voir `ui/refaire`).
  etageRefait: 'étage refait',
  sousSolRefait: 'sous-sol refait',
  niveauRefait: 'niveau refait',
  pieceRefaite: 'pièce refaite',
  comblerTrou: 'trou comblé',
  fermerLaPiece: 'pièce fermée',
  reparer: 'réparation',
  declarerRecoin: 'recoin déclaré',
  north: 'orientation du nord',
  // Portes et fenêtres.
  addOpening: 'pose de l’ouverture',
  removeOpening: 'suppression de l’ouverture',
  dupliquerOuverture: 'copie de l’ouverture',
  opening: 'taille de l’ouverture',
  coterOuverture: 'mesures de l’ouverture',
  deplacerOuverture: 'déplacement de l’ouverture',
  nature: 'type d’ouverture',
  battant: 'sens d’ouverture',
  allege: 'hauteur d’allège',
  coffre: 'coffre du volet',
  volet: 'volets',
  teintePorte: 'teinte des portes',
  // Meubles.
  addObject: 'ajout du meuble',
  mettreAuMur: 'objet au mur',
  copieMeuble: 'copie du meuble',
  copieMeubles: 'copie des meubles',
  removeObject: 'suppression du meuble',
  retirerMeubles: 'meubles retirés',
  moveObject: 'déplacement du meuble',
  resize: 'taille du meuble',
  resizeSide: 'taille du meuble',
  rotate: 'rotation du meuble',
  yaw: 'rotation du meuble',
  objectHeight: 'hauteur du meuble',
  caler: 'meuble calé',
  meridienne: 'côté de la méridienne',
  assemblage: 'assemblage des meubles',
  deplacerMeubles: 'déplacement des meubles',
  alignerMeubles: 'alignement des meubles',
  repartirMeubles: 'répartition des meubles',
  remplacer: 'remplacement du meuble',
  verrou: 'verrou du meuble',
  memeLargeur: 'taille du meuble',
  facade: 'portes du placard',
  ajouterCaisson: 'pose du caisson',
  recollerCaisson: 'caisson recollé',
  // Électricité.
  addFixture: 'pose de l’appareil',
  removeFixture: 'suppression de l’appareil',
  fixture: 'déplacement de l’appareil',
  flip: 'côté de l’appareil',
  separer: 'appareils séparés',
  repeterFixture: 'appareil répété',
  restore: 'appareillage rétabli',
  setFixtureUsage: 'usage de l’appareil',
  fixtureCommand: 'commande de l’appareil',
  normesAuto: 'équipement aux normes',
  constituerLeTableau: 'tableau électrique',
  viderLeTableau: 'tableau vidé',
  detecteurOuverture: 'détecteur',
  deplacerVersLeMur: 'déplacement de l’appareil',
  viderAppareillage: 'suppression des appareils',
  copierEquipement: 'copie des appareils',
  decrireTableau: 'tableau électrique',
  depart: 'circuit du tableau',
  ajouterDepart: 'ajout du circuit',
  retirerDepart: 'suppression du circuit',
  deplacerDepart: 'ordre des circuits',
  // Lampes.
  eclairage: 'pose des lampes',
  retirerLampes: 'suppression de la lampe',
  luminaire: 'modèle de la lampe',
  // Plafond.
  addCeiling: 'pose au plafond',
  removeCeiling: 'suppression au plafond',
  ceiling: 'déplacement au plafond',
  ceilingRow: 'ligne de spots',
  removeCeilingRow: 'suppression de la ligne de spots',
  retirerLaRangee: 'suppression de la rangée',
  ceilingCommand: 'commande du plafond',
  lierPlafond: 'lien au plafond',
  delierPlafond: 'lien au plafond',
  basculerPontage: 'pontage',
  retracerRuban: 'tracé du ruban',
  // Décor.
  peinture: 'peinture',
  teinte: 'teinte',
  sol: 'sol',
  accent: 'mur d’accent',
  ambiance: 'style',
  // Notes, mesures, photos.
  addNote: 'ajout de la note',
  removeNote: 'suppression de la note',
  editNote: 'texte de la note',
  moveNote: 'déplacement de la note',
  addMesure: 'ajout de la mesure',
  removeMesure: 'suppression de la mesure',
  photo: 'photo',
  confirmerLeReleve: 'relevé confirmé',
};

/** Le libellé d'un geste de l'historique, à partir de sa clé. */
export function libelleDuGeste(cle: string | undefined | null): string {
  if (!cle) return 'dernière retouche';
  const prefixe = cle.split(/[:-]/)[0];
  return LIBELLES[prefixe] ?? 'dernière retouche';
}

/** Les meubles d'avant et d'après le geste, et de quoi les nommer. */
export interface MeublesDuRetour {
  avant: readonly ObjectData[];
  apres: readonly ObjectData[];
  sol: number;
  rooms: PiecesNommees;
  /** Les portes et fenêtres, de part et d'autre du même geste. */
  baies?: { avant: readonly WallSeg[]; apres: readonly WallSeg[] };
}

/** Les gestes sur une porte ou une fenêtre : « taille de la porte », pas « de la menuiserie » (vote 61). */
const DES_BAIES: Record<string, string> = {
  addOpening: 'pose',
  removeOpening: 'suppression',
  dupliquerOuverture: 'copie',
  opening: 'taille',
  coterOuverture: 'mesures',
  deplacerOuverture: 'déplacement',
  nature: 'type',
};

function libelleDeLaBaie(quoi: string, { baies, sol }: MeublesDuRetour): string | null {
  const { avant, apres } = baies ?? { avant: [], apres: [] };
  const [la, ici] = [new Set(avant), new Set(apres)];
  // Comme on la voyait avant le geste ; posée, comme elle est venue.
  const touchee = avant.find((o) => !ici.has(o)) ?? apres.find((o) => !la.has(o));
  return touchee ? `${quoi} ${deLaBaie(touchee, sol)}` : null;
}

/** Les gestes qui portent sur des meubles, et le mot qui attend leur nom. */
const DES_MEUBLES: Record<string, string> = {
  addObject: 'ajout',
  mettreAuMur: 'place',
  copieMeuble: 'copie',
  copieMeubles: 'copie',
  removeObject: 'suppression',
  retirerMeubles: 'suppression',
  moveObject: 'déplacement',
  deplacerMeubles: 'déplacement',
  alignerMeubles: 'alignement',
  repartirMeubles: 'répartition',
  resize: 'taille',
  resizeSide: 'taille',
  memeLargeur: 'taille',
  objectHeight: 'hauteur',
  rotate: 'rotation',
  yaw: 'rotation',
  remplacer: 'remplacement',
  verrou: 'verrou',
};

/** « du lit double », « de la table à manger », « de « Buffet de mamie » ». */
function duMeuble(o: ObjectData, tous: readonly ObjectData[], { sol, rooms }: MeublesDuRetour): string {
  if (o.nom) return `de « ${o.nom} »`;
  const le = avecArticle(nomDansLaPile(o, tous, sol, rooms), 'le');
  return le.startsWith('le ') ? `du ${le.slice(3)}` : le.startsWith('les ') ? `des ${le.slice(4)}` : `de ${le}`;
}

/**
 * CE QUI VIENT DE PARTIR, par son nom : la corbeille fait hésiter (trois
 * lecteurs neufs), et « Annuler » ne rassure que si l'on voit ce qu'il rend.
 */
export function phraseDuRetrait(partis: readonly ObjectData[], { tous, sol, rooms }: { tous: readonly ObjectData[]; sol: number; rooms: PiecesNommees }): string {
  const suivent = partis.flatMap((p) => sesCompagnons(p, tous)).filter((o) => !partis.includes(o));
  const table = partis.find((o) => partis.length > 1 && siegesDeLaTable(o, tous).length > 0);
  const chaises = table ? siegesDeLaTable(table, tous).filter((o) => partis.includes(o)).length : 0;
  const verrous = partis.filter(estVerrouille).length;
  const seul = partis.length === chaises + 1 ? table ?? partis[0] : null;
  if (!seul) {
    return `${pluriel(partis.length + suivent.length, 'meuble retiré', 'meubles retirés')}${verrous > 0 ? `, dont ${pluriel(verrous, 'verrouillé')}` : ''}.`;
  }
  const nom = nomDansLaPile(seul, tous, sol, rooms);
  // Ce qui était posé dessus part avec lui : on le dit, « Annuler » le rend aussi.
  const posees = posesSur(seul, tous, sol).filter((o) => !partis.includes(o) && o.modele);
  const avecEux =
    suivent.length > 0 ? `, avec ${enumerer([...suivent, ...posees])}` : posees.length === 0 ? '' : posees.length === 1 ? `, avec ${avecArticle(nomDansLaPile(posees[0], tous, sol, rooms), 'le')}` : `, avec les ${posees.length} objets posés dessus`;
  // Un nom tapé à la main : son genre ne se sait pas.
  const mot = (m: string) => `${seul.nom ? m : accorder(m, nom)}${chaises > 0 ? 's' : ''}`;
  const avec = chaises > 1 ? ` et ses ${pluriel(chaises, 'chaise')}` : chaises === 1 ? ' et sa chaise' : '';
  return `${seul.nom ? `« ${seul.nom} »` : nom}${avec}${verrous > 0 ? ` ${mot('verrouillé')}` : ''} ${mot('retiré')}${avecEux}.`;
}

/**
 * « Table de repas posée : Séjour » — où le meuble touché au catalogue est allé.
 * Un petit objet dit sur quoi ; au sol, qu'il se glisse. `piece` : vide dans
 * un plan d'une seule pièce.
 */
export function phraseDeLaPose(item: Pick<CatalogItem, 'key' | 'label'>, piece: string, pose?: { sur: ObjectData | null; tous?: readonly ObjectData[]; sol?: number }): string {
  const chez = piece ? ` : ${piece}` : '';
  if (!pose) return `${motDeLaPose(item)}${chez}`;
  const { sur } = pose;
  if (sur) {
    // Le lave-linge de la cuisine ne se voit pas : on voit le plan de travail qui le couvre.
    const dessus = sousLePlanDeTravail(sur, pose.tous ?? [sur], pose.sol ?? 0) ? 'Plan de travail' : nomDuMeuble(sur);
    return `${motDeLaPose(item)} sur ${sur.nom ? `« ${sur.nom} »` : avecArticle(dessus, 'le')}${chez}`;
  }
  const mot = accorder('posé', item.label);
  return `${motDeLaPose(item)} au sol${chez}. Glissez-${mot.endsWith('s') ? 'les' : mot === 'posée' ? 'la' : 'le'} sur un meuble.`;
}

/** Rien n'a été posé : le lit, la cuisine portent déjà la leur. */
export const phraseDejaLa = (cle: string): string => (cle === 'teteLit' ? 'Ce lit a déjà une tête de lit.' : 'Cette cuisine a déjà une crédence.');

/** Rien n'a été posé : il ne tiendrait pas, même la pièce vide. `piece` : vide dans un plan d'une seule pièce. */
export const tropGrandPourLaPiece = (piece: string): string => (piece ? `${piece} : trop grand pour cette pièce.` : 'Trop grand pour cette pièce.');
/** La façade a avancé sur lui, et rien ne le laisse reculer. */
export const balconQuiCede = (nom: string): string => `${nom} rétréci : pas la place de le décaler.`;

/** Le mur a bien la longueur tapée, mais une cloison y arrive avant son bout : sa cote à lui s'arrête là. */
export const murEnDeux = (longueur: number): string =>
  `${longueur.toFixed(2).replace('.', ',')}\u00A0m en tout : une cloison coupe ce mur en deux.`;
/** Bougé jusque-là, il ouvrirait une pièce ou écraserait un mur. */
export const MUR_RESTE = 'Mur laissé où il était : là-bas, une pièce voisine s’ouvrirait.';
/** Tiré trop loin : il s'est arrêté avant. */
export const murArrete = (baies: boolean): string => `Mur arrêté là : plus loin, ${baies ? 'ses portes et fenêtres n’y tiendraient plus' : 'une pièce n’aurait plus sa place'}.`;
/** Même réduites, les ouvertures de ce mur n'y tiendraient plus : rien n'a bougé. */
export const BAIES_A_L_ETROIT = 'Rien n’a bougé : trop court pour les portes et fenêtres de ce mur.';
/** Le mur raccourci, l'app a rapproché ses ouvertures, ou les a réduites : on le dit, elles se reprennent au doigt. */
export function motDesBaiesPoussees(glissees: readonly WallSeg[], reduites: readonly WallSeg[], sol: number): string {
  const dire = (l: readonly WallSeg[], un: string, des: string): string => {
    if (l.length === 0) return '';
    const noms = new Set(l.map((o) => (o.type === 'window' ? 'Fenêtres' : o.type === 'door' ? 'Portes' : 'Passages')));
    if (l.length > 1) return noms.size > 1 ? `Ouvertures ${des}.` : `${[...noms][0]} ${noms.has('Passages') ? des.replace('ées', 'és').replace('tes', 'ts') : des}.`;
    const nom = motDeLaBaie(l[0], sol).replace(/^l[ea] /, '');
    return `${nom.charAt(0).toUpperCase()}${nom.slice(1)} ${nom === 'passage' ? un.replace('ée', 'é').replace('te', 't') : un}.`;
  };
  if (reduites.length === 1) return dire(reduites, `réduite à ${segLength(reduites[0]).toFixed(2).replace('.', ',')}\u00A0m`, '');
  // « Rapprochées » : sur le même mur ; une ici, une là, elles se sont décalées.
  const [o, ...autres] = glissees;
  const ligne = o && autres.every((v) => [v.a, v.b].every((p) => Math.abs((p.x - o.a.x) * (o.b.z - o.a.z) - (p.z - o.a.z) * (o.b.x - o.a.x)) < 0.2 * segLength(o)));
  return dire(reduites, '', 'réduites') || dire(glissees, 'décalée', ligne ? 'rapprochées' : 'décalées');
}
/** Une mesure tapée a changé d'autres pièces que la sienne : chacune est nommée. */
export const voisineQuiCede = (noms: readonly string[]): string => {
  const dits = noms.filter(Boolean);
  if (dits.length < noms.length) return 'Des pièces voisines changent aussi de taille.';
  return dits.length === 1 ? `${dits[0]} change aussi de taille.` : `${dits.slice(0, -1).join(', ')} et ${dits[dits.length - 1]} changent aussi de taille.`;
};
/** Plus la place de la porte entre les deux pièces : elle est passée sur le mur d'une autre voisine. */
export const porteQuiPasse = (piece: string, vers: string): string => `Plus la place de la porte : ${piece || 'la pièce'} s’ouvre maintenant sur ${vers || 'la pièce d’à côté'}.`;
/**
 * La longueur tapée couperait des pièces l'une de l'autre, ou ne laisse pas la place de la porte : rien n'a bougé.
 * On dit quoi faire : « Mesures » de `piece`, quand l’app l’offre, y arrive ; sinon, le mur du bout se glisse.
 */
export const longueurInchangee = (longueur: number, tropCourt: boolean, piece?: string): string =>
  tropCourt
    ? `Longueur inchangée : ${longueur.toFixed(2).replace('.', ',')}\u00A0m, c’est moins que l’ouverture de ce mur.`
    : `Longueur inchangée : d’autres pièces tiennent ce mur. ${piece ? `Essayez « Mesures » de ${piece}.` : 'Glissez plutôt le mur du bout.'}`;
/** La même chose, pour « Mesures » d’une pièce. */
export const tailleInchangee = 'Taille inchangée : des pièces voisines se sépareraient.';
/** « Cotes » n'a pas pu garder deux pièces collées : on dit lesquelles, l'une se glisse contre l'autre. */
export const videQuiReste = ([a, b]: readonly string[]): string => (a && b ? `Un vide reste entre ${a} et ${b}.` : 'Un vide reste entre deux pièces.');
/** Rien n'a été posé : il tiendrait, sans ce qui y est déjà. */
export const plusDePlaceDansLaPiece = (piece: string): string => (piece ? `${piece} : plus la place dans cette pièce.` : 'Plus la place dans cette pièce.');

/** Ce que leur meuble a laissé par terre : on ne le cherche pas. Le nom d'un seul, le nombre de plusieurs. */
export function phraseDeLaChute(objets: readonly ObjectData[]): string {
  if (objets.length !== 1) return `${objets.length} objets posés au sol, faute de place.`;
  const [o] = objets;
  return o.nom ? `« ${o.nom} » posé au sol, faute de place.` : `${motDeLaPose({ key: o.modele ?? '', label: nomDuMeuble(o) })} au sol, faute de place.`;
}
export function direLaChute(objets: readonly ObjectData[]): void {
  if (objets.length > 0) astuce(phraseDeLaChute(objets), { icone: 'meubles', famille: 'historique' });
}

/** Ce qui va avec la douche n'a pas trouvé sa place autour d'elle : on dit lequel, il se glisse. */
export const phraseDuMalMis = (objets: readonly ObjectData[]): string =>
  `Plus la place pour ${enumerer(objets)}. Glissez-${objets.length > 1 ? 'les' : accorder('posé', nomDuMeuble(objets[0])) === 'posée' ? 'la' : 'le'} ailleurs.`;
export function direLeMalMis(objets: readonly ObjectData[]): void {
  if (objets.length > 0) astuce(phraseDuMalMis(objets), { icone: 'meubles', famille: 'historique' });
}
/**
 * LA COPIE FAITE SANS EUX : ce qui va avec le meuble et n'avait pas la place à côté de sa
 * copie. Sans ce mot, on cherchait les chaises, le tapis.
 */
export function phraseSansEux(eux: readonly ObjectData[]): string {
  const noms = [...new Set(eux.map((o) => (o.category === 'chair' ? 'les chaises' : avecArticle(nomDuMeuble(o), 'le'))))];
  // Un seul de ses deux chevets manque : ce n'est pas « la » table de chevet.
  if (eux.length === 1 && modeleVu(eux[0]) === 'chevet') noms[0] = avecArticle(nomDuMeuble(eux[0]), 'un');
  else if (noms.length === 1 && eux.length > 1 && modeleVu(eux[0]) === 'chevet') noms[0] = 'les tables de chevet';
  if (noms.length === 1 && noms[0] === 'les chaises') return 'Pas la place pour les chaises : copie faite sans elles.';
  return `Pas la place pour ${noms.length < 2 ? noms[0] : `${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}`} : copie faite sans.`;
}
export function direSansEux(eux: readonly ObjectData[]): void {
  if (eux.length > 0) astuce(phraseSansEux(eux), { icone: 'dupliquer' });
}
/** La douche remplacée par un meuble qui n'en est pas une : ce qui l'habillait part avec elle. */
export function direLesPartis(objets: readonly ObjectData[], defaire: () => void): void {
  if (objets.length === 0) return;
  const mot = objets.length > 1 ? 'retirés' : accorder('retiré', nomDuMeuble(objets[0]));
  const texte = enumerer(objets);
  astuce(`${texte.charAt(0).toUpperCase()}${texte.slice(1)} ${mot} aussi.`, { icone: 'meubles', famille: 'historique', action: { label: 'Annuler', faire: defaire } });
}
/** « le rideau de douche et le tapis de bain ». */
function enumerer(objets: readonly ObjectData[]): string {
  const noms = objets.map((o) => (o.nom ? `« ${o.nom} »` : avecArticle(nomDuMeuble(o), 'le')));
  return noms.length < 2 ? noms[0] ?? '' : `${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}`;
}

/** Mis à la place d'un autre, il entre dans son voisin et rien n'y fait : on dit lequel. */
export function direSurQuoiIlDepasse(o: ObjectData, eux: readonly ObjectData[]): void {
  if (eux.length === 0) return;
  const lui = enumerer([o]);
  const le = o.nom ? 'le' : { posés: 'les', posées: 'les', posée: 'la' }[accorder('posé', nomDuMeuble(o))] ?? 'le';
  astuce(`${lui.charAt(0).toUpperCase()}${lui.slice(1)} dépasse${le === 'les' ? 'nt' : ''} sur ${enumerer(eux)}. Glissez-${le} ailleurs.`, { icone: 'meubles', famille: 'historique' });
}
/** La baignoire du catalogue n'entrait pas : on a pris plus court, et on le dit. */
export function direPlusCourte(w: number): void {
  astuce(`Baignoire de ${w.toFixed(2).replace('.', ',')}\u00a0m, faute de place.`, { icone: 'meubles', famille: 'historique' });
}

/** L'article choisi n'entrait pas : sa plus grande taille qui tient, « Canapé 2 places ». `chez` : la pièce, si elle se dit. */
export const phraseDeLaTaille = (dit: string, chez = ''): string => `${dit}, faute de place${chez ? `\u00a0: ${chez}` : ''}.`;
export function direLaTaille(dit: string): void {
  astuce(phraseDeLaTaille(dit), { icone: 'meubles', famille: 'historique' });
}

/** Plus de place dans sa pièce : la copie est allée à côté. */
export function direLaCopieAilleurs(piece: string): void {
  astuce(`Plus de place ici, copié à côté${piece ? `\u00a0: ${piece}` : ''}.`, { icone: 'dupliquer', famille: 'historique' });
}

/** Lâché sur une étagère qui n'a pas sa place, il n'a pas bougé : on dit pourquoi. */
export function direQueCestPlein(o: ObjectData, plein: ObjectData): void {
  const nom = (x: ObjectData) => (x.nom ? `« ${x.nom} »` : nomDuMeuble(x));
  const sur = plein.nom ? nom(plein) : avecArticle(nom(plein), 'le');
  astuce(`${nom(o)} : pas de place sur ${sur}.`, { icone: 'meubles', famille: 'historique' });
}

/**
 * LESQUELS REVIENNENT. « Déplacement du meuble » ne disait pas lequel, ni que
 * quatre chaises suivaient : avec trente meubles au plan, on cherchait.
 */
export function libelleDuRetour(cle: string, meubles: MeublesDuRetour | null): string {
  const geste = cle.split(/[:-]/)[0];
  if (meubles && DES_BAIES[geste]) return libelleDeLaBaie(DES_BAIES[geste], meubles) ?? libelleDuGeste(cle);
  const quoi = DES_MEUBLES[geste];
  if (!quoi || !meubles) return libelleDuGeste(cle);
  const { avant, apres } = meubles;
  // L'état où ils sont tous : avant une suppression, après un ajout.
  const tous = apres.length >= avant.length ? apres : avant;
  const autres = new Set<ObjectData>(tous === apres ? avant : apres);
  const memes = new Set(avant.length === apres.length ? [] : (tous === apres ? avant : apres).map((o) => o.id));
  const touches = tous.filter((o) => !autres.has(o) && !memes.has(o.id));
  if (touches.length === 0) return libelleDuGeste(cle);
  // Celui du geste, même quand il a poussé son voisin.
  const nomme = cle.slice(cle.indexOf(':') + 1);
  const table = touches.find((o) => touches.length > 1 && siegesDeLaTable(o, tous).length > 0);
  // Un meuble et ce qu'on a posé dessus : c'est lui qu'on nomme.
  const portes = new Set(touches.flatMap((o) => posesSur(o, tous, meubles.sol).filter((x) => touches.includes(x)).map((x) => x.id)));
  if (portes.size > 0) {
    const sans = (l: readonly ObjectData[]) => l.filter((o) => !portes.has(o.id));
    return libelleDuRetour(cle, { ...meubles, avant: sans(avant), apres: sans(apres) });
  }
  const chef = touches.find((o) => o.id === nomme) ?? (touches.length === 1 ? touches[0] : table);
  if (!chef) return `${quoi} de ${touches.length} meubles`;
  const chaises = siegesDeLaTable(chef, tous).filter((o) => touches.includes(o)).length;
  if (chef.id !== nomme && touches.length > chaises + 1) return `${quoi} de ${touches.length} meubles`;
  if (chaises === 0) return `${quoi} ${duMeuble(chef, tous, meubles)}`;
  // Elles ont changé de place, pas de taille.
  const replacees = quoi === 'taille' || quoi === 'remplacement' ? 'place ' : '';
  return `${quoi} ${duMeuble(chef, tous, meubles)} et ${replacees}de ${chaises > 1 ? `ses ${pluriel(chaises, 'chaise')}` : 'sa chaise'}`;
}

/**
 * Le mot qui passe après un appui sur « Annuler » ou « Refaire » : « Annulé :
 * longueur du mur ». Une seule famille (`historique`) : trois appuis rapides
 * ne laissent que le dernier à l'écran (voir `DonneesAstuce.famille`). Rien
 * à dire quand il n'y avait rien à défaire.
 */
export function direLeRetour(sens: 'annule' | 'retabli', cle: string | null, meubles: MeublesDuRetour | null = null): void {
  if (cle === null) return;
  const libelle = libelleDuRetour(cle, meubles);
  astuce(`${sens === 'annule' ? 'Annulé' : 'Rétabli'} : ${libelle}`, {
    icone: sens === 'annule' ? 'undo' : 'redo',
    famille: 'historique',
  });
}
