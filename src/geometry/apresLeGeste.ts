/**
 * CE QUI RESTE À RANGER APRÈS UN GESTE SUR LES MURS.
 *
 * Trouvé en tirant des gestes au sort (banc `hasarddesactions`). Chaque geste
 * range bien ce qu'il touche ; ce sont ses CONSÉQUENCES qui restaient de
 * travers : un coin tiré sur le coin d'à côté laissait un mur de zéro
 * centimètre, ou deux murs l'un sur l'autre ; un mur entraîné par son voisin
 * raccourcissait sous sa fenêtre, et la fenêtre restait dans le vide.
 *
 * Ces règles-là ne regardent pas quel geste a eu lieu : seulement le plan
 * d'avant, le plan d'après, et ce qui ne tient plus.
 */
import {
  ECLAT,
  murDeLOuverture,
  niveauDe,
  pointOnSeg,
  segLength,
  souderLesRecouvrements,
  type Pt,
  type WallSeg,
} from './floorplan';

/** Une menuiserie est « sur » un mur jusqu'à cet écart (m) : le scan les pose rarement pile sur l'axe. */
export const SUR_LE_MUR = 0.1;

/** Un mur plus court que cela (m) ne loge pas une menuiserie. */
const PLUS_COURT_LOGIS = 0.3;

/** L'autre face d'un même mur, relevé deux fois (m). */
const DERRIERE = 0.35;

/** Rabotée sous cette largeur (m), une ouverture ne se voit ni ne se touche plus. */
const PORTE_ECRASEE = 0.05;

/**
 * Plus court (m), un mur ne se voit ni ne se touche : la plus petite cote qu'on écrit est le
 * centimètre. Un dixième de millimètre en dessous : un décroché d'un centimètre, voulu, en
 * mesure parfois 9,9999999 après « Redétecter », et la salle de bains penchait.
 */
const MUR_ECRASE = 0.0099;

const meme = (p: Pt, q: Pt, tol = 2e-3) => Math.hypot(p.x - q.x, p.z - q.z) <= tol;

/**
 * CETTE OUVERTURE EST-ELLE PERCÉE DANS CE MUR ? Le plus proche d'elle.
 *
 * Chaque geste prenait toute ouverture à moins de quarante centimètres du mur
 * qu'il bougeait : une porte posée au bout de SON mur, contre l'angle,
 * partait avec le mur d'à côté, et se retrouvait en travers du vide.
 */
export function perceeDans(o: WallSeg, mur: WallSeg, murs: readonly WallSeg[]): boolean {
  const n = niveauDe(o);
  if (niveauDe(mur) !== n) return false;
  const mid = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
  const sien = pointOnSeg(mid, mur.a, mur.b).dist;
  if (sien >= 0.4) return false;
  return !murs.some(
    (w) =>
      w.id !== mur.id && w.type === 'wall' && niveauDe(w) === n && pointOnSeg(mid, w.a, w.b).dist < sien - 0.01,
  );
}

/** Ce mur peut-il passer à moins de `r` du point ? Son rectangle seul : dix fois moins cher que la distance, et jamais « non » à tort. */
export const peutApprocher = (p: Pt, w: WallSeg, r: number): boolean =>
  Math.min(w.a.x, w.b.x) - p.x < r && p.x - Math.max(w.a.x, w.b.x) < r && Math.min(w.a.z, w.b.z) - p.z < r && p.z - Math.max(w.a.z, w.b.z) < r;

/**
 * De combien l'ouverture sort de la maçonnerie : ses deux bouts et son milieu,
 * chacun au mur le plus proche. Une baie à cheval sur deux morceaux d'un même
 * mur (une cloison y bute) est bien dans le mur.
 */
export function horsDuMur(o: WallSeg, murs: readonly WallSeg[]): number {
  const n = niveauDe(o);
  const points = [o.a, o.b, { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }];
  return Math.max(
    ...points.map((p) => {
      let d = Infinity;
      for (const w of murs) {
        if (w.type === 'wall' && niveauDe(w) === n && peutApprocher(p, w, d)) d = Math.min(d, pointOnSeg(p, w.a, w.b).dist);
      }
      return d;
    }),
  );
}

