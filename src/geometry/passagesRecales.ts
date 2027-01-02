/**
 * CHAQUE PASSAGE REMIS SUR LES PRÉCÉDENTS, avant que les murs se réunissent.
 *
 * Deux pièces scannées l'une après l'autre ont la même origine, mais ARKit a
 * dérivé entre les deux : quelques centimètres, un degré ou deux. La cloison
 * vue des deux côtés prenait cette dérive pour son épaisseur, et la pièce
 * tournée se fermait mal.
 *
 * Trois preuves, et elles seules : deux faces d'une cloison sont parallèles ; la
 * porte vue des deux côtés est la même porte ; le mur revu en revenant est le
 * même mur. Tout le passage tourne et glisse d'un bloc : ses cotes ne changent
 * pas. Sans preuve, il reste où il est ; si elles se contredisent, `contredit` le
 * dit, et la pièce va à côté.
 */
import type { ObjectData, ScanResult, SurfaceData, VolumeReleve } from 'react-native-room-scan';
import { pointInPolygon } from './appearance';
import { detectRooms, pointOnSeg, segLength, souderLesMurs, toSegment, type Pt, type WallSeg } from './floorplan';

/** Au-delà, ce n'est plus une dérive : on ne touche à rien. */
const TOUR_MAX = (6 * Math.PI) / 180;
const PAS_MAX = 0.3;
/** En deçà, c'est le bruit du relevé. */
const TOUR_MIN = (0.4 * Math.PI) / 180;
const PAS_MIN = 0.015;
/** Un mur a deux faces, à cela près (m). */
const MUR_MAX = 0.45;
/** Une porte seule ne dit pas plus : à trente centimètres, c'est peut-être le placard d'à côté. */
const PORTE_SEULE = 0.1;
/** Une cloison courante (m). En deçà ou au-delà, c'est peut-être la dérive, et rien ne les distingue. */
const CLOISON = [0.03, 0.2] as const;
/** Deux faces qui se touchent à cela près ne laissent pas de cloison (m) ; et un mur revu en entier a la même longueur, à cela près. */
const [CROISEES, USUELLE, MEME_LONGUEUR] = [0, 0.07, 0.05];
/** Deux murs de côté dans le même alignement (m). */
const ALIGNES = 0.08;
/** Un mur qui dépasse sa pièce d'autant est celui d'une autre (m). */
const DEPASSE = 0.5;
/** Un mur entrevu par la porte, puis lu de dedans : le même endroit, à cela près (m). */
const ENTREVUE = 0.03;
/** Le chemin passe la porte quand il en sort d'autant de chaque côté (m) ; deux de ses points sont plus près que cela. */
const [DE_CHAQUE_COTE, PAS_DU_CHEMIN] = [0.15, 0.6];
/** L'écart type d'un mur lu, d'une porte lue, et de ce qu'ARKit dérive d'une pièce à l'autre (m). */
const [BRUIT_MUR, BRUIT_PORTE, DERIVE] = [0.01, 0.02, 0.05];

interface Lot {
  murs: WallSeg[];
  baies: WallSeg[];
  /** De quel côté chaque mur a sa pièce (normale unitaire) ; absent : ce n'est pas un mur de la pièce du passage. */
  dedans: Map<string, Pt>;
  /** De même, pour ceux de la pièce d'avant, revus : le coin qu'ils font ensemble le dit. */
  revus: Map<string, Pt>;
  /** Le tour de ses pièces fermées. */
  contours: Pt[][];
}
/** Un tour autour de `c`, puis un pas. */
interface Pose { angle: number; c: Pt; d: Pt }

const unite = (w: WallSeg): Pt => {
  const l = segLength(w) || 1;
  return { x: (w.b.x - w.a.x) / l, z: (w.b.z - w.a.z) / l };
};
const scal = (p: Pt, q: Pt) => p.x * q.x + p.z * q.z;
const moins = (p: Pt, q: Pt): Pt => ({ x: p.x - q.x, z: p.z - q.z });
const milieu = (w: WallSeg): Pt => ({ x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 });
const normale = (u: Pt): Pt => ({ x: -u.z, z: u.x });
const placer = ({ angle, c, d }: Pose, p: Pt): Pt => {
  const [cs, sn, v] = [Math.cos(angle), Math.sin(angle), moins(p, c)];
  return { x: c.x + d.x + v.x * cs - v.z * sn, z: c.z + d.z + v.x * sn + v.z * cs };
};
const bouger = (pose: Pose, l: Lot): Lot => {
  const seg = (w: WallSeg) => ({ ...w, a: placer(pose, w.a), b: placer(pose, w.b) });
  const tour: Pose = { angle: pose.angle, c: { x: 0, z: 0 }, d: { x: 0, z: 0 } };
  const tourner = (m: Map<string, Pt>) => new Map([...m].map(([id, n]) => [id, placer(tour, n)]));
  return {
    murs: l.murs.map(seg), baies: l.baies.map(seg), dedans: tourner(l.dedans), revus: tourner(l.revus),
    contours: l.contours.map((k) => k.map((p) => placer(pose, p))),
  };
};
/** D'où venait ce point, avant que son passage bouge. */
const reprendre = ({ angle, c, d }: Pose, q: Pt): Pt =>
  placer({ angle: -angle, c, d: { x: 0, z: 0 } }, { x: q.x - d.x, z: q.z - d.z });

/** Les bornes de `w` le long de `u`, depuis `o`. */
const bornes = (w: WallSeg, o: Pt, u: Pt): [number, number] => {
  const [s, t] = [scal(moins(w.a, o), u), scal(moins(w.b, o), u)];
  return s < t ? [s, t] : [t, s];
};
const commun = (v: WallSeg, w: WallSeg): number => {
  const u = unite(w);
  const [[a, b], [c, d]] = [bornes(v, w.a, u), bornes(w, w.a, u)];
  return Math.min(b, d) - Math.max(a, c);
};
/** De combien la droite de `w` est devant `p`, le long de `n`. */
const auDroit = (w: WallSeg, p: Pt, n: Pt): number => {
  const [u, q] = [unite(w), moins(w.a, p)];
  const s = scal(q, u);
  return scal({ x: q.x - u.x * s, z: q.z - u.z * s }, n);
};
/**
 * De combien la droite de `w` est à côté de `v`, au milieu de ce que les deux
 * partagent, le long de `n`. Pris du milieu de l'un au milieu de l'autre, le
 * travers d'un bout de mur de 80 cm se multipliait par les mètres qui les
 * séparent : 5 cm d'un côté en devenaient 8 de l'autre.
 */
