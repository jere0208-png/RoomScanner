/**
 * UN LOGEMENT TOUT PRÊT — studio, deux pièces, trois pièces, meublés, qu'on
 * ouvre d'un appui depuis « Dessiner ». Bâtir un T2 pièce par pièce demandait
 * 110 appuis (essai au banc du 01/01/2027, `docs/qualite/ux.md`).
 *
 * Chaque pièce est vraie : on y entre par une porte, on y voit le jour, les
 * portes s'ouvrent sans rien heurter, chaque meuble se sert. L'installation
 * électrique vient de l'app elle-même (`poserAuxNormes`) : elle suit la norme
 * sans qu'on la recopie ici.
 *
 * Le trait d'une façade est sa face intérieure ; un refend est à son axe, et
 * sa face à `NU`. Quart de tour : 0 dos au sud, 1 à l'ouest, 2 au nord, 3 à l'est.
 */
import { completerAuxNormes, liensApres, poserAuxNormes } from '../geometry/auto';
import { roomParts, totalArea } from '../geometry/floorplan';
import { checkElectrical, fixturePlacement, plansDeTravailParMur, roomInputsOf, wallToRooms } from '../geometry/nfc15100';
import { DE_L_EXEMPLE, NU, assembler, baie, couperLesMurs, meuble, mur, placo, porteur, refend, type Dessin, type PlanPret } from './exemple';

export type CleDeLogement = 'studio' | 't2' | 't3';

/** Un petit jeu au mur : posé pile au nu, l'arrondi le ferait mordre. */
const J = 0.002;

/*
    x →  0      2,3            6,1
   z 0   ┌──────────────────────┐
         │      Séjour-cuisine  │
   3,1   ├───────┐              │
         │ S. eau│              │
   5     └───────┴──────────────┘
*/
const STUDIO = (): Dessin => ({
  walls: couperLesMurs([
    porteur(mur('nord', 0, 0, 6.1, 0)),
    porteur(mur('est', 6.1, 0, 6.1, 5)),
    porteur(mur('sud', 6.1, 5, 0, 5)),
    porteur(mur('ouest', 0, 5, 0, 0)),
    placo(refend('sde-nord', 0, 3.1, 2.3, 3.1)),
    placo(refend('sde-est', 2.3, 3.1, 2.3, 5)),
  ]),
  openings: [
    baie('porte-entree', 'door', 2.5, 5, 3.43, 5, 2.04),
    baie('porte-sde', 'door', 2.3, 3.3, 2.3, 4.03, 2.04),
    baie('fenetre-sejour', 'window', 0.8, 0, 2.2, 0, 1.2, 0.95),
    baie('porte-fenetre', 'window', 3.75, 0, 5.15, 0, 2.15, 0),
  ],
  portes: { 'porte-entree': { dans: 'Séjour-cuisine', pivot: 'a' }, 'porte-sde': { dans: 'Salle d’eau', pivot: 'a' } },
  pieces: [
    { nom: 'Séjour-cuisine', kind: 'sejourCuisine', ici: { x: 4, z: 2 } },
    { nom: 'Salle d’eau', kind: 'bathroom', ici: { x: 1, z: 4 } },
  ],
  objects: [
    // Le coin nuit, tête au mur ouest.
    meuble('lit140', 0.995 + J, 2.28, 1),
    meuble('chevet', 0.175 + J, 1.3, 1),
    // Le salon, dos au lit, la télé en face.
    meuble('tapis', 4, 1.15, 1),
    meuble('canape2', 2.95, 1.15, 1),
    meuble('tableBasse', 4.05, 1.15, 1),
    meuble('meubleTv', 6.1 - 0.21 - J, 0.904, 3),
    meuble('tv', 6.1 - 0.04 - J, 0.904, 3),
    // La cuisine, le long du mur est.
    meuble('fourBas', 6.1 - 0.3 - J, 2.14, 3),
    meuble('plaque', 6.1 - 0.3 - J, 2.742, 3),
    meuble('hotte', 6.1 - 0.25 - J, 2.742, 3),
    meuble('meubleBas', 6.1 - 0.3 - J, 3.344, 3),
    meuble('evier', 6.1 - 0.3 - J, 4.046, 3),
    meuble('frigoBas', 6.1 - 0.3 - J, 4.723, 3),
    meuble('tableRonde', 3.95, 3.1),
    meuble('chaise', 3.95, 2.3, 2),
    meuble('chaise', 3.95, 3.9),
    meuble('armoire2p', 4.05, 5 - 0.29 - J),
    meuble('plante', 0.3, 0.3),
    // La salle d'eau.
    meuble('douche', 0.46, 3.1 + NU + 0.46, 1),
    meuble('meubleVasque', 0.25 + J, 4.55, 1),
    meuble('wc', 1.27, 5 - 0.35 - J),
    meuble('ll', 1.85, 5 - 0.3 - J),
  ],
});

