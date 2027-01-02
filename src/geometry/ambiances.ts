/**
 * L'AMBIANCE COMPLÈTE — les murs, le sol, et tout ce qui va avec.
 *
 * « Nature » peignait les murs et posait un parquet : le canapé, les coussins,
 * les chaises et les lampes gardaient leurs couleurs d'avant, et la pièce
 * n'était d'aucune ambiance. Chaque ambiance a donc ses bois, ses tissus et ses
 * lampes.
 *
 * CE QUE LA PERSONNE A TEINT ELLE-MÊME NE BOUGE JAMAIS. La teinte d'une ambiance
 * vit à part (`accord`, sur le meuble comme sur la lampe) : on la reconnaît, on
 * la change, on la retire, sans toucher au reste. `null` : la personne a rendu
 * sa couleur d'origine à ce meuble, il ne suit plus.
 */
import type { ObjectData } from 'react-native-room-scan';
import type { Contexte, Luminaire, PointDeLumiere, StyleDeLuminaire } from './luminaires';
import { modelesDuRole } from './choixDuLuminaire';
import { luminaireParDefaut, modeleDe } from './luminaires';
import type { CeilingFixture } from './ceiling';
import { pieceDuCote, type Fixture } from './electrical';
import { roomOf, type Pt, type RoomShape, type WallSeg } from './floorplan';
import { contexteDuPoint } from './lumieres';
import { roomUse, type RoomUse } from './nfc15100';
import { laTeinteCouvre } from './reglagesDuMeuble';
import { modeleVu, type RoomKind } from './furniture';

/** Les couleurs d'une ambiance, par ce qu'elles habillent. */
export interface Palette {
  bois: string;
  /** Le grand tissu : canapé, tête de lit. */
  tissu: string;
  /** Le second : fauteuils, chaises, oreillers. */
  second: string;
  /** Les petites touches : coussins, plaids, poufs. */
  accent: string;
  /** Les façades de la cuisine et des meubles de salle de bains. */
  facade: string;
  tapis: string;
  rideau: string;
  style: StyleDeLuminaire;
  /** Les finitions des lampes, la préférée d'abord. */
  lampes: string[];
}

export interface Ambiance { cle: string; nom: string; peinture: string; sol: string; palette: Palette | null }

/** La clé d'un mur tel que relevé, et du sol qui va avec : « D'origine ». */
const MUR_D_ORIGINE = 'origine';
const SOL_D_ORIGINE = 'auto';

/*
  Le grand tissu se détache du mur ET du sol, le bois se détache du sol : beige
  sur beige, une pièce n'a plus de formes. `ambiances.test.ts` le mesure.
*/
export const AMBIANCES: Ambiance[] = [
  {
    cle: 'scandinave', nom: 'Scandinave', peinture: 'blanc', sol: 'blanchi',
    palette: { bois: '#C49A68', tissu: '#8E9AA0', second: '#5F7480', accent: '#D0A450', facade: '#E4E8E6', tapis: '#F3F0E9', rideau: '#E6E3DC', style: 'epure', lampes: ['blanc', 'chene', 'clair', 'noir'] },
  },
  {
    cle: 'nature', nom: 'Nature', peinture: 'sauge', sol: 'chene',
    palette: { bois: '#7D5334', tissu: '#7F8F70', second: '#EFE6D3', accent: '#B8703F', facade: '#A9B79F', tapis: '#E9E0CD', rideau: '#F3EEE2', style: 'naturel', lampes: ['naturel', 'chene', 'lin', 'sable', 'sauge', 'blanc'] },
  },
  {
    cle: 'douceur', nom: 'Douceur', peinture: 'lin', sol: 'blanchi',
    palette: { bois: '#BE9164', tissu: '#C99B8D', second: '#A9A08F', accent: '#8F5F56', facade: '#DFC9BC', tapis: '#F6F0E6', rideau: '#FBF6EE', style: 'chaleureux', lampes: ['lin', 'laiton', 'blanc', 'sable'] },
  },
  {
    cle: 'terre', nom: 'Terre cuite', peinture: 'terracotta', sol: 'ciment',
    palette: { bois: '#704A30', tissu: '#F0E5D3', second: '#7C7F63', accent: '#8A4430', facade: '#EADCC8', tapis: '#DFC8AA', rideau: '#F4EADB', style: 'chaleureux', lampes: ['terre', 'lin', 'laiton', 'noir'] },
  },
  {
    cle: 'mer', nom: 'Bord de mer', peinture: 'bleuGris', sol: 'carrelage',
    palette: { bois: '#C4A074', tissu: '#4F6F88', second: '#F2EEE4', accent: '#D9B77E', facade: '#B4C6D1', tapis: '#CDBB9C', rideau: '#FAF8F3', style: 'epure', lampes: ['blanc', 'naturel', 'clair', 'chene'] },
  },
  {
    cle: 'mineral', nom: 'Minéral', peinture: 'perle', sol: 'beton',
    palette: { bois: '#5A4638', tissu: '#6A7076', second: '#3B3F44', accent: '#AE6238', facade: '#8D9194', tapis: '#DEDCD7', rideau: '#CBCBC8', style: 'industriel', lampes: ['noir', 'fume', 'acier', 'gris'] },
  },
  {
    cle: 'chic', nom: 'Chic', peinture: 'anthracite', sol: 'noyer',
    palette: { bois: '#C39A6B', tissu: '#E8DFCF', second: '#2F6152', accent: '#C6973F', facade: '#39544C', tapis: '#B7A78E', rideau: '#CDC2B0', style: 'chic', lampes: ['laiton', 'noir', 'fume', 'blanc'] },
  },
  { cle: 'origine', nom: 'D’origine', peinture: MUR_D_ORIGINE, sol: SOL_D_ORIGINE, palette: null },
];

