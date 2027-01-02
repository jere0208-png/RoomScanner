/**
 * UN PAN DE MUR DÉGAGÉ, DU SOL AU PLAFOND — pour le tableau, et pour la machine à
 * laver qui n'est pas encore là. Le tableau se posait au-dessus du canapé : sa
 * place se cherchait à 1,35 m du sol, où un canapé ne gêne pas.
 *
 * L'espace technique du logement se lit pareil chez Legrand, EDF et Eduscol
 * (extraits du 31/12/2026, pas le texte de la norme) : 60 cm de large et 25 de
 * profondeur au moins, du sol fini au plafond, sans autre usage, facile d'accès,
 * d'abord près d'un accès au logement, jamais en pièce humide.
 * USAGE, sans source : 70 cm libres devant, la place de travailler.
 */
import { FIXTURES, type Fixture } from './electrical';
import { centreDe, derriereUnePorte, devantLeMur, dessusDe, empriseAuMur, lireLeMur, surLeMur, type MeublePose } from './faitsDePiece';
import { estGardeCorps, pointOnSeg, solDesMurs, type Pt, type WallSeg } from './floorplan';
import { creuxDepuisA } from './murPlein';
import { usageDe, type RoomInput } from './nfc15100';
import { battantsDesPortes, type Battant } from './passage';

type Piece = RoomInput & { interieur: Pt };
type Meuble = MeublePose & { roomId?: string };
export interface Logement {
  rooms: Piece[];
  walls: WallSeg[];
  openings: WallSeg[];
  objects: Meuble[];
  fixtures: Fixture[];
}
export interface Pan {
  wall: WallSeg;
  along: number;
  side: 1 | -1;
  /** Le milieu du pan, au sol. */
  au: Pt;
  derrierePorte: boolean;
}

/** L'espace technique : sa largeur, et la place de travailler devant lui. */
const ETEL = { large: 0.6, devant: 0.7 };
/** Une machine de 60 cm, et le passage devant elle. */
const MACHINE = { large: 0.65, devant: 1.15 };

/**
 * Les pans de `large` mètres sans meuble ni baie, avec `devant` mètres libres.
 * `poses` : ce qui est au mur compte aussi (rien d'autre dans l'espace technique).
 */
export function pansDegages(room: Piece, l: Logement, { large, devant }: { large: number; devant: number }, poses: 'toutes' | ((f: Fixture) => boolean) = 'toutes'): Pan[] {
  const murs = l.walls.filter((w) => room.wallIds.includes(w.id) && w.type === 'wall' && !estGardeCorps(w) && w.height >= 1.9);
  const sol = solDesMurs(l.walls);
  const objets = l.objects.filter((o) => (!o.roomId || o.roomId === room.id) && dessusDe(o, sol) > 0.1);
  const battants = battantsDesPortes(l.openings, l.walls, l.rooms);
  return murs.flatMap((wall) => {
    const m = lireLeMur(wall, room.interieur);
    const demi = large / 2;
    const pris: [number, number][] = [];
    for (const o of l.openings) {
      const [a, b] = [surLeMur(m, o.a), surLeMur(m, o.b)];
      if (Math.abs(a.d) > 0.25 || Math.abs(b.d) > 0.25) continue;
      pris.push([Math.min(a.t, b.t) - 0.05, Math.max(a.t, b.t) + 0.05]);
    }
    // Ni là où une porte à galandage se range : rien ne s'y encastre.
    for (const c of creuxDepuisA(wall, l.walls, l.openings)) if (c.caisson) pris.push([c.x0 - 0.05, c.x1 + 0.05]);
    for (const o of objets) {
      const e = empriseAuMur(o, m);
      // Ce qui est tout en haut ne gêne que contre le mur.
      const enHaut = dessusDe(o, sol) - o.height > 2;
      if (e.jour < (enHaut ? 0.25 : devant) && e.jour + e.prof > 0) pris.push([e.t0, e.t1]);
    }
    for (const f of l.fixtures) {
      if (f.wallId !== wall.id || f.side !== m.side || (poses !== 'toutes' && !poses(f))) continue;
      pris.push([f.along - FIXTURES[f.kind].w / 2, f.along + FIXTURES[f.kind].w / 2]);
    }
    // Le mur d'en face : un renfoncement de 50 cm n'est pas un accès.
    const enFace = (t: number) =>
      murs.some((w) => {
        if (w === wall) return false;
        const [a, b] = [surLeMur(m, w.a), surLeMur(m, w.b)];
        const [d0, d1] = [Math.min(a.d, b.d), Math.max(a.d, b.d)];
        const [t0, t1] = [Math.min(a.t, b.t), Math.max(a.t, b.t)];
        return d1 > 0.05 && d0 < devant && t1 > t - demi + 0.03 && t0 < t + demi - 0.03;
      });
    const out: Pan[] = [];
    // Contre un angle ou un chambranle d'abord, puis tous les dix centimètres.
    const essais = [demi + 0.02, m.len - demi - 0.02, ...pris.flatMap(([a, b]) => [a - demi - 0.02, b + demi + 0.02])];
    for (let t = demi + 0.02; t <= m.len - demi - 0.02; t += 0.1) essais.push(t);
    for (const t of essais) {
      if (t < demi || t > m.len - demi || pris.some(([a, b]) => b > t - demi && a < t + demi) || enFace(t)) continue;
      const au = devantLeMur(m, t, 0.05);
      const derrierePorte = [t - demi, t, t + demi].some((x) => derriereUnePorte(battants, devantLeMur(m, x, 0.05)));
      out.push({ wall, along: t, side: m.side, au, derrierePorte });
    }
    return out;
  });
}

