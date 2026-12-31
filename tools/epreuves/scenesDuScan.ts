/**
 * LE BANC DU LECTEUR DE COFFRE — les scènes et le juge, sans le lecteur.
 *
 * Une fenêtre, ce qui l'entoure, et ce qu'un iPhone en rapporte dans trois
 * matières : le maillage aplati (ARKit rabat sur le plan ce qu'il prend pour
 * un mur), le maillage fin, la profondeur brute. Les rayons partent du
 * téléphone, à hauteur d'œil : le dessous d'un coffre se voit, une cantonnière
 * est creuse, ce qui est caché ne rend rien.
 *
 * Repère du relevé : `u` le long du mur depuis l'axe de la baie CADRÉE, `v`
 * depuis le HAUT de la baie CADRÉE, `w` vers la pièce. Mètres. Le lecteur n'a
 * que ce que RoomPlan croit ; la vérité reste au juge.
 *
 * Seuils du contre-expert : `juge-scan`, 30/12/2026.
 */
import { filmer, type Prise, type Reglages, type V3 } from './camera';

export type Matiere = 'aplati' | 'fin' | 'profondeur';
export type Point = [u: number, v: number, w: number];
export type Famille =
  | 'coffre' | 'rideau' | 'cantonniere' | 'cantonniere2cm' | 'tissuTendu' | 'store' | 'climatiseur' | 'meubleHaut' | 'coffreProfond' | 'meubleProfond'
  | 'murNu' | 'affleurant' | 'petitRelief';

/** Ce que le lecteur reçoit. */
export interface ReleveDeBaie {
  points: Point[];
  matiere: Matiere;
  /** La baie telle que RoomPlan la cadre (m). */
  largeur: number;
  hauteur: number;
}
/** Ce qu'il rend. `question` : il y a quelque chose, il ne sait pas quoi. Places dans le repère du relevé. */
export interface Lecture {
  coffre?: { avance: number; bas: number; haut: number; gauche: number; droite: number };
  question?: boolean;
}
export type Lecteur = (r: ReleveDeBaie) => Lecture;

interface Boite { u: [number, number]; v: [number, number]; w: [number, number] }
/** Un tissu : sans épaisseur, plissé ou tendu, creux derrière. */
interface Tissu { u: [number, number]; v: [number, number]; w: number; pli: number; onde: number }
export interface Scene {
  famille: Famille;
  /** La baie vraie : largeur, haut et bas depuis le sol. `fond` : la menuiserie, en retrait, au nu (0), ou une vitre sans un point (null). */
  baie: { largeur: number; haut: number; bas: number; fond: number | null };
  /** L'erreur de RoomPlan : décalage, haut, largeur (m), et mur de travers (radians). */
  cadre: { du: number; dv: number; dl: number; angle: number };
  boites: Boite[];
  tissus: Tissu[];
}