/** La palette qui va avec un mur et un sol : celle de l'ambiance ; au hasard des deux, celle du mur, sinon celle du sol. */
export const paletteDe = (peinture: string | null | undefined, sol: string | null | undefined): Palette | null => ambianceDe(peinture, sol)?.palette ?? null;

function ambianceDe(peinture: string | null | undefined, sol: string | null | undefined): Ambiance | null {
  if (!peinture && !sol) return null;
  const vraies = AMBIANCES.filter((a) => a.palette);
  return vraies.find((a) => a.peinture === peinture && a.sol === sol) ?? vraies.find((a) => a.peinture === peinture)
    ?? vraies.find((a) => a.sol === sol) ?? vraies[0];
}

/** Ce qu'une ambiance pose sur un meuble : sa teinte, et celles de ses coussins. */
export interface AccordDeMeuble { teinte: string; accent?: string; second?: string; bois?: string }

/** Et ce qui s'encastre derrière une façade : un lave-vaisselle resté en bois trouait la rangée recolorée. */
const CUISINE = /^(meubleBas|meubleHaut|meubleAngle|ilot|colonneCuisine|etagereCuisine|evier|plaque|fourBas|colonneFour|lv|frigoEncastre)/;
/** Ceux-là se voient tels quels : inox, verre ou émail. */
const APPAREIL_NU = /^(hotte|microOndes|caveVin|frigo|congelateur)/;
const SALLE_D_EAU = /^(meubleVasque|doubleVasque|laveMains|colonneSdb|armoireToilette|meubleWc)/;

/**
 * LA TEINTE QU'UNE AMBIANCE DONNE À UN MEUBLE — `null` : elle n'y touche pas.
 * Un four, un lavabo, une plante, un tableau gardent leurs couleurs.
 */
export function accordDuMeuble(o: Pick<ObjectData, 'category' | 'modele' | 'devine' | 'width' | 'depth' | 'height'>, p: Palette, usage?: RoomUse): AccordDeMeuble | null {
  const m = modeleVu(o) ?? '';
  const c = o.category;
  const coussins = { accent: p.accent, second: p.second };
  const bois = { bois: p.bois };
  if (/^(jardin|.*Jardin)/.test(m)) return null;
  if (CUISINE.test(m) || SALLE_D_EAU.test(m)) return { teinte: p.facade };
  if (APPAREIL_NU.test(m)) return null;
  // Relevé sans modèle, un lave-vaisselle se dessine intégré, et un four à hauteur de plan dans son meuble.
  if (!m && (c === 'dishwasher' || (c === 'oven' && o.height >= 0.75))) return { teinte: p.facade };
  if (!m && /^(storage|sink|stove)$/.test(c) && (usage === 'cuisine' || (c !== 'storage' && o.depth >= 0.55 && usage !== 'sdb'))) return { teinte: p.facade };
  if (m === 'coussins') return { teinte: p.accent };
  if (m === 'plaid') return { teinte: p.second };
  if (m === 'tapisBain') return null;
  if (/^(tablePliante|etagereAngle|claustra)$/.test(m)) return { teinte: p.bois, ...bois };
  if (m === 'paravent') return { teinte: p.rideau, ...bois };
  if (m === 'teteLit') return { teinte: p.tissu, ...bois };
  switch (c) {
    case 'sofa': return { teinte: o.width < 1.15 ? p.second : p.tissu, ...coussins };
    case 'bed': return { teinte: p.tissu, ...coussins, ...bois };
    case 'chair': return { teinte: /^(banc)/.test(m) ? p.bois : p.second, ...bois };
    case 'pouf': return { teinte: p.accent };
    case 'tapis': return { teinte: p.tapis };
    case 'rideau': case 'rideaudouche': return { teinte: p.rideau };
    case 'table': case 'storage': case 'desserte': case 'portemanteau': return { teinte: p.bois };
    case 'lampe': return { teinte: p.rideau };
    default: return null;
  }
}

