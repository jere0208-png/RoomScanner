/**
 * LES LOGEMENTS DU BANC D'ÉCLAIRAGE — inventés, jamais un plan de client.
 *
 * Seize logements qui couvrent ce qu'un électricien rencontre : du studio au
 * loft, en L, sous une pente, de travers, vide, plafond bas ou haussmannien.
 * Chaque pièce se dessine en mètres : contour, portes, fenêtres, meubles du
 * catalogue. `piecesDuBanc` en fait un vrai plan, passé par le vrai lecteur.
 */
import type { ObjectData } from 'react-native-room-scan';
import type { CeilingFixture, CeilingKind } from '../../src/geometry/ceiling';
import { catalogItem } from '../../src/geometry/catalogue';
import { planFrameAngle, roomParts, type Pt, type WallSeg } from '../../src/geometry/floorplan';
import type { PlanAEclairer } from '../../src/geometry/pieceAEclairer';

type Seg = [x1: number, z1: number, x2: number, z2: number];
/** Clé du catalogue, centre, angle en degrés (0 : large selon x). */
type Meuble = [cle: string, x: number, z: number, angle?: number];

export interface PieceDuBanc {
  nom: string;
  /** Rectangle `[largeur, profondeur]`, ou contour. */
  forme: [number, number] | Pt[];
  h?: number;
  portes?: Seg[];
  fenetres?: Seg[];
  passages?: Seg[];
  meubles?: Meuble[];
  plafond?: [CeilingKind, number, number][];
  /** Hauteur de certains murs, par rang : une jambette. */
  bas?: Record<number, number>;
}
export interface LogementDuBanc {
  nom: string;
  /** Le logement est de travers dans son relevé (degrés). */
  tourne?: number;
  pieces: PieceDuBanc[];
}

const poly = (...v: [number, number][]): Pt[] => v.map(([x, z]) => ({ x, z }));

