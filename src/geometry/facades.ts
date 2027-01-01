/**
 * CE QUE LE MUR D'UNE CUISINE A MONTRÉ — vrai scan du patron.
 *
 * Le natif rend déjà ce qui se tient devant chaque mur, case par case
 * (`DevantDeMur`), pour chercher les retours de placo. Deux choses de plus s'y
 * lisent, sans rien demander à l'iPhone :
 *
 * - LE VRAI BAS D'UN MEUBLE HAUT. RoomPlan rendait une boîte de 1,21 m, à sept
 *   centimètres du plan de travail ; la façade, elle, s'arrête à 1,35 m du sol,
 *   et c'est la crédence qu'on voit dessous.
 * - LA HOTTE. Une lame de soixante de large, qui avance de cinquante
 *   centimètres à 1,65 m du sol, le mur nu dessous jusqu'au plan de travail,
 *   un conduit ou un meuble au-dessus : rien d'autre n'a cette forme. Et sous une hotte, il y a une plaque.
 *
 * Lu sur les seuls murs qui portent un meuble de cuisine, avant que ces cases
 * ne soient jetées.
 */
import type { DevantDeMur, ObjectData, ScanResult } from 'react-native-room-scan';
import { deplier, type CelluleDeMur } from './retours';

const BANDE = 0.1;
const RANGEMENT = /storage|cabinet/i;
/** Les façades s'alignent à tant près (m). */
const PLAT = 0.05;
/** Une hotte avance plus qu'un meuble haut (m) ; au-delà, c'est une porte ouverte. */
const HOTTE = { avance: 0.42, auPlus: 0.68, largeurMin: 0.42, largeurMax: 0.97, bas: 0.45, haut: 1.05 };

/** Où est une boîte devant ce mur : son étendue le long de lui, ce qu'elle avance, et le signe de son axe. */
function devantCeMur(o: ObjectData, d: DevantDeMur) {
  const [x, z, ux, uz] = d.place!;
  const t = o.transform;
  const cap = t[0] * ux + t[2] * uz;
  if (Math.abs(cap) < 0.985) return null;
  const [dx, dz] = [t[12] - x, t[14] - z];
  const u = dx * ux + dz * uz + d.longueur / 2;
  const w = (-dx * uz + dz * ux) * d.cote;
  // Contre ce mur, et devant lui.
  if (Math.abs(w - o.depth / 2) > 0.2 || u < 0 || u > d.longueur) return null;
  return { u, u0: u - o.width / 2, u1: u + o.width / 2, signe: cap > 0 ? 1 : -1 };
}

