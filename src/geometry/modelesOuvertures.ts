/**
 * LE CATALOGUE DES PORTES ET DES FENÊTRES — quinze modèles, une seule liste.
 *
 * Relevé du patron : « j'ai l'impression qu'il manque des choix sur l'option
 * porte lors d'un clic sur un mur comme une baie vitrée double, hublot,
 * etc. ». Trois choix (porte, fenêtre, baie libre) ne disaient ni une porte à
 * galandage, ni une porte d'entrée, ni un hublot.
 *
 * UN MODÈLE EST VRAI PARTOUT. La fenêtre de choix, le plan, la 3D, la visite,
 * le PDF, le DXF et le carnet lisent ce fichier : aucun ne décide dans son
 * coin de ce qu'est une porte coulissante.
 *
 * CE QUI SE DÉDUIT NE S'ÉCRIT PAS. Une porte de garage, un placard, une porte
 * double et un passage se reconnaissent déjà à leurs champs (`garage`,
 * `placard`, `vantaux`, `type`) ; `WallSeg.modele` ne porte que les autres.
 * Une menuiserie scannée n'en a pas : `modeleDe` la lit à ses cotes.
 */
import type { Pt, WallSeg } from './floorplan';

/** Les modèles qui s'écrivent sur l'ouverture (voir `WallSeg.modele`). */
export type ModeleOuverture =
  | 'vitree'
  | 'galandage'
  | 'coulissante'
  | 'entree'
  | 'deux'
  | 'un'
  | 'hublot'
  | 'portefenetre'
  | 'baie2'
  | 'baie3';

/** Les quinze cases du catalogue. */
export type CleModele = ModeleOuverture | 'porte' | 'double' | 'placard' | 'garage' | 'passage';

export type FamilleOuverture = 'portes' | 'fenetres' | 'baies' | 'autres';

export interface FicheOuverture {
  cle: CleModele;
  /** Ce qu'on lit sous la vignette. */
  nom: string;
  /** Le nom complet, hors de sa section : bandeau, élévation, carnet. */
  nomLong: string;
  /** Le mot du métier, dit en clair sous le nom : « galandage » n'a rien dit à deux lecteurs neufs sur deux. */
  enClair?: string;
  famille: FamilleOuverture;
  type: 'door' | 'window' | 'opening';
  largeur: number;
  hauteur: number;
  allege: number;
  /**
   * La teinte de pose (voir `ui/teintesPortes`) ; absente : le blanc d'office,
   * comme les portes du scan — le chêne se choisit (patron, 31/12/2026).
   */
  teinte?: string;
}

const ANTHRACITE = '#4A4D52';
const NOIR = '#26272A';