/** Ses deux bouts et son milieu sont-ils dans un mur ? `horsDuMur(o, murs) <= SUR_LE_MUR`, sans chercher le plus proche. */
function dansUnMur(o: WallSeg, murs: readonly WallSeg[]): boolean {
  const n = niveauDe(o);
  const dedans = (p: Pt) => murs.some((w) => w.type === 'wall' && peutApprocher(p, w, SUR_LE_MUR + 1e-9) && niveauDe(w) === n && pointOnSeg(p, w.a, w.b).dist <= SUR_LE_MUR);
  return dedans(o.a) && dedans(o.b) && dedans({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 });
}

/**
 * LES OUVERTURES QUI TIENNENT ENCORE quand des murs s'en vont : celles que les
 * murs restants portent aussi bien qu'avant.
 *
 * On gardait tout ce qui passait à moins de soixante centimètres d'un mur
 * restant : la fenêtre d'une pièce retirée, posée près du refend de la
 * voisine, restait dessinée dans le vide — et comptée au métré.
 */
export function baiesQuiTiennent(
  avant: readonly WallSeg[],
  restants: readonly WallSeg[],
  ouvertures: readonly WallSeg[],
  /** Un mur relevé deux fois, une par face : la porte passe sur celui qui reste. */
  passerAuDouble = true,
): WallSeg[] {
  const tiennent = ouvertures.filter((o) => horsDuMur(o, restants) <= horsDuMur(o, avant) + SUR_LE_MUR);
  if (!passerAuDouble || tiennent.length === ouvertures.length) return tiennent;
  const la = new Set(tiennent);
  return ouvertures.flatMap((o) => {
    if (la.has(o)) return [o];
    const double = restants.find((w) => estSonDouble(o, w, avant));
    if (!double) return [];
    const remise = remettreDans(o, double);
    // Vue des deux faces, elle aussi : l'autre y est déjà.
    const dejaLa = tiennent.some(
      (x) => niveauDe(x) === niveauDe(o) && pointOnSeg({ x: (x.a.x + x.b.x) / 2, z: (x.a.z + x.b.z) / 2 }, remise.a, remise.b).dist < SUR_LE_MUR,
    );
    return dejaLa ? [] : [remise];
  });
}

/**
 * Ce mur longe-t-il l'ouverture, juste derrière, sur toute sa largeur ? Pas si
 * un petit mur relie les deux : c'est alors une gaine, et sa trappe n'a rien à
 * faire dans la façade.
 */
function estSonDouble(o: WallSeg, w: WallSeg, avant: readonly WallSeg[]): boolean {
  if (w.type !== 'wall' || niveauDe(w) !== niveauDe(o)) return false;
  const l = segLength(o) * segLength(w);
  if (l < 1e-9) return false;
  const sinus = Math.abs((o.b.x - o.a.x) * (w.b.z - w.a.z) - (o.b.z - o.a.z) * (w.b.x - w.a.x)) / l;
  if (sinus >= 0.1 || ![o.a, o.b].every((p) => pointOnSeg(p, w.a, w.b).dist < DERRIERE)) return false;
  const n = niveauDe(o);
  const hote = murDeLOuverture(o, avant.filter((m) => niveauDe(m) === n));
  if (!hote) return true;
  const touche = (p: Pt, m: WallSeg) => pointOnSeg(p, m.a, m.b).dist < 0.05;
  return !avant.some(
    (f) =>
      f.type === 'wall' && f.id !== hote.id && f.id !== w.id && niveauDe(f) === n && segLength(f) < DERRIERE + 0.1 &&
      ((touche(f.a, hote) && touche(f.b, w)) || (touche(f.b, hote) && touche(f.a, w))),
  );
}

