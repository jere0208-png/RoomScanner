/**
 * LES PROPOSITIONS D'ÉCLAIRAGE — l'éclairagiste qui entre dans la pièce.
 *
 * Demandes du patron (31/12/2026) : « l'app doit réfléchir et proposer un large
 * choix intelligent, symétrie si c'est nécessaire » ; « il faut créer un vrai
 * système intelligent qui doit s'adapter à toute circonstance ».
 *
 * CE N'EST PAS UNE LISTE DE RECETTES. Aucun plan type n'est écrit nulle part ;
 * une pièce qu'on n'a jamais vue se raisonne comme les autres, en quatre temps :
 *
 *   1. COMPRENDRE (`eclairagePiece`) — la pièce devient des FAITS : ce qu'on y
 *      fait et où, les axes que l'œil suit, les yeux couchés ou assis, ce qui
 *      est interdit, jusqu'où descendre, les parties d'une pièce en L.
 *   2. ENGENDRER (`eclairageCouches`) — des COUCHES naissent de ces faits : des
 *      spots, un point qu'on regarde, une solution par activité, une ambiance.
 *      Leurs rangs s'ajustent : centre, écart, nombre, donc toujours égaux.
 *      Ici, on les COMBINE toutes ; les spots s'effacent devant une tâche.
 *   3. JUGER (`eclairageNote`) — des critères nommés, une note, et des défauts
 *      graves dont un seul suffit à écarter l'idée.
 *   4. VARIER (plus bas) — entre deux idées, une DISTANCE. On garde la
 *      meilleure, puis celle qui est bonne ET différente, et ainsi de suite.
 *
 * COMPLÉTER : ce qui est déjà posé peut rester. C'est alors une couche comme une
 * autre, qu'on ne déplace pas ; on cherche ce qui manque autour d'elle.
 *
 * Fonction pure, sans hasard : la même pièce rend les mêmes propositions.
 * AJOUTER UNE CIRCONSTANCE : un besoin de plus dans `lesBesoins`, sa solution
 * dans `lesTaches`. Jamais un cas particulier ici.
 */
import { aligner, deTravers } from './eclairageAligne';
import { aMoitieSurLeRepas, auDebut, lesAmbiances, lesSpots, lesTaches, lesVedettes, luminaire, surTable, type CoucheDeLumiere, type Famille } from './eclairageCouches';
import { eclaireLaPiece, juger, lumiereDe, premierTri, tropPres, type Critere, type Idee, type Jugement, type Lumiere } from './eclairageNote';
import { borne, dist, enMots, lire, Maj, pointInZone, tient, type Besoin, type Lecture, type P, type PieceAEclairer, type PointPropose } from './eclairagePiece';
import type { Pt } from './floorplan';
import { modeleDe, type StyleDeLuminaire } from './luminaires';

export type { Couche, MeubleDePiece, PieceAEclairer, PointPropose } from './eclairagePiece';
export type FamilleDEclairage = Famille;

export interface PropositionDEclairage {
  id: string;
  famille: FamilleDEclairage;
  /** Tout ce qui la compose, dans l'ordre où on le dit. */
  familles: FamilleDEclairage[];
  /** Trois à cinq mots. */
  nom: string;
  /** Une courte phrase : pourquoi ici. */
  raison: string;
  /** 0 à 100. La première proposition est la conseillée ; les suivantes sont bonnes ET différentes. */
  note: number;
  styles: StyleDeLuminaire[];
  points: PointPropose[];
  /** L'éclairement moyen au plan utile (lux), et la part de l'endroit le plus sombre. */
  lux: number;
  creux: number;
  /** D'où vient la note, critère par critère. */
  criteres?: Record<Critere, number>;
  /** Elle s'ajoute aux lampes en place, au lieu de les remplacer. */
  complete?: boolean;
  /** Elle ne pose rien : elle remet d'aplomb ces lampes-là (identifiant, nouvelle place). */
  deplace?: { id: string; at: Pt; angle?: number }[];
}

const TOUS: StyleDeLuminaire[] = ['chaleureux', 'epure', 'naturel', 'industriel', 'chic'];
const MAX_PROPOSITIONS = 14;
/** Combien d'idées passent au jugement fin. */
const FINALISTES = 80;

// ------------------------------------------------------------- 2. combiner

/** Là où l'on mange, là où l'on prépare debout : chacun veut SA lampe, l'une ne remplace pas l'autre. */
const estUnPlateau = (b: Besoin) => b.quoi === 'manger' || b.quoi === 'ilot';
/** Combien de plateaux ces couches éclairent. */
const plateauxServis = (l: Lecture, cs: CoucheDeLumiere[]) => l.besoins.filter((b) => estUnPlateau(b) && cs.some((c) => c.besoin === b || c.sert?.has(b))).length;

