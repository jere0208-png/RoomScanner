/**
 * LE COFFRE DE VOLET ROULANT, CHERCHÉ COMME UNE BOÎTE, avec le bruit du vrai iPhone.
 *
 * Né du relevé du patron, le 02/01/2027, le premier où tout est dans les points, et où
 * le lecteur d'avant (`lireAvec`, `hautDesMurs`) ne trouvait rien. Ce qu'il avait que
 * nos scènes n'avaient pas : la face du coffre en DEUX exemplaires à cinq centimètres
 * l'un de l'autre (le suivi a glissé), un troisième fantôme du mur, des rideaux pendus
 * au plafond DEVANT le coffre, et aucun flou mesuré. Chaque garde, réglée sur des
 * scènes propres, suffisait à tout refuser.
 *
 * Ici chaque avancée possible (`w`) est essayée, et la boîte se juge en entier :
 *   — SA FACE monte au plafond et remplit son rectangle, ce qu'un rideau cache ôté ;
 *   — SON DESSOUS se voit, de niveau, du mur jusqu'à la face, sur sa longueur ;
 *   — SA PLACE : au-dessus d'une baie, qu'elle couvre.
 *
 * LA CANTONNIÈRE EST CREUSE, et c'est sa pente qui la trahit : sous elle, l'iPhone relie
 * son bord au mur que l'on voit derrière, plus haut. Ce faux dessous REMONTE vers le mur ;
 * un vrai reste de niveau. Le compte des points, lui, ne sépare rien sur un vrai relevé.
 * Et l'on voit parfois LE PLAFOND DERRIÈRE SA FACE (`derriereElle`).
 * LE CLIMATISEUR laisse du jour au-dessus de lui. L'ARMOIRE et le RIDEAU n'ont pas de dessous.
 */
import type { PointDuHaut } from './hautDesMurs';

const COL = 0.1;
const ETAGE = 0.05;
const mediane = (xs: readonly number[]) => (xs.length === 0 ? NaN : [...xs].sort((a, b) => a - b)[xs.length >> 1]);
function tas(xs: readonly number[], large: number): { x: number; n: number } {
  const s = [...xs].sort((a, b) => a - b);
  let [de, n, x] = [0, 0, NaN];
  for (let i = 0; i < s.length; i++) {
    while (s[i] - s[de] > 2 * large) de++;
    if (i - de + 1 > n) { n = i - de + 1; x = s[(i + de) >> 1]; }
  }
  return { x, n };
}

export interface Candidat {
  de: number; a: number; avance: number; bas: number;
  large: number; face: number; plein: number; rangees: number; dessous: number; colsDessous: number; rangsDessous: number; partDessous: number; pente: number; tremble: number;
  suite: number; creuxBas: number; creuxHaut: number; nuG: number; nuD: number; plis: number; haut: number; cache: number; auRas: number; marche: number; peuAuFond: boolean; derriereElle: number; libreG: number; libreD: number; cacheG?: number; cacheD?: number;
}

