/**
 * CE QU'UN MUR PEUT PORTER, À CET ENDROIT — et pas un centimètre de promis en trop.
 *
 * Relevé du patron (01/01/2027) : une porte à galandage posée sur un WC neuf
 * « beaucoup trop fine », et « impossible de modifier sa largeur ». Elle était
 * née à 39 cm sur un morceau de mur de 43 ; à 83 demandés elle en prenait 41, à
 * 93 elle RÉTRÉCISSAIT à 36. Sans un mot.
 *
 * Une seule réponse pour la pose, la feuille des mesures, son aperçu, et le
 * magasin : le vide entre deux vrais murs et deux menuiseries voisines.
 */
import {
  butees,
  bordDepuisCoin,
  estGardeCorps,
  murDeLOuverture,
  murDroitDe,
  murPorteurDe,
  niveauDe,
  ouvertureCotee,
  positionOuverture,
  segLength,
  type Pt,
  type SaisieOuverture,
  type WallSeg,
} from './floorplan';
import { aDeuxVantaux, champsDuModele, estRond, ficheDe, glisse, logementQuiManque, placeDuPanneau, type CleModele } from './modelesOuvertures';

/** Sous cette largeur, on n'y passe pas : aucune porte ne naît plus étroite (m). */
export const PASSAGE_MIN = 0.63;
/** Entre deux menuiseries voisines (m). */
const ENTRE_VOISINES = 0.02;
/** Du mur qu'on aime garder à l'angle, quand il y en a (m). */
const TABLEAU = 0.1;
const EPS = 1e-6;

/** Au centimètre du dessous : la feuille, la phrase et le plan disent le même nombre. */
const auCentimetre = (m: number): number => Math.floor(m * 100 + 1e-4) / 100;

/** Le plus étroit qu'un modèle puisse naître : une fenêtre garde au moins la moitié de sa largeur, entre 40 et 80 cm. */
export const largeurMin = (f: { type: WallSeg['type']; largeur?: number }): number =>
  f.type === 'window' ? Math.min(0.8, Math.max(0.4, (f.largeur ?? 0) / 2)) : PASSAGE_MIN;

