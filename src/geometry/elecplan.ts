/**
 * Le plan des gaines, tel qu'il sort du relevé.
 *
 * Une seule fonction, appelée par l'écran de résultat comme par l'export :
 * les longueurs portées au devis et les tracés dessinés sur le plan doivent
 * venir de la MÊME source, sinon le document dit une chose et l'écran une
 * autre.
 */
import { chuteDuCircuit, type ChuteDeTension } from './chute';
import {
  faceX,
  facePoint,
  wallFace,
  seCommande,
  sePonte,
  type Fixture,
} from './electrical';
import {
  segLength,
  wallQuadsOf,
  wallRuns,
  type RoomPart,
  type WallSeg,
} from './floorplan';
import { nombreDePrincipales, planCircuits, priseDeCuisine, surfaceDesPieces, type Circuit } from './nfc15100';
import { COMMANDES, LUMIERES } from './schema';
import type { RoomKind } from './furniture';
import {
  HAUTEUR_SOUS_PLAFOND,
  MOU,
  cableRuns,
  circuitLength,
  type CableRun,
  type TraceGaine,
} from './routing';
import type { CeilingFixture } from './ceiling';
import type { Reperes } from './reperes';

/**
 * UN DÉPART DU TABLEAU VERS UN APPAREIL — et ce que cet appareil est.
 *
 * Le rôle n'est pas décoratif : il dit quels CONDUCTEURS passent dans ce
 * tronçon-là. Relevé du patron : « je veux que tout soit compté comme si on
 * ramenait toutes les gaines de tous les éléments au tableau ; donc le retour
 * lampe fait tableau/interrupteur et tableau/point lumineux, pareil pour les
 * navettes, on les passe via le tableau ». C'est un câblage en ÉTOILE, et
 * dans une étoile un retour de lampe ne court pas « tout le circuit » : il
 * court sur le départ de la commande et sur celui du point qu'elle allume.
 */
export interface TronconMetre {
  /** L'appareil desservi. */
  id: string;
  /** Mètres de gaine. */
  conduit: number;
  /** Mètres de câble, mou compris. */
  cable: number;
  /** Ce que ce départ dessert : une commande, un point lumineux, ou le reste. */
  role: 'commande' | 'lumiere' | 'autre';
}

export interface ElecPlan {
  /** Métré total par circuit, en mètres de câble, arrondi. */
  parCircuit: Map<string, number>;
  /**
   * Détail par circuit : gaine, câble, nombre de départs — et le DÉTAIL des
   * départs, un par un.
   *
   * Relevé du patron : « si une gaine est achetée, elle est utile pas pour un
   * seul trajet mais peut servir sur les 100 m… sauf si longueur plus longue
   * que le restant de gaine, on ne rallonge pas les gaines ». Le total ne
   * suffit donc pas à savoir combien de couronnes commander : il faut la
   * longueur de CHAQUE tronçon, parce qu'aucun ne se raboute (voir
   * `couronnes` dans `conduits.ts`).
   */
  metre: Map<
    string,
    {
      conduit: number;
      cable: number;
      runs: number;
      troncons: TronconMetre[];
    }
  >;
  /**
   * Le métré repose-t-il sur des pièces SÛRES ?
   *
   * La retombée se mesure depuis le plafond de la pièce desservie. Quand la
   * pièce n'a pas été relevée en boucle fermée, ou qu'on ne sait pas dans
   * quelle pièce tombe l'appareil, sa hauteur sous plafond est empruntée :
   * la surface l'annonce déjà par un « ≈ », la longueur de câble le taisait.
   * Un métré qu'on croit exact part au devis tel quel — et c'est le genre
   * d'erreur qui se paie au mètre de câble, pas au centimètre carré.
   */
  exact: boolean;
  /** Les circuits dont un départ dessert une pièce reconstituée ou introuvable. */
  approx: Set<string>;
  /**
   * Tracés en plan, un par appareil desservi — avec leur POSE : au plafond
   * (montée, traversée, retombée) ou au mur (pontage).
   */
  traces: TraceGaine[];
  /**
   * LA CHUTE DE TENSION DE CHAQUE CIRCUIT, au point le plus éloigné du
   * tableau en suivant le câble — pontages compris (voir `chute.ts`).
   */
  chutes: ChuteDeTension[];
}

