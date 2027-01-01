/**
 * LES MURS TOMBÉS À ZÉRO RETROUVENT LEUR SOL.
 *
 * RoomPlan compte ses hauteurs depuis l'iPhone : le sol d'un relevé tombe vers
 * −1,40 m. Jusqu'à la version 2 du format, régler une hauteur ou couper une
 * pièce reposait les murs à zéro et laissait portes, fenêtres et meubles à leur
 * place, 1,40 m plus bas. La personne n'y peut rien : aucun geste ne descend un
 * mur.
 *
 * ON NE RÉPARE QUE CE QUI EST CERTAIN. Un mur relevé ne part jamais de zéro au
 * micron près : c'est l'ancien code qui l'y a mis. Le vrai sol est celui dont
 * témoignent les murs restés en place, les portes et les meubles qui ne se
 * posent que par terre. Un seul désaccord — deux sols, un objet reposé depuis
 * sur les murs déplacés, une cote ronde comptée depuis zéro — et le niveau
 * reste tel quel. Seuls les murs bougent, et les caissons que le même geste
 * avait recollés sous leur plafond ; les hauteurs, les longueurs et les
 * épaisseurs ne changent pas.
 */
import type { ObjectData } from 'react-native-room-scan';
import { estUnCaisson } from './caisson';
import { murPorteurDe, niveauDe, type WallSeg } from './floorplan';

/** Ce que l'ancien code écrivait : zéro, à l'arrondi machine près. */
const ZERO = 1e-6;
/** Deux pieds à trois centimètres sont au même sol (voir `TOLERANCES_DU_RELEVE.mur`). */
const ACCORD = 0.03;
/** En dessous, l'écart ne se voit pas et ne prouve rien. */
const ECART_MIN = 0.05;
/** Un meuble à moins de quarante centimètres du sol : une marche, peut-être. */
const MARCHE = 0.4;
/** Ce qu'un meuble peut dépasser d'un mur que la personne a baissé. */
const DEPASSE = 0.3;
/** Une baie ne sort pas de son mur : au-delà, son allège a été retapée depuis les murs tombés. */
const DEPASSE_BAIE = 0.02;
/** Un linteau plus haut que ça peut se compter depuis zéro ; plus bas, aucune menuiserie n'en a. */
const LINTEAU_MIN = 1.6;
/** Ce qui ne se pose que par terre. */
const PAR_TERRE = new Set(['table', 'sofa', 'bed', 'chair', 'bathtub', 'stairs']);

interface Contenu {
  walls?: WallSeg[];
  openings?: WallSeg[];
  objects?: ObjectData[];
  rooms?: { id: string; niveau?: number; wallIds?: string[]; hauteur?: number }[];
}

const pied = (w: WallSeg) => w.yCenter - w.height / 2;
const dessous = (o: ObjectData) => o.transform[13] - o.height / 2;
const milieu = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const auCentimetre = (h: number) => Math.round(h * 100) / 100;
/** Une cote tapée tombe sur un centimètre. Le relevé y range aussi murs et baies (voir `geometry/logique`), jamais les meubles. */
const ronde = (h: number) => Math.abs(h * 100 - Math.round(h * 100)) < 1e-3;

/** `c` avec ses murs à leur sol ; le même objet quand rien n'est à réparer. `releve` : cet identifiant vient-il du scan ? */
export function solRepare<C extends Contenu>(c: C, releve: (id: string) => boolean): C {
  const walls = c.walls ?? [];
  const rooms = Array.isArray(c.rooms) ? c.rooms : [];
  const decalages = new Map<string, number>();
  const caissons = new Map<string, number>();
  for (const n of new Set(walls.map((w) => niveauDe(w)))) {
    const murs = walls.filter((w) => w.type === 'wall' && niveauDe(w) === n);
    const tombes = murs.filter((w) => Math.abs(pied(w)) < ZERO);
    if (tombes.length === 0) continue;
    const openings = (c.openings ?? []).filter((o) => niveauDe(o) === n);
    const objects = (c.objects ?? []).filter((o) => niveauDe(rooms.find((r) => r.id === o.roomId)) === n);
    const sol = solCertain(murs, tombes, openings, objects.filter((o) => !estUnCaisson(o)), releve);
    if (sol === null) continue;
    const siens = caissonsRecolles(objects.filter(estUnCaisson), tombes, rooms, sol, Math.max(...murs.map((w) => hautRepare(w, tombes, sol))));
    if (!siens) continue;
    tombes.forEach((w) => decalages.set(w.id, sol));
    siens.forEach((id) => caissons.set(id, sol));
  }
  if (decalages.size === 0) return c;
  return {
    ...c,
    walls: walls.map((w) => (decalages.has(w.id) && Math.abs(pied(w)) < ZERO ? { ...w, yCenter: w.yCenter + decalages.get(w.id)! } : w)),
    ...(caissons.size > 0
      ? {
          objects: c.objects!.map((o) => {
            if (!caissons.has(o.id)) return o;
            const transform = [...o.transform];
            transform[13] += caissons.get(o.id)!;
            return { ...o, transform };
          }),
        }
      : {}),
  };
}