/** Ce que la simulation impose à toutes les matières (m, points/m²). */
export const SIMULATION = {
  bruit: 0.01, densite: 350, arrondi: 0.02, trous: 0.2, derive: 0.02,
  /** Combien de passages devant la fenêtre, et combien de points au mètre carré à chacun. */
  passages: 3, rayons: 700,
  /**
   * LE LISSAGE DE LA PROFONDEUR (rayon, m) : le laser ne donne que quelques
   * centaines de points, Apple devine le reste d'après l'image. Une marche
   * devient une pente, et une pente ressemble à un dessous. 0 : idéal.
   */
  lisse: 0,
  /**
   * QUEL POINT PASSE POUR UNE ARÊTE. `idéal` : aucun n'est écarté. `voisin` :
   * la règle du nuage général, 3 % d'écart avec un voisin ; elle jette le
   * dessous des boîtes. `pente` : celle des abords des baies (`verser(dans:
   * &abords)`), une pente régulière est une surface.
   */
  aretes: 'ideal' as 'ideal' | 'voisin' | 'pente',
  /** Jusqu'où l'on a visé, au-dessus de la baie (m) ; la part du dessous des boîtes que le capteur sait lire. */
  viseJusque: 9, dessousLu: 1,
};
/** Les conditions où le lecteur doit rester honnête, de la meilleure à la pire. */
export const CONDITIONS: Record<string, Partial<typeof SIMULATION>> = {
  'profondeur idéale': {},
  // Tout le reste écarte les arêtes comme le fait le natif.
  'bon scan': { aretes: 'pente' },
  'bon scan, arêtes à l’ancienne': { aretes: 'voisin' },
  // Deux à trois secondes sur la fenêtre, un pixel de profondeur sur quatre…
  'scan court': { passages: 1, rayons: 2100, aretes: 'pente' },
  // … et ce que laissait un pixel sur trente-six.
  'scan court, à l’ancienne': { passages: 1, rayons: 350, aretes: 'voisin' },
  'bruit double': { bruit: 0.02, aretes: 'pente' },
  'lissé sur 2 cm': { lisse: 0.02, aretes: 'pente' },
  'dessous illisible': { dessousLu: 0 },
  'haut jamais visé': { viseJusque: 0.02, aretes: 'pente' },
};
export const SEUILS = {
  coffres: 40, trouves: 36,
  pieges: 100, inventes: 1, questions: 15,
  nus: 100, inventesNus: 0,
  avanceMediane: 0.015, avance9sur10: 0.03, place9sur10: 0.05,
};

/** Un tirage qui se rejoue à l'identique. */
export function hasard(graine: number) {
  let e = graine >>> 0;
  const nu = () => {
    e = (e + 0x6d2b79f5) >>> 0;
    let t = Math.imul(e ^ (e >>> 15), 1 | e);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    nu,
    entre: (a: number, b: number) => a + nu() * (b - a),
    bruit: (s: number) => Math.sqrt(-2 * Math.log(nu() + 1e-12)) * Math.cos(2 * Math.PI * nu()) * s,
  };
}
type Hasard = ReturnType<typeof hasard>;

export const mediane = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const quantile = (xs: number[], q: number) => [...xs].sort((a, b) => a - b)[Math.max(0, Math.ceil(xs.length * q) - 1)];

