/**
 * RELIRE UN VRAI SCAN avec le lecteur du jour, sans iPhone. Le fichier : profil ›
 * Diagnostic › « Envoyer le relevé brut ». Il reste ici : dépôt public.
 *
 *   RELEVE=releve.json TABLEAU=lu.txt npx jest --runTestsByPath __tests__/relireunreleve.test.ts
 */
import type { DevantDeMur, ScanResult } from 'react-native-room-scan';
import { avecLesHautsLus } from '../../src/geometry/hautDeBaie';
import { avecLesHautsDesMurs, jugerLeHaut, type HautARejouer, type VerdictDuHaut } from '../../src/geometry/hautDesMurs';
import { deplier, trancherLeMur, type MurLu } from '../../src/geometry/retours';
import type { PointsDuScan } from '../../src/ui/relevesBruts';
import { CONDITIONS_MUR, filmerLeMur, plier, tirerMur } from './scenesDesMurs';
import { hasard } from './scenesDuScan';

const cm = (m: number) => `${(m * 100).toFixed(1).replace('.', ',')} cm`;
const pour100 = (x: number) => `${Math.round(x * 100)} %`;

/**
 * LE FLOU DES ARÊTES, le chiffre dont tout dépend : autour du bord d'un relief,
 * la part des points restés en l'air, ni sur le mur ni sur la face. Nul si
 * l'iPhone rend des arêtes franches.
 */
export function enLAir(d: Pick<DevantDeMur, 'cases' | 'longueur' | 'hauteur'>, lu: MurLu): number | null {
  const cells = deplier(d.cases).filter((c) => c.face === 0);
  let [entre, tous] = [0, 0];
  for (const r of [...lu.retours, ...lu.doutes]) {
    if (r.type !== 'saillie' || Math.abs(r.avance) < 0.12) continue;
    for (const u of [r.de, r.a]) {
      if (u < 0.1 || u > d.longueur - 0.1) continue;
      for (const c of cells) {
        const part = c.w / r.avance;
        if (Math.abs(c.u - u) > 0.08 || part < -0.4 || part > 1.4) continue;
        tous += c.n;
        if (part > 0.3 && part < 0.7) entre += c.n;
      }
    }
  }
  return tous < 40 ? null : entre / tous;
}

/** Ce que le même calcul donne au banc : de quoi reconnaître le vrai iPhone. */
export function reperes(n = 6): string {
  return ['net', 'flou 1 px', 'flou 2 px'].map((nom) => {
    const xs = Array.from({ length: n }, (_, i) => {
      const h = hasard(8800 + i);
      const s = tirerMur('saillie', h);
      const d = { id: '', cote: 1, baies: [], meubles: [], longueur: s.L + s.cadre.d1 - s.cadre.d0, hauteur: s.H, cases: plier(filmerLeMur(s, h, CONDITIONS_MUR[nom])) };
      return enLAir(d, trancherLeMur(d));
    }).filter((x): x is number => x !== null).sort((a, b) => a - b);
    return `${nom} ${xs.length ? pour100(xs[Math.floor(xs.length / 2)]) : '—'}`;
  }).join(', ');
}

type PreuvesDuHaut = NonNullable<NonNullable<ScanResult['hautsDesMurs']>[number]['preuves']>;
const preuvesDuHaut = (p: PreuvesDuHaut) =>
  ` · avance ${cm(p.avance)}, haut ${cm(p.hauteur)}, dessous vu ${pour100(p.vus)}, plein ${p.plein.toFixed(1)}, pente ${p.niveau.toFixed(2)}, plis ${cm(p.plis)}, tremble ${cm(p.tremble)} dont ${cm(p.deTrop)} à lui`;

