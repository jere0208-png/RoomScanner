/**
 * UN LOGEMENT ENTIER, FILMÉ MUR PAR MUR — combien de retours inventés PAR
 * LOGEMENT, et non par piège : un lecteur qui se trompe une fois sur vingt sur
 * une armoire se trompe à chaque logement s'il y en a vingt.
 *
 * Les cinq pièces de `logement`, chacune de ses faces meublée au hasard, filmée
 * par la caméra de `camera.ts`, puis lue et posée PAR LE VRAI CODE
 * (`lireLesMurs`, `poserLesRetours`).
 *
 * CE QU'IL NE DIT PAS : chaque mur est filmé seul, aucun meuble d'en face ne le
 * cache ; les portes sont fermées et au nu du mur ; la fréquence des meubles
 * est une estimation, pas un comptage ; et l'on ne sait pas quelle part d'entre
 * eux RoomPlan déclare. D'où `declares`, à donner aux deux bouts, 0 et 1.
 */
import type { DevantDeMur } from 'react-native-room-scan';
import { detectRooms, souderLesMurs, toSegment, type WallSeg } from '../../src/geometry/floorplan';
import { dunTrait } from '../../src/geometry/parEtapes';
import { lireLesMurs } from '../../src/geometry/retours';
import { poserLesRetours } from '../../src/geometry/retoursPoses';
import { logement } from './logements';
import type { hasard } from './scenesDuScan';
import { filmerLeMur, plier, tirerMur, type Piege, type ReglagesDuMur, type Retour, type SceneDeMur } from './scenesDesMurs';

type Hasard = ReturnType<typeof hasard>;

/** Ce qu'on trouve contre un mur ordinaire ; le reste est nu. */
export const COURANT: [Piege, number][] = [
  ['armoire', 0.12], ['radiateur', 0.12], ['porteOuverte', 0.08], ['bibliotheque', 0.06], ['ecran', 0.06], ['meublesHauts', 0.05],
  ['placardToit', 0.04], ['murBossu', 0.04], ['plinthe', 0.04], ['corniche', 0.03], ['conduit', 0.03], ['colonneToit', 0.02], ['grosConduit', 0.01],
];
/** Ce que RoomPlan sait déclarer comme un meuble. */
const MEUBLES: Piege[] = ['armoire', 'bibliotheque', 'meublesHauts', 'placardToit', 'colonneToit', 'colonneEtroite', 'meubleMince'];

export interface MurFilme {
  devant: DevantDeMur;
  famille: Retour | Piege;
  vrai?: SceneDeMur['vrai'];
}
export interface LogementFilme { segments: WallSeg[]; murs: MurFilme[] }
export interface OptionsDuLogement {
  /** Une chose de plus, sur un mur tiré au hasard : un piège, ou un vrai retour. */
  enPlus?: Piege | Retour;
  /** La part des meubles que RoomPlan a déclarés, 0 à 1. */
  declares?: number;
  reglages?: ReglagesDuMur;
}

/** La place que prend l'objet le long du mur. */
const emprises = (s: SceneDeMur): [number, number][] => [
  ...s.boites.map((b) => b.u), ...s.tissus.map((t) => t.u), ...s.tuyaux.map((t): [number, number] => [t.u - t.r, t.u + t.r]), ...(s.creux ? [s.creux.u] : []),
];

