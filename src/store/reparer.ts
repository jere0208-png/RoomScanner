/**
 * CHAQUE CONSTAT QUI PEUT SE RÉPARER D'UN APPUI A SON BOUTON — règle du patron
 * (02/01/2027) : « on va au plus logique en offrant la possibilité de modifier
 * facilement à sa guise ». Le contrôle disait « décalez », « supprimez »,
 * « déplacez », et laissait chercher où.
 *
 * ON ESSAIE AVANT DE PROPOSER. Chaque réparation se joue d'abord à blanc
 * (`simuler`) : le bouton ne paraît que si son constat disparaît, si aucun
 * autre ne naît, et si aucune pièce ne se perd. Un bouton qui échouerait, ou
 * qui déplacerait le défaut, ne se montre donc jamais.
 *
 * LES MÊMES MOTS PARTOUT : Décaler (un peu, au même endroit), Déplacer
 * (ailleurs), Retirer, Rattacher, Fermer la pièce.
 */
import type { ObjectData } from 'react-native-room-scan';
import { corrigerConstat, type ContexteCorrection } from '../geometry/auto';
import { pointInPolygon } from '../geometry/appearance';
import { accorder } from '../geometry/catalogue';
import { chevauchementsDe, decalerLeMeuble } from '../geometry/decaler';
import { checkPlan, MUR_ISOLE_PORTEE } from '../geometry/diagnostics';
import type { Fixture } from '../geometry/electrical';
import { nomDansLaPile } from '../geometry/empiles';
import { fermeturesDuPlan, lotDe, type Fermeture } from '../geometry/fermetures';
import { estDessine, filtrerAuNiveau, pivotsDesBattants, roomParts, segLength, solDesMurs, type Pt, type WallSeg } from '../geometry/floorplan';
import { constatsDuLogement, placerAuxNiveaux } from '../geometry/listedulogement';
import { constatsDePose, fixturePlacement, usageDe, volumesDesAppareils } from '../geometry/nfc15100';
import { battantsDesPortes, meublesQuiBloquent } from '../geometry/passage';
import { bat } from '../geometry/modelesOuvertures';
import { numeroNeuf } from '../geometry/numeroNeuf';
import { duReleve, simuler, type ScanState } from './scanStore';

export interface Reparation {
  type: 'reparer';
  /** Le mot du bouton. */
  label: string;
  /** Ce qui vient d'être fait, à côté d'« Annuler ». */
  dit: string;
  faire: (st: ScanState) => void;
  /** L'explication, quand celle du constat conseille autre chose. */
  hint?: string;
}

/** Ce qu'il faut savoir d'un constat pour le réparer : la feuille en porte davantage. */
export interface AReparer {
  message: string;
  severity: string;
  code?: string;
  wallId?: string;
  /** L'autre mur, ou l'autre meuble. */
  autreId?: string;
  roomId?: string;
  objectId?: string;
  openingId?: string;
  fixtureId?: string;
  ceilingId?: string;
  fix?: unknown;
}

type Etat = Pick<ScanState, 'walls' | 'openings' | 'rooms' | 'fixtures' | 'objects' | 'ceiling' | 'photos' | 'niveauCourant'> & Partial<Pick<ScanState, 'existant'>>;

const niveauDe = (st: Etat) =>
  filtrerAuNiveau({ walls: st.walls, openings: st.openings, rooms: st.rooms, fixtures: st.fixtures, photos: st.photos, objects: st.objects, ceiling: st.ceiling }, st.niveauCourant);

const centreDe = (o: ObjectData): Pt => ({ x: o.transform[12], z: o.transform[14] });
const dist = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.z - q.z);
const metres = (m: number) => `${m.toFixed(2).replace('.', ',')} m`;

/** Les endroits ouverts du niveau affiché. */
export const fermeturesDe = (x: { walls: WallSeg[]; objects: ObjectData[] }): Fermeture[] => fermeturesDuPlan(x.walls, x.objects.map(centreDe));

/**
 * LE NOM D'UN CONSTAT, le même avant et après : ni ses chiffres (« 12 socles »
 * devient « 11 »), ni le nom de sa pièce, qu'une maison à étages écrit autrement.
 */