export const LOGEMENTS: LogementDuBanc[] = [
  {
    nom: '1 Studio', pieces: [
      { nom: 'Séjour-cuisine', forme: [6.2, 4.1], portes: [[5.2, 4.1, 6.03, 4.1]], fenetres: [[0, 1.2, 0, 2.9]],
        meubles: [['meubleBas', 3.6, 0.3], ['evier', 4.3, 0.3], ['plaque', 5.0, 0.3], ['frigo', 5.7, 0.33], ['meubleHaut', 4.0, 0.18], ['canapeConvertible', 1.5, 3.55, 180], ['tableBasse', 1.5, 2.4], ['tableRonde', 4.2, 2.3], ['meubleTv', 1.5, 0.25]] },
      { nom: 'Salle d’eau', forme: [2.1, 1.9], portes: [[0.2, 1.9, 0.93, 1.9]], meubles: [['douche', 1.6, 0.5], ['meubleVasque', 0.5, 0.27], ['wc', 1.75, 1.5, 270]], plafond: [['vmc', 1.05, 0.3]] },
    ],
  },
  {
    nom: '2 Deux-pièces', pieces: [
      { nom: 'Séjour', forme: [5.2, 3.9], portes: [[0.3, 3.9, 1.13, 3.9]], fenetres: [[5.2, 0.8, 5.2, 3.0]],
        meubles: [['canape3', 3.6, 0.5], ['tableBasse', 3.6, 1.7], ['meubleTv', 3.6, 3.65, 180], ['tableRepas', 1.3, 1.3], ['tableauMural', 3.6, 0.02]] },
      { nom: 'Cuisine', forme: [3.4, 2.4], portes: [[0.2, 2.4, 0.93, 2.4]], fenetres: [[3.4, 0.7, 3.4, 1.7]],
        meubles: [['frigo', 0.35, 0.33], ['meubleBas', 1.0, 0.3], ['evier', 1.7, 0.3], ['plaque', 2.4, 0.3], ['meubleBas', 3.0, 0.3], ['meubleHaut', 1.1, 0.18], ['hotte', 2.4, 0.25], ['meubleHaut40', 1.75, 0.18]], plafond: [['vmc', 2.9, 2.1]] },
      { nom: 'Chambre', forme: [3.6, 3.3], portes: [[2.7, 3.3, 3.43, 3.3]], fenetres: [[0.8, 0, 2.2, 0]],
        meubles: [['lit160', 1.05, 1.6, 90], ['chevet', 0.2, 0.45, 90], ['chevet', 0.2, 2.75, 90], ['armoire', 3.3, 1.2, 270]] },
      { nom: 'Salle d’eau', forme: [2.4, 2.0], portes: [[2.4, 0.3, 2.4, 1.03]], meubles: [['baignoire', 0.85, 1.6], ['meubleVasque', 1.0, 0.27], ['ll', 0.32, 0.32]], plafond: [['vmc', 0.4, 1.0]] },
      { nom: 'WC', forme: [0.95, 1.5], portes: [[0.1, 1.5, 0.83, 1.5]], meubles: [['wc', 0.47, 0.37]], plafond: [['vmc', 0.47, 0.25]] },
      { nom: 'Entrée', forme: [1.4, 3.4], portes: [[0.25, 3.4, 1.15, 3.4], [1.4, 0.4, 1.4, 1.13]], plafond: [['daaf', 0.7, 1.7]] },
    ],
  },
  {
    nom: '3 Maison en L', pieces: [
      { nom: 'Séjour', forme: poly([0, 0], [7.4, 0], [7.4, 3.9], [4.1, 3.9], [4.1, 7.1], [0, 7.1]), portes: [[7.4, 2.9, 7.4, 3.73]], fenetres: [[1.0, 0, 3.4, 0], [0, 4.6, 0, 6.6]],
        meubles: [['canapeAngle', 1.6, 6.2, 180], ['tableBasse', 1.9, 4.6], ['tableExtensible', 5.4, 1.9], ['buffet', 6.0, 0.25]] },
      { nom: 'Cuisine', forme: [4.2, 3.6], portes: [[0, 2.6, 0, 3.33]], fenetres: [[1.4, 0, 2.8, 0]],
        meubles: [['colonneFour', 0.32, 0.32], ['meubleBas', 0.95, 0.3], ['evierDouble', 1.9, 0.3], ['lv', 2.8, 0.3], ['meubleBas80', 3.5, 0.3], ['plaque80', 3.88, 1.1, 90], ['meubleBas80', 3.88, 1.9, 90], ['ilotRepas', 2.0, 2.2]] },
      { nom: 'Couloir', forme: poly([0, 0], [5.6, 0], [5.6, 1.1], [1.1, 1.1], [1.1, 3.4], [0, 3.4]), portes: [[1.6, 1.1, 2.33, 1.1], [3.8, 0, 4.53, 0], [5.6, 0.2, 5.6, 0.93]], plafond: [['daaf', 2.8, 0.55]] },
      { nom: 'Chambre parentale', forme: [4.4, 3.8], portes: [[4.4, 2.8, 4.4, 3.53]], fenetres: [[0, 1.0, 0, 2.6]],
        meubles: [['lit180', 2.2, 1.07], ['chevet', 1.0, 0.2], ['chevet', 3.4, 0.2], ['commodeLarge', 2.2, 3.55]] },
      { nom: 'Dressing', forme: [2.2, 2.6], portes: [[0.7, 2.6, 1.43, 2.6]], meubles: [['dressing', 0.32, 1.1, 90], ['armoire2p', 1.2, 0.3]] },
    ],
  },
  {
    nom: '4 Combles', pieces: [
      { nom: 'Chambre 2', forme: [4.2, 4.0], h: 2.5, bas: { 0: 1.1 }, portes: [[0.4, 4.0, 1.13, 4.0]], fenetres: [[0, 2.4, 0, 3.4]], meubles: [['lit140', 2.6, 2.98, 0], ['commode', 3.7, 0.3]] },
      { nom: 'Bureau', forme: [3.2, 3.0], h: 2.4, bas: { 0: 1.0, 2: 1.0 }, portes: [[0, 1.1, 0, 1.83]], meubles: [['bureau', 2.6, 1.5, 90]] },
      { nom: 'Salle de bains', forme: [2.8, 2.6], h: 2.5, bas: { 0: 1.2 }, portes: [[0.3, 2.6, 1.03, 2.6]], meubles: [['baignoire', 1.4, 0.4], ['doubleVasque', 2.52, 1.7, 90]] },
    ],
  },
  {
    nom: '5 Ancien de travers', tourne: 23, pieces: [
      { nom: 'Salon', forme: poly([0, 0], [5.1, 0.5], [4.8, 4.4], [0, 4.0]), h: 2.9, portes: [[0.5, 4.04, 1.33, 4.11]], fenetres: [[1.2, 0.118, 2.2, 0.216], [3.0, 0.294, 4.0, 0.392]], meubles: [['canape2', 3.4, 3.7, 185], ['cheminee', 0.3, 2.0, 90]] },
      { nom: 'Chambre', forme: poly([0, 0], [3.4, 0], [4.2, 3.6], [0, 3.6]), portes: [[0.3, 3.6, 1.03, 3.6]], fenetres: [[1.0, 0, 2.2, 0]] },
    ],
  },
  {
    nom: '6 Loft', pieces: [
      { nom: 'Pièce de vie', forme: [10.4, 6.2], h: 3.1, portes: [[10.4, 4.8, 10.4, 5.7]], fenetres: [[0.6, 0, 2.6, 0], [3.4, 0, 5.4, 0]],
        meubles: [['canape4', 2.2, 5.6, 180], ['tableBasse', 2.2, 4.2], ['meubleTv', 2.2, 2.4], ['tableExtensible', 5.6, 3.1, 90], ['ilotRepas', 8.4, 2.2], ['meubleBas120', 7.4, 0.3], ['evier', 8.4, 0.3], ['plaque', 9.1, 0.3], ['frigoUs', 9.9, 0.4]] },
      { nom: 'Salle de bains', forme: [3.4, 2.7], h: 2.6, portes: [[2.4, 2.7, 3.13, 2.7]], fenetres: [[0, 0.8, 0, 1.6]], meubles: [['baignoireIlot', 0.8, 2.1], ['doucheItalienne', 2.75, 0.5], ['doubleVasque', 1.2, 0.27]], plafond: [['vmc', 1.9, 0.3]] },
    ],
  },
  {
    nom: '7 Vide avant travaux', pieces: [
      { nom: 'Séjour', forme: [6.0, 4.4], portes: [[0.4, 4.4, 1.23, 4.4]], fenetres: [[6.0, 0.8, 6.0, 1.8], [6.0, 2.6, 6.0, 3.6]] },
      { nom: 'Chambre', forme: [3.3, 3.1], portes: [[2.4, 3.1, 3.13, 3.1]], fenetres: [[0, 0.9, 0, 2.1]] },
      { nom: 'Cuisine', forme: [3.0, 2.8], portes: [[0.2, 2.8, 0.93, 2.8]], fenetres: [[3.0, 0.9, 3.0, 1.9]] },
      { nom: 'Salle de bains', forme: [2.4, 1.9], portes: [[0, 0.9, 0, 1.63]] },
      { nom: 'Pièce 5', forme: [3.0, 2.2], portes: [[0.2, 2.2, 0.93, 2.2]] },
    ],
  },
  {
    nom: '8 Cuisines', pieces: [
      { nom: 'Cuisine couloir', forme: [1.9, 3.8], portes: [[0.5, 3.8, 1.23, 3.8]], fenetres: [[0.5, 0, 1.4, 0]], meubles: [['meubleBas120', 0.3, 0.8, 90], ['evier', 0.3, 1.8, 90], ['plaque', 0.3, 2.5, 90], ['frigo', 0.33, 3.2, 90]] },
      { nom: 'Cuisine', forme: [3.6, 3.2], portes: [[1.4, 3.2, 2.13, 3.2]], fenetres: [[1.2, 0, 2.4, 0]],
        meubles: [['meubleBas120', 0.3, 1.0, 90], ['plaque', 0.3, 1.9, 90], ['meubleBas80', 1.0, 0.3], ['evier', 1.8, 0.3], ['meubleBas80', 2.6, 0.3], ['meubleBas120', 3.3, 1.3, 90], ['meubleHaut120', 0.18, 1.0, 90], ['meubleHaut120', 3.42, 1.3, 90]] },
      { nom: 'Cuisine repas', forme: [4.6, 3.4], portes: [[4.6, 2.4, 4.6, 3.13]], fenetres: [[0, 1.4, 0, 2.6]], meubles: [['frigo', 0.35, 0.33], ['meubleBas120', 1.3, 0.3], ['evier', 2.3, 0.3], ['plaque', 3.0, 0.3], ['meubleBas80', 3.7, 0.3], ['tableRepas', 1.8, 2.3]] },
    ],
  },
  {
    nom: '9 Pièces de service', pieces: [
      { nom: 'Garage', forme: [3.2, 5.6], h: 2.4, portes: [[0.4, 5.6, 2.8, 5.6]] },
      { nom: 'Buanderie', forme: [2.0, 2.3], portes: [[0.2, 2.3, 0.93, 2.3]], meubles: [['ll', 0.35, 0.35], ['sl', 1.0, 0.35]] },
      { nom: 'Cellier', forme: [1.3, 1.6], portes: [[0.2, 1.6, 0.93, 1.6]] },
      { nom: 'Palier', forme: [2.6, 1.9], portes: [[0, 0.4, 0, 1.13], [2.6, 0.4, 2.6, 1.13]], plafond: [['daaf', 1.3, 0.95]] },
    ],
  },
  {
    nom: '10 Plafond occupé', pieces: [
      { nom: 'Chambre', forme: [3.8, 3.4], h: 2.6, portes: [[0.2, 3.4, 0.93, 3.4]], fenetres: [[3.8, 1, 3.8, 2.2]], meubles: [['lit140', 1.9, 1.02], ['chevet', 0.9, 0.2], ['chevet', 2.9, 0.2]], plafond: [['ventilateur', 1.9, 1.7]] },
      { nom: 'Bureau', forme: [3.4, 2.8], portes: [[0.2, 2.8, 0.93, 2.8]], fenetres: [[3.4, 0.8, 3.4, 2.0]], meubles: [['bureau160', 2.9, 1.4, 90], ['biblio', 0.6, 0.16], ['biblio', 1.4, 0.16]], plafond: [['daaf', 1.7, 1.4]] },
      { nom: 'Séjour', forme: [5.6, 4.2], portes: [[0.3, 4.2, 1.13, 4.2]], fenetres: [[5.6, 1, 5.6, 3.2]], meubles: [['canape3', 2.8, 3.7, 180]], plafond: [['daaf', 1.2, 2.1]] },
    ],
  },
  {
    nom: '11 Plafond bas', pieces: [
      { nom: 'Séjour', forme: [5.0, 3.7], h: 2.2, portes: [[0.3, 3.7, 1.03, 3.7]], fenetres: [[1.8, 0, 3.4, 0]], meubles: [['tableRepas', 1.4, 1.6], ['canape2', 4.5, 1.8, 270]] },
      { nom: 'Salle d’eau', forme: [2.0, 1.7], h: 2.15, portes: [[0.2, 1.7, 0.83, 1.7]], meubles: [['douche', 1.5, 0.5], ['lavabo', 0.45, 0.25]] },
    ],
  },
  {
    nom: '12 Haussmannien', pieces: [
      { nom: 'Salon', forme: poly([0, 0], [5.8, 0], [5.8, 4.6], [3.9, 4.6], [3.9, 4.25], [1.9, 4.25], [1.9, 4.6], [0, 4.6]), h: 3.2, portes: [[0, 1.6, 0, 3.0]], fenetres: [[1, 0, 2.1, 0], [3.6, 0, 4.7, 0]], meubles: [['canape3', 5.3, 2.3, 270], ['tableBasse', 3.9, 2.3, 90], ['cheminee', 2.9, 3.95]] },
      { nom: 'Salle à manger', forme: [4.4, 4.4], h: 3.2, portes: [[4.4, 1.5, 4.4, 2.9]], fenetres: [[1.6, 0, 2.8, 0]], meubles: [['tableRonde', 2.2, 2.2], ['buffet', 2.2, 4.15, 180]] },
      { nom: 'Chambre', forme: [4.1, 4.5], h: 3.2, portes: [[0, 3.4, 0, 4.13]], fenetres: [[1.4, 0, 2.6, 0]], meubles: [['lit160', 3.0, 2.2, 90], ['chevet', 3.85, 1.05, 90], ['chevet', 3.85, 3.35, 90], ['biblio', 0.16, 1.2, 90], ['biblio', 0.16, 2.0, 90]] },
    ],
  },
  {
    nom: '13 Enfants', pieces: [
      { nom: 'Chambre enfant', forme: [3.2, 3.0], portes: [[0.2, 3.0, 0.93, 3.0]], fenetres: [[3.2, 0.9, 3.2, 2.0]], meubles: [['litSuperpose', 0.52, 1.05, 0], ['bureauEnfant', 2.6, 0.3]] },
      { nom: 'Chambre bébé', forme: [2.7, 2.9], portes: [[1.8, 2.9, 2.53, 2.9]], fenetres: [[0.8, 0, 1.8, 0]], meubles: [['litBebe', 0.36, 1.2, 0], ['tableLanger', 2.2, 1.2, 90]] },
    ],
  },
  {
    nom: '14 Salles de bains', pieces: [
      { nom: 'Salle de bains', forme: [3.0, 2.3], h: 2.4, portes: [[0, 1.4, 0, 2.13]], fenetres: [[1.2, 0, 1.8, 0]], meubles: [['baignoireDouche', 2.6, 0.9, 90], ['meubleVasque', 0.7, 0.27], ['wcSuspendu', 1.6, 1.93, 180]], plafond: [['vmc', 1.5, 1.15]] },
      { nom: 'Salle d’eau longue', forme: [1.5, 3.2], portes: [[0.35, 3.2, 1.08, 3.2]], meubles: [['doucheItalienne', 0.62, 0.48], ['meubleVasque', 0.27, 1.9, 90], ['wc', 0.37, 2.75, 90]] },
      { nom: 'WC', forme: [0.85, 1.25], portes: [[0.06, 1.25, 0.79, 1.25]], meubles: [['wc', 0.42, 0.37]] },
    ],
  },
  {
    nom: '15 Grandes formes', pieces: [
      { nom: 'Séjour', forme: poly([0, 0], [8.2, 0], [8.2, 5.0], [5.6, 5.0], [5.6, 3.6], [0, 3.6]), portes: [[8.2, 4.0, 8.2, 4.83]], fenetres: [[1.5, 0, 3.9, 0]], meubles: [['tableRepas', 6.8, 1.9, 90], ['canape3', 2.6, 3.1, 180], ['meubleTv', 0.25, 1.4, 90]] },
      { nom: 'Suite', forme: poly([0, 0], [4.6, 0], [4.6, 3.4], [2.2, 3.4], [2.2, 5.0], [0, 5.0]), portes: [[0.6, 5.0, 1.33, 5.0]], fenetres: [[4.6, 0.9, 4.6, 2.3]], meubles: [['lit160', 2.6, 1.07], ['chevet', 1.45, 0.2], ['chevet', 3.75, 0.2], ['armoireCoulissante', 0.34, 3.8, 90]] },
      { nom: 'Balcon', forme: [4.2, 1.3], fenetres: [[1.0, 0, 3.0, 0]] },
      { nom: 'Triangle', forme: poly([0, 0], [4.8, 0], [0, 4.2]), portes: [[0, 2.9, 0, 3.6]] },
    ],
  },
  {
    nom: '16 Circonstances', pieces: [
      { nom: 'Bureau avec écran', forme: [3.2, 2.9], portes: [[2.3, 2.9, 3.03, 2.9]], fenetres: [[0, 0.8, 0, 2.0]], meubles: [['bureau160', 1.7, 0.45], ['ecran', 1.7, 0.2], ['fauteuilBureau', 1.7, 1.2], ['biblio', 3.05, 1.6, 270]] },
      { nom: 'Salon et coin lecture', forme: [5.0, 4.0], portes: [[0, 3.0, 0, 3.73]], fenetres: [[1.6, 0, 3.4, 0]], meubles: [['canape3', 2.4, 3.5, 180], ['tableBasse', 2.4, 2.3], ['fauteuil', 4.5, 0.6, 225], ['biblio', 4.85, 2.0, 270], ['biblio', 4.85, 2.85, 270]] },
      { nom: 'Chambre et bureau', forme: [4.3, 3.4], portes: [[0.3, 3.4, 1.03, 3.4]], fenetres: [[4.3, 1.0, 4.3, 2.4]], meubles: [['lit140', 1.2, 1.0], ['chevet', 0.25, 0.2], ['chevet', 2.15, 0.2], ['bureau', 3.4, 0.35], ['ecran', 3.4, 0.15]] },
      { nom: 'Pièce ronde', forme: Array.from({ length: 16 }, (_, i) => ({ x: 2 + 2 * Math.cos((i * Math.PI) / 8), z: 2 + 2 * Math.sin((i * Math.PI) / 8) })) },
      { nom: 'Salon double hauteur', forme: [5.6, 4.8], h: 5.2, portes: [[0, 3.6, 0, 4.43]], fenetres: [[1.2, 0, 4.4, 0]], meubles: [['canape3', 2.8, 4.2, 180], ['tableBasse', 2.8, 3.0]] },
      { nom: 'Escalier', forme: [1.0, 3.6], h: 2.8, portes: [[0.1, 3.6, 0.9, 3.6]] },
      { nom: 'Cave', forme: [3.4, 2.8], h: 2.05, portes: [[1.2, 2.8, 1.93, 2.8]], meubles: [['etagereMetal', 0.5, 0.25], ['etagereMetal', 1.45, 0.25]] },
      { nom: 'Atelier', forme: [4.6, 3.4], portes: [[4.6, 1.0, 4.6, 1.9]], fenetres: [[0, 1.0, 0, 2.2]], meubles: [['etabli', 1.6, 0.33], ['etagereMetal', 3.4, 0.25], ['velo', 1.2, 3.05]] },
      { nom: 'Terrasse', forme: [5.2, 3.2], fenetres: [[1.4, 0, 3.8, 0]], meubles: [['tableRepas', 2.6, 1.8]] },
      { nom: 'Pièce 7', forme: [3.8, 3.1], portes: [[0, 2.2, 0, 2.93]], fenetres: [[1.2, 0, 2.6, 0]] },
    ],
  },
];

