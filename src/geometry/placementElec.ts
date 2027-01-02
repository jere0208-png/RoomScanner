/**
 * OÙ VONT LES PRISES — l'électricien qui entre dans la pièce.
 *
 * Demande du patron (31/12/2026) : « Le système de normes pour le placement
 * automatique des éléments élec doit aussi être intelligent […] en comprenant
 * la pièce et en les disposant bien, de manière fonctionnelle et adaptée, pas
 * que de simples prises en crédence ; si on doit en mettre plusieurs,
 * privilégier des doubles ou triples. »
 *
 * Avant, on cherchait des places libres et l'on y semait des prises simples
 * jusqu'au compte. Ici, dans l'ordre :
 *   1. COMPRENDRE : le lit et ses côtés, la télévision, le canapé, le bureau, la
 *      vasque, le plan de travail coupé par l'évier et les feux (`faitsDePiece`).
 *   2. DIRE LES BESOINS : chacun demande des socles, une RJ45, à un endroit et à
 *      une hauteur. Plusieurs besoins au même endroit font UNE plaque.
 *   3. COMPOSER : chaque besoin a plusieurs places possibles ; on essaie les
 *      combinaisons.
 *   4. JUGER : une note à critères nommés. Ce qui est interdit (volume d'eau,
 *      feux, évier, baie, meuble devant) n'est jamais une possibilité.
 *   5. COMPLÉTER : le compte exigé, s'il en manque encore ; rien n'est retiré.
 *
 * Fonction pure, sans hasard : la même pièce rend la même pose.
 */
import { FIXTURES, rjOf, socketsOf, type Fixture, type FixtureKind } from './electrical';
import {
  centreDe,
  contreLeMur,
  derriereUnePorte,
  dessusDe,
  devantLeMur,
  empriseAuMur,
  litContreSonMur,
  murEnFace,
  roleDuMeuble,
  surLeMur,
  type MeublePose,
  type MurLu,
  type RoleDeMeuble,
} from './faitsDePiece';
import type { Pt, WallSeg } from './floorplan';
import { socleFaceAuPlan, type RoomRequirement, type RoomUse, type Worktop } from './nfc15100';
import type { Battant } from './passage';
import * as R from './reperesPlacement';

/** Les places d'un mur, comme `placesLibres` les rend : où peut tomber l'axe d'une prise simple. */
export interface PlacesDuMur {
  wall: WallSeg;
  libres: [number, number][];
}

export interface PieceAEquiper {
  use: RoomUse;
  cuisine: boolean;
  exiges: RoomRequirement;
  /** Un garage, un atelier : on y travaille debout. */
  garage?: boolean;
  murs: MurLu[];
  ouvertures: WallSeg[];
  battants: Battant[];
  objets: MeublePose[];
  sol: number;
  /** Les plans de travail de chaque mur, en abscisse depuis `a`. */
  plans: Map<string, Worktop[]>;
  /** Ce qui est posé dans la pièce, puis tout ce qui tient aux mêmes murs. */
  deja: Fixture[];
  auxMurs: Omit<Fixture, 'id'>[];
  /** La commande de l'entrée, posée ou à poser. */
  commande: { wallId: string; along: number } | null;
  /** Où l'axe d'une prise peut tomber à cette hauteur, sans compter les appareils. `sauf` : meubles qu'on ignore. */
  places(hauteur: number, sauf: ReadonlySet<unknown>): PlacesDuMur[];
  permis(kind: FixtureKind, wall: WallSeg, along: number, side: 1 | -1, hauteur: number): boolean;
}

/** Des plaques côte à côte à un endroit : une par sous-liste. */
interface Bloc {
  m: MurLu;
  t: number;
  h: number;
  plaques: FixtureKind[][];
  /** À quoi il sert, en un mot : écrit au plan à côté de la plaque. */
  pour?: string;
  /** Les meubles que ce besoin accepte devant lui (la table de nuit, le meuble TV). */
  sauf: ReadonlySet<unknown>;
}

interface Option {
  blocs: Bloc[];
  /** À quel point cette place sert le besoin, de 0 à 1. */
  q: number;
  mot: string;
  /** Le mot quand une partie de ce besoin était déjà servie. */
  motReste?: string;
}

interface Besoin {
  pour: string;
  poids: number;
  options: Option[];
}

/** Les critères de la note, de 0 à 1 (le regroupement peut passer dessous) ; ils se lisent dans les épreuves et au banc. */
export interface NoteDePose {
  minima: number;
  fonction: number;
  acces: number;
  regroupement: number;
  gaine: number;
  total: number;
}

export type AppareilPose = Pick<Fixture, 'kind' | 'wallId' | 'along' | 'height' | 'side'> & {
  /** Même numéro : même plaque. */
  plaque: number;
  /** À quoi il sert, en un mot. */
  pour?: string;
};

export interface Pose {
  appareils: AppareilPose[];
  /** Pourquoi, en mots de chantier : un par besoin servi. */
  mots: string[];
  note: NoteDePose;
  /** Les socles exigés qui n'ont trouvé aucune place. */
  manque: number;
}

const RIEN: ReadonlySet<unknown> = new Set();
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
const milieu = (o: WallSeg): Pt => ({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 });
const arrondi = (v: number) => Math.round(v * 1000) / 1000;
const somme = (l: number[]) => l.reduce((s, x) => s + x, 0);
/** Le jour entre deux plaques voisines. */
const JOINT = 0.01;

const largeurPlaque = (p: FixtureKind[]) => somme(p.map((k) => FIXTURES[k].w));
const largeur = (b: Pick<Bloc, 'plaques'>) => somme(b.plaques.map(largeurPlaque)) + JOINT * (b.plaques.length - 1);
const soclesDe = (b: Pick<Bloc, 'plaques'>) => somme(b.plaques.flat().map(socketsOf));
const rjDe = (b: Pick<Bloc, 'plaques'>) => somme(b.plaques.flat().map(rjOf));
const bloc = (m: MurLu, t: number, h: number, plaques: FixtureKind[][], sauf = RIEN): Bloc => ({ m, t, h, plaques, sauf });

/** Chaque appareil du bloc, à son axe. */
function appareilsDe(b: Bloc, premier = 0): AppareilPose[] {
  const out: AppareilPose[] = [];
  let x = b.t - largeur(b) / 2;
  b.plaques.forEach((p, i) => {
    for (const kind of p) {
      const w = FIXTURES[kind].w;
      out.push({ kind, wallId: b.m.wall.id, along: arrondi(x + w / 2), height: arrondi(b.h), side: b.m.side, plaque: premier + i, ...(b.pour ? { pour: b.pour } : {}) });
      x += w;
    }
    x += JOINT;
  });
  return out;
}

/*
  LES SOCLES, PAS LES PRISES SIMPLES — revue « Mehdi » : un séjour à 12 socles
  sur 12 (en doubles et triples) recevait 4 prises de plus. On compte comme le
  contrôle (`socketsOf`), sans les prises d'appareil (hotte, réfrigérateur).
*/
const portePrises = (f: Fixture) => !f.usage && socketsOf(f.kind) > 0;

/** La pièce, et ce qu'on peut lui demander. */
class Atelier {
  private memo = new Map<string, PlacesDuMur[]>();
  private readonly murDe: Map<string, MurLu>;
  /** Le milieu de la porte qu'on prend le plus : la plus large. */
  readonly entree: Pt | null;

  constructor(readonly p: PieceAEquiper) {
    this.murDe = new Map(p.murs.map((m) => [m.wall.id, m]));
    const portes = p.ouvertures.filter((o) => (o.type === 'door' && !o.placard && !o.garage) || o.type === 'opening');
    const l = (o: WallSeg) => dist(o.a, o.b);
    this.entree = portes.length > 0 ? milieu(portes.reduce((x, y) => (l(y) > l(x) + 1e-6 ? y : x))) : null;
  }

  mur(id: string): MurLu | undefined {
    return this.murDe.get(id);
  }

  de(role: RoleDeMeuble): MeublePose[] {
    return this.p.objets.filter((o) => roleDuMeuble(o, this.p.use, this.p.sol) === role);
  }