export const CATALOGUE: readonly FicheOuverture[] = [
  { cle: 'porte', nom: 'Porte', nomLong: 'Porte', famille: 'portes', type: 'door', largeur: 0.83, hauteur: 2.04, allege: 0 },
  { cle: 'double', nom: 'Porte double', nomLong: 'Porte double', famille: 'portes', type: 'door', largeur: 1.46, hauteur: 2.04, allege: 0 },
  { cle: 'vitree', nom: 'Porte vitrée', nomLong: 'Porte vitrée', famille: 'portes', type: 'door', largeur: 0.83, hauteur: 2.04, allege: 0, teinte: NOIR },
  { cle: 'galandage', nom: 'À galandage', nomLong: 'Porte à galandage', enClair: 'Rentre dans\u00a0le\u00a0mur', famille: 'portes', type: 'door', largeur: 0.83, hauteur: 2.04, allege: 0 },
  { cle: 'coulissante', nom: 'Coulissante', nomLong: 'Porte coulissante', famille: 'portes', type: 'door', largeur: 0.83, hauteur: 2.04, allege: 0 },
  { cle: 'entree', nom: 'Porte d’entrée', nomLong: 'Porte d’entrée', famille: 'portes', type: 'door', largeur: 0.9, hauteur: 2.15, allege: 0, teinte: ANTHRACITE },
  { cle: 'deux', nom: 'Deux battants', nomLong: 'Fenêtre à deux battants', famille: 'fenetres', type: 'window', largeur: 1.2, hauteur: 1.15, allege: 0.95 },
  { cle: 'un', nom: 'Un battant', nomLong: 'Fenêtre à un battant', famille: 'fenetres', type: 'window', largeur: 0.6, hauteur: 0.95, allege: 1.15 },
  { cle: 'hublot', nom: 'Hublot', nomLong: 'Hublot', famille: 'fenetres', type: 'window', largeur: 0.6, hauteur: 0.6, allege: 1.3 },
  { cle: 'portefenetre', nom: 'Porte-fenêtre', nomLong: 'Porte-fenêtre', famille: 'baies', type: 'window', largeur: 1.4, hauteur: 2.15, allege: 0 },
  { cle: 'baie2', nom: 'Coulissante', nomLong: 'Baie coulissante', famille: 'baies', type: 'window', largeur: 2.4, hauteur: 2.15, allege: 0 },
  { cle: 'baie3', nom: 'Trois panneaux', nomLong: 'Baie à trois panneaux', famille: 'baies', type: 'window', largeur: 3, hauteur: 2.15, allege: 0 },
  { cle: 'placard', nom: 'Placard', nomLong: 'Porte de placard', famille: 'autres', type: 'door', largeur: 1.8, hauteur: 2.5, allege: 0 },
  { cle: 'garage', nom: 'Garage', nomLong: 'Porte de garage', famille: 'autres', type: 'door', largeur: 2.4, hauteur: 2, allege: 0 },
  { cle: 'passage', nom: 'Passage libre', nomLong: 'Passage libre', famille: 'autres', type: 'opening', largeur: 0.9, hauteur: 2.1, allege: 0 },
];

const PAR_CLE = new Map(CATALOGUE.map((f) => [f.cle, f]));

export const ficheDe = (cle: CleModele): FicheOuverture => PAR_CLE.get(cle)!;

/** « 83 × 204 », « Ø 60 ». */
export function cotesDeLaFiche(f: FicheOuverture): string {
  const cm = (v: number) => Math.round(v * 100);
  return f.cle === 'hublot' ? `Ø ${cm(f.largeur)}` : `${cm(f.largeur)} × ${cm(f.hauteur)}`;
}

/**
 * CE QUE CE MODÈLE ÉCRIT SUR L'OUVERTURE. Chaque champ y figure, même vide :
 * passer d'une porte de garage à un hublot doit effacer le garage.
 */
export function champsDuModele(cle: CleModele): Partial<WallSeg> {
  const f = ficheDe(cle);
  const deduit = cle === 'porte' || cle === 'double' || cle === 'placard' || cle === 'garage' || cle === 'passage';
  return {
    type: f.type,
    modele: deduit ? undefined : (cle as ModeleOuverture),
    garage: cle === 'garage' ? true : undefined,
    placard: cle === 'placard' ? true : undefined,
    vantaux: cle === 'double' ? 2 : undefined,
    panneaux: undefined,
    miroir: undefined,
    battant: undefined,
    teintePorte: f.type === 'door' ? f.teinte : undefined,
  };
}

/** À partir de cette largeur, une baie au sol non déclarée coulisse (m) ; deux battants de 90 balaieraient la pièce. */
export const LARGEUR_QUI_COULISSE = 1.8;

/**
 * LE MODÈLE D'UNE OUVERTURE, déclaré ou lu à ses cotes. `sol` : le niveau du
 * sol sous elle dans le repère du relevé (voir `murPorteurDe`).
 */