/** L'ouverture remise dans ce mur : au plus près d'où elle est, sans en dépasser. */
function remettreDans(o: WallSeg, mur: WallSeg): WallSeg {
  const L = segLength(mur);
  const u = { x: (mur.b.x - mur.a.x) / L, z: (mur.b.z - mur.a.z) / L };
  const t = (p: Pt) => (p.x - mur.a.x) * u.x + (p.z - mur.a.z) * u.z;
  const l0 = segLength(o);
  // Plus large que le mur qui reste, elle se rabote (voir `reporterOuverture`).
  const l = l0 > L ? Math.max(Math.min(L * 0.9, L - 0.1), L * 0.5) : l0;
  const c = Math.min(L - l / 2, Math.max(l / 2, (t(o.a) + t(o.b)) / 2));
  const sens = t(o.b) >= t(o.a) ? 1 : -1;
  const en = (k: number): Pt => ({ x: mur.a.x + u.x * k, z: mur.a.z + u.z * k });
  return { ...o, a: en(c - (sens * l) / 2), b: en(c + (sens * l) / 2) };
}

/**
 * LES OUVERTURES QUE LE GESTE A LAISSÉES HORS DE LEUR MUR Y RENTRENT.
 *
 * Seulement celles qui y étaient AVANT : une baie que le scan a posée à côté
 * d'un mur est un relevé, on ne la corrige pas au détour d'un autre geste.
 */
export function ouverturesAuMur(
  avant: readonly WallSeg[],
  apres: readonly WallSeg[],
  ouverturesAvant: readonly WallSeg[],
  ouvertures: WallSeg[],
): WallSeg[] {
  if (avant === apres) return ouvertures;
  const vieilles = new Map(ouverturesAvant.map((o) => [o.id, o]));
  const parId = new Map(apres.map((w) => [w.id, w]));
  let change = false;
  const out: WallSeg[] = [];
  for (const o of ouvertures) {
    const vieille = vieilles.get(o.id);
    // Son mur s'est réduit à quelques centimètres : une porte d'un centimètre n'en est plus une.
    // Sauf si un autre mur passe maintenant là où elle était.
    if (vieille && segLength(o) < PORTE_ECRASEE && segLength(vieille) >= PORTE_ECRASEE) {
      change = true;
      if (horsDuMur(vieille, apres) <= SUR_LE_MUR) out.push(vieille);
    }
    else out.push(remise(o, vieille));
  }
  return change ? out : ouvertures;

  function remise(o: WallSeg, vieille: WallSeg | undefined): WallSeg {
    if (dansUnMur(o, apres)) return o;
    if (!vieille || horsDuMur(vieille, avant) > SUR_LE_MUR) return o;
    // Son mur à elle, s'il est toujours là ; sinon celui qui a pris sa place.
    const n = niveauDe(o);
    const hote = murDeLOuverture(vieille, avant.filter((w) => niveauDe(w) === n));
    let mur = (hote && parId.get(hote.id)) || murDeLOuverture(o, apres.filter((w) => niveauDe(w) === n));
    // Écrasé à quelques centimètres, il ne loge plus rien : le mur qui passe là où elle était.
    if (!mur || segLength(mur) < PLUS_COURT_LOGIS) {
      mur = murDeLOuverture(vieille, apres.filter((w) => niveauDe(w) === n && segLength(w) >= PLUS_COURT_LOGIS));
    }
    /*
      NULLE PART OÙ ALLER : la longueur d'un pan coupé tapée trop grande laissait
      la façade à vingt-sept centimètres, et sa fenêtre d'un mètre quarante deux
      mètres plus loin, dans le vide. Elle se rabote au mur qui lui reste, comme
      tout ce qui n'y loge plus.
    */
    mur ??= (hote && parId.get(hote.id)) ?? null;
    if (!mur || segLength(mur) < PORTE_ECRASEE) return o;
    change = true;
    return remettreDans(o, mur);
  }
}

/**
 * UN MUR QUE LE GESTE RACCOURCIT À QUELQUES MILLIMÈTRES N'EN EST PLUS UN : ses
 * deux bouts ne font qu'un coin, et `mursConfondus` l'emporte. Une longueur
 * tapée amenait le mur voisin cinq millimètres après le coin du refend ; il en
 * restait un mur de cinq millimètres, et deux pièces passaient à « ≈ ». Un mur
 * plus écrasé encore partait déjà, mais le coin restait ouvert d'autant.
 *
 * Le coin se ferme au bout de ce qu'on tient (`tenus` : le mur, ou ceux de la
 * pièce, dont on vient de taper la cote) : elle reste exacte. À défaut, au bout
 * qui n'a pas bougé ; sinon là où arrivent les plus longs murs, qui ne penchent pas.
 */
