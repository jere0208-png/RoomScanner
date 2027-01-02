/**
 * RECENTRER LA MAQUETTE — le frère de « Recadrer », sur le plan.
 *
 * Manque proposé par l'agent testeur PLAN 3D : une fois la maquette zoomée et
 * poussée hors du cadre, rien ne la ramenait — il fallait repasser par le
 * plan 2D. Un appui la rend ENTIÈRE et centrée ; l'inclinaison et
 * l'orientation qu'on avait choisies sont gardées.
 *
 * La même pastille basculait aussi entre « Vue de dessus » et
 * « Perspective » : retiré à la demande du patron. Le doigt incline la
 * maquette, et le plan 2D EST la vue de dessus.
 *
 * Le cadrage « entier » est celui de la maquette elle-même (zoom 1, aucun
 * décalage) : elle se cale déjà sur le logement du niveau affiché, quelle
 * que soit sa forme (voir `Iso3DView`).
 */
import { type View3DParams } from '../components/Iso3DView';
import { cameraOrbite, projeterParLaCamera } from '../geometry/maquette3d';

/** La vue est-elle entière et centrée ? Un pixel et deux centièmes de zoom près. */
export function estCadree(v: View3DParams): boolean {
  return Math.abs(v.zoom - 1) < 0.02 && Math.abs(v.ox) < 1 && Math.abs(v.oy) < 1;
}

/**
 * LA MAISON ENTIÈRE QUAND ON L'INCLINE. Vue du dessus, elle garde l'échelle du
 * plan, qui remplit l'écran ; penchée et tournée, ses angles en sortaient. Le
 * cadrage revient donc en douceur à la vue entière pendant qu'on incline — sauf
 * si l'on a zoomé ou déplacé le plan exprès : ce cadrage-là se garde.
 */
export function enInclinant(base: View3DParams, tilt: number, theta = base.theta, ouverture?: View3DParams | null): View3DParams {
  if (ouverture && memeCadrage(base, enTournant(ouverture, base.tilt, base.theta))) return enTournant(ouverture, tilt, theta);
  const venueDuPlan = base.tilt < 25 && base.zoom > 1 && base.zoom < 1.4 && Math.hypot(base.ox, base.oy) < 60;
  if (!venueDuPlan) return { ...base, tilt, theta };
  // Tourner suffit : au quart de l'écran, les angles touchaient déjà les bords (iPhone, 30/12/2026).
  const t = Math.min(1, Math.max(0, (tilt - base.tilt) / (25 - base.tilt), Math.abs(theta - base.theta) / 25));
  return { ...base, tilt, theta, zoom: base.zoom + (1 - base.zoom) * t, ox: base.ox * (1 - t), oy: base.oy * (1 - t) };
}

/** Même zoom et même place, quels que soient l'angle et l'inclinaison. */
export function memeCadrage(a: View3DParams, b: View3DParams): boolean {
  return Math.abs(a.zoom - b.zoom) < 0.02 && Math.abs(a.ox - b.ox) < 1 && Math.abs(a.oy - b.oy) < 1;
}

type Point = { x: number; y: number; z: number };
/** Ce que la maquette dit de son cadrage : assez pour se caler sur le plan. */
export interface CadreDeLaMaquette {
  centre: Point;
  rayon: number;
  layout: { w: number; h: number };
  /** Le tour du logement, en bas et en haut (voir `tourDuLogement`), et la hauteur de ses murs. */
  coins?: Point[];
  haut?: number;
}

/** « Un peu inclinée » (vote 96) : on lit encore le plan, et les murs ont une hauteur. */
export const INCLINAISON_D_OUVERTURE = 30;
/** L'air laissé entre la maquette et les bords ou les boutons (points). */
const AIR = 14;
const DIRECTIONS = 48;

/**
 * Les points les plus lointains, tout autour, à leur plus bas et leur plus haut : de quoi
 * cadrer sans relire toute la scène. `marge` : ce qui court hors du volume, les cotes (m).
 */
export function tourDuLogement(faces: readonly { pts: readonly Point[] }[], marge = 0): Point[] {
  const loin = Array.from({ length: DIRECTIONS }, () => ({ d: -Infinity, x: 0, z: 0 }));
  const axes = loin.map((_, i) => [Math.cos((2 * Math.PI * i) / DIRECTIONS), Math.sin((2 * Math.PI * i) / DIRECTIONS)]);
  let [bas, haut] = [Infinity, -Infinity];
  for (const f of faces) {
    for (const p of f.pts) {
      bas = Math.min(bas, p.y);
      haut = Math.max(haut, p.y);
      for (let i = 0; i < DIRECTIONS; i++) {
        const d = p.x * axes[i][0] + p.z * axes[i][1];
        if (d > loin[i].d) loin[i] = { d, x: p.x, z: p.z };
      }
    }
  }
  if (!(haut >= bas)) return [];
  const vus = new Map(loin.map((l, i) => [`${l.x}/${l.z}/${marge && i}`, { x: l.x + axes[i][0] * marge, z: l.z + axes[i][1] * marge }]));
  return [...vus.values()].flatMap(({ x, z }) => [{ x, y: bas, z }, { x, y: haut, z }]);
}