const milieu = (w: { a: Pt; b: Pt }): Pt => ({ x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 });
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);

/** Les pièces que cette baie touche. */
const piecesDe = (o: WallSeg, l: Logement): Piece[] =>
  l.rooms.filter((r) => l.walls.some((w) => r.wallIds.includes(w.id) && pointOnSeg(milieu(o), w.a, w.b).dist < 0.25));

/**
 * LES PORTES PAR OÙ L'ON ENTRE : celles qui ne donnent que sur une pièce du plan.
 * Une seule pièce relevée : ses portes. Aucune : null, on ne sait pas.
 */
function entrees(l: Logement): WallSeg[] {
  const portes = l.openings.filter((o) => (o.type === 'door' || o.type === 'opening') && !o.placard);
  const dehors = portes.filter((o) => o.type === 'door' && !o.garage && piecesDe(o, l).length === 1);
  return dehors.length > 0 ? dehors : portes;
}

/** Où l'on cherche le tableau, dans l'ordre. `null` : jamais là. */
function rangDuTableau(r: Piece): number | null {
  const use = usageDe(r);
  // La chambre : on n'y réveille personne pour réarmer un disjoncteur. L'usage, pas la norme.
  if (use === 'exterieur' || use === 'sdb' || use === 'wc' || use === 'chambre') return null;
  if (use === 'circulation') return 0;
  if (use === 'autre') return /dressing|placard/i.test(r.name) ? 4 : /buanderie|cellier|garage|local/i.test(r.name) ? 1 : 2;
  return use === 'sejour' || use === 'cuisine' ? 2 : 3;
}

/** La place du tableau, ou `pourquoi` il n'en a pas (vide : aucune pièce du plan ne le reçoit) : on n'en invente pas. */
export function placeDuTableau(l: Logement, roomId?: string): { pan: Pan } | { pan: null; pourquoi: string } {
  const pieces = l.rooms
    .filter((r) => !roomId || r.id === roomId)
    .flatMap((r) => {
      const rang = rangDuTableau(r);
      return rang === null ? [] : [{ r, rang }];
    });
  if (pieces.length === 0) return { pan: null, pourquoi: '' };
  const portes = entrees(l).map(milieu);
  let mieux: { note: number; pan: Pan } | null = null as { note: number; pan: Pan } | null;
  for (const { r, rang } of pieces) {
    for (const pan of pansDegages(r, l, ETEL)) {
      const loin = portes.length > 0 ? Math.min(...portes.map((p) => dist(p, pan.au))) : 0;
      // La pièce d'abord ; dedans, au plus près de l'entrée. Derrière un vantail, on ferme pour l'atteindre.
      const note = -rang * 100 - loin - (pan.derrierePorte ? 3 : 0);
      if (!mieux || note > mieux.note + 1e-9) mieux = { note, pan };
    }
  }
  return mieux ? { pan: mieux.pan } : { pan: null, pourquoi: 'aucun pan de mur libre de 60 cm du sol au plafond' };
}