export const cleDe = (c: AReparer): string => {
  if (c.code === 'porte') return `porte|${c.openingId}`;
  if (c.code === 'meuble') return `meuble|${[c.objectId, c.autreId].sort().join('|')}`;
  if (c.code === 'ouvert') return 'ouvert';
  const mots = c.message.replace(/^[^:]* : /, '').replace(/\d+([.,]\d+)?/g, '#');
  return `${c.code}|${c.fixtureId ?? c.ceilingId ?? c.openingId ?? ''}|${c.roomId ?? ''}|${mots}`;
};

/** Tous les constats du niveau affiché, comptés par nom. */
function constatsDe(st: Etat, elec: boolean, alertesSeules = false): Map<string, number> {
  const x = niveauDe(st);
  const sol = solDesMurs(x.walls);
  const tous: AReparer[] = [
    ...checkPlan(x.walls, x.rooms, x.openings).map((i) => ({ ...i, code: i.kind })),
    ...[...meublesQuiBloquent(battantsDesPortes(x.openings, x.walls, x.rooms), x.objects, sol).keys()].map((id) => ({ code: 'porte', openingId: id, message: '', severity: 'alerte' })),
    ...chevauchementsDe(x.objects, sol)
      .filter(([a, b]) => !duReleve(a) || !duReleve(b))
      .map(([a, b]) => ({ code: 'meuble', objectId: a, autreId: b, message: '', severity: 'alerte' })),
    ...fermeturesDe(x).map(() => ({ code: 'ouvert', message: '', severity: 'alerte' })),
    ...(elec ? constatsDuLogement(st) : []),
  ];
  const out = new Map<string, number>();
  for (const c of tous) if (!alertesSeules || c.severity === 'alerte') out.set(cleDe(c), (out.get(cleDe(c)) ?? 0) + 1);
  return out;
}

const airesDe = (st: Etat) => {
  const x = niveauDe(st);
  return new Map(roomParts(x.walls, x.rooms).flatMap((p) => (p.surface?.exact ? [[p.roomId, p.surface.area] as const] : [])));
};

/**
 * LE CONTRÔLEUR D'UN PLAN : il garde les constats de départ, et rend pour
 * chacun la première réparation qui tient ses trois promesses.
 */
export function reparateur(st: ScanState, elec: boolean): (c: AReparer) => Reparation | undefined {
  // Chacun ne se calcule qu'une fois, et seulement si un constat le demande.
  const garde = new Map<string, Map<string, number>>();
  const avant = (e: boolean, seules: boolean) => {
    const k = `${e}${seules}`;
    if (!garde.has(k)) garde.set(k, constatsDe(st, e, seules));
    return garde.get(k)!;
  };
  let aires: Map<string, number> | null = null;

  return (c) => {
    if (c.fix) return undefined;
    const cle = cleDe(c);
    // Une pièce qui se ferme apparaît à la norme, avec ce qui lui manque : ce n'est pas un défaut de plus.
    const ferme = c.code === 'ouvert' || c.code === 'contour';
    for (const r of candidats(c, st)) {
      const apres = simuler(r.faire);
      if (!apres) continue;
      const [de, a] = [avant(elec && !ferme, ferme), constatsDe(apres, elec && !ferme, ferme)];
      if ((a.get(cle) ?? 0) >= (de.get(cle) ?? 0)) continue;
      if ([...a].some(([k, n]) => n > (de.get(k) ?? 0))) continue;
      if (apres.walls !== st.walls) {
        aires ??= airesDe(st);
        const neuves = airesDe(apres);
        if ([...aires].some(([id, m2]) => Math.abs((neuves.get(id) ?? 0) - m2) > 0.3)) continue;
      }
      return r;
    }
    return undefined;
  };
}

const reparer = (label: string, dit: string, faire: Reparation['faire']): Reparation => ({ type: 'reparer', label, dit, faire });