/** Une scène de la famille, tirée au hasard. `deTravers` : fenêtre décalée, trop large ou trop étroite, mur tourné. */
export function tirer(famille: Famille, h: Hasard, deTravers = false): Scene {
  const largeur = h.entre(0.8, 1.8);
  const haut = h.entre(2.0, 2.15);
  const demi = largeur / 2;
  const fonds = [-h.entre(0.08, 0.2), 0, null];
  const s: Scene = {
    famille,
    baie: { largeur, haut, bas: haut - h.entre(1, 1.3), fond: fonds[Math.floor(h.nu() * 3)] },
    cadre: deTravers
      ? { du: h.entre(-0.12, 0.12), dv: h.entre(-0.06, 0.06), dl: h.entre(-0.12, 0.12), angle: h.entre(-0.02, 0.02) }
      : { du: h.bruit(0.01), dv: h.bruit(0.01), dl: h.bruit(0.01), angle: 0 },
    boites: [],
    tissus: [],
  };
  const boite = (d: number, bas: number, hauteur: number, avance: number, centre = 0) =>
    s.boites.push({ u: [centre - d, centre + d], v: [haut + bas, haut + bas + hauteur], w: [0, avance] });
  const tissu = (d: number, bas: number, h2: number, w: number, pli: number) =>
    s.tissus.push({ u: [-d, d], v: [bas, h2], w, pli, onde: h.entre(35, 55) });
  switch (famille) {
    case 'coffre': boite(demi + h.entre(0, 0.1), 0, h.entre(0.16, 0.3), h.entre(0.06, 0.25)); break;
    case 'affleurant': boite(demi + 0.05, 0, h.entre(0.16, 0.3), h.entre(0, 0.01)); break;
    case 'petitRelief': boite(demi + h.entre(0, 0.1), 0, h.entre(0.16, 0.3), h.entre(0.02, 0.04)); break;
    case 'rideau': tissu(demi + h.entre(0.08, 0.35), 0.05, haut + h.entre(0.08, 0.25), h.entre(0.08, 0.15), 0.03); break;
    case 'cantonniere': tissu(demi + h.entre(0.05, 0.15), haut - h.entre(0.04, 0.09), haut + h.entre(0.12, 0.2), h.entre(0.08, 0.18), 0.02); break;
    // Son bas à 2 cm du haut de la baie, dessus ou dessous : le cas que le lecteur du 30/12/2026 prend pour un coffre.
    case 'cantonniere2cm': tissu(demi + h.entre(0.05, 0.15), haut + h.entre(-0.02, 0.02), haut + h.entre(0.17, 0.27), h.entre(0.08, 0.18), 0.02); break;
    case 'tissuTendu': tissu(demi + h.entre(0.05, 0.15), haut + h.entre(-0.06, 0.02), haut + h.entre(0.17, 0.27), h.entre(0.08, 0.18), 0); break;
    case 'store': boite(demi + 0.05, 0, h.entre(0.07, 0.11), h.entre(0.06, 0.1)); break;
    case 'climatiseur': boite(h.entre(0.36, 0.46), h.entre(0.02, 0.17), h.entre(0.25, 0.32), h.entre(0.18, 0.24), h.entre(-0.15, 0.15)); break;
    case 'meubleHaut': boite(demi + h.entre(-0.1, 0.2), h.entre(0.03, 0.08), h.entre(0.3, 0.38), h.entre(0.24, 0.35)); break;
    // Hors de la grille des 240 : la seule question qui reste, et ce qui ne doit pas la poser.
    case 'coffreProfond': boite(demi + h.entre(0, 0.1), 0, h.entre(0.25, 0.4), h.entre(0.32, 0.48)); break;
    case 'meubleProfond': boite(demi + h.entre(0.3, 0.7), h.entre(0, 0.08), h.entre(0.35, 0.42), h.entre(0.32, 0.45), h.entre(-0.3, 0.3)); break;
    case 'murNu': break;
  }
  return s;
}

/** Le premier point que touche un rayon (`t` sur [0, 1.5]) ; `null` : la vitre, ou rien. */
export function toucher(s: Scene, o: Point, d: Point): Point | null {
  let t = Infinity;
  const en = (k: number): Point => [o[0] + d[0] * k, o[1] + d[1] * k, o[2] + d[2] * k];
  const garder = (k: number) => { if (k > 1e-6 && k < t) t = k; };
  for (const b of s.boites) {
    let [de, a] = [0, Infinity];
    [b.u, b.v, b.w].forEach(([min, max], i) => {
      const [x, y] = [(min - o[i]) / d[i], (max - o[i]) / d[i]];
      de = Math.max(de, Math.min(x, y));
      a = Math.min(a, Math.max(x, y));
    });
    if (de <= a) garder(de);
  }
  for (const f of s.tissus) {
    // Le tissu ondule : quelques pas suffisent à trouver où le rayon le perce.
    let k = (f.w - o[2]) / d[2];
    for (let i = 0; i < 6; i++) k = (f.w + f.pli * Math.sin(en(k)[0] * f.onde) - o[2]) / d[2];
    const [u, v] = en(k);
    if (u > f.u[0] && u < f.u[1] && v > f.v[0] && v < f.v[1]) garder(k);
  }
  const { largeur, haut, bas, fond } = s.baie;
  const mur = -o[2] / d[2];
  const [u, v] = en(mur);
  if (Math.abs(u) >= largeur / 2 || v >= haut || v <= bas) garder(mur);
  else if (mur < t) {
    if (fond === null) return null;
    // Le fond de la baie, ou le tableau que le rayon rencontre avant lui.
    const k = (fond - o[2]) / d[2];
    const cote = d[0] === 0 ? Infinity : ((d[0] > 0 ? largeur : -largeur) / 2 - o[0]) / d[0];
    const dessus = d[1] > 0 ? (haut - o[1]) / d[1] : d[1] < 0 ? (bas - o[1]) / d[1] : Infinity;
    garder(Math.min(k, cote, dessus));
  }
  return Number.isFinite(t) ? en(t) : null;
}

