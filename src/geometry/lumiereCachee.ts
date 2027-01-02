/**
 * LA LUMIÈRE S'ARRÊTE AU MUR DE DEVANT — superviseur design, 02/01/2027 :
 * « la lumière des lampes traverse la façade ».
 *
 * La flaque d'une lampe est dessinée PAR-DESSUS la maquette : la carte graphique
 * ne peut pas la cacher. On retire donc du sol ce qu'un mur recouvre à l'écran,
 * et la flaque se découpe dans ce qui reste. Une baie n'est pas de la maçonnerie :
 * par une vraie fenêtre, la lumière se voit encore.
 *
 * Aucun calcul de profondeur : l'œil est plus haut que le sol, tout ce qui se
 * dresse dessus et le recouvre à l'écran est forcément devant lui.
 */
import type { PoseDeMeuble } from './modeles3d';
import type { Face3D, P3 } from './scene3d';
import { triangulerContour } from './visite3d';

type Ecran = { sx: number; sy: number };

/** Un pan de maçonnerie qui peut cacher : plan, orienté, convexe. */
export interface PanPlein {
  pts: P3[];
  n: P3;
  /** L'écorché l'estompe quand l'œil descend (voir `Face3D.cutaway`). */
  ecorche: boolean;
}

/** En dessous (m), un pan debout ne cache rien qui compte. */
const LARGE_AU_MOINS = 0.22;

const memePoint = (a: P3, b: P3) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) < 2e-3;

/** Deux pans d'un même plan qui partagent un bord entier : un seul, s'il reste convexe. */
function souder(a: PanPlein, b: PanPlein): P3[] | null {
  for (let i = 0; i < a.pts.length; i++) {
    const i2 = (i + 1) % a.pts.length;
    for (let j = 0; j < b.pts.length; j++) {
      const j2 = (j + 1) % b.pts.length;
      if (!memePoint(a.pts[i], b.pts[j2]) || !memePoint(a.pts[i2], b.pts[j])) continue;
      const tour = [
        ...a.pts.map((_, k) => a.pts[(i2 + k) % a.pts.length]),
        ...b.pts.slice(0, -2).map((_, k) => b.pts[(j2 + 1 + k) % b.pts.length]),
      ];
      // Les points restés au milieu d'un bord droit s'en vont ; un creux refuse la soudure.
      const coins: P3[] = [];
      for (let k = 0; k < tour.length; k++) {
        const [p, q, r] = [tour[(k + tour.length - 1) % tour.length], tour[k], tour[(k + 1) % tour.length]];
        const [ux, uy, uz, vx, vy, vz] = [q.x - p.x, q.y - p.y, q.z - p.z, r.x - q.x, r.y - q.y, r.z - q.z];
        const tourne = a.n.x * (uy * vz - uz * vy) + a.n.y * (uz * vx - ux * vz) + a.n.z * (ux * vy - uy * vx);
        if (tourne < -1e-6) return null;
        if (tourne > 1e-6) coins.push(q);
      }
      return coins.length >= 3 ? coins : null;
    }
  }
  return null;
}

/**
 * LES PANS PLEINS D'UNE SCÈNE, recousus : un mur découpé en bandes de soixante
 * centimètres redevient un pan. Ne dépend pas de l'angle : une fois par scène.
 */
