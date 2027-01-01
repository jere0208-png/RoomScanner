/**
 * DANS QUELLE PIÈCE VA CE MEUBLE — sans le demander.
 *
 * « Où poser « Canapé » ? » s'ouvrait à chaque meuble dès la deuxième pièce.
 * Demande du patron : « les questions restent des éléments intempestifs et
 * néfastes pour l'expérience utilisateur […] penser intelligemment pour faire
 * au maximum que ces questions n'apparaissent pas ». On devine donc, on dit où
 * il est allé, et « Annuler » le reprend.
 */
import { familleDeLaPiece } from './catalogue';
import { couperParConvexe } from './fichePiece';
import type { Pt } from './floorplan';
import { aireSignee } from './traceMurs';

/** Une pièce où le meuble TIENT : les autres ne se proposent pas ici. */
export interface PiecePossible {
  roomId: string;
  nom: string;
  pts: Pt[];
}

/** Le plan tel qu'il est à l'écran : ses mètres en points, dans un cadre large de `w` et haut de `h`. */
export interface PlanALEcran {
  toPx: (p: Pt) => { x: number; y: number };
  w: number;
  h: number;
}

/** Ce qu'on voit d'une pièce, en points carrés. */
function aireVisible(p: { pts: Pt[] }, vue: PlanALEcran): number {
  const cadre = [
    { x: 0, z: 0 },
    { x: vue.w, z: 0 },
    { x: vue.w, z: vue.h },
    { x: 0, z: vue.h },
  ];
  const surLEcran = p.pts.map((q) => {
    const e = vue.toPx(q);
    return { x: e.x, z: e.y };
  });
  return Math.abs(aireSignee(couperParConvexe(surLEcran, cadre)));
}

/**
 * LES PIÈCES QU'ON A SOUS LES YEUX — vues au moins à moitié ; de très près, celle
 * qui remplit l'écran. Un objet touché au catalogue ne part jamais là où l'on ne
 * regarde pas (vote 54).
 */
export function piecesALEcran<P extends PiecePossible>(possibles: P[], vue: PlanALEcran | null): P[] {
  if (!vue) return possibles;
  const aires = possibles.map((p) => aireVisible(p, vue));
  const plus = Math.max(0, ...aires);
  if (plus === 0) return possibles;
  const vues = possibles.filter((p, i) => aires[i] >= 0.5 * Math.abs(aireSignee(p.pts.map((q) => { const e = vue.toPx(q); return { x: e.x, z: e.y }; }))));
  return vues.length > 0 ? vues : [possibles[aires.indexOf(plus)]];
}

/** Cette emprise est-elle à l'écran, au moins à moitié ? Sans cadrage connu, oui. */
export function seVoit(pts: Pt[], vue: PlanALEcran | null): boolean {
  if (!vue) return true;
  const entiere = Math.abs(aireSignee(pts.map((q) => { const e = vue.toPx(q); return { x: e.x, z: e.y }; })));
  return aireVisible({ pts }, vue) >= 0.5 * entiere;
}

/** Ceux qui ont mieux que le séjour : un lit d'enfant va dans une chambre. */
const A_DEFAUT: Record<string, string[]> = { Enfant: ['Chambre', 'Séjour'] };
/** Les familles qui nomment une pièce : les autres (« Décoration ») vont partout. */
const FAMILLES_DE_PIECE = new Set([
  'Séjour', 'Cuisine', 'Chambre', 'Enfant', 'Salle d’eau', 'Bureau', 'Entrée', 'Buanderie et garage', 'Sport et animaux', 'Balcon et jardin',
]);
const sansSaPiece = <P extends PiecePossible>(possibles: P[], famille: string): P[] => {
  for (const autre of A_DEFAUT[famille] ?? ['Séjour']) {
    const la = possibles.filter((p) => familleDeLaPiece(p.nom) === autre);
    if (la.length > 0) return la;
  }
  const seches = possibles.filter((p) => familleDeLaPiece(p.nom) !== 'Salle d’eau');
  return seches.length > 0 ? seches : possibles;
};

/**
 * Dans l'ordre : la pièce CHOISIE ; celle du DERNIER meuble posé ; celle qui
 * va avec le meuble ; la plus visible à l'écran.
 *
 * LA FAMILLE DU MEUBLE L'EMPORTE SUR LE DERNIER POSÉ : un lavabo ne va pas au
 * salon parce que le canapé d'avant y était. Le dernier posé ne départage donc
 * que les pièces qui vont au meuble — deux chambres.
 *
 * SA PIÈCE N'EXISTE PAS : le séjour, sinon la pièce qu'on regarde, jamais une
 * salle d'eau. Un T2 dessiné sans pièce « Cuisine » recevait le réfrigérateur,
 * l'évier et la plaque dans la douche, parce qu'on venait d'y poser un WC.
 */
export function pieceDuMeuble<P extends PiecePossible>(
  possibles: P[],
  o: { famille: string | null; choisie: string | null; derniere: string | null; vue: PlanALEcran | null },
): P | null {
  const choisie = possibles.find((p) => p.roomId === o.choisie);
  if (choisie) return choisie;
  const siennes = possibles.filter(
    (p) =>
      o.famille !== null &&
      // Un séjour-cuisine est une cuisine pour le réfrigérateur.
      (familleDeLaPiece(p.nom) === o.famille || (o.famille === 'Cuisine' && /cuisine/i.test(p.nom))),
  );
  const candidates =
    siennes.length > 0 ? siennes : o.famille !== null && FAMILLES_DE_PIECE.has(o.famille) ? sansSaPiece(possibles, o.famille) : possibles;
  const derniere = candidates.find((p) => p.roomId === o.derniere);
  if (derniere) return derniere;
  const vues = o.vue ? candidates.map((p) => aireVisible(p, o.vue!)) : [];
  // Sans cadrage, ou le plan glissé hors de l'écran : la plus grande.
  const notes = vues.some((a) => a > 0) ? vues : candidates.map((p) => Math.abs(aireSignee(p.pts)));
  return candidates[notes.indexOf(Math.max(...notes))] ?? null;
}