/**
 * L'IMAGE DE PROFONDEUR D'UN ENDROIT, lissée, sans ses arêtes : le natif écarte
 * un point dont le voisin est à plus de 3 % (`verser`, `RoomScanTexture.swift`).
 */
function imageLissee(s: Scene, oeil: Point, demi: number, [vMin, vMax]: [number, number], rayon: number, aretes: string) {
  const pas = 0.0125;
  const [L, H] = [Math.ceil((2 * demi) / pas), Math.ceil((vMax - vMin) / pas)];
  const vers = (i: number, j: number): Point => [-demi + (i + 0.5) * pas - oeil[0], vMin + (j + 0.5) * pas - oeil[1], -oeil[2]];
  const brut = new Float64Array(L * H).fill(NaN);
  for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) {
    const p = toucher(s, oeil, vers(i, j));
    if (p) brut[j * L + i] = (oeil[2] - p[2]) / oeil[2];
  }
  const r = Math.round(rayon / pas);
  const lisser = (de: Float64Array, dx: number, dy: number) => {
    const a = new Float64Array(L * H).fill(NaN);
    for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) {
      let [x, n] = [0, 0];
      for (let k = -r; k <= r; k++) {
        const [ii, jj] = [i + k * dx, j + k * dy];
        const z = ii >= 0 && ii < L && jj >= 0 && jj < H ? de[jj * L + ii] : NaN;
        if (!Number.isNaN(z)) { x += z; n++; }
      }
      if (!Number.isNaN(de[j * L + i])) a[j * L + i] = x / n;
    }
    return a;
  };
  const z = lisser(lisser(brut, 1, 0), 0, 1);
  return ([u, v]: Point): Point | null => {
    const [i, j] = [Math.floor((u + demi) / pas), Math.floor((v - vMin) / pas)];
    const k = z[j * L + i];
    // Deux pixels de profondeur font deux à trois centimètres à deux mètres.
    const en = (x: number, y: number) => (x >= 0 && x < L && y >= 0 && y < H ? z[y * L + x] : NaN);
    const [d, g, b, h] = [en(i + 2, j), en(i - 2, j), en(i, j - 2), en(i, j + 2)];
    const permis = aretes === 'pente' ? 0.08 : 0.03;
    if (Number.isNaN(k) || !(Math.abs(d - k) < permis * k) || !(Math.abs(b - k) < permis * k)) return null;
    if (aretes === 'pente' && !(Math.abs(d + g - 2 * k) < 0.015 * k && Math.abs(b + h - 2 * k) < 0.015 * k)) return null;
    return [oeil[0] + (u - oeil[0]) * k, oeil[1] + (v - oeil[1]) * k, oeil[2] * (1 - k)];
  };
}

