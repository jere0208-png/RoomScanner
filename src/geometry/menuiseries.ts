/**
 * LE CARNET DES MENUISERIES — chaque porte, fenêtre et passage du relevé,
 * repéré, avec ses cotes.
 *
 * Relevé du patron, dossier d'architecte à l'appui : les plans « MEX » d'un
 * DCE étiquettent chaque baie (« MEX 9 : 1,20 × h 1,17 · All 1,00 ·
 * Fenêtre battant ») et les portes ont leur tableau. C'est ce que demande un
 * menuisier pour chiffrer, et ce que le particulier envoie pour ses devis.
 * Le relevé connaît déjà tout cela ; il ne le rangeait nulle part.
 *
 * LES REPÈRES SUIVENT LE MÉTIER : P pour les portes, F pour les fenêtres
 * (portes-fenêtres comprises), B pour les baies libres, numérotées pièce par
 * pièce dans l'ordre du métré. Une porte entre deux pièces n'a qu'une ligne,
 * qui nomme les deux.
 */
import { murPorteurDe, roomParts, segLength, solDesMurs, type WallSeg } from './floorplan';
import { nomDuModele } from './modelesOuvertures';
import { baiesDeLaPiece } from './mursnets';
import { NOM_DU_VOLET, voletDe } from './volets';

export interface LigneMenuiserie {
  /** L'identifiant de la baie : le plan y pose le repère. */
  id: string;
  repere: string;
  /** La pièce, ou les deux pièces qu'elle relie. */
  pieces: string;
  type: string;
  /** Son type dit aussi ses volets. */
  volet?: true;
  /** Largeur de la baie (m). */
  largeur: number;
  /** Hauteur de passage ou de jour (m). */
  hauteur: number;
  /** Hauteur d'allège d'une fenêtre (m) ; `null` pour une porte. */
  allege: number | null;
}

/**
 * Ce qu'est une baie, dit comme sur un carnet de menuiseries. `sol` : le
 * niveau du sol sous la baie dans le repère du relevé — sur iOS il n'est
 * pas à zéro, et une fenêtre à 0,95 du sol passait pour une porte-fenêtre.
 */
export function typeDeMenuiserie(o: WallSeg, sol = 0): string {
  // Déclarée au catalogue, elle porte son nom ; scannée, on n'invente pas ses vantaux.
  if (o.type !== 'window' || o.modele) return nomDuModele(o, sol);
  const allege = o.yCenter - o.height / 2 - sol;
  return allege < 0.15 ? 'Porte-fenêtre' : 'Fenêtre';
}

/**
 * LE MOT DE TOUS LES JOURS, avec son article : « la porte », « la fenêtre » —
 * vote 61, « menuiserie » est un mot de métier. `sol` : voir `typeDeMenuiserie`.
 */
export function motDeLaBaie(o: WallSeg, sol = 0): string {
  if (o.type === 'opening') return 'le passage';
  if (o.type === 'door') return 'la porte';
  if (o.modele === 'baie2' || o.modele === 'baie3') return 'la baie vitrée';
  return o.yCenter - o.height / 2 - sol < 0.15 ? 'la porte-fenêtre' : 'la fenêtre';
}

/** « de la porte », « du passage ». */
export const deLaBaie = (o: WallSeg, sol = 0): string => `de ${motDeLaBaie(o, sol)}`.replace('de le ', 'du ');

/**
 * Le nom écrit sur la baie d'un mur vu de face, à l'écran et au PDF : celui du
 * carnet et du bandeau. Il avait ses règles à lui : « Passage » pour un « Passage
 * libre », « Fenêtre » à dix centimètres du sol pour une « Porte-fenêtre ».
 * `y0` : son bas, depuis le sol.
 */
export function nomSurLeMur(o: WallSeg, y0: number): string {
  // Le mot court : on voit que ce sont des portes.
  if (o.placard) return 'Placard';
  return typeDeMenuiserie(o, o.yCenter - o.height / 2 - y0);
}

export function carnetDesMenuiseries(
  walls: WallSeg[],
  openings: WallSeg[],
  rooms: { id: string; wallIds?: string[] }[] | undefined,
  roomNames: Record<string, string>,
): LigneMenuiserie[] {
  const parts = roomParts(walls, rooms as never);
  const baies = openings.filter((o) => o.type === 'door' || o.type === 'window' || o.type === 'opening');
  // Les pièces de chaque baie, dans l'ordre du métré.
  const piecesDe = new Map<string, string[]>();
  parts.forEach((part, i) => {
    const nom = roomNames[part.roomId] || `Pièce ${i + 1}`;
    for (const o of baiesDeLaPiece(part, baies)) {
      const l = piecesDe.get(o.id) ?? [];
      if (!l.includes(nom)) l.push(nom);
      piecesDe.set(o.id, l);
    }
  });
  const rang = (o: WallSeg) => {
    const p = piecesDe.get(o.id)?.[0];
    const i = parts.findIndex((part, k) => (roomNames[part.roomId] || `Pièce ${k + 1}`) === p);
    return i < 0 ? parts.length : i;
  };
  const tries = [...baies].sort((u, v) => rang(u) - rang(v));
  const compte = { P: 0, F: 0, B: 0 };
  return tries.map((o) => {
    const lettre = o.type === 'door' ? 'P' : o.type === 'window' ? 'F' : 'B';
    compte[lettre] += 1;
    // L'allège se compte depuis le sol de la pièce, pas depuis l'origine du relevé.
    // Une baie orpheline (aucun mur à 60 cm) prend le sol du relevé.
    const porteur = murPorteurDe(o, walls).sol;
    const sol = porteur === o.yCenter - o.height / 2 ? solDesMurs(walls) : porteur;
    const allege = o.type === 'window' ? Math.max(0, o.yCenter - o.height / 2 - sol) : null;
    const sorte = typeDeMenuiserie(o, sol);
    const volet = voletDe(o, sol);
    return {
      id: o.id,
      repere: `${lettre}${compte[lettre]}`,
      pieces: (piecesDe.get(o.id) ?? ['—']).join(' / '),
      // Une porte qui ne donne que sur une pièce (et pas un placard) ouvre
      // sur le dehors ou le palier : c'est la porte d'entrée.
      type: sorte === 'Porte' && (piecesDe.get(o.id)?.length ?? 0) === 1 ? 'Porte d’entrée' : volet ? `${sorte}, ${NOM_DU_VOLET[volet]}` : sorte,
      ...(volet ? { volet: true as const } : {}),
      largeur: segLength(o),
      hauteur: o.height,
      // Une porte-fenêtre n'a pas d'allège à dire.
      allege: allege !== null && allege >= 0.15 ? allege : null,
    };
  });
}