/** Les réponses aux activités de la pièce : une solution pour chacune, ou seulement les principales. */
function lots(taches: Map<Besoin, CoucheDeLumiere[]>): CoucheDeLumiere[][] {
  const bs = [...taches.keys()].sort((a, b) => b.poids - a.poids);
  const vont = (a: CoucheDeLumiere, b: CoucheDeLumiere) => !a.points.some((p) => b.points.some((q) => tropPres(p, q) || dist(p.at, q.at) < (p.mur && q.mur ? 0.4 : 0.5)));
  const avec = (depart: CoucheDeLumiere[], parmi: Besoin[]) => {
    const lot = [...depart];
    for (const b of parmi) {
      if (lot.some((c) => c.besoin === b || c.sert?.has(b))) continue;
      const c = taches.get(b)!.find((x) => lot.every((y) => vont(x, y)));
      if (c) lot.push(c);
    }
    return lot;
  };
  const forts = bs.filter((b) => b.poids >= 0.6);
  const out: CoucheDeLumiere[][] = [];
  // Chaque façon de servir l'activité principale ; puis la seconde ; puis chacune seule.
  for (const b of forts.slice(0, 2)) for (const c of taches.get(b)!) out.push(avec([c], forts));
  // Une table ET un îlot : une lampe sur chacun, et rien d'autre à servir. C'est la version sobre.
  const plateaux = bs.filter(estUnPlateau);
  if (plateaux.length > 1) for (const c of taches.get(plateaux[0])!) out.push(avec([c], plateaux));
  if (bs.length > forts.length) out.push(avec([], bs));
  for (const b of bs.slice(0, 5)) out.push([taches.get(b)![0]]);
  out.push([]);
  const vus = new Set<string>();
  // La petite table éclairée, la grande dans l'ombre : personne ne ferait cela.
  const grande = bs.find((b) => b.quoi === 'manger' && b.poids >= 1);
  return out.filter((x) => {
    if (grande && x.some((c) => c.besoin?.quoi === 'manger') && !x.some((c) => c.besoin === grande)) return false;
    const k = x.map((c) => c.cle).sort().join('|');
    return !vus.has(k) && !!vus.add(k);
  });
}

function combiner(l: Lecture, lum: Lumiere, garde: CoucheDeLumiere | null, journal?: (mot: string) => void): Idee[] {
  const taches = lesTaches(l);
  if (garde) {
    for (const b of [...taches.keys()]) if (garde.sert!.has(b)) taches.delete(b);
    // Une solution qui touche une lampe en place n'en est pas une.
    for (const [b, cs] of [...taches]) {
      const bons = cs.filter((c) => !c.points.some((p) => garde.points.some((q) => tropPres(p, q) || dist(p.at, q.at) < 0.45)));
      if (bons.length) taches.set(b, bons);
      else taches.delete(b);
    }
  }
  const T = lots(taches);
  const gene = (a: CoucheDeLumiere, b: CoucheDeLumiere) => a.points.some((p) => b.points.some((q) => tropPres(p, q) || (!!p.mur && !!q.mur && dist(p.at, q.at) < 0.8)));
  const V = [null, ...lesVedettes(l).filter((v) => !garde || !gene(v, garde))];
  const A = [null, ...lesAmbiances(l).filter((a) => !garde || !gene(a, garde))];
  const S = [null, ...lesSpots(l, [...taches.values()].flat())];
  journal?.(`${T.length} lots, ${V.length} vedettes, ${A.length} ambiances, ${S.length} rangs de spots`);

  // Un spot laisse la place à une tâche, à une suspension, au rang qui éclaire le mur.
  const cede = new Map<string, boolean>();
  const place = (s: CoucheDeLumiere, i: number, c: CoucheDeLumiere) => {
    const cle = `${s.cle}#${i}#${c.cle}`;
    let v = cede.get(cle);
    if (v === undefined) {
      const p = s.points[i];
      const b = c.boite;
      v = (!!b && pointInZone(p.at, b, -0.2)) || c.points.some((q) => tropPres(p, q) || (!q.mur && !q.trace && dist(p.at, q.at) < 0.78));
      cede.set(cle, v);
    }
    return v;
  };
  const sommes = new Map<string, Float64Array>();
  const somme = (c: CoucheDeLumiere) => {
    let e = sommes.get(c.cle);
    if (!e) sommes.set(c.cle, (e = lum.somme(c.points)));
    return e;
  };
  const N = lum.total + 1;
  const out: Idee[] = [];
  const vues = new Set<string>();
  for (const t of T) for (const v of V) {
    if (v && t.some((c) => gene(c, v))) continue;
    // Une suspension sur la table, une autre au milieu de la pièce : elles se disputent l'œil. Le salon, lui, a la sienne.
    if (v && v.famille !== 'salon' && t.some((c) => c.boite)) continue;
    for (const a of A) {
      if (a && (t.length > 2 || t.some((c) => gene(c, a)) || (v && gene(v, a)))) continue;
      const socle = [...(garde ? [garde] : []), ...t, ...(v ? [v] : []), ...(a ? [a] : [])];
      const E0 = new Float64Array(N);
      for (const c of socle) { const e = somme(c); for (let i = 0; i < N; i++) E0[i] += e[i]; }
      const pts0 = socle.flatMap((c) => c.points);
      for (const s of S) {
        // Une ambiance, un point qu'on regarde ET une trame, c'est trop pour un seul plafond.
        if (s && a && (v || t.length > 1)) break;
        // Des spots semés selon la forme n'ont pas de rang : autour d'un point central, cela fait du désordre.
        if (s && v && !l.biais && s.cle.startsWith('S:suit')) continue;
        const couches = s ? [...socle, s] : socle;
        if (couches.length === (garde ? 1 : 0) || (!garde && !eclaireLaPiece(l, couches))) continue;
        let points = pts0;
        let E = E0;
        if (s) {
          const restent = s.points.filter((_, i) => !socle.some((c) => place(s, i, c)));
          const total = s.points.length;
          if (restent.length < (total > 3 ? 2 : 1) || restent.length < total * 0.4) continue;
          // Trois angles sur quatre, un tour ouvert : il manque quelque chose, et on ne voit que cela.
          if (restent.length < total * (s.famille === 'angles' ? 1 : s.famille === 'pourtour' ? 0.85 : 0)) continue;
          // Une paire dont il ne reste qu'un spot est une paire cassée.
          if (s.famille === 'paires' && restent.some((p) => !restent.some((q) => q !== p && dist(p.at, q.at) < 0.25))) continue;
          const cle = `${socle.map((c) => c.cle).join('|')}>${restent.map((p) => `${p.at.x.toFixed(1)},${p.at.z.toFixed(1)}`).join(' ')}`;
          if (vues.has(cle)) continue;
          vues.add(cle);
          points = [...pts0, ...restent];
          E = Float64Array.from(E0);
          for (const p of restent) { const e = lum.de(p); for (let i = 0; i < N; i++) E[i] += e[i]; }
        }
        out.push({ couches, points, E });
      }
    }
  }
  return out;
}

