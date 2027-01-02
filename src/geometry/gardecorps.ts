/**
 * LE GARDE-CORPS D'UN BALCON — où il va, et de quoi il est fait.
 *
 * Un balcon, une terrasse, une loggia dessinés étaient entourés de vrais murs :
 * une boîte fermée sur le vide. Leur bord côté dehors est un garde-corps ; leur
 * bord contre le logement reste un mur, avec sa porte-fenêtre.
 *
 * L'APP NE LE FAIT SEULE QUE QUAND ELLE SAIT : la pièce vient d'être nommée
 * balcon, le mur a été tracé à la main, rien n'y est posé, et il n'y a rien
 * derrière. Un mur RELEVÉ par le scan — un muret, un acrotère, un mur jusqu'au
 * plafond — existe vraiment : il ne change que si l'utilisateur le dit, dans
 * « Type de mur ». La 2D est dans `natureMurs` et `poche`.
 */
import type { ObjectData } from 'react-native-room-scan';
import { pointInPolygon } from './appearance';
import { epaisseurDe, estGardeCorps, niveauDe, pointOnSeg, roomParts, type Pt, type RoomShape, type WallSeg } from './floorplan';
import { surLaMemePlace } from './empiles';
import { contreLeMur, lireLeMur } from './faitsDePiece';
import { horsLogement } from './habitable';
import { Atelier, TEINTES, type GroupeLocal } from './modeles3d';
import { boutsDuGardeCorps } from './natureMurs';

/** Un mètre au moins (NF P01-012) ; deux centimètres de plus, comme on les pose. */
export const GARDE_CORPS_H = 1.02;

/**
 * Sa hauteur. Le mur garde la sienne — c'est elle qui fait la hauteur de la
 * pièce — sauf un muret déjà bas, dont le garde-corps suit la hauteur.
 */
export const hauteurDuGardeCorps = (w: WallSeg): number => (w.height <= 1.3 ? Math.max(1, w.height) : GARDE_CORPS_H);

/** La hauteur qu'on lit dans la barre d'un mur : celle du garde-corps quand c'en est un. */
export const hauteurVisible = (w: WallSeg): number => (estGardeCorps(w) ? hauteurDuGardeCorps(w) : w.height);

type Piece = RoomShape;

/** Un balcon, une terrasse, une loggia : un dehors qui porte un nom de pièce. */
export const estUnBalcon = (nom = ''): boolean => /balcon|terrasse|loggia/i.test(nom) && horsLogement(nom);

/** Les balcons qui ont un garde-corps : ils sont dehors. `couverts` : la loggia, qui a un plafond. */
export function balconsOuverts(walls: readonly WallSeg[], rooms: readonly Piece[] | undefined): { id: string; couvert: boolean }[] {
  const gardes = new Set(walls.filter(estGardeCorps).map((w) => w.id));
  if (gardes.size === 0) return [];
  return (rooms ?? [])
    .filter((r) => estUnBalcon(r.name) && r.wallIds?.some((id) => gardes.has(id)))
    .map((r) => ({ id: r.id, couvert: /loggia/i.test(r.name ?? '') }));
}

/** Une baie posée dans ce mur. */
const porte = (w: WallSeg, o: WallSeg): boolean => {
  const { dist, t } = pointOnSeg({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }, w.a, w.b);
  return t > 0 && t < 1 && dist < epaisseurDe(w) / 2 + 0.05;
};

/** Ce mur porte-t-il une porte, une fenêtre, un appareil ? Un garde-corps n'en porte pas. */
export const estOccupe = (w: WallSeg, openings: readonly WallSeg[], fixtures: readonly { wallId: string }[]): boolean =>
  fixtures.some((f) => f.wallId === w.id) || openings.some((o) => porte(w, o));

/**
 * CE QUI NE TIENT PLUS quand ce mur devient un garde-corps : ses baies, ses
 * appareils, ce qui y est accroché, ses rideaux. L'app refusait (« Retirez
 * d'abord sa porte ») ; elle le retire d'elle-même, et le dit. Une baie qu'un
 * autre mur porte aussi (la façade, derrière le mur du balcon) y reste.
 */
