/**
 * L'EXPORT DXF — la porte des architectes et des bureaux d'études.
 *
 * L'application ne sortait que du PDF : un document qu'on LIT, jamais un
 * dessin qu'on REPREND. Un architecte, un économiste de la construction, un
 * cuisiniste, une menuiserie demandent un fichier qu'ils ouvrent dans
 * AutoCAD, ArchiCAD, SketchUp ou leur machine à commande numérique — et l'on
 * ne pouvait pas répondre. C'est le format d'échange du bâtiment depuis
 * quarante ans ; ne pas l'avoir ferme la porte des clients qui paient le
 * mieux.
 *
 * ON ÉCRIT DU R12 (AC1009), le dialecte que TOUT lit — y compris les vieux
 * logiciels de menuiserie et les découpeuses. Les versions récentes
 * apportent des entités dont un plan de logement n'a aucun besoin, et
 * referment la compatibilité qu'on cherchait précisément à ouvrir. C'est
 * pour la même raison qu'on s'en tient à quatre entités : LINE, POLYLINE,
 * CIRCLE et TEXT. Un dessin fait de primitives simples s'ouvre partout et se
 * retouche sans surprise.
 *
 * LE FICHIER EST EN MILLIMÈTRES et son axe est retourné : ce sont les deux
 * conventions du dessin de bâtiment, et les deux erreurs qui ne se voient
 * qu'une fois le mobilier commandé.
 */
import { symboleDuModele } from '../geometry/symboles2d';
import { modeleVu } from '../geometry/furniture';
import { dansLeBati, pocheDesMurs } from '../geometry/poche';
import { posesDesVolets, traitsDuVolet } from '../geometry/volets';
import { contourDuQuad, seDistingue, tracesDesGardeCorps, type NatureMur } from '../geometry/natureMurs';
import {
  arcDuBattant,
  demiFacesDe,
  epaisseurDe,
  pivotsDesBattants,
  planFrameAngle,
  bornesAuNu,
  roomParts,
  segLength,
  longueurCotee,
  wallQuadsOf,
  type Pt,
  type WallSeg,
  normaleVersLaPiece,
  coteDuPanneau,
} from '../geometry/floorplan';
import { aDeuxVantaux, bat, traitsCoulissants } from '../geometry/modelesOuvertures';
import { FIXTURES, type Fixture } from '../geometry/electrical';
import { CEILINGS, type CeilingFixture } from '../geometry/ceiling';
import { longueurDuRuban } from '../geometry/ruban';
import { deplierLigatures, frM2 } from '../ui/mots';
import { nomDeFichier } from './nomDeFichier';

/** Un calque du fichier : son nom, et sa couleur d'index AutoCAD. */
export interface CalqueDxf {
  nom: string;
  /** Index de couleur : 7 = noir/blanc selon le fond, 1 = rouge, 5 = bleu… */
  couleur: number;
  /** Le calque se trace en tireté (`DASHED`) : les murs à démolir. */
  tirete?: boolean;
}

/**
 * LES CALQUES, comme un dessinateur les attend.
 *
 * Un architecte éteint les calques qui ne le concernent pas : s'il reçoit un
 * plan où tout est mélangé, il ne peut ni le nettoyer ni l'intégrer à son
 * fond. Le préfixe évite d'écraser SES calques à lui en collant notre
 * dessin dans son projet.
 */
export const DXF_CALQUES: CalqueDxf[] = [
  { nom: 'ECHOPLAN-MURS', couleur: 7 },
  { nom: 'ECHOPLAN-OUVERTURES', couleur: 5 },
  /*
    UN CALQUE PAR NATURE DE MENUISERIE.

    Tout sortait en un segment sur un calque unique : porte, fenêtre et baie
    libre, le même trait. Celui qui reçoit le fichier rouvrait le plan dans
    son logiciel, ne voyait que des trous dans des murs, et redessinait à la
    main les battants qu'on lui avait déjà donnés sur le PDF — deux dessins
    du même logement qui ne disent pas la même chose, et c'est celui qu'on
    croit à jour qui se trompe.

    Séparés, parce que c'est ainsi qu'un architecte travaille : il éteint ce
    qui ne le concerne pas.
  */
  { nom: 'ECHOPLAN-PORTES', couleur: 5 },
  { nom: 'ECHOPLAN-FENETRES', couleur: 4 },
  { nom: 'ECHOPLAN-VOLETS', couleur: 9 },
  /*
    UN CALQUE PAR NATURE DE MUR (voir `natureMurs`) : le contour de chaque
    cloison, doublage, mur à démolir ou à créer, par-dessus la maçonnerie —
    l'architecte hachure ou éteint chaque famille à sa guise.
  */
  { nom: 'ECHOPLAN-CLOISONS', couleur: 8 },
  { nom: 'ECHOPLAN-DOUBLAGES', couleur: 9 },
  /*
    À DÉMOLIR, EN TIRETÉ — comme sur le PDF : en trait continu, le DXF
    disait « mur » là où le dossier disait « mur qui part ».
  */
  { nom: 'ECHOPLAN-A-DEMOLIR', couleur: 2, tirete: true },
  { nom: 'ECHOPLAN-A-CREER', couleur: 1 },
  { nom: 'ECHOPLAN-GARDE-CORPS', couleur: 8 },
  { nom: 'ECHOPLAN-MEUBLES', couleur: 8 },
  // Leurs noms à part : on les éteint sans perdre le dessin.
  { nom: 'ECHOPLAN-MEUBLES-NOMS', couleur: 8 },
  { nom: 'ECHOPLAN-ELEC', couleur: 1 },
  // Le plafond : points lumineux et rubans LED (revue « Claire »).
  { nom: 'ECHOPLAN-ECLAIRAGE', couleur: 5 },
  { nom: 'ECHOPLAN-PIECES', couleur: 3 },
  { nom: 'ECHOPLAN-COTES', couleur: 4 },
];

const CALQUE = {
  murs: 'ECHOPLAN-MURS',
  ouvertures: 'ECHOPLAN-OUVERTURES',
  portes: 'ECHOPLAN-PORTES',
  fenetres: 'ECHOPLAN-FENETRES',
  meubles: 'ECHOPLAN-MEUBLES',
  nomsDesMeubles: 'ECHOPLAN-MEUBLES-NOMS',
  elec: 'ECHOPLAN-ELEC',
  eclairage: 'ECHOPLAN-ECLAIRAGE',
  pieces: 'ECHOPLAN-PIECES',
  cotes: 'ECHOPLAN-COTES',
} as const;