// --------------------------------------------------------------- 4. varier

interface Jugee {
  idee: Idee;
  j: Jugement;
}

/** Une idée, prête à être comparée : ses couches par genre, ses points par sorte. */
interface Silhouette {
  cles: string[];
  sortes: string[];
  spots: number[];
  autres: number[];
}
const GENRES = [['S', 0.16], ['V', 0.18], ['T', 0.22], ['A', 0.14]] as const;
function silhouette(i: Idee): Silhouette {
  const cles = GENRES.map(([g]) => i.couches.filter((c) => c.genre === g).map((c) => c.cle).sort().join('|'));
  const xy = (spot: boolean) => i.points.filter((p) => (p.kind === 'spot') === spot).flatMap((p) => [p.at.x, p.at.z]);
  return { cles, sortes: cles.map((c) => c.split(':').slice(0, 2).join()), spots: xy(true), autres: xy(false) };
}
/** Combien il faut marcher des points de l'un à ceux de l'autre, au plus un mètre chacun. */
function marche(a: number[], b: number[]): number {
  let t = 0;
  for (let i = 0; i < a.length; i += 2) {
    let m = 1;
    for (let k = 0; k < b.length; k += 2) {
      const [x, z] = [a[i] - b[k], a[i + 1] - b[k + 1]];
      const d = x * x + z * z;
      if (d < m) m = d;
    }
    t += Math.sqrt(m);
  }
  return t;
}
/**
 * LA DISTANCE ENTRE DEUX IDÉES, de 0 (la même) à 1. Ce qu'elles SONT (un rail
 * n'est pas une trame) et où sont leurs points : ce que l'œil compare. On ne
 * finit pas le calcul dès qu'elle dépasse `assez`.
 */
function distance(a: Silhouette, b: Silhouette, assez = Infinity): number {
  let v = 0;
  for (let g = 0; g < 4; g++) if (a.cles[g] !== b.cles[g]) v += a.cles[g] && a.sortes[g] === b.sortes[g] ? GENRES[g][1] / 2 : GENRES[g][1];
  if (v >= assez) return v;
  const [na, nb] = [(a.spots.length + a.autres.length) / 2, (b.spots.length + b.autres.length) / 2];
  return v + 0.15 * ((marche(a.spots, b.spots) + marche(a.autres, b.autres)) / na + (marche(b.spots, a.spots) + marche(b.autres, a.autres)) / nb);
}

/** Autant de lampes, de la même sorte, aux mêmes places : pour qui regarde, c'est la même idée. */
function jumelles(a: P[], b: P[]): boolean {
  const sorte = (p: P) => (p.kind === 'spot' ? 1 : p.kind === 'mural' ? 2 : p.trace || p.modele.long ? 3 : p.luminaire.descente ? 4 : 5);
  const dans = (x: P[], y: P[]) => x.every((p) => y.some((q) => sorte(p) === sorte(q) && dist(p.at, q.at) < 0.26));
  return a.length === b.length && (dans(a, b) || dans(b, a));
}

/**
 * CE QU'ON POSERAIT CHEZ SOI — la conseillée n'est pas toujours la mieux notée.
 * Presque aussi bonne, elle a moins de trous au plafond, trois sortes de lampes
 * au plus, pas de spots ET de bande LED, et une lampe au-dessus de CHAQUE
 * plateau : la table et l'îlot, pas l'un ou l'autre.
 * Elle ne cède jamais plus de dix points : sobre, pas pauvre.
 */
function commeConseil(l: Lecture, note: number, points: number, familles: string[], servis: number): number {
  const f = new Set(familles);
  const semes = [...f].some((x) => /^(trame|lignes?|angles|paires|pourtour)$/.test(x));
  return note
    - 1.2 * Math.max(0, points - Math.max(5, l.aire / 4))
    - 6 * Math.max(0, f.size - 3)
    - (f.has('corniche') && semes ? 8 : 0)
    + (servis ? 20 * servis : f.has('plan') || f.has('chevets') || f.has('miroir') ? 1.5 : 0);
}