/** Où finit la façade d'un meuble haut, du pied du mur (m). `null` : pas assez vue, ou rien ne la sépare de ce qui est dessous. */
function finDeLaFacade(cs: readonly CelluleDeMur[], u0: number, u1: number, haut: number): number | null {
  const siennes = cs.filter((c) => c.face === 0 && c.w > -0.05 && c.u > u0 + 0.05 && c.u < u1 - 0.05 && c.v < haut);
  // Le plan de la façade : le centimètre le plus fourni de la moitié haute.
  const tete = Math.floor(haut / BANDE) - 1;
  const enHaut = siennes.filter((c) => c.v < (tete + 1) * BANDE && c.v > (tete - 4) * BANDE);
  const parCm = new Map<number, number>();
  for (const c of enHaut) parCm.set(Math.round(c.w * 100), (parCm.get(Math.round(c.w * 100)) ?? 0) + c.n);
  const [plan] = [...parCm].reduce((m, x) => (x[1] > m[1] ? x : m), [0, 0]);
  if (plan < 20 || plan > 50) return null;
  // La boîte déborde parfois sur ce qui suit : on ne lit que là où cette façade est.
  const tranche = (c: CelluleDeMur) => Math.floor((c.u - u0) / 0.1);
  const [siens, tous] = [new Map<number, number>(), new Map<number, number>()];
  for (const c of enHaut) {
    const k = tranche(c);
    tous.set(k, (tous.get(k) ?? 0) + c.n);
    if (Math.abs(c.w - plan / 100) <= PLAT) siens.set(k, (siens.get(k) ?? 0) + c.n);
  }
  const ici = new Set([...siens].filter(([k, n]) => n >= tous.get(k)! * 0.6).map(([k]) => k));
  if (ici.size < 3) return null;
  const bandes = new Map<number, CelluleDeMur[]>();
  for (const c of siennes) {
    if (!ici.has(tranche(c))) continue;
    const k = Math.floor(c.v / BANDE);
    const b = bandes.get(k);
    if (b) b.push(c);
    else bandes.set(k, [c]);
  }
  const compte = (k: number, garde: (w: number) => boolean) => (bandes.get(k) ?? []).reduce((n, c) => (garde(c.w) ? n + c.n : n), 0);
  const sur = (w: number) => Math.abs(w - plan / 100) <= PLAT;
  const pleine = (k: number) => {
    const n = compte(k, () => true);
    return n >= 20 && compte(k, sur) >= n * 0.6;
  };
  if (!pleine(tete - 1) || !pleine(tete - 2)) return null;
  let k = tete - 2;
  while (k > 0 && pleine(k - 1)) k--;
  // Dessous, on doit avoir vu autre chose : le mur, ou ce qui est posé sur le plan.
  const dessous = compte(k - 1, () => true);
  if (dessous < 20) return null;
  return k * BANDE - BANDE * Math.min(1, compte(k - 1, sur) / compte(k, sur));
}

/** La hotte au-dessus d'un plan de travail, le long du mur (m). */
function hotteAuDessus(cs: readonly CelluleDeMur[], u0: number, u1: number, plan: number): { u0: number; u1: number } | null {
  const PAS = 0.02;
  const cols = Math.ceil((u1 - u0) / PAS);
  // Deux bandes de plus dessous : ce qui commence plus bas n'est pas une hotte.
  const bas = Math.ceil((plan + HOTTE.bas) / BANDE) - 2;
  const haut = Math.floor((plan + HOTTE.haut) / BANDE);
  // Ce qui dépasse, colonne par colonne et bande par bande.
  const avance = Array.from({ length: haut - bas + 1 }, () => new Uint16Array(cols));
  for (const c of cs) {
    const [k, i] = [Math.floor(c.v / BANDE) - bas, Math.floor((c.u - u0) / PAS)];
    if (k < 0 || k > haut - bas || i < 0 || i >= cols || c.w < HOTTE.avance || c.w > HOTTE.auPlus) continue;
    avance[k][i] += c.n;
  }
  for (let k = 2; k < avance.length; k++) {
    let [de, fin] = [-1, -1];
    let mieux: [number, number] = [0, -1];
    for (let i = 0; i < cols; i++) {
      if (avance[k][i] < 2) continue;
      if (de < 0 || i - fin > 3) de = i;
      fin = i;
      if (fin - de > mieux[1] - mieux[0]) mieux = [de, fin];
    }
    const large = (mieux[1] - mieux[0] + 1) * PAS;
    if (large < HOTTE.largeurMin || large > HOTTE.largeurMax) continue;
    const siennes = avance.map((b) => b.subarray(mieux[0], mieux[1] + 1));
    if (siennes[k].filter((n) => n >= 2).length < siennes[k].length * 0.7) continue;
    // Une lame : vingt centimètres au plus. Un four à micro-ondes, une porte de meuble ouverte en font trente.
    const pleins = siennes.map((b) => b.reduce((n, x) => n + x, 0));
    const epais = (pleins.reduce((n, x) => n + x, 0) / Math.max(...pleins)) * BANDE;
    if (epais > 0.25) continue;
    // Et le mur nu dessous, jusqu'au plan de travail.
    const [a, b] = [u0 + mieux[0] * PAS, u0 + (mieux[1] + 1) * PAS];
    let [nu, tout] = [0, 0];
    for (const c of cs) {
      if (c.face !== 0 || c.u < a + 0.04 || c.u > b - 0.04 || c.v < plan + 0.1 || c.v > (k + bas - 1) * BANDE) continue;
      tout += c.n;
      if (c.w < 0.1) nu += c.n;
    }
    if (tout < 60 || nu < tout * 0.7) continue;
    // Au-dessus, son conduit ou un meuble haut : une étagère profonde, une suspension n'ont que le mur.
    let [relief, dessus] = [0, 0];
    for (const c of cs) {
      if (c.u < a || c.u > b || c.v < (k + bas + 3) * BANDE || c.v > (k + bas + 7) * BANDE) continue;
      dessus += c.n;
      if (c.w > 0.15) relief += c.n;
    }
    if (relief < 15 || relief < dessus * 0.15) continue;
    return { u0: a, u1: b };
  }
  return null;
}

