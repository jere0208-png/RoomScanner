/**
 * LES RELEVÉS BRUTS — ce que RoomPlan a rendu, avant que l'app n'y touche.
 *
 * Relevé du patron : « on doit avoir des cotes fiables ». Les bancs d'essai
 * rejouent des relevés imaginés ; rien ne vaut un relevé réel, accompagné
 * des cotes prises au mètre sur place. Chaque fin de scan garde donc son
 * résultat natif tel quel (murs, ouvertures, meubles, sols, trajet), et le
 * volet « Diagnostic » du profil permet de l'envoyer en fichier.
 *
 * On en garde DIX, les plus récents : quelques dizaines de kilo-octets
 * chacun, rien qui pèse sur le téléphone.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ScanResult } from 'react-native-room-scan';
import type { HautARejouer } from '../geometry/hautDesMurs';

export type ModeDuReleve = 'scan' | 'etage' | 'complement';

export interface ReleveBrutResume {
  cle: string;
  quand: number;
  mode: ModeDuReleve;
  murs: number;
  ouvertures: number;
  meubles: number;
}

const INDEX = 'releves-bruts';
const GARDES = 10;
/**
 * CE QUE LE LIDAR A VU, POUR LE DERNIER SCAN SEULEMENT : les points devant
 * chaque mur, au-dessus, et autour de chaque baie, des centaines de kilo-octets. Sans eux, un
 * relevé réel ne dit que ce que l'app en a conclu ; avec eux, il se relit autant
 * de fois qu'il faut. Ils restent sur le téléphone, et ne partent qu'avec le
 * relevé brut que l'on envoie soi-même.
 */
const POINTS = 'releve-points';
export type PointsDuScan = Pick<ScanResult, 'devants' | 'abords' | 'dessusDesMurs'>;

export async function garderLesPoints(points: PointsDuScan, quand: number): Promise<void> {
  try {
    await AsyncStorage.setItem(POINTS, JSON.stringify({ quand, ...points }));
  } catch {
    // Plus de place : le relevé brut, lui, est déjà gardé.
  }
}

async function lesPointsDe(quand: number): Promise<PointsDuScan | null> {
  try {
    const { quand: leur, ...points } = JSON.parse((await AsyncStorage.getItem(POINTS)) ?? '{}') as PointsDuScan & { quand?: number };
    return leur === quand ? points : null;
  } catch {
    return null;
  }
}

/**
 * LE HAUT DES MURS, POUR LE DIAGNOSTIC. Le 01/01/2027, le premier vrai relevé d'un
 * coffre manqué est arrivé sans ses points : on n'avait que la conclusion d'un
 * lecteur. Le relevé brut les a, mais derrière un bouton que personne ne trouve.
 * Ils partent donc avec le diagnostic du plan que ce scan a fait, et lui seul :
 * quelques dizaines de kilo-octets par mur, sans image.
 */
const HAUTS = 'releve-hauts';
/** Un plan neuf naît peu après la fin de son scan : pas plus de dix minutes. */
const DU_MEME_SCAN = 600_000;

/** `aretes` : ce que bave chaque arête vue, une à une (`aretesVues` du natif) ; le flou de tous ces murs en vient. */
export interface HautsGardes { quand: number; hauts: HautARejouer[]; aretes?: number[][] }

export async function garderLesHauts(hauts: HautARejouer[], quand: number, aretes?: number[][]): Promise<void> {
  try {
    if (hauts.length) await AsyncStorage.setItem(HAUTS, JSON.stringify({ quand, hauts, aretes } satisfies HautsGardes));
    else await AsyncStorage.removeItem(HAUTS);
  } catch {
    // Plus de place : le diagnostic part sans eux.
  }
}

export async function hautsDuPlan(plan: { createdAt: number; updatedAt: number }): Promise<HautsGardes | null> {
  try {
    const lu = JSON.parse((await AsyncStorage.getItem(HAUTS)) ?? 'null') as HautsGardes | null;
    return lu && plan.createdAt - lu.quand < DU_MEME_SCAN && lu.quand <= plan.updatedAt ? lu : null;
  } catch {
    return null;
  }
}

async function lireIndex(): Promise<ReleveBrutResume[]> {
  try {
    const brut = await AsyncStorage.getItem(INDEX);
    const l = brut ? (JSON.parse(brut) as ReleveBrutResume[]) : [];
    return Array.isArray(l) ? l : [];
  } catch {
    return [];
  }
}

/** Garde le résultat natif d'une fin de scan. Ne lève jamais : c'est un à-côté. */
export async function garderLeReleveBrut(
  result: ScanResult,
  mode: ModeDuReleve,
  quand = Date.now(),
): Promise<ReleveBrutResume | null> {
  try {
    const surfaces = result.surfaces ?? [];
    const resume: ReleveBrutResume = {
      cle: `releve-brut:${quand}`,
      quand,
      mode,
      murs: surfaces.filter((s) => s.type === 'wall').length,
      ouvertures: surfaces.filter((s) => s.type !== 'wall').length,
      meubles: (result.objects ?? []).length,
    };
    await AsyncStorage.setItem(resume.cle, JSON.stringify({ format: 'echoplan-releve-brut', version: 1, quand, mode, releve: result }));
    const index = [resume, ...(await lireIndex()).filter((r) => r.cle !== resume.cle)];
    for (const vieux of index.slice(GARDES)) await AsyncStorage.removeItem(vieux.cle);
    await AsyncStorage.setItem(INDEX, JSON.stringify(index.slice(0, GARDES)));
    return resume;
  } catch {
    return null;
  }
}

/** Les relevés gardés, le plus récent d'abord. */
export const lesRelevesBruts = lireIndex;

/** Le fichier à envoyer : son nom et son contenu, ou `null` s'il a disparu. */
export async function fichierDuReleveBrut(r: ReleveBrutResume): Promise<{ nom: string; contenu: string } | null> {
  try {
    const seul = await AsyncStorage.getItem(r.cle);
    if (!seul) return null;
    const points = await lesPointsDe(r.quand);
    const contenu = points ? JSON.stringify({ ...JSON.parse(seul), points }) : seul;
    const d = new Date(r.quand);
    const p = (n: number) => String(n).padStart(2, '0');
    const nom = `releve-brut-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}h${p(d.getMinutes())}.json`;
    return { nom, contenu };
  } catch {
    return null;
  }
}

/** « 14/10 · 18 h 05 · 12 murs, 7 ouvertures, 9 meubles » */
export function phraseDuReleveBrut(r: ReleveBrutResume): string {
  const d = new Date(r.quand);
  const p = (n: number) => String(n).padStart(2, '0');
  const quoi = r.mode === 'etage' ? ' · étage' : r.mode === 'complement' ? ' · passage de plus' : '';
  const n = (v: number, mot: string) => `${v} ${mot}${v > 1 ? 's' : ''}`;
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} · ${d.getHours()} h ${p(d.getMinutes())}${quoi} · ${n(r.murs, 'mur')}, ${n(r.ouvertures, 'ouverture')}, ${n(r.meubles, 'meuble')}`;
}
