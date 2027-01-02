/**
 * L'OMBRE DE CE QUI EST POSÉ SUR UN MEUBLE.
 *
 * Un meuble pose son ombre au sol, et au mur derrière lui (`ombresAuMur`). Une
 * lampe sur son chevet, une télévision sur son meuble, un vase sur une commode
 * n'en avaient aucune : ils flottaient au-dessus du plateau.
 *
 * Le même voile (code 9), dans le même appel de dessin : dix triangles par
 * objet. Il part de ce qui TOUCHE le plateau (le pied d'une lampe, pas son
 * abat-jour) et s'arrête au bord du plateau, sans quoi il pendrait dans le vide.
 */
import type { GroupeLocal, ModeleLocal, PoseDeMeuble } from './modeles3d';

/** Ce qui ne se pose pas DESSUS : encastré, au nu du plan, accroché, ou déjà à plat. */
const DEDANS = /stove|plaque|sink|evier|vasque|oven|hood|hotte|storage|cabinet|cadre|horloge|tapis|rug|miroir|mirror|porte3d|fenetre3d|rideau|store|climatiseur|radiateur|barre(appui|porte)|applique|suspension/i;
const MICRO_ONDES = /^(sur-mesure:)?microondes/i;
/** L'écart admis entre le dessous de l'objet et le plateau : le scan les pose à quelques centimètres près (m). */
const SOUS = 0.06;
const DANS = 0.03;
/** Devant le plateau : ce qu'il faut pour ne pas se disputer le pixel (m). */
const AU_DESSUS = 0.002;
/** La force au contact, dans le dégradé du voile. */
const FORCE = 0.62;
const SUR_PIEDS = 0.42;
const PAR_SOMMET = 8;

type Plat = [number, number, number, number, number, number];

/** Les faces du meuble qui regardent le ciel à cette hauteur : six nombres au sol chacune, et la plus haute. */
function plateau(m: ModeleLocal, y: number): { y: number; faces: Plat[] } | null {
  let haut = -Infinity;
  const vues: { y: number; f: Plat }[] = [];
  for (const { v, i, mat } of m.groupes) {
    if (mat === 'ombre') continue;
    for (let k = 0; k < i.length; k += 3) {
      const [a, b, c] = [i[k] * PAR_SOMMET, i[k + 1] * PAR_SOMMET, i[k + 2] * PAR_SOMMET];
      const h = v[a + 1];
      if (v[a + 4] < 0.8 || h < y - SOUS || h > y + DANS || Math.abs(v[b + 1] - h) > 0.004 || Math.abs(v[c + 1] - h) > 0.004) continue;
      haut = Math.max(haut, h);
      vues.push({ y: h, f: [v[a], v[a + 2], v[b], v[b + 2], v[c], v[c + 2]] });
    }
  }
  const faces = vues.filter((q) => haut - q.y < 0.006).map((q) => q.f);
  return faces.length > 0 ? { y: haut, faces } : null;
}

/** Le bas d'une caisse court d'un bout à l'autre ; celui d'une télévision s'arrête au-dessus de ses pieds. */
const unLongCoteTouche = (m: ModeleLocal, W: number) =>
  m.groupes.some(({ v, i }) => {
    for (let k = 0; k < i.length; k += 3) {
      const t = [i[k] * PAR_SOMMET, i[k + 1] * PAR_SOMMET, i[k + 2] * PAR_SOMMET];
      const bas = t.filter((s) => v[s + 1] < 0.012).map((s) => v[s]);
      if (bas.length > 1 && Math.max(...bas) - Math.min(...bas) > W * 0.4) return true;
    }
    return false;
  });

const dedans = ([ax, az, bx, bz, cx, cz]: Plat, x: number, z: number) => {
  const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
  if (Math.abs(d) < 1e-9) return false;
  const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
  const l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
  return l1 >= -1e-3 && l2 >= -1e-3 && l1 + l2 <= 1.001;
};

/**
 * Le voile sous cet objet, dans SON repère, et sa hauteur dans la scène ;
 * `null` : rien ne le porte, il est au sol, au mur ou encastré.
 */