const ecart = (v: WallSeg, w: WallSeg, n: Pt): number => {
  const u = unite(v);
  const [[a, b], [c, d]] = [bornes(v, v.a, u), bornes(w, v.a, u)];
  const t = (Math.max(a, c) + Math.min(b, d)) / 2;
  return auDroit(w, { x: v.a.x + u.x * t, z: v.a.z + u.z * t }, n);
};

/** Ce que ce passage a vu : ses murs, ses baies, et le côté de sa pièce pour chacun. */
function lotDe(segments: WallSeg[]): Lot {
  const murs = segments.filter((w) => w.type === 'wall' && segLength(w) > 0.3);
  const contours = detectRooms(souderLesMurs(murs)).map((p) => p.outline);
  const dedans = new Map<string, Pt>();
  for (const w of murs) {
    const n = normale(unite(w));
    const paralleles = murs.filter((v) => v !== w && Math.abs(scal(unite(v), unite(w))) > 0.98);
    const points = Array.from({ length: 41 }, (_, i) => ({ x: w.a.x + ((w.b.x - w.a.x) * i) / 40, z: w.a.z + ((w.b.z - w.a.z) * i) / 40 }));
    const cotes = [n, { x: -n.x, z: -n.z }].filter((k) => {
      const borde = (p: Pt) => contours.some((c) => pointInPolygon({ x: p.x + k.x * 0.3, z: p.z + k.z * 0.3 }, c));
      if (!borde(points[20])) return false;
      /*
        UNE AUTRE FACE DEVANT LUI : c'est elle, le mur de la pièce ; lui est celui
        du voisin, revu. On ne regarde que ce qui borde la pièce : un couloir de
        six mètres passait pour le mur d'une chambre de deux, trop courte pour
        cacher la moitié de lui. Entre deux pièces fermées, le même regard dit à
        laquelle est chaque face.
      */
      const siens = points.filter(borde);
      // Sa vraie face n'a pas été lue, et c'est lui qui ferme la pièce : il la dépasse, ce n'est pas le sien.
      if ((1 - siens.length / points.length) * segLength(w) > DEPASSE) return false;
      const caches = siens.filter((p) => paralleles.some((v) => {
        const [[de, a], d] = [bornes(v, p, unite(w)), auDroit(v, p, k)];
        return de <= 0 && a >= 0 && d > 0 && d < MUR_MAX;
      }));
      return caches.length <= 0.5 * siens.length;
    });
    if (cotes.length === 1) dedans.set(w.id, cotes[0]);
  }
  const autres = murs.filter((w) => !dedans.has(w.id));
  const revus = new Map<string, Pt>();
  for (const w of autres) {
    const [m, n] = [milieu(w), normale(unite(w))];
    const coins = autres.filter((v) => Math.abs(scal(unite(v), unite(w))) < 0.3
      && [v.a, v.b].some((p) => [w.a, w.b].some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 0.3)));
    const cotes = new Set(coins.map((v) => Math.sign(scal(moins(milieu(v), m), n))));
    if (cotes.size === 1) revus.set(w.id, cotes.has(1) ? n : { x: -n.x, z: -n.z });
  }
  return { murs, baies: segments.filter((w) => w.type !== 'wall'), dedans, revus, contours };
}

/** Le même mur, vu du même côté : il ne peut pas être de biais sur lui-même. */
function memeFace(lot: Lot, avant: Lot, v: WallSeg, w: WallSeg): boolean {
  const [sien, chez] = [lot.dedans.get(v.id) ?? lot.revus.get(v.id), avant.dedans.get(w.id)];
  return !!sien && !!chez && scal(sien, chez) > 0.9 && Math.abs(ecart(v, w, normale(unite(v)))) <= PAS_MAX;
}

/** Deux angles d'accord, et de quoi en faire la moyenne. */
const ACCORD = (0.8 * Math.PI) / 180;
interface Avis { angle: number; poids: number }
const somme = (l: Avis[]) => l.reduce((s, x) => s + x.poids, 0);
/** Ce que ces murs disent d'un angle (m²) : deux fois plus long, un mur le dit deux fois mieux ; revu deux fois, il compte une fois. */
const appui = (l: { v?: WallSeg }[]) => [...new Set(l.map((x) => x.v))].reduce((s, v) => s + (v ? segLength(v) ** 2 : 0), 0);
/** L'angle qui a le plus de mètres de mur avec lui, et la part de tous qu'il rassemble. */
function majorite(l: Avis[]): { angle: number; part: number } | null {
  if (l.length === 0) return null;
  const avec = l.map((x) => l.filter((y) => Math.abs(y.angle - x.angle) < ACCORD));
  const mieux = avec.reduce((m, x) => (somme(x) > somme(m) ? x : m));
  return { angle: mieux.reduce((s, x) => s + x.angle * x.poids, 0) / somme(mieux), part: somme(mieux) / somme(l) };
}
/** L'angle, ramené à un huitième de tour : deux pièces d'équerre se comparent ainsi. */
const aUnQuartPres = (a: number) => a - Math.round(a / (Math.PI / 2)) * (Math.PI / 2);

/**
 * Le tour que racontent les murs. Le mur revu de la même pièce passe d'abord ;
 * puis deux pièces d'équerre, chacune d'un seul aplomb : un vieux mur porteur
 * n'a pas ses faces parallèles, et sa pièce n'a pas tourné pour autant. Sinon,
 * les deux faces de la cloison.
 */
