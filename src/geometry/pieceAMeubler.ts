/**
 * UNE PIÈCE DU PLAN, lue pour le moteur de pose (`poseMeubles`) : son contour au
 * nu, ses portes et ce qu'elles balaient, ses fenêtres et leur allège, ce qui
 * est déjà posé.
 */
import type { ObjectData } from 'react-native-room-scan';
import type { Pt, RoomPart, RoomShape, WallSeg } from './floorplan';
import { bat } from './modelesOuvertures';
import { battantsDesPortes, seuilDeLaBaie, zonesDesBattants } from './passage';
import type { MeublePose, PieceAMeubler } from './poseMeubles';

export const meublePose = (o: ObjectData, sol: number): MeublePose => ({
  id: o.id,
  // Relevé, un meuble reconnu compte pour ce qu'il est : un chevet, un buffet.
  cle: o.modele || (o.devine !== 'rangement' && o.devine) || undefined,
  category: o.category,
  cx: o.transform[12],
  cz: o.transform[14],
  width: o.width,
  depth: o.depth,
  yaw: Math.atan2(o.transform[2], o.transform[0]),
  bas: o.transform[13] - o.height / 2 - sol,
  haut: o.transform[13] + o.height / 2 - sol,
});

/** Une baie est à cette pièce si elle est dans l'un de ses murs. */
const AU_BORD = 0.35;
function auBord(p: Pt, contour: Pt[]): boolean {
  return contour.some((a, i) => {
    const b = contour[(i + 1) % contour.length];
    const [ex, ez] = [b.x - a.x, b.z - a.z];
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * ex + (p.z - a.z) * ez) / (ex * ex + ez * ez || 1e-9)));
    return Math.hypot(p.x - a.x - ex * t, p.z - a.z - ez * t) < AU_BORD;
  });
}

/** Les portes et les fenêtres percées dans ses murs. */
export const baiesDeLaPiece = (openings: WallSeg[], contour: Pt[]): WallSeg[] =>
  openings.filter((o) => auBord({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }, contour));

/** `objects` : ceux qui restent dans la pièce. `null` : la pièce n'est pas close. */
export function pieceAMeubler(
  jeu: { walls: WallSeg[]; openings: WallSeg[]; rooms?: RoomShape[] },
  part: Pick<RoomPart, 'surface'>,
  objects: ObjectData[],
  sol: number,
): PieceAMeubler | null {
  const contour = part.surface?.nu ?? part.surface?.pts ?? [];
  if (contour.length < 3) return null;
  const baies = baiesDeLaPiece(jeu.openings, contour);
  const portes = baies.filter((o) => o.type !== 'window');
  return {
    contour,
    // Un placard s'ouvre, on n'y passe pas.
    portes: portes.filter((o) => !o.placard).map(({ a, b }) => ({ a, b })),
    zones: [
      ...zonesDesBattants(battantsDesPortes(portes, jeu.walls, jeu.rooms)),
      ...portes.filter((o) => !bat(o)).map((o) => seuilDeLaBaie(o)),
    ],
    fenetres: baies.filter((o) => o.type === 'window').map((o) => ({ a: o.a, b: o.b, bas: o.yCenter - o.height / 2 - sol })),
    meubles: objects.map((o) => meublePose(o, sol)),
  };
}