/** Les meubles d'un relevé, avec ce que leur mur en a montré. Les mêmes, s'il n'en a rien montré. */
export function lireLesFacades(objets: ObjectData[], devants: readonly DevantDeMur[], piedDuMur: (id: string) => number | undefined): ObjectData[] {
  const out = [...objets];
  for (const d of devants) {
    const pied = piedDuMur(d.id);
    if (!d.place || pied === undefined) continue;
    const ici = objets.flatMap((o, k) => {
      if (!RANGEMENT.test(o.category)) return [];
      const q = devantCeMur(o, d);
      if (!q) return [];
      const [bas, haut] = [o.transform[13] - o.height / 2 - pied, o.transform[13] + o.height / 2 - pied];
      const suspendu = bas > 0.7 && o.height >= 0.85;
      const planDeTravail = bas < 0.12 && haut > 0.75 && haut < 1.05 && o.depth >= 0.52;
      return suspendu || planDeTravail ? [{ k, q, haut, suspendu }] : [];
    });
    if (ici.length === 0) continue;
    const cs = deplier(d.cases);
    for (const { k, q, haut, suspendu } of ici) {
      if (suspendu) {
        const fin = finDeLaFacade(cs, Math.max(0, q.u0), Math.min(d.longueur, q.u1), haut);
        if (fin !== null) out[k] = { ...out[k], facade: haut - fin };
        continue;
      }
      // Le meuble bas que RoomPlan arrête au lave-linge court souvent jusqu'au mur.
      const h = hotteAuDessus(cs, Math.max(0, q.u0 - 0.3), Math.min(d.longueur, q.u1 + 0.3), haut);
      if (!h) continue;
      const [a, b] = [(h.u0 - q.u) * q.signe, (h.u1 - q.u) * q.signe];
      out[k] = { ...out[k], hotte: { u0: Math.min(a, b), u1: Math.max(a, b) } };
    }
  }
  return out.every((o, k) => o === objets[k]) ? objets : out;
}

/** Le relevé, ses meubles de cuisine lus. */
export function avecLesFacadesLues(r: ScanResult): ScanResult {
  const devants = r.devants;
  if (!devants?.length) return r;
  const murs = [...(r.surfaces ?? []), ...(r.rooms ?? []).flatMap((p) => p.surfaces ?? [])];
  const pied = (id: string) => {
    const m = murs.find((s) => s.id === id);
    return m?.transform ? m.transform[13] - m.height / 2 : undefined;
  };
  const objects = lireLesFacades(r.objects ?? [], devants, pied);
  const rooms = r.rooms?.map((p) => {
    const o = lireLesFacades(p.objects ?? [], devants, pied);
    return o === p.objects ? p : { ...p, objects: o };
  });
  const change = objects !== r.objects || rooms?.some((p, k) => p !== r.rooms![k]);
  return change ? { ...r, objects, ...(rooms ? { rooms } : {}) } : r;
}