function tourDe(lot: Lot, avant: Lot): Pose | null {
  const vus: (Avis & { m: Pt; revu: boolean; v: WallSeg })[] = [];
  for (const v of lot.murs) {
    for (const w of avant.murs) {
      const [u, uw] = [unite(v), unite(w)];
      const sens = scal(u, uw) < 0 ? -1 : 1;
      const angle = Math.asin(Math.max(-1, Math.min(1, sens * (u.x * uw.z - u.z * uw.x))));
      const k = commun(v, w);
      if (Math.abs(scal(u, uw)) < 0.98 || Math.abs(angle) > TOUR_MAX || k < 0.6 || Math.abs(ecart(v, w, normale(u))) > MUR_MAX) continue;
      vus.push({ angle, poids: k, m: milieu(v), revu: memeFace(lot, avant, v, w), v });
    }
  }
  const total = somme(vus);
  if (total < 1.5) return null;
  const c = { x: vus.reduce((s, x) => s + x.m.x * x.poids, 0) / total, z: vus.reduce((s, x) => s + x.m.z * x.poids, 0) / total };
  const pose = (angle: number): Pose => ({ angle: Math.abs(angle) < TOUR_MIN ? 0 : angle, c, d: { x: 0, z: 0 } });

  const revus = vus.filter((x) => x.revu);
  const dits = appui(revus) >= 1.5 ** 2 ? majorite(revus) : null;
  // Les quatre murs d'un WC, un mètre chacun, se lisent à un degré près : en deçà de quatre fois ce bruit, ils ne disent pas qu'il a tourné.
  const parRevus = dits && Math.abs(dits.angle) >= (4 * Math.SQRT2 * BRUIT_MUR) / Math.sqrt(appui(revus)) ? dits : null;
  // L'aplomb de chaque côté, sans les murs qui se font face : c'est d'eux qu'on doute.
  const deFace = new Set(vus.map((x) => x.v));
  const cap = (murs: WallSeg[], autour: number) =>
    majorite(murs.map((w) => ({ angle: aUnQuartPres(Math.atan2(unite(w).z, unite(w).x) - autour), poids: segLength(w) })));
  const libres = lot.murs.filter((w) => lot.dedans.has(w.id) && !deFace.has(w));
  const la = cap(avant.murs.filter((w) => avant.dedans.has(w.id)), 0);
  const ici = la && libres.length >= 3 ? cap(libres, la.angle) : null;
  const parAplomb = la && ici && la.part > 0.75 && ici.part > 0.9 && Math.abs(ici.angle) <= TOUR_MAX ? -ici.angle : null;
  const parFaces = majorite(vus)!;

  if (parRevus && parRevus.part > 0.6) {
    const proches = [...vus, ...(parAplomb === null ? [] : [{ angle: parAplomb, poids: total }])].filter((x) => Math.abs(x.angle - parRevus.angle) < ACCORD);
    return pose(proches.reduce((s, x) => s + x.angle * x.poids, 0) / somme(proches));
  }
  if (parAplomb !== null) {
    return pose(Math.abs(parFaces.angle - parAplomb) < ACCORD ? (parFaces.angle + parAplomb) / 2 : parAplomb);
  }
  // Une cloison de biais contre d'autres d'aplomb : ce n'est pas le passage qui a tourné.
  return parFaces.part < 0.6 ? null : pose(parFaces.angle);
}

/** Une mesure : le long de `n`, il manque `d` mètres, à `sigma` près ; celle d'une porte : laquelle, et où est celle d'en face, à travers le mur. */
interface Mesure {
  n: Pt; d: number; sigma: number; baie?: { id: string; face: number };
  /** Le mur de ce passage qui le dit. */
  mur?: string;
  /** C'est peut-être l'autre face de ce mur-là : ne bouge rien, appuie seulement une porte qui dit pareil. */
  autreFace?: boolean;
}

/** La porte vue des deux côtés : où elle est, le long du mur. Deux portes possibles : aucune ne compte. */
function parLesPortes(lot: Lot, avant: Lot): Mesure[] {
  const pareille = (v: WallSeg, w: WallSeg) => {
    const u = unite(w);
    const e = moins(milieu(w), milieu(v));
    return Math.abs(scal(unite(v), u)) > 0.995 && Math.abs(scal(e, normale(u))) < MUR_MAX
      && Math.abs(scal(e, u)) < 0.35 && Math.abs(segLength(v) - segLength(w)) < 0.15;
  };
  return lot.baies.flatMap((v) => {
    const siennes = avant.baies.filter((w) => pareille(v, w));
    if (siennes.length === 0 || lot.baies.some((x) => x !== v && siennes.some((w) => pareille(x, w)))) return [];
    const u = unite(siennes[0]);
    const pas = siennes.map((w) => scal(moins(milieu(w), milieu(v)), u));
    if (Math.max(...pas) - Math.min(...pas) > 0.06) return [];
    return [{ n: u, d: pas.reduce((s, x) => s + x, 0) / pas.length, sigma: BRUIT_PORTE, baie: { id: v.id, face: scal(moins(milieu(siennes[0]), milieu(v)), normale(unite(v))) } }];
  });
}

/**
 * LA CLOISON DES CHAMBRES JUMELLES a deux faces pareilles : même longueur, mêmes
 * bouts. Vue du couloir par la porte ouverte de la seconde, l'autre face se
 * prenait pour le mur de la première, et tout le passage glissait de l'épaisseur
 * de la cloison. Vu d'on ne sait quel côté et derrière le mur d'avant, un mur ne
 * dit donc rien à lui seul, en travers. Mais il faut être de l'autre côté pour la
 * voir : une façade n'a pas d'autre face.
 */
const peutEtreLAutre = (lot: Lot, v: WallSeg, chez: Pt, d: number) =>
  !lot.dedans.has(v.id) && !lot.revus.has(v.id) && scal(normale(unite(v)), chez) * d > CLOISON[0]
  && (lot.contours.length === 0 || lot.contours.some((c) => c.some((p) => scal(moins(p, milieu(v)), chez) < -0.3)));

/**
 * LE COIN SAILLANT D'UNE PIÈCE EN L se lit à l'envers : deux murs revus disent
 * leur pièce dans leur angle, et elle est autour. Un mur de l'autre côté de la
 * cloison, plus près que celui qu'on croyait revoir : c'est peut-être lui.
 */
const deLAutreCote = (lot: Lot, avant: Lot, v: WallSeg, d: number): boolean => {
  const [sien, n] = [lot.revus.get(v.id), normale(unite(v))];
  return !!sien && Math.abs(d) > CLOISON[0] && avant.murs.some((w) => {
    const chez = avant.dedans.get(w.id);
    return !!chez && scal(sien, chez) < -0.9 && Math.abs(ecart(v, w, n)) < Math.abs(d) && commun(v, w) >= 0.6 * segLength(v);
  });
};

