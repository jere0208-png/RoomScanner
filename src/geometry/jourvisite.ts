/**
 * PAR OÙ LE JOUR ENTRE — ce que la visite dit à `RoomScanJour.m`.
 *
 * Relevé du patron (30/12/2026) : « la visite n'est pas aussi réaliste que sur
 * le modèle 3D ». Dedans, ce qui modèle une pièce, c'est le jour des baies : le
 * sol s'éclaire devant la fenêtre, le mur d'en face plus que celui qui la porte,
 * et l'ombre d'un meuble part de l'autre côté. Le calcul se fait dans le module
 * natif, une fois, à l'ouverture ; le JavaScript lui dit seulement où sont les
 * trous dans la façade.
 *
 * Compte pour une baie : une fenêtre, une porte-fenêtre, un passage sans porte
 * ou une porte relevée ouverte — quand une pièce est d'un côté et le dehors de
 * l'autre. Une porte palière fermée n'éclaire rien ; une porte intérieure laisse
 * passer le jour de la pièce voisine, le calcul s'en charge tout seul.
 *
 * Rend un nombre — combien de baies — puis huit nombres par baie : son centre,
 * juste devant le nu intérieur (x, y, z), sa demi-largeur (x, z), sa
 * demi-hauteur, et vers où est la pièce (x, z). Jamais vide : c'est la présence
 * du tableau qui demande au natif de cuire le jour, même sans fenêtre.
 */
import { pointInPolygon } from './appearance';
import { epaisseurDe, roomParts, type Pt, type RoomShape, type WallSeg } from './floorplan';
import { balconsOuverts } from './gardecorps';

export const NOMBRES_PAR_BAIE = 8;

export function baiesDuJour(walls: WallSeg[], openings: WallSeg[], rooms?: RoomShape[]): number[] {
  // Un balcon derrière son garde-corps est dehors : la porte-fenêtre qui y mène éclaire le séjour.
  const balcons = new Set(balconsOuverts(walls, rooms).map((b) => b.id));
  const contours = roomParts(walls, rooms)
    .filter((p) => !balcons.has(p.roomId))
    .map((p) => p.surface?.pts)
    .filter((c): c is Pt[] => !!c && c.length >= 3);
  const sol = walls.length > 0 ? Math.min(...walls.map((w) => w.yCenter - w.height / 2)) : 0;
  const dansUnePiece = (p: Pt) => contours.some((c) => pointInPolygon(p, c));
  const out: number[] = [0];
  for (const o of openings) {
    if (o.garage || o.placard) continue;
    if (o.type !== 'window' && o.type !== 'opening' && !(o.type === 'door' && o.open)) continue;
    const dx = o.b.x - o.a.x;
    const dz = o.b.z - o.a.z;
    const L = Math.hypot(dx, dz);
    if (!(L > 0.15) || !(o.height > 0.15)) continue;
    const m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
    const n = { x: -dz / L, z: dx / L };
    const demi = epaisseurDe(o) / 2;
    const dedans = ([1, -1] as const).filter((s) => dansUnePiece({ x: m.x + n.x * s * (demi + 0.15), z: m.z + n.z * s * (demi + 0.15) }));
    if (dedans.length !== 1) continue;
    const s = dedans[0];
    out[0]++;
    out.push(
      m.x + n.x * s * (demi + 0.03),
      o.yCenter - sol,
      m.z + n.z * s * (demi + 0.03),
      dx / 2,
      dz / 2,
      o.height / 2,
      n.x * s,
      n.z * s,
    );
  }
  return out;
}

/**
 * LES BAIES DE LA MAQUETTE, LE SOIR : éteintes. Relevé (02/01/2027) : un filet sombre sous les fenêtres. La maquette
 * n'envoyait pas ses baies, et le tableau d'une fenêtre, trop étroit pour avoir ses propres points, passait pour
 * l'intérieur d'une cloison. Une demi-hauteur négative dit où est la baie sans lui demander de jour : rien de plus à cuire.
 */
export const baiesEteintes = (baies: number[]): number[] => baies.map((v, k) => (k % NOMBRES_PAR_BAIE === 6 ? -v : v));