/** Le relevé, tel que le DXF a besoin de le connaître. */
export interface PlanPourDxf {
  walls: WallSeg[];
  openings: WallSeg[];
  rooms: { id: string; name: string; wallIds?: string[] }[];
  /*
    L appareillage, reduit a ce que le dessin en fait : ce qu il est, sur
    quel mur, et a quelle cote. Sa hauteur et son groupe ne se voient pas
    sur un plan — on ne les demande donc pas. Sa face, quand on la connait,
    dit de quel cote d'un refend ecrire son nom.
  */
  fixtures: (Pick<Fixture, 'id' | 'kind' | 'wallId' | 'along'> & { side?: 1 | -1 })[];
  /** `nom` : celui de l'app (voir `avecSonNom`), écrit sur le meuble. */
  objects?: { id: string; modele?: string; nom?: string; transform: number[]; width: number; depth: number }[];
  /**
   * LE PLAFOND — revue « Claire » : le ruban LED n'existait jamais en DXF.
   * Ce qui y est posé, sur son calque ; un ruban, à son tracé.
   */
  ceiling?: Pick<CeilingFixture, 'id' | 'kind' | 'at' | 'trace' | 'ferme'>[];
}

/**
 * TRANSLITTÉRATION — le R12 ne transporte pas nos accents.
 *
 * Le format est de l'ASCII : un « é » y devient un caractère de contrôle, et
 * le fichier s'ouvre avec des noms de pièces illisibles — quand il s'ouvre.
 * On translittère donc, plutôt que de livrer un dessin sali : « Séjour »
 * devient « Sejour », ce qu'un dessinateur lit sans y penser.
 */
export function sansAccent(s: string): string {
  // « œ », « æ », « ß » : deux lettres, pas zéro (voir `deplierLigatures`).
  return deplierLigatures(s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[«»]/g, '"')
    .replace(/[’‘]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/²/g, '2')
    .replace(/[^\x20-\x7E]/g, '');
}

/** Le millimètre, unité du plan de bâtiment. */
const MM = 1000;

/**
 * Un point du relevé vers le repère du dessin.
 *
 * DEUX CONVERSIONS, et les deux comptent. Les MÈTRES deviennent des
 * millimètres — c'est l'unité dans laquelle travaillent les plans
 * d'exécution. Et l'AXE SE RETOURNE : le relevé compte z vers le bas, comme
 * un écran, le DXF y vers le haut, comme les mathématiques. Sans ce
 * retournement, le plan s'ouvre EN MIROIR chez le destinataire — portes à
 * gauche au lieu de la droite —, une erreur qui ne se voit qu'une fois le
 * mobilier commandé.
 */
/*
  LE DESSIN SUR LA TRAME DU LOGEMENT — revues « Gérard » et « Bérénice » : le
  PDF redressait le plan, le DXF le livrait dans le repère du scan, tourné de
  17° ou 27°. Comme le PDF, il tourne la géométrie avant de la poser : les
  murs sortent d'aplomb. Posée à chaque `buildDxf`.
*/
let tourner: (p: Pt) => Pt = (p) => p;
/*
  L'ÉTENDUE DU DESSIN, relevée au passage — chaque point écrit passe par
  `pt`. Remise à zéro à chaque `buildDxf`, elle remplit $EXTMIN et $EXTMAX
  (voir l'en-tête).
*/
let etendue = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
const pt = (p: Pt) => {
  const q = tourner(p);
  const r = { x: q.x * MM, y: -q.z * MM };
  if (Number.isFinite(r.x) && Number.isFinite(r.y)) {
    if (r.x < etendue.x0) etendue.x0 = r.x;
    if (r.x > etendue.x1) etendue.x1 = r.x;
    if (r.y < etendue.y0) etendue.y0 = r.y;
    if (r.y > etendue.y1) etendue.y1 = r.y;
  }
  return r;
};

/**
 * LE TIRETÉ, EN MILLIMÈTRES DU BÂTIMENT — le fichier est en millimètres :
 * un motif de 0,5 unité (celui des gabarits d'AutoCAD, pensé en pouces de
 * papier) ferait des traits d'un demi-millimètre sur un mur de quatre
 * mètres, et la ligne paraîtrait continue. 150 mm de trait, 75 mm de blanc :
 * au 1:50, trois millimètres et un et demi sur la feuille, comme au PDF.
 */
export const TIRETE_MM = { trait: 150, blanc: 75 };