/** Le même mur, revu de la même pièce : où il est, face contre face. */
function parLesMursRevus(lot: Lot, avant: Lot): Mesure[] {
  const ferme = lot.dedans.size >= 3;
  return lot.murs.flatMap((v) => {
    const u = unite(v);
    const n = normale(u);
    const sien = lot.dedans.get(v.id) ?? lot.revus.get(v.id);
    const faces = avant.murs.flatMap((w) => {
      const chez = avant.dedans.get(w.id);
      const d = ecart(v, w, n);
      if (!chez || Math.abs(scal(u, unite(w))) < 0.99 || Math.abs(d) > PAS_MAX || commun(v, w) < 0.6 * segLength(v)) return [];
      // Sa pièce est du même côté ; revu seul, sans coin pour le dire, il a les bouts de l'ancien.
      const [[a, b], [e, f]] = [bornes(v, v.a, u), bornes(w, v.a, u)];
      const memeFace = sien ? scal(sien, chez) > 0.9 : ferme && Math.abs(a - e) < 0.25 && Math.abs(b - f) < 0.25;
      return memeFace ? [{ d, autre: peutEtreLAutre(lot, v, chez, d) || deLAutreCote(lot, avant, v, d) }] : [];
    });
    // Déjà scanné deux fois, il compte une fois ; deux murs possibles, aucun.
    const pas = faces.map((f) => f.d);
    return faces.length > 0 && Math.max(...pas) - Math.min(...pas) < 0.04
      ? [{ n, d: pas.reduce((s, x) => s + x, 0) / pas.length, sigma: BRUIT_MUR, mur: v.id, autreFace: faces.some((f) => f.autre) }] : [];
  });
}

/**
 * LE MUR REVU EN ENTIER, SES DEUX BOUTS. Un mur d'avant, revu seul pendant ce
 * passage et de la même longueur, dit aussi de combien il a glissé dans sa
 * longueur : ses deux bouts ont bougé ensemble. C'est ce qui manquait en travers
 * de la cloison, que rien d'autre ne mesure. `revus` : ceux dont la face a déjà
 * parlé ; comptée deux fois, elle faisait taire la porte.
 */
function parLesBouts(lot: Lot, avant: Lot, revus: Mesure[]): Mesure[] {
  return lot.murs.flatMap((v) => {
    const [u, m, sien] = [unite(v), milieu(v), lot.revus.get(v.id)];
    const n = normale(u);
    // Entre ses deux pièces, la sienne et celle d'avant revue en entier : c'est la face d'ici, pas celle de là-bas.
    const bordee = [0.3, -0.3].some((k) => lot.contours.some((c) => pointInPolygon({ x: m.x + n.x * k, z: m.z + n.z * k }, c)));
    if (lot.dedans.has(v.id) || bordee || segLength(v) < 1) return [];
    const siens = avant.murs.flatMap((w) => {
      const chez = avant.dedans.get(w.id);
      const [d, [a, b], [e, f]] = [ecart(v, w, n), bornes(v, v.a, u), bornes(w, v.a, u)];
      const long = (e - a + f - b) / 2;
      const lui = !!chez && (!sien || scal(sien, chez) > 0.9) && Math.abs(scal(u, unite(w))) > 0.99
        && Math.abs(b - a - f + e) < MEME_LONGUEUR && Math.abs(d) < PAS_MAX && Math.abs(long) < PAS_MAX
        // Un autre scan l'a lu plus long : ce n'en était qu'un morceau, et ses bouts ne sont pas les siens.
        && !avant.murs.some((x) => segLength(x) > segLength(w) + MEME_LONGUEUR && scal(avant.dedans.get(x.id) ?? { x: 0, z: 0 }, chez) > 0.9
          && Math.abs(ecart(w, x, n)) < ENTREVUE && commun(w, x) > 0.6 * segLength(w));
      return lui ? [{ d, long, autre: peutEtreLAutre(lot, v, chez, d) }] : [];
    });
    if (siens.length !== 1) return [];
    const [{ d, long, autre }] = siens;
    return [...(revus.some((m) => m.mur === v.id) ? [] : [{ n, d, sigma: BRUIT_MUR, autreFace: autre }]), { n: u, d: long, sigma: BRUIT_PORTE }];
  });
}

/** Une porte de ce passage est posée sur ce mur : c'est bien la face qu'il a lue, et aucune autre n'est devant. */
const perce = (lot: Lot, v: WallSeg, ici: Pt): boolean => {
  const devant = lot.baies.filter((o) => Math.abs(scal(unite(o), unite(v))) > 0.98 && commun(o, v) > 0.5 * segLength(o)).map((o) => -auDroit(v, milieu(o), ici));
  return devant.some((d) => Math.abs(d) < CLOISON[0]) && !devant.some((d) => d >= CLOISON[0] && d < MUR_MAX);
};

/**
 * Les deux faces d'une cloison : celle d'ici, vers sa pièce, l'épaisseur
 * qu'elles laissent, et, si elles vont toutes deux d'une façade à l'autre, de
 * combien celle d'ici a glissé dans sa longueur.
 */
function cloisonsEntre(lot: Lot, avant: Lot): { ici: Pt; epais: number; commun: number; dAffilee: boolean; lue: boolean; glisse?: Mesure }[] {
  return lot.murs.flatMap((v) => avant.murs.flatMap((w) => {
    const [ici, la, k] = [lot.dedans.get(v.id), avant.dedans.get(w.id), commun(v, w)];
    if (!ici || !la || k < 0.6 || scal(ici, la) > -0.98) return [];
    const u = unite(v);
    const [[a, b], [c, d]] = [bornes(v, v.a, u), bornes(w, v.a, u)];
    const epais = -ecart(v, w, ici);
    return Math.abs(epais) > MUR_MAX ? [] : [{
      ici, epais, commun: k, dAffilee: Math.abs(a - c) < ALIGNES && Math.abs(b - d) < ALIGNES, lue: perce(lot, v, ici),
      ...(Math.abs(b - a - d + c) < MEME_LONGUEUR && b - a > 1.5 ? { glisse: { n: u, d: (c - a + d - b) / 2, sigma: BRUIT_PORTE } } : {}),
    }];
  }));
}

/**
 * DEUX PIÈCES L'UNE DANS L'AUTRE, C'EST IMPOSSIBLE. Les deux faces de leur
 * cloison se sont croisées : ce passage a glissé en travers, et rien d'autre ne
 * le mesure. Il recule jusqu'à laisser une cloison courante, ou se centre entre
 * deux voisines. Les cotes des deux pièces restent celles du relevé.
 *
 * SAUF UNE GRANDE PIÈCE SCANNÉE EN DEUX MOITIÉS : elles se recouvrent pour de
 * bon. Leurs murs de côté se prolongent, et aucune porte ne les sépare
 * (`moitie`, jugé là où l'iPhone a posé le passage).
 */