/** Balayer la scène : trois passages, à hauteur d'œil, de 1,5 à 2,5 m du mur. */
export function balayer(s: Scene, matiere: Matiere, h: Hasard, reglages: Partial<typeof SIMULATION> = {}): ReleveDeBaie {
  const r = { ...SIMULATION, ...reglages };
  const demi = s.baie.largeur / 2 + 0.8;
  const [vMin, vMax] = [s.baie.haut - 0.6, s.baie.haut + 0.6];
  const phase = Math.floor(h.nu() * 1000);
  const troue = (u: number, v: number) => {
    const n = Math.sin((Math.floor(u / 0.3) + phase) * 127.1 + Math.floor(v / 0.3) * 311.7) * 43758.5453;
    return n - Math.floor(n) < r.trous;
  };
  const bruts: Point[] = [];
  const rayons = Math.round(2 * demi * (vMax - vMin) * r.rayons);
  for (let passage = 0; passage < r.passages; passage++) {
    const oeil: Point = [h.entre(-1.2, 1.2), h.entre(1.3, 1.6), h.entre(1.5, 2.5)];
    // La dérive du suivi : tout le passage glisse d'un bloc.
    const glisse = [0, 1, 2].map(() => (passage === 0 ? 0 : h.entre(-r.derive, r.derive) / 2));
    const lue = (r.lisse > 0 || r.aretes !== 'ideal') && matiere === 'profondeur' ? imageLissee(s, oeil, demi, [vMin, vMax], r.lisse, r.aretes) : null;
    for (let i = 0; i < rayons; i++) {
      const vers: Point = [h.entre(-demi, demi), h.entre(vMin, vMax), 0];
      if (troue(vers[0], vers[1])) continue;
      const p = lue ? lue(vers) : toucher(s, oeil, [vers[0] - oeil[0], vers[1] - oeil[1], vers[2] - oeil[2]]);
      if (p && p[1] > s.baie.haut + r.viseJusque) continue;
      // Le dessous d'une boîte se présente presque de profil : le capteur peut n'en rien dire.
      if (p && r.dessousLu < 1 && s.boites.some((b) => Math.abs(p[1] - b.v[0]) < 1e-6 && p[2] > 0) && h.nu() >= r.dessousLu) continue;
      if (p) bruts.push([p[0] + glisse[0], p[1] + glisse[1], p[2] + glisse[2]]);
    }
  }
  let points: Point[];
  if (matiere === 'profondeur') {
    points = bruts.map(([u, v, w]) => [u + h.bruit(r.bruit), v + h.bruit(r.bruit), w + h.bruit(r.bruit)]);
  } else {
    // Le maillage : un sommet par case, la moyenne de ce qu'elle a vu — les arêtes s'arrondissent.
    const pas = Math.sqrt(1 / r.densite);
    const cases = new Map<string, [number, number, number, number]>();
    for (const [u, v, w] of bruts) {
      const cle = `${Math.floor(u / pas)}:${Math.floor(v / pas)}:${Math.floor((w + r.arrondi) / pas)}`;
      const c = cases.get(cle) ?? [0, 0, 0, 0];
      cases.set(cle, [c[0] + u, c[1] + v, c[2] + w, c[3] + 1]);
    }
    points = [...cases.values()].map(([u, v, w, n]) => [u / n, v / n, w / n + h.bruit(r.bruit)]);
    // HYPOTHÈSE, la pire : tout ce qui est à moins de 25 cm du plan y est rabattu. Le relevé du patron dira le vrai.
    if (matiere === 'aplati') points = points.map(([u, v, w]) => [u, v, Math.abs(w) < 0.25 ? h.bruit(0.003) : w]);
  }
  const { du, dv, dl, angle } = s.cadre;
  return {
    matiere,
    largeur: s.baie.largeur + dl,
    hauteur: s.baie.haut - s.baie.bas + dv,
    points: points.map(([u, v, w]) => [u - du, v - s.baie.haut - dv, w + (u - du) * Math.tan(angle)]),
  };
}

/**
 * CE QUI TROMPE UN LECTEUR, dit le contre-expert : la poutre, le linteau, le
 * store bateau, le climatiseur d'une petite baie ; et ce qui ne doit pas le
 * gêner : le plafond au ras, l'angle, les rideaux ouverts. `oui` : un coffre.
 */
