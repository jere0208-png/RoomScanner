/**
 * LE HAUT D'UNE BAIE, TRANCHÉ SANS DEMANDER.
 *
 * Le patron : « si rien de détecté autour d'une fenêtre, ça doit être sûrement
 * qu'il n'y a rien à détecter si le scan a bien fait son travail ». Pour en
 * avoir le droit, il faut distinguer « regardé, rien » de « pas regardé ». Et
 * un faux coffre est pire qu'un coffre manqué : on ne pose que sur des preuves
 * qui s'accordent.
 *
 * Le natif ne juge rien : il rend les points autour de chaque baie, ramenés à
 * elle. `u` le long du mur depuis son axe, `v` depuis son HAUT, `w` vers la
 * pièce. Tout se décide ici, donc tout s'éprouve sans iPhone
 * (`tools/epreuves/scenesDuScan.ts`).
 *
 * Un coffre est une boîte : une face plane, un DESSOUS qui la relie au mur,
 * posée au ras de la baie et aussi large qu'elle. Un tissu n'a pas de dessous ;
 * un climatiseur, un meuble laissent du mur nu sous eux.
 */

import type { AbordsDeBaie, HautDeBaie, ObjectData, ScanResult, SurfaceData } from 'react-native-room-scan';

/** Les points près d'une baie, en mètres. */
export type PointDeBaie = readonly [u: number, v: number, w: number];

export type HautLu = HautDeBaie;
type EtatDuHaut = HautLu['etat'];
type RaisonDuHaut = NonNullable<HautLu['raison']>;