/** La conseillée ; puis, à chaque tour, la meilleure de celles qui ne ressemblent à aucune autre. */
function varier(js: Jugee[], max: number, premiere?: Jugee): Jugee[] {
  const out: Jugee[] = [];
  const faites: Silhouette[] = [];
  /*
    `vu` : à combien d'idées déjà gardées elle a été comparée. Sa valeur ne
    peut que baisser : on ne met à jour que celle qui est en tête, et si elle
    y reste une fois à jour, c'est la bonne. Dix fois moins de calculs.
  */
  const reste = js.map((x) => ({ x, s: null as Silhouette | null, pres: 1, vu: 0, v: x === premiere ? 1e3 : x.j.note }));
  while (reste.length && out.length < max) {
    let k = 0;
    for (let i = 1; i < reste.length; i++) if (reste[i].v > reste[k].v) k = i;
    const r = reste[k];
    r.s ??= silhouette(r.x.idee);
    if (r.vu === faites.length) {
      out.push(r.x);
      faites.push(r.s);
      reste.splice(k, 1);
      continue;
    }
    while (r.vu < faites.length && r.pres >= 0.15) r.pres = Math.min(r.pres, distance(r.s, faites[r.vu++], r.pres));
    if (r.pres < 0.15) reste.splice(k, 1);
    else r.v = r.x.j.note - 26 * Math.max(0, 0.55 - r.pres);
  }
  return out;
}

// ------------------------------------------------------------ dire, habiller

const ORDRE: Record<string, number> = { table: 0, ilot: 1, miroir: 2, chevets: 3, plan: 4, atelier: 5, bureau: 6, rangement: 7, lecture: 8, salon: 9, centre: 10, rail: 10, trait: 10, lavage: 11 };
/** Une table où rien ne peut pendre : ses lampes sont des spots (voir `spotsDuPlateau`). */
const enSpots = (c: CoucheDeLumiere) => (c.famille === 'table' || c.famille === 'ilot') && c.cle.endsWith(':spots');
const rangDe = (c: CoucheDeLumiere) => ORDRE[c.famille] ?? (c.genre === 'S' ? 12 : 13);

/**
 * Son nom court, quand elle n'est pas seule : TOUJOURS UNE LAMPE, et l'endroit si la lampe seule ne le dit pas. Un lieu
 * (« plan de travail », « centre ») ne dit rien à qui choisit une lampe : relevé de deux lecteurs neufs sur deux.
 */
function court(c: CoucheDeLumiere, n: number): string {
  if (c.genre === 'S') {
    if (c.famille === 'angles') return 'un spot par angle';
    if (c.famille === 'paires') return n / 2 === 1 ? 'une paire de spots' : `${enMots(n / 2)} paires de spots`;
    if (c.famille === 'pourtour') return 'spots tout autour';
    return n === 1 ? 'un spot' : `${enMots(n)} spots`;
  }
  if (c.famille === 'centre') return c.points.length > 1 ? c.nom.replace(' en rangs', '') : c.cle.startsWith('V:suspension') ? 'suspension' : 'plafonnier';
  if (c.famille === 'salon') return 'suspension au séjour';
  if (c.famille === 'rail') return 'rail de spots';
  if (c.famille === 'trait') return 'ligne lumineuse';
  if (c.famille === 'corniche') return 'ruban lumineux';
  if (c.famille === 'appliques') return c.nom.replace(/ au mur$/, '');
  if (c.cle.startsWith('T:douche')) return 'spot de douche';
  if (enSpots(c)) return `${n > 1 ? 'spots' : 'spot'} ${c.famille === 'ilot' ? 'd’îlot' : 'de table'}`;
  if (c.famille === 'table' || c.famille === 'ilot' || (c.famille === 'bureau' && c.points.some((p) => p.kind !== 'spot'))) return c.nom.replace(/ sur l.*/, '');
  // Une couche allégée en route dit ce qu'il en reste.
  return n === 1 ? c.nom.replace(/^spots/, 'spot') : c.nom;
}

/** Ce que l'œil voit d'abord : c'est cela que dit le nom. */
const vu = (c: CoucheDeLumiere) =>
  c.famille === 'table' || c.famille === 'ilot' ? 6 : c.genre === 'V' ? 5 : c.famille === 'corniche' ? 4.5 : c.genre === 'S' ? 3 : c.famille === 'miroir' || c.famille === 'plan' ? 3.5 : c.genre === 'A' ? 2.8 : c.famille === 'chevets' ? 2.6 : 2;

/** Les couches neuves, dans l'ordre où on les dit, avec leur nom court. */
function couchesDites(i: Idee): { c: CoucheDeLumiere; mot: string; n: number }[] {
  const cs = i.couches.filter((c) => c.genre !== 'X').sort((a, b) => rangDe(a) - rangDe(b));
  return cs.map((c) => {
    const n = c.points.filter((p) => i.points.includes(p)).length;
    return { c, n, mot: court(c, n) };
  });
}