/*
  LES TEXTES DÉJÀ ÉCRITS, en millimètres du dessin : le nom d'un appareil s'en
  écarte (voir `sigle`). Remis à zéro à chaque `buildDxf`.
*/
interface BoiteDxf {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
let ecrits: BoiteDxf[] = [];
/** La chasse d'une lettre, en part de sa hauteur : chaque logiciel a sa police, on prend large. */
const CHASSE = 0.85;

/** La place d'un texte de `de` à `a` le long de sa ligne (`r`, en radians), à partir de son pied. */
function empriseDuTexte(pied: { x: number; y: number }, r: number, de: number, a: number, h: number): BoiteDxf {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const s of [de, a]) {
    for (const k of [0, h]) {
      xs.push(pied.x + Math.cos(r) * s - Math.sin(r) * k);
      ys.push(pied.y + Math.sin(r) * s + Math.cos(r) * k);
    }
  }
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

const seTouchent = (a: BoiteDxf, b: BoiteDxf) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/** La marge autour du dessin dans l'étendue déclarée : 5 % de chaque côté. */
const MARGE_ETENDUE = 0.05;

/** Une paire code/valeur, la brique unique du format. */
const paire = (code: number | string, valeur: string | number) =>
  `${code}\n${valeur}\n`;

function ligne(calque: string, a: Pt, b: Pt): string {
  const p1 = pt(a);
  const p2 = pt(b);
  return (
    paire(0, 'LINE') +
    paire(8, calque) +
    paire(10, p1.x.toFixed(2)) +
    paire(20, p1.y.toFixed(2)) +
    paire(30, '0.0') +
    paire(11, p2.x.toFixed(2)) +
    paire(21, p2.y.toFixed(2)) +
    paire(31, '0.0')
  );
}

/**
 * Une polyligne fermée — le contour d'un mur, d'un meuble.
 *
 * Le R12 ne connaît pas LWPOLYLINE : il faut une POLYLINE suivie d'autant de
 * VERTEX que de sommets, puis un SEQEND. C'est verbeux, et c'est ce que tous
 * les logiciels savent relire.
 */
function polyligne(calque: string, points: Pt[], fermee = true): string {
  if (points.length < 2) return '';
  let out =
    paire(0, 'POLYLINE') +
    paire(8, calque) +
    paire(66, 1) +
    paire(70, fermee ? 1 : 0) +
    paire(10, '0.0') +
    paire(20, '0.0') +
    paire(30, '0.0');
  for (const p of points) {
    const q = pt(p);
    out +=
      paire(0, 'VERTEX') +
      paire(8, calque) +
      paire(10, q.x.toFixed(2)) +
      paire(20, q.y.toFixed(2)) +
      paire(30, '0.0');
  }
  return out + paire(0, 'SEQEND') + paire(8, calque);
}

/**
 * LE NOM D'UN APPAREIL, D'ÉQUERRE AU MUR — revue des exports : posés à plat,
 * les noms de trois prises voisines s'écrivaient l'un sur l'autre, et dans la
 * maçonnerie. `places` donne les sens où l'écrire, le préféré d'abord, et à
 * quelle distance du point il commence. La première place libre l'emporte, en
 * se décalant au besoin de quelques lignes ; rien de libre, la première.
 * `autres` : les points voisins, dont le nom ne s'approche pas plus que du sien.
 */
function sigle(calque: string, p: Pt, places: { n: Pt; loin: number }[], s: string, autres: Pt[] = []): string {
  const H = 100;
  const q = pt(p);
  const L = sansAccent(s).length * H * CHASSE;
  const voisins = autres.map(pt);
  let pose: { x: number; y: number; r: number; retourne: boolean; boite: BoiteDxf } | null = null;
  let libre = false;
  for (const { n, loin } of places) {
    const d = tourner(n);
    // Lisible depuis le bas ou la droite : vers la gauche ou le bas, le mot
    // se retourne et FINIT contre son appareil.
    const brut = (Math.atan2(-d.z, d.x) * 180) / Math.PI;
    const retourne = brut > 90.5 || brut <= -89.5;
    const r = ((retourne ? brut + 180 : brut) * Math.PI) / 180;
    const sens = retourne ? -1 : 1;
    for (const k of [0, 1, -1, 2, -2, 3, -3]) {
      const h = k * 1.3 * H - H / 2;
      const x = q.x + Math.cos(r) * sens * loin * MM - Math.sin(r) * h;
      const y = q.y + Math.sin(r) * sens * loin * MM + Math.cos(r) * h;
      const boite = empriseDuTexte({ x, y }, r, retourne ? -L : 0, retourne ? 0 : L, H);
      const ecart = (c: { x: number; y: number }) => Math.hypot(x - Math.sin(r) * (H / 2) - c.x, y + Math.cos(r) * (H / 2) - c.y);
      libre = !ecrits.some((b) => seTouchent(b, boite)) && voisins.every((v) => ecart(v) > ecart(q));
      if (libre || !pose) pose = { x, y, r, retourne, boite };
      if (libre) break;
    }
    if (libre) break;
  }
  if (!pose) return '';
  const { x, y, r, retourne, boite } = pose;
  ecrits.push(boite);
  // Écrit hors des murs, il compte dans l'étendue : sans quoi le dessin
  // s'ouvrirait sur des noms coupés.
  etendue = {
    x0: Math.min(etendue.x0, boite.x0),
    y0: Math.min(etendue.y0, boite.y0),
    x1: Math.max(etendue.x1, boite.x1),
    y1: Math.max(etendue.y1, boite.y1),
  };
  const debut = retourne ? { x: x - Math.cos(r) * L, y: y - Math.sin(r) * L } : { x, y };
  return (
    paire(0, 'TEXT') +
    paire(8, calque) +
    paire(10, debut.x.toFixed(2)) +
    paire(20, debut.y.toFixed(2)) +
    paire(30, '0.0') +
    paire(40, H.toFixed(1)) +
    paire(1, sansAccent(s)) +
    paire(50, ((r * 180) / Math.PI).toFixed(1)) +
    // Calé à droite, le R12 prend le point d'alignement (11/21).
    (retourne ? paire(72, 2) + paire(11, x.toFixed(2)) + paire(21, y.toFixed(2)) + paire(31, '0.0') : '')
  );
}

/**
 * Un texte couché selon `angle` (degrés), centré sur son point : le R12
 * prend alors le point d'alignement (11/21), et garde le point d'insertion
 * pour les logiciels qui l'ignorent.
 */
function texteCentre(calque: string, p: Pt, hauteurMm: number, angle: number, s: string): string {
  const q = pt(p);
  const demi = (sansAccent(s).length * hauteurMm * CHASSE) / 2;
  ecrits.push(empriseDuTexte(q, (angle * Math.PI) / 180, -demi, demi, hauteurMm));
  return motCentre(calque, q, hauteurMm, angle, s);
}

/** Le même, son pied déjà en millimètres du dessin. */
function motCentre(calque: string, q: { x: number; y: number }, hauteurMm: number, angle: number, s: string): string {
  return (
    paire(0, 'TEXT') +
    paire(8, calque) +
    paire(10, q.x.toFixed(2)) +
    paire(20, q.y.toFixed(2)) +
    paire(30, '0.0') +
    paire(40, hauteurMm.toFixed(1)) +
    paire(1, sansAccent(s)) +
    paire(50, angle.toFixed(1)) +
    paire(72, 1) +
    paire(11, q.x.toFixed(2)) +
    paire(21, q.y.toFixed(2)) +
    paire(31, '0.0')
  );
}

/** Le nom d'un meuble, dans son emprise et dans son sens ; rien s'il ne tient nulle part. */
function nomDuMeubleDedans(
  nom: string,
  o: { transform: number[]; width: number; depth: number },
  traits: BoiteDxf[],
): string {
  const t = o.transform;
  const lx = Math.hypot(t[0], t[2]) || 1;
  const centre = { x: t[12], z: t[14] };
  const u = tourner({ x: t[0] / lx, z: t[2] / lx });
  // Il se coupe à l'espace, et après un trait d'union (« Lave- / linge »).
  const mots = sansAccent(nom).trim().split(/\s+|(?<=-)(?=\p{L})/u).filter(Boolean);
  const joindre = (ms: string[]) => ms.join(' ').replace(/- /g, '-');
  if (mots.length === 0) return '';
  const long = (ls: string[]) => Math.max(...ls.map((l) => l.length));
  /** Les mots rangés sur `n` lignes au plus, la plus longue au plus court. */
  const ranger = (ms: string[], n: number): string[] =>
    ms.slice(1).reduce<string[]>((mieux, _, i) => {
      const essai = [joindre(ms.slice(0, i + 1)), ...ranger(ms.slice(i + 1), n - 1)];
      return n > 1 && long(essai) < long(mieux) ? essai : mieux;
    }, [joindre(ms)]);
  const c = pt(centre);
  const JEU = 20;
  // Le long du grand côté d'abord, puis en travers.
  const sens = (o.width >= o.depth ? [0, 90] : [90, 0]).map((plus) => {
    let r = (Math.atan2(-u.z, u.x) * 180) / Math.PI + plus;
    while (r > 90.5) r -= 180;
    while (r <= -89.5) r += 180;
    const [L, l] = plus === 0 ? [o.width, o.depth] : [o.depth, o.width];
    return { angle: r, L: L * MM - 2 * JEU, l: l * MM - 2 * JEU };
  });
  const PLACES = [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1, -1];
  for (const h of [90, 75, 60, 50, 40, 35]) {
    for (const { angle, L, l } of sens) {
      const r = (angle * Math.PI) / 180;
      for (const lignes of [1, 2, 3].map((n) => ranger(mots, n))) {
        const demi = (long(lignes) * h * CHASSE) / 2;
        const haut = (lignes.length - 1) * 1.45 * h + h;
        if (2 * demi > L || haut > l) continue;
        for (const ky of PLACES) {
          for (const kx of PLACES) {
            const dx = (kx * (L - 2 * demi)) / 2;
            const dy = (ky * (l - haut)) / 2;
            // Le pied de la dernière ligne, puis chacune au-dessus.
            const pieds = lignes.map((_, i) => {
              const k = dy - haut / 2 + (lignes.length - 1 - i) * 1.45 * h;
              return { x: c.x + Math.cos(r) * dx - Math.sin(r) * k, y: c.y + Math.sin(r) * dx + Math.cos(r) * k };
            });
            const boites = pieds.map((p, i) => {
              const d = (lignes[i].length * h * CHASSE) / 2;
              return empriseDuTexte(p, r, -d, d, h);
            });
            if (boites.some((b) => ecrits.some((x) => seTouchent(x, b)) || traits.some((x) => seTouchent(x, b)))) continue;
            ecrits.push(...boites);
            return lignes.map((s, i) => motCentre(CALQUE.nomsDesMeubles, pieds[i], h, angle, s)).join('');
          }
        }
      }
    }
  }
  return '';
}

/** Un point dans un contour fermé (pair-impair). */
function dansLeContour(q: Pt, pts: Pt[]): boolean {
  let dedans = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (a.z > q.z !== b.z > q.z && q.x < ((b.x - a.x) * (q.z - a.z)) / (b.z - a.z) + a.x) dedans = !dedans;
  }
  return dedans;
}