/** L'appartement d'exemple, un rangement à la place de son bureau. */
const T2 = (): Dessin => {
  const ex = DE_L_EXEMPLE();
  const duBureau = (x: number, z: number) => x < 2.6 && z > 4.2;
  return {
    walls: ex.walls,
    openings: ex.openings.filter((o) => o.id !== 'fenetre-bureau'),
    portes: { ...ex.portes, 'porte-bureau': { dans: 'Rangement', pivot: 'a' } },
    pieces: ex.pieces.map((p) => (p.nom === 'Bureau' ? { ...p, nom: 'Rangement', kind: 'cellier' as const } : p)),
    objects: [
      ...ex.objects.filter((o) => !duBureau(o.transform[12], o.transform[14])),
      meuble('dressing', 0.9 + J, 6 - 0.3 - J),
      meuble('etagereMetal', 0.45 + J, 4.2 + NU + 0.21 + J, 2),
      meuble('etagereMetal', 1.352 + J, 4.2 + NU + 0.21 + J, 2),
    ],
  };
};

/*
    x →  0      3        5,4  6,6      10,2
   z 0   ┌────────────────┬──────────────┐
         │ Séjour-cuisine │   Chambre    │
   3     │                ├────┬─────────┤
   4,3   ├───────┬────────┤ WC │Chambre 2│
         │ Bains │  Entrée     │         │
   6,6   └───────┴─────────────┴─────────┘
*/
const T3 = (): Dessin => ({
  walls: couperLesMurs([
    porteur(mur('nord', 0, 0, 10.2, 0)),
    porteur(mur('est', 10.2, 0, 10.2, 6.6)),
    porteur(mur('sud', 10.2, 6.6, 0, 6.6)),
    porteur(mur('ouest', 0, 6.6, 0, 0)),
    porteur(refend('refend', 5.4, 0, 5.4, 4.3)),
    placo(refend('sejour-sud', 0, 4.3, 6.6, 4.3)),
    placo(refend('chambre-sud', 5.4, 3, 10.2, 3)),
    placo(refend('chambre2-ouest', 6.6, 3, 6.6, 6.6)),
    placo(refend('bains-est', 3, 4.3, 3, 6.6)),
  ]),
  openings: [
    baie('porte-entree', 'door', 4.2, 6.6, 5.13, 6.6, 2.04),
    baie('passage', 'opening', 3.5, 4.3, 4.8, 4.3, 2.1, 0, true),
    baie('porte-chambre', 'door', 5.4, 2, 5.4, 2.83, 2.04),
    baie('porte-chambre2', 'door', 6.6, 5.55, 6.6, 6.38, 2.04),
    baie('porte-bains', 'door', 3, 4.6, 3, 5.33, 2.04),
    baie('porte-wc', 'door', 5.65, 4.3, 6.38, 4.3, 2.04),
    baie('fenetre-sejour', 'window', 0.8, 0, 2, 0, 1.2, 0.95),
    baie('porte-fenetre', 'window', 2.7, 0, 4.1, 0, 2.15, 0),
    baie('fenetre-chambre', 'window', 7.1, 0, 8.5, 0, 1.2, 0.95),
    baie('fenetre-chambre2', 'window', 10.2, 4.7, 10.2, 6.1, 1.2, 0.95),
    baie('fenetre-bains', 'window', 0, 5, 0, 5.6, 0.6, 1.55),
  ],
  portes: {
    'porte-entree': { dans: 'Entrée', pivot: 'b' },
    'porte-chambre': { dans: 'Chambre', pivot: 'b' },
    'porte-chambre2': { dans: 'Chambre 2', pivot: 'b' },
    'porte-bains': { dans: 'Salle de bains', pivot: 'a' },
    'porte-wc': { dans: 'Entrée', pivot: 'b' },
  },
  pieces: [
    { nom: 'Séjour-cuisine', kind: 'sejourCuisine', ici: { x: 2.5, z: 2 } },
    { nom: 'Chambre', kind: 'bedroom', ici: { x: 8, z: 1.5 } },
    { nom: 'Chambre 2', kind: 'bedroom', ici: { x: 8.5, z: 5 } },
    { nom: 'Salle de bains', kind: 'bathroom', ici: { x: 1.5, z: 5.5 } },
    { nom: 'WC', kind: 'wc', ici: { x: 6, z: 3.8 } },
    { nom: 'Entrée', ici: { x: 4.5, z: 5.5 } },
  ],
  objects: [
    // La cuisine, le long du mur ouest.
    meuble('fourBas', 0.3 + J, 0.7, 1),
    meuble('plaque', 0.3 + J, 1.302, 1),
    meuble('hotte', 0.25 + J, 1.302, 1),
    meuble('meubleBas', 0.3 + J, 1.904, 1),
    meuble('lv', 0.3 + J, 2.506, 1),
    meuble('evier', 0.3 + J, 3.208, 1),
    meuble('frigo', 0.325 + J, 3.92, 1),
    meuble('tableRepas', 2.05, 2.5, 1),
    meuble('chaise', 1.37, 2.1, 1),
    meuble('chaise', 1.37, 2.9, 1),
    meuble('chaise', 2.73, 2.1, 3),
    meuble('chaise', 2.73, 2.9, 3),
    meuble('tapis', 4, 1.15, 1),
    meuble('canape2', 5.4 - NU - 0.44 - J, 1.15, 3),
    meuble('tableBasse', 3.75, 1.15, 1),
    meuble('fauteuil', 3.75, 2.7),
    meuble('biblio', 1.9, 4.3 - NU - 0.14 - J),
    meuble('plante', 2.75, 3.95),
    // La chambre.
    meuble('lit160', 10.2 - 1.045 - J, 1.56, 3),
    meuble('chevet', 10.2 - 0.175 - J, 0.5, 3),
    meuble('chevet', 10.2 - 0.175 - J, 2.62, 3),
    meuble('armoire', 7.15, 3 - NU - 0.29 - J),
    meuble('commode', 6.1, 0.24 + J, 2),
    // La chambre d'enfant.
    meuble('lit90', 10.2 - 0.995 - J, 3 + NU + 0.48 + J, 3),
    meuble('chevet', 10.2 - 0.175 - J, 4.25, 3),
    meuble('bureau', 10.2 - 0.3 - J, 5.45, 3),
    meuble('fauteuilBureau', 9.25, 5.45, 1),
    meuble('armoire2p', 8.15, 6.6 - 0.29 - J),
    meuble('biblio', 7.4, 3 + NU + 0.14 + J, 2),
    // L'eau.
    meuble('baignoire', 0.85 + J, 6.6 - 0.375 - J),
    meuble('ll', 0.3 + J, 4.3 + NU + 0.3 + J, 2),
    meuble('meubleVasque', 1.15, 4.3 + NU + 0.25 + J, 2),
    meuble('wc', 6, 3 + NU + 0.35 + J, 2),
    meuble('meubleChaussures', 3 + NU + 0.125 + J, 5.95, 1),
  ],
});