/** Un nom qu'aucune autre idée n'a pris ; sinon `null` : deux idées du même nom sont la même pour qui lit. */
function nommer(i: Idee, pris: Set<string>): string | null {
  const cs = couchesDites(i);
  const essais: string[] = [];
  const entier = ({ c, n, mot }: (typeof cs)[number]) => (c.genre === 'S' && n !== c.points.length ? mot : c.nom);
  const surTable = cs[0].c.famille === 'table' || cs[0].c.famille === 'ilot';
  if (cs.length === 1) essais.push(entier(cs[0]));
  else {
    // Deux endroits, un seul mot : « suspensions », ou « lampes » s'il s'y trouve une barre.
    const pendues = cs.filter((x) => ['table', 'ilot', 'salon'].includes(x.c.famille));
    const mot = pendues.some((x) => x.c.cle.endsWith('barre') || enSpots(x.c)) ? 'lampes' : 'suspensions';
    const reste = cs.filter((x) => !pendues.includes(x)).sort((x, y) => vu(y.c) - vu(x.c))[0];
    if (surTable && pendues.length > 1) {
      const [ilot, table, salon] = ['ilot', 'table', 'salon'].map((q) => pendues.filter((x) => x.c.famille === q).length);
      if (salon) essais.push(`${mot} ${ilot ? 'à l’îlot' : 'à table'} et au séjour`);
      if (table > 1) essais.push(...(reste ? [`${mot} de table et ${reste.mot}`] : []), `${mot} sur deux tables`);
      if (ilot && table) essais.push(...(reste ? [`${mot} et ${reste.mot}`] : []), `${mot} sur la table et l’îlot`);
    }
    // Les deux couches qu'on voit le plus ; puis d'autres paires, si ce nom est pris.
    const paires = cs.flatMap((a, k) => cs.slice(k + 1).map((b) => ({ a, b, v: vu(a.c) + vu(b.c) }))).sort((x, y) => y.v - x.v);
    for (const { a, b } of paires.slice(0, 1)) essais.push(...(surTable ? [`${entier(a)} et ${b.mot}`] : []), `${a.mot} et ${b.mot}`);
    if (cs.length > 2) essais.push(`${cs[0].mot}, ${cs[1].mot} et ${cs[2].mot}`);
    if (surTable && cs.length === 2) essais.push(entier(cs[0]));
    for (const { a, b } of paires.slice(1)) essais.push(`${a.mot} et ${b.mot}`);
  }
  for (const e of essais) {
    if (/^(.+) et \1$/.test(e)) continue;
    // « Spots de cuisine et quatre spots » se lit deux fois la même chose : « et quatre autres ».
    if (/^suspension et suspension/.test(e)) continue;
    const nom = Maj(e.replace(/(suspensions?\b.*) et suspension au séjour$/, '$1 et une au séjour').replace(/^(spots? [^,]*) et (\S+) spot(s?)$/, '$1 et $2 autre$3'));
    const mots = nom.split(' ').length;
    if (nom.length <= 42 && mots >= 2 && mots <= 7 && !pris.has(nom)) return nom;
  }
  return null;
}

/** Ce qu'une couche ajoute, dit à qui n'a jamais choisi une lampe : combien, et où. */
function enClair({ c, n }: { c: CoucheDeLumiere; n: number }, toutes: CoucheDeLumiere[]): string {
  const spots = n === 1 ? 'un spot' : `${enMots(n)} spots`;
  const lampes = n === 1 ? 'une suspension' : `${enMots(n)} suspensions`;
  switch (c.famille) {
    case 'table': case 'ilot': return `${c.cle.endsWith('barre') ? 'une barre lumineuse' : enSpots(c) ? spots : lampes} au-dessus ${c.famille === 'ilot' ? 'de l’îlot' : !/^T:[a-z]+2:/.test(c.cle) ? 'de la table' : toutes.some((x) => x !== c && [x.besoin, ...(x.sert ?? [])].some((b) => b?.quoi === 'manger')) ? 'de l’autre table' : 'd’une des deux tables'}`;
    case 'bureau': return `${c.points.every((p) => p.kind === 'spot') ? spots : c.cle.endsWith('barre') ? 'une barre lumineuse' : lampes} au-dessus du bureau`;
    case 'salon': return 'une suspension au séjour';
    case 'plan': return `${spots} sur le plan de travail`;
    case 'rangement': return `${spots} devant ${c.nom.endsWith('bibliothèque') ? 'la bibliothèque' : 'les placards'}`;
    case 'atelier': return `${spots} au-dessus ${c.cle.includes('linge') ? 'des machines' : 'de l’établi'}`;
    case 'chevets': return (c.sert?.size ?? 0) > 1 ? (n > 1 ? 'une lampe près de chaque lit' : 'une lampe entre les deux lits') : n > 1 ? 'une lampe de chaque côté du lit' : 'une lampe près du lit';
    case 'miroir': return c.cle === 'T:douche' ? 'un spot dans la douche' : c.cle.endsWith('cotes') ? 'une applique de chaque côté du miroir' : c.cle.endsWith('dessus') ? 'une réglette au-dessus du miroir' : `${spots} devant le miroir`;
    case 'lecture': return 'une applique près du fauteuil';
    case 'lavage': return `${spots} vers le mur`;
    case 'corniche': return 'un ruban lumineux tout autour du plafond';
    case 'rail': return 'un rail de spots au plafond';
    case 'trait': return 'une ligne lumineuse au plafond';
    case 'appliques': return n === 1 ? 'une applique au mur' : `${enMots(n)} appliques aux murs`;
    case 'angles': return 'un spot dans chaque angle';
    case 'pourtour': return `${spots} tout autour`;
    case 'paires': return n === 2 ? 'deux spots côte à côte' : `${enMots(n / 2)} paires de spots`;
    case 'centre': return `${n === 1 ? 'un' : enMots(n)} ${c.cle.startsWith('V:suspension') ? (n === 1 ? 'suspension' : 'suspensions') : n === 1 ? 'plafonnier' : 'plafonniers'}`.replace('un suspension', 'une suspension');
    default: return n === 1 ? 'un spot au plafond' : `${spots} au plafond`;
  }
}

/** « Bande LED » est un mot de métier : on ne le dit qu'à qui a allumé le mode Électricité. */
export const enElectricien = (mots: string): string =>
  mots.replace(/\bun ruban lumineux/g, 'une bande LED').replace(/\bUn ruban lumineux/g, 'Une bande LED').replace(/\bruban lumineux/g, 'bande LED').replace(/\bRuban lumineux/g, 'Bande LED');