export function ombreSurUnMeuble(
  p: PoseDeMeuble,
  poses: readonly PoseDeMeuble[],
  modeleDe: (p: PoseDeMeuble) => ModeleLocal,
  appuisDe: (p: PoseDeMeuble) => readonly number[][],
): { gl: GroupeLocal; y: number } | null {
  // Des assiettes et des couverts espacés : un seul voile sous eux faisait une nappe sale au milieu de la table.
  if (p.yb < 0.05 || /^vaisselle$/i.test(p.modele ?? '') || (DEDANS.test(p.category) && !MICRO_ONDES.test(p.modele ?? ''))) return null;
  for (const q of poses) {
    // Sa planche peut être bien plus bas que son sommet : une étagère sous ses livres, une coiffeuse sous son miroir.
    if (q === p || q.yb > p.yb - 0.02 || q.yb + q.height < p.yb - SOUS) continue;
    const [cq, sq] = [Math.cos(q.yaw), Math.sin(q.yaw)];
    const [cp, sp] = [Math.cos(p.yaw), Math.sin(p.yaw)];
    // D'un point de l'objet à ce même point, vu du meuble qui le porte.
    const chezQ = (x: number, z: number): [number, number] => {
      const [dx, dz] = [p.cx + x * cp - z * sp - q.cx, p.cz + x * sp + z * cp - q.cz];
      return [dx * cq + dz * sq, dz * cq - dx * sq];
    };
    const [mx, mz] = chezQ(0, 0);
    if (Math.abs(mx) > q.width / 2 || Math.abs(mz) > q.depth / 2) continue;
    const dessus = plateau(modeleDe(q), p.yb - q.yb);
    if (!dessus) continue;
    const porte = (x: number, z: number) => {
      const [a, b] = chezQ(x, z);
      return dessus.faces.some((f) => dedans(f, a, b));
    };
    if (!porte(0, 0)) continue;
    const appuis = appuisDe(p);
    // Une télévision sur ses deux pieds : du vide dessous. L'ombre y est légère, et fondue d'un bord à l'autre.
    const surPieds = appuis.length > 0 && appuis.every(([a, b]) => Math.min(Math.abs(a), Math.abs(b)) > p.width * 0.25) && !unLongCoteTouche(modeleDe(p), p.width);
    // Ce qui touche : du premier au dernier appui, sinon l'essentiel de l'emprise.
    const [x0, x1, z0, z1] =
      appuis.length > 0
        ? [Math.min(...appuis.map((a) => a[0])), Math.max(...appuis.map((a) => a[1])), Math.min(...appuis.map((a) => a[2])), Math.max(...appuis.map((a) => a[3]))]
        : [-p.width * 0.42, p.width * 0.42, -p.depth * 0.42, p.depth * 0.42];
    const marge = Math.min(0.08, 0.03 + Math.min(p.width, p.depth, p.height) * 0.14);
    const pas = [1, 0.7, 0.45, 0.25, 0.1, 0];
    const [xm, zm] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const jusque = (x: number, z: number, a: number, b: number) => marge * (pas.find((k) => porte(x + a * marge * k, z + b * marge * k)) ?? 0);
    const e = [x0 - jusque(x0, zm, -1, 0), x1 + jusque(x1, zm, 1, 0), z0 - jusque(xm, z0, 0, -1), z1 + jusque(xm, z1, 0, 1)];
    const u = 1 - (0.25 * Math.pow(surPieds ? SUR_PIEDS : FORCE, 1 / 1.6)) / 2;
    const v: number[] = [];
    // Un peu rentré sous l'objet : le plus sombre est à son bord, pas à côté.
    const r = surPieds ? 0.5 : 0.94;
    const coins = (a: number, b: number, c: number, d: number) => [[a, c], [b, c], [b, d], [a, d]];
    const coeur = coins(xm + (x0 - xm) * r, xm + (x1 - xm) * r, zm + (z0 - zm) * r, zm + (z1 - zm) * r);
    const pose = ([x, z]: number[], w: number) => v.push(x, 0, z, 0, 1, 0, w, 0.5);
    for (const q0 of coeur) pose(q0, u);
    // De biais, un coin passe le bord avant les côtés : chacun s'arrête pour lui-même.
    coins(e[0], e[1], e[2], e[3]).forEach(([x, z], k) => {
      const [a, b] = coeur[k];
      const t = pas.find((f) => porte(a + (x - a) * f, b + (z - b) * f)) ?? 0;
      pose([a + (x - a) * t, b + (z - b) * t], 1);
    });
    const i: number[] = [0, 2, 1, 0, 3, 2];
    for (let k = 0; k < 4; k++) {
      const s = (k + 1) % 4;
      i.push(4 + k, s, 4 + s, 4 + k, k, s);
    }
    return { gl: { mat: 'ombre', couleur: '#000000', v, i }, y: q.yb + dessus.y + AU_DESSUS };
  }
  return null;
}