export function pansPleins(faces: readonly Face3D[], poses: readonly PoseDeMeuble[] = []): PanPlein[] {
  const parPlan = new Map<string, PanPlein[]>();
  for (const f of faces) {
    const n = f.normal;
    if (!n || f.pts.length < 3 || !f.fill || !(f.wallId || f.coeur)) continue;
    if (f.isFloor || f.isCeiling || f.ombre || f.meuble || f.appareil || f.plinthe || f.ownerId || f.enVolume) continue;
    const plan = n.x * f.pts[0].x + n.y * f.pts[0].y + n.z * f.pts[0].z;
    const cle = `${f.wallId ?? 'coeur'}|${n.x.toFixed(2)}|${n.y.toFixed(2)}|${n.z.toFixed(2)}|${plan.toFixed(2)}|${f.cutaway ? 1 : 0}`;
    const lot = parPlan.get(cle) ?? [];
    if (lot.length === 0) parPlan.set(cle, lot);
    for (const t of convexe(f.pts, n)) lot.push({ pts: t, n, ecorche: !!f.cutaway });
  }
  const pans: PanPlein[] = [];
  // Le chant d'une baie, large comme le mur est épais, ne cache pas une pièce : des dizaines de découpes en moins à chaque image.
  const compte = ({ pts, n }: PanPlein) =>
    Math.abs(n.y) > 0.5 || pts.some((p) => (p.x - pts[0].x) ** 2 + (p.z - pts[0].z) ** 2 > LARGE_AU_MOINS ** 2);
  for (const lot of parPlan.values()) {
    for (let i = 0; i < lot.length; i++) {
      for (let j = i + 1; j < lot.length; j++) {
        const tour = souder(lot[i], lot[j]);
        if (!tour) continue;
        lot[i] = { ...lot[i], pts: tour };
        lot.splice(j, 1);
        j = i; // le pan a grandi : ses voisins ont changé
      }
    }
    pans.push(...lot.filter(compte));
  }
  pans.push(...poses.flatMap(porteFermee));
  // Le plus grand d'abord : il emporte d'un coup ce que les petits auraient découpé.
  const grand = ({ pts: [a, b, c] }: PanPlein) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) * Math.hypot(c.x - b.x, c.y - b.y, c.z - b.z);
  return pans.sort((a, b) => grand(b) - grand(a));
}

/** Une porte pleine et fermée (l'entrée) arrête la lumière, des deux côtés. Ouverte ou vitrée, elle la laisse passer. */
function porteFermee(p: PoseDeMeuble): PanPlein[] {
  const dit = (quoi: RegExp) => (p.attributes ?? []).some((a) => quoi.test(a));
  if (p.category !== 'porte3d' || dit(/^Porte(Angle|Glisse)2?:[1-9]/) || dit(/^PorteModele:vitree/)) return [];
  const [ux, uz, l] = [Math.cos(p.yaw), Math.sin(p.yaw), p.width / 2];
  const coin = (k: number, y: number): P3 => ({ x: p.cx + ux * l * k, y: p.yb + y, z: p.cz + uz * l * k });
  const pts = [coin(-1, 0), coin(1, 0), coin(1, p.height), coin(-1, p.height)];
  const n = { x: -uz, y: 0, z: ux };
  return [
    { pts, n, ecorche: false },
    { pts, n: { x: uz, y: 0, z: -ux }, ecorche: false },
  ];
}

/** Un contour en morceaux convexes, tous tournés dans le sens de `n`. */
function convexe(pts: P3[], n: P3): P3[][] {
  const sens = (t: P3[]) => {
    let s = 0;
    let creux = false;
    let bosse = false;
    for (let k = 0; k < t.length; k++) {
      const [p, q, r] = [t[k], t[(k + 1) % t.length], t[(k + 2) % t.length]];
      const c =
        n.x * ((q.y - p.y) * (r.z - q.z) - (q.z - p.z) * (r.y - q.y)) +
        n.y * ((q.z - p.z) * (r.x - q.x) - (q.x - p.x) * (r.z - q.z)) +
        n.z * ((q.x - p.x) * (r.y - q.y) - (q.y - p.y) * (r.x - q.x));
      if (c < -1e-7) creux = true;
      if (c > 1e-7) bosse = true;
      s += c;
    }
    return { s, tordu: creux && bosse };
  };
  const { s, tordu } = sens(pts);
  if (!tordu) return [s < 0 ? [...pts].reverse() : pts];
  return triangulerContour(pts).map((t) => {
    const tri = t.map((i) => pts[i]);
    return sens(tri).s < 0 ? tri.reverse() : tri;
  });
}

