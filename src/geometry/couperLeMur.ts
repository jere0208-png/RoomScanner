/**
 * OÙ COUPER UN MUR — inventaire des refus (02/01/2027) : « Couper » proposait
 * le milieu du mur, souvent sous une fenêtre, puis répondait « Le mur n'a pas
 * été coupé ». La baie reste entière : la coupe se place juste à côté, au plus
 * près de ce qu'on a demandé, et l'app dit la cote.
 */
import { epaisseurDe, niveauDe, pointOnSeg, type Pt, type WallSeg } from './floorplan';
import { surSonMorceau, type MurEntier } from './murEntier';

/** Un pan plus court que cela n'en est pas un (m). */
export const PAN_MIN = 0.1;
/** Du mur de chaque côté de la baie, quand il y en a : elle n'est pas au ras de l'angle neuf. */
const MARGE = 0.05;

export interface Coupe {
  /** Où, depuis le bout `a` du mur entier. */
  a: number;
  /** Le morceau à couper, et où sur lui. */
  id: string;
  along: number;
  /** La baie qu'elle évite. */
  baie: WallSeg | null;
  /** Le mur est déjà en deux à cet endroit : rien à couper. */
  deja: boolean;
}

/** La coupe possible la plus proche de `voulu` ; `null` : ce mur n'a nulle part la place. */
export function ouCouper(e: MurEntier, openings: readonly WallSeg[], voulu: number): Coupe | null {
  const { a: A, b: B } = e.mur;
  const L = Math.hypot(B.x - A.x, B.z - A.z);
  if (!(L > 0) || !Number.isFinite(voulu)) return null;
  const t = (p: Pt) => ((p.x - A.x) * (B.x - A.x) + (p.z - A.z) * (B.z - A.z)) / L;
  const baies = openings.flatMap((o) => {
    if (o.type === 'wall' || niveauDe(o) !== niveauDe(e.mur)) return [];
    if (pointOnSeg({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }, A, B).dist > Math.max(0.15, epaisseurDe(e.mur) / 2 + 0.05)) return [];
    const [p, q] = [t(o.a), t(o.b)];
    return [{ o, de: Math.min(p, q), a: Math.max(p, q) }];
  });
  const dedans = (x: number, marge = 0) => baies.find((b) => x > b.de - marge + 1e-6 && x < b.a + marge - 1e-6);
  const dessus = dedans(voulu)?.o ?? null;
  const libre = (x: number) => !dedans(x) && e.morceaux.some((m) => x >= m.de + PAN_MIN - 1e-9 && x <= m.a - PAN_MIN + 1e-9);
  // Là où deux morceaux se touchent, le mur est déjà coupé.
  const jonction = e.morceaux.slice(1).map((m) => m.de).find((d) => Math.abs(d - voulu) < PAN_MIN);
  const au = (x: number, deja = false): Coupe => {
    const la = surSonMorceau(e, x);
    return { a: x, id: la.id, along: la.along, baie: dessus, deja };
  };
  if (jonction !== undefined) return au(jonction, true);
  if (libre(voulu)) return au(voulu);
  const candidats = [
    ...baies.flatMap((b) => [b.de - MARGE, b.a + MARGE, b.de, b.a]),
    ...e.morceaux.flatMap((m) => [m.de + PAN_MIN, m.a - PAN_MIN]),
  ].filter(libre);
  // De la marge d'abord, à quelques centimètres de plus ; au ras de la baie, sinon.
  const loin = (x: number) => Math.abs(x - voulu) + (dedans(x, MARGE) ? MARGE * 2 : 0);
  const mieux = candidats.sort((x, y) => loin(x) - loin(y))[0];
  return mieux === undefined ? null : au(mieux);
}