/** Les boîtes possibles devant ce mur, sous un plafond à `H` ; la plus remplie d'abord. */
export function candidats(points: readonly PointDuHaut[], longueur: number, H: number, etale: number): Candidat[] {
  const jeu = Math.min(0.015, Math.max(0, etale - 0.008));
  const e = 0.025 + jeu;
  const cols = Math.max(1, Math.round(longueur / COL));
  const colDe = (u: number) => Math.min(cols - 1, Math.max(0, Math.floor(u / COL)));
  const debout = points.filter((p) => p.quoi === 0 && p.v - H > -0.95);
  const couches = points.filter((p) => p.quoi === 3 && p.v - H > -0.66 && p.v - H < -0.09);
  const bande = debout.filter((p) => p.v - H > -0.34 && p.v - H < -0.02 && p.w > 0.07 && p.w < 0.65);
  const n = new Array<number>(60).fill(0);
  for (const p of bande) for (let k = Math.ceil((p.w - e) * 100); k <= Math.floor((p.w + e) * 100); k++) if (k >= 8 && k < 60) n[k]++;
  const pics = n.map((x, k) => ({ x, k })).filter(({ x, k }) => x >= 15 && n.slice(Math.max(0, k - 3), k + 4).every((y) => y <= x)).sort((a, b) => b.x - a.x);
  const pris: number[] = [];
  for (const { k } of pics) if (pris.every((q) => Math.abs(q - k) > 3)) pris.push(k);
  const out: Candidat[] = [];
  for (const k of pris.slice(0, 6)) {
    const c = k / 100;
    const dans = (p: PointDuHaut) => Math.abs(p.w - c) <= e;
    const occ = (garde: (p: PointDuHaut) => boolean) => {
      const m = new Map<number, number>();
      for (const p of debout) if (garde(p)) { const q = colDe(p.u) * 100 + Math.floor((H - p.v) / ETAGE); m.set(q, (m.get(q) ?? 0) + 1); }
      return m;
    };
    const [face, devant] = [occ(dans), occ((p) => p.w > c + 0.05 + jeu && p.w < 1)];
    const portees = Array.from({ length: cols }, (_, i) => [0, 1, 2, 3, 4].filter((r) => (face.get(i * 100 + r) ?? 0) > 0).length);
    const caches = Array.from({ length: cols }, (_, i) => [0, 1, 2, 3, 4].filter((r) => (devant.get(i * 100 + r) ?? 0) > 0).length);
    const nu = Array.from({ length: cols }, () => 0);
    for (const p of debout) if (p.w > -0.15 && p.w < c - 0.08 && p.v - H > -0.3 && p.v - H < -0.03) nu[colDe(p.u)]++;
    let [de, a] = [0, -1];
    for (let i = 0; i < cols; i++) {
      if (portees[i] < 2) continue;
      let [j, fin, trou] = [i, i, 0];
      while (j + 1 < cols) {
        j++;
        if (portees[j] >= 2) { fin = j; trou = 0; } else { trou += caches[j] >= 2 || nu[j] === 0 ? 1 : 2; if (trou > 4) break; }
      }
      if (fin - i > a - de) [de, a] = [i, fin];
      i = fin;
    }
    if (a - de < 3) continue;
    const dedans = (p: PointDuHaut) => { const i = colDe(p.u); return i >= de && i <= a; };
    const large = a - de + 1;
    const sous = couches.filter((p) => dedans(p) && p.w > 0 && p.w < c + 0.04);
    const fond = tas(sous.map((p) => p.v - H), 0.02 + jeu);
    const plat = sous.filter((p) => Math.abs(p.v - H - fond.x) <= 0.025 + jeu);
    // Là où la face s'arrête : la meilleure coupure entre des étages pleins et des étages vides.
    const parEtage = new Array<number>(19).fill(0);
    for (const p of debout) if (dans(p) && dedans(p)) { const r = Math.floor((H - p.v) / ETAGE); if (r >= 0 && r < 19) parEtage[r]++; }
    const moyHaut = (r: number) => parEtage.slice(1, r).reduce((x, y) => x + y, 0) / Math.max(1, r - 1);
    let [arrete, saut] = [NaN, -1];
    for (let r = 3; r <= 13; r++) { const s = moyHaut(r) - (parEtage[r + 1] + parEtage[r + 2] + parEtage[r + 3]) / 3; const rr = s * Math.sqrt(r); if (rr > saut) [arrete, saut] = [r, rr]; }
    const bas = plat.length >= 6 ? fond.x : -arrete * ETAGE;
    const rangs = Math.max(2, Math.round(-bas / ETAGE));
    let [pleines, vues, n0] = [0, 0, 0];
    // Une colonne où rien n'a rien rendu, ni devant ni derrière, n'a pas été regardée : elle ne dit pas « trou ».
    const regardees = new Set(debout.filter((p) => p.v - H > bas && p.w > -0.2 && p.w < 1).map((p) => colDe(p.u)));
    for (let i = de; i <= a; i++) if (regardees.has(i)) for (let r = 0; r < rangs; r++) {
      const f = (face.get(i * 100 + r) ?? 0) > 0;
      if (!f && (devant.get(i * 100 + r) ?? 0) > 0) continue;
      vues++; n0 += face.get(i * 100 + r) ?? 0; if (f) pleines++;
    }
    // Peu de points ne remplissent pas toutes les cases d'une face pourtant pleine : ce que le hasard en laisserait vides ne compte pas.
    const attendu = vues === 0 ? 1 : 1 - Math.exp(-Math.max(1, n0 / vues));
    const bandeF = debout.filter((p) => dans(p) && dedans(p) && p.v - H > bas + 0.02 && p.v - H < -0.03);
    const mu = mediane(bandeF.map((p) => p.u));
    const [sxy, sxx] = bandeF.reduce(([x, y], p) => [x + (p.u - mu) * (p.w - c), y + (p.u - mu) ** 2], [0, 1e-9]);
    const penteU = Math.max(-0.02, Math.min(0.02, sxy / sxx));
    const ws = bandeF.map((p) => p.w - penteU * (p.u - mu));
    const avance = mediane(ws);
    const aire = (h: number) => Math.max(0.03, h) * large * COL;
    const dens = bandeF.length / aire(-bas - 0.05);
    const suite = debout.filter((p) => dans(p) && dedans(p) && p.v - H < bas - 0.06 && p.v - H > bas - 0.24).length / aire(0.18) / dens;
    const derriere = debout.filter((p) => dedans(p) && p.w > -0.15 && p.w < c - 0.07 - jeu);
    const [hb, hh] = [Math.min(0.12, -bas * 0.5), Math.max(0.04, -bas - 0.15)];
    const creuxBas = derriere.filter((p) => p.v - H > bas + 0.02 && p.v - H < bas + hb).length / aire(hb - 0.02) / dens;
    const creuxHaut = derriere.filter((p) => p.v - H >= bas + hb && p.v - H < -0.03).length / aire(hh) / dens;
    const [mw, mv] = [sous.reduce((s, p) => s + p.w, 0) / (sous.length || 1), sous.reduce((s, p) => s + p.v, 0) / (sous.length || 1)];
    const pres = sous.filter((p) => Math.abs(p.v - H - fond.x) < 0.08);
    const [wv, ww] = pres.reduce(([x, y], p) => [x + (p.w - mw) * (p.v - mv), y + (p.w - mw) ** 2], [0, 1e-9]);
    const nRangs = Math.max(1, Math.round(avance / 0.04));
    const us = bandeF.map((p) => p.u).sort((x, y) => x - y);
    const [t0, t1] = [us[Math.floor(us.length * 0.01)], us[Math.ceil(us.length * 0.99) - 1]];
    const auRas = debout.filter((p) => dans(p) && dedans(p) && p.v - H > -0.05 && p.v - H < -0.01).length / aire(0.04) / dens;
    const auFond = (k: number) => sous.filter((p) => p.w < avance * k && Math.abs(p.v - H - bas) < 0.1).map((p) => p.v - H);
    const duFond = auFond(0.35).length >= 6 ? auFond(0.35) : auFond(0.6);
    const auBord = sous.filter((p) => p.w > avance * 0.66 && Math.abs(p.v - H - bas) < 0.1).map((p) => p.v - H);
    const marche = duFond.length < 4 || auBord.length < 4 ? 0 : mediane(duFond) - mediane(auBord);
    // Un rideau cache un bout de la face : son dessous continue, lui, et aucun mur nu ne se voit là.
    const bout = (d0: number, pas: 1 | -1) => {
      let [i, mieux] = [d0 + pas, d0];
      for (; i >= 0 && i < cols && nu[i] === 0; i += pas) {
        const la = couches.filter((p) => colDe(p.u) === i && p.w > 0 && p.w < avance + 0.04 && Math.abs(p.v - H - bas) < 0.035);
        if (la.length >= 2) mieux = i; else if (Math.abs(i - mieux) > 1) break;
      }
      if (mieux === d0) return undefined;
      const us = couches.filter((p) => (pas === 1 ? p.u > d0 * COL : p.u < (d0 + 1) * COL) && Math.abs(colDe(p.u) - d0) <= Math.abs(mieux - d0) && p.w > 0 && p.w < avance + 0.04 && Math.abs(p.v - H - bas) < 0.035).map((p) => p.u).sort((x, y) => (x - y) * pas);
      return us[Math.floor(us.length * 0.97)];
    };
    // Le plafond, vu derrière la face : elle est creuse, ou ne le touche pas.
    const auPlafond = (w0: number, w1: number) => points.filter((p) => p.quoi === 3 && p.u > t0 + 0.05 && p.u < t1 - 0.05 && Math.abs(p.v - H) < 0.09 && p.w > w0 && p.w < w1).length / (w1 - w0);
    const derriereElle = avance < 0.11 ? 0 : auPlafond(0.02, avance - 0.07) / Math.max(1, auPlafond(avance + 0.05, avance + 0.35));
    /** Jusqu'où, de ce côté, rien ne montre le mur nu. */
    const nonVu = (d0: number, pas: 1 | -1) => { let i = d0; while (i + pas >= 0 && i + pas < cols && nu[i + pas] === 0) i += pas; return pas === 1 ? (i + 1) * COL : i * COL; };
    const [b0, b1] = plat.length >= 6 ? [bout(de, -1), bout(a, 1)] : [];
    out.push({
      auRas, marche, derriereElle, libreG: nonVu(de, -1), libreD: nonVu(a, 1), peuAuFond: auFond(0.35).length < auBord.length * 0.35, ...(b0 !== undefined && b0 < t0 ? { cacheG: t0 - b0 } : {}), ...(b1 !== undefined && b1 > t1 ? { cacheD: b1 - t1 } : {}),
      de: t0, a: t1, avance, bas, large: large * COL, face: bandeF.length, plein: Math.min(1, pleines / Math.max(1, vues) / attendu), cache: 1 - vues / (large * rangs),
      rangees: rangs, dessous: plat.length, colsDessous: new Set(plat.map((p) => colDe(p.u))).size / large,
      rangsDessous: new Set(plat.map((p) => Math.min(nRangs - 1, Math.floor(p.w / 0.04)))).size / nRangs, partDessous: plat.length / Math.max(1, sous.length),
      pente: wv / ww, tremble: mediane(pres.map((p) => Math.abs(p.v - H - fond.x))), suite, creuxBas, creuxHaut,
      nuG: nu.slice(Math.max(0, de - 5), Math.max(0, de - 1)).filter((x) => x > 0).length, nuD: nu.slice(a + 2, a + 6).filter((x) => x > 0).length,
      plis: mediane(ws.map((w) => Math.abs(w - avance))), haut: H - Math.max(...bandeF.map((p) => p.v)),
    });
  }
  return out.sort((x, y) => y.face * y.plein - x.face * x.plein);
}

