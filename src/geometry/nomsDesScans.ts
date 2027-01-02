/**
 * REPARTIR DES SCANS, ET QUE TOUT RETROUVE SON MUR.
 *
 * Quand l'iPhone réunit lui-même, il fond la cloison vue deux fois et peut
 * rebaptiser ses murs et ses baies. Son plan perd l'épaisseur ; les scans, eux,
 * l'ont. On repart donc d'eux, à condition que ce qui porte un nom suive : le
 * relief au-dessus d'une baie, son encadrement, la porte vers une pièce non
 * relevée. Les hauts de murs et les photos portent déjà les noms des scans, et
 * leur place (voir `Reperes.livrer`, `PhotographeDesMurs.livrer`).
 */
import type { ScanResult, SurfaceData } from 'react-native-room-scan';

const axe = (s: SurfaceData) => {
  const [x, z] = [s.transform![0], s.transform![2]];
  const l = Math.hypot(x, z) || 1;
  return { x: x / l, z: z / l };
};
/** De combien `s` est à côté de `t`, sur la même droite et au même endroit ; `null` : ce n'est pas la même. Mêmes bornes que `Reperes.meme`. */
export function memePlace(s: SurfaceData, t: SurfaceData): number | null {
  if (!s.transform || !t.transform) return null;
  const [u, v] = [axe(s), axe(t)];
  const d = { x: s.transform[12] - t.transform[12], z: s.transform[14] - t.transform[14] };
  const cote = Math.abs(d.z * v.x - d.x * v.z);
  if (Math.abs(u.x * v.x + u.z * v.z) < 0.985 || cote > 0.25 || Math.abs(s.transform[13] - t.transform[13]) > 0.4) return null;
  const k = d.x * v.x + d.z * v.z;
  const commun = Math.min(k + s.length / 2, t.length / 2) - Math.max(k - s.length / 2, -t.length / 2);
  return commun >= 0.5 * Math.min(s.length, t.length) ? cote + Math.abs(k) : null;
}

/** L'encadrement d'une baie qui court dans l'autre sens : sa gauche est la droite. */
const retourne = (p: NonNullable<ScanResult['tableaux']>[string]) => ({
  ...p, gauche: p.droite, droite: p.gauche, nombresGauche: p.nombresDroite, nombresDroite: p.nombresGauche,
});

/** Le relevé, sur les murs des scans. `tout` : rien n'a perdu sa baie en route. */
export function auxNomsDesScans(livre: ScanResult, scans: SurfaceData[][]): { r: ScanResult; tout: boolean } {
  const vues = scans.flat();
  const connus = new Set(vues.map((s) => s.id));
  const rendues = new Map((livre.surfaces ?? []).map((s) => [s.id, s]));
  let tout = true;
  const trouvees = new Map<string, { id: string; envers: boolean } | null>();
  /** La baie du scan, sous le nom que l'iPhone lui a donné. */
  const sienne = (id: string) => {
    if (connus.has(id)) return { id, envers: false };
    let lui = trouvees.get(id);
    if (lui === undefined) {
      const s = rendues.get(id);
      const proches = s ? vues.flatMap((t) => {
        const d = (t.type === 'wall') === (s.type === 'wall') ? memePlace(s, t) : null;
        return d === null ? [] : [{ t, d }];
      }).sort((p, q) => p.d - q.d) : [];
      const t = proches[0]?.t;
      lui = s && t ? { id: t.id, envers: axe(s).x * axe(t).x + axe(s).z * axe(t).z < 0 } : null;
      trouvees.set(id, lui);
      if (!lui) tout = false;
    }
    return lui;
  };
  const parBaie = <T,>(x: Record<string, T> | undefined, tourne: (v: T) => T = (v) => v) =>
    x && Object.fromEntries(Object.entries(x).flatMap(([id, v]) => {
      const n = sienne(id);
      // Deux noms pour une baie : celle qui a gardé le sien l'emporte.
      return !n || (n.id !== id && x[n.id] !== undefined) ? [] : [[n.id, n.envers ? tourne(v) : v] as const];
    }));
  const liste = (x: string[] | undefined) => x && [...new Set(x.flatMap((id) => sienne(id)?.id ?? []))];
  const r: ScanResult = { ...livre, scans: undefined, surfaces: vues };
  for (const k of ['dessus', 'hauts', 'abords'] as const) if (livre[k]) r[k] = parBaie(livre[k] as Record<string, never>);
  if (livre.tableaux) r.tableaux = parBaie(livre.tableaux, retourne);
  if (livre.portesVersNonReleve) r.portesVersNonReleve = liste(livre.portesVersNonReleve);
  if (livre.vitres) r.vitres = liste(livre.vitres);
  return { r, tout };
}
