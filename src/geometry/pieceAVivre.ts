/**
 * UNE PIÈCE DU PLAN, LUE POUR LES IDÉES DE MEUBLES, et l'idée rendue au plan.
 *
 * LA RÈGLE QUAND LA PIÈCE EST DÉJÀ MEUBLÉE (vote 49). Tout ce que la personne
 * ou le scan a posé reste, et l'idée complète autour ; sauf si elle éteint
 * « Garder mes meubles ». La cuisine, les sanitaires, ce qui est fixé, ce qui
 * répond à un besoin (vote 52) et ce qu'elle a verrouillé ne partent jamais.
 *
 * UNE SECONDE IDÉE REMPLACE LA PREMIÈRE. Chaque meuble d'une idée porte son
 * empreinte : où il a été mis, à quelle taille, de quelle teinte. Déplacé,
 * tourné, agrandi ou recoloré, il ne lui ressemble plus : il est à la personne.
 * Aucun geste de l'app n'a donc à y penser.
 */
import type { ObjectData } from 'react-native-room-scan';
import { estVerrouille } from './alignement';
import { catalogItem, catalogTransform, seFixeAuMur } from './catalogue';
import { pointInPolygon } from './appearance';
import { solDesMurs, hauteurDeLaPiece, type Pt, type RoomPart, type WallSeg } from './floorplan';
import { modeleVu, type RoomKind } from './furniture';
import type { IdeeDeMeubles, MeubleDIdee, PieceAVivre, UsageDeMeubles } from './ideesDeMeubles';
import { equipeeEnCuisine, estCuisine, roomUse } from './nfc15100';
import { bat } from './modelesOuvertures';
import { passageDuMeuble, seuilDeLaBaie } from './passage';
import { baiesDeLaPiece, pieceAMeubler } from './pieceAMeubler';
import { sAdosse } from './niche';
import type { MeublePose, PieceAMeubler } from './poseMeubles';
import { aHauteurDuPlateau } from './posesSurMeubles';
import { meublesDeLaPiece } from './volumes';

export interface PlanAMeubler {
  walls: WallSeg[];
  openings: WallSeg[];
  rooms: { id: string; name: string; kind?: RoomKind | null; wallIds?: string[]; hauteur?: number }[];
  parts: RoomPart[];
  objects: ObjectData[];
  /** Ce plan est celui d'un étage : la cuisine peut être à un autre. */
  cuisineAuxAutresEtages?: boolean;
}

/** Ce qu'une idée retire et pose, en un seul geste. */
export interface PoseDeMeubles { roomId: string; retirer: string[]; ajouter: ObjectData[] }

/** À la cuisine, à la salle de bains, au mur ou au chauffage : rien de cela ne part. */
const FIXE = /^(meubleBas|meubleHaut|meubleAngle|colonne|ilot|etagereCuisine|evier|plaque|four|microOndes|frigo|congelateur|lv|hotte|caveVin|baignoire|douche|lavabo|laveMains|meubleVasque|doubleVasque|miroir|secheServiettes|rideauDouche|paroiDouche|porteServiettes|portePapier|credence|teteLit|armoireToilette|wc|meubleWc|ll$|sl$|bacLaver|ballonThermo|pompeAChaleur|cheminee|poele|radiateur|clim|cumulus|chaudiere|barreAppui|siegeDouche|rideaux|voilage|store|tableau|cadres|murDeCadres|affiche|triptyque|grandeToile|horloge|etagere(?:Flottante|Murale|Bureau|Equerres|Tablettes|Cremaillere)|caisson-plafond|piscine|spa$|abri|voiture)/;
const FIXES = /^(caisson$|stairs|sink|stove|oven|refrigerator|dishwasher|toilet|bathtub|washer|dryer|fireplace|radiateur|climatiseur|chauffeEau|chaudiere|rideau|cadre|horloge|poele)/i;
const APPAREIL = /^(sink|stove|oven|refrigerator|dishwasher)$/;

/** À la cuisine, aux sanitaires, au mur ou au chauffage, par nature. */
export const estFixe = (o: Pick<ObjectData, 'category' | 'modele' | 'devine'>): boolean =>
  FIXE.test(modeleVu(o) ?? '') || (!o.modele && FIXES.test(o.category)) || o.category === 'caisson';

/**
 * CE QUI RÉPOND À UN BESOIN NE PART JAMAIS (vote 52) : se déplacer, être soigné, se tenir ;
 * le bébé et l'animal de la maison. Une idée de décor ne les emporte pas, comme la cuisine.
 */
