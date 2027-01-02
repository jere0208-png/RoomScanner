/**
 * LE MÉTRÉ QUI S'OUVRE DANS UN TABLEUR.
 *
 * La liste du matériel existait déjà — dans le PDF. C'est le bon format pour
 * REMETTRE un dossier, et le pire pour le CHIFFRER : un devis se prépare dans
 * un tableur, où l'on colle ses prix dans une colonne à côté des quantités.
 * Recopier soixante lignes à la main depuis un PDF, personne ne le fait ;
 * on refait le métré, et on se trompe.
 *
 * TROIS PIÈGES DU CSV FRANÇAIS, et ils sont tous les trois ici :
 *
 * 1. **Le séparateur.** Excel en français lit le point-virgule, pas la
 *    virgule — un fichier séparé par des virgules s'ouvre en une seule
 *    colonne, et l'utilisateur conclut que l'export est cassé.
 * 2. **Les décimales.** 15,6 s'écrit avec une virgule, sinon le tableur y
 *    voit du texte et refuse d'additionner la colonne.
 * 3. **Les accents.** Sans marque d'ordre des octets en tête, Excel lit le
 *    fichier dans son encodage régional : « Séjour » devient « SÃ©jour ».
 *
 * Le fichier tient en sections empilées, séparées par une ligne vide, chacune
 * avec son en-tête. C'est ce que fait un export comptable : on trie et on
 * filtre section par section, sans avoir à ouvrir quatre fichiers.
 */
import type {
  Circuit,
  Differential,
  MaterialList,
} from '../geometry/nfc15100';
import { circuitsDuDifferentiel } from '../geometry/nfc15100';
import { circuitMarks, differentielMarks } from '../geometry/schema';
import type { BuyRow } from '../geometry/conduits';
import { basDuMeuble, avecSonNom, type PiecesNommees } from '../geometry/empiles';
import { niveauDe, nomDuNiveau, solDesMurs, type RoomPart, type WallSeg } from '../geometry/floorplan';
import { carnetDesMenuiseries } from '../geometry/menuiseries';
import { pointInPolygon } from '../geometry/appearance';
import type { ObjectData } from 'react-native-room-scan';
import { arrondiM2 } from '../ui/mots';
import { nomDeFichier } from './nomDeFichier';

/** Le métré d'une pièce, tel que le plan le connaît. */
export interface RoomMetre {
  name: string;
  /** Surface au sol (m²), ou null si le contour n'est pas fermé. */
  area: number | null;
  /** Périmètre (m). */
  perimeter: number | null;
  /** Hauteur sous plafond (m). */
  height: number | null;
  walls: number;
  /**
   * Surface habitable (m²) : sans garage ni annexe, sans ce qui est sous
   * 1,80 m — voir `geometry/habitable`. Absente : la colonne reste vide.
   */
  habitable?: number | null;
  /**
   * Surface murale NETTE (m²), portes et fenêtres déduites — le chiffre de
   * l'écran et du PDF (`mursNetsDe`). Absente : périmètre × hauteur.
   */
  mursNets?: number | null;
}

/** Un meuble du plan, pour le tableur : ses mesures en mètres, `dessous` depuis le sol. */
export interface MeubleDuMetre {
  piece: string;
  nom: string;
  largeur: number;
  profondeur: number;
  hauteur: number;
  dessous: number;
}

/**
 * Les meubles du niveau, pièce par pièce dans l'ordre du métré, sous le nom
 * qu'on lit dans l'app (`avecSonNom`) : ni « storage », ni la clé du catalogue.
 */
