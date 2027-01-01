/**
 * DEUX MORCEAUX SOUS LE MÊME NUMÉRO, DANS UN PLAN DÉJÀ ENREGISTRÉ — les
 * numéros d'avant (voir `numeroNeuf`) pouvaient se répéter : on déplaçait un
 * disjoncteur, l'autre suivait. Le premier garde son numéro, le second en
 * prend un à lui ; rien ne part, rien ne bouge. Ce qui désignait les deux
 * d'un seul mot retrouve le bon, ou garde les deux quand rien ne tranche.
 *
 * Le numéro neuf se déduit de l'ancien (`…~2`) et ne se tire pas au sort : le
 * plan relu avant d'avoir été réécrit, ou sur un autre téléphone, se répare
 * pareil.
 *
 * Passe sur chaque plan à chaque lancement : sans doublon, on compte et on
 * rend le même objet. Les pièces ont leur propre réparation (voir `migrateSave`).
 */
import type { CeilingFixture } from './ceiling';
import type { Fixture } from './electrical';
import type { TableauExistant } from './existant';
import { niveauDe, niveauxPresents, pointOnSeg, roomParts, segLength, type WallSeg } from './floorplan';
import { fixturePlacement, roomInputsOf } from './nfc15100';
import { reperesLus, type RepereDeCircuit } from './reperes';

const LISTES = ['walls', 'openings', 'objects', 'fixtures', 'ceiling', 'photos', 'notes', 'mesures'] as const;
type Morceau = { id: string };
type Piece = { id: string; name: string; niveau?: number; wallIds?: string[]; accents?: Record<string, string> };

const numero = (x: unknown) => (x as Morceau | null)?.id;
const enDouble = (liste: unknown): liste is Morceau[] => {
  if (!Array.isArray(liste) || liste.length < 2) return false;
  const vus = new Set<unknown>();
  for (const x of liste) {
    const id = numero(x);
    if (typeof id !== 'string') continue;
    if (vus.has(id)) return true;
    vus.add(id);
  }
  return false;
};

/** La liste sans doublon, et pour chaque numéro répété tous ceux qui le portaient. */
function separer<T extends Morceau>(liste: T[], pris: Set<string>): { liste: T[]; jumeaux: Map<string, T[]> } {
  const premiers = new Map<string, T>();
  const jumeaux = new Map<string, T[]>();
  const out = liste.map((x) => {
    const id = numero(x);
    if (typeof id !== 'string') return x;
    const premier = premiers.get(id);
    if (!premier) {
      premiers.set(id, x);
      return x;
    }
    let k = 2;
    while (pris.has(`${id}~${k}`)) k++;
    pris.add(`${id}~${k}`);
    const lui = { ...x, id: `${id}~${k}` };
    jumeaux.set(id, [...(jumeaux.get(id) ?? [premier]), lui]);
    return lui;
  });
  return { liste: out, jumeaux };
}

/**
 * LE NUMÉRO COLLÉ AU TABLEAU SUIT SES APPAREILS. Deux circuits citaient le même
 * nom : chacun reprend le sien, celui dont les voisins de pièce sont déjà là.
 */
function chacunSonCircuit(circuits: RepereDeCircuit[], appareils: Map<string, Morceau[]>, ou: Map<string, string>): RepereDeCircuit[] {
  const dans = circuits.map((r) => r.dans.filter((id) => !appareils.has(id)));
  for (const [nom, deux] of appareils) {
    const places = circuits.map((r) => r.dans.filter((id) => id === nom).length);
    const paires = deux
      .flatMap(({ id }) => circuits.map((_, c) => ({ id, c, voisins: dans[c].filter((x) => ou.has(x) && ou.get(x) === ou.get(id)).length })))
      .filter(({ c }) => places[c] > 0)
      .sort((a, b) => b.voisins - a.voisins);
    const poser = (libre: (p: (typeof paires)[number]) => boolean) => {
      for (const p of paires) {
        if (dans[p.c].includes(p.id) || !libre(p)) continue;
        dans[p.c].push(p.id);
        places[p.c] -= 1;
      }
    };
    const ailleurs = (p: (typeof paires)[number]) => dans.some((d, c) => d.includes(p.id) && circuits[c].nature === circuits[p.c].nature);
    poser((p) => places[p.c] > 0 && !ailleurs(p));
    // Personne ne reste sans numéro, quitte à partager.
    poser((p) => !ailleurs(p));
  }
  return circuits.map((r, c) => ({ ...r, dans: dans[c] }));
}

export function sansDoublon<C extends object>(contenu: C): C {
  try {
    return reparer(contenu);
  } catch {
    // Une réparation ratée ne coûte pas le plan : il s'ouvre comme hier.
    return contenu;
  }
}