const unite = (w: WallSeg): Pt => {
  const L = segLength(w) || 1;
  return { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
};
const abscisse = (mur: WallSeg) => {
  const u = unite(mur);
  return (p: Pt) => (p.x - mur.a.x) * u.x + (p.z - mur.a.z) * u.z;
};
const milieuDe = (o: WallSeg): Pt => ({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 });

/** Les vides d'un mur droit, entre ses vrais murs en travers et ses menuiseries. */
export function videsDuMur(mur: WallSeg, walls: WallSeg[], openings: WallSeg[], sauf?: string): [number, number][] {
  const L = segLength(mur);
  const t = abscisse(mur);
  const u = unite(mur);
  const ecart = (p: Pt) => Math.abs((p.x - mur.a.x) * u.z - (p.z - mur.a.z) * u.x);
  const pris = butees(mur, walls).map((x): [number, number] => [x.de, x.a]);
  for (const o of openings) {
    if (o.id === sauf || niveauDe(o) !== niveauDe(mur) || ecart(o.a) > 0.2 || ecart(o.b) > 0.2) continue;
    pris.push([Math.min(t(o.a), t(o.b)) - ENTRE_VOISINES, Math.max(t(o.a), t(o.b)) + ENTRE_VOISINES]);
  }
  pris.sort((x, y) => x[0] - y[0]);
  const vides: [number, number][] = [];
  let debut = 0;
  for (const [de, a] of [...pris, [L, L] as [number, number]]) {
    if (Math.min(de, L) - debut > 0.05) vides.push([debut, Math.min(de, L)]);
    debut = Math.max(debut, a);
  }
  return vides;
}

export interface PlaceDeLOuverture {
  /** Le mur droit qui la porte, tous ses morceaux bout à bout (voir `murDroitDe`). */
  mur: WallSeg;
  /** Le vide où elle se tient, en mètres depuis `mur.a`. */
  de: number;
  a: number;
  /** Sa largeur la plus grande ici (m). */
  largeurMax: number;
}

/** Jusqu'où une ouverture posée peut s'élargir. `null` : aucun mur ne la porte. */
export function placeDeLOuverture(o: WallSeg, walls: WallSeg[], openings: WallSeg[]): PlaceDeLOuverture | null {
  const murs = walls.filter((w) => w.type === 'wall' && niveauDe(w) === niveauDe(o));
  const porteur = murDeLOuverture(o, murs);
  if (!porteur) return null;
  const mur = murDroitDe(porteur, murs);
  const t = abscisse(mur);
  const [t0, t1] = [Math.min(t(o.a), t(o.b)), Math.max(t(o.a), t(o.b))];
  const c = (t0 + t1) / 2;
  const vide = videsDuMur(mur, murs, openings, o.id).find(([de, a]) => c > de && c < a) ?? [t0, t1];
  // Le scan l'a vue là : l'épaisseur qu'on suppose à un mur d'angle ne la rétrécit pas.
  const [de, a] = [Math.min(vide[0], t0), Math.max(vide[1], t1)];
  return { mur, de, a, largeurMax: Math.max(auCentimetre(a - de), t1 - t0) };
}

/** Jusqu'où son haut peut monter, le bas en place (m). */
export function hauteurMaxDe(o: WallSeg, walls: WallSeg[]): number {
  const { sol, hauteur } = murPorteurDe(o, walls.filter((w) => niveauDe(w) === niveauDe(o)));
  return Math.max(0.2, hauteur - (o.yCenter - o.height / 2 - sol));
}

/**
 * LES LARGEURS QU'ON PROPOSE SONT CELLES QU'ON PEUT DONNER. Celles du commerce
 * qui tiennent ici, et la plus grande quand le mur en écarte.
 */
export function largeursPossibles(choix: number[], max: number): number[] {
  const tiennent = choix.filter((v) => v <= max + EPS);
  if (tiennent.length === choix.length || max < 0.2 || tiennent.some((v) => Math.abs(v - max) < 0.015)) return tiennent;
  return [...tiennent.slice(-3), auCentimetre(max)];
}

const cm = (m: number): string => `${Math.floor(m * 100 + 0.05)} cm`;

/** « 79 cm au plus sur ce mur. » — quand on a demandé davantage. */
export function motDuMaximum(demande: number, max: number, quoi: 'largeur' | 'hauteur' = 'largeur'): string | null {
  if (demande <= max + 0.0051) return null;
  return quoi === 'largeur' ? `${cm(max)} au plus sur ce mur.` : `${cm(max)} de haut au plus, sous ce plafond.`;
}

/** Une porte qui glisse, sans la place de se ranger : on le dit, on n'empêche rien. */
export function motDuLogement(o: WallSeg, walls: WallSeg[], openings: WallSeg[]): string | null {
  const m = logementQuiManque(o, walls, openings);
  if (!m) return null;
  return `Pour se ranger, elle demande ${cm(m.faut)} de mur à côté : il ${m.ilYA < 0.01 ? 'n’y en a pas' : `y en a ${cm(m.ilYA)}`}.`;
}

/** L'ouverture à la largeur demandée, ou à la plus grande qui tienne : autour de son axe tant qu'elle peut. */
export function elargie(o: WallSeg, place: PlaceDeLOuverture, largeur: number): { a: Pt; b: Pt } {
  const u = unite(place.mur);
  const t = abscisse(place.mur);
  const c = t(milieuDe(o));
  const l = Math.min(largeur, place.largeurMax);
  const centre = Math.min(Math.max(c, place.de + l / 2), place.a - l / 2);
  const L = segLength(o) || 1;
  // Le long de SON trait : un relevé n'est pas toujours parallèle au mur, au dixième de degré.
  const v = { x: (o.b.x - o.a.x) / L, z: (o.b.z - o.a.z) / L };
  const m = milieuDe(o);
  const p = { x: m.x + u.x * (centre - c), z: m.z + u.z * (centre - c) };
  return { a: { x: p.x - (v.x * l) / 2, z: p.z - (v.z * l) / 2 }, b: { x: p.x + (v.x * l) / 2, z: p.z + (v.z * l) / 2 } };
}

/**
 * LES COTES TAPÉES DANS LA FEUILLE, ramenées dans le vide qu'elles visent : ni
 * dans le mur d'angle, ni par-dessus la menuiserie d'à côté.
 */
export function ouvertureMesuree(
  o: WallSeg,
  walls: WallSeg[],
  openings: WallSeg[],
  s: SaisieOuverture,
): { a: Pt; b: Pt; height: number; yCenter: number; largeurMax: number; decalee: boolean } | null {
  const murs = walls.filter((w) => niveauDe(w) === niveauDe(o));
  const pos = positionOuverture(o, murs);
  if (!pos) return null;
  const t = abscisse(pos.mur);
  const [t0, t1] = [Math.min(t(o.a), t(o.b)), Math.max(t(o.a), t(o.b))];
  const vides = videsDuMur(pos.mur, murs, openings, o.id);
  const bord = bordDepuisCoin(pos, s.largeur, Math.max(0, s.depuis), s.depuisB);
  // Le vide visé est celui du bord qu'on a coté : une largeur trop grande ne l'envoie pas chez la voisine.
  const debut = Math.min(s.largeur, largeurMin(o)) / 2;
  const c = s.depuisB ? bord + s.largeur - debut : bord + debut;
  const loin = ([de, a]: [number, number]) => Math.max(0, de - c, c - a);
  // Un vide où elle ne passerait pas n'en est pas un, tant qu'un autre fait l'affaire.
  const assez = vides.filter(([de, a]) => a - de >= Math.min(s.largeur, largeurMin(o)) - EPS);
  const vise = (assez.length > 0 ? assez : vides).sort((x, y) => loin(x) - loin(y))[0];
  if (!vise) return fini(ouvertureCotee(o, murs, s), t1 - t0, false);
  const dejaLa = (t0 + t1) / 2 > vise[0] && (t0 + t1) / 2 < vise[1];
  const [de, a] = dejaLa ? [Math.min(vise[0], t0), Math.max(vise[1], t1)] : vise;
  const largeurMax = Math.max(auCentimetre(a - de), dejaLa ? t1 - t0 : 0);
  const largeur = Math.min(s.largeur, largeurMax);
  const voulu = bordDepuisCoin(pos, largeur, Math.max(0, s.depuis), s.depuisB);
  const b = Math.min(Math.max(voulu, de), a - largeur);
  const cote = ouvertureCotee(o, murs, { ...s, largeur, depuis: Math.max(0, b - pos.retraitA), depuisB: false });
  return fini(cote, largeurMax, Math.abs(b - voulu) > 0.011);
}
/** `decalee` : la position tapée tombait dans un mur ou sur une voisine. */
const fini = <T extends object>(c: T | null, largeurMax: number, decalee: boolean) => (c ? { ...c, largeurMax, decalee } : null);

export type Pose =
  | {
      ok: true;
      a: Pt;
      b: Pt;
      largeur: number;
      /** Le côté où se range ce qui coulisse. */
      pivot?: 'a' | 'b';
      /** La place touchée était trop courte : elle est posée à côté, sur le même mur. */
      aCote?: { ici: number };
    }
  /** Rien ne tient : ce qu'il y a de libre là où l'on a touché, et ce qu'il faut. */
  | { ok: false; libre: number; faut: number; raison: 'court' | 'plein' | 'gardecorps' };

/**
 * OÙ POSER UN MODÈLE SUR CE MUR.
 *
 * Au milieu de la place touchée ; si une porte n'y passerait pas, à côté, sur
 * le même mur droit et dans la même pièce (`aCote`) ; sinon, nulle part, et
 * l'on sait dire pourquoi.
 */
export function placeDeLaPose(
  mur: WallSeg,
  walls: WallSeg[],
  openings: WallSeg[],
  modele: Pick<ReturnType<typeof ficheDe>, 'type' | 'largeur'> & { cle?: CleModele },
  {
    ici,
    aCote = false,
    rooms = [],
  }: { ici?: [number, number]; aCote?: boolean; rooms?: readonly { wallIds?: string[] }[] } = {},
): Pose {
  const faut = largeurMin(modele);
  if (estGardeCorps(mur) || mur.type !== 'wall') return { ok: false, libre: 0, faut, raison: 'gardecorps' };
  const murs = walls.filter((w) => w.type === 'wall' && niveauDe(w) === niveauDe(mur));
  const droit = murDroitDe(mur, murs, aCote);
  const t = abscisse(droit);
  const u = unite(droit);
  const [m0, m1] = [t(mur.a), t(mur.b)];
  const touche: [number, number] = ici ? [m0 + ici[0] * (m1 - m0), m0 + ici[1] * (m1 - m0)] : [m0, m1];
  const milieu = (touche[0] + touche[1]) / 2;
  const tous = videsDuMur(droit, murs, openings);
  /*
    LE BOUT TOUCHÉ BORNE SA PLACE (30/12), sauf là où le mur continue sans que
    rien ne le coupe : ce bout-là n'existe que sur le trait de l'app.
  */
  const [bas, haut] = touche[0] <= touche[1] ? touche : [touche[1], touche[0]];
  const auBout = (x: number) => Math.min(Math.abs(x - m0), Math.abs(x - m1)) < 1e-3;
  const vides = !ici
    ? tous
    : tous.map(([de, a]): [number, number] =>
        milieu > de - EPS && milieu < a + EPS ? [auBout(bas) ? de : Math.max(de, bas), auBout(haut) ? a : Math.min(a, haut)] : [de, a],
      );
  /*
    LES VIDES DE LA PIÈCE TOUCHÉE. Un morceau qui n'en borde aucune en commun
    est le mur d'un autre : la porte ne part pas chez le voisin.
  */
  const sesPieces = (id: string) => rooms.filter((r) => r.wallIds?.includes(id));
  const siennes = sesPieces(mur.id);
  const vaAussi = ([de, a]: [number, number]) =>
    siennes.length === 0 ||
    murs.some((w) => {
      const [w0, w1] = [Math.min(t(w.a), t(w.b)), Math.max(t(w.a), t(w.b))];
      if (Math.min(w1, a) - Math.max(w0, de) < 0.1) return false;
      const p = { x: droit.a.x + u.x * ((w0 + w1) / 2), z: droit.a.z + u.z * ((w0 + w1) / 2) };
      const mi = milieuDe(w);
      return Math.hypot(p.x - mi.x, p.z - mi.z) < 0.1 && sesPieces(w.id).some((r) => siennes.includes(r));
    });
  const long = ([de, a]: [number, number]) => a - de;
  const touches = vides.filter(([de, a]) => Math.min(a, touche[1]) - Math.max(de, touche[0]) > 0.05);
  const auMilieu = touches.find(([de, a]) => milieu >= de - EPS && milieu <= a + EPS);
  const grand = [...touches].sort((x, y) => long(y) - long(x))[0];
  const premier = auMilieu && long(auMilieu) >= Math.min(modele.largeur, long(grand)) - EPS ? auMilieu : ici ? auMilieu ?? grand : grand;
  const libre = premier ? Math.max(0, long(premier)) : 0;
  let place = premier && libre >= faut - EPS ? premier : undefined;
  let ailleurs = false;
  if (!place && aCote) {
    const loin = ([de, a]: [number, number]) => Math.max(0, de - milieu, milieu - a);
    place = vides.filter((x) => long(x) >= faut - EPS && vaAussi(x)).sort((x, y) => loin(x) - loin(y))[0];
    ailleurs = !!place;
  }
  if (!place) return { ok: false, libre: auCentimetre(libre), faut, raison: openings.length > 0 && segLength(mur) >= faut + 0.14 ? 'plein' : 'court' };

  // Dix centimètres de mur à l'angle quand il y en a ; une porte les cède pour garder sa largeur.
  const bord = (x: number, sens: 1 | -1) => (openings.some((o) => Math.abs((sens > 0 ? Math.max(t(o.a), t(o.b)) + ENTRE_VOISINES : Math.min(t(o.a), t(o.b)) - ENTRE_VOISINES) - x) < EPS) ? 0 : TABLEAU);
  const [de, a] = place;
  const marges = bord(de, 1) + bord(a, -1);
  const plafond = modele.type === 'window' ? Math.max(faut, a - de - marges) : a - de;
  const largeur = modele.largeur <= plafond + EPS ? modele.largeur : auCentimetre(plafond);
  // Le jeu se partage : jamais collée à l'angle quand il reste de quoi l'en écarter.
  const jeu = a - de - largeur;
  const ecartA = Math.min(bord(de, 1), jeu / 2);
  const ecartB = Math.min(bord(a, -1), jeu / 2);
  const [c0, c1] = [de + ecartA + largeur / 2, a - ecartB - largeur / 2];
  const centre = Math.min(Math.max(milieu, c0), Math.max(c0, c1));
  const sens = m1 >= m0 ? 1 : -1;
  const en = (c: number): { a: Pt; b: Pt } => {
    const p = (k: number): Pt => ({ x: droit.a.x + u.x * k, z: droit.a.z + u.z * k });
    return sens > 0 ? { a: p(c - largeur / 2), b: p(c + largeur / 2) } : { a: p(c + largeur / 2), b: p(c - largeur / 2) };
  };
  let mieux = centre;
  let pivot: 'a' | 'b' | undefined;
  const champs = modele.cle ? champsDuModele(modele.cle) : {};
  const essai = (c: number): WallSeg => ({ ...droit, ...champs, id: '', type: modele.type, ...en(c) });
  if (glisse(essai(centre))) {
    /*
      CE QUI GLISSE DEMANDE DU MUR À CÔTÉ : elle se décale juste assez pour s'y
      ranger. Aucune place n'en donne assez : au milieu, et on le dira.
    */
    const panneau = (c: number) => {
      const o = essai(c);
      const p = placeDuPanneau(o, murs, openings);
      const besoin = aDeuxVantaux(o) ? largeur / 2 : largeur;
      return { ...p, tient: (aDeuxVantaux(o) ? Math.min(p.a, p.b) : Math.max(p.a, p.b)) >= besoin * 0.92 };
    };
    for (let k = 0; k * 0.02 <= c1 - c0 + 0.02; k++) {
      const c = [centre + k * 0.02, centre - k * 0.02].find((x) => x >= c0 - EPS && x <= c1 + EPS && panneau(x).tient);
      if (c === undefined) continue;
      mieux = c;
      break;
    }
    const p = panneau(mieux);
    pivot = p.b > p.a ? 'b' : 'a';
  }
  return { ok: true, ...en(mieux), largeur, ...(pivot ? { pivot } : {}), ...(ailleurs ? { aCote: { ici: auCentimetre(libre) } } : {}) };
}

/** Pourquoi pas ici, ou pourquoi à côté : la phrase de la pose. `null` : rien à dire. */
export function motDeLaPlace(p: Pose, modele: Pick<ReturnType<typeof ficheDe>, 'type' | 'largeur'>): string | null {
  const porte = modele.type !== 'window';
  if (!p.ok) {
    if (p.raison === 'gardecorps') return 'Un garde-corps ne se perce pas.';
    return p.raison === 'plein'
      ? `Plus de place sur ce mur : ${cm(p.libre)} libres, il en faut ${cm(p.faut)}.`
      : `Mur trop court ici : ${cm(p.libre)}, il en faut ${cm(p.faut)} ${porte ? 'pour passer' : 'pour une fenêtre'}.`;
  }
  if (p.aCote) return `Posée juste à côté : ici, il n’y a que ${cm(p.aCote.ici)}.`;
  return motDuMaximum(modele.largeur, p.largeur);
}

/** Un hublot est rond : sa largeur bute aussi sur le plafond. */
export const largeurMaxDe = (o: WallSeg, walls: WallSeg[], openings: WallSeg[]): number => {
  const l = placeDeLOuverture(o, walls, openings)?.largeurMax ?? 8;
  return estRond(o) ? Math.min(l, hauteurMaxDe(o, walls)) : l;
};