/**
 * CE QUE LE VOILE DE L'ÉCORCHÉ LAISSE PASSER, de 0 (mur plein) à 1 (effacé).
 * La même règle que la carte graphique (`reglerLeVoileIci` et `nuanceurVoile`,
 * RoomScanVisite.swift) : plein au-dessus de 38° d'élévation, voilé sous 22°,
 * et d'autant plus que le mur nous fait face.
 */
export function ouvertureDuVoile(vers: number, hauteur: number, facadesOuvertes: boolean): number {
  const doux = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
  const force = facadesOuvertes ? 1 : doux((0.616 - hauteur) / (0.616 - 0.375));
  return force * doux((vers - 0.08) / (0.5 - 0.08));
}

const aire = (p: readonly Ecran[]) => {
  let s = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j].sx * p[i].sy - p[i].sx * p[j].sy;
  return s / 2;
};

type Boite = [number, number, number, number];
const boiteDe = (p: readonly Ecran[]): Boite => {
  const b: Boite = [p[0].sx, p[0].sx, p[0].sy, p[0].sy];
  for (let i = 1; i < p.length; i++) {
    const { sx, sy } = p[i];
    if (sx < b[0]) b[0] = sx; else if (sx > b[1]) b[1] = sx;
    if (sy < b[2]) b[2] = sy; else if (sy > b[3]) b[3] = sy;
  }
  return b;
};
const seTouchent = (a: Boite, b: Boite) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2];

/** Ce qui reste de morceaux convexes une fois retiré un masque convexe. Moins d'un demi-pixel carré : rien. */
function retirer(morceaux: Ecran[][], { ecran: m, boite: b }: Masque): Ecran[][] {
  const reste: Ecran[][] = [];
  for (const p of morceaux) {
    if (!seTouchent(boiteDe(p), b) || separes(p, m)) { reste.push(p); continue; }
    let dedans = p;
    for (let i = 0; i < m.length && dedans.length >= 3; i++) {
      const [a, z] = [m[i], m[(i + 1) % m.length]];
      const [dx, dy] = [z.sx - a.sx, z.sy - a.sy];
      let coupe = false;
      for (const q of dedans) if (dx * (q.sy - a.sy) - dy * (q.sx - a.sx) < 0) { coupe = true; break; }
      if (!coupe) continue;
      const garde: Ecran[] = [];
      const dehors: Ecran[] = [];
      let u = dedans[dedans.length - 1];
      let cu = dx * (u.sy - a.sy) - dy * (u.sx - a.sx);
      for (const q of dedans) {
        const cq = dx * (q.sy - a.sy) - dy * (q.sx - a.sx);
        if ((cu > 0 && cq < 0) || (cu < 0 && cq > 0)) {
          const t = cu / (cu - cq);
          const c = { sx: u.sx + (q.sx - u.sx) * t, sy: u.sy + (q.sy - u.sy) * t };
          garde.push(c);
          dehors.push(c);
        }
        if (cq >= 0) garde.push(q);
        if (cq <= 0) dehors.push(q);
        u = q;
        cu = cq;
      }
      if (dehors.length >= 3 && Math.abs(aire(dehors)) > 0.5) reste.push(dehors);
      dedans = garde;
    }
  }
  return reste;
}

/** Un bord du masque laisse-t-il tout le morceau dehors ? Alors il reste entier, sans couture de trop. */
function separes(p: Ecran[], m: Ecran[]): boolean {
  for (let i = 0; i < m.length; i++) {
    const [a, z] = [m[i], m[(i + 1) % m.length]];
    const [dx, dy] = [z.sx - a.sx, z.sy - a.sy];
    // Un quart de pixel de jeu : deux bords qui se longent ne se mordent pas.
    const jeu = 0.25 * (Math.abs(dx) + Math.abs(dy));
    let dehors = true;
    for (const q of p) if (dx * (q.sy - a.sy) - dy * (q.sx - a.sx) > jeu) { dehors = false; break; }
    if (dehors) return true;
  }
  return false;
}