export function coinsDesEcrases(avant: readonly WallSeg[], apres: WallSeg[], tenus: ReadonlySet<string>): WallSeg[] {
  const vieux = new Map(avant.map((w) => [w.id, w]));
  let murs = apres;
  for (const { id } of apres) {
    const w = murs.find((x) => x.id === id)!;
    const v = vieux.get(id);
    if (w.type !== 'wall' || !v || v === w) continue;
    const l = segLength(w);
    if (l >= MUR_ECRASE || l < 1e-6 || segLength(v) < MUR_ECRASE) continue;
    const ici = (p: Pt, x: WallSeg) => niveauDe(x) === niveauDe(w) && (meme(p, x.a, 1e-3) || meme(p, x.b, 1e-3));
    const tenu = (p: Pt) => murs.some((x) => x.id !== id && tenus.has(x.id) && ici(p, x));
    // Une cote tapée de chaque côté : aucune ne cède.
    if (tenu(w.a) && tenu(w.b)) continue;
    const reste = (p: Pt) => avant.some((x) => ici(p, x));
    const poids = (p: Pt) => murs.reduce((t, x) => t + (x.id !== id && ici(p, x) ? segLength(x) : 0), 0);
    const rang = (p: Pt) => (tenu(p) ? 2e6 : 0) + (reste(p) ? 1e6 : 0) + poids(p);
    const garde = rang(w.a) >= rang(w.b) ? w.a : w.b;
    const perdu = garde === w.a ? w.b : w.a;
    const la = (p: Pt) => (meme(p, perdu, 1e-3) ? { ...garde } : p);
    murs = murs.map((x) => {
      if (x.type !== 'wall' || !ici(perdu, x)) return x;
      return { ...x, a: la(x.a), b: la(x.b) };
    });
  }
  return murs;
}

/**
 * LES MURS QUE LE GESTE A ÉCRASÉS OU POSÉS L'UN SUR L'AUTRE.
 *
 * Tirer un coin sur le coin voisin est un geste naturel — c'est comme cela
 * qu'on efface un décroché. Le mur qui les séparait devenait un point, que
 * rien ne montrait et que rien ne permettait plus de toucher ; ou bien deux
 * murs se recouvraient exactement, comptés deux fois au métré, et retirer
 * l'un laissait l'autre à la même place.
 *
 * `partis` : les murs écrasés. `remplaces` : le mur en trop → celui qui reste.
 * Celui qu'on tient (`tenu`) reste toujours : il est sélectionné à l'écran.
 * On ne regarde que les murs que ce geste a changés : le reste du plan est
 * comme on l'a trouvé.
 */
export function mursConfondus(
  avant: readonly WallSeg[],
  apres: readonly WallSeg[],
  tenu?: string,
): { partis: Set<string>; remplaces: Map<string, string> } {
  const deja = new Set(avant);
  const partis = new Set<string>();
  const remplaces = new Map<string, string>();
  const changes = apres.filter((w) => w.type === 'wall' && !deja.has(w));
  for (const w of changes) if (segLength(w) < ECLAT) partis.add(w.id);
  for (const w of changes) {
    if (partis.has(w.id) || remplaces.has(w.id)) continue;
    const autre = apres.find(
      (v) =>
        v.id !== w.id &&
        v.type === 'wall' &&
        !partis.has(v.id) &&
        !remplaces.has(v.id) &&
        niveauDe(v) === niveauDe(w) &&
        ((meme(v.a, w.a) && meme(v.b, w.b)) || (meme(v.a, w.b) && meme(v.b, w.a))),
    );
    if (autre && w.id === tenu) remplaces.set(autre.id, w.id);
    else if (autre) remplaces.set(w.id, autre.id);
  }
  // Trois murs réunis en un : le premier a pu passer au second, parti à son tour.
  for (const [parti, reste] of remplaces) {
    let fin = reste;
    while (remplaces.has(fin)) fin = remplaces.get(fin)!;
    remplaces.set(parti, fin);
  }
  return { partis, remplaces };
}

