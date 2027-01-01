/**
 * CE QUE COÛTE L'OUVERTURE DE LA 3D SUR UN VRAI IPHONE — l'essai sur un appareil
 * simulé ne le dit pas. Trois nombres par ouverture : le plus long gel de l'écran,
 * le délai de la première image, et ce qui a levé le voile.
 *
 * Ils restent sur l'iPhone, le temps de la session, et ne partent QUE dans le
 * diagnostic que la personne envoie elle-même (voir `ouverturesAEnvoyer`).
 */
import { commencerLaVeille, finirLaVeille } from 'react-native-room-scan';

export interface Ouverture3d {
  /** `maquette` : elle se prépare sous le plan ; `3d` : de l'appui à la maquette ; `visite`. */
  quoi: 'maquette' | '3d' | 'visite';
  /** Le plus long gel de l'écran (ms). */
  gel: number;
  /** De l'ouverture à la première image (ms) ; rien si l'on est parti avant. */
  image: number | null;
  /** Ce qui a découvert la vue : son image, le délai de secours, ou rien. */
  leve: 'image' | 'secours' | 'quittee';
}

export interface Suivi3d {
  /** La première image est là. */
  image: () => void;
  /** Le délai de secours a découvert la vue ; l'image, elle, est encore attendue. */
  secours: () => void;
  /** La vue s'en va. Sans effet si l'image était venue. */
  quitter: () => void;
}

/** Assez pour comparer, trop peu pour raconter une journée. */
export const OUVERTURES_GARDEES = 12;
let gardees: Ouverture3d[] = [];
let rang = 0;

/** Suit une ouverture, commencée à `debut` (`Date.now()`). */
export function suivreOuverture(quoi: Ouverture3d['quoi'], debut = Date.now()): Suivi3d {
  const id = ++rang;
  const suivie = typeof commencerLaVeille === 'function' && commencerLaVeille(id);
  let leve: Ouverture3d['leve'] = 'quittee';
  let fini = !suivie;
  const finir = (image: number | null) => {
    if (fini) return;
    fini = true;
    finirLaVeille(id, (gel) => {
      // L'app est passée au fond : ces nombres ne diraient rien.
      require('../atelier').noter(`OUVERTURE ${quoi} gel ${gel} image ${image} leve ${leve}`);
      if (gel !== null) gardees = [...gardees, { quoi, gel, image, leve }].slice(-OUVERTURES_GARDEES);
    });
  };
  return {
    image: () => {
      if (leve !== 'secours') leve = 'image';
      finir(Date.now() - debut);
    },
    secours: () => {
      if (!fini) leve = 'secours';
    },
    quitter: () => finir(null),
  };
}

export const ouvertures3d = (): readonly Ouverture3d[] => gardees;

/** Pour le diagnostic. `seul` : personne ne l'a demandé, c'est une panne qui se signale ; rien ne part. */
export const ouverturesAEnvoyer = (seul = false): { ouvertures3d?: readonly Ouverture3d[] } =>
  seul || gardees.length === 0 ? {} : { ouvertures3d: gardees };

const s = (ms: number) => (ms / 1000).toFixed(1).replace('.', ',');

/** Les lignes de la fenêtre « Diagnostic ». */
export const phrasesDesOuvertures = (): string[] =>
  gardees.map(({ quoi, gel, image, leve }) =>
    [
      { maquette: 'Maquette préparée', '3d': 'Ouverture de la 3D', visite: 'Visite' }[quoi] +
        (image === null ? ' : quittée avant la première image' : ` : image en ${s(image)} s`),
      `plus long gel ${s(gel)} s`,
      ...(leve === 'secours' ? ['découverte par le délai de secours'] : []),
    ].join(' · '),
  );

/** Pour les épreuves. */
export const oublierLesOuvertures = () => {
  gardees = [];
};