  /** Les meubles légers qu'on tire d'une main, et ceux de cette liste : ils ne cachent rien. */
  legers(...autres: MeublePose[]): Set<unknown> {
    return new Set<unknown>([
      ...this.p.objets.filter((o) => /^(chair|lampe|tapis|plante|cadre|rideau|pouf|miroir|horloge)$/.test(o.category ?? '') || o.modele === 'boutCanape'),
      ...autres,
    ]);
  }

  /** Les intervalles où peut tomber l'AXE d'un ensemble large de `w`. */
  axes(m: MurLu, h: number, w: number, sauf = RIEN): [number, number][] {
    if (m.wall.height < h + 0.1) return [];
    let places: PlacesDuMur[] | undefined;
    if (sauf.size > 0) places = this.p.places(h, sauf);
    else {
      const cle = h.toFixed(3);
      places = this.memo.get(cle);
      if (!places) this.memo.set(cle, (places = this.p.places(h, RIEN)));
    }
    const demi = Math.max(0, (w - FIXTURES.prise.w) / 2);
    return (places.find((x) => x.wall.id === m.wall.id)?.libres ?? [])
      .map(([a, b]): [number, number] => [a + demi, b - demi])
      .filter(([a, b]) => b >= a);
  }

  /** Rien d'interdit ni d'impossible : la place, le voisin, l'eau, les feux. */
  tient(b: Bloc, autres: Bloc[] = []): boolean {
    const w = largeur(b);
    // Le moins cher d'abord : les combinaisons repassent mille fois par ici.
    if (autres.some((o) => o.m.wall.id === b.m.wall.id && Math.abs(o.h - b.h) <= 0.2 && Math.abs(o.t - b.t) < (largeur(o) + w) / 2 + 0.05)) return false;
    for (const f of this.p.auxMurs) {
      if (f.wallId !== b.m.wall.id || Math.abs(f.height - b.h) > 0.2) continue;
      // Dos à dos dans une cloison, deux boîtes se touchent : on se décale.
      const jeu = f.side === b.m.side ? (w + FIXTURES[f.kind].w) / 2 + 0.05 : 0.12;
      if (Math.abs(f.along - b.t) < jeu) return false;
    }
    const plans = this.p.plans.get(b.m.wall.id) ?? [];
    // En plinthe au droit d'un meuble de cuisine : le contrôle la dit « trop bas », et l'on ne s'y branche pas.
    if (b.h < 0.8 && plans.some((q) => b.t > q.from - w / 2 - 0.06 && b.t < q.to + w / 2 + 0.06)) return false;
    if (!this.axes(b.m, b.h, w, b.sauf).some(([x, y]) => b.t >= x - 1e-6 && b.t <= y + 1e-6)) return false;
    return appareilsDe(b).every((a) => {
      if (!this.p.permis(a.kind, b.m.wall, a.along, b.m.side, b.h)) return false;
      const demi = FIXTURES[a.kind].w / 2;
      return (
        socketsOf(a.kind) === 0 ||
        [-demi, demi].every((d) => !['cuisson', 'evier'].includes(socleFaceAuPlan(a.along + d, b.h, plans) ?? ''))
      );
    });
  }

  /** La place la plus proche de celle qu'on voudrait, à `course` près ; null si rien n'y tient. */
  autour(b: Bloc, course: number, sens: 0 | 1 | -1 = 0, bien: (b: Bloc) => boolean = () => true): Bloc | null {
    for (let e = 0; e <= course + 1e-6; e += 0.05) {
      for (const s of sens ? [sens] : e > 0 ? [1, -1] : [1]) {
        const essai = { ...b, t: b.t + s * e };
        if (this.tient(essai) && bien(essai)) return essai;
      }
    }
    return null;
  }

  au(b: { m: MurLu; t: number }, d = 0.05): Pt {
    return devantLeMur(b.m, b.t, d);
  }

  /** Derrière la porte ouverte : on s'y branche mal. */
  cache(b: { m: MurLu; t: number }): boolean {
    return derriereUnePorte(this.p.battants, this.au(b, 0.1));
  }

  /** Ce besoin est déjà servi : un socle posé à une main de là. */
  servi(b: Bloc, jeu = 0.6): boolean {
    return this.p.deja.some(
      (f) => portePrises(f) && f.wallId === b.m.wall.id && Math.abs(f.along - b.t) <= jeu && Math.abs(f.height - b.h) <= 0.5,
    );
  }

  /** Où sont les socles de la pièce, déjà posés. */
  prises(): Pt[] {
    return this.p.deja.filter(portePrises).flatMap((f) => {
      const m = this.murDe.get(f.wallId);
      return m ? [this.au({ m, t: f.along })] : [];
    });
  }

  /** Sous une fenêtre : la place du radiateur et des rideaux. On n'y met que ce qu'un meuble y appelle. */
  sousFenetre(b: { m: MurLu; t: number }): boolean {
    return this.p.ouvertures.some((o) => {
      const [x, y] = [surLeMur(b.m, o.a), surLeMur(b.m, o.b)];
      return o.type === 'window' && Math.abs(x.d) < 0.25 && Math.abs(y.d) < 0.25 && b.t > Math.min(x.t, y.t) - 0.05 && b.t < Math.max(x.t, y.t) + 0.05;
    });
  }

  /** Ce mur est percé : d'une fenêtre, ou d'un passage. */
  perce(m: MurLu, fenetre: boolean): boolean {
    return this.p.ouvertures.some((o) => {
      const [a, b] = [surLeMur(m, o.a), surLeMur(m, o.b)];
      return (o.type === 'window') === fenetre && Math.abs(a.d) < 0.25 && Math.abs(b.d) < 0.25 && Math.max(a.t, b.t) > 0 && Math.min(a.t, b.t) < m.len;
    });
  }
}

const unBesoin = (pour: string, poids: number, options: Option[]): Besoin[] => (options.length > 0 ? [{ pour, poids, options }] : []);

// --------------------------------------------------------- la chambre

interface CoteDuLit {
  m: MurLu;
  t: number;
  h: number;
}

/** Les côtés du lit où l'on peut poser, celui de la porte en premier. */
function cotesDuLit(a: Atelier): { cotes: CoteDuLit[]; double: boolean; sauf: Set<unknown> }[] {
  const { p } = a;
  const chevets = a.de('chevet');
  const sauf = a.legers(...chevets);
  return a.de('lit').flatMap((o) => {
    const lit = litContreSonMur(o, p.murs);
    if (!lit) return [];
    const siens = chevets.filter((x) => contreLeMur(x, lit.mur));
    // Au-dessus de la table de nuit, et la même hauteur des deux côtés.
    const h = Math.max(R.H_CHEVET, ...siens.map((x) => Math.min(0.85, dessusDe(x, p.sol) + 0.1)));
    const cotes = ([[lit.t0, -1], [lit.t1, 1]] as const).flatMap(([bord, sens]): CoteDuLit[] => {
      const chevet = siens.map((x) => empriseAuMur(x, lit.mur).t).find((t) => (t - bord) * sens > 0 && (t - bord) * sens < 0.7);
      const b = a.autour(bloc(lit.mur, chevet ?? bord + sens * R.RECUL_LIT, h, [['prise2']], sauf), 0.25);
      return b && (b.t - bord) * sens > 0 ? [{ m: b.m, t: b.t, h }] : [];
    });
    const porte = a.entree;
    if (porte) cotes.sort((x, y) => dist(a.au(x), porte) - dist(a.au(y), porte));
    return [{ cotes, double: lit.double, sauf }];
  });
}

function besoinLits(a: Atelier): Besoin[] {
  return cotesDuLit(a).flatMap(({ cotes, double, sauf }) => {
    const pris = double ? cotes : cotes.slice(0, 1);
    return pris.length === 0
      ? []
      : unBesoin('Lit', 10, [
          {
            blocs: pris.map((c) => bloc(c.m, c.t, c.h, [['prise2']], sauf)),
            q: 1,
            mot: pris.length === 2 ? 'une double de chaque côté du lit' : 'une double à la tête du lit',
            motReste: 'une double de l’autre côté du lit',
          },
        ]);
  });
}