/**
 * La liste des murs d'une pièce, une fois les murs confondus réunis. Une
 * pièce qui bordait les DEUX n'est plus bordée par aucun : le mur est
 * maintenant une languette, au bout de laquelle elle fait demi-tour.
 */
export function bordsSansConfondus(
  wallIds: string[],
  { partis, remplaces }: { partis: Set<string>; remplaces: Map<string, string> },
): string[] {
  const vus = new Map<string, number>();
  const ids = wallIds.filter((id) => !partis.has(id)).map((id) => remplaces.get(id) ?? id);
  for (const id of ids) vus.set(id, (vus.get(id) ?? 0) + 1);
  const suite = ids.filter((id) => vus.get(id) === 1);
  // Jamais une pièce sans un seul mur : elle disparaîtrait avec ses meubles.
  return suite.length > 0 ? suite : [...new Set(ids.length > 0 ? ids : wallIds)];
}

/** `v` est-il en partie sur `w`, à 3 cm près, dans le même sens ? Ce que `souderLesRecouvrements` sait fondre. */
export function seRecouvrent(v: WallSeg, w: WallSeg, tol = 0.03): boolean {
  const [l, L] = [segLength(v), segLength(w)];
  if (l < 0.05 || L < 0.05) return false;
  const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
  const hors = (p: Pt) => Math.abs((p.x - w.a.x) * u.z - (p.z - w.a.z) * u.x);
  if (hors(v.a) > tol || hors(v.b) > tol || Math.abs((v.b.x - v.a.x) * u.z - (v.b.z - v.a.z) * u.x) > 0.02 * l) return false;
  const le = (p: Pt) => (p.x - w.a.x) * u.x + (p.z - w.a.z) * u.z;
  return Math.min(L, Math.max(le(v.a), le(v.b))) - Math.max(0, Math.min(le(v.a), le(v.b))) > 0.06;
}

/**
 * Le mur qui cède venait à deux ou trois centimètres de la ligne de l'autre ; ses
 * voisins arrivaient à ses bouts. Ils vont jusqu'à la ligne gardée : laissés là,
 * la pièce s'ouvrait pour un centimètre.
 */
function coinsSuivis(avant: readonly WallSeg[], apres: WallSeg[], cede: WallSeg): WallSeg[] {
  const la = new Set(avant);
  const noeuds = apres.filter((w) => !la.has(w)).flatMap((w) => [w.a, w.b]);
  const suite = (p: Pt): Pt => {
    if (![cede.a, cede.b].some((q) => meme(p, q, 1e-3))) return p;
    let pres: Pt | null = null;
    for (const q of noeuds) if (meme(p, q, 0.035) && (!pres || Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(pres.x - p.x, pres.z - p.z))) pres = q;
    return pres ?? p;
  };
  return apres.map((w) => {
    if (!la.has(w) || w.type !== 'wall' || niveauDe(w) !== niveauDe(cede)) return w;
    const [a, b] = [suite(w.a), suite(w.b)];
    return a === w.a && b === w.b ? w : { ...w, a: { ...a }, b: { ...b } };
  });
}

/**
 * DEUX MURS EN PARTIE L'UN SUR L'AUTRE : un coin rabattu sur le mur d'à côté, un
 * mur allongé par-dessus sa suite. `mursConfondus` ne voyait que les murs qui se
 * couvrent de bout en bout ; il en restait deux sur la part commune. Un seul la
 * garde, celui qu'on tient d'abord. Rend `null` quand il n'y a rien à fondre.
 */