const BESOIN = /fauteuilRoulant|medical|medicalis|deambulateur|levePersonne|soulevePersonne|verticalisateur|barreAppui|poigneeAppui|siegeDouche|rehausseur|chaisePercee|litBebe|berceau|couffin|chaiseHaute|tableLanger|(panier|couchage|coussin|niche|litiere|gamelle|cage)(Chien|Chat|Animal)?$|(Chien|Chat|Animal)$/i;
const BESOINS = /^(fauteuilroulant|barreappui|siege|animal)$/i;
/** Un lit relevé aux mesures d'un berceau : le scan ne dit que « lit ». */
const litDeBebe = (o: Pick<ObjectData, 'category' | 'width' | 'depth'>): boolean =>
  o.category === 'bed' && Math.min(o.width, o.depth) <= 0.8 && Math.max(o.width, o.depth) <= 1.45;
export const repondAUnBesoin = (o: Pick<ObjectData, 'category' | 'modele' | 'devine' | 'width' | 'depth'>): boolean => {
  const vu = modeleVu(o);
  return BESOINS.test(o.category) || (vu ? BESOIN.test(vu) : litDeBebe(o));
};

/** Un rangement relevé à côté de l'évier : c'est la cuisine, même si le scan ne l'a pas dit. */
const deLaCuisine = (o: ObjectData, objets: ObjectData[], cuisine: boolean): boolean =>
  !modeleVu(o) && /^storage$/.test(o.category) &&
  (cuisine || objets.some((a) => a !== o && APPAREIL.test(a.category) && Math.hypot(a.transform[12] - o.transform[12], a.transform[14] - o.transform[14]) < (a.width + o.width) / 2 + 0.3));

const r2 = (v: number) => Math.round(v * 100) / 100 + 0;
/** Ce qu'une idée a posé, tel qu'elle l'a posé. */
export const empreinte = (o: ObjectData): string =>
  [o.modele ?? '', r2(o.transform[12]), r2(o.transform[14]), r2(o.transform[0]), r2(o.transform[2]), r2(o.width), r2(o.depth), r2(o.height), o.teinte ?? '', o.accord === null ? 'sien' : '', ...(o.attributes ?? [])].join('|');
/** Posé par une idée, et jamais retouché depuis. */
export const vientDUneIdee = (o: ObjectData): boolean => !!o.idee && o.idee === empreinte(o) && !estVerrouille(o);

function usageDe(nom: string, kind: RoomKind | null | undefined, meubles: ObjectData[]): UsageDeMeubles {
  const n = nom.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const use = roomUse(nom, kind);
  if (use === 'chambre') return /enfant|bebe|fille|fils|garcon/.test(n) ? 'enfant' : 'chambre';
  if (/patio|jardin|\bcour\b|pergola/.test(n)) return 'exterieur';
  if (use === 'circulation' || /\bhall\b/.test(n)) return 'entree';
  if (use !== 'autre') return use as UsageDeMeubles;
  if (/dressing/.test(n)) return 'dressing';
  if (/buanderie|lingerie/.test(n)) return 'buanderie';
  if (/garage|carport/.test(n) || kind === 'garage') return 'garage';
  if (/atelier/.test(n)) return 'garage';
  if (/cellier|placard|local|cave|reserve|debarras/.test(n) || kind === 'cellier') return 'rangement';
  const a = (...c: string[]) => meubles.some((m) => c.includes(m.category));
  if (a('bed')) return 'chambre';
  if (a('sofa', 'television')) return 'sejour';
  if (a('bathtub')) return 'sdb';
  if (a('stove') || (a('refrigerator') && a('sink'))) return 'cuisine';
  return 'libre';
}

/**
 * LE DOS EST AU MUR. Le relevé se trompe parfois d'un demi-tour : un canapé qui
 * regarde le mur à dix centimètres est un canapé retourné. On le lit du bon
 * côté, sans rien changer au plan.
 */
function dosAuMur(m: MeublePose, contour: Pt[]): MeublePose {
  const jour = (k: 1 | -1) => {
    const [dx, dz] = [-Math.sin(m.yaw) * k, Math.cos(m.yaw) * k];
    for (let d = 0; d < 1; d += 0.05) if (!pointInPolygon({ x: m.cx + dx * (m.depth / 2 + d), z: m.cz + dz * (m.depth / 2 + d) }, contour)) return d;
    return 1;
  };
  return jour(-1) < 0.3 && jour(1) > 0.5 ? { ...m, yaw: m.yaw + Math.PI } : m;
}