/** Le même objet, moins ces champs. */
export function sans<T extends object, K extends string>(x: T, ...champs: K[]): Omit<T, K> {
  const reste = { ...x } as Record<string, unknown>;
  for (const c of champs) delete reste[c];
  return reste as Omit<T, K>;
}

/** La personne a choisi son cuir ou son marbre : une teinte d'ambiance les recouvrirait. */
const matiereChoisie = (o: ObjectData): boolean => (o.attributes ?? []).some((a) => laTeinteCouvre(modeleVu(o), a.slice(0, a.indexOf(':'))));

/** Un meuble mis à l'ambiance, ou rendu à lui-même (`p` absente). Le même objet quand rien ne change. */
export function accorderLeMeuble<T extends ObjectData>(o: T, p: Palette | null, usage?: RoomUse): T {
  if (o.teinte || o.accord === null || matiereChoisie(o)) return o;
  const neuf = p ? accordDuMeuble(o, p, usage) : null;
  const avant = o.accord;
  if (neuf ? avant && (['teinte', 'accent', 'second', 'bois'] as const).every((k) => neuf[k] === avant[k]) : !avant) return o;
  const reste = sans(o, 'accord');
  return (neuf ? { ...reste, accord: neuf } : reste) as T;
}

/** Le modèle qu'une ambiance donne à une lampe que personne n'a choisie. */
function modeleDuStyle(point: PointDeLumiere, style: StyleDeLuminaire, c: Contexte): string {
  const defaut = luminaireParDefaut(point, c).modele;
  // Un ruban suit son tracé : il ne change que de finition.
  if (point === 'led') return defaut;
  const humide = c.usage === 'sdb' || c.usage === 'wc' || c.usage === 'exterieur';
  const role = point === 'spot' ? 'spot' : point === 'mural' ? 'applique' : c.surMeuble && c.usage !== 'chambre' ? 'table' : 'plafonnier';
  return modelesDuRole(role, style, { humide, hauteur: c.hauteur }).find((x) => x.modele.points.includes(point))?.modele.id ?? defaut;
}

/** Ce que la personne a réglé d'une lampe, et qui n'est ni sa forme ni sa couleur. */
const reglagesDe = ({ blanc, intensite, angle }: Luminaire) => ({
  ...(blanc !== undefined ? { blanc } : null), ...(intensite !== undefined ? { intensite } : null), ...(angle !== undefined ? { angle } : null),
});

/**
 * UNE LAMPE MISE À L'AMBIANCE. Sans modèle choisi, elle en prend un du style ;
 * posée par une idée d'éclairage, elle garde sa forme et change de finition.
 * `accord` retient ce qu'elle était : sa finition d'avant, ou rien.
 */
export function accorderLaLampe(l: Luminaire | undefined, p: Palette | null, point: PointDeLumiere, contexte: Contexte): Luminaire | undefined {
  // Un modèle choisi, sans trace d'une ambiance ni d'une idée : c'est la personne.
  if (l && l.accord === undefined) return l;
  if (!p) {
    if (!l) return l;
    if (l.accord) return l.finition === l.accord ? l : { ...l, finition: l.accord };
    const sien = reglagesDe(l);
    return Object.keys(sien).length ? { modele: luminaireParDefaut(point, contexte).modele, ...sien, accord: '' } : undefined;
  }
  const modele = l?.accord ? l.modele : modeleDuStyle(point, p.style, contexte);
  const finitions = modeleDe(modele)?.finitions.map((f) => f.id) ?? [];
  const finition = p.lampes.find((f) => finitions.includes(f)) ?? finitions[0];
  if (l && l.modele === modele && l.finition === finition) return l;
  return l?.accord ? { ...l, finition } : { ...(l ? reglagesDe(l) : null), modele, finition, accord: '' };
}

/** Ce qu'une ambiance regarde et change d'un plan. */
export interface PlanAAccorder {
  rooms: ScannedRoomDecor[];
  walls: WallSeg[];
  objects: ObjectData[];
  ceiling: CeilingFixture[];
  fixtures: Fixture[];
}
type ScannedRoomDecor = RoomShape & { kind?: RoomKind | null; peinture?: string; sol?: string; solTeinte?: string; ambiance?: string };

const memeListe = <T,>(avant: T[], apres: T[]): T[] => (apres.some((x, i) => x !== avant[i]) ? apres : avant);