/**
 * CHAMBRE SANS LIT : où le mettra-t-on ? Dos à un mur plein, sans porte, en
 * voyant la porte. Deux prises écartées pour un lit de 160 servent aussi un
 * 140 ; en plinthe, elles restent bonnes si le lit va ailleurs.
 */
function besoinLitProbable(a: Atelier): Besoin[] {
  const demi = 0.8 + R.RECUL_LIT;
  const options = a.p.murs.flatMap((m): Option[] =>
    a.perce(m, false)
      ? []
      : a.axes(m, R.H_PLINTHE, 2 * demi + 0.15).flatMap(([x0, x1]) => {
          const t = (x0 + x1) / 2;
          const face = murEnFace(devantLeMur(m, t, 0.05), m.n, a.p.murs);
          const blocs = [t - demi, t + demi].map((x) => bloc(m, x, R.H_PLINTHE, [['prise2']]));
          if ((face && face.d < 2.6) || !blocs.every((b) => a.tient(b))) return [];
          const q = 0.9 - (a.perce(m, true) ? 0.25 : 0) - (blocs.some((b) => a.cache(b)) ? 0.2 : 0) + (face && a.perce(face.m, false) ? 0.05 : 0);
          return [{ blocs, q, mot: 'une double de chaque côté du futur lit' }];
        }),
  );
  return unBesoin('Lit', 10, options);
}

// ------------------------------------------------- télévision et salon

/**
 * UNE PRISE PAR APPAREIL QU'ON BRANCHE LÀ, pas le compte de la pièce : l'écran, la
 * box, et une pour la console ou la barre de son. L'écran accroché a la sienne
 * derrière lui, seule. USAGE : la norme en veut deux près des RJ45 (guide EDF).
 *
 * La télévision passe par les deux RJ45 du séjour. Le coaxial est une option du
 * client (guides Hager et Schneider 2024) : on ne la choisit pas pour lui.
 */
function plaquesTele(p: PieceAEquiper, rj: number): FixtureKind[][] {
  if (rj === 0) return [['prise3']];
  if (p.use !== 'sejour') return rj > 1 ? [['prise3'], ['rj2']] : [['rjPrise2']];
  return [['prise3'], [rj > 1 ? 'rj2' : 'rj45']];
}

function motTele(plaques: FixtureKind[][], lieu: string): string {
  const k = plaques.flat();
  if (!k.some((x) => socketsOf(x) > 0)) return `${k.includes('rj2') ? 'deux RJ45' : 'une RJ45'} ${lieu}`;
  if (k.includes('rj2') || k.includes('rj45')) return `une triple, ${k.includes('rj2') ? 'deux RJ45' : 'une RJ45'} ${lieu}`;
  return k.includes('rjPrise2') ? `RJ45 et double ${lieu}` : `une triple ${lieu}`;
}

/** L'écran est là, ou son meuble : la place ne se devine pas. */
function teleVue(a: Atelier, plaques: FixtureKind[][]): Option[] {
  const { p } = a;
  const ecrans = a.de('tv');
  const pieds = a.de('meubleTv');
  // Derrière le meuble de la télé : c'est là que passent les fils, et ce meuble se tire.
  const sauf = a.legers(...ecrans, ...pieds);
  return (ecrans.length > 0 ? ecrans : pieds).flatMap((o) =>
    p.murs.flatMap((m): Option[] => {
      const e = empriseAuMur(o, m);
      // Vu par la tranche, ce n'est pas le mur où il est.
      if (!contreLeMur(o, m, 0.4) || e.t1 - e.t0 < e.prof) return [];
      const bas = o.transform[13] - o.height / 2 - p.sol;
      const pied = pieds.find((q) => contreLeMur(q, m, 0.4) && Math.abs(empriseAuMur(q, m).t - e.t) < 0.8);
      const accroche = ecrans.includes(o) && bas > (pied ? dessusDe(pied, p.sol) + 0.15 : 0.75);
      const hEcran = Math.min(R.H_ECRAN.max, Math.max(R.H_ECRAN.min, o.transform[13] - p.sol));
      const b = a.autour(bloc(m, e.t, accroche && !pied ? hEcran : R.H_PLINTHE, plaques, sauf), 1.6);
      if (!b) return [];
      // L'écran accroché au-dessus de son meuble : lui seul se branche en haut, le reste en bas.
      const haut = accroche && pied ? a.autour(bloc(m, b.t, hEcran, [['prise']], sauf), 0.2) : null;
      return [
        {
          blocs: haut ? [b, haut] : [b],
          q: 1 - Math.min(0.5, Math.abs(b.t - e.t) * 0.6),
          mot: motTele(plaques, 'à la télévision') + (haut ? ', une simple derrière l’écran' : ''),
        },
      ];
    }),
  );
}

/** Face à ceux qui regardent : le canapé, sinon le lit. */
function teleEnFace(a: Atelier, plaques: FixtureKind[][]): Option[] {
  const { p } = a;
  const role = quiRegarde(a);
  return a.de(role).flatMap((o) =>
    regards(a, o, role).flatMap(({ de, vers, sur }): Option[] => {
      const face = murEnFace(de, vers, p.murs);
      if (!face) return [];
      const w = largeur({ plaques });
      const options = p.murs.flatMap((m) =>
        a.axes(m, R.H_PLINTHE, w).flatMap(([x0, x1]): Option[] => {
          // Le long du pan, tous les dix centimètres, et juste en face.
          const pas = Math.max(1, Math.ceil((x1 - x0) / 0.1));
          const ici = [...Array(pas + 1).keys()].map((k) => x0 + ((x1 - x0) * k) / pas);
          if (m === face.m && face.t > x0 && face.t < x1) ici.push(face.t);
          const notes = ici.flatMap((t) => {
            const b = bloc(m, t, R.H_PLINTHE, plaques);
            const q = a.au(b);
            const loin = dist(q, de);
            const angle = Math.acos(Math.min(1, Math.max(-1, ((q.x - de.x) * vers.x + (q.z - de.z) * vers.z) / (loin || 1))));
            if (angle > Math.PI / 4 || loin < 1.2 || derriereUneTable(a, b) || !a.tient(b)) return [];
            // Devant la fenêtre, l'écran est à contre-jour : juste à côté, s'il y a la place.
            const gene = (a.sousFenetre(b) ? 0.25 : 0) + (a.cache(b) ? 0.3 : 0) + (m === face.m ? 0 : 0.1);
            return [{ b, q: sur - (angle / (Math.PI / 4)) * 0.3 - gene }];
          });
          const mieux = notes.sort((x, y) => y.q - x.q)[0];
          // La meilleure, et une seconde un pas plus loin : la prise de la porte veut parfois la première.
          const autre = mieux && notes.find((x) => Math.abs(x.b.t - mieux.b.t) > 0.7);
          return [mieux, autre].flatMap((x): Option[] => (x ? [{ blocs: [x.b], q: x.q, mot: motTele(plaques, role === 'lit' ? 'face au lit' : 'face au canapé') }] : []));
        }),
      );
      return options.sort((x, y) => y.q - x.q).slice(0, 3);
    }),
  );
}

/** Qui regarde la télévision : au séjour le canapé, ou le lit du studio qui n'en a pas. */
const quiRegarde = (a: Atelier): 'canape' | 'lit' => (a.p.use === 'sejour' && a.de('canape').length > 0 ? 'canape' : 'lit');

/**
 * D'OÙ L'ON REGARDE, ET VERS OÙ. Adossé, un canapé regarde la pièce. Au milieu
 * d'elle, c'est le relevé qui dit son sens ; il se trompe parfois d'un
 * demi-tour : l'autre côté reste possible, moins bien noté.
 */