export interface Logement {
  cle: CleDeLogement;
  nom: string;
  /** Sous le nom, sur la tuile. */
  sous: string;
}

export const CLES_DES_LOGEMENTS: readonly CleDeLogement[] = ['studio', 't2', 't3'];

const DESSINS: Record<CleDeLogement, () => Dessin> = { studio: STUDIO, t2: T2, t3: T3 };
const faits = new Map<string, PlanPret>();
const garder = (cle: string, faire: () => PlanPret): PlanPret => {
  const deja = faits.get(cle);
  if (deja) return deja;
  const neuf = faire();
  faits.set(cle, neuf);
  return neuf;
};

/** Ses murs, ses baies, ses meubles : de quoi le montrer en petit. */
export const logementNu = (cle: CleDeLogement): PlanPret => garder(cle, () => assembler(DESSINS[cle]()));

/** Le logement entier, son installation comprise : ce qu'on ouvre. */
export const logementPret = (cle: CleDeLogement): PlanPret =>
  garder(`${cle}+`, () => {
    const plan = logementNu(cle);
    const { walls, openings, rooms, objects } = plan;
    const parts = roomParts(walls, rooms);
    const pieces = roomInputsOf(rooms, parts, objects).map((r) => ({
      ...r,
      interieur: parts.find((p) => p.roomId === r.id)?.labelAt ?? { x: 0, z: 0 },
    }));
    // Sans hasard : le même logement porte toujours les mêmes identifiants.
    let n = 0;
    const id = (prefixe: string) => `${cle}-${prefixe}-${++n}`;
    const base = { rooms: pieces, walls, openings, objects: objects as never, id };
    const pose = poserAuxNormes({ ...base, fixtures: [], ceiling: [], placement: new Map() });
    const travail = plansDeTravailParMur(walls, pieces, objects);
    const suite = completerAuxNormes({ ...base, fixtures: pose.fixtures, ceiling: pose.ceiling }, (fx, cl) =>
      checkElectrical(pieces, fx, wallToRooms(pieces), fixturePlacement(fx, walls, pieces), undefined, travail, cl, { walls, openings }),
    );
    const liens = [...pose.liens, ...suite.liens];
    return {
      ...plan,
      fixtures: [...pose.fixtures, ...suite.fixtures],
      ceiling: [...pose.ceiling, ...suite.ceiling].map((c) => ({ ...c, ...liensApres(c, liens) })),
    };
  });

const surface = (cle: CleDeLogement): string => {
  const { walls, rooms } = logementNu(cle);
  return `${Math.round(totalArea(roomParts(walls, rooms))?.area ?? 0)} m²`;
};

/** « T2 » ne se comprend pas partout : le nombre de chambres est dessous. */
export const LOGEMENTS = (): Logement[] => [
  { cle: 'studio', nom: 'Studio', sous: surface('studio') },
  { cle: 't2', nom: 'T2', sous: `1 chambre · ${surface('t2')}` },
  { cle: 't3', nom: 'T3', sous: `2 chambres · ${surface('t3')}` },
];

export const nomDuLogement = (cle: CleDeLogement): string => ({ studio: 'Studio', t2: 'T2', t3: 'T3' })[cle];