/** Une baie de ce mur : où elle est, où est son haut (m, depuis le plafond une fois dans `lireLaBoite`), et si RoomPlan dit « fenêtre ». */
export interface Ouverture { u: [number, number]; haut?: number; fenetre: boolean }

/**
 * Ce qu'un coffre de volet peut mesurer ; une corniche, un store avancent de moins de dix
 * centimètres. `meuble` : au-delà, c'est un placard : il en fait trente au moins. Plus d'avancée
 * seulement là où un placard ne va pas : au-dessus d'une fenêtre, moins haut que lui (`plat`), ou
 * d'un angle à l'autre (`coffrage`) ; et sans baie, d'un angle à l'autre et très plat (`retombee`).
 */
const COTES = {
  mince: 0.125, haut: [0.14, 0.58], long: 0.6, seul: 1.3, meuble: { sansFenetre: 0.28, fenetre: 0.33 },
  plat: { haut: 0.33, avance: 0.36 }, coffrage: 0.47, retombee: { haut: 0.23, avance: 0.62 },
};
/** Un climatiseur ne dépasse pas un mètre dix, et respire au-dessus de lui : rien de moins long ne laisse de jour sous le plafond. */
const CLIM = { long: 1.15, jour: 0.045, auRas: 0.25, baie: 0.14 };
/** La part vue de chaque chose ; `creux` : sa pente qui remonte vers le mur, plus ce qu'on voit du mur juste au-dessus du dessous. */
const VU = { plein: 0.78, colonnes: 0.45, rangs: 0.6, part: 0.42, creux: 0.25, suite: 0.8, plis: 0.035, points: 14, face: 30, regardes: 0.55 };
/** Sans baie pour dire ce que c'est, tout doit être net. */
const SEUL = { plein: 0.85, colonnes: 0.8, rangs: 0.8, part: 0.55, creux: 0.2, suite: 0.55, plis: 0.03, points: 30, face: 60, regardes: 0.55 };

