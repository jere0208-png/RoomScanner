/**
 * LES LONGUEURS DE MUR RETAPÉES À LA MAIN — de combien le relevé se trompait.
 *
 * Un mur faux de 1,4 % est un mur mal vu ; quatre murs faux du même 1,4 %,
 * c'est l'ÉCHELLE du relevé qui dérive, et cela ne se corrige pas mur par mur.
 * Seule la comparaison le dit : on garde donc les écarts d'un même relevé,
 * avec la version d'iOS, puisque c'est elle qui mesure.
 *
 * SUR LE TÉLÉPHONE, le carnet connaît le mur et sa longueur scannée : retaper
 * deux fois le même mur ne compte qu'une fois, et toujours contre le scan. À
 * L'ENVOI, il ne reste que des pour cent (voir `instantané`) : ni longueur, ni
 * mur, ni nom, ni plan. Et le diagnostic ne part que chez l'administrateur.
 *
 * UN SEUL RELEVÉ, le dernier corrigé : mêler deux chantiers cacherait la dérive.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const CLE = 'echoplan.cotesRetapees.v1';

interface Carnet {
  releve: string;
  ios: string;
  murs: Record<string, { lu: number; ecart: number }>;
}

async function lire(): Promise<Carnet | null> {
  try {
    const c = JSON.parse((await AsyncStorage.getItem(CLE)) ?? 'null');
    return c && typeof c.releve === 'string' && c.murs && typeof c.murs === 'object' ? c : null;
  } catch {
    // Un carnet illisible repart à neuf : il ne vaut pas une panne.
    return null;
  }
}

/** Une écriture à la fois : deux cotes tapées coup sur coup ne s'effacent pas. */
let file: Promise<void> = Promise.resolve();

/** Ce mur du relevé, lu à `lu` mètres par le scan, vient d'être retapé à `tape` mètres. */
export function noterCoteRetapee(releve: string, mur: string, lu: number, tape: number): void {
  if (!(lu > 0)) return;
  file = file
    .then(async () => {
      const avant = await lire();
      const murs = avant?.releve === releve ? { ...avant.murs } : {};
      const reference = murs[mur]?.lu ?? lu;
      murs[mur] = { lu: reference, ecart: Math.round((tape / reference - 1) * 1000) / 10 };
      await AsyncStorage.setItem(CLE, JSON.stringify({ releve, ios: String(Platform.Version), murs }));
    })
    .catch(() => {});
}

/** Ce qui part avec le diagnostic : les écarts (en %, positif si le mur est plus long que le scan), et iOS. */
export async function cotesRetapees(): Promise<{ ios: string; ecarts: number[] } | null> {
  await file;
  const c = await lire();
  return c ? { ios: c.ios, ecarts: Object.values(c.murs).map((m) => m.ecart) } : null;
}