export function ceQuiNeTientPlus(
  w: WallSeg,
  plan: { walls: readonly WallSeg[]; openings: readonly WallSeg[]; fixtures: readonly { id: string; wallId: string }[]; objects: readonly ObjectData[] },
): { baies: Set<string>; appareils: Set<string>; meubles: Set<string> } {
  const autres = plan.walls.filter((x) => x.id !== w.id && x.type === 'wall' && !estGardeCorps(x) && niveauDe(x) === niveauDe(w));
  const baies = plan.openings.filter((o) => niveauDe(o) === niveauDe(w) && porte(w, o) && !autres.some((x) => porte(x, o)));
  const sol = w.yCenter - w.height / 2;
  const meubles = plan.objects.filter((o) => {
    const bas = o.transform[13] - o.height / 2 - sol;
    if (!(o.category === 'rideau' ? bas > -0.3 : bas >= 0.6) || bas > w.height + 0.3) return false;
    const m = lireLeMur(w, { x: o.transform[12], z: o.transform[14] });
    // Son dos contre ce mur-ci, pas son flanc dans un angle ; et rien dessous qui le porte.
    if (Math.abs(o.transform[0] * m.u.x + o.transform[2] * m.u.z) < 0.9 || !contreLeMur(o, m, 0.12)) return false;
    return o.category === 'rideau' || !plan.objects.some((x) => x.id !== o.id && Math.abs(x.transform[13] + x.height / 2 - sol - bas) < 0.03 && surLaMemePlace(o, x));
  });
  return {
    baies: new Set(baies.map((o) => o.id)),
    appareils: new Set(plan.fixtures.filter((f) => f.wallId === w.id).map((f) => f.id)),
    meubles: new Set(meubles.map((o) => o.id)),
  };
}

/**
 * LES BORDS D'UN BALCON QUI DONNENT DEHORS, et qui peuvent recevoir un
 * garde-corps : ni pièce ni mur derrière, sur toute leur longueur, et rien de
 * posé dessus. Une loggia est prise entre deux murs : ses côtés restent, seuls
 * comptent les bords qui font face au logement.
 */
export function bordsDuBalcon(
  plan: { walls: WallSeg[]; rooms: Piece[]; openings: WallSeg[]; fixtures: readonly { wallId: string }[] },
  roomId: string,
): WallSeg[] {
  const piece = plan.rooms.find((r) => r.id === roomId);
  if (!piece || !estUnBalcon(piece.name)) return [];
  const parts = roomParts(plan.walls, plan.rooms);
  const elle = parts.find((p) => p.roomId === roomId);
  const contour = elle?.surface?.pts;
  if (!elle || !contour) return [];
  const voisines = parts.filter((p) => p !== elle && p.surface).map((p) => p.surface!.pts);
  const cap = (w: WallSeg) => {
    const L = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) || 1;
    return { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L, L };
  };
  const paralleles = (v: WallSeg, w: WallSeg) => Math.abs(cap(v).x * cap(w).x + cap(v).z * cap(w).z) > 0.9;
  const donneDehors = (w: WallSeg): boolean => {
    const u = cap(w);
    const e = epaisseurDe(w) / 2;
    const m = { x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 };
    const vers = ([1, -1] as const).filter((s) => !pointInPolygon({ x: m.x - u.z * s * (e + 0.1), z: m.z + u.x * s * (e + 0.1) }, contour));
    if (vers.length !== 1) return false;
    return [0.1, 0.5, 0.9].every((t) =>
      [0.1, 0.35, 0.6].every((d) => {
        const p: Pt = {
          x: w.a.x + u.x * u.L * t - u.z * vers[0] * (e + d),
          z: w.a.z + u.z * u.L * t + u.x * vers[0] * (e + d),
        };
        return (
          !voisines.some((c) => pointInPolygon(p, c)) &&
          !plan.walls.some((v) => {
            if (v.id === w.id || v.type !== 'wall' || !paralleles(v, w)) return false;
            const { dist, t: le } = pointOnSeg(p, v.a, v.b);
            return le > 0 && le < 1 && dist < epaisseurDe(v) / 2 + 0.1;
          })
        );
      }),
    );
  };
  const murs = elle.walls.filter((w) => w.type === 'wall');
  const dehors = murs.filter((w) => cap(w).L > 0.3 && donneDehors(w));
  const contreLeLogement = murs.filter((w) => !dehors.includes(w));
  return dehors.filter(
    (w) =>
      !estOccupe(w, plan.openings, plan.fixtures) &&
      (!/loggia/i.test(piece.name ?? '') || contreLeLogement.some((v) => paralleles(v, w))),
  );
}

