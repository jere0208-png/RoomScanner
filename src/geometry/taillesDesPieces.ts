/**
 * QUI A CHANGÉ DE TAILLE, et qui est devenue trop étroite : ce qu'on relit du plan
 * fini après une mesure tapée, quelle que soit la règle qui l'a tenue.
 */
import { piecesSansNom, type Pt, type RoomShape, type WallSeg } from './floorplan';
import { roomUse, type RoomUse } from './nfc15100';

type Plan = { walls: WallSeg[]; rooms: (RoomShape & { name?: string; kind?: Parameters<typeof roomUse>[1] })[] };
export type Tailles = Map<string, { nom: string; aire: number; large: number; usage: RoomUse }>;

/** Le plus petit écart entre deux parallèles qui enferment la pièce : sa largeur, même de biais. */
const largeurDe = (pts: readonly Pt[]): number =>
  Math.min(
    ...pts.flatMap((p, i) => {
      const q = pts[(i + 1) % pts.length];
      const l = Math.hypot(q.x - p.x, q.z - p.z);
      if (l < 0.05) return [];
      const d = pts.map((r) => ((r.x - p.x) * (q.z - p.z) - (r.z - p.z) * (q.x - p.x)) / l);
      return [Math.max(...d) - Math.min(...d)];
    }),
  );

export const taillesDe = ({ walls, rooms }: Plan): Tailles =>
  new Map(
    // Le contour seul : la place du nom coûte dix fois plus.
    piecesSansNom(walls, rooms).flatMap((p) => {
      const r = rooms.find((x) => x.id === p.roomId);
      const s = p.surface;
      return r && s && s.pts.length > 2 ? [[r.id, { nom: r.name ?? '', aire: s.area, large: largeurDe(s.nu ?? s.pts), usage: roomUse(r.name ?? '', r.kind) }] as const] : [];
    }),
  );

/** Celle qu'on règle : la pièce elle-même, ou la plus petite que borde le mur — une cloison de chambre est à la chambre avant d'être au séjour. */
export const pieceReglee = (plan: Plan, id: string, tailles: Tailles): string | undefined =>
  plan.rooms.some((r) => r.id === id)
    ? id
    : plan.rooms.filter((r) => r.wallIds?.includes(id)).map((r) => r.id).sort((a, b) => (tailles.get(a)?.aire ?? 0) - (tailles.get(b)?.aire ?? 0))[0];

/** Cinq centièmes de mètre carré : en dessous, c'est l'épaisseur d'un mur qui a changé de face. */
export const ontChange = (avant: Tailles, apres: Tailles, sauf?: string): string[] =>
  [...avant].filter(([id, a]) => id !== sauf && Math.abs(a.aire - (apres.get(id)?.aire ?? a.aire)) > 0.05).map(([, a]) => a.nom);

/** En dessous, elle ne sert plus : un lit et son passage, un plan de travail et le sien, une personne de face. */
const LARGEUR_UTILE: Partial<Record<RoomUse, number>> = { sejour: 1.8, chambre: 1.8, bureau: 1.8, cuisine: 1.5, sdb: 1.1, circulation: 0.8, wc: 0.8 };
/** Ce geste a-t-il rendu une autre pièce trop étroite ? Celle qui l'était déjà ne compte pas. */
export const uneTropEtroite = (avant: Tailles, apres: Tailles, sauf?: string): boolean =>
  [...avant].some(([id, a]) => {
    const mini = LARGEUR_UTILE[a.usage] ?? 0;
    return id !== sauf && a.large >= mini && (apres.get(id)?.large ?? a.large) < mini - 1e-3;
  });