export function meublesDuMetre(
  objets: readonly ObjectData[],
  walls: WallSeg[],
  rooms: PiecesNommees,
  parts: readonly Pick<RoomPart, 'roomId' | 'surface'>[],
): MeubleDuMetre[] {
  const sol = solDesMurs(walls);
  const rang = (o: ObjectData) => {
    const k = parts.findIndex((p) => p.roomId === o.roomId);
    return k >= 0 ? k : parts.findIndex((p) => pointInPolygon({ x: o.transform[12], z: o.transform[14] }, p.surface?.pts ?? []));
  };
  return avecSonNom(objets, sol, rooms)
    .map((o) => ({ o, k: rang(o) }))
    .sort((a, b) => (a.k < 0 ? parts.length : a.k) - (b.k < 0 ? parts.length : b.k))
    .map(({ o, k }) => ({
      piece: k < 0 ? '' : rooms.find((r) => r.id === parts[k].roomId)?.name || `Pièce ${k + 1}`,
      nom: o.nom ?? '',
      largeur: o.width,
      profondeur: o.depth,
      hauteur: o.height,
      dessous: Math.max(0, basDuMeuble(o, sol)),
    }));
}

/** Une porte, une fenêtre ou un passage, pour le tableur. `etage` : seulement quand la maison en a plusieurs. */
export interface BaieDuMetre {
  type: string;
  largeur: number;
  hauteur: number;
  piece: string;
  etage?: string;
}

/**
 * LES PORTES ET FENÊTRES DE LA MAISON (choix 87) : on les chiffre au menuisier en
 * une fois, tous étages compris. Les mêmes lignes que « Portes et fenêtres » au PDF.
 */
export function baiesDuMetre(walls: WallSeg[], openings: WallSeg[], rooms: readonly (PiecesNommees[number] & { niveau?: number; wallIds?: string[] })[], niveaux: readonly number[]): BaieDuMetre[] {
  // De bas en haut, comme on visite.
  const lignes = [...niveaux].sort((a, b) => a - b).flatMap((n) => {
    const ici = <T extends { niveau?: number }>(l: readonly T[]) => l.filter((x) => niveauDe(x) === n);
    const siennes = ici(rooms);
    return carnetDesMenuiseries(ici(walls), ici(openings), siennes, Object.fromEntries(siennes.map((r) => [r.id, r.name ?? '']))).map((l) => ({
      type: l.type,
      largeur: l.largeur,
      hauteur: l.hauteur,
      piece: l.pieces === '—' ? '' : l.pieces,
      ...(niveaux.length > 1 ? { etage: nomDuNiveau(n) } : {}),
    }));
  });
  // Rien que des passages libres : ni porte ni fenêtre à chiffrer.
  return openings.some((o) => o.type !== 'opening') ? lignes : [];
}