function regards(a: Atelier, o: MeublePose, role: 'canape' | 'lit'): { de: Pt; vers: Pt; sur: number }[] {
  const dos = a.p.murs.find((m) => {
    const e = empriseAuMur(o, m);
    return role === 'lit' ? litContreSonMur(o, a.p.murs)?.mur === m : contreLeMur(o, m, 0.6) && e.prof <= e.t1 - e.t0 + 0.3;
  });
  const c = centreDe(o);
  if (dos) return [{ de: devantLeMur(dos, empriseAuMur(o, dos).t, 0.05), vers: dos.n, sur: 0.95 }];
  if (role === 'lit') return [];
  const yaw = Math.atan2(o.transform[2], o.transform[0]);
  const vers = { x: -Math.sin(yaw), z: Math.cos(yaw) };
  return [{ de: c, vers, sur: 0.95 }, { de: c, vers: { x: -vers.x, z: -vers.z }, sur: 0.7 }];
}

/**
 * JAMAIS DERRIÈRE UNE TABLE : ses chaises sont devant l'écran, et les fils
 * passent entre les pieds. Un mètre devant le mur, sur la largeur d'un écran.
 */
function derriereUneTable(a: Atelier, b: Bloc): boolean {
  return [...a.de('table'), ...a.de('bureau')].some((o) => {
    const e = empriseAuMur(o, b.m);
    return e.jour < 1 && e.jour + e.prof > 0 && b.t > e.t0 - 0.4 && b.t < e.t1 + 0.4;
  });
}

/** Ce qu'on perd à regarder de côté, ou derrière soi : de 0 en face à 0,3 dans le dos. */
function dosATele(a: Atelier, b: Bloc): number {
  const role = quiRegarde(a);
  const pertes = a.de(role).slice(0, 1).flatMap((o) => regards(a, o, role).slice(0, 1)).map(({ de, vers }) => {
    const q = a.au(b);
    return 0.15 * (1 - ((q.x - de.x) * vers.x + (q.z - de.z) * vers.z) / (dist(q, de) || 1));
  });
  return Math.max(0, ...pertes);
}

/** Rien ne dit où elle ira : un mur plein, pas face au jour, de la place autour. */
function teleProbable(a: Atelier, plaques: FixtureKind[][]): Option[] {
  const lieu = a.p.use === 'sejour' ? 'au mur de la télévision' : 'à la place de la télévision';
  return a.p.murs.flatMap((m) =>
    a.axes(m, R.H_PLINTHE, largeur({ plaques })).flatMap(([x0, x1]): Option[] => {
      const b = bloc(m, (x0 + x1) / 2, R.H_PLINTHE, plaques);
      if (x1 - x0 < 0.9 || !a.tient(b)) return [];
      const q = 0.45 + Math.min(0.2, (x1 - x0) * 0.05) - (derriereUneTable(a, b) ? 0.3 : 0) - dosATele(a, b) - (a.perce(m, true) ? 0.15 : 0) - (a.perce(m, false) ? 0.1 : 0) - (a.cache(b) ? 0.2 : 0);
      return [{ blocs: [b], q, mot: motTele(plaques, lieu) }];
    }),
  );
}

function besoinTele(a: Atelier, rj: number): Besoin[] {
  const poids = a.p.use === 'sejour' ? 10 : 7;
  const plaques = plaquesTele(a.p, rj);
  // On voit la télévision : sa place ne se devine plus ailleurs, même quand le mur est pris.
  if (a.de('tv').length + a.de('meubleTv').length > 0) {
    // L'électricien y a déjà mis des socles : il n'y manque que les RJ45.
    const seules: FixtureKind[][] = [[rj > 1 ? 'rj2' : 'rj45']];
    // Trop étroit pour tout y mettre : la triple d'abord, les RJ45 ailleurs. Un second appui la trouvait.
    const sansRj = rj > 0 ? teleVue(a, [['prise3']]).map((o) => ({ ...o, q: o.q * 0.5 })) : [];
    const servie = teleVue(a, [['prise']]).some((o) => o.blocs.some((b) => a.servi(b, 1.2)));
    return unBesoin('Télévision', poids, servie ? (rj > 0 ? teleVue(a, seules) : []) : [...teleVue(a, plaques), ...sansRj]);
  }
  const enFace = teleEnFace(a, plaques);
  // Un canapé qui a sa place en face ne regarde pas de côté, même pour écarter deux prises.
  return unBesoin('Télévision', poids, a.p.use === 'sejour' && enFace.length > 0 ? enFace : [...enFace, ...teleProbable(a, plaques)]);
}

function besoinCanape(a: Atelier): Besoin[] {
  const sauf = a.legers();
  return a.de('canape').slice(0, 2).flatMap((o) => {
    const large = (m: MurLu) => { const e = empriseAuMur(o, m); return e.t1 - e.t0; };
    const m = a.p.murs.filter((x) => contreLeMur(o, x, 0.45)).sort((x, y) => large(y) - large(x))[0];
    if (!m) return [];
    const e = empriseAuMur(o, m);
    const cotes = [
      a.autour(bloc(m, e.t0 - R.RECUL_CANAPE, R.H_PLINTHE, [['prise']], sauf), 0.4, -1),
      a.autour(bloc(m, e.t1 + R.RECUL_CANAPE, R.H_PLINTHE, [['prise']], sauf), 0.4, 1),
    ].filter((b): b is Bloc => !!b);
    if (cotes.length === 2) return unBesoin('Canapé', 7, [{ blocs: cotes, q: 1, mot: 'une simple de chaque côté du canapé', motReste: 'une simple de l’autre côté du canapé' }]);
    // Un seul bout accessible : la lampe et le téléphone s'y retrouvent.
    const seul = cotes[0] && [{ ...cotes[0], plaques: [['prise2']] as FixtureKind[][] }, cotes[0]].find((b) => a.tient(b));
    return seul ? unBesoin('Canapé', 7, [{ blocs: [seul], q: 0.8, mot: `une ${soclesDe(seul) > 1 ? 'double' : 'simple'} au bout du canapé` }]) : [];
  });
}

/** Une table à manger appelle une prise au mur le plus proche : l'ordinateur, le grille-pain. */
function besoinTable(a: Atelier): Besoin[] {
  const o = a.de('table')[0];
  if (!o) return [];
  const sauf = a.legers(o);
  return unBesoin(
    'Table',
    4,
    a.p.murs.flatMap((m): Option[] => {
      const e = empriseAuMur(o, m);
      if (e.t < 0 || e.t > m.len || e.jour < -0.3 || e.jour > 1.6) return [];
      const b = a.autour(bloc(m, e.t, R.H_PLINTHE, [['prise']], sauf), 0.9);
      return b ? [{ blocs: [b], q: 1 - e.jour * 0.3 - Math.abs(b.t - e.t) * 0.2 - (a.cache(b) ? 0.3 : 0), mot: 'une simple côté table' }] : [];
    }),
  );
}

// ------------------------------------------- bureau, vasque, entretien

function besoinBureau(a: Atelier, rj: number): Besoin[] {
  const { p } = a;
  const plaques: FixtureKind[][] = rj > 0 ? [['prise3', rj > 1 ? 'rj2' : 'rj45']] : [['prise3']];
  const mot = rj > 1 ? 'une triple et deux RJ45 au bureau' : rj > 0 ? 'une triple et la RJ45 au bureau' : 'une triple au bureau';
  const o = a.de('bureau')[0];
  if (o) {
    const sauf = a.legers(o);
    return unBesoin(
      'Bureau',
      9,
      p.murs.flatMap((m): Option[] => {
        const e = empriseAuMur(o, m);
        if (e.t < 0 || e.t > m.len || e.jour < -0.4 || e.jour > 0.9) return [];
        // Contre le mur, au-dessus du plateau ; sinon en plinthe, où descendent les fils.
        const h = e.jour <= 0.35 ? Math.min(1.25, dessusDe(o, p.sol) + R.AU_DESSUS) : R.H_PLINTHE;
        const b = a.autour(bloc(m, e.t, h, plaques, sauf), 0.5) ?? a.autour(bloc(m, e.t, R.H_PLINTHE, plaques, sauf), 0.8);
        return b ? [{ blocs: [b], q: 1 - Math.max(0, e.jour) * 0.4 - Math.abs(b.t - e.t) * 0.3, mot }] : [];
      }),
    );
  }
  if (p.use !== 'bureau') return [];
  // Pièce vide : un bureau se met près du jour, la fenêtre de côté.
  const jours = p.ouvertures.filter((x) => x.type === 'window').map(milieu);
  const options = p.murs.flatMap((m) =>
    a.axes(m, R.H_PLINTHE, largeur({ plaques })).flatMap(([x0, x1]) =>
      [0, 1, 2, 3, 4, 5, 6].flatMap((k): Option[] => {
        const b = bloc(m, x0 + ((x1 - x0) * k) / 6, R.H_PLINTHE, plaques);
        if (!a.tient(b)) return [];
        const d = jours.length > 0 ? Math.min(...jours.map((j) => dist(j, a.au(b)))) : 1.3;
        return [{ blocs: [b], q: 0.8 - Math.abs(d - 1.3) * 0.15 - (a.perce(m, false) ? 0.15 : 0) - (a.cache(b) ? 0.3 : 0), mot }];
      }),
    ),
  );
  return unBesoin('Bureau', 9, options);
}