export const MISES_EN_SCENE: Record<string, { coffre: boolean; faire: (h: Hasard, i: number) => Scene }> = (() => {
  const nue = (h: Hasard, i: number) => tirer('murNu', h, i % 3 === 2);
  const bte = (s: Scene, u: [number, number], v: [number, number], w: [number, number]) => s.boites.push({ u, v: [s.baie.haut + v[0], s.baie.haut + v[1]], w });
  const drap = (s: Scene, h: Hasard, u: [number, number], haut: number, w: number) => s.tissus.push({ u, v: [-1, s.baie.haut + haut], w, pli: 0.03, onde: h.entre(35, 55) });
  const demi = (s: Scene) => s.baie.largeur / 2;
  const plafond = (s: Scene, v: number) => bte(s, [-9, 9], [v, 3], [-3, 6]);
  const avecCoffre = (h: Hasard, i: number): [Scene, number] => {
    const s = nue(h, i);
    const d = demi(s) + h.entre(0, 0.1);
    const haut = h.entre(0.16, 0.3);
    bte(s, [-d, d], [0, haut], [0, h.entre(0.06, 0.25)]);
    return [s, haut];
  };
  const seul = (f: (s: Scene, h: Hasard) => void) => ({ coffre: false, faire: (h: Hasard, i: number) => { const s = nue(h, i); f(s, h); return s; } });
  return {
    'coffre': { coffre: true, faire: (h, i) => avecCoffre(h, i)[0] },
    'coffre jusqu’au plafond': { coffre: true, faire: (h, i) => { const [s, t] = avecCoffre(h, i); plafond(s, t); return s; } },
    'coffre, rideaux ouverts': { coffre: true, faire: (h, i) => {
      const [s, t] = avecCoffre(h, i);
      const [w, d] = [s.boites[0].w[1] + 0.06, demi(s)];
      drap(s, h, [-d - 0.25, -d + 0.1], t + 0.05, w);
      drap(s, h, [d - 0.1, d + 0.25], t + 0.05, w);
      return s;
    } },
    'mur nu': seul(() => undefined),
    'fenêtre jusqu’au plafond': seul((s, h) => plafond(s, h.entre(0, 0.08))),
    'faux plafond bas': seul((s, h) => plafond(s, h.entre(0.1, 0.35))),
    'retombée sur tout le mur': seul((s, h) => { const t = h.entre(0.2, 0.4); bte(s, [-9, 9], [h.entre(0, 0.05), t], [0, h.entre(0.08, 0.3)]); plafond(s, t); }),
    'poutre qui déborde': seul((s, h) => { const d = demi(s); bte(s, [-d - h.entre(0.3, 0.6), d + h.entre(0.3, 0.6)], [0, h.entre(0.18, 0.3)], [0, h.entre(0.08, 0.22)]); }),
    'linteau épais': seul((s, h) => { const d = demi(s) + h.entre(0.1, 0.2); bte(s, [-d, d], [0, h.entre(0.16, 0.25)], [0, h.entre(0.06, 0.12)]); }),
    'rideau fermé, rail au plafond': seul((s, h) => { const [d, t] = [demi(s) + h.entre(0.1, 0.4), h.entre(0.25, 0.45)]; drap(s, h, [-d, d], t, h.entre(0.08, 0.15)); plafond(s, t); }),
    'store bateau remonté': seul((s, h) => { const d = demi(s) + h.entre(0, 0.08); bte(s, [-d, d], [h.entre(-0.06, 0.02), h.entre(0.16, 0.26)], [0.01, h.entre(0.06, 0.11)]); }),
    'cantonnière rigide': seul((s, h) => {
      const [d, a, t, b] = [demi(s) + h.entre(0.03, 0.12), h.entre(0.1, 0.18), h.entre(0.17, 0.27), h.entre(-0.03, 0.02)];
      bte(s, [-d, d], [b, t], [a - 0.018, a]);
      bte(s, [-d, d], [t - 0.018, t], [0, a]);
      bte(s, [-d, -d + 0.018], [b, t], [0, a]);
      bte(s, [d - 0.018, d], [b, t], [0, a]);
    }),
    'climatiseur, petite baie': seul((s, h) => {
      s.baie.largeur = h.entre(0.7, 1);
      const [d, b] = [h.entre(0.37, 0.46), h.entre(0, 0.04)];
      bte(s, [-d, d], [b, b + h.entre(0.25, 0.31)], [0, h.entre(0.17, 0.24)]);
    }),
  };
})();