function cercle(calque: string, p: Pt, rayonMm: number): string {
  const q = pt(p);
  return (
    paire(0, 'CIRCLE') +
    paire(8, calque) +
    paire(10, q.x.toFixed(2)) +
    paire(20, q.y.toFixed(2)) +
    paire(30, '0.0') +
    paire(40, rayonMm.toFixed(1))
  );
}

/**
 * LE FICHIER COMPLET.
 *
 * Trois sections, et pas une de plus : l'en-tête qui annonce la version et
 * l'unité, la table des calques, les entités. Un DXF mal fermé est refusé en
 * bloc — AutoCAD ne répare rien — d'où l'attention portée aux `ENDSEC`.
 */
export function buildDxf(plan: PlanPourDxf): string {
  let out = '';
  const trame = planFrameAngle(plan.walls);
  const cosT = Math.cos(-trame);
  const sinT = Math.sin(-trame);
  tourner = (p: Pt) => ({ x: p.x * cosT - p.z * sinT, z: p.x * sinT + p.z * cosT });
  etendue = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  ecrits = [];

  /*
    LES ENTITÉS D'ABORD, L'EN-TÊTE ENSUITE — l'en-tête déclare l'étendue du
    dessin, qu'on ne connaît qu'une fois tout tracé. Il est posé devant au
    moment de rendre le fichier (voir `enTeteEtTables`).
  */
  /* ----------------------------------------------------------- entités */
  out += paire(0, 'SECTION') + paire(2, 'ENTITIES');

  /*
    LES MURS SORTENT AVEC LEUR ÉPAISSEUR.

    Un mur réduit à son axe se retouche mal : le destinataire doit redonner
    l'épaisseur à la main, sur chaque cloison. On exporte donc le CONTOUR
    calculé pour le plan — le même que celui du PDF, jonctions d'onglet
    comprises.
  */
  /*
    ET D'UN SEUL TENANT — le contour de la maçonnerie (voir `pocheDesMurs`),
    pas un rectangle par mur : l'architecte reçoit des murs qui se fondent à
    leurs jonctions, des façades à leur épaisseur, des baies ouvertes. Un mur
    sans corps (longueur nulle) garde son trait.
  */
  const poche = pocheDesMurs(plan.walls, plan.openings, plan.rooms);
  for (const contour of poche.contours) out += polyligne(CALQUE.murs, contour);
  const quads = wallQuadsOf(plan.walls);
  // Un garde-corps n'est pas dans le contour des murs : ses deux traits, sur son calque.
  for (const contour of tracesDesGardeCorps(plan.walls).contours) out += polyligne('ECHOPLAN-GARDE-CORPS', contour);
  for (const w of plan.walls) {
    if (!quads.get(w.id)) out += ligne(CALQUE.murs, w.a, w.b);
  }
  const CALQUE_NATURE: Partial<Record<NatureMur, string>> = {
    cloison: 'ECHOPLAN-CLOISONS',
    doublage: 'ECHOPLAN-DOUBLAGES',
    demolir: 'ECHOPLAN-A-DEMOLIR',
    creer: 'ECHOPLAN-A-CREER',
  };
  for (const w of plan.walls.filter(seDistingue)) {
    const q = quads.get(w.id);
    const calque = CALQUE_NATURE[w.nature!];
    if (q && calque) out += polyligne(calque, contourDuQuad(q));
  }

  /*
    LES MENUISERIES, CHACUNE SUR SON CALQUE — et les portes avec leur
    battant.

    Une baie libre reste un simple segment : elle n'a pas de vantail, et lui
    en dessiner un serait inventer une menuiserie que personne n'a relevée.
    Une porte, elle, porte le sens que l'électricien a réglé sur le plan —
    c'est la cote qui décide de la place de l'interrupteur, et elle ne doit
    pas se perdre en chemin.
  */
  const pivots = pivotsDesBattants(
    plan.openings
      .filter((o) => o.type === 'door')
      .map((o) => ({ id: o.id, a: o.a, b: o.b, pivot: o.pivot })),
  );
  // Le découpage se calcule UNE fois : appelé par porte, il refaisait tout
  // le parcours des faces du logement à chaque menuiserie.
  const decoupage = roomParts(plan.walls, plan.rooms);
  const baies = new Map(poche.baies.map((x) => [x.id, x]));
  for (const p of posesDesVolets(plan.walls, plan.openings, plan.rooms)) {
    for (const t of traitsDuVolet(p)) out += polyligne('ECHOPLAN-VOLETS', t.pts, false);
  }
  for (const o of plan.openings) {
    const baie = baies.get(o.id);
    const coulissants = baie ? traitsCoulissants(o, baie, coteDuPanneau(o, decoupage)) : null;
    if (coulissants) {
      // Ce qui coulisse a ses panneaux, dessinés comme à l'écran et au PDF.
      const calque = o.type === 'window' ? CALQUE.fenetres : CALQUE.portes;
      out += ligne(calque, o.a, o.b);
      for (const t of coulissants) out += polyligne(calque, t.pts, false);
      continue;
    }
    if (o.type !== 'door') {
      out += ligne(
        o.type === 'window' ? CALQUE.fenetres : CALQUE.ouvertures,
        o.a,
        o.b,
      );
      continue;
    }
    // Le dormant.
    out += ligne(CALQUE.portes, o.a, o.b);
    // La porte de garage ne bat pas : le dormant suffit.
    if (!bat(o)) continue;
    const len = Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z);
    if (len < 0.05) continue;
    const ux = (o.b.x - o.a.x) / len;
    const uz = (o.b.z - o.a.z) / len;
    // La normale tournée vers l'intérieur de la pièce, puis retournée si
    // la porte ouvre de l'autre côté : le même choix qu'à l'écran.
    const versPiece = normaleVersLaPiece(o, decoupage);
    let nx = versPiece?.x ?? -uz;
    let nz = versPiece?.z ?? ux;
    const mid = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
    if (o.versExterieur) {
      nx = -nx;
      nz = -nz;
    }
    const gond = pivots.get(o.id) === 'b' ? o.b : o.a;
    const opp = gond === o.a ? o.b : o.a;
    // Deux vantaux : chacun de son tableau jusqu'au milieu.
    const feuilles: [Pt, Pt][] = aDeuxVantaux(o) ? [[o.a, mid], [o.b, mid]] : [[gond, opp]];
    for (const [g, q] of feuilles) {
      const r = Math.hypot(q.x - g.x, q.z - g.z);
      // Le vantail, ouvert à angle droit.
      out += ligne(CALQUE.portes, g, { x: g.x + nx * r, z: g.z + nz * r });
      // Et l'arc qu'il décrit, du dormant au vantail — le calcul commun,
      // qui ramène l'écart d'angle dans le demi-tour (voir `arcDuBattant`).
      // Ouvert : fermé, il barrait la porte d'une corde.
      out += polyligne(CALQUE.portes, arcDuBattant(g, q, { x: nx, z: nz }, r, 8), false);
    }
  }

  /*
    LES PIÈCES : leur nom et leur surface, posés au même endroit que sur le
    plan imprimé. C'est ce qu'un économiste vient chercher en premier.

    CENTRÉS, ET À DEUX DÉCIMALES — relevé de l'architecte : le nom partait
    du point d'étiquette vers la droite (il débordait sur le mur d'une
    pièce étroite), et la surface s'écrivait « 12,3 » quand le dossier PDF
    écrit « 12,34 » (`frM2`, revue « Nadia »). Le même arrondi au centième,
    pour que le DXF et le PDF disent le même chiffre.
  */
  for (const part of roomParts(plan.walls, plan.rooms)) {
    const nom = plan.rooms.find((r) => r.id === part.roomId)?.name ?? '';
    const aire = part.surface?.area ?? 0;
    /*
      LE NOM S'ÉCARTE DU POINT LUMINEUX — revue des exports : tous deux tombent
      au milieu de la pièce, et « Chambre 1 » s'écrivait sous le cercle. Les
      deux lignes montent ou descendent ensemble, sans quitter la pièce.
    */
    const plusBas = (d: number): Pt => ({ x: part.labelAt.x + d * sinT, z: part.labelAt.z + d * cosT });
    const contour = part.surface?.pts ?? [];
    /*
      LE NOM TIENT ENTRE LES COTES — en pièce étroite, « Salle de bains » au
      corps courant passait sur les cotes des deux murs, et sur les murs. Il
      cède de la hauteur : 20, 16, puis 13 cm.
    */
    const demiDe = (h: number, mot = nom) => (sansAccent(mot).length * h * CHASSE) / 2;
    const auBord = (k: number): Pt => ({ x: part.labelAt.x + k * cosT, z: part.labelAt.z - k * sinT });
    const entreLesCotes = (h: number, mot?: string) =>
      contour.length < 3 || [1, -1].every((s) => dansLeContour(auBord(s * (demiDe(h, mot) + 0.35)), contour));
    const HN = [0.2, 0.16, 0.13].find((h) => entreLesCotes(h)) ?? 0.13;
    const surface = `${frM2(aire)} m2`;
    // La surface d'un WC est plus longue que son nom : elle se mesure aussi.
    const HS = [0.15, 0.13, 0.1].find((h) => h <= HN && entreLesCotes(h, surface)) ?? 0.1;
    const demiNom = demiDe(HN);
    const surUnPoint = (haut: number, bas: number) =>
      (plan.ceiling ?? []).some((c) => {
        if (c.trace) return false;
        const g = tourner({ x: c.at.x - part.labelAt.x, z: c.at.z - part.labelAt.z });
        return Math.abs(g.x) < demiNom + 0.12 && g.z > haut - 0.12 && g.z < bas + 0.12;
      });
    /*
      LOIN DES COTES D'ABORD — elles courent à trente centimètres du mur, leur
      chiffre dessous. Sinon le nom et la surface encadrent le point lumineux,
      en se serrant ; à défaut, ils restent où la pièce le permet.
    */
    const tient = (haut: number, bas: number) => dansLeContour(plusBas(haut), contour) && dansLeContour(plusBas(bas), contour);
    const places: { nom: number; aire: number; marge: number }[] = [
      ...[0, -0.5, 0.5, -0.8, 0.8].map((d) => ({ nom: d, aire: d + 0.3, marge: 0.5 })),
      { nom: -0.14, aire: 0.3, marge: 0.4 },
      ...[0, -0.5, 0.5, -0.8, 0.8].map((d) => ({ nom: d, aire: d + 0.3, marge: 0 })),
    ];
    const pose =
      places.find((c) =>
        c.nom === -0.14
          ? !surUnPoint(c.nom - HN, c.nom - 0.02) && !surUnPoint(c.aire - 0.13, c.aire) && tient(c.nom - HN - c.marge, c.aire + c.marge)
          : !surUnPoint(c.nom - 0.2, c.aire) && (c.nom === 0 && c.marge === 0 ? true : tient(c.nom - 0.2 - c.marge, c.aire + c.marge)),
      ) ?? places[0];
    if (nom) out += texteCentre(CALQUE.pieces, plusBas(pose.nom), Math.round(HN * MM), 0, nom);
    if (aire > 0) {
      out += texteCentre(
        CALQUE.pieces,
        // SOUS le nom sur la feuille : l'écart part dans le sens inverse de la
        // trame, `tourner` le remet d'aplomb avec le reste.
        plusBas(pose.aire),
        Math.round(HS * MM),
        0,
        surface,
      );
    }
  }

  /*
    Les meubles : leur emprise au sol, TOURNÉE COMME SUR LE PLAN — revue
    « Inès » : un banc de 2 × 0,5 m tourné d'un quart de tour sortait couché
    en x. Les deux axes du meuble (colonnes x et z de sa matrice) donnent
    ses quatre coins, quel que soit l'angle.
  */
  for (const o of plan.objects ?? []) {
    const t = o.transform;
    const cx = t[12];
    const cz = t[14];
    const lx = Math.hypot(t[0], t[2]) || 1;
    const lz = Math.hypot(t[8], t[10]) || 1;
    const ux = { x: t[0] / lx, z: t[2] / lx };
    const uz = { x: t[8] / lz, z: t[10] / lz };
    const w = o.width / 2;
    const d = o.depth / 2;
    const coin = (sx: number, sz: number) => ({
      x: cx + ux.x * w * sx + uz.x * d * sz,
      z: cz + ux.z * w * sx + uz.z * d * sz,
    });
    out += polyligne(CALQUE.meubles, [coin(-1, -1), coin(1, -1), coin(1, 1), coin(-1, 1)]);
    // Et son symbole : le vélo, la voiture ou l'évier se lisent dans le logiciel aussi.
    const symbole = symboleDuModele(modeleVu(o), o.width, o.depth);
    for (const t of symbole?.traits ?? []) {
      out += polyligne(CALQUE.meubles, t.map((q) => ({ x: cx + ux.x * q.x + uz.x * q.y, z: cz + ux.z * q.x + uz.z * q.y })), false);
    }
  }

  /*
    LA COTE DE CHAQUE MUR, COMME À LA PLANCHE — revue « Claire » : elle
    n'était qu'un texte posé à plat sur l'axe du mur, dans la maçonnerie, et
    couché en travers des murs verticaux ; rien à accrocher dans son
    logiciel. Elle se trace maintenant DANS LA PIÈCE, au nu : une ligne de
    cote de la longueur écrite, ses tirets à 45°, ses lignes d'attache
    depuis la face du mur, et le chiffre le long du mur, lisible depuis le
    bas ou la droite. Toujours en LINE et TEXT : une entité DIMENSION se
    relit différemment d'un logiciel à l'autre.
  */
  const contoursDesPieces = decoupage
    .map((x) => x.surface?.pts)
    .filter((x): x is Pt[] => !!x && x.length >= 3);
  const dansUnePiece = (q: Pt) => contoursDesPieces.some((c) => dansLeContour(q, c));
  /** Les traits de cote déjà tirés : un chiffre ne s'écrit pas dessus. */
  const traits: BoiteDxf[] = [];
  for (const w of plan.walls) {
    const lax = segLength(w);
    if (lax < 1e-6) continue;
    const u = { x: (w.b.x - w.a.x) / lax, z: (w.b.z - w.a.z) / lax };
    const demi = epaisseurDe(w) / 2;
    const mil = { x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 };
    // Du côté d'une pièce : une façade se cote dedans. Un mur qui n'en borde
    // aucune (le fond d'un coffre de cheminée, l'angle plein derrière un pan
    // coupé) se cote dehors, hors de la maçonnerie.
    const deCote = (s: number): Pt => ({ x: mil.x - u.z * s * (demi + 0.3), z: mil.z + u.x * s * (demi + 0.3) });
    const sgn =
      [1, -1].find((s) => dansUnePiece(deCote(s))) ?? [1, -1].find((s) => !dansLeBati(plan.walls, deCote(s))) ?? 1;
    const n = { x: -u.z * sgn, z: u.x * sgn };
    // La face de ce côté : sur le trait, côté pièce, pour un mur relevé
    // d'un côté (voir `facesDesMurs`).
    const faces = demiFacesDe(plan.walls, w);
    const e = sgn > 0 ? faces.plus : faces.moins;
    /*
      LA COTE DE LA FACE OÙ ELLE SE TRACE, comme au PDF. Un refend borde deux
      pièces, et ses deux faces n'ont pas la même longueur quand l'une bute sur
      une cloison que l'autre dépasse. Avec toutes ses pièces, `longueurCotee`
      rend la plus longue : l'entrée de l'exemple se cotait 1,80 pour 1,73, sa
      ligne finissant dans la maçonnerie. On ne lui donne que la pièce lue juste
      devant la face — à 3 cm, pas à la place de la cote : derrière un placard
      peu profond, celle-ci tombe déjà chez le voisin. Sans pièce de ce côté
      (un mur coté dehors), toutes, comme avant.
    */
    const devant = { x: mil.x + n.x * (e + 0.03), z: mil.z + n.z * (e + 0.03) };
    const ici = decoupage.filter(
      (x) => x.walls.some((m) => m.id === w.id) && dansLeContour(devant, x.surface?.pts ?? []),
    );
    const sesPieces = ici.length > 0 ? ici : decoupage;
    // La cote du plan : au nu pour un mur dessiné (revue « Léa »).
    // Avec sa pièce : la face d'un pan coupé (revue « Claire »).
    const L = longueurCotee(plan.walls, w, sesPieces);
    if (L < 0.2) continue;
    // De nu à nu : les bornes de la cote elle-même (`bornesAuNu`), comme le
    // PDF — un refend vu des deux faces ou un pan coupé ne reculent pas d'une
    // demi-épaisseur forfaitaire.
    const { s0, s1 } = bornesAuNu(plan.walls, w, sesPieces);
    const sur = (s: number, k: number): Pt => ({ x: w.a.x + u.x * s + n.x * k, z: w.a.z + u.z * s + n.z * k });
    // Le chiffre se lit depuis le bas ou la droite de la feuille, posé du
    // côté de la pièce, à 5 cm de son trait.
    const ur = tourner(u);
    let angle = (Math.atan2(-ur.z, ur.x) * 180) / Math.PI;
    if (angle > 90.5) angle -= 180;
    if (angle <= -89.5) angle += 180;
    const r = (angle * Math.PI) / 180;
    // Le haut du texte, dans le repère du dessin (y vers le haut), puis du relevé.
    const haut = { x: -Math.sin(r), z: -Math.cos(r) };
    const nr = tourner(n);
    const versLaPiece = haut.x * nr.x + haut.z * nr.z > 0;
    const mot = `${L.toFixed(2).replace('.', ',')} m`;
    /*
      LA COTE S'ÉCARTE DE CE QUI EST ÉCRIT — en pièce étroite, les cotes des
      deux murs se croisaient, et passaient sur le nom. À trente centimètres du
      nu quand rien ne gêne ; sinon le chiffre glisse sur son trait, ou le
      trait se rapproche du mur, ou le chiffre se fait plus petit (un WC de
      1,06 × 1,16 m : ses deux cotes s'écrivaient l'une sur l'autre). À défaut,
      là où il gêne le moins.
    */
    let mieux: { D: number; s: number; trait: BoiteDxf; gene: number; H: number } | null = null;
    for (const H of [0.12, 0.09, 0.07]) {
    if (mieux?.gene === 0) break;
    const demiMot = (sansAccent(mot).length * H * MM * CHASSE) / 2;
    for (const recul of [0.3, 0.2, 0.15]) {
      const D = e + recul;
      const [p0, p1] = [pt(sur(s0, D)), pt(sur(s1, D))];
      const trait = { x0: Math.min(p0.x, p1.x), y0: Math.min(p0.y, p1.y), x1: Math.max(p0.x, p1.x), y1: Math.max(p0.y, p1.y) };
      for (const part of [0.5, 0.33, 0.67, 0.2, 0.8]) {
        const s = s0 + (s1 - s0) * part;
        const pied = pt(sur(s, D + 0.05 + (versLaPiece ? 0 : H)));
        const boite = empriseDuTexte(pied, r, -demiMot, demiMot, H * MM);
        const chocs =
          // De combien il mord : effleurer un mot vaut mieux que le barrer.
          ecrits
            .filter((x) => seTouchent(x, boite))
            .reduce((t, x) => t + 0.2 + Math.min(boite.x1 - x.x0, x.x1 - boite.x0, boite.y1 - x.y0, x.y1 - boite.y0) / (H * MM), 0) +
          ecrits.filter((x) => seTouchent(x, trait)).length +
          traits.filter((x) => seTouchent(x, boite)).length;
        // À gêne égale, au plus près du mur : le milieu se dégage.
        const gene = chocs > 0 ? chocs + recul : 0;
        if (!mieux || gene < mieux.gene) mieux = { D, s, trait, gene, H };
      }
    }
    }
    const { D, s: sMot, trait, H } = mieux!;
    traits.push(trait);
    out += ligne(CALQUE.cotes, sur(s0, D), sur(s1, D));
    for (const s of [s0, s1]) {
      // La ligne d'attache, de la face du mur à un peu au-delà du trait.
      out += ligne(CALQUE.cotes, sur(s, e + 0.02), sur(s, D + 0.05));
      // Le tiret à 45°.
      out += ligne(CALQUE.cotes, sur(s - 0.06, D - 0.06), sur(s + 0.06, D + 0.06));
    }
    const base = sur(sMot, D + 0.05 + (versLaPiece ? 0 : H));
    out += texteCentre(CALQUE.cotes, base, H * MM, angle, mot);
  }

  /*
    L'APPAREILLAGE : un cercle et un sigle, à sa cote sur le mur.

    On ne redessine pas les symboles normalisés — ils ne se retoucheraient
    pas, et chaque logiciel a les siens. Un repère à la bonne place, sur son
    propre calque, est ce qui sert vraiment : l'architecte voit où passent
    les points, et les efface d'un clic s'il n'en veut pas.

    APRÈS LES COTES : leurs noms s'écartent de ce qui est déjà écrit.
  */
  // Du point jusqu'au nu du mur, dans le sens `n` : le nom ne s'écrit pas dans la maçonnerie.
  const horsDuMur = (p: Pt, n: Pt) => {
    let d = 0.03;
    const plein = (k: number) =>
      poche.contours.filter((c) => dansLeContour({ x: p.x + n.x * k, z: p.z + n.z * k }, c)).length % 2 === 1;
    while (d < 0.8 && plein(d)) d += 0.02;
    return Math.max(d + 0.04, 0.12);
  };
  for (const f of plan.fixtures) {
    const mur = plan.walls.find((w) => w.id === f.wallId);
    if (!mur) continue;
    const L = segLength(mur) || 1;
    const t = Math.min(1, Math.max(0, f.along / L));
    const p = {
      x: mur.a.x + (mur.b.x - mur.a.x) * t,
      z: mur.a.z + (mur.b.z - mur.a.z) * t,
    };
    out += cercle(CALQUE.elec, p, 60);
    // Dehors pour une façade, où rien n'est écrit ; dans sa pièce pour un refend.
    const u = { x: (mur.b.x - mur.a.x) / L, z: (mur.b.z - mur.a.z) / L };
    const vers = (s: number) => ({ x: -u.z * s, z: u.x * s });
    const enPiece = (s: number) => {
      const n = vers(s);
      const k = horsDuMur(p, n) + 0.1;
      return dansUnePiece({ x: p.x + n.x * k, z: p.z + n.z * k });
    };
    const face = f.side ?? 1;
    const cotes = enPiece(face) && !enPiece(-face) ? [-face, face] : [face, -face];
    out += sigle(
      CALQUE.elec,
      p,
      cotes.map((s) => ({ n: vers(s), loin: horsDuMur(p, vers(s)) })),
      // En toutes lettres (revue « Claire » : « inter », « prise2 », « rjPrise »).
      FIXTURES[f.kind].label,
    );
  }

  /* Le plafond : chaque point à sa place, chaque ruban à son tracé. */
  // La droite et la gauche de la FEUILLE, dans le repère du relevé.
  const deCotes = (loin: number) => [1, -1].map((s) => ({ n: { x: cosT * s, z: -sinT * s }, loin }));
  for (const c of plan.ceiling ?? []) {
    if (c.trace && c.trace.length >= 2) {
      out += polyligne(CALQUE.eclairage, c.trace, !!c.ferme);
      const L = longueurDuRuban(c.trace, c.ferme);
      out += sigle(CALQUE.eclairage, c.trace[0], deCotes(0.1), `LED ${L.toFixed(2).replace('.', ',')} m`);
      continue;
    }
    out += cercle(CALQUE.eclairage, c.at, 80);
    // Le détecteur et le point lumineux d'une entrée se touchent presque : décalé,
    // le nom de l'un se lisait à côté de l'autre.
    const autres = (plan.ceiling ?? []).filter((x) => x !== c && !x.trace).map((x) => x.at);
    out += sigle(CALQUE.eclairage, c.at, deCotes(0.12), CEILINGS[c.kind].label, autres);
  }

  /*
    LE NOM DE CHAQUE MEUBLE, celui qu'on lit dans l'app — un rectangle de
    60 × 60 ne dit pas si c'est le four ou le lave-linge. En DERNIER : il cède
    la place à tout ce qui est déjà écrit. Le long du meuble et dedans, sur une
    à trois lignes, plus petit s'il le faut ; debout dans un meuble étroit.
    Sans place, rien : le meuble reste dessiné, le tableur le nomme.
  */
  for (const o of plan.objects ?? []) {
    if (o.nom) out += nomDuMeubleDedans(o.nom, o, traits);
  }

  out += paire(0, 'ENDSEC');
  out += paire(0, 'EOF');
  return enTeteEtTables() + out;
}