export function modeleDe(o: WallSeg, sol = 0): CleModele {
  if (o.type === 'opening') return 'passage';
  if (o.type === 'door') {
    if (o.garage) return 'garage';
    if (o.placard) return 'placard';
    if (o.modele && ficheDe(o.modele)?.type === 'door') return o.modele;
    return o.vantaux === 2 ? 'double' : 'porte';
  }
  if (o.modele && ficheDe(o.modele)?.type === 'window') return o.modele;
  const l = Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z);
  if (o.yCenter - o.height / 2 - sol < 0.15) return l >= LARGEUR_QUI_COULISSE ? 'baie2' : 'portefenetre';
  return l >= 0.9 ? 'deux' : 'un';
}

/** Une porte qui coulisse le long du mur ou dans son épaisseur. */
export const glisse = (o: Pick<WallSeg, 'type' | 'modele' | 'garage' | 'placard'>): boolean =>
  o.type === 'door' && !o.garage && !o.placard && (o.modele === 'galandage' || o.modele === 'coulissante');

/**
 * DEUX VANTAUX, OU UN — la double porte coulissante du patron. Une battante le
 * porte sur elle (`vantaux`) ; un modèle du catalogue en a deux aussi dès qu'un
 * seul dépasserait un mètre, ou 1,30 m s'il coulisse. Sous 1,05 m, une porte qui
 * glisse n'en a qu'un : la porte double devenue « À galandage » et ramenée à 83
 * s'appelait encore « Porte double à galandage », avec deux panneaux de 40.
 */
export const LARGEUR_D_UN_VANTAIL = 1.05;
export const aDeuxVantaux = (o: Pick<WallSeg, 'type' | 'modele' | 'garage' | 'placard' | 'vantaux' | 'a' | 'b'>): boolean =>
  o.type === 'door' &&
  !o.garage &&
  !o.placard &&
  ((o.vantaux === 2 && (!glisse(o) || Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z) > LARGEUR_D_UN_VANTAIL)) ||
    (!!o.modele && Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z) > (glisse(o) ? PANNEAU_MAX + 0.01 : LARGEUR_D_UN_VANTAIL)));

/** Le nom complet d'une ouverture : bandeau, élévation, carnet. */
export function nomDuModele(o: WallSeg, sol = 0): string {
  const cle = modeleDe(o, sol);
  if (glisse(o) && aDeuxVantaux(o)) return cle === 'galandage' ? 'Porte double à galandage' : 'Porte double coulissante';
  if (cle === 'vitree' && aDeuxVantaux(o)) return 'Porte double vitrée';
  if (placardBattant(o)) return 'Placard à portes battantes';
  return ficheDe(cle).nomLong;
}

/** Une porte qui a un BATTANT : elle balaie un quart de cercle, elle a un gond. */
export const bat = (o: Pick<WallSeg, 'type' | 'modele' | 'garage' | 'placard'>): boolean =>
  o.type === 'door' && !o.garage && !o.placard && !glisse(o);

/** Un hublot : rond, sa hauteur suit sa largeur. */
export const estRond = (o: Pick<WallSeg, 'type' | 'modele'>): boolean => o.type === 'window' && o.modele === 'hublot';

/**
 * UN PANNEAU DE PLACARD NE DÉPASSE PAS 1,30 M — photo du patron : son dressing
 * de deux mètres a deux panneaux d'un mètre ; l'app lui en donnait trois. Le
 * commerce vend deux panneaux jusqu'à 2,10 m, et le sur-mesure va jusque-là.
 */
export const PANNEAU_MAX = 1.3;
const panneauxDOffice = (o: Pick<WallSeg, 'a' | 'b'>): number =>
  Math.max(2, Math.ceil(Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z) / PANNEAU_MAX - 0.01));

/** Une porte de placard qui bat fait 65 cm au plus, et elles vont par deux ; une seule sur une petite largeur. */
const PORTE_DE_PLACARD_MAX = 0.65;
const portesDOffice = (o: Pick<WallSeg, 'a' | 'b'>): number => {
  const L = Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z);
  return L <= PORTE_DE_PLACARD_MAX ? 1 : 2 * Math.ceil(L / 2 / PORTE_DE_PLACARD_MAX - 0.01);
};