/** Une valeur de cellule : nombre à la française, ou texte échappé. */
function cellule(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') {
    if (!isFinite(v)) return '';
    // Deux décimales au plus, et jamais de zéros inutiles : « 2,5 » et non
    // « 2,50 » dans une colonne de sections de câble. Un tableur les
    // rajoutera lui-même si l'utilisateur veut un format à deux décimales ;
    // l'inverse — retrouver la valeur exacte derrière un arrondi affiché —
    // ne se fait pas.
    const s = v.toFixed(2).replace(/\.?0+$/, '');
    return s.replace('.', ',');
  }
  // Le point-virgule, le guillemet et le saut de ligne cassent la grille :
  // la cellule se met alors entre guillemets, les siens doublés.
  return /[";\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

const ligne = (cells: (string | number | null | undefined)[]) =>
  cells.map(cellule).join(';');

const NATURES: Record<Circuit['nature'], string> = {
  prises: 'Prises 16 A',
  eclairage: 'Éclairage',
  specialise: 'Spécialisé',
  cuisson: 'Cuisson',
  sortie: 'Sortie de câble',
  vdi: 'Courants faibles',
};

/**
 * Le fichier complet, prêt à ouvrir.
 *
 * `pieces` porte le métré du plan (surfaces, périmètres), `list` tout ce que
 * la norme en déduit. Les deux sont séparés parce qu'ils ne viennent pas du
 * même endroit : l'un du dessin, l'autre du contrôle de conformité.
 */
export function buildMetreCsv(
  name: string,
  pieces: RoomMetre[],
  /**
   * `null` = sans le mode Électricité : le fichier ne porte que le métré des
   * pièces. Quatre sections électriques vides en dessous — appareillage,
   * circuits, différentiels, tableau — feraient croire à un particulier que
   * son relevé est incomplet.
   */
  list: MaterialList | null,
  /**
   * LE BORDEREAU — revue « Fatou » : le tableur ne disait pas un mètre du
   * ruban LED, ni rien de ce qui se commande (gaines, boîtes, rouleaux).
   * Le même que la liste du matériel en PDF (`buyingList`).
   */
  bordereau?: BuyRow[] | null,
  /** Circuits, tableau et bordereau valent pour TOUS les niveaux : leur titre le dit. */
  touteLaMaison = false,
  /** Les meubles du niveau, avec le nom que l'app leur donne. */
  meubles: MeubleDuMetre[] = [],
  /** Les portes et fenêtres de la maison. */
  baies: BaieDuMetre[] = [],
): string {
  const portee = touteLaMaison ? ' — TOUTE LA MAISON' : '';
  const out: string[] = [];
  // Une rubrique sans ligne ne s'écrit pas : son titre et ses colonnes vides feraient croire à un manque.
  const section = (titre: string, entete: string[], remplie = true) => {
    if (!remplie) return;
    if (out.length > 0) out.push('');
    out.push(ligne([titre]));
    out.push(ligne(entete));
  };

  out.push(ligne(['Métré', name]));

  // ---------------------------------------------------------------- pièces
  section('MÉTRÉ PAR PIÈCE', [
    'Pièce',
    'Surface (m²)',
    'Surface habitable (m²)',
    'Périmètre (m)',
    'Hauteur (m)',
    'Murs',
    'Surface murale nette (m²)',
  ]);
  /*
    LA SURFACE MURALE EST NETTE, comme partout ailleurs — relevé du patron,
    point 5 de la réflexion « grand public ». Elle ne déduisait pas les
    menuiseries, quand le PDF, et la fiche les déduisaient : le
    même plan donnait deux chiffres, et l'on ne savait plus lequel croire.
  */
  const murale = (p: RoomMetre) =>
    p.mursNets ?? (p.perimeter !== null && p.height !== null ? p.perimeter * p.height : null);
  for (const p of pieces) {
    out.push(
      ligne([p.name, p.area === null ? null : arrondiM2(p.area), p.habitable ?? null, p.perimeter, p.height, p.walls, murale(p)]),
    );
  }
  // La somme de ce que la colonne écrit, comme au PDF.
  const somme = (f: (p: RoomMetre) => number | null | undefined) => arrondiM2(pieces.reduce((t, p) => t + arrondiM2(f(p) ?? 0), 0));
  const totalSol = somme((p) => p.area);
  const avecHabitable = pieces.some((p) => typeof p.habitable === 'number');
  const totalHabitable = somme((p) => p.habitable);
  const totalMurs = somme(murale);
  out.push(
    ligne(['TOTAL', totalSol, avecHabitable ? totalHabitable : '', '', '', '', totalMurs > 0 ? totalMurs : '']),
  );

  // --------------------------------------------------- portes et fenêtres
  if (baies.length > 0) {
    const etages = baies.some((b) => b.etage);
    section(`PORTES ET FENÊTRES${etages ? ' — TOUTE LA MAISON' : ''}`, ['Type', 'Largeur (m)', 'Hauteur (m)', 'Pièce', ...(etages ? ['Étage'] : [])]);
    for (const b of baies) out.push(ligne([b.type, b.largeur, b.hauteur, b.piece, ...(etages ? [b.etage] : [])]));
  }

  // -------------------------------------------------------------- meubles
  // Rien à placer, pas de section : un titre sans ligne ferait croire à un manque.
  if (meubles.length > 0) {
    section('MEUBLES', [
      'Pièce',
      'Meuble',
      'Largeur (m)',
      'Profondeur (m)',
      'Hauteur (m)',
      'Hauteur du dessous (m)',
    ]);
    for (const m of meubles) {
      out.push(ligne([m.piece, m.nom, m.largeur, m.profondeur, m.hauteur, m.dessous]));
    }
  }

  // Sans le mode : le métré des pièces et les meubles, et rien d'autre. Même sortie que le
  // fichier complet — BOM compris, sans quoi Excel lit mal les accents.
  if (!list) return `﻿${out.join('\r\n')}\r\n`;

  // --------------------------------------------------------- appareillage
  section('APPAREILLAGE PAR PIÈCE', [
    'Pièce',
    'Usage',
    'Désignation',
    'Quantité',
  ], list.rooms.some((r) => r.rows.length > 0));
  for (const r of list.rooms) {
    for (const a of r.rows) {
      out.push(ligne([r.room, r.use, a.label, a.quantity]));
    }
  }

  // -------------------------------------------------------------- circuits
  section(`CIRCUITS${portee}`, [
    'Circuit',
    'Nature',
    'Points',
    'Section (mm²)',
    'Disjoncteur (A)',
    'Câble (m)',
    'Pièces',
  ], list.circuits.length > 0);
  // Le repère d'abord : c'est lui qu'on lit sur le plan et au tableau.
  const marques = circuitMarks(list.circuits);
  for (const c of list.circuits) {
    out.push(
      ligne([
        `${marques.get(c.id)} · ${c.label}`,
        NATURES[c.nature],
        c.points,
        c.section,
        c.breaker,
        c.cable ?? null,
        c.rooms.join(', '),
      ]),
    );
  }
  const totalCable = list.circuits.reduce((t, c) => t + (c.cable ?? 0), 0);
  if (totalCable > 0) {
    out.push(ligne(['TOTAL', '', '', '', '', totalCable, '']));
  }

  // -------------------------------------------------------- différentiels
  section(`INTERRUPTEURS DIFFÉRENTIELS${portee}`, [
    'Appareil',
    'Type',
    'Calibre (A)',
    'Circuits protégés',
  ], list.differentials.length > 0);
  const reperesDesDiffs = differentielMarks(list.differentials);
  for (const [i, d] of (list.differentials as Differential[]).entries()) {
    const siens = circuitsDuDifferentiel(d, list.circuits).map((c) => `${marques.get(c.id)} ${c.label}`);
    out.push(
      ligne([`${reperesDesDiffs[i]} · ${d.label}`, d.type, d.rating, siens.join(', ') || 'à répartir']),
    );
  }

  // -------------------------------------------------------------- tableau
  section(`TABLEAU${portee}`, ['Désignation', 'Quantité'], list.board.length > 0);
  // Quantité zéro = un total (le câble en mètres), pas un article : la
  // cellule reste vide plutôt que d'écrire un « 0 » qui s'additionnerait.
  for (const b of list.board) {
    out.push(ligne([b.label, b.quantity > 0 ? b.quantity : '']));
  }

  // ------------------------------------------------------------ bordereau
  if (bordereau && bordereau.length > 0) {
    section(`BORDEREAU${portee}`, ['Rayon', 'Article', 'Précision', 'Quantité', 'Unité', 'D’où sort la quantité']);
    for (const b of bordereau) {
      out.push(ligne([b.family, b.label, b.spec ?? '', b.quantity, b.unit, b.note ?? '']));
    }
  }

  // ----------------------------------------------------------- conformité
  // Ce qui manque se chiffre AUSSI : c'est même la partie du devis qu'on
  // oublie, puisqu'elle ne se voit pas sur le plan.
  if (list.issues.length > 0) {
    section('CONFORMITÉ NF C 15-100', ['Gravité', 'Constat', 'Règle']);
    for (const i of list.issues) {
      out.push(
        ligne([
          i.severity === 'alerte' ? 'À CORRIGER' : 'À vérifier',
          // Le message porte déjà le nom de la pièce : la colonne « pièce »
          // aurait répété la moitié de la phrase.
          i.message,
          i.regle,
        ]),
      );
    }
  }

  // La marque d'ordre des octets : sans elle, Excel massacre les accents.
  return `﻿${out.join('\r\n')}\r\n`;
}

/**
 * « Dupont - Métré.csv », « Dupont - 1er étage - Métré.csv » : la règle
 * commune à tous les exports (voir `nomDeFichier`).
 */
export function metreFilename(name: string, niveau?: string): string {
  return nomDeFichier(name, 'csv', { genre: 'Métré', niveau });
}