const hautRepare = (w: WallSeg, tombes: WallSeg[], sol: number) => w.yCenter + w.height / 2 + (tombes.includes(w) ? sol : 0);

/** Le sol dont tout le niveau témoigne, ou `null` au moindre doute. */
function solCertain(
  murs: WallSeg[],
  tombes: WallSeg[],
  openings: WallSeg[],
  objects: ObjectData[],
  releve: (id: string) => boolean,
): number | null {
  const debout = murs.filter((w) => !tombes.includes(w));
  const scan = <T extends { id: string }>(l: T[]) => l.filter((x) => releve(x.id));
  // Du plus sûr au moins sûr : le mur resté en place, la porte, le meuble.
  const temoins = [
    scan(debout).map(pied),
    scan(openings).filter((o) => o.type === 'door').map(pied),
    scan(objects).filter((o) => PAR_TERRE.has(o.category)).map(dessous),
  ];
  const premiers = temoins.find((t) => t.length > 0);
  if (!premiers) return null;
  let sol = milieu(premiers);
  if (premiers === temoins[2]) {
    // Les meubles gardent leurs millimètres, les murs se rangent au centimètre : le pied d'une baie dit le sol des murs, sinon on l'y range.
    sol = scan(openings).map(pied).find((y) => Math.abs(y - sol) <= ACCORD) ?? auCentimetre(sol);
  }
  const auSol = (y: number) => Math.abs(y - sol) <= ACCORD;
  if (!(Math.abs(sol) > ECART_MIN) || !temoins.flat().every(auSol) || !debout.every((w) => auSol(pied(w)))) return null;

  // Un témoin seul ne s'accorde avec personne. Sous un sol à zéro, rien ne se pose : ce qui y est témoigne aussi.
  const bas = [...scan(openings).map(pied), ...scan(objects).map(dessous)];
  if (scan(debout).length + bas.filter((y) => auSol(y) || y < -ACCORD).length < 2) return null;

  /** Compté depuis ce sol-ci, et pas depuis les murs tombés. `linteau` : le haut d'une baie. */
  const sienne = (id: string, y: number, linteau?: number) => {
    if (!(y >= sol - ACCORD)) return false;
    if (auSol(y) || (y < -ACCORD && sol < 0)) return true;
    if (!releve(id)) return ronde(y - sol) && !ronde(y);
    return !ronde(y) || (linteau !== undefined && ronde(sol) && linteau < LINTEAU_MIN);
  };
  const plafond = Math.max(...murs.map((w) => hautRepare(w, tombes, sol)));
  const repares = murs.map((w) => (tombes.includes(w) ? { ...w, yCenter: w.yCenter + sol } : w));
  const baies = openings.every((o) => {
    if (o.type === 'door' && !auSol(pied(o))) return false;
    const mur = murPorteurDe(o, repares);
    const haut = o.yCenter + o.height / 2;
    return sienne(o.id, pied(o), haut) && haut <= mur.sol + mur.hauteur + DEPASSE_BAIE;
  });
  const meubles = objects.every((o) => {
    const y = dessous(o);
    const surUneMarche = releve(o.id) && o.category !== 'television' && !auSol(y) && y < sol + MARCHE;
    return sienne(o.id, y) && !surUneMarche && y + o.height <= plafond + DEPASSE;
  });
  return baies && meubles ? sol : null;
}

/**
 * Les caissons que le même geste avait recollés sous le plafond tombé : leur
 * dessus est, au micron, la hauteur réglée. Celui qui n'est ni là ni sous le
 * plafond réparé ne s'explique pas : `null`.
 */
function caissonsRecolles(
  objects: ObjectData[],
  tombes: WallSeg[],
  rooms: NonNullable<Contenu['rooms']>,
  sol: number,
  plafond: number,
): string[] | null {
  const out: string[] = [];
  for (const o of objects) {
    const room = rooms.find((r) => r.id === o.roomId);
    const hauteurs = tombes.filter((w) => room?.wallIds?.includes(w.id)).map((w) => w.height);
    if (room?.hauteur !== undefined) hauteurs.push(room.hauteur);
    const dessus = dessous(o) + o.height;
    if (hauteurs.some((h) => Math.abs(dessus - h) < ZERO)) out.push(o.id);
    else if (!(dessous(o) >= sol && dessus <= plafond + DEPASSE)) return null;
  }
  return out;
}