export interface Regard {
  project: (p: P3) => Ecran;
  /** Où est l'œil. */
  oeil: P3;
  /** Vers l'œil depuis la cible : unitaire ; `y` est le sinus de l'élévation. */
  vers: P3;
  /** « Murs pleins » éteint : les façades se voilent (voir `ouvertureDuVoile`). */
  voile: boolean;
  facadesOuvertes: boolean;
}

/** Les pans qui nous font face, à l'écran, avec ce que leur voile laisse passer. */
export interface Masque { ecran: Ecran[]; boite: Boite; pan: PanPlein; ouvert: number }
export function masquesPour(pans: readonly PanPlein[], r: Regard): Masque[] {
  const out: Masque[] = [];
  for (const pan of pans) {
    const p = pan.pts[0];
    if (pan.n.x * (r.oeil.x - p.x) + pan.n.y * (r.oeil.y - p.y) + pan.n.z * (r.oeil.z - p.z) <= 0) continue;
    const vers = pan.n.x * r.vers.x + pan.n.y * r.vers.y + pan.n.z * r.vers.z;
    const ouvert = pan.ecorche && r.voile ? ouvertureDuVoile(vers, r.vers.y, r.facadesOuvertes) : 0;
    if (ouvert >= 1) continue;
    const ecran = pan.pts.map(r.project);
    const a = aire(ecran);
    if (Math.abs(a) < 0.5) continue;
    if (a < 0) ecran.reverse();
    out.push({ ecran, boite: boiteDe(ecran), pan, ouvert });
  }
  return out;
}

const trace = (morceaux: Ecran[][]) =>
  morceaux
    .map((p) => (aire(p) < 0 ? [...p].reverse() : p))
    .map((p) => `M${p.map((q) => `${q.sx.toFixed(1)} ${q.sy.toFixed(1)}`).join('L')}Z`)
    .join('');

/**
 * LE SOL QU'ON VOIT D'UNE PIÈCE, et la force de la lumière qu'on y pose.
 *
 * Sous un voile à moitié tiré, la lumière s'éteint puis revient : ni bord net en
 * travers d'une façade translucide, ni saut d'une image à l'autre, ni second dessin.
 * Cela pèse à hauteur de ce que la façade recouvre du sol.
 */
export function solVisible(sol: readonly P3[], masques: readonly Masque[], project: Regard['project']): { d: string; force: number } {
  let reste = convexe([...sol], { x: 0, y: 1, z: 0 }).map((t) => t.map(project));
  const entier = reste.reduce((s, p) => s + Math.abs(aire(p)), 0);
  if (entier < 1) return { d: '', force: 0 };
  const boite = boiteDe(reste.flat());
  let force = 1;
  for (const masque of masques) {
    if (!seTouchent(boite, masque.boite)) continue;
    const { ouvert, pan: { n, pts } } = masque;
    // Un mur ne cache que ce qui est derrière lui : celui du fond de la pièce n'a rien à retirer.
    if (!sol.some((p) => n.x * (p.x - pts[0].x) + n.y * (p.y - pts[0].y) + n.z * (p.z - pts[0].z) < -0.03)) continue;
    const apres = retirer(reste, masque);
    if (ouvert > 0) {
      const part = 1 - apres.reduce((s, p) => s + Math.abs(aire(p)), 0) / entier;
      const passe = ouvert < 0.5 ? 1 - ouvert * 2 : Math.min(1, (ouvert - 0.5) * 4);
      force = Math.min(force, 1 - Math.min(1, part * 5) * (1 - passe));
    }
    if (ouvert < 0.5) reste = apres;
  }
  return { d: trace(reste), force };
}

/** Un contour convexe en l'air (le faisceau d'une lampe), moins les murs dressés entre l'œil et `source`. */
export function horsDesMurs(contour: Ecran[], source: P3, masques: readonly Masque[]): string {
  let reste = [contour];
  for (const masque of masques) {
    const { n, pts } = masque.pan;
    if (masque.ouvert < 0.5 && n.x * (source.x - pts[0].x) + n.y * (source.y - pts[0].y) + n.z * (source.z - pts[0].z) < 0) reste = retirer(reste, masque);
  }
  return trace(reste);
}
