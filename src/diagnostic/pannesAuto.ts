/**
 * LES PANNES SE SIGNALENT TOUTES SEULES.
 *
 * Demande du patron : « ajoute une fonction automatique de lecture de bugs
 * (qui doivent être signalés automatiquement) […] sans que j'aie à te les
 * envoyer ». Le garde-fou écrivait déjà chaque panne au journal du téléphone ;
 * elle y restait, à recopier à la main. Elle part désormais d'elle-même, au
 * même endroit que le diagnostic filmé, sans rien demander ni rien afficher.
 *
 * TROIS SORTES DE PANNES :
 *   — celles que le garde-fou attrape, et celles qu'un écran dit poliment
 *     (« le fichier n'est pas parti ») : elles sont déjà au journal ;
 *   — les promesses rejetées dans un coin, muettes en production ;
 *   — l'app FERMÉE D'UN COUP (mémoire, défaut du module natif) : rien ne
 *     s'exécute à ce moment-là, on ne l'apprend qu'au lancement suivant. Une
 *     marque est posée tant que l'app est au premier plan, retirée quand on
 *     la quitte ; retrouvée au lancement, elle dit ce qui s'est passé.
 *
 * L'ADMINISTRATEUR SEULEMENT, comme le diagnostic filmé : le serveur refuse
 * les autres, et l'envoyer pour tout le monde demande de le déclarer à Apple
 * et de le dire aux gens. NI PLAN, NI ADRESSE, NI JETON : le message, la pile,
 * les dernières étapes (des écrans et des nombres), la version, l'appareil.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';
import { SERVEUR } from '../config/serveur';
import { identiteDuCompte, useAccountStore } from '../store/accountStore';
import { useScanStore } from '../store/scanStore';
import { enregistrerPanne, usePannes, type Panne } from '../ui/journalPannes';
import { construireFormData, instantané } from './envoi';

const CLE_VIVANTE = 'roomscanner.vivante.v1';
/** Une boucle d'erreurs ne doit pas faire une boucle d'envois. */
export const ECART_ENVOIS_MS = 60_000;
/** On laisse la rafale se finir : une panne en entraîne souvent trois. */
const ATTENTE_MS = 3000;
const ETAPES_GARDEES = 25;

/** Une adresse ou une longue clé dans un message d'erreur : masquée, le reste se lit. */
export const sansPersonnel = (t: string) =>
  t
    .replace(/[^\s@"'(]+@[^\s@"')]+\.[^\s@"')]+/g, '[e-mail masqué]')
    .replace(/[A-Za-z0-9_-]{32,}/g, '[masqué]');

/* ---- LES DERNIÈRES ÉTAPES : de quoi refaire le chemin jusqu'à la panne. ---- */

const SURVEILLEES = ['walls', 'openings', 'objects', 'rooms', 'fixtures', 'ceiling', 'saves'] as const;
interface Etape {
  t: number;
  quoi: string;
}
let etapes: Etape[] = [];
const etape = (quoi: string) => {
  // Un mur qu'on tire change le plan soixante fois par seconde : une seule étape.
  if (etapes[etapes.length - 1]?.quoi === quoi) etapes[etapes.length - 1].t = Date.now();
  else etapes = [...etapes, { t: Date.now(), quoi }].slice(-ETAPES_GARDEES);
};

function suivreLesEtapes(): () => void {
  let avant = useScanStore.getState();
  etape(`écran ${avant.screen}`);
  return useScanStore.subscribe((st) => {
    if (st.screen !== avant.screen) {
      etape(`écran ${st.screen}`);
      if (AppState.currentState === 'active') marquerVivante();
    }
    for (const cle of SURVEILLEES) if (st[cle] !== avant[cle]) etape(`${cle} : ${(st[cle] as unknown[])?.length ?? 0}`);
    if (!!st.traceEnCours !== !!avant.traceEnCours) etape(st.traceEnCours ? 'tracé commencé' : 'tracé fini');
    avant = st;
  });
}

/* ---- L'APP FERMÉE D'UN COUP. ---- */

const marquerVivante = () => {
  AsyncStorage.setItem(CLE_VIVANTE, JSON.stringify({ quand: Date.now(), ecran: useScanStore.getState().screen })).catch(() => {});
};
const retirerLaMarque = () => {
  AsyncStorage.removeItem(CLE_VIVANTE).catch(() => {});
};

/** La marque du lancement précédent est-elle restée ? Alors l'app n'a pas été quittée : elle est tombée. */
async function lireLaMarque(): Promise<void> {
  const brut = await AsyncStorage.getItem(CLE_VIVANTE).catch(() => null);
  if (!brut) return;
  let ecran = '?';
  try {
    ecran = String(JSON.parse(brut).ecran ?? '?');
  } catch {
    // Marque illisible : on sait quand même que l'app est tombée.
  }
  enregistrerPanne('L’app s’est fermée d’un coup (mémoire, module natif, ou batterie vide)', { ecran, fatale: true });
}

/* ---- L'ENVOI. ---- */

let dernierEnvoi = 0;
let enCours = false;
let minuteur: ReturnType<typeof setTimeout> | null = null;
/** Ce qui est déjà parti depuis le lancement : la même panne ne part qu'une fois. */
const parties = new Set<string>();
const signature = (p: Panne) => `${p.ecran}|${p.message}`;