/**
 * L'EN-TÊTE ET LES TABLES — la version, l'unité, l'étendue, les types de
 * trait et les calques.
 *
 * L'ÉTENDUE — revue de l'export : sans $EXTMIN/$EXTMAX ni $LIMMIN/$LIMMAX,
 * bien des visionneuses (iPhone, eDrawings, logiciels de menuiserie)
 * ouvraient la vue par défaut, 12 × 9 unités, sur un dessin qui en fait huit
 * mille : le destinataire voyait un écran vide tant qu'il n'avait pas fait
 * un « zoom étendu ». Le dessin est déclaré avec 5 % de marge.
 */
function enTeteEtTables(): string {
  let out = '';
  /* ------------------------------------------------------------ en-tête */
  out += paire(0, 'SECTION') + paire(2, 'HEADER');
  out += paire(9, '$ACADVER') + paire(1, 'AC1009');
  // 4 = millimètres. Le logiciel d'accueil sait alors mettre le dessin à
  // l'échelle de son projet sans qu'on ait à le dire dans un courriel.
  // (Variable venue après le R12 : un lecteur R12 strict l'ignore, les
  // logiciels récents la lisent — on la garde.)
  out += paire(9, '$INSUNITS') + paire(70, 4);
  if (Number.isFinite(etendue.x0) && Number.isFinite(etendue.y0)) {
    // Un dessin réduit à un point garde une étendue d'un mètre.
    const mx = Math.max(etendue.x1 - etendue.x0, 1000) * MARGE_ETENDUE;
    const my = Math.max(etendue.y1 - etendue.y0, 1000) * MARGE_ETENDUE;
    const x0 = (etendue.x0 - mx).toFixed(2);
    const y0 = (etendue.y0 - my).toFixed(2);
    const x1 = (etendue.x1 + mx).toFixed(2);
    const y1 = (etendue.y1 + my).toFixed(2);
    out += paire(9, '$EXTMIN') + paire(10, x0) + paire(20, y0) + paire(30, '0.0');
    out += paire(9, '$EXTMAX') + paire(10, x1) + paire(20, y1) + paire(30, '0.0');
    out += paire(9, '$LIMMIN') + paire(10, x0) + paire(20, y0);
    out += paire(9, '$LIMMAX') + paire(10, x1) + paire(20, y1);
  }
  // L'échelle des types de trait : 1, le motif est déjà en millimètres.
  out += paire(9, '$LTSCALE') + paire(40, '1.0');
  out += paire(0, 'ENDSEC');

  out += paire(0, 'SECTION') + paire(2, 'TABLES');
  /* ---------------------------------------------------- types de trait */
  // Le R12 range les types de trait AVANT les calques qui les nomment.
  const { trait, blanc } = TIRETE_MM;
  out += paire(0, 'TABLE') + paire(2, 'LTYPE') + paire(70, 2);
  out +=
    paire(0, 'LTYPE') +
    paire(2, 'CONTINUOUS') +
    paire(70, 0) +
    paire(3, 'Solid line') +
    paire(72, 65) +
    paire(73, 0) +
    paire(40, '0.0');
  out +=
    paire(0, 'LTYPE') +
    paire(2, 'DASHED') +
    paire(70, 0) +
    paire(3, 'Dashed __ __ __') +
    paire(72, 65) +
    paire(73, 2) +
    paire(40, (trait + blanc).toFixed(1)) +
    paire(49, trait.toFixed(1)) +
    paire(49, (-blanc).toFixed(1));
  out += paire(0, 'ENDTAB');

  /* ------------------------------------------------------------ calques */
  out += paire(0, 'TABLE') + paire(2, 'LAYER') + paire(70, DXF_CALQUES.length);
  for (const c of DXF_CALQUES) {
    out +=
      paire(0, 'LAYER') +
      paire(2, c.nom) +
      paire(70, 0) +
      paire(62, c.couleur) +
      paire(6, c.tirete ? 'DASHED' : 'CONTINUOUS');
  }
  out += paire(0, 'ENDTAB') + paire(0, 'ENDSEC');
  return out;
}

/**
 * « Dupont - Plan.dxf » : la règle commune à tous les exports (voir
 * `nomDeFichier`), accents dépliés — le fichier part chez des logiciels de
 * dessin qui n'en veulent pas. Le « + » reste : « R+1 » devenait « R-1 »,
 * lu comme un sous-sol (revue « Inès »).
 */
export function dxfFilename(nom: string, niveau?: string): string {
  return nomDeFichier(nom, 'dxf', { genre: 'Plan', niveau, ascii: true });
}
