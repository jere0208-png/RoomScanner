/**
 * LES OUVERTURES D'UN MUR QUE LE GESTE A RACCOURCI SE FONT UNE PLACE, ENSEMBLE.
 *
 * Constat (02/01/2027) : 3,50 tapé au mur nord du séjour, et ses deux fenêtres se
 * recouvraient. Chacune se rabattait seule sur le bout du mur (`reporterOuverture`,
 * `remettreDans`) : aucune ne regardait sa voisine, ni l'épaisseur du mur d'angle.
 *
 * Ici, la dernière passe de tout geste sur un mur : entre deux murs qui arrivent
 * de côté, les ouvertures gardent leur ordre et s'écartent du moins possible ; la
 * place manque, elles se réduisent, celles dont on n'a pas réglé la largeur d'abord.
 * Ce que le geste n'a pas mis de travers ne bouge pas : un relevé reste un relevé.
 */
import { butees, murDeLOuverture, murDroitDe, niveauDe, segLength, type Pt, type WallSeg } from './floorplan';
import { ficheDe, estRond } from './modelesOuvertures';
import { largeurMin } from './placeDesOuvertures';

/** Le mur qu'on aime garder entre deux ouvertures, et à l'angle (m) ; puis le moins qu'on accepte. */
const TRUMEAU = 0.2;
const TABLEAU = 0.1;
const MINI = 0.05;
/** Avant de réduire une porte, on la serre entre ses murs : deux centimètres de chaque côté. */
const SERRE = 0.02;
const EPS = 2e-3;

export interface BaiesEspacees {
  openings: WallSeg[];
  /** Celles qui ont glissé, si cela se voit (dix centimètres), et celles qui ont perdu de la largeur. */
  glissees: WallSeg[];
  reduites: WallSeg[];
  /** Un mur ne les loge plus, même réduites. */
  impossible: boolean;
}

interface Item {
  o: WallSeg;
  t0: number;
  t1: number;
  /** Où elle était avant le geste ; sans elle, elle est neuve. */
  vieille?: WallSeg;
}

const axeDe = (w: WallSeg) => {
  const L = segLength(w) || 1;
  const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
  return {
    u,
    t: (p: Pt) => (p.x - w.a.x) * u.x + (p.z - w.a.z) * u.z,
    hors: (p: Pt) => Math.abs((p.x - w.a.x) * u.z - (p.z - w.a.z) * u.x),
  };
};
/** L'une au-dessus de l'autre : une imposte sur sa porte. */
const etagees = (v: WallSeg, w: WallSeg) => Math.min(v.yCenter + v.height / 2, w.yCenter + w.height / 2) <= Math.max(v.yCenter - v.height / 2, w.yCenter - w.height / 2) + 0.01;

/** Le mur entre ces deux ouvertures, avant le geste. Pas sur la même ligne : il n'y en avait pas. */
function entreElles(v: WallSeg | undefined, w: WallSeg | undefined): number {
  if (!v || !w) return Infinity;
  const { t, hors } = axeDe(v);
  if (hors(w.a) > 0.2 || hors(w.b) > 0.2) return Infinity;
  return Math.max(Math.min(t(w.a), t(w.b)) - segLength(v), -Math.max(t(w.a), t(w.b)));
}

/** Le mur qui lui restait avant celui de côté ; négatif, elle y entrait déjà. */
function jusquAuCote(o: WallSeg, murs: WallSeg[]): number {
  const hote = murDeLOuverture(o, murs);
  if (!hote) return -Infinity;
  const mur = murDroitDe(hote, murs);
  const { t } = axeDe(mur);
  const [t0, t1] = [Math.min(t(o.a), t(o.b)), Math.max(t(o.a), t(o.b))];
  return Math.min(t0, segLength(mur) - t1, ...butees(mur, murs).map((b) => Math.max(b.de - t1, t0 - b.a)));
}