export function filmerLeLogement(h: Hasard, { enPlus, declares = 0, reglages = {} }: OptionsDuLogement = {}): LogementFilme {
  const { surfaces, pieces } = logement(h, 'rien');
  const H = h.entre(2.4, 2.75);
  const baies = surfaces.filter((s) => s.type !== 'wall');
  const faces = surfaces.filter((s) => s.type === 'wall').map((m) => {
    const t = m.transform!;
    const [ux, uz] = [t[0], t[2]];
    const sur = baies.flatMap((o) => {
      const [dx, dz] = [o.transform![12] - t[12], o.transform![14] - t[14]];
      if (Math.abs(dz * ux - dx * uz) > 0.3 || Math.abs(ux) < 0.7) return [];
      const u = dx * ux + dz * uz + m.length / 2;
      if (u < 0 || u > m.length) return [];
      const bas = o.transform![13] - o.height / 2 + 1.25;
      return [{ fenetre: o.type === 'window', u: [u - o.length / 2, u + o.length / 2] as [number, number], v: [bas, bas + o.height] as [number, number] }];
    });
    // Jusqu'où l'on peut reculer : la pièce, moins l'épaisseur de celui qui filme.
    const c = pieces[Number(m.id.slice(7, 8))];
    const fond = Math.max(...c.map(([x, z]) => (x - t[12]) * -uz + (z - t[14]) * ux));
    return { m, sur, recul: [Math.min(1.4, 0.45 * fond), Math.min(2.4, fond - 0.3)] as [number, number] };
  });

  /** L'objet tient-il sur ce mur, sans cacher une baie ? On le retire douze fois au plus. */
  const poser = (famille: Retour | Piege, f: (typeof faces)[number]): SceneDeMur | null => {
    const taille = { L: f.m.length, H };
    const marge = famille === 'rideauLoin' ? 0.35 : 0.05;
    for (let k = 0; k < 12; k++) {
      const s = tirerMur(famille, h, taille);
      // Une plinthe ou une corniche court d'un bout à l'autre : elle s'arrête aux baies sans rien cacher.
      if (famille === 'plinthe' || famille === 'corniche') return f.sur.length ? null : s;
      const tient = emprises(s).every(([a, b]) => a > -1e-6 && b < taille.L + 1e-6 && a < b && f.sur.every(({ u }) => b < u[0] - marge || a > u[1] + marge));
      if (tient) return s;
    }
    return null;
  };

  const scenes = faces.map((f) => {
    let tirage = h.nu();
    const famille = COURANT.find(([, p]) => (tirage -= p) < 0)?.[0] ?? 'murNu';
    return poser(famille, f) ?? tirerMur('murNu', h, { L: f.m.length, H });
  });
  if (enPlus) {
    // Le premier mur qui convient, dans un ordre tiré au hasard.
    const ordre = faces.map((f, i) => ({ f, i, k: h.nu() })).filter(({ f }) => f.m.length > 1.2).sort((a, b) => a.k - b.k);
    for (const { f, i } of ordre) {
      const s = poser(enPlus, f);
      if (!s) continue;
      scenes[i] = s;
      break;
    }
  }

  const murs = faces.map((f, i): MurFilme => {
    const s = scenes[i];
    const fenetre = f.sur.find((b) => b.fenetre);
    if (fenetre) {
      [s.vitre, s.vitreEntre] = [fenetre.u, fenetre.v];
      // Deux fenêtres sur trois ont un rideau, ouvert plus souvent que fermé.
      const [a, b] = fenetre.u;
      const [tirage, w, v] = [h.nu(), h.entre(0.08, 0.15), [0.03, H - h.entre(0.02, 0.2)] as [number, number]];
      const large = h.entre(0.2, 0.4);
      const tissu = (u0: number, u1: number, pli: number, onde: number) =>
        s.tissus.push({ u: [Math.max(0.02, u0), Math.min(s.L - 0.02, u1)], v, w, pli, onde });
      if (tirage < 0.25) tissu(a - 0.15, b + 0.15, h.entre(0.015, 0.035), h.entre(35, 60));
      else if (tirage < 0.65) for (const u0 of [a - large, b]) tissu(u0, u0 + large, h.entre(0.03, 0.05), h.entre(60, 110));
    }
    const images = Math.max(8, 2 * Math.round(3.9 * s.L));
    const mm = ([a, b]: [number, number]) => [Math.round((a - s.cadre.d0) * 1000), Math.round((b - s.cadre.d0) * 1000)];
    const declare = MEUBLES.includes(s.famille as Piege) && h.nu() < declares;
    const t = f.m.transform!;
    return {
      famille: s.famille,
      ...(s.vrai ? { vrai: s.vrai } : {}),
      devant: {
        id: f.m.id, longueur: s.L + s.cadre.d1 - s.cadre.d0, hauteur: H, cote: 1,
        cases: plier(filmerLeMur(s, h, { images, recul: f.recul, ...reglages })),
        baies: f.sur.map((b) => mm(b.u)),
        meubles: declare ? [mm([Math.min(...s.boites.map((b) => b.u[0])), Math.max(...s.boites.map((b) => b.u[1]))])] : [],
        place: [t[12], t[14], t[0], t[2]],
      },
    };
  });
  return { segments: surfaces.map((s) => toSegment(s)), murs };
}

export interface Jugement {
  /** Retours inventés, et devant quoi. */
  faux: number;
  fauxPar: Record<string, number>;
  /** Le vrai retour du logement : trouvé, à trois centimètres près. */
  juste: boolean;
  /** Ce que le plan en prendrait si l'interrupteur était allumé, vrais et faux. */
  poses: number;
  doutes: number;
}

const piecesDesMurs = (w: WallSeg[]) => detectRooms(souderLesMurs(w)).map((p) => p.area);

export function jugerLeLogement({ segments, murs }: LogementFilme): Jugement {
  const lus = dunTrait(lireLesMurs(murs.map((m) => m.devant)));
  const out: Jugement = { faux: 0, fauxPar: {}, juste: false, poses: poserLesRetours(segments, lus, piecesDesMurs).poses, doutes: 0 };
  lus.forEach((lu, i) => {
    const { vrai, famille } = murs[i];
    out.doutes += lu.doutes.length;
    for (const r of lu.retours) {
      const pres = vrai && Math.min(r.a, vrai.a) - Math.max(r.de, vrai.de) > 0.5 * (vrai.a - vrai.de);
      if (pres) {
        out.juste ||= Math.abs(r.avance - vrai.avance) < 0.03;
        continue;
      }
      out.faux++;
      out.fauxPar[famille] = (out.fauxPar[famille] ?? 0) + 1;
    }
  });
  return out;
}

/** `n` logements : les faux par logement, et combien en ont au moins un. */
export function mesurerLesLogements(h: Hasard, n: number, options: OptionsDuLogement = {}) {
  const t = { logements: n, faux: 0, avecFaux: 0, justes: 0, poses: 0, doutes: 0, fauxPar: {} as Record<string, number> };
  for (let i = 0; i < n; i++) {
    const j = jugerLeLogement(filmerLeLogement(h, options));
    t.faux += j.faux;
    t.avecFaux += j.faux > 0 ? 1 : 0;
    t.justes += j.juste ? 1 : 0;
    t.poses += j.poses;
    t.doutes += j.doutes;
    for (const [k, v] of Object.entries(j.fauxPar)) t.fauxPar[k] = (t.fauxPar[k] ?? 0) + v;
  }
  return { ...t, parLogement: t.faux / n };
}
