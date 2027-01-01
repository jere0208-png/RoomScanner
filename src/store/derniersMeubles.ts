/**
 * LES DERNIERS MEUBLES CHOISIS au catalogue, du plus récent au plus ancien.
 *
 * À deux cent soixante articles, « la même chaise encore trois fois » demandait
 * de la rechercher trois fois. Sur l'appareil seulement : c'est une commodité,
 * ni un plan ni un réglage de compte.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { CATALOG_ITEMS } from '../geometry/catalogue';

const CLE = 'roomscanner.derniersmeubles.v1';
/** Ce qu'on garde ; la feuille en montre une rangée. */
const GARDES = 12;

interface Etat {
  cles: string[];
  charger: () => Promise<void>;
  retenir: (cle: string) => void;
}

let charge = false;
const connues = new Set(CATALOG_ITEMS.map((i) => i.key));
const nettes = (l: unknown): string[] =>
  Array.isArray(l) ? [...new Set(l.filter((k): k is string => typeof k === 'string' && connues.has(k)))].slice(0, GARDES) : [];

export const useDerniersMeubles = create<Etat>((set, get) => ({
  cles: [],
  charger: async () => {
    if (charge) return;
    charge = true;
    try {
      const lu = nettes(JSON.parse((await AsyncStorage.getItem(CLE)) ?? '[]'));
      // Un choix fait pendant la lecture passe devant.
      set({ cles: nettes([...get().cles, ...lu]) });
    } catch {
      // Illisible : on repart d'une liste vide.
    }
  },
  retenir: (cle) => {
    // Un meuble sur mesure n'a pas de fiche au catalogue : rien à retrouver.
    if (!connues.has(cle)) return;
    const cles = nettes([cle, ...get().cles]);
    set({ cles });
    AsyncStorage.setItem(CLE, JSON.stringify(cles)).catch(() => undefined);
  },
}));