// ------------------------------------------------------------ le volume

const POTEAU = 0.04;
const MAIN_COURANTE = 0.05;
/** Onze centimètres au plus entre deux barreaux : un enfant ne passe pas. */
const VIDE = 0.11;
const BARREAU = 0.014;
/** Le nez de dalle, sous le garde-corps : le sol de la pièce s'arrête à l'axe du mur. */
export const NEZ_DE_DALLE = 0.04;

/** Les pièces d'un garde-corps, dans son repère : x le long, y debout, z en travers. */
export function piecesDuGardeCorps(L: number, H: number): [number, number, number, number, number, number][] {
  const out: [number, number, number, number, number, number][] = [];
  const boite = (x0: number, x1: number, y0: number, y1: number, ep: number) => out.push([x0, x1, y0, y1, -ep / 2, ep / 2]);
  boite(0, L, H - 0.03, H, MAIN_COURANTE);
  const bas = NEZ_DE_DALLE + 0.06;
  boite(0, L, bas, bas + 0.03, 0.03);
  const travees = Math.max(1, Math.ceil(L / 1.4));
  for (let k = 0; k <= travees; k++) {
    const x = Math.min(L - POTEAU / 2, Math.max(POTEAU / 2, (L * k) / travees));
    boite(x - POTEAU / 2, x + POTEAU / 2, NEZ_DE_DALLE, H - 0.03, POTEAU);
    if (k === travees) break;
    const jour = L / travees - POTEAU;
    const n = Math.ceil((jour - VIDE) / (VIDE + BARREAU));
    const pas = (jour - n * BARREAU) / (n + 1) + BARREAU;
    for (let i = 0; i < n; i++) {
      const c = (L * k) / travees + POTEAU / 2 + (i + 1) * pas - BARREAU / 2;
      if (c > POTEAU && c < L - POTEAU) boite(c - BARREAU / 2, c + BARREAU / 2, bas + 0.03, H - 0.03, BARREAU);
    }
  }
  return out;
}

export const TEINTE_GARDE_CORPS = TEINTES.noir;

/** TOUS LES GARDE-CORPS EN UN SEUL GROUPE : un lot de dessin, avec les poignées noires quand il y en a. */
export function groupesDesGardeCorps(walls: readonly WallSeg[]): GroupeLocal[] {
  const gardes = walls.filter((w) => w.type === 'wall' && estGardeCorps(w));
  if (gardes.length === 0) return [];
  const a = new Atelier();
  for (const w of gardes) {
    const { a: de, b: vers } = boutsDuGardeCorps(w, walls);
    const L = Math.hypot(vers.x - de.x, vers.z - de.z);
    if (L < 0.05) continue;
    const u = { x: (vers.x - de.x) / L, z: (vers.z - de.z) / L };
    a.avec([u.x, 0, -u.z, de.x, 0, 1, 0, 0, u.z, 0, u.x, de.z], () => {
      for (const [x0, x1, y0, y1, z0, z1] of piecesDuGardeCorps(L, hauteurDuGardeCorps(w))) {
        // Un barreau touche ses lisses par le haut et par le bas : ces faces-là ne se voient pas.
        const debout = y1 - y0 > x1 - x0;
        a.boite(x0, x1, y0, y1, z0, z1, 'noir', TEINTE_GARDE_CORPS, debout ? { sans: ['bas', 'haut'] } : {});
      }
    });
  }
  return a.finir().groupes;
}