/**
 * Sans tableau posé, on ne sait pas d'où part le câble : on ne devine pas,
 * on s'abstient, et le bordereau garde son estimation forfaitaire.
 */
export function planRoutes(
  walls: WallSeg[],
  /** Cuisines ouvertes marquées (`marquerCuisines`) : les circuits en dépendent. */
  rooms: { id: string; name: string; nomDeMaison?: string; kind?: RoomKind | null; equipeeCuisine?: boolean }[],
  parts: RoomPart[],
  fixtures: Fixture[],
  placement: Map<string, string>,
  /** Les appareils de plafond : eux aussi demandent du fil. */
  ceiling: CeilingFixture[] = [],
  /**
   * LES MENUISERIES, POUR LE PONTAGE DES PRISES.
   *
   * Une porte coupe le pan : deux socles de part et d'autre ne se pontent
   * pas, la gaine ne traverse pas une menuiserie. Sans cette liste, on ne
   * voit pas les trous et l'on ponterait à travers — d'où ce paramètre,
   * plutôt qu'un pan deviné.
   */
  openings: WallSeg[] = [],
  /** Les numéros gardés avec le plan : le métré se range sous les mêmes circuits que la liste. */
  reperes?: Reperes | null,
): ElecPlan | null {
  const tableau = fixtures.find((f) => f.kind === 'tableau');
  if (!tableau) return null;
  const quads = wallQuadsOf(walls);
  const murs = new Map(walls.map((w) => [w.id, w]));
  const posDe = (f: Fixture) => {
    const w = murs.get(f.wallId);
    if (!w) return null;
    const fa = wallFace(w, quads.get(w.id), f.side);
    const p = facePoint(fa, faceX(fa, f.along), 0.02);
    return { at: { x: p.x, z: p.z }, height: f.height };
  };
  const pose = posDe(tableau);
  if (!pose) return null;

  const pieceDe = (f: Fixture) => rooms.find((r) => r.id === placement.get(f.id));
  const nommee = (r?: { name: string; nomDeMaison?: string }) => r?.nomDeMaison ?? r?.name;
  const circuits = planCircuits(
    fixtures,
    (f) => nommee(pieceDe(f)) ?? '',
    (f) => priseDeCuisine(f, pieceDe(f)),
    (f) => pieceDe(f)?.id,
    ceiling,
    (id) => nommee(rooms.find((r) => r.id === id)),
    nombreDePrincipales(rooms),
    surfaceDesPieces(rooms.map((r) => ({ ...r, area: parts.find((p) => p.roomId === r.id)?.surface?.area ?? 0 }))),
    reperes,
  );
  const plafondParId = new Map(ceiling.map((c) => [c.id, c]));
  /**
   * Hauteur sous plafond d'une pièce : la montée et la retombée en partent.
   * Pièce inconnue : le plus haut mur du relevé, à défaut 2,50 m.
   *
   * SOUS LE FAUX PLAFOND — défaut relevé par l'agent testeur PLAN 3D : la
   * hauteur se lisait sur le plus haut mur, faux plafond ignoré. Les gaines
   * passaient au-dessus du faux plafond en 3D, et le métré comptait la
   * montée jusqu'au vrai plafond. Une pièce qui a sa hauteur à elle
   * (`hauteur`, voir `hauteurDeLaPiece`) la donne aux gaines.
   */
  const hauteurDe = (roomId: string | undefined) => {
    const part = parts.find((p) => p.roomId === roomId);
    if (part?.hauteur !== undefined && part.hauteur > 0) return part.hauteur;
    return (part?.walls ?? walls).reduce((h, w) => Math.max(h, w.height), 0) || HAUTEUR_SOUS_PLAFOND;
  };
  /**
   * LE DÉPART : le tableau, et le plafond de SA pièce — c'est jusque-là que
   * chaque gaine monte avant de traverser.
   */
  const depart = {
    at: pose.at,
    height: pose.height,
    plafond: hauteurDe(placement.get(tableau.id)),
  };

  const parCircuit = new Map<string, number>();
  const metre = new Map<
    string,
    {
      conduit: number;
      cable: number;
      runs: number;
      troncons: TronconMetre[];
    }
  >();
  const traces: TraceGaine[] = [];
  const approx = new Set<string>();
  const chutes: ChuteDeTension[] = [];

  /*
    LE PONTAGE DES PRISES — la seule exception à l'étoile.

    Relevé du patron : « si elles sont voisines, même pan de mur, et que ça
    rentre dans la norme en terme de quantité, pièce etc : on fait des
    pontages de prise à prise. C'est le seul élément qu'on ponte au mur (la
    gaine va de prise en prise du coup si c'est valide). »

    C'est ce que fait tout le monde, et c'est ce que la norme permet : elle
    borne le nombre de socles par circuit, pas la façon de les alimenter. Un
    interrupteur, lui, ne se ponte pas — son retour de lampe lui est propre —
    et un socle spécialisé encore moins, puisqu'il a son circuit à lui.

    QUATRE CONDITIONS, et elles sont toutes nécessaires :
      — c'est un socle 16 A, simple, double ou triple (`sePonte`) ;
      — même circuit : la norme compte les socles par circuit, et deux
        circuits qui se pontent, c'est un pont entre deux disjoncteurs ;
      — même pan de mur et même face : on ne ponte pas à travers une porte,
        et pas non plus d'un côté d'une cloison à l'autre ;
      — la prise ne l'a pas refusé (`sansPontage`).
    La prise commandée, sur le circuit d'éclairage, ne se ponte pas non plus :
    comme l'interrupteur, son retour lui est propre.

    LA TÊTE DE CHAÎNE EST LA PLUS PROCHE DU TABLEAU, et non la première par
    ordre d'abscisse : c'est elle qu'on alimente, et les autres se prennent
    de proche en proche en s'éloignant. Prendre la première venue allongeait
    le départ de toute la longueur du pan.
  */
  const murParId = new Map(walls.map((w) => [w.id, w]));
  const chaines = (c: Circuit): Map<string, string[]> => {
    const groupes = new Map<string, Fixture[]>();
    if (c.nature === 'eclairage') return new Map();
    for (const id of c.fixtureIds) {
      const f = fixtures.find((x) => x.id === id);
      if (!f || !sePonte(f) || f.sansPontage) continue;
      const w = murParId.get(f.wallId);
      if (!w) continue;
      // Le pan : le tronçon plein qui porte la prise. Une porte entre deux
      // socles les sépare — la gaine ne traverse pas une menuiserie. Sous une
      // fenêtre, l'allège est un pan à elle, et non « aucun » : deux prises sous
      // deux fenêtres se seraient pontées à travers la porte d'entre elles.
      const L = segLength(w) || 1;
      const t = f.along / L;
      const pan = wallRuns(w, openings).findIndex(
        (r) => t >= r.t0 - 1e-6 && t <= r.t1 + 1e-6,
      );
      const cle = `${f.wallId}|${f.side}|${pan}`;
      const l = groupes.get(cle);
      if (l) l.push(f);
      else groupes.set(cle, [f]);
    }
    /** Pour chaque prise pontée, celle dont elle se nourrit. */
    const amont = new Map<string, string[]>();
    for (const lot of groupes.values()) {
      if (lot.length < 2) continue;
      const tri = [...lot].sort((a, b) => a.along - b.along);
      // La tête : celle dont le départ depuis le tableau est le plus court.
      let tete = 0;
      let court = Infinity;
      tri.forEach((f, i) => {
        const pos = posDe(f);
        if (!pos) return;
        const d = Math.hypot(pos.at.x - depart.at.x, pos.at.z - depart.at.z);
        if (d < court) {
          court = d;
          tete = i;
        }
      });
      // On s'éloigne de la tête dans les deux sens : c'est le tirage réel.
      for (let i = tete + 1; i < tri.length; i++) {
        amont.set(tri[i].id, [tri[i - 1].id]);
      }
      for (let i = tete - 1; i >= 0; i--) {
        amont.set(tri[i].id, [tri[i + 1].id]);
      }
    }
    return amont;
  };

  for (const c of circuits) {
    const pontees = chaines(c);
    const runs = c.fixtureIds.flatMap((id): CableRun[] => {
      const f = fixtures.find((x) => x.id === id);
      if (!f || f.id === tableau.id) return [];
      const pos = posDe(f);
      if (!pos) return [];
      /*
        UNE PRISE PONTÉE NE PART PAS DU TABLEAU : elle part de sa voisine.
        Le tronçon vaut l'écart le long du mur, PLUS LA DIFFÉRENCE DE HAUTEUR
        (de la plinthe au plan de travail, 85 cm oubliés), plus le mou — et
        c'est le seul endroit de l'application où une gaine ne remonte pas
        au tableau.
      */
      const source = pontees.get(f.id)?.[0];
      if (source) {
        const voisine = fixtures.find((x) => x.id === source);
        const w = murParId.get(f.wallId);
        if (voisine && w) {
          const ecart = Math.abs(voisine.along - f.along) + Math.abs(voisine.height - f.height);
          const de = posDe(voisine);
          if (de) {
            return [
              {
                fixtureId: f.id,
                path: [de.at, pos.at],
                conduit: ecart,
                length: ecart + MOU,
                // Au mur, à la hauteur des socles : « c'est le seul élément
                // qu'on ponte au mur ».
                // De deux hauteurs, elle court à la plus haute et redescend.
                pose:
                  voisine.height === f.height
                    ? { kind: 'mur', niveau: f.height }
                    : { kind: 'mur', niveau: Math.max(voisine.height, f.height), depuis: voisine.height, jusqua: f.height },
              },
            ];
          }
        }
      }
      /*
        PAR LE PLAFOND, PUIS LA RETOMBÉE — relevé du patron : « très souvent
        on passe par le plafond, et pas les murs, sauf pour les retombées
        vers les points d'élec ». La gaine monte du tableau, traverse au
        plafond jusqu'à l'aplomb de l'appareil, et retombe le long de son
        mur depuis le plafond de SA pièce.
      */
      const roomId = placement.get(f.id);
      const piece = parts.find((p) => p.roomId === roomId);
      // Pièce reconstituée, ou introuvable et hauteur empruntée : dans les
      // deux cas la retombée est approchée, et on le dit.
      if (!piece?.surface?.exact) approx.add(c.id);
      return cableRuns(depart, [
        { id: f.id, at: pos.at, height: pos.height, plafond: hauteurDe(roomId) },
      ]);
    });
    /**
     * LE POINT DE PLAFOND N'A PAS DE RETOMBÉE.
     *
     * La gaine monte du tableau et traverse le plafond jusqu'à lui : elle y
     * est déjà. Elle longeait le contour au sol, montait le long du mur le
     * plus proche puis traversait — trois tronçons pour un trajet qui, au
     * plafond, n'en demande qu'un.
     */
    /*
      UNE LIGNE DE SPOTS EST UN PONTAGE — comme une rangée de prises.

      Relevé du patron : « pour les choses logiques de pontage, comme la ligne
      de spots qu'on met, c'est des spots pontés entre eux ». C'est exact, et
      c'est le seul autre endroit où la gaine ne remonte pas au tableau : six
      spots alignés au plafond se tirent de proche en proche, on ne redescend
      pas six fois.

      La ligne existait déjà dans le modèle (`CeilingFixture.row`) — on la
      pose, on la déplace, on la retourne d'un bloc. Elle ne servait qu'à
      l'écran ; elle sert maintenant au métré.

      LA TÊTE EST LE SPOT LE PLUS PROCHE DU TABLEAU, pour la même raison que
      chez les prises : c'est lui qu'on alimente, et les autres se prennent en
      s'éloignant.
    */
    const ligneDe = new Map<string, string>();
    const parLigne = new Map<string, CeilingFixture[]>();
    for (const id of c.ceilingIds ?? []) {
      const cl = plafondParId.get(id);
      if (!cl?.row) continue;
      const l = parLigne.get(cl.row);
      if (l) l.push(cl);
      else parLigne.set(cl.row, [cl]);
    }
    for (const lot of parLigne.values()) {
      if (lot.length < 2) continue;
      // On enfile les spots du plus proche au plus lointain : la gaine suit
      // la ligne, elle ne fait pas d'aller-retour.
      const tri = [...lot].sort(
        (a, b) =>
          Math.hypot(a.at.x - depart.at.x, a.at.z - depart.at.z) -
          Math.hypot(b.at.x - depart.at.x, b.at.z - depart.at.z),
      );
      for (let i = 1; i < tri.length; i++) ligneDe.set(tri[i].id, tri[i - 1].id);
    }

    for (const id of c.ceilingIds ?? []) {
      const cl = plafondParId.get(id);
      if (!cl) continue;
      /*
        UN SPOT PONTÉ PART DE SON VOISIN, au plafond, en ligne droite : ils
        sont sur le même plan et rien ne s'interpose. C'est le tirage réel
        d'une ligne de spots.
      */
      const amont = ligneDe.get(cl.id);
      if (amont) {
        const de = plafondParId.get(amont);
        if (de) {
          const saut = Math.hypot(cl.at.x - de.at.x, cl.at.z - de.at.z);
          runs.push({
            fixtureId: cl.id,
            path: [de.at, cl.at],
            conduit: saut,
            length: saut + MOU,
            pose: { kind: 'plafond', niveau: hauteurDe(cl.roomId) },
          });
          continue;
        }
      }
      const piece = parts.find((p) => p.roomId === cl.roomId);
      if (!piece?.surface?.exact) approx.add(c.id);
      const plafond = hauteurDe(cl.roomId);
      runs.push(
        ...cableRuns(depart, [
          { id: cl.id, at: cl.at, height: plafond, plafond, auPlafond: true },
        ]),
      );
    }
    if (runs.length === 0) continue;
    /*
      LE POINT LE PLUS ÉLOIGNÉ, EN SUIVANT LE CÂBLE. Un départ direct vaut
      son parcours ; une prise pontée vaut l'écart à sa voisine PLUS le
      chemin de celle-ci jusqu'au tableau ; un spot ponté, de même. C'est
      cette longueur-là que le courant parcourt.
    */
    const runParId = new Map(runs.map((r) => [r.fixtureId, r]));
    const distances = new Map<string, number>();
    const distanceDe = (id: string, garde = 0): number => {
      const deja = distances.get(id);
      if (deja !== undefined) return deja;
      const r = runParId.get(id);
      if (!r) return 0;
      const amont = pontees.get(id)?.[0] ?? ligneDe.get(id);
      const d = r.conduit + (amont && garde < 64 ? distanceDe(amont, garde + 1) : 0);
      distances.set(id, d);
      return d;
    };
    const plusLong = Math.max(0, ...runs.map((r) => distanceDe(r.fixtureId)));
    const chute = chuteDuCircuit(c, plusLong);
    if (chute) chutes.push(chute);
    parCircuit.set(c.id, circuitLength(runs));
    metre.set(c.id, {
      conduit: runs.reduce((t, r) => t + r.conduit, 0),
      cable: runs.reduce((t, r) => t + r.length, 0),
      runs: runs.length,
      /*
        UN TRONÇON = UN DÉPART DU TABLEAU VERS UN APPAREIL.

        C'est l'unité qu'on ne peut pas couper en deux couronnes, et c'est
        aussi celle qui décide des conducteurs : un départ vers une commande
        ne porte pas les mêmes fils qu'un départ vers une prise. Le plafond
        est toujours un point lumineux ; au mur, c'est le type de l'appareil
        qui tranche.
      */
      troncons: runs.map((r) => {
        const mural = fixtures.find((x) => x.id === r.fixtureId);
        const role: TronconMetre['role'] = !mural
          ? 'lumiere'
          : COMMANDES.includes(mural.kind)
          ? 'commande'
          : LUMIERES.includes(mural.kind) || (c.nature === 'eclairage' && seCommande(mural.kind))
          ? 'lumiere'
          : 'autre';
        return { id: r.fixtureId, conduit: r.conduit, cable: r.length, role };
      }),
    });
    for (const r of runs) traces.push({ id: r.fixtureId, path: r.path, pose: r.pose });
  }
  return { parCircuit, metre, traces, exact: approx.size === 0, approx, chutes };
}