/** Un DIAGNOSTIC porte le haut des murs arrêtés trop bas : il se relit à l'identique, meubles compris. */
function relireLesHauts(hauts: readonly HautARejouer[], aretes: readonly number[][] = []): string[] {
  return [...hauts.map(({ autour, lu: dit, ...d }) => {
    const lu = jugerLeHaut(d, autour);
    const boite = lu.coffre ?? lu.refuse;
    return `haut du mur de ${d.longueur.toFixed(2)} m, arrêté à ${d.hauteur.toFixed(2)} · ${Math.floor((d.points.length * 3) / 24)} points`
      + ` · flou ${d.bave === undefined ? 'pas mesuré' : `${d.bave.toFixed(2).replace('.', ',')} px`} · ${lu.etat}${lu.raison ? ` (${lu.raison})` : ''}`
      + (boite ? ` · de ${cm(boite.de)} à ${cm(boite.a)}, son dessous à ${cm(boite.bas)} du haut du mur` : '')
      + (lu.plafond === undefined ? '' : ` · plafond ${cm(lu.plafond)} plus haut`) + (lu.monte === undefined ? '' : ` · le mur monte de ${cm(lu.monte)}`) + (lu.doute ? ' · un doute : il reste bas s’il est au milieu de la pièce, sans porte, sous 2,25 m' : '') + (lu.preuves ? preuvesDuHaut(lu.preuves) : '')
      + (dit ? ` · ${memeVerdict(dit, lu) ? 'comme sur l’iPhone' : `l’iPhone avait dit ${JSON.stringify(dit)}`}` : '');
  }), ...aretes.map(([debout, x, y, z, n, bas, milieu, haut]) =>
    `arête ${debout ? 'debout' : 'couchée'} en ${[x, y, z].map((v) => (v / 100).toFixed(2)).join(' ; ')} · vue ${n} fois · large de ${[bas, milieu, haut].map((v) => (v / 10).toFixed(1).replace('.', ',')).join(' / ')} px`)];
}
/** Au millimètre : deux moteurs ne rendent pas la même dernière décimale. */
function memeVerdict(a: VerdictDuHaut, b: VerdictDuHaut): boolean {
  const arrondi = (x: VerdictDuHaut) => JSON.stringify([x.etat, x.raison, x.plafond, x.monte, x.coffre, x.refuse, x.preuves], (_, v: unknown) => (typeof v === 'number' ? Math.round(v * 1000) : v));
  return arrondi(a) === arrondi(b);
}

export function relire(contenu: string): string[] {
  const { releve, points, hautsDesMurs } = JSON.parse(contenu) as { releve: ScanResult; points?: PointsDuScan; hautsDesMurs?: { hauts: HautARejouer[]; aretes?: number[][] } };
  if (hautsDesMurs) return relireLesHauts(hautsDesMurs.hauts, hautsDesMurs.aretes);
  if (!points?.devants) return ['Pas de points dans ce relevé : une version d’avant, ou pas le dernier scan. Seules ses conclusions se lisent.'];
  const lignes = [`${points.devants.length} murs`];
  for (const d of points.devants) {
    const cells = deplier(d.cases);
    const lu = trancherLeMur(d);
    const n = cells.reduce((t, c) => t + c.n, 0);
    const part = (garde: (c: (typeof cells)[number]) => boolean) => pour100(cells.reduce((t, c) => t + (garde(c) ? c.n : 0), 0) / Math.max(1, n));
    const air = enLAir(d, lu);
    lignes.push(
      `mur de ${d.longueur.toFixed(2)} m · vu ${pour100(lu.vu)} · ${n} points, ${part((c) => !c.moyen)} sûrs, ${part((c) => !c.seul)} de deux endroits`
      + `${lu.tremble === undefined ? '' : ` · tremble ${cm(lu.tremble)}`}${air === null ? '' : ` · en l’air aux bords ${pour100(air)}`}`,
      ...lu.retours.map((r) => `   LU ${r.type} : de ${cm(r.de)} à ${cm(r.a)}, avance ${cm(r.avance)}`),
      ...lu.doutes.map((r) => `   doute (${r.raison}) : de ${cm(r.de)} à ${cm(r.a)}, avance ${cm(r.avance)}`),
    );
  }
  const hauts = points.abords ? avecLesHautsLus({ ...releve, abords: points.abords }).hauts ?? {} : {};
  for (const h of Object.values(hauts)) {
    const p = h.preuves;
    lignes.push(`baie · ${h.etat}${h.raison ? ` (${h.raison})` : ''} · vu ${pour100(h.vu)}${p ? ` · avance ${cm(p.avance)}, haut ${cm(p.hauteur)}${p.marche === undefined ? '' : `, marche ${cm(p.marche)}`}` : ''}`);
  }
  for (const h of avecLesHautsDesMurs({ ...releve, dessusDesMurs: points.dessusDesMurs }).hautsDesMurs ?? []) {
    const p = h.preuves;
    lignes.push(
      `haut du mur de ${h.longueur.toFixed(2)} m · ${h.etat}${h.raison ? ` (${h.raison})` : ''}${h.plafond === undefined ? '' : ` · plafond ${cm(h.plafond)} plus haut`}`
      + (p ? preuvesDuHaut(p) : ''),
    );
  }
  return lignes;
}