/** Ce qu'on peut tenter, du plus logique au moins logique. */
function* candidats(c: AReparer, st: ScanState): Generator<Reparation> {
  const x = niveauDe(st);
  switch (c.code) {
    case 'ouvert':
    case 'contour': {
      const toutes = fermeturesDe(x);
      for (const f of toutes) yield fermer(f, toutes, x.walls);
      return;
    }
    case 'murIsole': {
      const mur = x.walls.find((w) => w.id === c.wallId);
      const vers = mur && rattache(mur, x.walls);
      if (vers)
        yield {
          ...reparer('Rattacher', 'Mur rattaché.', (s) => s.reparer({ walls: s.walls.map((w) => (w.id === vers.id ? vers : w)) })),
          hint: 'Il s’arrête juste avant le mur voisin.',
        };
      if (mur) yield retirerLeMur(mur.id);
      return;
    }
    case 'murCourt':
      if (c.wallId) yield retirerLeMur(c.wallId);
      return;
    case 'doublon': {
      const deux = x.walls.filter((w) => w.id === c.wallId || w.id === c.autreId).sort((a, b) => segLength(a) - segLength(b));
      if (c.autreId) for (const w of deux) yield retirerLeMur(w.id);
      return;
    }
    case 'hauteur': {
      if (!c.wallId) return;
      const hauteurs = x.walls.map((w) => w.height).sort((a, b) => a - b);
      const h = hauteurs[Math.floor(hauteurs.length / 2)];
      yield reparer(`Mettre à ${metres(h)}`, `Mur mis à ${metres(h)}.`, (s) => s.setWallHeight(c.wallId!, h));
      return;
    }
    case 'superposition': {
      // Relevée, une pièce est où le scan l'a vue : la pousser serait inventer.
      const r = x.rooms.find((p) => p.id === c.roomId);
      const siens = x.walls.filter((w) => r?.wallIds?.includes(w.id));
      if (estDessine(siens)) yield reparer('Décaler', 'Pièce décalée.', (s) => void s.remettreDAplomb(siens.map((w) => w.id)));
      return;
    }
    case 'pieceMinuscule': {
      const pris = new Set(x.rooms.map((r) => r.name));
      let nom = 'Placard';
      for (let k = 2; pris.has(nom); k++) nom = `Placard ${k}`;
      yield reparer('C’est un placard', `Pièce nommée « ${nom} ».`, (s) => s.setRoomName(c.roomId!, nom));
      return;
    }
    case 'porte':
      yield* degagerLaPorte(c.openingId!, x);
      return;
    case 'meuble': {
      // Celui qu'on a posé d'abord : l'autre est où le scan l'a vu.
      const deux = [c.objectId!, c.autreId!].sort((a, b) => Number(duReleve(a)) - Number(duReleve(b)));
      for (const [k, id] of deux.entries()) {
        const objects = decalerLeMeuble(id, x, { autre: deux[1 - k] });
        if (objects) yield decale(id, objects, x);
      }
      return;
    }
    default:
      yield* electrique(c, x);
  }
}

const retirerLeMur = (id: string) => reparer('Retirer', 'Mur retiré.', (s) => s.removeWall(id));

export function fermer(f: Fermeture, toutes: readonly Fermeture[], walls: readonly WallSeg[]): Reparation {
  const lot = lotDe(f, toutes, walls);
  return reparer('Fermer la pièce', 'Pièce fermée.', (s) => void s.fermerLaPiece(lot));
}

/**
 * L'ANGLE ÉVIDENT : un bout du mur, prolongé tout droit, rencontre un autre
 * mur à moins de trente centimètres. Plus loin, c'est un rideau ou le flanc
 * d'un meuble : on ne l'invente pas en cloison.
 */
function rattache(w: WallSeg, walls: readonly WallSeg[]): WallSeg | null {
  const L = segLength(w);
  let mieux: { d: number; mur: WallSeg } | null = null;
  for (const bout of ['a', 'b'] as const) {
    const [p, q] = [w[bout], w[bout === 'a' ? 'b' : 'a']];
    const u = { x: (p.x - q.x) / L, z: (p.z - q.z) / L };
    for (const v of walls) {
      if (v.id === w.id || v.type !== 'wall') continue;
      const e = { x: v.b.x - v.a.x, z: v.b.z - v.a.z };
      const den = u.x * e.z - u.z * e.x;
      // Presque dans le même sens : ils ne se rencontrent pas franchement.
      if (Math.abs(den) < 0.5 * segLength(v)) continue;
      const k = { x: v.a.x - p.x, z: v.a.z - p.z };
      const d = (k.x * e.z - k.z * e.x) / den;
      const t = (k.x * u.z - k.z * u.x) / den;
      if (d <= 0 || d > Math.min(MUR_ISOLE_PORTEE, L) || t < 0 || t > 1) continue;
      if (!mieux || d < mieux.d) mieux = { d, mur: { ...w, [bout]: { x: p.x + u.x * d, z: p.z + u.z * d } } };
    }
  }
  return mieux?.mur ?? null;
}