/** Les baies que cette boîte couvre, à quinze pour cent près. */
const sousElle = (c: { de: number; a: number }, ouvertures: readonly Ouverture[], longueur: number) => ouvertures.filter(({ u: [g, d] }) =>
  Math.min(d, c.a + 0.05) - Math.max(g, c.de - 0.05) > Math.max(0.1, (Math.min(d, longueur) - Math.max(0, g)) * 0.85));

/** Pourquoi cette boîte n'est pas un coffre ; `null` : c'en est un. */
export function refuser(c: Candidat, ouvertures: readonly Ouverture[], longueur: number): string | null {
  const sur = sousElle(c, ouvertures, longueur);
  const long = c.a - c.de;
  const s = sur.length > 0 ? VU : SEUL;
  if (c.avance < COTES.mince) return 'mince';
  // Un rideau devant : RoomPlan peut dire « porte », c'est une fenêtre.
  const fenetre = sur.some((o) => o.fenetre) || (sur.length > 0 && c.cache > 0.1);
  const murAMur = c.de === 0 && c.a === longueur;
  const max = fenetre ? Math.max(COTES.meuble.fenetre, -c.bas < COTES.plat.haut ? COTES.plat.avance : 0, murAMur ? COTES.coffrage : 0)
    : murAMur && sur.length === 0 && -c.bas < COTES.retombee.haut ? COTES.retombee.avance : COTES.meuble.sansFenetre;
  if (c.avance > max) return 'meuble';
  if (-c.bas < COTES.haut[0] || -c.bas > COTES.haut[1]) return 'haut';
  if (long < (sur.length > 0 ? COTES.long : COTES.seul)) return 'court';
  if (c.derriereElle > 0.05) return 'ouvert';
  if (c.haut > (long < CLIM.long ? CLIM.jour : 0.075)) return 'jour';
  if (long < CLIM.long && (c.auRas < CLIM.auRas || !sur.some((o) => o.haut === undefined || o.haut > c.bas - CLIM.baie))) return 'jour';
  if (sur.length > 0 && !sur.some((o) => o.haut === undefined || o.haut < c.bas + 0.2)) return 'baie';
  if (c.dessous < s.points || c.colsDessous < s.colonnes || c.rangsDessous < s.rangs || c.partDessous < s.part) return 'sansDessous';
  if (c.plein < s.plein || c.face < s.face || c.cache > 1 - s.regardes) return 'trous';
  if (creux(c) > s.creux) return 'creux';
  if (c.suite > s.suite) return 'descend';
  if (c.plis > s.plis) return 'plis';
  return null;
}
export const creux = (c: Candidat) => Math.max(0, -c.pente) + 0.25 * Math.max(0, Math.min(1, c.creuxBas - c.creuxHaut)) + 3 * Math.max(0, Math.min(0.1, c.marche)) + (c.peuAuFond ? 0.1 : 0);