export function fondreLesRecouvrements<R extends { wallIds?: string[]; accents?: Record<string, string> }>(
  avant: readonly WallSeg[],
  apres: WallSeg[],
  rooms: R[],
  tenu?: string,
  /**
   * Une pièce entière glissée ou retaillée garde les cotes de ses voisines : ne
   * se fond que ce qui est pile au même endroit, et du même trait. Un mur relevé
   * (sa face) pris pour un mur dessiné (son axe), c'est sept centimètres.
   */
  pile = false,
): { walls: WallSeg[]; rooms: R[] } | null {
  const tol = pile ? 0.002 : 0.03;
  const autreTrait = (v?: WallSeg, w?: WallSeg) => pile && !!v?.auNu !== !!w?.auNu;
  const deja = new Set(avant);
  let suspects = new Set(apres.filter((w) => w.type === 'wall' && !deja.has(w)).map((w) => w.id));
  let soude = { walls: apres, rooms };
  for (let garde = 0; garde < 50; garde++) {
    const murs = soude.walls.filter((w) => w.type === 'wall');
    let fondu = false;
    for (const w of murs) {
      if (!suspects.has(w.id)) continue;
      for (const v of murs) {
        if (v === w || niveauDe(v) !== niveauDe(w) || autreTrait(v, w)) continue;
        // Celui qui sépare deux pièces reste ; sinon celui qu'on tient.
        // (Le plus long des deux s'écarte au loin d'une ligne que l'autre suit tout du long : c'est alors l'autre.)
        const prefere = !!w.nonSeparateur !== !!v.nonSeparateur ? !!w.nonSeparateur : w.id !== tenu;
        const wCede = (prefere ? seRecouvrent(w, v, tol) : seRecouvrent(v, w, tol)) ? prefere : !prefere;
        if (wCede !== prefere && !(wCede ? seRecouvrent(w, v, tol) : seRecouvrent(v, w, tol))) continue;
        const ids = new Set(soude.walls.map((x) => x.id));
        const suite = souderLesRecouvrements(soude.walls, soude.rooms, new Set([wCede ? w.id : v.id]), tol, (neuf, garde) =>
          autreTrait(murs.find((x) => x.id === neuf), murs.find((x) => x.id === garde)) ? false : {},
        );
        if (suite.walls.length === soude.walls.length && suite.walls.every((x, i) => x === soude.walls[i])) continue;
        // Un morceau neuf peut encore en couvrir un autre.
        suspects = new Set([...suspects, ...suite.walls.filter((x) => !ids.has(x.id)).map((x) => x.id)]);
        soude = { ...suite, walls: coinsSuivis(soude.walls, suite.walls, wCede ? w : v) };
        fondu = true;
        break;
      }
      if (fondu) break;
    }
    if (!fondu) break;
  }
  if (soude.walls === apres) return null;
  /*
    Une pièce que bordaient LES DEUX murs n'est plus bordée par leur part
    commune : elle y fait demi-tour (voir `bordsSansConfondus`).
  */
  const avantFonte = new Map(apres.map((w) => [w.id, w]));
  const neufs = new Map(soude.walls.map((w) => [w.id, w]));
  const suiteDesPieces = soude.rooms.map((r, i) => {
    if (r === rooms[i] || !r.wallIds) return r;
    const siens = (rooms[i].wallIds ?? []).flatMap((id) => avantFonte.get(id) ?? []);
    const bords = r.wallIds.filter((id) => {
      const w = neufs.get(id);
      if (!w) return true;
      const m = { x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 };
      return siens.filter((v) => seRecouvrent(w, v, tol) && pointOnSeg(m, v.a, v.b).dist < 0.03).length < 2;
    });
    const wallIds = bords.length > 2 ? bords : r.wallIds;
    // Le mur peint l'est encore, d'un morceau à l'autre.
    const accents = { ...r.accents };
    for (const id of r.accents ? wallIds : []) {
      const w = neufs.get(id);
      if (!w || accents[id] || avantFonte.get(id) === w) continue;
      const m = { x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 };
      const peint = siens.find((v) => r.accents![v.id] && seRecouvrent(w, v, tol) && pointOnSeg(m, v.a, v.b).dist < 0.03);
      if (peint) accents[id] = r.accents![peint.id];
    }
    return { ...r, wallIds, ...(r.accents ? { accents: Object.fromEntries(Object.entries(accents).filter(([id]) => neufs.has(id))) } : {}) };
  });
  return { walls: soude.walls, rooms: suiteDesPieces };
}