type Niveau = ReturnType<typeof niveauDe>;

function decale(id: string, objects: ObjectData[], x: Niveau): Reparation {
  const nom = nomDansLaPile(x.objects.find((o) => o.id === id)!, x.objects, solDesMurs(x.walls), x.rooms);
  const neufs = new Map(objects.map((o) => [o.id, o]));
  return reparer('Décaler', `${nom} ${accorder('décalé', nom)}.`, (s) => s.reparer({ objects: s.objects.map((o) => neufs.get(o.id) ?? o) }));
}

/**
 * LA PORTE QU'UN MEUBLE GÊNE : on décale ce qui gêne ; si rien ne peut céder,
 * la porte s'ouvre de l'autre côté. Le sens de la porte vient en second, et
 * le bouton le dit : la personne l'a peut-être choisi.
 */
function* degagerLaPorte(porteId: string, x: Niveau): Generator<Reparation> {
  const sol = solDesMurs(x.walls);
  const genent = meublesQuiBloquent(battantsDesPortes(x.openings, x.walls, x.rooms), x.objects, sol).get(porteId) ?? [];
  let objects: ObjectData[] | null = x.objects;
  for (const id of genent) objects = objects && decalerLeMeuble(id, { ...x, objects }, { porte: porteId });
  if (objects && genent.length === 1) yield decale(genent[0], objects, x);
  else if (objects && genent.length > 1) {
    const neufs = new Map(objects.map((o) => [o.id, o]));
    yield reparer('Décaler', `${genent.length} meubles décalés.`, (s) => s.reparer({ objects: s.objects.map((o) => neufs.get(o.id) ?? o) }));
  }
  // Le pivot qu'on voit, pas celui qu'on a choisi : l'app le range d'elle-même.
  const pivot = pivotsDesBattants(x.openings.filter(bat).map((o) => ({ id: o.id, a: o.a, b: o.b, pivot: o.pivot }))).get(porteId) ?? 'a';
  const autre = pivot === 'a' ? 'b' : 'a';
  const o = x.openings.find((p) => p.id === porteId)!;
  for (const sens of [{ versExterieur: !o.versExterieur, pivot }, { versExterieur: o.versExterieur, pivot: autre }, { versExterieur: !o.versExterieur, pivot: autre }] as const)
    yield reparer('Ouvrir de l’autre côté', 'La porte s’ouvre de l’autre côté.', (s) => s.reparer({ openings: s.openings.map((p) => (p.id === porteId ? { ...p, ...sens } : p)) }));
}

/** Combien de places on essaie pour de bon avant de dire qu'il n'y en a pas. */
const ESSAIS = 8;