function horsDesVoisines(lot: Lot, avant: Lot, tenu: (n: Pt) => boolean, moitie: (n: Pt) => boolean): Pt {
  const faces = cloisonsEntre(lot, avant).sort((p, q) => q.commun - p.commun);
  const pas = { x: 0, z: 0 };
  const faits: Pt[] = [];
  for (const { ici, epais, dAffilee, lue } of faces) {
    // Les mêmes bouts, au même endroit, et pas de porte : c'est peut-être une seule face, revue quand celle d'ici n'a pas été lue. Rien ne dit qu'elle a bougé.
    if (epais >= (dAffilee && !lue ? -CLOISON[0] : CROISEES) || tenu(ici) || moitie(ici) || faits.some((f) => Math.abs(scal(f, ici)) > 0.3)) continue;
    faits.push(ici);
    const enFace = faces.filter((f) => scal(f.ici, ici) < -0.98).map((f) => f.epais);
    const d = Math.min(USUELLE - epais, ...enFace.map((e) => Math.max(0, (e - epais) / 2)));
    [pas.x, pas.z] = [pas.x + ici.x * d, pas.z + ici.z * d];
  }
  return pas;
}

/**
 * DÉJÀ ENTREVUE, ET À SA PLACE. Par la porte, le scan d'avant avait vu des murs
 * de cette pièce. L'un d'eux y fermait parfois une fausse pièce : pris pour le
 * mur d'un voisin, il poussait le vrai, posé sur lui. Un autre mur de la pièce,
 * dans le même sens et au même endroit qu'alors, dit qu'elle n'a pas bougé.
 */
const dejaLa = (lot: Lot, avant: Lot, n: Pt): boolean => lot.murs.some((v) => {
  const ici = lot.dedans.get(v.id);
  return !!ici && scal(ici, n) < -0.98 && avant.murs.some((w) => {
    const la = avant.dedans.get(w.id);
    return Math.abs(scal(unite(v), unite(w))) > 0.98 && !(la && scal(ici, la) < 0) && Math.abs(ecart(v, w, n)) < ENTREVUE && commun(v, w) > 0.6 * segLength(w);
  });
});

/** Une pièce posée sur une pièce déjà scannée : la même, revue, ou sa jumelle. */
const surUneAutre = (lot: Lot, avant: Lot): boolean => lot.contours.some((c) => {
  const m = { x: c.reduce((s, q) => s + q.x, 0) / c.length, z: c.reduce((s, q) => s + q.z, 0) / c.length };
  return avant.contours.some((k) => pointInPolygon(m, k));
});

/**
 * Le pas qui accorde le mieux ces mesures ; sans mesure dans un sens, on ne bouge
 * pas dans ce sens-là. `null` : elles se contredisent, ou mènent trop loin. Ce
 * passage n'est donc pas à sa place, et l'on ne sait pas où elle est.
 */
function pasDe(mesures: Mesure[]): Pt | null {
  let reste = mesures;
  for (;;) {
    let [xx, xz, zz, bx, bz] = [1 / DERIVE ** 2, 0, 1 / DERIVE ** 2, 0, 0];
    for (const { n, d, sigma } of reste) {
      const p = 1 / sigma ** 2;
      xx += p * n.x * n.x;
      xz += p * n.x * n.z;
      zz += p * n.z * n.z;
      bx += p * n.x * d;
      bz += p * n.z * d;
    }
    const det = xx * zz - xz * xz;
    const pas = { x: (bx * zz - bz * xz) / det, z: (bz * xx - bx * xz) / det };
    const fautes = reste.map((m) => Math.abs(m.d - scal(pas, m.n)) - 3 * m.sigma);
    const pire = Math.max(...fautes, 0);
    if (pire === 0) return Math.hypot(pas.x, pas.z) > PAS_MAX ? null : pas;
    // Celles qui parlent du même sens que la plus fausse : seule contre deux, elle ne compte pas.
    const celle = reste[fautes.indexOf(pire)];
    const proches = reste.filter((m) => Math.abs(scal(m.n, celle.n)) > 0.7);
    // Des murs à soixante degrés les uns des autres : aucun n'est du sien, tous ensemble la contredisent.
    const memeSens = proches.length > 1 ? proches : reste;
    // Une contre une : celle qui ne dit qu'une dérive a raison, l'autre est un autre mur, une autre porte. Les deux : il est à sa place, à peu près.
    const pres = memeSens.filter((m) => Math.abs(m.d) <= DERIVE + 2 * m.sigma);
    if (memeSens.length > 2) reste = reste.filter((m) => m !== celle);
    else if (pres.length > 0) reste = reste.filter((m) => !memeSens.includes(m) || (pres.length === 1 && m === pres[0]));
    else return null;
  }
}

/**
 * ON A MARCHÉ À TRAVERS CETTE PORTE pendant le scan : d'un seul trait, le
 * chemin la traverse, et toute l'épaisseur du mur avec elle. Il y a donc un
 * trou de l'autre côté aussi, là où l'on en connaît un seul : c'est lui.
 *
 * ÉTEINTE (02/01/2027) : elle ne réunit plus rien, le diagnostic note ce
 * qu'elle aurait fait. Quand l'origine a sauté sans que le guet le voie, elle
 * remettait la pièce le long du mur, pas à travers : 178 pièces de travers sur
 * 2 040 devenaient 207. Une pièce de travers est pire qu'une pièce à côté.
 */
function franchie(porte: WallSeg | undefined, face: number, chemin: Pt[]): boolean {
  if (!porte) return false;
  const [u, m, demi, dehors] = [unite(porte), milieu(porte), segLength(porte) / 2 - 0.05, Math.sign(face) || 1];
  let [dedans, derriere] = [0, 0];
  return chemin.some((p, i) => {
    const q = moins(p, m);
    const coupe = i > 0 && Math.hypot(p.x - chemin[i - 1].x, p.z - chemin[i - 1].z) > PAS_DU_CHEMIN;
    if (coupe || Math.abs(scal(q, u)) > demi) [dedans, derriere] = [0, 0];
    if (Math.abs(scal(q, u)) > demi) return false;
    const d = scal(q, normale(u)) * dehors;
    [dedans, derriere] = [Math.max(dedans, -d), Math.max(derriere, d)];
    return dedans > DE_CHAQUE_COTE && derriere > Math.abs(face) + DE_CHAQUE_COTE;
  });
}