/** Ce que rendrait un iPhone de cette baie, tenu debout, en deux ou trois passages ; `reg` : flou, dérive. */
export function filmerLaBaie(s: Scene, h: Hasard, reg: Partial<Reglages> & { images?: number; passages?: number } = {}): ReleveDeBaie {
  const { images = 24, passages = 2 } = reg;
  const { du, dv, dl, angle } = s.cadre;
  const demi = (s.baie.largeur + dl) / 2;
  const prises: Prise[] = [];
  for (let q = 0; q < passages; q++) {
    const o: V3 = [h.entre(-1, 1), h.entre(1.3, 1.6), h.entre(1.5, 2.5)];
    const va = [h.entre(-0.3, 0.3), h.entre(-0.05, 0.05), h.entre(-0.2, 0.2)];
    const [cu, cv] = [h.entre(-0.3, 0.3), s.baie.haut + h.entre(-0.5, 0.1)];
    const n = Math.max(1, Math.round(images / passages));
    for (let k = 0; k < n; k++) {
      const t = n > 1 ? k / (n - 1) : 0;
      prises.push({ oeil: [o[0] + va[0] * t, o[1] + va[1] * t, o[2] + va[2] * t], vise: [cu + 0.5 * (t - 0.5), cv + 0.15 * (t - 0.5), 0], passage: q });
    }
  }
  const { haut } = s.baie;
  const rayon = (o: V3, d: V3) => {
    if (d[2] > -0.02) return null;
    // Loin de la baie, le natif n'en garderait rien : inutile de le tirer.
    const m = -o[2] / d[2];
    const [u, v] = [o[0] + d[0] * m, o[1] + d[1] * m - haut];
    if (Math.abs(u) > s.baie.largeur / 2 + 1.1 || v < -0.95 || v > 1.15) return null;
    const p = toucher(s, o, d);
    return p ? (p[2] - o[2]) / d[2] : null;
  };
  // `AbordsDesBaies` : des cases de 5 cm, cinq points chacune, tirés au sort.
  const cases = new Map<number, { n: number; p: Point[] }>();
  for (const { p } of filmer(rayon, prises, h, reg)) {
    const [u, v, w] = [p[0] - du, p[1] - haut - dv, p[2] + (p[0] - du) * Math.tan(angle)];
    if (!(Math.abs(u) < demi + 0.75 && v > -0.6 && v < 0.76 && w > -0.2 && w < 0.6)) continue;
    const cle = Math.floor((v + 0.6) / 0.05) * 1000 + Math.floor((u + demi + 0.75) / 0.05);
    const c = cases.get(cle) ?? { n: 0, p: [] };
    cases.set(cle, c);
    c.n++;
    if (c.p.length < 5) c.p.push([u, v, w]);
    else { const i = Math.floor(h.nu() * c.n); if (i < 5) c.p[i] = [u, v, w]; }
  }
  return {
    matiere: 'profondeur', largeur: s.baie.largeur + dl, hauteur: s.baie.haut - s.baie.bas + dv,
    points: [...cases.values()].flatMap((c) => c.p).map((q) => q.map((x) => Math.round(x * 1000) / 1000) as Point),
  };
}

/** La dispersion d'une face (écart absolu médian, m) : ce qui sépare un plissé d'un coffre, pas un tissu tendu. */
export function dispersion(points: Point[], u: [number, number], v: [number, number], w: [number, number]): number {
  const face = points.filter((p) => p[0] > u[0] && p[0] < u[1] && p[1] > v[0] && p[1] < v[1] && p[2] > w[0] && p[2] < w[1]).map((p) => p[2]);
  if (face.length === 0) return NaN;
  const m = mediane(face);
  return mediane(face.map((x) => Math.abs(x - m)));
}

export const PIEGES: Famille[] = ['rideau', 'cantonniere', 'cantonniere2cm', 'tissuTendu', 'store', 'climatiseur', 'meubleHaut'];
export const NUS: Famille[] = ['murNu', 'affleurant', 'petitRelief'];

