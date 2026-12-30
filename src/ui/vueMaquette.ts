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
export function enInclinant(base: View3DParams, tilt: number, theta = base.theta): View3DParams {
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

/** Ce que la maquette dit de son cadrage : assez pour se caler sur le plan. */
export interface CadreDeLaMaquette {
  centre: { x: number; y: number; z: number };
  rayon: number;
  layout: { w: number; h: number };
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

/** La même vue, entière et centrée. */
export function vueRecentree(v: View3DParams): View3DParams {
  return { ...v, zoom: 1, ox: 0, oy: 0 };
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