/** Un placard dont les portes battent. */
export const placardBattant = (o: Pick<WallSeg, 'placard' | 'battant'>): boolean => !!o.placard && !!o.battant;

/** Un appui de plus sur « Panneaux » : deux, trois, deux… ; `undefined`, le nombre d'office. */
export function panneauxSuivants(o: WallSeg): number | undefined {
  if (placardBattant(o)) {
    // Des portes de 30 à 75 cm.
    const L = Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z);
    const possibles = [1, 2, 4, 6, 8, 10].filter((n) => n === portesDOffice(o) || (L / n >= 0.3 && L / n <= 0.755));
    const suivant = possibles[(possibles.indexOf(panneauxDe(o)) + 1) % possibles.length];
    return suivant === portesDOffice(o) ? undefined : suivant;
  }
  const office = panneauxDOffice(o);
  const [peu, plus] = office <= 3 ? [2, 3] : [office - 1, office];
  const suivant = panneauxDe(o) === peu ? plus : peu;
  return suivant === office ? undefined : suivant;
}

/** Le panneau de placard qui porte le miroir : un des deux, ou ceux du milieu. */
export const aLeMiroir = (k: number, n: number): boolean => (n <= 2 ? k === 0 : k > 0 && k < n - 1);

/** Le nombre de panneaux d'un modèle qui en fait coulisser plusieurs ; 0 sinon. */
export function panneauxDe(o: WallSeg): number {
  if (o.placard) return o.panneaux ?? (o.battant ? portesDOffice(o) : panneauxDOffice(o));
  if (o.type !== 'window') return 0;
  return o.modele === 'baie3' ? 3 : o.modele === 'baie2' ? 2 : 0;
}

/**
 * VUE DE FACE, OÙ SE TOUCHENT SES PANNEAUX — en parts de sa largeur. Un mur
 * dessiné de face montre autant de panneaux que le plan et le volume. Une
 * fenêtre scannée n'en a pas : on n'invente pas ses battants.
 */
export function jointsDeFace(o: WallSeg): number[] {
  const n = panneauxDe(o) || (aDeuxVantaux(o) || o.modele === 'deux' || o.modele === 'portefenetre' ? 2 : 1);
  return Array.from({ length: n - 1 }, (_, k) => (k + 1) / n);
}

/**
 * LE CAISSON D'UNE PORTE À GALANDAGE, VU DE FACE : de quel bord de la baie à
 * quel point du mur, en mètres le long de la face (`A`, sa direction `u`).
 * C'est là qu'on ne perce pas, et l'électricien doit le lire.
 */
export function caissonsDeFace(o: WallSeg, { A, ux, uz }: { A: Pt; ux: number; uz: number }, walls: readonly WallSeg[], openings: readonly WallSeg[]): [number, number][] {
  if (o.modele !== 'galandage') return [];
  const t = (p: Pt) => (p.x - A.x) * ux + (p.z - A.z) * uz;
  const [ta, tb] = [t(o.a), t(o.b)];
  const s = tb >= ta ? 1 : -1;
  const L = Math.abs(tb - ta);
  const libre = placeDuPanneau(o, walls, openings);
  const deux = aDeuxVantaux(o);
  const l = deux ? L / 2 : L;
  const versA: [number, number] = [ta - s * Math.min(l, libre.a), ta];
  const versB: [number, number] = [tb, tb + s * Math.min(l, libre.b)];
  return (deux ? [versA, versB] : [o.pivot === 'b' ? versB : versA])
    .map(([x, y]): [number, number] => [Math.min(x, y), Math.max(x, y)])
    .filter(([x, y]) => y - x > 0.05);
}

/**
 * TOUS LES CAISSONS DANS CE MUR, celui de la porte d'à côté compris : rangée dans
 * le prolongement du mur droit, elle passait derrière un pan dont la page ne
 * disait rien, et l'on y perçait. Bornés à la face, hauteurs depuis le sol.
 */