/**
 * L'AMBIANCE SUR DES PIÈCES ENTIÈRES : murs, sol, meubles, lampes. `null` quand
 * rien ne change ; sinon ce qui a changé, à poser en UN geste. `gardentLeurSol` :
 * les pièces où ce sol n'a pas sa place, un parquet au balcon ; le reste y va.
 */
export function avecLAmbiance<P extends PlanAAccorder>(plan: P, roomIds: readonly string[], peinture: string | null, sol: string | null, gardentLeurSol: readonly string[] = []): Pick<P, 'rooms' | 'objects' | 'ceiling' | 'fixtures'> | null {
  const vise = new Set(roomIds);
  const ambiance = ambianceDe(peinture, sol);
  const palette = ambiance?.palette ?? null;
  const piece = (id?: string | null) => plan.rooms.find((r) => r.id === id);
  const usage = (id?: string | null) => { const r = piece(id); return r ? roomUse(r.name ?? '', r.kind) : undefined; };
  const rooms = plan.rooms.map((r) => {
    const garde = gardentLeurSol.includes(r.id);
    if (!vise.has(r.id) || ((r.peinture ?? null) === peinture && (garde || ((r.sol ?? null) === sol && !r.solTeinte)) && r.ambiance === ambiance?.cle)) return r;
    // L'ambiance pose son sol, avec sa teinte : la teinte libre s'en va.
    return { ...(garde ? sans(r, 'peinture', 'ambiance') : sans(r, 'peinture', 'sol', 'solTeinte', 'ambiance')), ...(peinture ? { peinture } : {}), ...(sol && !garde ? { sol } : {}), ...(ambiance ? { ambiance: ambiance.cle } : {}) } as typeof r;
  });
  const objects = plan.objects.map((o) => (vise.has(roomOf(o)) ? accorderLeMeuble(o, palette, usage(o.roomId)) : o));
  const hauteur = (roomId: string) => Math.max(0, ...plan.walls.filter((w) => piece(roomId)?.wallIds?.includes(w.id)).map((w) => w.height));
  const mettre = <T extends { luminaire?: Luminaire }>(x: T, point: PointDeLumiere, roomId: string, at?: Pt): T => {
    const l = accorderLaLampe(x.luminaire, palette, point, contexteDuPoint(roomId, hauteur(roomId), plan.rooms, at, plan.objects));
    if (l === x.luminaire) return x;
    const reste = sans(x, 'luminaire');
    return (l ? { ...reste, luminaire: l } : reste) as T;
  };
  const ceiling = plan.ceiling.map((c) => (vise.has(c.roomId ?? '') && /^(dcl|applique|spot|led)$/.test(c.kind) ? mettre(c, c.kind as PointDeLumiere, c.roomId!, c.at) : c));
  const fixtures = plan.fixtures.map((f) => {
    if (f.kind !== 'applique') return f;
    const w = plan.walls.find((x) => x.id === f.wallId);
    const id = w ? pieceDuCote(w, f.side, plan.walls, plan.rooms) : null;
    return id && vise.has(id) ? mettre(f, 'mural', id) : f;
  });
  const suite = { rooms: memeListe(plan.rooms, rooms), objects: memeListe(plan.objects, objects), ceiling: memeListe(plan.ceiling, ceiling), fixtures: memeListe(plan.fixtures, fixtures) };
  return suite.rooms === plan.rooms && suite.objects === plan.objects && suite.ceiling === plan.ceiling && suite.fixtures === plan.fixtures ? null : suite as never;
}

/**
 * CE QUI ARRIVE DANS UNE PIÈCE DÉJÀ MISE À L'AMBIANCE en prend les teintes : on
 * choisit « Nature », puis on ajoute un canapé. La pièce retient son ambiance
 * (`ambiance`), même si l'on repeint un mur ensuite.
 */
export function accorderALaPiece<T extends ObjectData>(o: T, rooms: readonly ScannedRoomDecor[]): T {
  const r = rooms.find((x) => x.id === o.roomId);
  const palette = AMBIANCES.find((a) => a.cle === r?.ambiance)?.palette;
  return r && palette ? accorderLeMeuble(o, palette, roomUse(r.name ?? '', r.kind)) : o;
}

/** Une lampe posée par une idée d'éclairage : l'app en a choisi la finition, une ambiance peut la changer. */
export const poseeParLApp = <T extends { luminaire?: Luminaire }>(x: T): T => {
  const finition = x.luminaire && (x.luminaire.finition ?? modeleDe(x.luminaire.modele)?.finitions[0]?.id);
  return finition ? { ...x, luminaire: { ...x.luminaire!, finition, accord: finition } } : x;
};