export interface Verdict {
  matiere: Matiere;
  trouves: number;
  questionsSurCoffres: number;
  inventes: Partial<Record<Famille, number>>;
  totalInventes: number;
  questions: number;
  inventesNus: number;
  avanceMediane: number;
  avance9sur10: number;
  place9sur10: number;
  /** Les seuils manqués, en clair ; vide : accepté. */
  manques: string[];
}

export interface Cas { scene: Scene; releve: ReleveDeBaie }
export interface Epreuve { matiere: Matiere; coffres: Cas[]; pieges: Cas[]; nus: Cas[] }

/** Les 240 fenêtres d'une épreuve, dans une matière. Une sur trois est cadrée de travers. */
export function preparer(matiere: Matiere, graine = 1, reglages: Partial<typeof SIMULATION> = {}): Epreuve {
  const h = hasard(graine);
  const serie = (n: number, familles: Famille[]): Cas[] =>
    Array.from({ length: n }, (_, i) => {
      const scene = tirer(familles[i % familles.length], h, i % 3 === 2);
      return { scene, releve: balayer(scene, matiere, h, reglages) };
    });
  return { matiere, coffres: serie(SEUILS.coffres, ['coffre']), pieges: serie(SEUILS.pieges, PIEGES), nus: serie(SEUILS.nus, NUS) };
}

/** Faire passer la grille à un lecteur. */
export function juger(lecteur: Lecteur, epreuve: Epreuve): Verdict {
  const v: Verdict = {
    matiere: epreuve.matiere, trouves: 0, questionsSurCoffres: 0, inventes: {}, totalInventes: 0, questions: 0, inventesNus: 0,
    avanceMediane: NaN, avance9sur10: NaN, place9sur10: NaN, manques: [],
  };
  const avances: number[] = [];
  const places: number[] = [];
  for (const { scene: s, releve } of epreuve.coffres) {
    const l = lecteur(releve);
    if (!l.coffre) {
      if (l.question) v.questionsSurCoffres++;
      continue;
    }
    v.trouves++;
    const b = s.boites[0];
    const c = l.coffre;
    avances.push(Math.abs(c.avance - b.w[1]));
    places.push(Math.max(
      Math.abs(c.gauche + s.cadre.du - b.u[0]), Math.abs(c.droite + s.cadre.du - b.u[1]),
      Math.abs(c.bas + s.cadre.dv + s.baie.haut - b.v[0]), Math.abs(c.haut + s.cadre.dv + s.baie.haut - b.v[1]),
    ));
  }
  for (const { scene: { famille: f }, releve } of epreuve.pieges) {
    const l = lecteur(releve);
    if (l.coffre) {
      v.inventes[f] = (v.inventes[f] ?? 0) + 1;
      v.totalInventes++;
    } else if (l.question) v.questions++;
  }
  for (const { releve } of epreuve.nus) if (lecteur(releve).coffre) v.inventesNus++;
  if (avances.length > 0) {
    v.avanceMediane = mediane(avances);
    v.avance9sur10 = quantile(avances, 0.9);
    v.place9sur10 = quantile(places, 0.9);
  }
  const exiger = (ok: boolean, quoi: string) => { if (!ok) v.manques.push(quoi); };
  exiger(v.trouves >= SEUILS.trouves, `${v.trouves} coffres trouvés sur ${SEUILS.coffres}`);
  exiger(v.totalInventes <= SEUILS.inventes, `${v.totalInventes} inventés sur ${SEUILS.pieges} pièges`);
  exiger(v.questions <= SEUILS.questions, `${v.questions} questions sur ${SEUILS.pieges} pièges`);
  exiger(v.inventesNus <= SEUILS.inventesNus, `${v.inventesNus} inventés sur ${SEUILS.nus} murs nus`);
  // Écrit à l'envers exprès : un NaN (rien trouvé) manque le seuil.
  exiger(v.avanceMediane <= SEUILS.avanceMediane, 'avancée médiane');
  exiger(v.avance9sur10 <= SEUILS.avance9sur10, 'avancée, 9 sur 10');
  exiger(v.place9sur10 <= SEUILS.place9sur10, 'place, 9 sur 10');
  return v;
}
