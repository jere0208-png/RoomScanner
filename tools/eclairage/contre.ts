/**
 * LES PIÈCES DU CONTRE-EXPERT — inventées, écrites sans lire le tirage de
 * l'auteur : ce qu'il n'avait pas pensé à tirer. Même format que son banc, mêmes murs, même lecture du plan.
 * Angles : 0 = dos au mur du haut, 90 = dos au mur de droite, 180 = du bas, 270 = de gauche.
 */
import type { PieceDuBanc } from './logements';

const P = (...v: [number, number][]) => v.map(([x, z]) => ({ x, z }));

export const PIECES: PieceDuBanc[] = [
  // Formes
  { nom: 'Salon L01', forme: P([0, 0], [6.4, 0], [6.4, 3.2], [3.1, 3.2], [3.1, 6.0], [0, 6.0]), portes: [[0, 5.0, 0, 5.83]], fenetres: [[1.0, 0, 2.6, 0], [6.4, 0.8, 6.4, 2.4]], meubles: [['canape3', 1.6, 5.4, 180], ['tableBasse', 1.6, 4.2], ['meubleTv', 0.3, 2.6, 270], ['tableRepas', 4.9, 1.6]] },
  { nom: 'Séjour U02', forme: P([0, 0], [7.2, 0], [7.2, 5.0], [4.9, 5.0], [4.9, 2.6], [2.4, 2.6], [2.4, 5.0], [0, 5.0]), portes: [[3.2, 2.6, 4.03, 2.6]], fenetres: [[0.6, 5.0, 1.8, 5.0], [5.5, 5.0, 6.7, 5.0]], meubles: [['tableRepas', 6.05, 3.2, 90], ['canape2', 0.5, 3.2, 270], ['biblio', 3.2, 0.16], ['biblio', 4.0, 0.16]] },
  { nom: 'Pièce étroite 03', forme: [1.6, 5.8], portes: [[0.3, 5.8, 1.03, 5.8]], fenetres: [[0.3, 0, 1.3, 0]], meubles: [['bureau', 0.32, 1.2, 270]] },
  { nom: 'Grand séjour 04', forme: [11, 7.5], h: 2.7, portes: [[0, 5.5, 0, 6.33]], fenetres: [[1, 0, 4, 0], [6, 0, 10, 0]], meubles: [['canapeAngle', 3.0, 5.5, 180], ['tableBasse', 3.0, 4.0], ['meubleTv', 3.0, 0.4], ['tableExtensible', 8.2, 3.6]] },
  { nom: 'Chambre biaise 05', forme: P([0, 0], [4.2, 0.7], [4.0, 4.1], [0, 3.6]), portes: [[0, 2.6, 0, 3.33]], fenetres: [[1.2, 0.2, 2.6, 0.433]], meubles: [['lit160', 2.95, 2.3, 90], ['armoire', 1.0, 3.35, 187]] },
  { nom: 'Chambre comble 06', forme: [4.6, 3.8], bas: { 0: 1.2 }, h: 2.6, portes: [[3.6, 3.8, 4.33, 3.8]], meubles: [['lit140', 1.6, 2.75, 180], ['commode', 4.3, 1.8, 90]] },
  { nom: 'Bureau comble 07', forme: [3.6, 3.2], bas: { 0: 0.9, 2: 0.9 }, h: 2.4, portes: [[0, 1.3, 0, 2.03]], meubles: [['bureau', 3.25, 1.6, 90]] },
  { nom: 'Séjour gaine 08', forme: P([0, 0], [2.6, 0], [2.6, 0.6], [3.2, 0.6], [3.2, 0], [5.6, 0], [5.6, 4.2], [0, 4.2]), portes: [[0, 3.2, 0, 4.03]], fenetres: [[5.6, 1, 5.6, 3]], meubles: [['canape3', 2.8, 3.7, 180], ['tableBasse', 2.8, 2.6], ['tableRonde', 4.5, 1.2]] },
  { nom: 'Séjour deux baies 09', forme: [5.8, 4.6], portes: [[0, 3.6, 0, 4.43]], fenetres: [[1.2, 0, 4.6, 0], [5.8, 1.0, 5.8, 3.6]], meubles: [['canape3', 2.6, 4.1, 180], ['tableBasse', 2.6, 2.9], ['tableOvale', 4.4, 1.3]] },
  // Cuisines
  { nom: 'Cuisine ouverte 10', forme: [7.4, 4.6], passages: [[0, 1.0, 0, 2.2]], fenetres: [[3.0, 4.6, 6.4, 4.6]], meubles: [['frigo', 0.9, 0.33], ['meubleBas', 1.55, 0.3], ['evier', 2.25, 0.3], ['meubleBas', 2.95, 0.3], ['plaque', 3.55, 0.3], ['meubleBas', 4.15, 0.3], ['ilotRepas', 2.6, 1.95], ['tableRepas', 6.0, 1.6, 90], ['canape2', 5.6, 4.1, 180]] },
  { nom: 'Cuisine 11', forme: [2.4, 3.6], portes: [[0.8, 3.6, 1.53, 3.6]], fenetres: [[0.6, 0, 1.6, 0]], meubles: [['meubleBas', 0.3, 0.9, 270], ['evier', 0.3, 1.6, 270], ['plaque', 0.3, 2.3, 270], ['meubleBas', 2.1, 0.9, 90], ['frigo', 2.07, 2.2, 90], ['meubleHaut', 0.18, 0.9, 270]] },
  { nom: 'Cuisine table au mur 12', forme: [3.2, 3.8], portes: [[2.3, 3.8, 3.03, 3.8]], fenetres: [[3.2, 1.0, 3.2, 2.2]], meubles: [['evier', 0.8, 0.3], ['plaque', 1.5, 0.3], ['meubleBas', 2.1, 0.3], ['frigo', 2.75, 0.33], ['tableRepas', 0.45, 2.4, 270], ['chaise', 1.1, 2.1, 90], ['chaise', 1.1, 2.7, 90]] },
  { nom: 'Cuisine en U 13', forme: [3.0, 3.0], portes: [[1.1, 3.0, 1.83, 3.0]], fenetres: [[1.0, 0, 2.0, 0]], meubles: [['meubleAngle', 0.475, 0.475], ['evierDouble', 1.55, 0.3], ['meubleAngle', 2.525, 0.475, 90], ['plaque', 0.3, 1.3, 270], ['meubleBas', 0.3, 1.9, 270], ['frigo', 2.67, 1.3, 90], ['colonneFour', 2.7, 1.95, 90]] },
  // Tables
  { nom: 'Salle à manger deux tables 14', forme: [6.0, 4.0], portes: [[0, 0.3, 0, 1.13]], fenetres: [[1.5, 0, 4.5, 0]], meubles: [['tableRepas', 1.7, 2.1], ['tableRonde', 4.5, 2.1]] },
  { nom: 'Salle à manger décalée 15', forme: [4.6, 3.8], portes: [[0, 2.8, 0, 3.53]], fenetres: [[4.6, 1.0, 4.6, 2.8]], meubles: [['tableRepas', 2.55, 2.0], ['buffet', 2.3, 0.25]] },
  { nom: 'Séjour table au mur 16', forme: [4.8, 3.9], portes: [[4.8, 3.0, 4.8, 3.73]], fenetres: [[0, 1.0, 0, 2.6]], meubles: [['canape2', 1.2, 3.4, 180], ['tableRepas', 3.9, 0.47], ['meubleTv', 1.2, 0.25]] },
  // Chambres
  { nom: 'Chambre lit en angle 17', forme: [3.0, 3.3], portes: [[2.1, 3.3, 2.83, 3.3]], fenetres: [[3.0, 0.8, 3.0, 1.9]], meubles: [['lit90', 0.5, 1.02], ['commode', 0.26, 2.7, 270], ['bureau', 2.2, 0.32]] },
  { nom: 'Chambre lits jumeaux 18', forme: [3.8, 3.4], portes: [[0.2, 3.4, 0.93, 3.4]], fenetres: [[3.8, 1.0, 3.8, 2.2]], meubles: [['lit90', 1.0, 1.02], ['chevet', 1.9, 0.2], ['lit90', 2.8, 1.02], ['armoire', 2.7, 3.08, 180]] },
  { nom: 'Chambre superposés 19', forme: [2.8, 3.6], portes: [[1.8, 3.6, 2.53, 3.6]], fenetres: [[0.8, 0, 2.0, 0]], meubles: [['litSuperpose', 0.5, 1.5], ['armoire2p', 2.5, 1.2, 90], ['bureauEnfant', 0.5, 3.3, 180]] },
  { nom: 'Chambre 20', forme: [3.5, 3.2], portes: [[0.1, 3.2, 0.83, 3.2]], fenetres: [[0, 1.0, 0, 2.2]], meubles: [['lit160', 1.95, 1.06], ['chevet', 0.85, 0.2], ['chevet', 3.05, 0.2], ['armoireCoulissante', 2.4, 2.85, 180]] },
  { nom: 'Suite 21', forme: [6.2, 4.4], h: 2.6, portes: [[0, 3.4, 0, 4.13]], fenetres: [[2, 0, 4.4, 0]], meubles: [['lit180', 5.1, 2.2, 90], ['chevet', 6.0, 1.0, 90], ['chevet', 6.0, 3.4, 90], ['dressing', 1.6, 4.08, 180], ['fauteuil', 0.6, 0.6, 315], ['commodeLarge', 0.27, 2.0, 270]] },
  // Pièces d'eau
  { nom: 'Salle de bains 22', forme: [3.2, 2.4], h: 2.4, portes: [[0.2, 2.4, 0.93, 2.4]], fenetres: [[0, 0.6, 0, 1.3]], meubles: [['baignoire', 0.95, 0.4], ['doucheItalienne', 2.58, 0.47], ['doubleVasque', 2.93, 1.75, 90], ['wc', 1.7, 2.03, 180]], plafond: [['vmc', 1.9, 1.2]] },
  { nom: 'Salle d’eau 23', forme: [1.6, 2.0], portes: [[0.1, 2.0, 0.83, 2.0]], meubles: [['douche', 0.47, 0.47], ['lavabo', 1.35, 0.9, 90], ['wc', 1.23, 1.6, 90]], plafond: [['vmc', 1.3, 0.2]] },
  { nom: 'WC 24', forme: [0.9, 1.15], portes: [[0.08, 1.15, 0.81, 1.15]], meubles: [['wcSuspendu', 0.45, 0.36]], plafond: [['vmc', 0.45, 0.2]] },
  { nom: 'WC 25', forme: [1.0, 1.8], portes: [[0.15, 1.8, 0.88, 1.8]], meubles: [['wc', 0.5, 0.37], ['laveMains', 0.13, 1.1, 270]] },
  { nom: 'Salle de bains comble 26', forme: [3.0, 2.6], bas: { 0: 1.1 }, h: 2.5, portes: [[2.1, 2.6, 2.83, 2.6]], meubles: [['baignoire', 0.9, 0.4], ['meubleVasque', 0.27, 1.8, 270], ['wc', 2.6, 1.0, 90]] },
  // Circulations
  { nom: 'Couloir coudé 27', forme: P([0, 0], [4.6, 0], [4.6, 3.4], [3.5, 3.4], [3.5, 1.1], [0, 1.1]), portes: [[0, 0.2, 0, 0.93], [1.0, 1.1, 1.73, 1.1], [2.2, 0, 2.93, 0], [3.7, 3.4, 4.43, 3.4]] },
  { nom: 'Couloir 28', forme: [0.95, 6.5], h: 2.4, portes: [[0.1, 0, 0.83, 0], [0, 1.0, 0, 1.73], [0.95, 2.5, 0.95, 3.23], [0, 4.5, 0, 5.23], [0.1, 6.5, 0.83, 6.5]], plafond: [['daaf', 0.47, 3.25]] },
  { nom: 'Entrée 29', forme: [1.9, 2.2], portes: [[0.5, 2.2, 1.4, 2.2], [0, 0.6, 0, 1.33]], meubles: [['portemanteau', 1.6, 0.3], ['meubleChaussures', 1.75, 1.4, 90]] },
  { nom: 'Escalier 30', forme: P([0, 0], [2.1, 0], [2.1, 3.0], [1.0, 3.0], [1.0, 1.0], [0, 1.0]), h: 2.7 },
  { nom: 'Dressing 31', forme: [2.0, 2.6], portes: [[0.6, 2.6, 1.33, 2.6]], meubles: [['dressing', 0.31, 1.0, 270], ['dressing', 1.69, 1.0, 90]] },
  { nom: 'Dressing 32', forme: [1.5, 1.9], portes: [[0.4, 1.9, 1.13, 1.9]], meubles: [['armoire', 0.75, 0.3]] },
  // Hauteurs
  { nom: 'Séjour bas 33', forme: [4.8, 4.0], h: 2.1, portes: [[0, 3.0, 0, 3.83]], fenetres: [[1.4, 0, 3.4, 0]], meubles: [['tableRepas', 3.6, 1.2], ['canape2', 1.4, 3.5, 180], ['tableBasse', 1.4, 2.4]] },
  { nom: 'Séjour haut 34', forme: [5.5, 4.5], h: 4, portes: [[0, 3.4, 0, 4.23]], fenetres: [[1.4, 0, 4.4, 0]], meubles: [['tableExtensible', 3.4, 1.5], ['canape3', 2.2, 4.0, 180], ['tableBasse', 2.2, 2.9]] },
  { nom: 'Entrée haute 35', forme: [2.2, 2.4], h: 4.0, portes: [[0.6, 2.4, 1.5, 2.4]] },
  // Vide, chargé, sans nom
  { nom: 'Pièce 36', forme: [3.3, 2.7], portes: [[0, 1.8, 0, 2.53]], fenetres: [[1, 0, 2.2, 0]] },
  { nom: 'Pièce 37', forme: [5.0, 5.0], portes: [[0, 1.8, 0, 2.53]], fenetres: [[1, 0, 4, 0]] },
  { nom: 'Chambre chargée 38', forme: [3.0, 3.0], portes: [[2.2, 3.0, 2.93, 3.0]], fenetres: [[0.9, 0, 2.0, 0]], meubles: [['lit140', 1.0, 1.8, 270], ['armoire', 0.76, 0.3], ['biblio', 2.84, 0.5, 90], ['commode', 2.74, 1.5, 90], ['bureauEnfant', 0.6, 2.7, 180], ['colonneLinge', 1.8, 0.33]] },
  { nom: 'Studio 39', forme: [4.4, 4.2], portes: [[3.5, 4.2, 4.23, 4.2]], fenetres: [[0, 0.8, 0, 3.0]], meubles: [['convertibleOuvert', 1.1, 3.05, 180], ['tableRonde', 1.5, 0.9], ['evier', 2.9, 0.3], ['plaque', 3.6, 0.3], ['frigoBas', 4.1, 0.3], ['armoire2p', 2.6, 3.85, 180]] },
  // Séjours courants
  { nom: 'Salon 40', forme: [4.5, 3.8], portes: [[4.5, 2.8, 4.5, 3.53]], fenetres: [[0, 1.0, 0, 2.8]], meubles: [['canapeAngle', 2.0, 3.0, 180], ['tableBasse', 2.0, 1.7], ['meubleTv', 2.0, 0.25], ['tv', 2.0, 0.1]] },
  { nom: 'Salon cheminée 41', forme: [5.2, 4.4], portes: [[0, 3.4, 0, 4.13]], fenetres: [[1.4, 4.4, 3.8, 4.4]], meubles: [['cheminee', 2.6, 0.28], ['canape2', 0.5, 1.8, 270], ['canape2', 4.7, 1.8, 90], ['tableBasse', 2.6, 1.8]] },
  { nom: 'Séjour billard 42', forme: [6.0, 4.8], portes: [[0, 3.8, 0, 4.63]], fenetres: [[2, 0, 5, 0]], meubles: [['billard', 3.4, 2.2], ['canape2', 1.2, 4.3, 180]] },
  { nom: 'Bureau 43', forme: [3.0, 2.8], portes: [[0.2, 2.8, 0.93, 2.8]], fenetres: [[1.0, 0, 2.2, 0]], meubles: [['bureau160', 1.6, 0.42], ['fauteuilBureau', 1.6, 1.1, 180], ['armoireBureau', 2.76, 2.0, 90]] },
  { nom: 'Bureau partagé 44', forme: [4.0, 3.4], portes: [[0, 2.5, 0, 3.23]], fenetres: [[1.2, 0, 2.8, 0]], meubles: [['bureau160', 1.4, 1.6, 90], ['bureau160', 2.22, 1.6, 270]] },
  { nom: 'Salon VMC 45', forme: [4.6, 3.8], portes: [[0, 2.8, 0, 3.53]], fenetres: [[1.4, 0, 3.2, 0]], meubles: [['canape3', 2.3, 3.3, 180], ['tableBasse', 2.3, 2.1]], plafond: [['ventilateur', 2.3, 1.9], ['daaf', 0.8, 2.6]] },
  // Divers
  { nom: 'Buanderie 46', forme: [2.2, 1.9], portes: [[1.3, 1.9, 2.03, 1.9]], meubles: [['ll', 0.35, 0.32], ['sl', 1.0, 0.32], ['cumulus', 1.85, 0.3], ['bacLaver', 0.3, 1.2, 270]] },
  { nom: 'Garage 47', forme: [3.4, 6.0], h: 2.3, portes: [[2.4, 6.0, 3.13, 6.0]], meubles: [['voiture', 1.5, 2.9], ['etabli', 1.0, 5.68, 180]] },
  { nom: 'Cellier 48', forme: [1.4, 1.5], portes: [[0.3, 1.5, 1.03, 1.5]], meubles: [['etagereMetal', 0.5, 0.22]] },
  { nom: 'Chambre 49', forme: [4.0, 3.5], portes: [[4.0, 2.6, 4.0, 3.33]], fenetres: [[1.2, 0, 2.8, 0]], meubles: [['lit160', 1.06, 1.7, 270], ['chevet', 0.19, 0.6, 270], ['chevet', 0.19, 2.8, 270], ['armoire', 2.4, 3.18, 180]] },
  { nom: 'Chambre lit au milieu 50', forme: [4.4, 4.2], portes: [[0, 3.2, 0, 3.93]], fenetres: [[4.4, 1.0, 4.4, 2.6]], meubles: [['lit160', 2.2, 2.2], ['commode', 2.2, 0.26]] },
  { nom: 'Séjour parquet 51', forme: [6.0, 3.4], portes: [[0, 1.3, 0, 2.03]], fenetres: [[6.0, 0.7, 6.0, 2.7]], meubles: [['canape3', 1.6, 0.5], ['tableBasse', 1.6, 1.65], ['meubleTv', 1.6, 3.17, 180], ['tableRepas', 4.55, 1.7, 90], ['chaise', 3.8, 1.3, 270], ['chaise', 3.8, 2.1, 270], ['chaise', 5.3, 1.3, 90], ['chaise', 5.3, 2.1, 90]] },
  { nom: 'Véranda 52', forme: [4.0, 2.6], fenetres: [[0.3, 0, 3.7, 0], [0, 0.3, 0, 2.3], [4.0, 0.3, 4.0, 2.3]], portes: [[1.5, 2.6, 2.4, 2.6]], meubles: [['tableRonde', 2.0, 1.2]] },
  { nom: 'Salle de bains vasque sous fenêtre 53', forme: [2.4, 2.2], portes: [[0, 1.4, 0, 2.13]], fenetres: [[0.6, 0, 1.8, 0]], meubles: [['meubleVasque', 1.2, 0.26], ['baignoire', 2.0, 1.3, 90], ['wc', 0.9, 1.83, 180]] },
];

/** SÉJOUR-CUISINE, soixante-douze fois : quatre longueurs, trois largeurs, trois tables, avec et sans îlot. */
export const CUISINES: PieceDuBanc[] = [5.6, 6.4, 7.4, 8.4].flatMap((X) => [3.8, 4.6, 5.4].flatMap((Z) => ['tableRepas', 'tableExtensible', 'tableRonde'].flatMap((table) => [true, false].map((ilot): PieceDuBanc => ({
  nom: `Séjour-cuisine ${X} x ${Z} ${table}${ilot ? ' îlot' : ''}`, forme: [X, Z], passages: [[0, 1, 0, 2.2]], fenetres: [[X - 3.6, Z, X - 0.6, Z]],
  meubles: [['frigo', 0.9, 0.33], ['meubleBas', 1.55, 0.3], ['evier', 2.25, 0.3], ['meubleBas', 2.95, 0.3], ['plaque', 3.55, 0.3], ...(ilot ? [['ilotRepas', 2.6, 1.95] as [string, number, number]] : []), [table, X - 1.4, 1.6, 90], ['canape2', X - 1.8, Z - 0.5, 180]],
})))));