/** Seule, une couche dit pourquoi elle est là ; à plusieurs, chacune dit ce qu'elle pose et où. Rien n'est caché. */
function expliquer(i: Idee, j: Jugement): string {
  const cs = couchesDites(i);
  const mots = cs.map((x) => enClair(x, i.couches));
  const dit = cs.length === 1 ? cs[0].c.phrase : `${mots.slice(0, -1).join(', ')} et ${mots[mots.length - 1]}`;
  return `${Maj(dit)}.${j.douce && !i.couches.some((c) => c.genre === 'X') ? ' Lumière douce.' : ''}`;
}

/** Les mêmes places, d'autres luminaires : `k` est leur rang dans l'ordre du goût. */
function habiller(l: Lecture, i: Idee, style: StyleDeLuminaire, k: number): Idee | null {
  const neufs = new Map<P, P>();
  for (const p of i.points) {
    if (i.couches.some((c) => c.genre === 'X' && c.points.includes(p))) { neufs.set(p, p); continue; }
    const f = luminaire(l, p.role, p.voulu, style, p.kind === 'spot' ? 0 : k);
    if (!f || (p.kind === 'dcl' && !tient(i.couches.some((c) => c.besoin?.plateau && c.points.includes(p)) ? surTable(l) : l, p.at, p.role === 'centre' ? 'suspension' : 'plafonnier', f.d, i.couches.some((c) => c.famille === 'salon' && c.points.includes(p))))) return null;
    // Un autre modèle est parfois plus large.
    if (i.couches.some((c) => c.famille === 'salon' && c.points.includes(p)) && aMoitieSurLeRepas(l, p.at, f.d / 2)) return null;
    neufs.set(p, { ...p, luminaire: { ...f.lum }, modele: f.m });
  }
  return {
    couches: i.couches.map((c) => ({ ...c, points: c.points.map((p) => neufs.get(p) ?? p) })),
    points: i.points.map((p) => neufs.get(p)!),
    E: i.E,
  };
}

// ----------------------------------------------------------------- l'entrée

export interface OptionsDePropositions {
  style?: StyleDeLuminaire;
  /** Garder les lampes en place (`piece.deja`) et proposer ce qui manque. */
  completer?: boolean;
  max?: number;
  /** Au banc : comment il raisonne, et pourquoi une idée est écartée. */
  journal?: (mot: string) => void;
}

const coucheDe = (i: Idee, p: P) => i.couches.find((c) => c.points.includes(p));

