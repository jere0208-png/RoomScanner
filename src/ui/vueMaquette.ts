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