/** Les portes, jusqu'à cette pièce : le juge est celui de la fiche du meuble. Une réponse par article, gardée. */
function parLesPortes(plan: PlanAMeubler, roomId: string, contour: Pt[]): PieceAVivre['passe'] {
  const dits = new Map<string, boolean>();
  const transform = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, contour[0].x, 0, contour[0].z, 1];
  const nu = { walls: plan.walls, openings: plan.openings, rooms: plan.rooms };
  return (a) => {
    let oui = dits.get(a.cle);
    if (oui === undefined) {
      oui = passageDuMeuble({ id: 'essai', category: a.category, modele: a.cle, width: a.width, depth: a.depth, height: a.height, roomId, transform } as ObjectData, nu)?.ok !== false;
      dits.set(a.cle, oui);
    }
    return oui;
  };
}

/** En deçà, une baie au ras du sol est une fenêtre fixe : on n'y passe pas, mais on ne la mure pas non plus. */
const ON_Y_PASSE = 0.7;
/** Au ras du vantail, un meuble mord de dix centimètres sans gêner personne. */
const MORSURE = 0.1;
/**
 * UNE IDÉE NE BARRE NI PORTE NI PORTE-FENÊTRE. Posé à la main, un canapé peut
 * mordre sur la baie du balcon si rien d'autre n'est libre : c'est un choix.
 * Une idée, elle, n'a pas d'excuse : tout passage garde sa largeur, des deux
 * côtés, sur soixante centimètres ; et l'on va à pied de l'un à l'autre.
 */
function gardeLesPassages(plan: PlanAMeubler, contour: Pt[], sol: number, lue: PieceAMeubler): PieceAMeubler {
  const baies = baiesDeLaPiece(plan.openings, contour);
  const portesFenetres = baies.filter((o) => o.type === 'window' && o.yCenter - o.height / 2 - sol < 0.15);
  const etroite = (o: WallSeg): WallSeg => {
    const k = MORSURE / (Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z) || 1);
    const [dx, dz] = [(o.b.x - o.a.x) * k, (o.b.z - o.a.z) * k];
    return { ...o, a: { x: o.a.x + dx, z: o.a.z + dz }, b: { x: o.b.x - dx, z: o.b.z - dz } };
  };
  return {
    ...lue,
    portes: [...lue.portes, ...portesFenetres.filter((o) => Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z) >= ON_Y_PASSE).map(({ a, b }) => ({ a, b }))],
    zones: [...lue.zones, ...portesFenetres.map(seuilDeLaBaie), ...baies.filter((o) => o.type !== 'window' && bat(o)).map((o) => seuilDeLaBaie(etroite(o)))],
  };
}

export interface PieceLue {
  piece: PieceAVivre;
  /** Ceux qui s'en vont si on pose une idée. */
  partent: string[];
  /** Combien la personne en perdrait en éteignant « Garder mes meubles ». Zéro : la question ne se pose pas. */
  siens: number;
}

/** `null` : la pièce n'est pas close, on ne sait pas où sont ses murs. */
export function lirePieceAVivre(plan: PlanAMeubler, roomId: string, garder = true): PieceLue | null {
  const part = plan.parts.find((p) => p.roomId === roomId);
  const room = plan.rooms.find((r) => r.id === roomId);
  if (!part?.surface || !room) return null;
  const pieces = plan.parts.map((p) => ({ id: p.roomId, outline: p.surface?.pts }));
  const dedans = meublesDeLaPiece(plan.objects, { id: roomId, outline: part.surface.pts }, pieces);
  const usage = usageDe(room.name, room.kind, dedans);
  const fixe = (o: ObjectData) => estVerrouille(o) || estFixe(o) || repondAUnBesoin(o) || deLaCuisine(o, dedans, usage === 'cuisine');
  const idee = dedans.filter(vientDUneIdee);
  const siens = dedans.filter((o) => !idee.includes(o) && !fixe(o));
  const partent = new Set([...idee, ...(garder ? [] : siens)]);
  const lue = pieceAMeubler(plan, part, dedans.filter((o) => !partent.has(o)), solDesMurs(part.walls));
  if (!lue) return null;
  const murs = part.walls.filter((w) => w.type === 'wall');
  const h = hauteurDeLaPiece(part);
  const ailleurs = (oui: (nom: string, kind: RoomKind | null | undefined, outline?: { x: number; z: number }[]) => boolean) =>
    plan.rooms.some((r) => r.id !== roomId && oui(r.name, r.kind, pieces.find((p) => p.id === r.id)?.outline));
  const contient = (cle: RegExp, cat: string) => plan.objects.some((o) => !dedans.includes(o) && (cle.test(o.modele ?? '') || o.category === cat));
  const cuisineAilleurs = !!plan.cuisineAuxAutresEtages || ailleurs((n, k, out) => estCuisine(n, k) || equipeeEnCuisine(out, plan.objects));
  // « Pièce principale » s'écrit avec son accent, et c'est le nom que l'app propose au studio.
  const cuisineOuverte = usage === 'sejour' && (estCuisine(room.name, room.kind) || (/studio|loft|pi[eè]ce (de vie|principale)/i.test(room.name.normalize('NFC')) && !cuisineAilleurs));
  return {
    piece: {
      ...gardeLesPassages(plan, lue.contour, solDesMurs(part.walls), lue),
      meubles: lue.meubles.map((m) => dosAuMur(m, lue.contour)),
      usage,
      passe: parLesPortes(plan, roomId, lue.contour),
      // Sous une pente, on meuble pour le mur le plus bas : rien ne se cogne.
      hauteur: usage === 'exterieur' ? 9 : Math.min(h, ...murs.map((w) => w.height).filter((x) => x > 1)),
      cuisineOuverte,
      cuisineAussi: usage === 'sejour' && !cuisineOuverte && !cuisineAilleurs,
      dormirIci: usage === 'sejour' && plan.rooms.length > 1 && !ailleurs((n, k) => roomUse(n, k) === 'chambre') && !contient(/^lit/, 'bed') && !ailleurs((n, k) => roomUse(n, k) === 'autre' && !/dressing|buanderie|cellier|garage|placard|local|cave/i.test(n)),
      wcAilleurs: ailleurs((n, k) => roomUse(n, k) === 'wc') || contient(/^wc/, 'toilet'),
      lingeAilleurs: ailleurs((n) => /buanderie|cellier|lingerie/i.test(n)) || contient(/^(ll|colonneLinge)$/, 'washer'),
    },
    partent: [...partent].map((o) => o.id),
    siens: siens.length,
  };
}