function besoinVasque(a: Atelier): Besoin[] {
  const options = a.de('vasque').flatMap((o) =>
    a.p.murs.flatMap((m): Option[] => {
      const e = empriseAuMur(o, m);
      if (!contreLeMur(o, m) || e.t1 - e.t0 < e.prof - 0.1) return [];
      return (['prise2', 'prise'] as FixtureKind[]).flatMap((k) =>
        ([[e.t0, -1], [e.t1, 1]] as const).flatMap(([bord, sens]): Option[] => {
          const b = a.autour(bloc(m, bord + sens * (FIXTURES[k].w / 2 + 0.08), R.H_VASQUE, [[k]]), 0.35, sens);
          if (!b) return [];
          const q = (k === 'prise2' ? 1 : 0.7) - Math.max(0, Math.abs(b.t - bord) - 0.25) * 0.5 - (a.cache(b) ? 0.3 : 0);
          return [{ blocs: [b], q, mot: `une ${k === 'prise2' ? 'double' : 'simple'} à côté du miroir` }];
        }),
      );
    }),
  );
  /*
    LA DOUCHE OU LA PORTE PREND LES DEUX CÔTÉS : la prise va sur le mur d'à côté,
    à portée du miroir, plutôt qu'en plinthe à l'autre bout de la pièce.
  */
  const enRetour = a.de('vasque').flatMap((o) => {
    const dos = a.p.murs.filter((m) => contreLeMur(o, m)).sort((x, y) => empriseAuMur(o, x).prof - empriseAuMur(o, y).prof)[0];
    return a.p.murs.flatMap((m): Option[] => {
      const e = empriseAuMur(o, m);
      if (m === dos || e.jour > 0.5 || e.jour < -0.2) return [];
      return (['prise2', 'prise'] as FixtureKind[]).flatMap((k): Option[] => {
        const b = a.autour(bloc(m, e.t, R.H_VASQUE, [[k]]), 0.9);
        if (!b) return [];
        const q = (k === 'prise2' ? 0.8 : 0.55) - Math.abs(b.t - e.t) * 0.3 - (a.cache(b) ? 0.3 : 0);
        return [{ blocs: [b], q, mot: `une ${k === 'prise2' ? 'double' : 'simple'} à portée du miroir` }];
      });
    });
  });
  return unBesoin('Miroir', 10, [...options, ...enRetour]);
}

/** L'ASPIRATEUR : une simple, sous l'interrupteur, là où l'on entre avec. */
function besoinMenage(a: Atelier): Besoin[] {
  const { p } = a;
  const mot = 'une simple près de la porte';
  const m = p.commande ? a.mur(p.commande.wallId) : undefined;
  const sous = m && p.commande ? a.autour(bloc(m, p.commande.along, R.H_PLINTHE, [['prise']]), 0.3) : null;
  if (sous) return unBesoin('Ménage', 5, [{ blocs: [sous], q: 1, mot }]);
  const porte = a.entree;
  if (!porte) return [];
  return unBesoin(
    'Ménage',
    5,
    p.murs.flatMap((mur): Option[] => {
      const { t } = surLeMur(mur, porte);
      const b = a.autour(bloc(mur, Math.min(mur.len, Math.max(0, t)), R.H_PLINTHE, [['prise']]), 1.6);
      const d = b ? dist(a.au(b), porte) : 9;
      return b && d < 2 ? [{ blocs: [b], q: 0.8 - d * 0.2 - (a.cache(b) ? 0.4 : 0), mot }] : [];
    }),
  );
}

/**
 * LE GARAGE : une double à hauteur d'établi, au milieu du plus long mur plein. La
 * norme n'y demande qu'un socle (IZI by EDF, extrait du 31/12/2026) et l'admet
 * jusqu'à 1,30 m ; la double et la hauteur sont l'USAGE, sans source : on y pose
 * un outil et un chargeur, et l'on ne se baisse pas derrière la voiture.
 */
function besoinEtabli(a: Atelier): Besoin[] {
  return unBesoin(
    'Établi',
    8,
    a.p.murs.flatMap((m) =>
      a.axes(m, R.H_ETABLI, FIXTURES.prise2.w).flatMap(([x0, x1]): Option[] => {
        const b = a.autour(bloc(m, (x0 + x1) / 2, R.H_ETABLI, [['prise2']]), (x1 - x0) / 2);
        return b ? [{ blocs: [b], q: 0.5 + Math.min(0.4, (x1 - x0) * 0.08) - (a.perce(m, false) ? 0.15 : 0) - (a.cache(b) ? 0.3 : 0), mot: 'une double à hauteur d’établi' }] : [];
      }),
    ),
  );
}

// ------------------------------------------------------- la crédence

/** Un morceau de plan de travail où l'on peut poser, entre deux obstacles. */
interface SegmentDePlan {
  m: MurLu;
  /** Les bords utiles : le nu de la plaque n'en sort pas. */
  t0: number;
  t1: number;
  /** Entre l'eau et le feu : on y épluche, on y mixe, c'est là qu'on se sert le plus. */
  entre: boolean;
  /**
   * Le plan d'un seul tenant auquel il appartient, d'un mur à l'autre s'il
   * tourne : l'évier et les feux le coupent, un cordon ne passe pas au-dessus.
   */
  tenant: number;
}

/**
 * LE PLAN DE TRAVAIL, COUPÉ PAR L'ÉVIER, LES FEUX, LES COLONNES ET LES FENÊTRES.
 * Le bout d'un meuble contre le mur d'à côté n'en est pas un : on ne branche pas
 * la cafetière au fond de l'angle.
 */