/**
 * LA 3D S'OUVRE UN PEU INCLINÉE, TOUT LE LOGEMENT DANS L'ÉCRAN (vote 96), sous les
 * boutons du haut et au-dessus de ceux du bas : `bande`, la même que celle du plan.
 * L'orientation du plan ne change pas : le passage n'a qu'à pencher.
 */
export function vueDOuverture(theta: number, cadre: CadreDeLaMaquette, bande: { haut: number; utile: number }): View3DParams {
  let v: View3DParams = { theta, tilt: INCLINAISON_D_OUVERTURE, zoom: 1, ox: 0, oy: 0 };
  const { coins, layout } = cadre;
  if (!coins?.length || layout.w <= 0 || layout.h <= 0) return v;
  const boite = () => {
    const cam = cameraOrbite(v, cadre.centre, cadre.rayon, layout, cadre.haut);
    const q = coins.map((p) => projeterParLaCamera(cam, p, layout));
    const [xs, ys] = [q.map((p) => p.sx), q.map((p) => p.sy)];
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  };
  const [large, haute] = [layout.w - 2 * AIR, bande.utile - 2 * AIR];
  // La perspective grossit ce qui s'approche : quelques reprises, et la boîte tombe juste.
  for (let i = 0; i < 6; i++) {
    const b = boite();
    const zoom = Math.min(4, Math.max(0.4, v.zoom * Math.min(large / (b.x1 - b.x0), haute / (b.y1 - b.y0))));
    v = { ...v, zoom, ox: (v.ox * zoom) / v.zoom, oy: (v.oy * zoom) / v.zoom };
    const c = boite();
    v = { ...v, ox: v.ox + layout.w / 2 - (c.x0 + c.x1) / 2, oy: v.oy + bande.haut + bande.utile / 2 - (c.y0 + c.y1) / 2 };
  }
  return v;
}

/** Un autre étage, une pièce seule : ce qui était cadré comme à l'ouverture l'est encore. `null` : le cadrage est celui du lecteur. */
export function recadree(v: View3DParams, avant: View3DParams | null, neuve: View3DParams): View3DParams | null {
  return avant && memeCadrage(v, enTournant(avant, v.tilt, v.theta)) ? enTournant(neuve, v.tilt, v.theta) : null;
}

/**
 * ON TOURNE, ON INCLINE, depuis la vue d'ouverture : elle remplit l'écran sous SON angle, et
 * ses coins en sortiraient sous un autre. En vingt-cinq degrés, le cadrage passe donc à celui
 * qui tient quel que soit l'angle ; revenu à l'angle d'ouverture, il est le même qu'à l'ouverture.
 */
export function enTournant(ouverture: View3DParams, tilt: number, theta: number): View3DParams {
  const tour = Math.abs(((((theta - ouverture.theta + 180) % 360) + 360) % 360) - 180);
  const t = Math.min(1, Math.max(tour, Math.abs(tilt - ouverture.tilt)) / 25);
  return { theta, tilt, zoom: ouverture.zoom + (1 - ouverture.zoom) * t, ox: ouverture.ox * (1 - t), oy: ouverture.oy * (1 - t) };
}

/** Ce que le plan dit du sien : points par mètre, rotation (radians), monde → écran. */
export interface CadrageDuPlan {
  echelle: number;
  rot: number;
  toPx: (p: { x: number; z: number }) => { x: number; y: number };
}

/**
 * LA MAQUETTE POSÉE SUR LE PLAN, vue du dessus — demande du patron (30/12/2026) :
 * « l'orientation du plan doit rester la même pour que le noir du 2D suive le noir
 * du 3D ». Même échelle, même rotation, même point sous le même pixel : le haut
 * des murs de la maquette recouvre exactement les murs du plan.
 */
export function vueSurLePlan(plan: CadrageDuPlan, cadre: CadreDeLaMaquette): View3DParams {
  const c = plan.toPx(cadre.centre);
  return {
    theta: (plan.rot * 180) / Math.PI,
    tilt: 0,
    zoom: (plan.echelle * cadre.rayon) / (Math.min(cadre.layout.w, cadre.layout.h) * 0.44),
    ox: c.x - cadre.layout.w / 2,
    oy: c.y - cadre.layout.h / 2,
  };
}

/** La même vue, entière et centrée : cadrée comme à l'ouverture si l'on n'en est pas loin. */
export function vueRecentree(v: View3DParams, ouverture?: View3DParams | null): View3DParams {
  return ouverture ? enTournant(ouverture, v.tilt, v.theta) : { ...v, zoom: 1, ox: 0, oy: 0 };
}

/**
 * La vue entre deux états, pour un instant `t` de 0 à 1 (déjà adouci).
 * L'orientation prend le plus court chemin : de 350° à 10°, vingt degrés.
 */
export function vueEntre(a: View3DParams, b: View3DParams, t: number): View3DParams {
  let dTheta = (b.theta - a.theta) % 360;
  if (dTheta > 180) dTheta -= 360;
  if (dTheta < -180) dTheta += 360;
  const m = (x: number, y: number) => x + (y - x) * t;
  return {
    theta: a.theta + dTheta * t,
    tilt: m(a.tilt, b.tilt),
    zoom: m(a.zoom, b.zoom),
    ox: m(a.ox, b.ox),
    oy: m(a.oy, b.oy),
  };
}