interface Su {
  pose: Pose | null;
  /** Une porte, seule, le tirait de loin : la même après une dérive, ou le placard d'à côté ? */
  incertain: boolean;
  /** Par une porte vue des deux côtés, une cloison d'épaisseur courante le sépare du plan. */
  ajuste: boolean;
  /** Ses preuves se contredisent, ou mènent trop loin : il n'est pas à sa place, et rien ne dit où elle est. */
  contredit: boolean;
  vu?: VuDuPassage;
}

/** Ce que ce passage a montré, pour le diagnostic : des centimètres et des degrés, jamais une place. */
export interface VuDuPassage {
  /** De combien la remise en place le déplacerait (cm, degrés). */
  decalage: number;
  tour: number;
  /** Les portes vues des deux côtés et les murs revus qui le disent. */
  portes: number;
  revus: number;
  /** Une porte, seule, le tire de plus de dix centimètres : laquelle dans ce scan, de combien, et la cloison qui resterait (cm). */
  porteSeule?: { porte: number; glisse: number; cloison?: number; passee: boolean };
  /** Passée à pied, avec une cloison courante : `franchie` l'aurait crue. */
  franchie: boolean;
}
const cm = (m: number) => Math.round(m * 100);
const degres = (a: number) => Math.round((Math.abs(a) * 1800) / Math.PI) / 10;

/** Où poser ce passage ; sans `pose` : rien ne le dit, ou il y est déjà. */
function poseDe(lot: Lot, avant: Lot, chemin: Pt[]): Su {
  const tour = tourDe(lot, avant);
  if (!tour) return { pose: null, incertain: false, ajuste: false, contredit: false };
  const droit = tour.angle === 0 ? lot : bouger(tour, lot);
  const [portes, revus] = [parLesPortes(droit, avant), parLesMursRevus(droit, avant)];
  const bouts = parLesBouts(droit, avant, revus);
  /*
    LA PORTE ET LES DEUX FAÇADES ONT GLISSÉ D'AUTANT : c'est le passage, pas le
    placard d'à côté. S'il laisse alors plus qu'une cloison, il a glissé en
    travers aussi, et rien ne dit de combien : le doute reste.
  */
  const entre = cloisonsEntre(droit, avant);
  const faces = entre.flatMap(({ glisse, epais }) => (glisse && epais < CLOISON[1] ? [glisse] : []));
  const pareil = (f: Mesure, m: Mesure) => Math.abs(scal(f.n, m.n)) > 0.98 && Math.abs(f.d * Math.sign(scal(f.n, m.n)) - m.d) < 2 * BRUIT_PORTE;
  const avecLesFacades = (m: Mesure) => faces.some((f) => pareil(f, m));
  const toutes = [...portes, ...revus, ...bouts];
  const appuie = (q: Mesure, m: Mesure) => (q.autreFace ? pareil(q, m) : Math.abs(scal(q.n, m.n)) > 0.7);
  const seules = portes.filter((m) => Math.abs(m.d) > PORTE_SEULE && !avecLesFacades(m) && !toutes.some((q) => q !== m && appuie(q, m)));
  const passees = seules.filter((m) => franchie(lot.baies.find((v) => v.id === m.baie!.id), m.baie!.face, chemin));
  const comptent = toutes.filter((m) => !m.autreFace);
  const pas = pasDe(comptent);
  const d = pas ?? { x: 0, z: 0 };
  /** La cloison que chaque porte laisserait, une fois le passage remis. */
  const cloisons = comptent.flatMap((m) => {
    const c = m.baie && milieu(droit.baies.find((x) => x.id === m.baie!.id)!);
    const porte = (w: WallSeg) => !!c && pointOnSeg(c, w.a, w.b).dist < MUR_MAX;
    return droit.murs.filter(porte).flatMap((v) => avant.murs.flatMap((w) => {
      const [ici, la] = [droit.dedans.get(v.id), avant.dedans.get(w.id)];
      if (!ici || !la || !porte(w) || scal(ici, la) > -0.98) return [];
      return [{ m, epais: scal(moins(milieu(v), milieu(w)), ici) + scal(d, ici) }];
    }));
  });
  const ajuste = cloisons.some(({ epais }) => epais > CLOISON[0] && epais < CLOISON[1]);
  // Après tout le reste, et sans compter pour une preuve : `ajuste` ne la voit pas.
  const la = bouger({ angle: 0, c: { x: 0, z: 0 }, d }, droit);
  const recul = surUneAutre(la, avant) ? { x: 0, z: 0 } : horsDesVoisines(la, avant, (n) => comptent.some((m) => Math.abs(scal(m.n, n)) > 0.7) || dejaLa(la, avant, n),
    (n) => entre.some((f) => f.dAffilee && scal(f.ici, n) > 0.98) && !portes.some((m) => Math.abs(scal(m.n, n)) < 0.3));
  [d.x, d.z] = [d.x + recul.x, d.z + recul.z];
  const pire = seules.reduce<Mesure | null>((p, m) => (p && Math.abs(p.d) >= Math.abs(m.d) ? p : m), null);
  const sienne = cloisons.find((x) => x.m === pire);
  return {
    pose: tour.angle === 0 && Math.hypot(d.x, d.z) < PAS_MIN ? null : { ...tour, d }, ajuste, incertain: seules.length > 0, contredit: !pas,
    vu: {
      decalage: cm(Math.hypot(d.x, d.z)), tour: degres(tour.angle), portes: portes.length, revus: revus.filter((m) => !m.autreFace).length,
      ...(pire ? { porteSeule: {
        porte: lot.baies.findIndex((v) => v.id === pire.baie!.id) + 1, glisse: cm(Math.abs(pire.d)),
        ...(sienne ? { cloison: cm(sienne.epais) } : {}), passee: passees.includes(pire),
      } } : {}),
      franchie: seules.length > 0 && passees.length === seules.length && ajuste,
    },
  };
}

/** Ce qui prouve une place : les portes, et les murs revus dont on sait la face. */
const preuvesDe = (lot: Lot, avant: Lot) => [...parLesPortes(lot, avant), ...parLesMursRevus(lot, avant).filter((m) => !m.autreFace)];

