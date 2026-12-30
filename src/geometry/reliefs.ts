/**
 * CE QUE LE SCAN A VU DU RELIEF, EN NOMBRES.
 *
 * Relevé du patron : « le lidar ne voit pas les retours placo, coffres de
 * volets roulants, alors qu'un lidar est censé voir ça ». L'app ne disait ni
 * ce qu'elle avait cherché, ni pourquoi elle n'avait rien trouvé : un coffre
 * refusé, un mur jamais balayé et un capteur éteint donnaient le même silence.
 *
 * Ce bilan part avec le journal et le diagnostic. Des nombres, jamais de
 * géométrie : ni place, ni cote, ni nom de pièce.
 */
import type { MesuresDuScan, ScanResult } from 'react-native-room-scan';
import { lireLeProfil, type RaisonDuProfil } from './coffreLidar';

export interface BilanDesReliefs {
  /** Portes, fenêtres et passages du relevé. */
  baies: number;
  coffres: number;
  /** Pourquoi les autres n'en portent pas ; « nonVu » compte aussi les baies sans un seul point. */
  ecartes: Partial<Record<RaisonDuProfil, number>>;
}

export function bilanDesReliefs(r: Pick<ScanResult, 'surfaces' | 'dessus'>): BilanDesReliefs {
  const baies = (r.surfaces ?? []).filter((s) => s.type !== 'wall');
  const out: BilanDesReliefs = { baies: baies.length, coffres: 0, ecartes: {} };
  for (const b of baies) {
    const p = r.dessus?.[b.id];
    const lu = p ? lireLeProfil(p) : { coffre: null, raison: 'nonVu' as const };
    if (lu.coffre) out.coffres++;
    else if (lu.raison) out.ecartes[lu.raison] = (out.ecartes[lu.raison] ?? 0) + 1;
  }
  return out;
}

const POURQUOI: Record<string, string> = {
  ios: 'iOS 17 est nécessaire',
  appareil: 'cet iPhone ne sait pas le faire',
  inconnue: 'RoomPlan n’a pas laissé lire sa configuration',
  chaleur: 'l’iPhone chauffait',
  suivi: 'le suivi ne revenait pas',
  images: 'la caméra ralentissait',
  ecrase: 'RoomPlan l’a repris à chaque fois',
  panne: 'la session était tombée',
  plantage: 'l’app s’était fermée pendant un scan',
};
const PLANS = ['aucun plan', 'plans horizontaux', 'plans verticaux', 'tous les plans'];
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;

/** Les lignes du Diagnostic : le relief, les images, les deux matières, les coffres. */
export function phrasesDesMesures(m?: MesuresDuScan, b?: BilanDesReliefs): string[] {
  const out: string[] = [];
  if (m) {
    const r = m.relief;
    const qui = r.par === 'roomplan' ? 'allumé par RoomPlan' : r.par === 'echoplan' ? 'allumé par EchoPlan' : 'jamais allumé';
    const relief = [`Relief ${qui}`];
    if (r.eteint) relief.push(`éteint à la fin : ${POURQUOI[r.eteint] ?? r.eteint}`);
    relief.push(r.premiereAncre === undefined ? 'aucune ancre reçue' : `première ancre à ${r.premiereAncre} s`);
    if (r.plans !== undefined) relief.push(PLANS[r.plans] ?? `plans ${r.plans}`);
    relief.push(`profondeur ${r.profondeur} %`);
    out.push(relief.join(' · '));
    const i = m.images;
    out.push(
      [
        `Écran ${i.mediane} images/s`,
        `${i.perdues} perdues sur ${i.affichees + i.perdues}`,
        `${pluriel(i.arrets, 'arrêt')}, pire ${i.pireArret} ms`,
        `caméra ${i.camera} sur ${i.cameraAttendue}`,
        ...(m.ecranFilme ? ['écran filmé'] : []),
      ].join(' · '),
    );
    const l = m.lecture;
    if (l) {
      const dire = (nom: string, x: { relief: number; vus: number; dessusDesBaies: number }) =>
        `${nom} ${x.relief} en relief sur ${x.vus} vus (${x.dessusDesBaies} au-dessus des baies)`;
      out.push(`Carreaux de mur : ${dire('maillage', l.maillage)} · ${dire('profondeur', l.profondeur)}`);
    }
  }
  if (b && b.baies > 0) {
    const nonVu = b.ecartes.nonVu ?? 0;
    const autres = b.baies - b.coffres - nonVu;
    out.push(
      [
        `Coffres : ${b.coffres} ${b.coffres > 1 ? 'vus' : 'vu'} pour ${pluriel(b.baies, 'baie')}`,
        ...(autres > 0 ? [`${autres} sans saillie retenue`] : []),
        ...(nonVu > 0 ? [`${nonVu} non lue${nonVu > 1 ? 's' : ''}`] : []),
      ].join(' · '),
    );
  }
  return out;
}