function segmentsDuPlan(a: Atelier, h: number, bouts = false): SegmentDePlan[] {
  const demi = FIXTURES.prise.w / 2;
  type Lu = SegmentDePlan & { coins: Pt[]; arrets: Worktop[] };
  /** Les plans dont la façade longe ce mur, feux et évier compris. */
  const francs = new Map(
    a.p.murs.map((m) => {
      const enBout = a.p.objets
        .map((o) => empriseAuMur(o, m))
        .filter((e) => e.t1 - e.t0 < e.prof - 0.06)
        .map((e) => [Math.max(0, e.t0), e.t1]);
      const plans = (a.p.plans.get(m.wall.id) ?? []).filter(
        (w) => !enBout.some(([t0, t1]) => Math.abs(t0 - w.from) < 0.03 && t1 >= w.to - 0.03 && t1 - w.to < 0.15),
      );
      return [m, plans] as const;
    }),
  );
  const lus = a.p.murs.flatMap((m): Lu[] => {
    const plans = a.p.plans.get(m.wall.id) ?? [];
    const nus = (bouts ? plans : francs.get(m)!)
      .filter((w) => !w.nature)
      .map((w): [number, number] => [w.from, w.to])
      .sort((x, y) => x[0] - y[0]);
    const unis: [number, number][] = [];
    for (const s of nus) {
      const d = unis[unis.length - 1];
      if (d && s[0] <= d[1] + 0.06) d[1] = Math.max(d[1], s[1]);
      else unis.push([...s]);
    }
    const arrets = plans.filter((w) => w.nature);
    const morceaux = arrets.reduce(
      (l, w) =>
        l.flatMap(([x, y]): [number, number][] => {
          const [c, d] = [w.from - R.CREDENCE.jeu, w.to + R.CREDENCE.jeu];
          return d <= x || c >= y ? [[x, y]] : ([[x, c], [d, y]] as [number, number][]).filter(([u, v]) => v > u);
        }),
      unis,
    );
    /*
      L'ANGLE OÙ DEUX PLANS SE REJOIGNENT est profond et déjà pris par le mur d'à
      côté : la plaque se met là où l'on a les mains, pas au fond.
    */
    const enAngle = (t: number) =>
      a.p.murs.some((v) => {
        if (v === m || Math.abs(v.u.x * m.u.x + v.u.z * m.u.z) > 0.5) return false;
        const coin = surLeMur(v, devantLeMur(m, t));
        // Le plan d'à côté commence parfois après la profondeur de celui-ci : c'est le même angle.
        return Math.abs(coin.d) < 0.2 && francs.get(v)!.some((w) => coin.t > w.from - 0.75 && coin.t < w.to + 0.75);
      });
    const [tourneAvant, tourneApres] = [enAngle(0), enAngle(m.len)];
    const debut = tourneAvant ? R.CREDENCE.angle : 0;
    const fin = m.len - (tourneApres ? R.CREDENCE.angle : 0);
    /** Rien ne coupe le plan entre ces deux abscisses. */
    const suivi = (x: number, y: number) => !arrets.some((w) => w.from < y && w.to > x);
    const pres = (t: number) => arrets.find((w) => Math.min(Math.abs(w.from - t), Math.abs(w.to - t)) < R.CREDENCE.jeu + 0.08)?.nature;
    return a.axes(m, h, 0).flatMap(([c, d]) =>
      morceaux
        .map(([x, y]): Lu => {
          const [t0, t1] = [Math.max(x, c - demi, debut), Math.min(y, d + demi, fin)];
          const bords = [pres(t0), pres(t1)];
          const coins = [...(tourneAvant && suivi(0, t0) ? [0] : []), ...(tourneApres && suivi(t1, m.len) ? [m.len] : [])];
          return { m, t0, t1, entre: bords.includes('evier') && bords.includes('cuisson'), tenant: 0, coins: coins.map((t) => devantLeMur(m, t)), arrets };
        })
        .filter((s) => s.t1 - s.t0 >= 2 * demi + 0.02),
    );
  });
  const ensemble = (x: Lu, y: Lu) =>
    x.m === y.m
      ? !x.arrets.some((w) => w.from < Math.max(x.t0, y.t0) && w.to > Math.min(x.t1, y.t1))
      : x.coins.some((c) => y.coins.some((d) => dist(c, d) < 0.3));
  lus.forEach((s, i) => (s.tenant = i));
  for (let i = 0; i < lus.length; i++) {
    for (let j = 0; j < i; j++) {
      if (lus[i].tenant === lus[j].tenant || !ensemble(lus[i], lus[j])) continue;
      const [de, vers] = [lus[i].tenant, lus[j].tenant];
      for (const s of lus) if (s.tenant === de) s.tenant = vers;
    }
  }
  return lus;
}

/** Ce qu'on met au mur pour tant de socles : une quadruple, ce sont deux doubles sous la même plaque. */
const PLAQUE_DE: Record<number, FixtureKind[]> = { 1: ['prise'], 2: ['prise2'], 3: ['prise3'], 4: ['prise2', 'prise2'] };