export function caissonsDuMur(
  face: { A: Pt; ux: number; uz: number; len: number },
  mur: WallSeg,
  sol: number,
  walls: readonly WallSeg[],
  openings: readonly WallSeg[],
): { id: string; de: number; a: number; y0: number; y1: number }[] {
  const L = Math.hypot(mur.b.x - mur.a.x, mur.b.z - mur.a.z) || 1;
  const hors = (p: Pt) => Math.abs((p.x - mur.a.x) * (mur.b.z - mur.a.z) - (p.z - mur.a.z) * (mur.b.x - mur.a.x)) / L;
  return openings
    .filter((o) => o.modele === 'galandage' && (o.niveau ?? 0) === (mur.niveau ?? 0) && hors(o.a) < 0.1 && hors(o.b) < 0.1)
    .flatMap((o) =>
      caissonsDeFace(o, face, walls, openings).flatMap(([x0, x1]) => {
        const [de, a] = [Math.max(0, x0), Math.min(face.len, x1)];
        const y0 = Math.max(0, o.yCenter - o.height / 2 - sol);
        return a - de < 0.05 ? [] : [{ id: o.id, de, a, y0, y1: y0 + o.height }];
      }),
    );
}

// --------------------------------------------------- le dessin en plan

/** Un trait du plan, en mètres. */
export interface TraitDeMenuiserie {
  pts: Pt[];
  /**
   * `vantail` : ce qui bouge ; `verre` : un vitrage ; `poche` : le caisson noyé
   * dans la maçonnerie (il se dessine en pointillé, EN CLAIR sur le noir du mur) ;
   * `course` : le trajet, en tireté.
   */
  role: 'vantail' | 'verre' | 'poche' | 'course';
}

/** L'épaisseur du mur autour de la baie (voir `BaieDuPoche`). */
export interface EpaisseurDeBaie {
  a: Pt;
  b: Pt;
  n: Pt;
  plus: number;
  moins: number;
  coeur: number;
  /** Le mur libre au-delà de chaque tableau (voir `placeDuPanneau`). Absent : on n'en sait rien. */
  libre?: { a: number; b: number };
  /** Le même, sur la face opposée à `n` : ce qui court en applique n'y trouve pas les mêmes cloisons. */
  libreMoins?: { a: number; b: number };
}

/**
 * OÙ UN PANNEAU PEUT SE RANGER, sur la droite d'un mur : le mur d'un seul tenant
 * qui le porte, et ce qui l'y arrête. En mètres depuis `o.a`, vers `o.b`.
 */
export interface LogisDuMur {
  debut: number;
  fin: number;
  pris: [number, number][];
}

/** Au-delà, un mur en travers se voit de ce côté-là (m) : ce n'est plus l'épaisseur du nôtre. */
const DEPASSE = 0.2;

/**
 * Le caisson est DANS le mur : une cloison qui bute contre lui ne l'arrête pas,
 * il continue derrière, comme le mur. L'arrêtent le mur qui le traverse, le
 * refend plus épais que lui, son dernier angle, une fenêtre. Un panneau EN
 * APPLIQUE court sur une face : seul ce qui bute de ce côté le gêne.
 * `face` : la normale de cette face ; sans elle, les deux comptent.
 * `franchir: false` : le caisson s'arrête à la première cloison (on le préfère).
 */