/** Le rapport, tel qu'il sera lu : le plus récent d'abord, chaque panne une seule fois avec son compte. */
export function rapportDe(pannes: Panne[]) {
  const vues = new Map<string, Panne & { fois: number }>();
  for (const p of pannes) {
    const deja = vues.get(signature(p));
    if (deja) deja.fois += 1;
    else vues.set(signature(p), { ...p, message: sansPersonnel(p.message), pile: sansPersonnel(p.pile), fois: 1 });
  }
  return [...vues.values()];
}

/** Envoie ce qui n'est pas encore parti. Muet, et ne lève jamais. */
export async function envoyerLesPannes(): Promise<'rien' | 'envoye' | 'plus-tard'> {
  const aEnvoyer = usePannes.getState().incidents.filter((p) => !p.envoyee);
  const neuves = aEnvoyer.filter((p) => !parties.has(signature(p)));
  if (aEnvoyer.length > 0 && neuves.length === 0) usePannes.getState().marquerEnvoyees(aEnvoyer);
  if (neuves.length === 0) return 'rien';
  const qui = identiteDuCompte();
  if (enCours || !qui || !SERVEUR.url) return 'plus-tard';
  const reste = dernierEnvoi + ECART_ENVOIS_MS - Date.now();
  if (reste > 0) {
    prevoir(reste);
    return 'plus-tard';
  }
  enCours = true;
  dernierEnvoi = Date.now();
  try {
    const pannes = rapportDe(neuves);
    const journal = JSON.stringify({ automatique: true, instant: await instantané(true), pannes, evenements: etapes });
    const titre = `Panne automatique : ${pannes[0].message.slice(0, 160)} (${pannes[0].ecran})`;
    const r = await fetch(`${SERVEUR.url}/api.php`, { method: 'POST', body: construireFormData(qui, titre, journal, null) });
    if ((await r.json())?.ok !== true) return 'plus-tard';
    neuves.forEach((p) => parties.add(signature(p)));
    usePannes.getState().marquerEnvoyees(aEnvoyer);
    return 'envoye';
  } catch {
    // Pas de réseau : la panne reste au journal, elle partira au prochain retour dans l'app.
    return 'plus-tard';
  } finally {
    enCours = false;
  }
}

const prevoir = (ms = ATTENTE_MS) => {
  if (minuteur) clearTimeout(minuteur);
  minuteur = setTimeout(() => {
    minuteur = null;
    envoyerLesPannes().catch(() => {});
  }, ms);
};

/* ---- LE BRANCHEMENT. ---- */

type Hermes = { HermesInternal?: { enablePromiseRejectionTracker?: (o: object) => void } };

/**
 * LA VEILLE, dès le lancement et pour tout le monde : elle écrit au journal du
 * téléphone, elle n'envoie rien. Rend de quoi la couper.
 */
export function veillerAuxPannes(): () => void {
  const finEtapes = suivreLesEtapes();
  lireLaMarque().finally(() => {
    if (AppState.currentState !== 'background') marquerVivante();
  });
  const abo = AppState.addEventListener('change', (etat) => {
    // `inactive` : le sélecteur d'apps, d'où l'on ferme en balayant. Ce n'est pas une panne.
    if (etat === 'active') marquerVivante();
    else retirerLaMarque();
  });
  if (!__DEV__) {
    (globalThis as Hermes).HermesInternal?.enablePromiseRejectionTracker?.({
      allRejections: true,
      onUnhandled: (_id: number, cause: unknown) =>
        enregistrerPanne(cause, { ecran: `${useScanStore.getState().screen} · promesse`, fatale: false }),
      onHandled: () => {},
    });
  }
  // L'envoi suit le compte : il s'allume quand le serveur le dit administrateur.
  let finEnvoi: (() => void) | null = null;
  const suivreLeCompte = (admin: boolean) => {
    if (admin && !finEnvoi) finEnvoi = signalerAutomatiquement();
    else if (!admin && finEnvoi) {
      finEnvoi();
      finEnvoi = null;
    }
  };
  suivreLeCompte(useAccountStore.getState().admin);
  const finCompte = useAccountStore.subscribe((e) => suivreLeCompte(e.admin));
  return () => {
    finEtapes();
    abo.remove();
    finCompte();
    suivreLeCompte(false);
  };
}

/** L'ENVOI, chez l'administrateur : ce qui attend, chaque panne nouvelle, et chaque retour dans l'app. */
function signalerAutomatiquement(): () => void {
  prevoir();
  const finJournal = usePannes.subscribe((e, avant) => {
    if (e.incidents !== avant.incidents && e.incidents.some((p) => !p.envoyee)) prevoir();
  });
  const abo = AppState.addEventListener('change', (etat) => etat === 'active' && prevoir());
  return () => {
    finJournal();
    abo.remove();
    if (minuteur) clearTimeout(minuteur);
    minuteur = null;
  };
}

/** Pour les épreuves : tout oublier. */
export function oublierLaVeille(): void {
  dernierEnvoi = 0;
  enCours = false;
  parties.clear();
  etapes = [];
}