/**
 * LE LAVE-LINGE QUI N'EST PAS ENCORE LÀ : en buanderie, au cellier, au garage,
 * sinon en salle d'eau, là où une machine tient vraiment. `permis` dit si sa
 * prise y a le droit (les volumes de la douche). Null : la cuisine, faute de mieux.
 */
export function placeDuLaveLinge(l: Logement, height: number, permis: (room: Piece, pan: Pan) => boolean): Pan | null {
  const battants = battantsDesPortes(l.openings, l.walls, l.rooms);
  const rang = (r: Piece) => (/buanderie|cellier|garage|local/i.test(r.name) ? 0 : usageDe(r) === 'sdb' ? 1 : null);
  let mieux: { note: number; pan: Pan } | null = null as { note: number; pan: Pan } | null;
  for (const r of l.rooms) {
    const n = rang(r);
    if (n === null) continue;
    const eaux = l.objects.filter((o) => (!o.roomId || o.roomId === r.id) && /sink|bathtub|shower|washer/i.test(o.category ?? '')).map(centreDe);
    for (const pan of pansDegages(r, l, MACHINE, (f) => Math.abs(f.height - height) < 0.2 || f.height < 0.8)) {
      if (dansUnVantail(battants, pan, r) || !permis(r, pan)) continue;
      const note = -n * 100 - (eaux.length > 0 ? Math.min(...eaux.map((p) => dist(p, pan.au))) : 0);
      if (!mieux || note > mieux.note + 1e-9) mieux = { note, pan };
    }
  }
  return mieux?.pan ?? null;
}

/** Un réfrigérateur de 60 cm et son jeu, et la place d'ouvrir sa porte. */
const FRIGO = { large: 0.64, devant: 0.9 };

/**
 * LE RÉFRIGÉRATEUR QUI N'EST PAS ENCORE LÀ : au bout du plan de travail, pas au
 * milieu, il couperait le plan. `plan` : ce qui dit où est le plan (les prises de
 * la crédence, les meubles bas) ; `nue` : aucun meuble, on le cale dans l'angle
 * plutôt que de perdre quarante centimètres derrière lui. Null : la cuisine n'a pas la place.
 */
export function placeDuFrigo(room: Piece, l: Logement, plan: Pt[], nue: boolean): Pan | null {
  const battants = battantsDesPortes(l.openings, l.walls, l.rooms);
  let mieux: { note: number; pan: Pan } | null = null as { note: number; pan: Pan } | null;
  for (const pan of pansDegages(room, l, FRIGO)) {
    if (pan.derrierePorte || dansUnVantail(battants, pan, room)) continue;
    const m = lireLeMur(pan.wall, room.interieur);
    const alignes = plan.map((p) => surLeMur(m, p)).filter((q) => Math.abs(q.d) < 0.7).map((q) => q.t);
    const auMilieu = alignes.some((t) => t < pan.along) && alignes.some((t) => t > pan.along);
    const perdu = nue ? 1.5 * (Math.min(pan.along, m.len - pan.along) - FRIGO.large / 2) : 0;
    const note = -perdu - (plan.length > 0 ? Math.min(...plan.map((p) => dist(p, pan.au))) : 0) - (auMilieu ? 3 : 0) - (alignes.length === 0 ? 0.5 : 0);
    if (!mieux || note > mieux.note + 1e-9) mieux = { note, pan };
  }
  return mieux?.pan ?? null;
}

/** La machine sous le vantail : la porte ne s'ouvrirait plus. */
function dansUnVantail(battants: Battant[], pan: Pan, room: Piece): boolean {
  const m = lireLeMur(pan.wall, room.interieur);
  return battants.some((b) =>
    [-0.3, 0, 0.3].some((x) => [0.05, 0.3, 0.6].some((d) => {
      const p = devantLeMur(m, pan.along + x, d);
      const cote = (q: Pt) => (b.ferme.x - b.pivot.x) * (q.z - b.pivot.z) - (b.ferme.z - b.pivot.z) * (q.x - b.pivot.x);
      return dist(p, b.pivot) < b.r && Math.sign(cote(p)) === Math.sign(cote(b.ouvert));
    })),
  );
}