/** Ce que la face perd à ses bouts : l'arête arrondie ne regarde plus la pièce (mesuré : trois à quatre centimètres). */
const ARETE = 0.03;
/** Le coffre de ce mur, dans le repère de ses points, sous un plafond à `H`. `refus` : la meilleure boîte, et pourquoi ce n'en est pas un. */
export function lireLaBoite(points: readonly PointDuHaut[], longueur: number, H: number, ouvertures: readonly Ouverture[]): (Candidat & { refus: string | null; surBaie: boolean }) | null {
  const c = points.filter((p) => p.quoi === 3 && p.w > 0.7 && Math.abs(p.v - H) < 0.12);
  const etale = c.reduce((s, p) => s + Math.abs(p.v - H), 0) / Math.max(1, c.length);
  const o = ouvertures.map((x) => ({ ...x, haut: x.haut === undefined ? undefined : x.haut - H }));
  const deLoin = points.some((p) => p.loin) ? candidats(points, longueur, H, etale) : [];
  // De loin, on ne juge pas un dessous : un pixel y couvre plus d'un centimètre et demi de mur.
  const tous = candidats(points.filter((p) => !p.loin), longueur, H, etale).map((x) => {
    // Ses bouts, eux, se voient de loin.
    const loin = deLoin.find((y) => Math.abs(y.avance - x.avance) < 0.03 && Math.abs(y.bas - x.bas) < 0.03 && y.de < x.a && y.a > x.de);
    if (loin) x = { ...x, de: Math.min(x.de, loin.de), a: Math.max(x.a, loin.a) };
    let [de, a] = [Math.max(0, x.de - (x.cacheG ?? 0) - ARETE), Math.min(longueur, x.a + (x.cacheD ?? 0) + ARETE)];
    // Un rideau a tout caché d'un côté : il couvre au moins sa baie, tant qu'aucun mur nu ne dit le contraire.
    for (const { u } of o) {
      if (Math.min(u[1], a) - Math.max(u[0], de) < (u[1] - u[0]) * 0.5) continue;
      de = Math.min(de, Math.max(x.libreG, u[0] - 0.05)); a = Math.max(a, Math.min(x.libreD, u[1] + 0.05));
    }
    if (de < 0.15 && x.nuG === 0) de = 0;
    if (a > longueur - 0.15 && x.nuD === 0) a = longueur;
    const y = { ...x, de, a };
    return { ...y, refus: refuser(y, o, longueur), surBaie: sousElle(y, o, longueur).length > 0 };
  });
  return tous.find((x) => x.refus === null) ?? tous[0] ?? null;
}