const SOL = -1.3;
let n = 0;

/** Le plan de CETTE pièce, comme le magasin le porterait. */
export function planDuBanc(l: LogementDuBanc, p: PieceDuBanc): PlanAEclairer {
  const a = ((l.tourne ?? 0) * Math.PI) / 180;
  const t = (x: number, z: number): Pt => ({ x: x * Math.cos(a) - z * Math.sin(a), z: x * Math.sin(a) + z * Math.cos(a) });
  const contour = Array.isArray(p.forme[0]) || typeof p.forme[0] === 'number'
    ? poly([0, 0], [p.forme[0] as number, 0], [p.forme[0] as number, p.forme[1] as number], [0, p.forme[1] as number])
    : (p.forme as Pt[]);
  const h = p.h ?? 2.5;
  const seg = (type: WallSeg['type'], [x1, z1, x2, z2]: Seg, haut: number, bas = 0): WallSeg => ({ id: `${type}-${++n}`, type, a: t(x1, z1), b: t(x2, z2), height: haut, yCenter: SOL + bas + haut / 2 });
  const walls = contour.map((q, i) => {
    const r = contour[(i + 1) % contour.length];
    return seg('wall', [q.x, q.z, r.x, r.z], p.bas?.[i] ?? h);
  });
  const rooms = [{ id: 'piece', name: p.nom, wallIds: walls.map((w) => w.id) }];
  const objects = (p.meubles ?? []).map(([cle, x, z, angle = 0]): ObjectData => {
    const m = catalogItem(cle);
    if (!m) throw new Error(`Meuble inconnu au banc : ${cle}`);
    const y = a + (angle * Math.PI) / 180;
    const [c, s] = [Math.cos(y), Math.sin(y)];
    const q = t(x, z);
    return { id: `m-${++n}`, category: m.category, modele: m.key, width: m.w, depth: m.d, height: m.h, transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, q.x, SOL + (m.base ?? 0) + m.h / 2, q.z, 1] } as unknown as ObjectData;
  });
  return {
    walls,
    openings: [
      ...(p.portes ?? []).map((s) => seg('door', s, 2.04)),
      ...(p.fenetres ?? []).map((s) => seg('window', s, 1.2, 0.95)),
      ...(p.passages ?? []).map((s) => seg('opening', s, 2.1)),
    ],
    rooms,
    parts: roomParts(walls, rooms),
    objects,
    fixtures: [],
    ceiling: (p.plafond ?? []).map(([kind, x, z]): CeilingFixture => ({ id: `c-${++n}`, kind, roomId: 'piece', at: t(x, z) })),
    trame: planFrameAngle(walls),
  };
}