export function proposerEclairage(piece: PieceAEclairer, options: OptionsDePropositions = {}): PropositionDEclairage[] {
  const l = lire(piece, options.style);
  if (!l) return [];
  const garde = options.completer ? enPlace(l) : null;
  if (options.completer && !garde) return [];
  auDebut();
  const lum = lumiereDe(l);
  const { journal } = options;
  journal?.(`besoins : ${l.besoins.map((b) => `${b.quoi} ${b.poids}`).join(', ') || 'aucun'} ; axes : ${l.axes.map((a) => `${a.quoi} ${a.cle}=${a.v.toFixed(2)}`).join(', ')}`);

  const triees = combiner(l, lum, garde, journal).map((idee) => ({ idee, t: premierTri(l, lum, idee) }));
  if (journal) for (const { idee, t } of triees) if (t.grave) journal(`écartée : ${idee.couches.map((c) => c.nom).join(' + ')} — ${t.grave}`);
  const parGout = (a: (typeof triees)[number], b: (typeof triees)[number]) => b.t.partiel - a.t.partiel;
  let saines = triees.filter((x) => !x.t.grave).sort(parGout);
  // Une pièce difficile : plutôt une idée un peu sombre, dite comme telle, que les mains vides.
  if (saines.length < 5) saines = [...saines, ...triees.filter((x) => x.t.faible && (saines.length < 3 || x.t.creux > 0.22)).sort(parGout).slice(0, 8).map((x) => ({ ...x, t: { ...x.t, grave: null, douce: true, partiel: x.t.partiel - 10 } }))];
  journal?.(`${triees.length} idées composées, ${saines.length} éclairent la pièce`);
  // Au jugement fin : les meilleures, et la meilleure de chaque sorte, pour ne pas n'avoir que des sœurs.
  const sorte = (i: Idee) => i.couches.map((c) => c.cle.split(':').slice(0, 2).join(':')).sort().join('|');
  const sortes = new Set<string>();
  const finales = saines.filter(({ idee }, i) => {
    const s = sorte(idee);
    const neuve = !sortes.has(s);
    sortes.add(s);
    return i < FINALISTES || (neuve && sortes.size < FINALISTES);
  });
  const jugees = finales.map(({ idee, t }) => ({ idee, j: juger(l, lum, idee, t) })).filter((x) => !x.j.grave).sort((a, b) => b.j.note - a.j.note);
  // Compléter, c'est faire mieux que ce qui est là.
  let bonnes = jugees;
  if (garde) {
    const seule: Idee = { couches: [garde], points: garde.points, E: lum.somme(garde.points) };
    const j = juger(l, lum, seule, premierTri(l, lum, seule));
    if (!j.grave) bonnes = jugees.filter((x) => x.j.note > j.note + 1);
  }

  // Au banc : une table sans lampe, à quelle étape l'a-t-elle perdue ?
  if (journal) for (const b of l.besoins.filter(estUnPlateau)) {
    const n = (is: Idee[]) => is.filter((i) => plateauxServis({ ...l, besoins: [b] }, i.couches)).length;
    journal(`plateau ${b.meuble!.cx.toFixed(2)};${b.meuble!.cz.toFixed(2)} : ${n(triees.map((x) => x.idee))} composées, ${n(saines.map((x) => x.idee))} claires, ${n(finales.map((x) => x.idee))} finales, ${n(bonnes.map((x) => x.idee))} bonnes`);
  }
  const pris = new Set<string>();
  const usages = new Map<string, number>();
  const posees: P[][] = [];
  const out: PropositionDEclairage[] = [];
  const servis = new Map<PropositionDEclairage, number>();
  const travers = new Set<PropositionDEclairage>();
  const voulu = options.max ?? MAX_PROPOSITIONS;
  const bas = (bonnes[0]?.j.note ?? 0) - 9;
  const conseil = ({ idee, j }: Jugee) => (j.note < bas ? -1e3 : 0) + commeConseil(l, j.note, idee.points.length, idee.couches.filter((c) => c.genre !== 'X').map((c) => c.famille), plateauxServis(l, idee.couches));
  const premiere = bonnes.reduce<Jugee | undefined>((k, x) => (!k || conseil(x) > conseil(k) ? x : k), undefined);
  for (const { idee, j } of varier(bonnes, voulu + 14, premiere)) {
    if (out.length >= voulu) break;
    /*
      LE STYLE : celui qu'on a choisi, ou celui du logement ; alors c'est le
      modèle qui change d'une idée à l'autre. Sans style, chaque idée montre le
      sien : on choisit en regardant.
    */
    const tour = out.length;
    let vetue = idee;
    let jv = j;
    for (const style of l.style ? [l.style] : TOUS.map((_, d) => TOUS[(tour + d) % TOUS.length])) {
      const roles = [...new Set(idee.points.filter((p) => p.kind !== 'spot').map((p) => `${style}${p.role}`))];
      const k = roles.reduce((t, c) => Math.max(t, usages.get(c) ?? 0), 0);
      const juste = (essai: Idee | null): Jugee | null => {
        if (!essai) return null;
        const neuve = { ...essai, E: lum.somme(essai.points) };
        const essaye = premierTri(l, lum, neuve);
        const t = essaye.faible && j.douce ? { ...essaye, grave: null, douce: true } : essaye;
        const jj = t.grave ? null : juger(l, lum, neuve, t);
        if (!jj || jj.grave || neuve.points.some((p, a) => neuve.points.some((q, b) => b > a && coucheDe(neuve, p) !== coucheDe(neuve, q) && tropPres(p, q)))) return null;
        return { idee: neuve, j: jj };
      };
      const bonne = juste(habiller(l, idee, style, k) ?? habiller(l, idee, style, 0));
      if (!bonne) continue;
      // Un rang presque en face d'une lampe se met en face, si l'idée n'y perd rien.
      const droite = juste(aligner(l, bonne.idee));
      const garder = droite && droite.j.note >= bonne.j.note - 4 ? droite : bonne;
      [vetue, jv] = [garder.idee, garder.j];
      for (const c of roles) usages.set(c, k + 1);
      break;
    }
    // Sous deux noms, la même chose au plafond : on n'en montre qu'une.
    if (posees.some((x) => jumelles(x, vetue.points))) { journal?.(`${vetue.couches.map((c) => c.nom).join(' + ')} : jumelle d’une autre`); continue; }
    const nom = nommer(vetue, pris);
    if (!nom) { journal?.(`${vetue.couches.map((c) => c.nom).join(' + ')} : même nom qu’une autre`); continue; }
    pris.add(nom);
    posees.push(vetue.points);
    const dites = couchesDites(vetue).map((x) => x.c);
    out.push({
      id: '', famille: dites[0].famille, familles: dites.map((c) => c.famille), nom, raison: expliquer(vetue, jv), note: jv.note, styles: TOUS, lux: jv.lux, creux: jv.creux, criteres: jv.criteres,
      points: vetue.points.filter((p) => !garde?.points.includes(p)).map((p) => auPlan(l, p, garde ? 1 : jv.fort)),
      ...(garde ? { complete: true } : {}),
    });
    servis.set(out[out.length - 1], plateauxServis(l, vetue.couches));
    // Une pièce ronde ou hachée n’a pas de ligne : rien n’y est « de travers ».
    if (l.contour.length <= 8 && deTravers(vetue.points)) travers.add(out[out.length - 1]);
  }
  // L'ordre du choix : la meilleure, puis la meilleure des autres. Trois sœurs ne se suivent pas en tête.
  const plancher = Math.max(0, ...out.map((p) => p.note)) - 10;
  const rang = (p: PropositionDEclairage) => (p.note < plancher ? -1e3 : 0) + commeConseil(l, p.note, p.points.length, p.familles, servis.get(p)!) - (travers.has(p) ? 4 : 0);
  const tete = out.reduce((k, p, i) => (rang(p) > rang(out[k]) ? i : k), 0);
  if (out.length) out.unshift(...out.splice(tete, 1));
  return out.map((p, i) => ({ ...p, id: `${garde ? 'plus-' : ''}${p.famille}-${i}` }));
}