export function logisDuMur(
  o: WallSeg,
  walls: readonly WallSeg[],
  openings: readonly WallSeg[],
  { face = null, franchir = true }: { face?: Pt | null; franchir?: boolean } = {},
): LogisDuMur {
  const L = Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z);
  if (L < 1e-6) return { debut: 0, fin: 0, pris: [] };
  const u = { x: (o.b.x - o.a.x) / L, z: (o.b.z - o.a.z) / L };
  const t = (p: Pt) => (p.x - o.a.x) * u.x + (p.z - o.a.z) * u.z;
  const d = (p: Pt) => (p.z - o.a.z) * u.x - (p.x - o.a.x) * u.z;
  const dansLeMur = o.modele === 'galandage';
  const droits: [number, number, number][] = [];
  const travers: { x: number; e: number; plus: boolean; moins: boolean }[] = [];
  for (const w of walls) {
    if (w.type !== 'wall' || w.nature === 'gardecorps' || (w.niveau ?? 0) !== (o.niveau ?? 0)) continue;
    const [t0, t1, d0, d1] = [t(w.a), t(w.b), d(w.a), d(w.b)];
    if (Math.abs(d0 - d1) < 0.1 * Math.abs(t1 - t0)) {
      if (Math.abs(d0) < 0.2) droits.push([Math.min(t0, t1), Math.max(t0, t1), w.epaisseur ?? 0.14]);
      continue;
    }
    // Un mur en travers, qui touche ou coupe le nôtre.
    if (Math.min(d0, d1) > DEPASSE || Math.max(d0, d1) < -DEPASSE) continue;
    const x = Math.abs(d1 - d0) < 1e-6 ? t0 : t0 + (t1 - t0) * Math.min(1, Math.max(0, -d0 / (d1 - d0)));
    travers.push({ x, e: (w.epaisseur ?? 0.14) / 2, plus: Math.max(d0, d1) > DEPASSE, moins: Math.min(d0, d1) < -DEPASSE });
  }
  // Le mur qui la porte, tous ses morceaux bout à bout.
  let [debut, fin] = [Infinity, -Infinity];
  let ep = 0;
  for (const [t0, t1, e] of droits) if (t0 < L / 2 && t1 > L / 2) [debut, fin, ep] = [Math.min(debut, t0), Math.max(fin, t1), Math.max(ep, e)];
  for (let k = 0; k < droits.length; k++) {
    const suite = droits.find(([t0, t1]) => (t0 < debut - 1e-3 && t1 > debut - 0.06) || (t1 > fin + 1e-3 && t0 < fin + 0.06));
    if (!suite) break;
    [debut, fin] = [Math.min(debut, suite[0]), Math.max(fin, suite[1])];
  }
  if (debut > fin) [debut, fin] = [-Infinity, Infinity];
  const versPlus = face ? face.z * u.x - face.x * u.z > 0 : null;
  const pris: [number, number][] = [];
  for (const m of travers) {
    const ici = travers.filter((v) => Math.abs(v.x - m.x) < 0.12);
    const auBout = m.x - m.e < debut + 0.05 || m.x + m.e > fin - 0.05;
    const gene = dansLeMur
      ? !franchir || auBout || m.e * 2 > ep + 0.04 || (ici.some((v) => v.plus) && ici.some((v) => v.moins))
      : versPlus === null || (versPlus ? m.plus : m.moins);
    if (gene) pris.push([m.x - m.e, m.x + m.e]);
  }
  for (const q of openings) {
    if (q.id === o.id || (q.niveau ?? 0) !== (o.niveau ?? 0) || Math.abs(d(q.a)) > 0.2 || Math.abs(d(q.b)) > 0.2) continue;
    pris.push([Math.min(t(q.a), t(q.b)), Math.max(t(q.a), t(q.b))]);
  }
  return { debut, fin, pris };
}

/** Le mur libre de part et d'autre d'une baie qui irait de `t0` à `t1` (m). */
export function libreAutour({ debut, fin, pris }: LogisDuMur, t0: number, t1: number): { a: number; b: number } {
  const c = (t0 + t1) / 2;
  const place = { a: Math.max(0, t0 - debut), b: Math.max(0, fin - t1) };
  for (const [de, a] of pris) {
    if (a <= c) place.a = Math.min(place.a, Math.max(0, t0 - a));
    else if (de >= c) place.b = Math.min(place.b, Math.max(0, de - t1));
  }
  return place;
}