/** Les largeurs qui tiennent dans `place` : on prend d'abord à celles qu'on n'a pas réglées, à toutes autant. `null` : même réduites, non. */
function largeursQuiTiennent(items: { l: number; mini: number; reglee: boolean }[], place: number): number[] | null {
  const out = items.map((x) => x.l);
  let trop = out.reduce((s, l) => s + l, 0) - place;
  for (const reglees of [false, true]) {
    for (let garde = 0; trop > 1e-9 && garde < 20; garde++) {
      const cedent = items.flatMap((x, i) => (x.reglee === reglees && out[i] > x.mini + 1e-9 ? [i] : []));
      if (cedent.length === 0) break;
      // La plus large cède la première : deux fenêtres pareilles le restent.
      const max = Math.max(...cedent.map((i) => out[i]));
      const hautes = cedent.filter((i) => out[i] > max - 1e-9);
      const marche = Math.max(0, ...out.filter((l, i) => cedent.includes(i) && l < max - 1e-9), ...hautes.map((i) => items[i].mini));
      const pas = Math.min(trop / hautes.length, max - marche);
      for (const i of hautes) out[i] -= pas;
      trop -= pas * hautes.length;
    }
  }
  return trop > 1e-6 ? null : out;
}

/** Le même tableau quand il n'y a rien à ôter : ce qu'on a déjà calculé de ces murs (leurs faces) ressert. */
const mursDe = (walls: readonly WallSeg[], n: number): WallSeg[] => {
  const siens = walls.filter((w) => w.type === 'wall' && niveauDe(w) === n);
  return siens.length === walls.length ? (walls as WallSeg[]) : siens;
};

const aLaMemePlace = (v: WallSeg | undefined, w: WallSeg) => !!v && v.a.x === w.a.x && v.a.z === w.a.z && v.b.x === w.b.x && v.b.z === w.b.z && v.height === w.height && v.epaisseur === w.epaisseur;

/**
 * Le mur de cette ouverture, et ceux qui y butent, sont-ils ceux d'avant ? Aucun
 * mur bougé n'approche sa ligne. Tout relire à chaque image d'un mur tiré
 * coûtait le quart du temps sur trente pièces.
 */
const loinDuGeste = (o: WallSeg, bouges: readonly WallSeg[]): boolean => {
  const { u } = axeDe(o);
  const d = (p: Pt) => (p.x - o.a.x) * u.z - (p.z - o.a.z) * u.x;
  return bouges.every((w) => Math.min(d(w.a), d(w.b)) > 0.5 || Math.max(d(w.a), d(w.b)) < -0.5);
};