/**
 * SA PLACE EST-ELLE PROUVÉE, une fois remis ? Le long de la cloison et en
 * travers, il faut une porte vue des deux côtés ou un mur revu : deux preuves
 * qui se croisent, et rien qui les contredise. Un sol, un plafond, une façade
 * presque alignée n'en sont pas : un décalage de vingt centimètres y ressemble.
 */
function prouve(lot: Lot, avant: Lot): boolean {
  const l = preuvesDe(lot, avant);
  const tenues = l.filter((m) => Math.abs(m.d) <= 3 * m.sigma);
  return tenues.length === l.length && tenues.some((p) => tenues.some((q) => Math.abs(scal(p.n, normale(q.n))) > 0.7));
}

/**
 * ET SANS RIVALE. Le WC et la salle d'eau ont la même porte, côte à côte : la
 * pièce posée une porte trop loin se prouvait aussi bien. Glissée d'une porte du
 * plan à l'autre, elle ne doit y trouver ni autant de preuves, ni la place libre.
 */
function sansRivale(lot: Lot, avant: Lot): boolean {
  const preuves = (l: Lot) => preuvesDe(l, avant).filter((m) => Math.abs(m.d) <= 3 * m.sigma).length;
  const ici = preuves(lot);
  // Retombée sur une pièce déjà scannée : une porte libre ailleurs, et l'on ne sait plus.
  const revue = surUneAutre(lot, avant);
  const semblable = (v: WallSeg, w: WallSeg) => Math.abs(scal(unite(v), unite(w))) > 0.98 && Math.abs(segLength(v) - segLength(w)) < 0.15;
  return !lot.baies.some((v) => {
    const pas = avant.baies.filter((w) => semblable(v, w)).map((w) => moins(milieu(w), milieu(v)));
    // Celle d'en face aujourd'hui : la rivale se prend à la même épaisseur de cloison.
    const face = pas.filter((d) => Math.hypot(d.x, d.z) < MUR_MAX).sort((p, q) => Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z))[0] ?? { x: 0, z: 0 };
    return pas.some((p) => {
      const d = moins(p, face);
      if (Math.hypot(d.x, d.z) < PORTE_SEULE) return false;
      const la = bouger({ angle: 0, c: { x: 0, z: 0 }, d }, lot);
      return !surUneAutre(la, avant) && (revue || preuves(la) >= ici);
    });
  });
}

const deplacer = <T extends SurfaceData | ObjectData>(pose: Pose, s: T): T => {
  if (!s.transform) return s;
  const t = [...s.transform];
  const [cs, sn] = [Math.cos(pose.angle), Math.sin(pose.angle)];
  for (const k of [0, 4, 8]) [t[k], t[k + 2]] = [t[k] * cs - t[k + 2] * sn, t[k] * sn + t[k + 2] * cs];
  const p = placer(pose, { x: t[12], z: t[14] });
  [t[12], t[14]] = [p.x, p.z];
  return { ...s, transform: t };
};

/** Ce qui n'a pas de nom de mur, et suit quand même sa pièce : un passage déplacé, et le tour de ses pièces, avant. */
interface Parti { pose: Pose; contours: Pt[][] }
type PhotoDuRendu = NonNullable<ScanResult['photosMurs']>[number];
const chez = (partis: Parti[], p: Pt) => partis.find((x) => x.contours.some((c) => pointInPolygon(p, c)));

/** La carte du plafond, chaque carreau avec sa pièce ; celui qu'elle quitte n'a plus été vu. */
function volumeSuivi(v: VolumeReleve, partis: Parti[]): VolumeReleve {
  const lire = (p: Pt) => {
    const [i, j] = [Math.floor((p.x - v.minX) / v.pas), Math.floor((p.z - v.minZ) / v.pas)];
    return i >= 0 && i < v.cols && j >= 0 && j < v.rows ? v.plafond[j * v.cols + i] : 0;
  };
  const plafond = v.plafond.map((h, k) => {
    const q = { x: v.minX + ((k % v.cols) + 0.5) * v.pas, z: v.minZ + (Math.floor(k / v.cols) + 0.5) * v.pas };
    const venu = partis.find((x) => x.contours.some((c) => pointInPolygon(reprendre(x.pose, q), c)));
    if (venu) return lire(reprendre(venu.pose, q));
    return h !== 0 && chez(partis, q) ? 0 : h;
  });
  return { ...v, plafond };
}

/** Le dernier passage de `r`, et tous ceux d'avant. */
function dernierEtAvant(r: ScanResult): [Lot, Lot] | null {
  const lots = (r.lots ?? []).map((ids) => {
    const siens = new Set(ids);
    return lotDe((r.surfaces ?? []).filter((s) => siens.has(s.id)).map((s) => toSegment(s)));
  }).filter((l) => l.murs.length > 0);
  const lot = lots.pop();
  if (!lot || lots.length === 0) return null;
  const avant = lots.reduce((a, l) => ({
    murs: [...a.murs, ...l.murs], baies: [...a.baies, ...l.baies], dedans: new Map([...a.dedans, ...l.dedans]), revus: a.revus, contours: [...a.contours, ...l.contours],
  }));
  return [lot, avant];
}

/** Le dernier passage de `r`, déjà remis en place, y est-il à coup sûr ? */
export function placeProuvee(r: ScanResult): boolean {
  const l = dernierEtAvant(r);
  return !!l && prouve(...l) && sansRivale(...l);
}

/** L'écart de chaque mur partagé, là où `r` pose son dernier passage. */
export interface EcartsDuRaccord {
  /** Les deux faces d'une cloison : sa largeur (cm), leur travers (degrés), leur longueur commune (m). */
  murs: [epaisseur: number, travers: number, commun: number][];
  /** Le même mur vu deux fois, la même porte le long du mur : zéro si tout est juste (cm). */
  revus: number[];
  portes: number[];
}
export function ecartsDuRaccord(r: ScanResult): EcartsDuRaccord | null {
  const l = dernierEtAvant(r);
  if (!l) return null;
  const [lot, avant] = l;
  const murs = lot.murs.flatMap((v) => avant.murs.flatMap((w): EcartsDuRaccord['murs'] => {
    const [ici, la, k] = [lot.dedans.get(v.id), avant.dedans.get(w.id), commun(v, w)];
    if (!ici || !la || k < 0.6 || scal(ici, la) > -0.98) return [];
    const epais = scal(moins(milieu(v), milieu(w)), ici);
    return Math.abs(epais) > MUR_MAX ? [] : [[cm(epais), degres(Math.acos(Math.min(1, -scal(ici, la)))), Math.round(k * 10) / 10]];
  }));
  return {
    murs: murs.sort((a, b) => b[2] - a[2]).slice(0, 8),
    revus: parLesMursRevus(lot, avant).map((m) => cm(Math.abs(m.d))).slice(0, 8), portes: parLesPortes(lot, avant).map((m) => cm(Math.abs(m.d))).slice(0, 8),
  };
}