/** Du repère de la pièce à celui du plan, sans ce qui n'a servi qu'à réfléchir. */
function auPlan(l: Lecture, { modele: _m, role: _r, voulu: _v, ...p }: P, fort: number): PointPropose {
  const [cos, sin] = [Math.cos(l.angle), Math.sin(l.angle)];
  return {
    ...p,
    at: l.monde(p.at),
    luminaire: {
      ...p.luminaire,
      ...(p.luminaire.angle !== undefined ? { angle: p.luminaire.angle + l.angle } : {}),
      ...(fort < 1 ? { intensite: fort } : {}),
    },
    ...(p.trace ? { trace: p.trace.map(l.monde) } : {}),
    ...(p.mur ? { mur: { hauteur: p.mur.hauteur, nx: p.mur.nx * cos - p.mur.nz * sin, nz: p.mur.nx * sin + p.mur.nz * cos } } : {}),
  };
}

/** CE QUI EST DÉJÀ POSÉ, vu comme une couche : et les activités qu'il sert déjà. */
function enPlace(l: Lecture): CoucheDeLumiere | null {
  const points = (l.piece.deja ?? []).flatMap((d): P[] => {
    const modele = modeleDe(d.luminaire.modele);
    if (!modele) return [];
    return [{
      ...d, at: l.loc(d.at), modele, role: 'spot', voulu: {},
      luminaire: { ...d.luminaire, ...(d.luminaire.angle !== undefined ? { angle: d.luminaire.angle - l.angle } : {}) },
      ...(d.trace ? { trace: d.trace.map(l.loc) } : {}),
    }];
  });
  if (!points.length) return null;
  const sert = new Set(l.besoins.filter((b) => {
    const boite = b.plateau?.m.boite;
    return points.some((p) => (boite ? !p.mur && !p.trace && pointInZone(p.at, boite, -0.05) : b.cibles.some((c) => dist(c, p.at) < (p.mur ? 0.75 : 0.5))));
  }));
  return { cle: 'X', genre: 'X', famille: 'centre', points, soin: 0.9, nom: 'ce qui est posé', phrase: '', sert };
}

/**
 * REMETTRE D'APLOMB — la table a bougé, la suspension est restée. On ne bouge
 * rien tout seul : on le PROPOSE. Ne concerne que ce qui pend au-dessus d'une
 * table ou d'un îlot, et qui en était manifestement le luminaire.
 */
export function remettreDAplomb(piece: PieceAEclairer): PropositionDEclairage | null {
  const l = lire(piece);
  if (!l) return null;
  const bas = (piece.deja ?? []).filter((d) => d.kind === 'dcl' && (d.luminaire.descente ?? 0) > 0 && l.H - d.luminaire.descente! < 1.95).map((d) => ({ d, at: l.loc(d.at) }));
  const plateaux = l.besoins.filter((b) => b.plateau && b.quoi !== 'travailler');
  if (!bas.length || !plateaux.length) return null;
  const deplace: NonNullable<PropositionDEclairage['deplace']> = [];
  const points: PointPropose[] = [];
  let ou = '';
  for (const b of plateaux) {
    const t = b.plateau!;
    const a = bas.filter(({ at }) => plateaux.reduce((m, q) => (dist(q.c, at) < dist(m.c, at) ? q : m)) === b && dist(b.c, at) < t.L / 2 + 1.6);
    if (!a.length) continue;
    const c = { x: a.reduce((s, q) => s + q.at.x, 0) / a.length, z: a.reduce((s, q) => s + q.at.z, 0) / a.length };
    const u = a.length > 1 ? { x: a[a.length - 1].at.x - a[0].at.x, z: a[a.length - 1].at.z - a[0].at.z } : null;
    const L = u ? Math.hypot(u.x, u.z) || 1 : 1;
    // Le rang suit aussi le sens de la table, si elle a tourné.
    const sensDuLong = Math.atan2(t.u.z, t.u.x);
    const tourne = u ? Math.abs((u.x * t.u.z - u.z * t.u.x) / L) > 0.05 : a[0].d.luminaire.angle !== undefined && Math.abs(Math.sin(a[0].d.luminaire.angle - l.angle - sensDuLong)) > 0.05;
    if (dist(c, b.c) < 0.05 && !tourne) continue;
    const sens = u && u.x * t.u.x + u.z * t.u.z < 0 ? -1 : 1;
    const pas = u ? borne(L / (a.length - 1), 0, (t.L - 0.3) / (a.length - 1)) : 0;
    a.forEach(({ d }, i) => {
      const k = (i - (a.length - 1) / 2) * pas * sens;
      const at = l.monde({ x: b.c.x + t.u.x * k, z: b.c.z + t.u.z * k });
      const angle = d.luminaire.angle !== undefined ? sensDuLong + l.angle : undefined;
      deplace.push({ id: d.id, at, ...(angle !== undefined ? { angle } : {}) });
      points.push({ kind: d.kind, luminaire: d.luminaire, couche: d.couche, at, ...(angle !== undefined ? { luminaire: { ...d.luminaire, angle } } : {}) });
    });
    ou = ou || (b.quoi === 'ilot' ? 'l’îlot' : 'la table');
  }
  if (!deplace.length) return null;
  return {
    id: 'aplomb', famille: 'table', familles: ['table'], nom: `Recentrer sur ${ou}`, raison: `${Maj(ou)} a bougé : ${deplace.length > 1 ? 'les suspensions reviennent' : 'la suspension revient'} juste au-dessus.`,
    note: 100, styles: TOUS, points, lux: 0, creux: 0, complete: true, deplace,
  };
}