/**
 * SUR QUELLE PIÈCE S'OUVRENT LES IDÉES : celle d'où l'on vient, sinon la première
 * encore vide — c'est elle qu'on n'a pas meublée.
 */
export function pieceDesIdees(plan: PlanAMeubler, ids: readonly string[], dOu: string | null | undefined): string {
  if (dOu && ids.includes(dOu)) return dOu;
  const pieces = plan.parts.map((p) => ({ id: p.roomId, outline: p.surface?.pts }));
  const vide = (id: string) => meublesDeLaPiece(plan.objects, { id, outline: pieces.find((p) => p.id === id)?.outline }, pieces).length === 0;
  return ids.find(vide) ?? ids[0];
}

/** L'objet du plan, à la place que l'idée lui a trouvée. */
export function objetDe(m: MeubleDIdee, roomId: string, sol: number, id: string): ObjectData {
  const item = catalogItem(m.cle)!;
  const t = catalogTransform(item, m.cx, m.cz, sol);
  const [c, s] = [Math.cos(m.yaw), Math.sin(m.yaw)];
  [t[0], t[2], t[8], t[10]] = [c, s, -s, c];
  t[13] = sol + (m.bas + m.haut) / 2;
  const o = { id, category: item.category, width: m.width, depth: m.depth, height: m.haut - m.bas, roomId, modele: item.key, ...(m.attributes ? { attributes: m.attributes } : {}), ...(item.matiere ? { matiere: item.matiere } : {}), ...(sAdosse(item.key) || seFixeAuMur(item.key) ? { capAuto: true } : {}), transform: t } as ObjectData;
  return { ...o, idee: empreinte(o) };
}

/** Ce que l'idée change au plan. Les noms sont stables : la même idée rend les mêmes. */
export function poseDeLIdee(plan: PlanAMeubler, lue: PieceLue, roomId: string, idee: IdeeDeMeubles, marque = 'essai'): PoseDeMeubles {
  const part = plan.parts.find((p) => p.roomId === roomId)!;
  const sol = solDesMurs(part.walls);
  const neufs = idee.poses.map((m, i) => objetDe(m, roomId, sol, `mb-idee-${marque}-${i}`));
  // L'écran au plateau du bureau, neuf ou déjà là ; son empreinte est celle de sa vraie place.
  const tous = avecCesMeubles(plan.objects, { roomId, retirer: lue.partent, ajouter: neufs });
  const poses = new Map(aHauteurDuPlateau(tous, () => sol).map((o) => [o.id, o]));
  const ajouter = neufs.map((o) => { const la = poses.get(o.id)!; return la === o ? o : { ...la, idee: empreinte(la) }; });
  return { roomId, retirer: lue.partent, ajouter };
}

export const avecCesMeubles = (objects: readonly ObjectData[], pose: PoseDeMeubles): ObjectData[] => {
  const partent = new Set(pose.retirer);
  return [...objects.filter((o) => !partent.has(o.id)), ...pose.ajouter];
};