/**
 * LE RELEVÉ, SES PASSAGES ACCORDÉS. `r.lots` : ce que chaque scan a vu, dans
 * l'ordre ; le premier ne bouge jamais, le plan est posé sur lui. Une surface
 * que l'iPhone a refaite en réunissant n'est d'aucun lot : elle ne bouge pas, et
 * si c'est le cas d'un mur sur cinq, rien ne bouge.
 */
export const passagesRecales = (r: ScanResult): ScanResult => recaler(r).r;

/** De même, et ce qu'on sait du dernier passage (voir `Su`). `chemin` : celui de la caméra pendant ce passage, dans son repère ; pour le diagnostic seulement. */
export function recaler(r: ScanResult, chemin: Pt[] = []): { r: ScanResult } & Omit<Su, 'pose'> {
  const tel = { r, incertain: false, ajuste: false, contredit: false };
  const surfaces = r.surfaces ?? [];
  const lots = (r.lots ?? []).map((ids) => new Set(ids));
  if (lots.length < 2 || r.rooms?.length || surfaces.some((s) => !s.transform)) return tel;
  const lotDUn = (id: string) => lots.findIndex((l) => l.has(id));
  const murs = surfaces.filter((s) => s.type === 'wall');
  if (murs.filter((s) => lotDUn(s.id) < 0).length > 0.2 * murs.length) return tel;
  const poses = new Map<number, Pose>();
  const partis: Parti[] = [];
  let avant: Lot | null = null;
  let su: Su | null = null;
  lots.forEach((ids, i) => {
    const lu = lotDe(surfaces.filter((s) => ids.has(s.id)).map((s) => toSegment(s)));
    if (lu.murs.length === 0) return;
    su = avant && poseDe(lu, avant, i === lots.length - 1 ? chemin : []);
    const pose = su?.pose;
    if (pose) {
      poses.set(i, pose);
      partis.push({ pose, contours: lu.contours });
    }
    const pose2 = pose ? bouger(pose, lu) : lu;
    avant = avant
      ? { murs: [...avant.murs, ...pose2.murs], baies: [...avant.baies, ...pose2.baies], dedans: new Map([...avant.dedans, ...pose2.dedans]), revus: avant.revus, contours: avant.contours }
      : pose2;
  });
  const { incertain, ajuste, contredit, vu } = (su as Su | null) ?? { ...tel, vu: undefined };
  if (poses.size === 0) return { r, incertain, ajuste, contredit, vu };
  const poser = <T extends SurfaceData | ObjectData>(s: T): T => {
    const pose = poses.get(lotDUn(s.id));
    return pose ? deplacer(pose, s) : s;
  };
  const sols = r.sols?.map((s) => {
    const pose = poses.get(lotDUn(s.id));
    if (!pose) return s;
    const coins = s.coins.slice();
    for (let i = 0; i + 1 < coins.length; i += 2) {
      const p = placer(pose, { x: coins[i], z: coins[i + 1] });
      [coins[i], coins[i + 1]] = [p.x, p.z];
    }
    return { ...s, coins };
  });
  const suivre = (p: Pt) => {
    const x = chez(partis, p);
    return x ? placer(x.pose, p) : p;
  };
  /** Ce que l'iPhone a rebaptisé suit la pièce où il est. */
  const meuble = (o: ObjectData): ObjectData => {
    const pose = poses.get(lotDUn(o.id)) ?? (lotDUn(o.id) < 0 && o.transform ? chez(partis, { x: o.transform[12], z: o.transform[14] })?.pose : undefined);
    return pose ? deplacer(pose, o) : o;
  };
  /** Un haut de mur, un retour : sa place suit son mur. */
  const auMur = <T extends { mur: string; place?: number[] }>(h: T): T => {
    const pose = poses.get(lotDUn(h.mur));
    if (!pose || !h.place) return h;
    const [cx, cz, ux, uz] = h.place;
    const [c, u] = [placer(pose, { x: cx, z: cz }), placer({ angle: pose.angle, c: { x: 0, z: 0 }, d: { x: 0, z: 0 } }, { x: ux, z: uz })];
    return { ...h, place: [c.x, c.z, u.x, u.z] };
  };
  /** La photo d'un mur dont le nom a disparu se rattache par sa place : elle suit, elle aussi. */
  const photo = (p: PhotoDuRendu): PhotoDuRendu => {
    const pose = poses.get(lotDUn(p.wallId));
    if (!pose || p.cx === undefined || p.cz === undefined || p.dx === undefined || p.dz === undefined) return p;
    const [c, u] = [placer(pose, { x: p.cx, z: p.cz }), placer({ angle: pose.angle, c: { x: 0, z: 0 }, d: { x: 0, z: 0 } }, { x: p.dx, z: p.dz })];
    return { ...p, cx: c.x, cz: c.z, dx: u.x, dz: u.z };
  };
  const trajet = r.trajet?.slice();
  for (let i = 0; trajet && i + 1 < trajet.length; i += 2) {
    const p = suivre({ x: trajet[i], z: trajet[i + 1] });
    [trajet[i], trajet[i + 1]] = [p.x, p.z];
  }
  const volume = r.maillage?.volume;
  return { incertain, ajuste, contredit, vu, r: {
    ...r, surfaces: surfaces.map(poser), objects: (r.objects ?? []).map(meuble), ...(sols ? { sols } : {}),
    ...(trajet ? { trajet } : {}),
    ...(r.hautsDesMurs ? { hautsDesMurs: r.hautsDesMurs.map(auMur) } : {}),
    ...(r.retours ? { retours: r.retours.map(auMur) } : {}),
    ...(r.photosMurs ? { photosMurs: r.photosMurs.map(photo) } : {}),
    ...(r.sections ? { sections: r.sections.map((s) => ({ ...s, ...suivre(s) })) } : {}),
    ...(volume ? { maillage: { ...r.maillage!, volume: volumeSuivi(volume, partis) } } : {}),
  } };
}