/**
 * LE MUR PLEIN au-delà de `o.a` et de `o.b`, pour son panneau (m). Le caisson
 * d'une porte à galandage traversait le refend et finissait dans la pièce d'à
 * côté (superviseur design, 30/12/2026).
 */
export function placeDuPanneau(o: WallSeg, walls: readonly WallSeg[], openings: readonly WallSeg[], face: Pt | null = null): { a: number; b: number } {
  const L = Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z);
  return L < 1e-6 ? { a: 0, b: 0 } : libreAutour(logisDuMur(o, walls, openings, { face }), 0, L);
}

/** Une poignée dépasse toujours : elle se range sans ses huit derniers centimètres sur cent. */
export const PART_RANGEE = 0.92;

/**
 * CE QU'IL FAUT DE MUR À CÔTÉ D'UNE PORTE QUI GLISSE, et ce qu'il y en a, du
 * côté où elle se range (m). `null` : elle bat, ou elle a toute sa place.
 */
export function logementQuiManque(o: WallSeg, walls: readonly WallSeg[], openings: readonly WallSeg[], face: Pt | null = null): { faut: number; ilYA: number } | null {
  if (!glisse(o)) return null;
  const L = Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z);
  const deux = aDeuxVantaux(o);
  const place = placeDuPanneau(o, walls, openings, face);
  const faut = deux ? L / 2 : L;
  const ilYA = deux ? Math.min(place.a, place.b) : o.pivot === 'b' ? place.b : place.a;
  return ilYA >= faut * PART_RANGEE - 1e-6 ? null : { faut, ilYA };
}

const EP_VANTAIL = 0.04;

/**
 * CE QUI COULISSE, DESSINÉ COMME CHEZ UN ARCHITECTE. Null pour tout ce qui
 * bat ou reste fixe : ceux-là gardent leur dessin.
 *
 *   — coulissante : le panneau le long du mur, à demi ouvert, et sa course ;
 *   — galandage : le panneau à demi rentré, et le caisson dans le mur ;
 *   — à deux vantaux : chacun sa moitié, et ils s'écartent l'un de l'autre ;
 *   — baie, placard : les panneaux décalés, chacun sur son rail ;
 *   — placard à portes battantes : les portes entrouvertes, deux par deux.
 *
 * `versPiece` : la normale du côté où court la porte coulissante.
 */