function reparer<C extends object>(contenu: C): C {
  const c = contenu as Record<string, unknown>;
  const tableau = c.existant as TableauExistant | null | undefined;
  const touchees = LISTES.filter((l) => enDouble(c[l]));
  const auTableau = enDouble(tableau?.departs);
  if (touchees.length === 0 && !auTableau) return contenu;

  const pris = new Set<string>();
  for (const l of [...LISTES.map((x) => c[x]), tableau?.departs]) if (Array.isArray(l)) for (const x of l) pris.add(numero(x) ?? '');
  const s: Record<string, unknown> = { ...c };
  // Une entrée vide ne dit rien de perdu (voir `migrateSave`), et ferait lever la suite.
  for (const l of LISTES) if (Array.isArray(s[l])) s[l] = (s[l] as unknown[]).filter((x) => x != null);
  const jumeaux = new Map<string, Map<string, Morceau[]>>();
  for (const l of touchees) {
    const r = separer(s[l] as Morceau[], pris);
    s[l] = r.liste;
    jumeaux.set(l, r.jumeaux);
  }
  const liste = <T>(l: string) => (Array.isArray(s[l]) ? (s[l] as T[]) : []);

  const murs = jumeaux.get('walls') as Map<string, WallSeg[]> | undefined;
  if (murs) {
    // Une pièce tenait déjà les deux murs de ce nom : elle les garde, à son étage.
    const siens = (id: string, p: Piece) => {
      const ici = murs.get(id)?.filter((w) => niveauDe(w) === niveauDe(p)) ?? [];
      return ici.length > 0 ? ici.map((w) => w.id) : [id];
    };
    s.rooms = liste<Piece>('rooms').map((p) => ({
      ...p,
      ...(p.wallIds ? { wallIds: [...new Set(p.wallIds.flatMap((id) => siens(id, p)))] } : {}),
      ...(p.accents ? { accents: Object.fromEntries(Object.entries(p.accents).flatMap(([id, teinte]) => siens(id, p).map((x) => [x, teinte]))) } : {}),
    }));
    // Un appareil reste sur le premier, sauf s'il en dépasserait et tient sur l'autre.
    const surSonMur = <T extends { wallId: string; along: number }>(x: T): T => {
      const mur = murs.get(x?.wallId)?.find((w) => x.along <= segLength(w) + 0.05);
      return mur && mur.id !== x.wallId ? { ...x, wallId: mur.id } : x;
    };
    for (const l of ['fixtures', 'photos']) if (Array.isArray(s[l])) s[l] = liste<Fixture>(l).map(surSonMur);
    s.openings = liste<WallSeg>('openings').map((o) => {
      const deux = o.parentId ? murs.get(o.parentId) : undefined;
      if (!deux) return o;
      const loin = (w: WallSeg) => pointOnSeg({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }, w.a, w.b).dist;
      return { ...o, parentId: deux.reduce((m, w) => (loin(w) < loin(m) - 1e-6 ? w : m)).id };
    });
  }

  const commandes = jumeaux.get('fixtures');
  const appareils = new Map([...(commandes ?? []), ...(jumeaux.get('ceiling') ?? [])]);
  // La pièce de chaque appareil, étage par étage : deux pièces l'une sur l'autre se confondraient.
  const ou = new Map(liste<CeilingFixture>('ceiling').map((x) => [x.id, x.roomId]));
  if (appareils.size > 0) {
    const [walls, rooms] = [liste<WallSeg>('walls'), liste<Piece>('rooms')];
    for (const n of niveauxPresents(walls, rooms)) {
      const [ici, pieces] = [walls.filter((w) => niveauDe(w) === n), rooms.filter((p) => niveauDe(p) === n)];
      for (const [f, p] of fixturePlacement(liste<Fixture>('fixtures'), ici, roomInputsOf(pieces, roomParts(ici, pieces as never)))) ou.set(f, p);
    }
  }
  if (commandes) {
    // La lampe garde l'interrupteur de sa pièce ; aucun des deux n'y est, ou les deux y sont : elle garde les deux.
    const relier = <T extends { id: string; commands?: string[] }>(x: T, piece?: string): T => {
      if (!x?.commands?.some((id) => commandes.has(id))) return x;
      const les = (id: string) => {
        const deux = commandes.get(id)?.map((f) => f.id);
        if (!deux) return [id];
        const ici = deux.filter((f) => !!piece && ou.get(f) === piece);
        return ici.length > 0 ? ici : deux;
      };
      return { ...x, commands: [...new Set(x.commands.flatMap(les))] };
    };
    s.fixtures = liste<Fixture>('fixtures').map((f) => relier(f, ou.get(numero(f) ?? '')));
    if (Array.isArray(s.ceiling)) s.ceiling = liste<CeilingFixture>('ceiling').map((x) => relier(x, x?.roomId));
  }

  const reperes = reperesLus(s.reperes);
  if (reperes && appareils.size > 0) s.reperes = { ...reperes, circuits: chacunSonCircuit(reperes.circuits, appareils, ou) };

  if (tableau && auTableau) {
    const r = separer(tableau.departs, pris);
    s.existant = {
      ...tableau,
      // Sous deux différentiels du même nom, un disjoncteur va avec celui de sa rangée.
      departs: r.liste.map((d) => {
        const sien = r.jumeaux.get(d?.sousDifferentiel ?? '')?.find((x) => x.rangee === d.rangee);
        return sien ? { ...d, sousDifferentiel: sien.id } : d;
      }),
    };
  }
  return s as C;
}