/** `toutes` : même celles que le geste n'approche pas, pour l'épreuve. */
export function espacerLesBaies(avant: readonly WallSeg[], apres: readonly WallSeg[], ouverturesAvant: readonly WallSeg[], ouvertures: WallSeg[], toutes = false): BaiesEspacees {
  const rien: BaiesEspacees = { openings: ouvertures, glissees: [], reduites: [], impossible: false };
  if (avant === apres || ouverturesAvant.length + ouvertures.length === 0) return rien;
  const deja = new Set(avant);
  const vieilles = new Map(ouverturesAvant.map((o) => [o.id, o]));
  const neuves = new Map<string, WallSeg>();
  const pas = new Map<string, number>();
  const reduites = new Set<string>();
  let impossible = false;
  for (const n of new Set([...ouverturesAvant, ...ouvertures].map(niveauDe))) {
    const murs = mursDe(apres, n);
    if (murs.every((w) => deja.has(w)) && murs.length === avant.filter((w) => w.type === 'wall' && niveauDe(w) === n).length) continue;
    const mursAvant = mursDe(avant, n);
    const reste = new Set(ouvertures.filter((o) => niveauDe(o) === n));
    const [mursLa, mursPris] = [new Map(murs.map((w) => [w.id, w])), new Map(mursAvant.map((w) => [w.id, w]))];
    const bouges = [...murs.filter((w) => !aLaMemePlace(mursPris.get(w.id), w)), ...mursAvant.filter((w) => !aLaMemePlace(mursLa.get(w.id), w))];
    // Une porte partie avec les derniers centimètres de son mur, qui est toujours là : le geste l'aurait emportée sans un mot.
    const la = new Set(ouvertures.map((o) => o.id));
    for (const o of ouverturesAvant) {
      if (la.has(o.id) || niveauDe(o) !== n) continue;
      const sien = murDeLOuverture(o, mursAvant);
      impossible ||= !!sien && murs.some((w) => w.id === sien.id && w.nature !== 'gardecorps');
    }
    for (const o of reste) {
      if (!toutes && aLaMemePlace(vieilles.get(o.id), o) && loinDuGeste(o, bouges)) continue;
      const hote = murDeLOuverture(o, murs);
      if (!hote) {
        // Son mur s'est réduit à rien sous elle : elle flotterait dehors.
        const vieille = vieilles.get(o.id);
        impossible ||= !!vieille && !!murDeLOuverture(vieille, mursAvant);
        continue;
      }
      const mur = murDroitDe(hote, murs);
      const { u, t, hors } = axeDe(mur);
      const L = segLength(mur);
      const siennes: Item[] = [...reste].flatMap((v) => {
        const [t0, t1] = [Math.min(t(v.a), t(v.b)), Math.max(t(v.a), t(v.b))];
        return hors(v.a) > 0.2 || hors(v.b) > 0.2 || (t0 + t1) / 2 < -0.1 || (t0 + t1) / 2 > L + 0.1 ? [] : [{ o: v, t0, t1, vieille: vieilles.get(v.id) }];
      });
      for (const x of siennes) reste.delete(x.o);
      // Les vides entre deux murs de côté.
      const coupes = butees(mur, murs).map((b) => [b.de, b.a]).sort((p, q) => p[0] - q[0]);
      const vides: [number, number][] = [];
      let debut = 0;
      for (const [de, a] of [...coupes, [L, L]]) {
        if (de - debut > 0.05) vides.push([debut, de]);
        debut = Math.max(debut, a);
      }
      // Un mur mangé d'un bout à l'autre par ses voisins : il en a perdu, ou il a toujours été ainsi.
      if (vides.length === 0) {
        impossible ||= siennes.some((x) => x.vieille && segLength(x.vieille) > x.t1 - x.t0 + EPS);
        continue;
      }
      const chez = (x: Item) => {
        const c = (x.t0 + x.t1) / 2;
        const loin = ([de, a]: [number, number]) => Math.max(de - c, c - a, 0);
        return vides.reduce((p, v) => (loin(v) < loin(p) ? v : p));
      };
      for (const vide of vides) {
        const ici = siennes.filter((x) => chez(x) === vide);
        if (ici.length === 0) continue;
        const [s, e] = vide;
        // Déjà rabotée par le report sur son mur : sa vraie largeur est celle d'avant.
        const voulue = (x: Item) => Math.max(x.t1 - x.t0, x.vieille ? segLength(x.vieille) : 0);
        const neufDefaut =
          ici.some((x) => voulue(x) > x.t1 - x.t0 + EPS) ||
          ici.some((x) => {
            const jeu = Math.min(x.t0 - s, e - x.t1);
            return jeu < MINI - EPS && jeu < (x.vieille ? jusquAuCote(x.vieille, mursAvant) : 0) - EPS;
          }) ||
          ici.some((x, i) =>
            ici.slice(i + 1).some((y) => {
              const jeu = Math.max(y.t0 - x.t1, x.t0 - y.t1);
              return jeu < MINI - EPS && !etagees(x.o, y.o) && jeu < entreElles(x.vieille, y.vieille) - EPS;
            }),
          );
        if (!neufDefaut) continue;
        // Une imposte suit la porte qu'elle coiffe : la ligne ne se range que d'un rang.
        if (ici.some((x, i) => ici.slice(i + 1).some((y) => etagees(x.o, y.o) && x.t0 < y.t1 && y.t0 < x.t1))) continue;
        // L'ordre d'avant : rabattues sur le même bout, deux fenêtres pouvaient s'être croisées.
        const rang = (x: Item, y: Item) => {
          if (!x.vieille || !y.vieille || entreElles(x.vieille, y.vieille) === Infinity) return x.t0 + x.t1 - y.t0 - y.t1;
          const sens = Math.sign((x.vieille.b.x - x.vieille.a.x) * u.x + (x.vieille.b.z - x.vieille.a.z) * u.z) || 1;
          const a = axeDe(x.vieille).t;
          return sens * (segLength(x.vieille) - a(y.vieille.a) - a(y.vieille.b));
        };
        ici.sort(rang);
        const place = e - s;
        let larges = ici.map(voulue);
        const somme = () => larges.reduce((p, l) => p + l, 0);
        let [trumeau, tableau] = [TRUMEAU, TABLEAU];
        if (somme() + (ici.length - 1) * trumeau + 2 * tableau > place) {
          const jeu = (place - somme()) / (ici.length + 1);
          if (jeu < SERRE - 1e-9) {
            const tient = largeursQuiTiennent(
              ici.map((x, i) => ({
                l: larges[i],
                mini: Math.min(larges[i], estRond(x.o) ? larges[i] : largeurMin({ type: x.o.type, largeur: x.o.modele ? ficheDe(x.o.modele).largeur : larges[i] })),
                reglee: !!x.o.regles?.includes('largeur'),
              })),
              place - (ici.length + 1) * SERRE,
            );
            if (!tient) {
              impossible = true;
              continue;
            }
            larges = tient;
          }
          [trumeau, tableau] = [Math.max(SERRE, jeu), Math.max(SERRE, jeu)];
        }
        // Chacune au plus près d'où elle est : on pousse vers la droite, puis ce qui dépasse vers la gauche.
        const debuts = ici.map((x, i) => (x.t0 + x.t1) / 2 - larges[i] / 2);
        // Plus près de l'angle que ce qu'on aime, et sans gêne : elle y reste.
        const auBord = (bord: number) => (bord >= MINI - EPS ? Math.min(tableau, bord) : tableau);
        const [g, d] = [auBord(debuts[0] - s), auBord(e - debuts[ici.length - 1] - larges[ici.length - 1])];
        for (let i = 0; i < ici.length; i++) debuts[i] = Math.max(debuts[i], i === 0 ? s + g : debuts[i - 1] + larges[i - 1] + trumeau);
        for (let i = ici.length - 1; i >= 0; i--) debuts[i] = Math.min(debuts[i], (i === ici.length - 1 ? e - d : debuts[i + 1] - trumeau) - larges[i]);
        ici.forEach((x, i) => {
          const l = larges[i];
          if (Math.abs(debuts[i] - x.t0) < 1e-6 && Math.abs(l - (x.t1 - x.t0)) < 1e-6) return;
          const sens = t(x.o.b) >= t(x.o.a) ? 1 : -1;
          const cote = (x.o.a.z - mur.a.z) * u.x - (x.o.a.x - mur.a.x) * u.z;
          const en = (k: number): Pt => ({ x: mur.a.x + u.x * k - u.z * cote, z: mur.a.z + u.z * k + u.x * cote });
          const [p, q] = [en(debuts[i]), en(debuts[i] + l)];
          pas.set(x.o.id, Math.abs(debuts[i] + l / 2 - (x.t0 + x.t1) / 2));
          neuves.set(x.o.id, { ...x.o, a: sens > 0 ? p : q, b: sens > 0 ? q : p });
        });
      }
    }
  }
  const openings = neuves.size > 0 ? ouvertures.map((o) => neuves.get(o.id) ?? o) : ouvertures;
  // Réduite ici, ou par le report sur son mur devenu plus court qu'elle : la personne doit le savoir.
  for (const o of openings) {
    const v = vieilles.get(o.id);
    if (v && segLength(o) < segLength(v) - 5e-3) reduites.add(o.id);
  }
  const seVoit = Math.max(0, ...pas.values()) > 0.1;
  return {
    openings,
    glissees: openings.filter((o) => seVoit && (pas.get(o.id) ?? 0) > 0.01 && !reduites.has(o.id)),
    reduites: openings.filter((o) => reduites.has(o.id)),
    impossible,
  };
}