/** « une triple et une double », « deux doubles ». */
function enPlaques(blocs: Bloc[]): string {
  const n = (k: number) => blocs.filter((b) => soclesDe(b) === k).length;
  const mots = ['', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six'];
  return ([[4, 'quadruple'], [3, 'triple'], [2, 'double'], [1, 'simple']] as [number, string][])
    .filter(([k]) => n(k) > 0)
    .map(([k, nom]) => `${mots[n(k)] ?? n(k)} ${nom}${n(k) > 1 ? 's' : ''}`)
    .join(' et ');
}

/**
 * LA CRÉDENCE : quatre ou cinq socles, en deux plaques le plus souvent, chacune
 * là où l'on travaille. On essaie toutes les répartitions et l'on garde celle
 * que l'électricien ferait : peu de plaques, une de chaque côté de l'eau ou du
 * feu, plus de socles où le plan est long, rien hors de portée d'un cordon.
 */
function credence(a: Atelier, voulus: number, h: number, stricte: boolean): { utile: number; blocs: Bloc[] } {
  type Choix = { s: number; n: number[]; blocs: Bloc[] };
  // Rien que des bouts de meubles (un îlot près du mur) : mieux vaut cela que quatre prises semées ensuite.
  const francs = segmentsDuPlan(a, h);
  const segs = francs.length > 0 ? francs : segmentsDuPlan(a, h, true);
  if (segs.length === 0 || voulus <= 0) return { utile: 0, blocs: [] };
  const longs = segs.map((s) => s.t1 - s.t0);
  const total = somme(longs);
  const dejaLa = a.p.deja.some((f) => Math.abs(f.height - h) < 0.4) ? a.prises() : [];
  const poser = (s: number, n: number[]): Choix[] => {
    const part = longs[s] / n.length;
    const blocs: Bloc[] = [];
    for (let i = 0; i < n.length; i++) {
      const voulu = bloc(segs[s].m, segs[s].t0 + (i + 0.5) * part, h, [PLAQUE_DE[n[i]]]);
      const b = largeur(voulu) <= part + 1e-6 ? a.autour(voulu, (part - largeur(voulu)) / 2) : null;
      if (!b || !a.tient(b, blocs)) return [];
      blocs.push(b);
    }
    return [{ s, n, blocs }];
  };
  // Les morceaux les plus longs d'abord, sept au plus : au-delà, les essais n'apprennent rien.
  const ordre = segs.map((_, i) => i).sort((i, j) => longs[j] - longs[i]).slice(0, 7);
  const choix = ordre.map((s) => {
    const L = longs[s];
    const n = L < R.CREDENCE.court ? [[1]] : [[1], [2], [3], [4], ...(L >= 1.2 ? [[2, 2], [3, 2], [2, 3]] : []), ...(L >= 2.4 ? [[2, 1, 2]] : [])];
    return n.flatMap((x) => poser(s, x));
  });
  const isoles = new Set(segs.map((s) => s.tenant)).size;
  const cinq = !stricte && (total >= R.CREDENCE.longueur5 || isoles >= 3);
  let mieux: { note: number; blocs: Bloc[]; compte: number } | null = null as { note: number; blocs: Bloc[]; compte: number } | null;
  const juger = (pris: Choix[], compte: number) => {
    const plaques = pris.flatMap((x) => x.n);
    const blocs = pris.flatMap((x) => x.blocs);
    // D'abord le compte ; puis peu de plaques, et des simples seulement faute de mieux.
    let note = 1000 * Math.min(0, compte - voulus) - 7 * plaques.length - 14 * plaques.filter((k) => k === 1).length - 9 * plaques.filter((k) => k === 4).length;
    note += compte > voulus === cinq ? 6 : -6;
    for (const x of pris) {
      note -= 26 * Math.abs(somme(x.n) / compte - longs[x.s] / total);
      if (segs[x.s].entre) note += 5;
    }
    /*
      CHAQUE PLAN D'UN SEUL TENANT A SA PRISE : à droite des feux, soixante
      centimètres restaient sans rien, et le cordon passait au-dessus de la
      plaque. Puis, dans le même plan, le point le plus éloigné d'une prise.
    */
    let loin = 0;
    for (const tenant of new Set(segs.map((s) => s.tenant))) {
      const siens = segs.filter((s) => s.tenant === tenant);
      const prises = [
        ...pris.filter((x) => segs[x.s].tenant === tenant).flatMap((x) => x.blocs.map((b) => a.au(b))),
        ...dejaLa.filter((q) => siens.some((s) => { const { t, d } = surLeMur(s.m, q); return Math.abs(d) < 0.2 && t > s.t0 - 0.1 && t < s.t1 + 0.1; })),
      ];
      if (prises.length === 0) {
        const L = somme(siens.map((s) => s.t1 - s.t0));
        note -= L < R.CREDENCE.appareil ? 2 : 24 + 8 * Math.min(2, L);
        continue;
      }
      for (const s of siens) for (let t = s.t0; t <= s.t1; t += 0.2) loin = Math.max(loin, Math.min(...prises.map((q) => dist(q, devantLeMur(s.m, t, 0.05)))));
    }
    note -= 18 * Math.max(0, loin - R.CREDENCE.portee) + 14 * voisins(a, blocs);
    if (!mieux || note > mieux.note + 1e-9) mieux = { note, blocs, compte };
  };
  const essayer = (k: number, compte: number, pris: Choix[]) => {
    if (pris.length > 0 && compte <= voulus + 1) juger(pris, compte);
    if (k >= ordre.length || compte > voulus) return;
    for (const c of choix[k]) if (compte + somme(c.n) <= voulus + 1) essayer(k + 1, compte + somme(c.n), [...pris, c]);
    essayer(k + 1, compte, pris);
  };
  essayer(0, 0, []);
  return { utile: total, blocs: mieux?.blocs ?? [] };
}

/** Aucun plan relevé : les meubles se poseront le long du plus grand mur libre. */
function credenceProbable(a: Atelier, voulus: number, h: number): Bloc[] {
  const n = voulus >= 4 ? [2, 2] : [Math.min(3, Math.max(1, voulus))];
  let mieux: { note: number; blocs: Bloc[] } | null = null as { note: number; blocs: Bloc[] } | null;
  for (const m of a.p.murs) {
    for (const [x0, x1] of a.axes(m, h, FIXTURES.prise2.w)) {
      const pas = Math.min(1.5, (x1 - x0) / n.length);
      const blocs = n.map((k, i) => bloc(m, (x0 + x1) / 2 + (i - (n.length - 1) / 2) * pas, h, [PLAQUE_DE[k]]));
      if (!blocs.every((b, i) => a.tient(b, blocs.slice(0, i)))) continue;
      const note = Math.min(3, x1 - x0) - (a.perce(m, false) ? 0.8 : 0) - (blocs.some((b) => a.cache(b)) ? 0.8 : 0);
      if (!mieux || note > mieux.note + 1e-9) mieux = { note, blocs };
    }
  }
  return mieux?.blocs ?? [];
}

/** Vingt centimètres au-dessus du plan relevé ; 1,10 m sans plan. */
export function hauteurDeCredence(plans: Map<string, Worktop[]>): number {
  const nus = [...plans.values()].flat().filter((w) => !w.nature).map((w) => w.height);
  return nus.length > 0 ? Math.round((Math.max(...nus) + 0.2) * 100) / 100 : 1.1;
}

// ------------------------------------------------------- composer, juger

/** Deux plaques trop proches à la même hauteur : une seule aurait suffi. */
function voisins(a: Atelier, blocs: Bloc[]): number {
  return somme(
    blocs.map((x, i) => blocs.slice(i + 1).filter((y) => Math.abs(x.h - y.h) < 0.3 && dist(a.au(x), a.au(y)) < (x.h < 0.8 ? R.TROP_PRES_AU_SOL : R.TROP_PRES)).length),
  );
}

function noter(a: Atelier, besoins: Besoin[], pris: (Option | null)[], blocs: Bloc[]): NoteDePose {
  const { exiges, deja } = a.p;
  const poids = somme(besoins.map((b) => b.poids)) || 1;
  const fonction = besoins.length > 0 ? somme(pris.map((o, i) => (o ? o.q * besoins[i].poids : 0))) / poids : 1;
  const socles = somme(deja.filter(portePrises).map((f) => socketsOf(f.kind))) + somme(blocs.map(soclesDe));
  const minima = exiges.socles > 0 ? Math.min(1, socles / exiges.socles) : 1;
  const acces = blocs.length > 0 ? 1 - blocs.filter((b) => a.cache(b)).length / blocs.length : 1;
  const regroupement = Math.max(-1, 1 - voisins(a, blocs));
  const loin = a.entree && blocs.length > 0 ? somme(blocs.map((b) => dist(a.au(b), a.entree!))) / blocs.length : 0;
  const gaine = Math.max(0, 1 - loin / 12);
  return { minima, fonction, acces, regroupement, gaine, total: 0.55 * fonction + 0.15 * minima + 0.12 * acces + 0.14 * regroupement + 0.04 * gaine };
}

/** Toutes les combinaisons de places ; ne pas servir un besoin est aussi un choix. */
function choisir(a: Atelier, besoins: Besoin[], faits: Bloc[]): (Option | null)[] {
  const listes = besoins.map((b) => [...b.options].sort((x, y) => y.q - x.q).slice(0, 5));
  let mieux: { note: number; pris: (Option | null)[] } = { note: -1, pris: [] };
  const essayer = (k: number, pris: (Option | null)[], blocs: Bloc[]) => {
    if (k === besoins.length) {
      const note = noter(a, besoins, pris, blocs).total;
      if (note > mieux.note + 1e-9) mieux = { note, pris };
      return;
    }
    for (const o of listes[k]) {
      const pose = [...blocs];
      if (o.blocs.every((b) => a.tient(b, pose) && pose.push(b))) essayer(k + 1, [...pris, o], pose);
    }
    essayer(k + 1, [...pris, null], blocs);
  };
  essayer(0, [], faits);
  return mieux.pris;
}

/** Une plaque posée à l'instant gagne un socle ; faux si aucune ne le peut. */
function grossir(a: Atelier, blocs: Bloc[], hMin = 0): boolean {
  return blocs.filter((b) => b.h >= hMin).some((b) => {
    const k = b.plaques.flat();
    const plus: FixtureKind | null = k.length > 1 ? null : k[0] === 'prise' ? 'prise2' : k[0] === 'prise2' ? 'prise3' : null;
    if (!plus || !a.tient({ ...b, plaques: [[plus]] }, blocs.filter((x) => x !== b))) return false;
    b.plaques = [[plus]];
    return true;
  });
}

/**
 * LE COMPTE N'Y EST PAS ENCORE : une prise de plus, là où la pièce en manque —
 * loin des autres, au milieu d'un mur libre, pas derrière la porte. Et quand
 * plus aucun mur n'a de place, une plaque posée à l'instant gagne un socle.
 */
function remplir(a: Atelier, blocs: Bloc[], n: number, grouper: boolean): { simples: number; grossies: number } {
  let simples = 0;
  let grossies = 0;
  while (simples + grossies < n) {
    let mieux: { note: number; b: Bloc } | null = null as { note: number; b: Bloc } | null;
    const prises = [...blocs.filter((b) => soclesDe(b) > 0).map((b) => a.au(b)), ...a.prises()];
    // En cuisine, un socle de plus sert au plan, pas en face : la plaque grandit d'abord.
    if (grouper && grossir(a, blocs, 0.8)) {
      grossies += 1;
      continue;
    }
    const chercher = (h: number) => {
      for (const m of a.p.murs) {
        for (const [x0, x1] of a.axes(m, h, 0)) {
          // À l'aplomb d'un interrupteur d'abord : le mur se lit droit, et la saignée est la même.
          const aplombs = a.p.auxMurs.filter((f) => f.wallId === m.wall.id && f.side === m.side && f.height > 0.8 && f.along >= x0 && f.along <= x1);
          const places = [...[...Array(13).keys()].map((k) => ({ t: x0 + ((x1 - x0) * k) / 12, plus: 0.5 * (1 - Math.abs(k - 6) / 6) })), ...aplombs.map((f) => ({ t: f.along, plus: 0.8 }))];
          for (const { t, plus } of places) {
            const b = bloc(m, t, h, [['prise']]);
            const d = Math.min(3, ...prises.map((q) => dist(q, a.au(b))));
            const note = d + plus - (a.cache(b) ? 1.2 : 0) - (a.sousFenetre(b) ? 1 : 0);
            if (d < 0.8 || (mieux && note <= mieux.note + 1e-9) || !a.tient(b, blocs)) continue;
            mieux = { note, b };
          }
        }
      }
    };
    chercher(R.H_PLINTHE);
    if (!mieux && grossir(a, blocs)) {
      grossies += 1;
      continue;
    }
    for (const h of [...R.H_PLUS_BAS, ...R.H_PLUS_HAUT]) if (!mieux) chercher(h);
    if (!mieux) break;
    blocs.push(mieux.b);
    simples += 1;
  }
  return { simples, grossies };
}

// ------------------------------------------------------------ la pièce

/** Ce que chaque usage demande aux murs. */
function besoinsDeLaPiece(a: Atelier, rj: number): Besoin[] {
  const { p } = a;
  switch (p.use) {
    case 'chambre': {
      const bureau = besoinBureau(a, rj);
      // La RJ45 va au bureau quand il y en a un ; la télévision n'est alors servie que si on la voit.
      const tele = bureau.length === 0 || a.de('tv').length + a.de('meubleTv').length > 0 ? besoinTele(a, bureau.length > 0 ? 0 : rj) : [];
      return [...(a.de('lit').length > 0 ? besoinLits(a) : besoinLitProbable(a)), ...bureau, ...tele, ...besoinMenage(a)];
    }
    case 'sejour':
      // Le studio a son lit : on y charge aussi son téléphone.
      return [...besoinTele(a, rj), ...besoinCanape(a), ...besoinLits(a), ...besoinBureau(a, 0), ...besoinTable(a), ...besoinMenage(a)];
    case 'bureau':
      return [...besoinBureau(a, rj), ...besoinLits(a), ...besoinMenage(a)];
    case 'cuisine':
      return [...besoinMenage(a), ...besoinTable(a)];
    case 'sdb':
      return besoinVasque(a);
    default:
      return p.exiges.socles === 0 ? [] : p.garage ? besoinEtabli(a) : besoinMenage(a);
  }
}

/**
 * TOUT CE QUE LA PIÈCE ATTEND AUX MURS, socles et RJ45. Une pièce encore nue
 * reçoit ce que ses meubles demandent, même au-delà du minimum : c'est là qu'on
 * branche. Une pièce que l'électricien a commencée ne reçoit que ce qui manque
 * au compte, les besoins les plus utiles d'abord.
 */
export function equiperLaPiece(p: PieceAEquiper): Pose {
  const a = new Atelier(p);
  const siens = p.deja.filter(portePrises);
  const soclesDeja = somme(siens.map((f) => socketsOf(f.kind)));
  const manque = Math.max(0, p.exiges.socles - soclesDeja);
  const manqueRj = Math.max(0, p.exiges.rj45 - somme(p.deja.map((f) => rjOf(f.kind))));
  const nue = soclesDeja === 0;
  const blocs: Bloc[] = [];
  const mots: string[] = [];
  const compte = () => soclesDeja + somme(blocs.map(soclesDe));

  if (p.cuisine && manque > 0) {
    const planConnu = [...p.plans.values()].flat().some((w) => !w.nature);
    const auPlan = siens.filter((f) =>
      planConnu ? socleFaceAuPlan(f.along, f.height, p.plans.get(f.wallId) ?? []) === 'plan' : f.height >= 0.9,
    );
    // Une petite cuisine n'en doit aucun au plan ; elle en a quand même l'usage.
    const voulus = Math.min(manque, (p.exiges.surPlan || (planConnu ? 2 : 0)) - somme(auPlan.map((f) => socketsOf(f.kind))));
    const h = hauteurDeCredence(p.plans);
    if (voulus > 0 && planConnu) {
      const stricte = !nue || p.exiges.surPlan === 0;
      /*
        SOUS L'APPUI DE FENÊTRE : à vingt centimètres du plan, la fenêtre barre le
        mur ; à dix, la plaque passe dessous. On ne descend toute la crédence
        (elle reste alignée) que si l'on y gagne un demi-mètre de plan.
      */
      const [haute, basse] = [credence(a, voulus, h, stricte), credence(a, voulus, h - 0.1, stricte)];
      blocs.push(...(basse.blocs.length > 0 && basse.utile > haute.utile + 0.5 ? basse : haute).blocs);
    } else if (voulus > 0) blocs.push(...credenceProbable(a, voulus, h));
  }

  for (const b of blocs) b.pour = 'Plan de travail';
  const surPlan = [...blocs];

  // Ce que l'électricien a déjà servi ne se sert pas deux fois.
  const besoins =
    manque + manqueRj === 0
      ? []
      : besoinsDeLaPiece(a, manqueRj)
          .map((b) => ({
            ...b,
            options: b.options.flatMap((o) => {
              const blocs = o.blocs.filter((x) => rjDe(x) > 0 || !a.servi(x));
              if (blocs.length === o.blocs.length) return [o];
              return o.motReste && blocs.length > 0 ? [{ ...o, blocs, mot: o.motReste }] : [];
            }),
          }))
          .filter((b) => b.options.length > 0 && (manque > 0 || b.options.some((o) => o.blocs.some((x) => rjDe(x) > 0))));
  const pris = choisir(a, besoins, blocs);
  // La cuisine tient sur un circuit de six socles : au-delà, il en faudrait un second pour rien.
  const plein = p.use === 'cuisine' ? p.exiges.socles : Infinity;
  let rj = 0;
  for (const i of besoins.map((_, k) => k).sort((x, y) => besoins[y].poids - besoins[x].poids)) {
    const o = pris[i];
    if (!o || compte() >= plein) continue;
    const assez = !nue && compte() >= p.exiges.socles;
    const enRj = o.blocs.filter((b) => rjDe(b) > 0);
    if (assez && (enRj.length === 0 || rj >= manqueRj)) continue;
    // Les socles y sont déjà : la RJ45 vient seule.
    const { pour } = besoins[i];
    const siensBlocs = assez ? enRj.map((b) => ({ ...b, pour, plaques: [[manqueRj > 1 ? 'rj2' : 'rj45'] as FixtureKind[]] })) : o.blocs.map((b) => ({ ...b, pour }));
    if (!siensBlocs.every((b) => a.tient(b, blocs))) continue;
    blocs.push(...siensBlocs);
    rj += somme(siensBlocs.map(rjDe));
    mots.push(assez ? (manqueRj > 1 ? 'deux RJ45' : 'une RJ45') : o.mot);
  }
  const reste = Math.max(0, p.exiges.socles - compte());
  const { simples, grossies } = remplir(a, blocs, reste, p.use === 'cuisine');
  if (surPlan.length > 0) mots.unshift(`${enPlaques(surPlan)} au-dessus du plan de travail`);
  if (simples > 0) mots.push(simples > 1 ? `${simples} simples réparties sur les murs libres` : 'une simple au mur libre');
  if (grossies > 0 && !p.cuisine) mots.push(`${grossies} socle${grossies > 1 ? 's' : ''} de plus sous les mêmes plaques`);
  let plaque = 0;
  const appareils = blocs.flatMap((b) => {
    const l = appareilsDe(b, plaque);
    plaque += b.plaques.length;
    return l;
  });
  return { appareils, mots, note: noter(a, besoins, pris, blocs), manque: reste - simples - grossies };
}

/** L'interrupteur du lit : du côté de la porte, à l'aplomb de la prise. Un lit simple se quitte d'un pas : il n'en a pas. */
export function interrupteurDuLit(p: PieceAEquiper): Pick<Fixture, 'wallId' | 'along' | 'height' | 'side'> | null {
  if (p.use !== 'chambre' && p.use !== 'sejour') return null;
  const a = new Atelier(p);
  for (const { cotes, double, sauf } of cotesDuLit(a)) {
    for (const c of double ? cotes : []) {
      const b = a.autour(bloc(c.m, c.t, Math.max(R.H_INTER_LIT, c.h + 0.2), [['va']], sauf), 0.1);
      if (b) return { wallId: b.m.wall.id, along: arrondi(b.t), height: arrondi(b.h), side: b.m.side };
    }
  }
  return null;
}