export function traitsCoulissants(o: WallSeg, baie: EpaisseurDeBaie, versPiece: Pt | null): TraitDeMenuiserie[] | null {
  const { a, b, n } = baie;
  const L = Math.hypot(b.x - a.x, b.z - a.z);
  if (L < 0.05) return null;
  const u = { x: (b.x - a.x) / L, z: (b.z - a.z) / L };
  const en = (t: number, d: number): Pt => ({ x: a.x + u.x * t + n.x * d, z: a.z + u.z * t + n.z * d });
  const lame = (t0: number, t1: number, d0: number, d1: number, role: TraitDeMenuiserie['role']): TraitDeMenuiserie => ({
    pts: [en(t0, d0), en(t1, d0), en(t1, d1), en(t0, d1), en(t0, d0)],
    role,
  });
  if (glisse(o)) {
    const deux = aDeuxVantaux(o);
    // Vers `a`, le panneau recule ; vers `b`, il avance (voir `flipBattant`).
    const versA = (Math.abs((baie.a.x - o.a.x) * u.x + (baie.a.z - o.a.z) * u.z) < L / 2) === ((o.pivot ?? 'a') === 'a');
    const cote = versA ? -1 : 1;
    const auDos = !!versPiece && versPiece.x * n.x + versPiece.z * n.z < 0;
    // En applique, le mur libre se compte sur la face où il court.
    const libre = auDos && o.modele !== 'galandage' ? baie.libreMoins ?? baie.libre : baie.libre;
    const place = (s: number, voulu: number) => Math.min(voulu, (s < 0 ? libre?.a : libre?.b) ?? Infinity);
    const t0 = cote * place(cote, L / 2);
    const bout = versA ? 0 : L;
    if (o.modele === 'galandage') {
      const e = Math.min(EP_VANTAIL / 2, (baie.plus + baie.moins) / 6);
      const c = Math.min(e * 2, (baie.plus + baie.moins) / 3);
      const fond = bout + cote * place(cote, L);
      if (deux) {
        return [-1, 1].flatMap((s): TraitDeMenuiserie[] => {
          const [p0, p1] = s < 0 ? [-place(s, L / 2), 0] : [L, L + place(s, L / 2)];
          const x = s < 0 ? -place(s, L / 4) : L / 2 + place(s, L / 4);
          return [
            { pts: s < 0 ? [en(p1, baie.coeur - c), en(p0, baie.coeur - c), en(p0, baie.coeur + c), en(p1, baie.coeur + c)] : [en(p0, baie.coeur - c), en(p1, baie.coeur - c), en(p1, baie.coeur + c), en(p0, baie.coeur + c)], role: 'poche' },
            lame(x, x + L / 2, baie.coeur - e, baie.coeur + e, 'vantail'),
          ];
        });
      }
      return [
        {
          pts: [en(bout, baie.coeur - c), en(fond, baie.coeur - c), en(fond, baie.coeur + c), en(bout, baie.coeur + c)],
          role: 'poche',
        },
        lame(t0, t0 + L, baie.coeur - e, baie.coeur + e, 'vantail'),
      ];
    }
    const s = auDos ? -1 : 1;
    const nu = s > 0 ? baie.plus : baie.moins;
    const [d0, d1] = [s * (nu + 0.015), s * (nu + 0.015 + EP_VANTAIL)];
    const dc = s * (nu + 0.015 + EP_VANTAIL / 2);
    if (deux) {
      const [ga, dr] = [place(-1, L / 4), place(1, L / 4)];
      return [
        lame(-ga, L / 2 - ga, d0, d1, 'vantail'),
        lame(L / 2 + dr, L + dr, d0, d1, 'vantail'),
        { pts: [en(L / 2 - ga, dc), en(L / 2 + dr, dc)], role: 'course' },
      ];
    }
    return [
      lame(t0, t0 + L, d0, d1, 'vantail'),
      { pts: versA ? [en(L + t0, dc), en(L, dc)] : [en(0, dc), en(t0, dc)], role: 'course' },
    ];
  }
  const p = panneauxDe(o);
  if (p === 0) return null;
  if (placardBattant(o)) {
    const s = versPiece && versPiece.x * n.x + versPiece.z * n.z < 0 ? -1 : 1;
    const nu = s * (s > 0 ? baie.plus : baie.moins);
    const l = L / p;
    // Entrouvertes d'un tiers : la charnière se lit, et l'arc ne mange pas la chambre.
    const [c, h] = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
    return Array.from({ length: p }, (_, k) => {
      // Par paires, elles s'ouvrent dos à dos : la charnière est au bord de la paire.
      const [gond, vers] = k % 2 === 0 ? [k * l, 1] : [(k + 1) * l, -1];
      const q = (t: number, e: number) => en(gond + vers * (t * c - e * h), nu + s * (t * h + e * c));
      const e = EP_VANTAIL * 0.6;
      return { pts: [q(0, 0), q(l, 0), q(l, e), q(0, e), q(0, 0)], role: 'vantail' as const };
    });
  }
  const role = o.type === 'window' ? 'verre' : 'vantail';
  const ecart = Math.min(0.03, (baie.plus + baie.moins) / 5);
  const recouvre = 0.05;
  return Array.from({ length: p }, (_, k) => {
    const d = baie.coeur + (k % 2 === 0 ? ecart : -ecart);
    const t0 = Math.max(0, (k * L) / p - recouvre / 2);
    const t1 = Math.min(L, ((k + 1) * L) / p + recouvre / 2);
    return lame(t0, t1, d - ecart * 0.55, d + ecart * 0.55, role);
  });
}