function* electrique(c: AReparer, x: Niveau): Generator<Reparation> {
  const { entrees, parts, placement } = placerAuxNiveaux(x.walls, x.rooms, x.fixtures, x.objects);
  const f = x.fixtures.find((k) => k.id === c.fixtureId);
  const cl = x.ceiling.find((k) => k.id === c.ceilingId);
  const ctx = (fixtures: Fixture[], ceiling = x.ceiling, rooms = entrees): ContexteCorrection => ({
    rooms: rooms.map((r) => ({ ...r, interieur: parts.find((p) => p.roomId === r.id)?.labelAt ?? { x: 0, z: 0 } })),
    walls: x.walls, openings: x.openings, objects: x.objects, fixtures, ceiling, id: numeroNeuf,
  });
  const ecrire = (neufs: readonly Fixture[]) => (s: ScanState) => s.reparer({ fixtures: s.fixtures.map((k) => neufs.find((n) => n.id === k.id) ?? k) });
  const nomDe = (id?: string) => x.rooms.find((r) => r.id === id)?.name || 'une autre pièce';
  /** Le même appareil, à la place que la pose automatique choisirait. */
  const ailleurs = (k: Fixture, piece?: string): Fixture | null => {
    const n = corrigerConstat({ type: 'poser', kind: k.kind, height: k.kind === 'tableau' ? undefined : k.height, label: '' }, piece, ctx(x.fixtures.filter((y) => y.id !== k.id)))?.fixtures[0];
    return n ? { ...k, wallId: n.wallId, along: n.along, height: n.height, side: n.side } : null;
  };

  // ---- au plafond
  if (c.code === 'daaf' && cl) {
    // Le dégagement d'abord, puis la pièce la plus logique qui n'en a pas ; jamais dehors.
    const equipees = new Set(x.ceiling.filter((k) => k.kind === 'daaf' && k.id !== cl.id).map((k) => k.roomId));
    const rang = (r: (typeof entrees)[number]) => ({ circulation: 0, sejour: 1, chambre: 2, bureau: 2 })[usageDe(r) as string] ?? 3;
    const rooms = entrees.filter((r) => !['cuisine', 'sdb', 'wc', 'exterieur'].includes(usageDe(r)) && !equipees.has(r.id)).sort((a, b) => rang(a) - rang(b) || b.area - a.area);
    for (const r of rooms) {
      const at = corrigerConstat({ type: 'plafond', kind: 'daaf', label: '' }, r.id, ctx(x.fixtures, x.ceiling.filter((k) => k.id !== cl.id)))?.ceiling[0]?.at;
      if (at) yield reparer('Déplacer', `Détecteur déplacé : ${nomDe(r.id)}.`, (s) => s.reparer({ ceiling: s.ceiling.map((k) => (k.id === cl.id ? { ...k, roomId: r.id, at } : k)) }));
    }
    if (equipees.size > 0) yield reparer('Retirer', 'Détecteur retiré.', (s) => s.removeCeiling(cl.id));
    return;
  }
  // Une file de spots ou un ruban se règle en entier : en pousser un seul la casserait.
  if (c.code === 'volumes' && cl && c.severity === 'alerte' && !cl.trace && !cl.row) {
    const contour = parts.find((p) => p.roomId === cl.roomId)?.surface?.pts ?? [];
    const places: Pt[] = [];
    for (let i = -15; i <= 15; i++) for (let j = -15; j <= 15; j++) places.push({ x: cl.at.x + i * 0.2, z: cl.at.z + j * 0.2 });
    // Hors de tout volume : en volume 2, un autre constat prendrait la place du premier.
    const bonnes = places
      .filter((p) => contour.length > 2 && pointInPolygon(p, contour) && x.ceiling.every((k) => k.id === cl.id || dist(k.at, p) > 0.4))
      .sort((p, q) => dist(p, cl.at) - dist(q, cl.at))
      .filter((at) => volumesDesAppareils(x.walls, x.rooms, [], placement, x.objects, [{ ...cl, at }]).size === 0);
    for (const at of bonnes.slice(0, ESSAIS)) yield reparer('Décaler', 'Appareil décalé.', (s) => s.reparer({ ceiling: s.ceiling.map((k) => (k.id === cl.id ? { ...k, at } : k)) }));
    return;
  }
  if (c.code === 'eclairage' && !f && /deux accès/.test(c.message)) {
    const pose = corrigerConstat({ type: 'plafond', kind: 'detecteur', label: '' }, c.roomId, ctx(x.fixtures));
    if (pose) yield reparer('Poser un détecteur', 'Détecteur de présence posé.', (s) => s.poserDAuto(pose.fixtures, pose.ceiling, pose.liens));
    return;
  }

  // ---- deux RJ45 trop loin l'une de l'autre : la seconde rejoint la première
  if (c.code === 'rj45' && c.roomId && c.severity === 'info') {
    const rj = x.fixtures.filter((k) => /^rj/.test(k.kind) && placement.get(k.id) === c.roomId && !k.group);
    for (const un of rj) for (const k of rj) if (k !== un) for (const de of [0.1, -0.1, 0.2, -0.2]) {
      const n = { ...k, wallId: un.wallId, side: un.side, height: un.height, along: un.along + de };
      if (tient(n, x, [k.id])) yield reparer('Rapprocher', 'Prises RJ45 rapprochées.', ecrire([n]));
    }
    return;
  }
  if (!f) return;
  const piece = placement.get(f.id);

  // ---- au mur
  if (c.code === 'tableau' && x.fixtures.filter((k) => k.kind === 'tableau').length > 1 && !c.roomId) {
    if (c.severity === 'alerte') yield reparer('Retirer', 'Tableau retiré.', (s) => s.removeFixture(f.id));
    return;
  }
  if (c.code === 'tableau' && c.roomId) {
    const n = ailleurs(f);
    if (n) yield reparer('Déplacer', `Tableau déplacé : ${nomDe(fixturePlacement([n], x.walls, entrees).get(n.id))}.`, ecrire([n]));
    return;
  }
  if (c.code === 'cuisson') {
    const cuisine = entrees.find((r) => usageDe(r) === 'cuisine' || r.equipeeCuisine);
    const n = cuisine && ailleurs(f, cuisine.id);
    if (n) yield reparer('Déplacer', `Prise 32 A déplacée : ${nomDe(cuisine.id)}.`, ecrire([n]));
    // Sans cuisine où l'envoyer, c'est une erreur de type : la règle le dit.
    yield reparer('Mettre une prise 16 A', 'Prise 16 A à la place.', ecrire([{ ...f, kind: 'prise', usage: undefined }]));
    return;
  }
  if (c.code === 'eclairage') {
    // Toutes les commandes simples du même point : en changer une seule laisserait l'autre.
    const points = [...x.ceiling, ...x.fixtures].filter((p) => p.commands?.includes(f.id));
    const ids = new Set(points.flatMap((p) => p.commands ?? []));
    yield reparer('Mettre un va-et-vient', 'Va-et-vient posé.', ecrire(x.fixtures.filter((k) => ids.has(k.id) && k.kind === 'inter').map((k) => ({ ...k, kind: 'va' }))));
    return;
  }
  if (c.code === 'pose' && /face extérieure/.test(c.message)) {
    yield reparer('Mettre dans la pièce', 'Appareil mis côté pièce.', ecrire([{ ...f, side: f.side === 1 ? -1 : 1 }]));
    return;
  }
  if (c.severity !== 'alerte' || !['pose', 'volumes', 'surPlan'].includes(c.code ?? '')) return;
  // Sous une même plaque, ils partent ensemble.
  const lot = f.group ? x.fixtures.filter((k) => k.group === f.group) : [f];
  const ids = lot.map((k) => k.id);
  const L = segLength(x.walls.find((w) => w.id === f.wallId)!);
  let essais = 0;
  for (let d = 0.05; d < L && essais < ESSAIS; d += 0.05) {
    for (const s of [1, -1]) {
      const n = lot.map((k) => ({ ...k, along: k.along + d * s }));
      if (!n.every((k) => tient(k, x, ids))) continue;
      if (constatsDePose(x.walls, x.openings, entrees, n).length > 0) continue;
      if (volumesDesAppareils(x.walls, x.rooms, n, new Map(n.map((k) => [k.id, piece ?? ''])), x.objects).size > 0) continue;
      essais++;
      yield reparer('Décaler', 'Appareil décalé.', ecrire(n));
    }
  }
  const n = lot.length === 1 && piece ? ailleurs(f, piece) : null;
  if (n) yield reparer('Décaler', 'Appareil mis sur un autre mur.', ecrire([n]));
}

/** Sur son mur, à dix centimètres des bouts, et sur aucun autre appareil. */
function tient(f: Fixture, x: Niveau, sans: readonly string[]): boolean {
  const w = x.walls.find((k) => k.id === f.wallId);
  if (!w || f.along < 0.1 || f.along > segLength(w) - 0.1) return false;
  return !x.fixtures.some((k) => !sans.includes(k.id) && k.wallId === f.wallId && k.side === f.side && Math.abs(k.along - f.along) < 0.09 && Math.abs(k.height - f.height) < 0.12);
}