const mediane = (xs: number[]) => {
  if (xs.length === 0) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

/** Un coffre courant avance de 6 à 30 cm et fait 16 à 45 cm de haut ; un store enrouleur, 11 au plus. */
export const COFFRE = { avanceMin: 0.055, avanceMax: 0.3, hautMin: 0.15, hautMax: 0.45 };
/** Au-delà de 30 cm : un coffre de rénovation, ou un meuble haut. La seule question qui reste (`questions-scan.md`). */
const PROFOND_MAX = 0.5;
/**
 * CE QUI RESSEMBLE À UN COFFRE. Un climatiseur mural : au moins 17 cm de
 * profondeur ET 24 de haut, jamais plus d'un mètre de large. Un meuble haut :
 * au moins 24 ET 28, de toute largeur. Hors de ces tailles, ce n'en est pas un.
 */
const climatiseur = (avance: number, haut: number, large: number) => avance > 0.17 && haut > 0.235 && large < 1.02;
const meuble = (avance: number, haut: number) => avance > 0.235 && haut > 0.28;
/** Un coffre déborde à peine de sa baie. Vingt-cinq centimètres d'un côté : une poutre, une retombée. */
const DEBORD_MAX = 0.25;
/** Ce que la face remue de plus que le mur d'à côté : 0 à 5 mm un coffre, 12 des plis de 2 cm. */
const PLIS = 0.0065;
/** Au-delà, la profondeur est lissée : tout bord a l'air d'avoir un dessous, donc aucun ne le prouve. */
const LISSE = 0.015;

/** La hauteur du plafond au-dessus de la baie (m), s'il est là et qu'il ferme tout. */
function plafondAuRas(p: readonly PointDeBaie[], demi: number): number | null {
  const loin = p.filter(([u, v, w]) => Math.abs(u) < demi + 0.2 && v > -0.08 && v < 0.6 && w > 0.35);
  if (loin.length < 12) return null;
  const v = mediane(loin.map((x) => x[1]));
  if (loin.filter((x) => Math.abs(x[1] - v) < 0.025).length < loin.length * 0.8) return null;
  // Couché : il occupe toute la profondeur, pas seulement le devant d'un meuble.
  if (p.filter(([u, y, w]) => Math.abs(u) < demi + 0.2 && Math.abs(y - v) < 0.03 && w > 0.05 && w < 0.35).length < 12) return null;
  const dessus = p.filter(([u, y]) => Math.abs(u) < demi && y > v + 0.05).length;
  return dessus <= p.filter(([u, y]) => Math.abs(u) < demi && y > v - 0.05).length * 0.02 ? v : null;
}

/**
 * LE VRAI FLOU D'UNE ARÊTE : la largeur sur laquelle la profondeur passe du
 * mur à la face, aux bords qui n'ont pas de dessous (m). Nette, elle se lit au
 * tremblement près ; devinée par l'iPhone, elle fait plusieurs centimètres. Ce
 * chiffre du premier relevé réel décidera des réglages.
 */
function largeurDeLaMarche(p: readonly PointDeBaie[], avance: number, [u0, u1, v0, v1]: readonly [number, number, number, number]): number | undefined {
  const bords: number[] = [];
  const lire = (xs: { d: number; w: number }[]) => {
    // De part et d'autre du bord, l'avancée moyenne tous les cinq millimètres.
    const part = Array.from({ length: 40 }, () => [0, 0]);
    for (const { d, w } of xs) {
      const c = part[Math.floor((d + 0.1) / 0.005)];
      if (c && w > -0.05 && w < avance + 0.05) { c[0] += Math.max(0, Math.min(1, w / avance)); c[1]++; }
    }
    const passe = (seuil: number) => {
      for (let i = 0; i + 2 < 40; i++) {
        const [s0, n] = [part[i][0] + part[i + 1][0] + part[i + 2][0], part[i][1] + part[i + 1][1] + part[i + 2][1]];
        if (n >= 3 && s0 / n < seuil) return i * 0.005;
      }
      return NaN;
    };
    // Du 80 % au 20 % de l'avancée, moins la fenêtre de lecture.
    const l = passe(0.2) - passe(0.8);
    if (xs.length >= 30 && Number.isFinite(l)) bords.push(Math.max(0, l));
  };
  const [ici, haut] = [p.filter((x) => x[1] > v0 + 0.03 && x[1] < v1 - 0.03), p.filter((x) => x[0] > u0 + 0.05 && x[0] < u1 - 0.05)];
  lire(ici.map(([u, , w]) => ({ d: u0 - u, w })).filter((x) => Math.abs(x.d) < 0.1));
  lire(ici.map(([u, , w]) => ({ d: u - u1, w })).filter((x) => Math.abs(x.d) < 0.1));
  lire(haut.map(([, v, w]) => ({ d: v - v1, w })).filter((x) => Math.abs(x.d) < 0.1));
  return bords.length ? mediane(bords) : undefined;
}

export function lireLeHaut(points: readonly PointDeBaie[], largeur: number): HautLu {
  const demi = largeur / 2;
  // Le nu du mur, de chaque côté : le relevé peut glisser, la baie être tournée.
  const cote = (s: 1 | -1) => points.filter(([u, v, w]) => u * s > demi + 0.2 && u * s < demi + 0.75 && Math.abs(w) < 0.07 && v > -0.6);
  const [g, d] = [cote(-1), cote(1)];
  const milieu = (xs: readonly PointDeBaie[]) => [mediane(xs.map((p) => p[0])), mediane(xs.map((p) => p[2]))] as const;
  const [assezG, assezD] = [g.length >= 12, d.length >= 12];
  const [ug, wg] = milieu(g);
  const [ud, wd] = milieu(d);
  const biais = assezG && assezD ? (wd - wg) / (ud - ug) : 0;
  const nu = assezG && assezD ? wg - biais * ug : assezG ? wg : assezD ? wd : 0;
  const p = points.map(([u, v, w]) => [u, v, w - nu - biais * u] as PointDeBaie);
  // Le mur dit lui-même combien ce relevé tremble : tout le reste se mesure à lui.
  const cotes = [...g, ...d].map(([u, , w]) => Math.abs(w - nu - biais * u));
  const tremble = cotes.length < 12 ? 0.01 : Math.min(0.03, Math.max(0.004, 1.48 * mediane(cotes)));

  // Ce qu'on a vu : la largeur de la baie, en colonnes de 8 cm, de 2 à 34 cm au-dessus.
  const cols = Math.max(4, Math.round(largeur / 0.08));
  const colonne = (u: number) => Math.min(cols - 1, Math.max(0, Math.floor(((u + demi) / largeur) * cols)));
  const dessus = p.filter(([u, v, w]) => Math.abs(u) < demi && v > 0.02 && v < 0.34 && w > -0.1 && w < 0.6);
  /*
    VUE, UNE COLONNE L'EST À DEUX HAUTEURS, dont une au-delà de douze
    centimètres. Balayer le seul bord de la fenêtre n'apprend rien du coffre ;
    mais le mur au-dessus d'un coffre se cache derrière lui, vu d'en bas.
  */
  const etages = Array.from({ length: cols }, () => [0, 0, 0]);
  for (const [u, v] of dessus) etages[colonne(u)][v < 0.12 ? 0 : v < 0.21 ? 1 : 2]++;
  const vu = etages.filter(([a, b, c]) => (a >= 2 && b >= 2) || (c >= 2 && a + b >= 2)).length / cols;
  /*
    LE PLAFOND AU RAS DE LA FENÊTRE : une surface couchée, à la même hauteur du
    mur jusqu'à plus de trente-cinq centimètres devant lui, et rien au-dessus.
    Il n'y a pas la place d'un coffre : c'est « rien », et on sait pourquoi. On
    disait « l'iPhone n'y a rien lu de sûr », ce qui était faux.
  */
  const auPlafond = plafondAuRas(p, demi);
  if (auPlafond !== null && auPlafond < 0.09) return { etat: 'rien', raison: 'plafond', vu };
  /*
    UN COFFRE EST AUSSI LARGE QUE SA BAIE : la moitié de la largeur suffit à le
    voir, ou à être sûr qu'il n'y est pas. Un trou dans le relevé n'en cache pas un.
  */
  if (vu < 0.5 || dessus.length < 30) return { etat: 'pasRegarde', vu };

  // Ce qui avance : l'avancée la plus fréquente, à 1 cm près.
  const devant = p.filter(([u, v, w]) => Math.abs(u) < demi && v > -0.12 && v < 0.55 && w > 0.045 && w < 0.6);
  const bacs = new Array<number>(62).fill(0);
  for (const [, , w] of devant) bacs[Math.floor(w * 100)]++;
  let pic = 0;
  let plein = 0;
  for (let i = 1; i < 61; i++) {
    const s = bacs[i - 1] + bacs[i] + bacs[i + 1];
    if (s > plein) [pic, plein] = [i, s];
  }
  const [bas0, large0] = [(pic + 0.5) / 100, Math.max(0.035, 3 * tremble)];
  const avance = mediane(devant.filter((x) => Math.abs(x[2] - bas0) < large0).map((x) => x[2]));
  // Une petite avancée ne doit pas ramasser le bruit du mur.
  const tient = Math.min(Math.max(0.03, 2.5 * tremble), avance * 0.45);
  const surFace = (x: PointDeBaie) => Math.abs(x[2] - avance) < tient;
  const face = p.filter((x) => surFace(x) && x[1] > -0.6 && x[1] < (auPlafond === null ? 0.75 : auPlafond - 0.02));
  const faceIci = face.filter(([u, v]) => Math.abs(u) < demi && v > 0 && v < 0.34);
  const colsFace = new Set(faceIci.map(([u]) => colonne(u))).size / cols;
  if (Number.isNaN(avance) || faceIci.length < Math.max(8, dessus.length * 0.12) || colsFace < 0.35) {
    // Rien n'avance sur assez de largeur. Quelques points devant : du bruit, ou un objet étroit.
    return { etat: 'rien', vu, ...(devant.length > dessus.length * 0.2 ? { raison: 'etroit' as const } : {}) };
  }

  // Ses bords, là où la face l'emporte sur ce qui l'entoure.
  const bord = (xs: number[], de: number, a: number, pas: number, autres: number[]) => {
    const n = Math.ceil((a - de) / pas);
    const f = new Array<number>(n).fill(0);
    const t = new Array<number>(n).fill(0);
    for (const x of xs) if (x >= de && x < a) f[Math.min(n - 1, Math.floor((x - de) / pas))]++;
    for (const x of autres) if (x >= de && x < a) t[Math.min(n - 1, Math.floor((x - de) / pas))]++;
    const fort = f.map((k, i) => k >= 2 && k >= (k + t[i]) * 0.5);
    // Le plus long morceau, un trou de 30 cm toléré : le relevé en a.
    const trou = Math.round((pas < 0.03 ? 0.05 : 0.32) / pas);
    let [mi, mf, i] = [0, -1, 0];
    while (i < n) {
      if (!fort[i]) { i++; continue; }
      let fin = i;
      for (let k = i + 1; k < n && k - fin <= trou; k++) if (fort[k]) fin = k;
      if (fin - i > mf - mi || mf < 0) [mi, mf] = [i, fin];
      i = fin + 1;
    }
    if (mf < 0) return null;
    // La place exacte du bord, dans son pas : là où la face passe sous la moitié.
    const part = (k: number) => (k < 0 || k >= n || f[k] + t[k] === 0 ? 0 : f[k] / (f[k] + t[k]));
    return [de + (mi + 1 - Math.min(1, part(mi)) - part(mi - 1)) * pas, de + (mf + Math.min(1, part(mf)) + part(mf + 1)) * pas] as const;
  };
  const dehors = p.filter((x) => !surFace(x) && x[2] < avance - 0.03);
  const enV = bord(face.filter(([u]) => Math.abs(u) < demi - 0.03).map((x) => x[1]), -0.6, 0.76, 0.02,
    dehors.filter(([u, , w]) => Math.abs(u) < demi - 0.03 && w < 0.03).map((x) => x[1]));
  if (!enV) return { etat: 'rien', vu };
  const [v0, v1] = enV;
  const enU = bord(face.filter((x) => x[1] > v0 && x[1] < v1).map((x) => x[0]), -demi - 0.7, demi + 0.7, 0.04,
    dehors.filter(([, v, w]) => v > v0 + 0.02 && v < v1 - 0.02 && w < 0.03).map((x) => x[0]));
  if (!enU) return { etat: 'rien', vu };
  // Un bord que le relevé n'a pas vu : rien ne dit qu'il s'arrête avant la baie.
  const nuACote = (de: number, a: number) => p.filter(([u, v, w]) => u > de && u < a && v > v0 + 0.02 && v < v1 - 0.02 && Math.abs(w) < 0.03).length;
  /*
    CE QUI DÉBORDE ONDULE-T-IL ? Un rideau ouvert pend à côté du coffre, à la
    même distance du mur : il l'allongeait d'autant. Une poutre, elle, est aussi
    plane au bout qu'au milieu.
  */
  const remue = (de: number, a: number) => mediane(face.filter(([u, v]) => u > de && u < a && v > v0 + 0.02 && v < v1 - 0.02).map((x) => Math.abs(x[2] - avance)));
  const calme = remue(-demi + 0.1, demi - 0.1);
  const rideau = (de: number, a: number) => a - de > DEBORD_MAX - 0.1 && remue(de, a) > Math.max(0.007, 1.8 * calme);
  const g0 = rideau(enU[0], -demi - 0.05) ? -demi : enU[0];
  const g1 = rideau(demi + 0.05, enU[1]) ? demi : enU[1];
  const u0 = g0 > -demi && nuACote(-demi, g0) < 4 ? -demi : g0;
  const u1 = g1 < demi && nuACote(g1, demi) < 4 ? demi : g1;
  const hauteur = v1 - v0;
  const dedans = face.filter(([u, v]) => u > u0 + 0.03 && u < u1 - 0.03 && v > v0 + 0.02 && v < v1 - 0.02);
  const plis = Math.sqrt(Math.max(0, mediane(dedans.map((x) => Math.abs(x[2] - avance))) ** 2 - (tremble / 1.48) ** 2));

  /*
    LE DESSOUS : des points ENTRE le mur et la face, au ras de son bord bas. Un
    tissu n'en a aucun : derrière, c'est vide. Comptés par colonne, pour qu'un
    amas ne fasse pas une arête. Mais la profondeur d'Apple est lissée : chaque
    marche y devient une pente. Elle le devient sur TOUS les bords ; le dessous,
    lui, n'est qu'en bas. On regarde donc d'abord si les autres bords ont une pente.
  */
  const marge = Math.max(0.025, 2 * tremble);
  const entre = ([, , w]: PointDeBaie) => w > marge && w < avance - marge;
  const nCols = Math.max(4, Math.round((u1 - u0) / 0.08));
  // Le plafond couvre toute la profondeur : contre lui, un bord n'en est pas un.
  const milieux = p.filter((x) => entre(x) && (auPlafond === null || x[1] < auPlafond - 0.035));
  const enBas = milieux.filter(([u, v]) => Math.abs(v - v0) < 0.035 && u > u0 && u < u1);
  const dessous = new Set(enBas.map(([u]) => Math.floor(((u - u0) / (u1 - u0)) * nCols))).size / nCols;
  // Par mètre de bord. Au plafond, il n'y a pas de bord haut : pas de mur au-dessus, on ne le compte pas.
  const parMetre = (n: number, l: number) => n / Math.max(0.1, l);
  const auBord = (b: number) => parMetre(milieux.filter(([u, v]) => Math.abs(u - b) < 0.035 && v > v0 + 0.03 && v < v1).length, hauteur - 0.03);
  const murAuDessus = p.filter(([u, v, w]) => u > u0 && u < u1 && v > v1 + 0.03 && v < v1 + 0.13 && Math.abs(w) < 0.03).length >= 8;
  const autres = [auBord(u0), auBord(u1)];
  if (murAuDessus) autres.push(parMetre(milieux.filter(([u, v]) => Math.abs(v - v1) < 0.035 && u > u0 && u < u1).length, u1 - u0));
  /*
    LISSÉ ? La part de points « entre deux » sur les autres bords, où un relevé
    fidèle n'en a presque aucun, une joue vue de côté mise à part : la médiane.
  */
  const airFace = dedans.length / Math.max(0.01, (u1 - u0 - 0.06) * (hauteur - 0.04));
  const pente = [...autres].sort((a, b) => a - b)[autres.length === 3 ? 1 : 0] / Math.max(1, airFace * 0.07);

  /*
    COLLÉ À LA BAIE ? Juste sous lui, sur huit centimètres : du mur nu, c'est un
    climatiseur ou un meuble ; la baie en retrait, ou une vitre qui ne rend
    rien, c'est un coffre. 1 : la baie ; 0 : du mur nu puis la baie ; 0,5 : on ne sait pas.
  */
  const largeurLue = Math.max(0.2, Math.min(demi, u1) - Math.max(-demi, u0) - 0.12);
  const densite = (dedans.length / Math.max(0.02, hauteur - 0.04)) * Math.min(1, largeurLue / Math.max(0.1, u1 - u0 - 0.06));
  const nuA = (de: number, a: number) =>
    p.filter(([u, v, w]) => u > Math.max(-demi, u0) + 0.06 && u < Math.min(demi, u1) - 0.06 && v >= de && v < a && Math.abs(w) < 0.025).length
      / Math.max(1, densite * (a - de));
  // Combien de mur nu avant la baie, centimètre par centimètre (deux à la fois : le relevé est bruité).
  let mur = 0;
  while (mur < 0.24 && nuA(v0 - mur - 0.03, v0 - mur - 0.01) >= 0.3) mur += 0.01;
  const pointsNus = p.filter(([u, v, w]) => u > Math.max(-demi, u0) + 0.06 && u < Math.min(demi, u1) - 0.06 && v > v0 - mur - 0.01 && v < v0 - 0.01 && Math.abs(w) < 0.025).length;
  // Peu de points : quelques-uns mal placés font un pan de mur qui n'existe pas.
  const sur = pointsNus >= 15 && nuA(v0 - mur * 0.7 - 0.01, v0 - 0.01) >= 0.5;
  const colle = mur <= 0.025 ? 1 : mur >= 0.24 || !sur ? 0.5 : 0;

  const deborde = Math.max(-demi - u0, u1 - demi);
  const marche = largeurDeLaMarche(p, avance, [u0, u1, v0, v1]);
  const preuves = { face: dedans.length, plis, dessous, pente, colle, avance, hauteur, deborde, tremble, ...(marche === undefined ? {} : { marche }) };
  const dire = (etat: EtatDuHaut, raison?: RaisonDuHaut): HautLu => ({ etat, vu, preuves, ...(raison ? { raison } : {}) });

  // Autre chose, reconnu.
  const ailleurs = p.filter(([u, v]) => Math.abs(u) > demi + 0.35 && Math.abs(u) < demi + 0.75 && v > v0 + 0.02 && v < v1 - 0.02);
  if (ailleurs.length >= 12 && ailleurs.filter(surFace).length > ailleurs.length * 0.5) return dire('rien', 'retombee');
  /*
    UNE FACE QUI ONDULE, MAIS UN DESSOUS : un tissu n'en a pas. C'est un relevé
    dont le suivi a glissé entre deux passages, et peut-être un coffre. Dire
    « rien » serait faux (contre-expert, dérive de ±3 cm).
  */
  if (plis > PLIS) return dessous >= 0.7 && hauteur >= COFFRE.hautMin && v0 >= -0.2 ? dire('doute', 'plis') : dire('rien', 'plis');
  if (hauteur < COFFRE.hautMin) return dire('rien', 'mince');
  if (v0 < -0.2) return dire('rien', 'plis');
  // Trop peu pour être tracé : la promesse commence à 6 cm.
  if (avance < COFFRE.avanceMin) return dire('rien', 'mince');
  if (avance > PROFOND_MAX) return dire('rien', 'profond');
  if (hauteur > COFFRE.hautMax) return dire('rien', 'haut');
  if (colle === 0 || v0 > 0.16) return dire('rien', 'detache');
  // Il doit couvrir la baie, au cadrage de RoomPlan près.
  const manque = Math.max(u0 + demi, demi - u1);
  if (manque > 0.2) return dire('rien', 'etroit');

  // Une boîte ? Puis, laquelle.
  if (dedans.length < 25) return dire('doute', 'irregulier');
  // Un relevé qui tremble sème des points partout : il en faut plus pour y croire.
  if (dessous < (tremble > 0.015 ? 0.7 : 0.4) || pente > LISSE) return dire('doute', 'sansDessous');
  const coffre = { avance, bas: v0, haut: v1, gauche: u0, droite: u1 };
  if (avance > COFFRE.avanceMax) {
    // Au ras de la baie ET de sa largeur : la seule boîte dont on demande ce qu'elle est.
    return colle === 1 && mur < 0.02 && v0 < 0.055 && deborde < DEBORD_MAX ? { ...dire('doute', 'profond'), coffre } : dire('rien', 'profond');
  }
  if ((colle < 1 || mur > 0.005 || manque > 0.1 || u0 !== enU[0] || u1 !== enU[1] || v0 > 0.055) && climatiseur(avance, hauteur, enU[1] - enU[0])) return dire('doute', 'boite');
  if ((colle < 1 || mur > 0.005 || manque > 0.1 || v0 > 0.02) && meuble(avance, hauteur)) return dire('doute', 'boite');
  if (deborde > DEBORD_MAX) return dire('doute', 'deborde');
  return { ...dire('coffre'), coffre };
}

const enPoints = (mm: readonly number[]): PointDeBaie[] => {
  const out: PointDeBaie[] = [];
  for (let i = 0; i + 2 < mm.length; i += 3) out.push([mm[i] / 1000, mm[i + 1] / 1000, mm[i + 2] / 1000]);
  return out;
};

/** Pourquoi l'on n'a rien vu : la première marche qui a manqué. */
const pourquoiPasRegarde = (r: AbordsDeBaie['regard']): RaisonDuHaut =>
  r.champ === 0 ? 'horsChamp' : r.pres === 0 ? 'loin' : r.lent === 0 ? 'vite' : 'sansPoint';

/**
 * LES DEUX MATIÈRES, CROISÉES. La profondeur conclut ; le maillage, qu'Apple
 * peut aplatir, ne dit jamais « rien » : il ne fait que confirmer. Un coffre
 * que la profondeur a vu sans son dessous, et que le maillage voit entier, se
 * pose : deux preuves. Vu par le maillage seul, non : une preuve, et la moins
 * sûre.
 */
export function trancher(profondeur: HautLu, maillage: HautLu | null): HautLu {
  const m = maillage?.etat === 'coffre' ? maillage : null;
  if (profondeur.etat === 'coffre') return m ? { ...profondeur, accord: true } : profondeur;
  if (!m) return profondeur;
  if (profondeur.raison === 'sansDessous' || profondeur.raison === 'moyens' || profondeur.raison === 'irregulier') return { ...m, vu: profondeur.vu, accord: true };
  if (profondeur.etat === 'pasRegarde') return { etat: 'doute', raison: 'maillageSeul', vu: profondeur.vu };
  return { ...profondeur, accord: false };
}

/** RoomPlan a-t-il vu un meuble haut là où l'on lit une boîte ? C'est lui, la boîte. */
function unMeubleLa(s: SurfaceData, objets: readonly ObjectData[]): boolean {
  const t = s.transform;
  if (!t) return false;
  const haut = t[13] + s.height / 2;
  return objets.some((o) => {
    if (o.category !== 'storage' && o.category !== 'refrigerator') return false;
    const [dx, dz] = [o.transform[12] - t[12], o.transform[14] - t[14]];
    const u = Math.abs(dx * t[0] + dz * t[2]);
    const w = Math.abs(dx * -t[2] + dz * t[0]);
    const [bas, dessus] = [o.transform[13] - o.height / 2, o.transform[13] + o.height / 2];
    // Au-dessus de la baie sur au moins dix centimètres, contre son mur.
    return u < (s.length + o.width) / 2 - 0.1 && w < o.depth / 2 + 0.25 && bas < haut + 0.2 && dessus > haut + 0.1;
  });
}

/**
 * LES POINTS SÛRS D'ABORD. Mêlés aux moyens, ils perdent l'arête du coffre :
 * six coffres sur huit n'étaient plus que des doutes. Les moyens ne servent
 * que là où l'iPhone n'a rien eu de sûr, et ne posent jamais un coffre seuls :
 * il faut que le maillage le voie aussi (voir `trancher`).
 */
function profondeurDe(a: AbordsDeBaie, largeur: number): HautLu {
  const surs = lireLeHaut(enPoints(a.profondeur), largeur);
  if (surs.etat !== 'pasRegarde' || surs.raison === 'plafond' || !a.moyens?.length) return surs;
  const { coffre, ...lu } = lireLeHaut(enPoints([...a.profondeur, ...a.moyens]), largeur);
  return coffre ? { ...lu, etat: 'doute', raison: 'moyens' } : lu;
}

/**
 * LE RELEVÉ, SES BAIES TRANCHÉES. Une fois, à l'arrivée : les points bruts
 * s'arrêtent ici, ni le plan, ni le relevé gardé, ni le diagnostic ne les
 * portent.
 */
export function avecLesHautsLus<R extends ScanResult>(r: R): R {
  if (!r.abords) return r;
  const { abords, ...reste } = r;
  const hauts: Record<string, HautDeBaie> = {};
  for (const s of r.surfaces ?? []) {
    if (s.type === 'wall') continue;
    const a = abords[s.id];
    if (!a) {
      hauts[s.id] = { etat: 'pasRegarde', raison: 'cote', vu: 0 };
      continue;
    }
    const dit = trancher(profondeurDe(a, s.length), a.maillage.length ? lireLeHaut(enPoints(a.maillage), s.length) : null);
    const lu: HautLu = dit.coffre && unMeubleLa(s, r.objects ?? []) ? { etat: 'rien', raison: 'boite', preuves: dit.preuves, vu: dit.vu } : dit;
    hauts[s.id] = { ...lu, regard: a.regard, ...(lu.etat === 'pasRegarde' ? { raison: pourquoiPasRegarde(a.regard) } : {}) };
  }
  return { ...(reste as R), hauts };
}
