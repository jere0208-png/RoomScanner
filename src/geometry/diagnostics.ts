/**
 * Diagnostic du plan : ce dont il faut se méfier après un scan.
 *
 * L'app sait maintenant tout corriger — supprimer un mur, en ajouter un,
 * redresser, fusionner ou scinder une pièce. Mais elle ne disait pas OÙ
 * regarder : à charge de l'utilisateur de repérer lui-même le mur douteux
 * dans un plan qui, de loin, paraît propre.
 *
 * On rassemble donc ici tout ce qu'on peut affirmer sans se tromper : ce que
 * RoomPlan lui-même signale comme incertain, et ce que la géométrie trahit —
 * un contour qui ne se referme pas, deux murs posés l'un sur l'autre, une
 * hauteur aberrante. Chaque constat s'accompagne du geste qui le règle, et
 * pointe l'élément concerné pour qu'un appui l'amène sous les yeux.
 */
import {
  linteauxRabotes,
  pointOnSeg,
  piecesSansNom,
  segLength,
  solDesMurs,
  cloisonsNonVues,
  epaisseurDe,
  type RoomShape,
  type WallSeg,
} from './floorplan';
import { pointInPolygon } from './appearance';

export type IssueKind =
  | 'confiance'
  | 'contour'
  | 'murCourt'
  | 'murIsole'
  | 'doublon'
  | 'hauteur'
  | 'linteau'
  | 'pieceMinuscule'
  | 'superposition'
  /** Un refend vu de l'autre côté : la cote au nu de cette pièce est supposée (D7). */
  | 'coteAVerifier';

export interface PlanIssue {
  kind: IssueKind;
  /** Le constat, tel qu'il s'affiche. */
  message: string;
  /** Le geste qui le règle — l'app a l'outil. */
  hint: string;
  /** `alerte` : le plan est faux. `info` : à confirmer d'un coup d'œil. */
  severity: 'alerte' | 'info';
  wallId?: string;
  roomId?: string;
  /** L'autre mur, quand deux se superposent : on retire le plus court. */
  autreId?: string;
  /** La menuiserie visée, quand le constat parle d'une baie. */
  openingId?: string;
  /** Hauteur à laquelle remonter un linteau raboté (m, depuis le sol). */
  linteau?: number;
  /** Sur un plan DESSINÉ, l'app sait le régler seule : ces murs-là, et le nom du bouton (voir `remettreDAplomb`). */
  remettre?: { wallIds: string[]; label: string };
}

/** Mur plus court que ça : presque toujours un artefact de détection. */
const MUR_COURT = 0.25;
/** Un mur scanné plus court que ça et qui ne touche rien : un fantôme probable. */
const MUR_ISOLE = 1.0;
/** Un mur isolé dont le prolongement rencontre un autre mur d'ici là s'y rattache. */
export const MUR_ISOLE_PORTEE = 0.3;
/** Deux murs plus proches que ça, et parallèles : un doublon. */
const DOUBLON_DIST = 0.25;
/** Écart de hauteur au-delà duquel un mur détonne dans son logement. */
const HAUTEUR_ECART = 0.4;
/** En dessous, une « pièce » est plus probablement un placard. */
const PIECE_MINUSCULE = 1.5;

const RETIRER = 'Retirer ce bout de mur';

const med = (xs: number[]): number => {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

/** Les deux murs se recouvrent-ils vraiment, ou se suivent-ils bout à bout ? */
function overlaps(a: WallSeg, b: WallSeg): boolean {
  const dx = a.b.x - a.a.x;
  const dz = a.b.z - a.a.z;
  const len2 = dx * dx + dz * dz;
  if (len2 < 1e-9) return false;
  const t = (p: { x: number; z: number }) =>
    ((p.x - a.a.x) * dx + (p.z - a.a.z) * dz) / len2;
  const t0 = Math.min(t(b.a), t(b.b));
  const t1 = Math.max(t(b.a), t(b.b));
  // Il faut un vrai recouvrement, pas un simple contact au coin.
  return Math.min(1, t1) - Math.max(0, t0) > 0.15;
}

/** Nom lisible d'une pièce, à défaut son rang. */
function nameOf(rooms: { id: string; name?: string }[], id: string): string {
  const r = rooms.find((x) => x.id === id);
  return r?.name || 'cette pièce';
}

/**
 * Passe le plan en revue. Les alertes viennent d'abord : ce sont celles qui
 * rendent le plan faux, pas seulement perfectible.
 */
export function checkPlan(
  walls: WallSeg[],
  rooms: (RoomShape & { name?: string })[],
  /**
   * Les menuiseries, quand l'appelant les a : sans elles, le contrôle ne
   * peut rien dire des linteaux que le volet a rabotés.
   */
  openings: WallSeg[] = [],
): PlanIssue[] {
  const issues: PlanIssue[] = [];
  if (walls.length === 0) return issues;

  // --- ce que RoomPlan signale lui-même comme incertain
  for (const w of walls) {
    if ((w.confidence ?? '').toLowerCase() !== 'low') continue;
    issues.push({
      kind: 'confiance',
      severity: 'alerte',
      wallId: w.id,
      message: `Un mur de ${segLength(w).toFixed(2).replace('.', ',')} m est mal vu par le scan`,
      hint: 'Vérifiez sa longueur, ou supprimez-le s’il n’existe pas.',
    });
  }

  // --- contours qui ne se referment pas : la surface est alors approchée
  const parts = piecesSansNom(walls, rooms);
  for (const part of parts) {
    if (part.surface?.exact) continue;
    issues.push({
      kind: 'contour',
      severity: 'alerte',
      roomId: part.roomId,
      message: `Le contour de ${nameOf(rooms, part.roomId)} n’est pas fermé`,
      hint: 'Il manque un mur, ou un coin n’a pas rejoint son voisin.',
    });
  }

  /*
    LES BAIES RABOTÉES PAR UN VOLET À MOITIÉ DESCENDU.

    Le scan cadre ce qu'il VOIT : un tablier pendant sous son coffre cache
    le haut de la baie, et le linteau se pose sous le tablier. Dans un même
    logement les linteaux s'alignent — celui qui tombe quinze centimètres
    plus bas que les autres n'est pas une menuiserie particulière.
  */
  const contours = parts
    .map((p) => p.surface?.pts)
    .filter((c): c is NonNullable<typeof c> => !!c && c.length >= 3);
  // Les hauteurs se disent depuis le sol : celui de RoomPlan est à −1,30 m.
  const sol = solDesMurs(walls);
  for (const r of linteauxRabotes(openings, undefined, contours, sol, walls)) {
    issues.push({
      kind: 'linteau',
      severity: 'alerte',
      openingId: r.id,
      linteau: r.linteau,
      message: `Une baie s’arrête à ${Math.round(
        (r.actuel - sol) * 100,
      )} cm du sol, les autres à ${Math.round((r.linteau - sol) * 100)}`,
      hint:
        'Le volet devait pendre sous son coffre pendant le scan : la baie ' +
        'a été cadrée sous le tablier. Un appui la remonte au niveau ' +
        'des autres.',
    });
  }

  // --- murs minuscules
  /*
    UN MUR DESSINÉ N'EST PAS UN ÉCLAT DE DÉTECTION (02/01/2027) : personne n'a
    rien détecté. Un décrochement de vingt centimètres entre deux pièces est
    voulu, il ne se signale pas ; un bout qui ne tient à rien se retire, d'un bouton.
  */
  const auxMurs = (w: WallSeg, p: { x: number; z: number }, pres = 0.011) =>
    walls.filter((v) => v !== w && v.type === 'wall' && pointOnSeg(p, v.a, v.b).dist < pres);
  /*
    SEUL AU MILIEU DU PLAN, il allume la pastille à lui seul (choix 95, voté).
    Jamais tant qu'aucune pièce n'existe : on dessine encore. Jamais s'il tient
    à un mur par un bout, ou si un autre s'appuie sur lui : c'est un retour. Un
    relevé s'arrête souvent à quelques centimètres du mur qu'il touche.
  */
  const seul = (w: WallSeg) => {
    const pres = w.auNu ? 0.03 : 0.15;
    return rooms.length > 0
      && auxMurs(w, w.a, pres).length === 0
      && auxMurs(w, w.b, pres).length === 0
      && !walls.some((v) => v !== w && v.type === 'wall' && [v.a, v.b].some((p) => pointOnSeg(p, w.a, w.b).dist < pres));
  };
  for (const w of walls) {
    if (segLength(w) >= MUR_COURT) continue;
    const [a, b] = [auxMurs(w, w.a), auxMurs(w, w.b)];
    const isole = w.type === 'wall' && seul(w);
    if (isole || w.auNu || [...a, ...b].some((v) => v.auNu)) {
      if (a.length > 0 && b.length > 0) continue;
      issues.push({
        kind: 'murCourt',
        severity: isole ? 'alerte' : 'info',
        wallId: w.id,
        message: `Un bout de mur de ${(segLength(w) * 100).toFixed(0)} cm ne ferme aucune pièce`,
        hint: 'Il ne sert à rien : vous pouvez le retirer.',
        remettre: { wallIds: [w.id], label: RETIRER },
      });
      continue;
    }
    issues.push({
      kind: 'murCourt',
      severity: 'info',
      wallId: w.id,
      message: `Un mur ne fait que ${(segLength(w) * 100).toFixed(0)} cm`,
      hint: 'C’est souvent un éclat de détection : retirez-le.',
    });
  }

  /*
    LES MURS QUI NE TOUCHENT RIEN — revue « Camille » : un rideau de 45 cm
    pris pour un mur, au milieu du séjour, ne se signalait jamais (il passait
    le seuil des éclats). Un mur SCANNÉ dont aucun bout ne touche un autre
    mur, et qui fait moins d'un mètre, est presque toujours un fantôme. Un
    mur dessiné, lui, a été voulu : un muret, un retour.
  */
  const touche = (w: WallSeg, p: { x: number; z: number }) =>
    walls.some((v) => v !== w && v.type === 'wall' && pointOnSeg(p, v.a, v.b).dist < 0.03);
  for (const w of walls) {
    if (w.type !== 'wall' || w.auNu) continue;
    const L = segLength(w);
    if (L < MUR_COURT || L >= MUR_ISOLE) continue;
    if (touche(w, w.a) || touche(w, w.b)) continue;
    issues.push({
      kind: 'murIsole',
      severity: L < 0.6 ? 'alerte' : 'info',
      wallId: w.id,
      message: `Un mur de ${(L * 100).toFixed(0)} cm ne touche aucun autre mur`,
      hint: 'C’est souvent un rideau ou le flanc d’un meuble pris pour un mur : retirez-le.',
      remettre: { wallIds: [w.id], label: RETIRER },
    });
  }

  // --- murs posés l'un sur l'autre
  for (let i = 0; i < walls.length; i++) {
    for (let j = i + 1; j < walls.length; j++) {
      const a = walls[i];
      const b = walls[j];
      const la = segLength(a);
      const lb = segLength(b);
      if (la < 1e-6 || lb < 1e-6) continue;
      const ua = { x: (a.b.x - a.a.x) / la, z: (a.b.z - a.a.z) / la };
      const ub = { x: (b.b.x - b.a.x) / lb, z: (b.b.z - b.a.z) / lb };
      if (Math.abs(ua.x * ub.x + ua.z * ub.z) < 0.95) continue;
      const mid = { x: (b.a.x + b.b.x) / 2, z: (b.a.z + b.b.z) / 2 };
      if (pointOnSeg(mid, a.a, a.b).dist > DOUBLON_DIST) continue;
      if (!overlaps(a, b)) continue;
      // Dos à dos à deux centimètres, chacun à sa pièce : ce que « Cotes » laisse exprès (choix 88, voté).
      // Dessinés, ou nés du même mur ; le même mur relevé deux fois, lui, reste un doublon.
      const entre = pointOnSeg(mid, a.a, a.b).dist;
      const bordent = (w: WallSeg) => rooms.filter((r) => r.wallIds?.includes(w.id));
      const expres = (a.auNu && b.auNu) || a.id.split('#')[0] === b.id.split('#')[0];
      if (expres && entre > 0.005 && entre < 0.026 && bordent(a).length > 0 && bordent(b).length > 0 && !bordent(a).some((r) => bordent(b).includes(r))) continue;
      issues.push({
        kind: 'doublon',
        severity: 'alerte',
        wallId: b.id,
        message: 'Deux murs se superposent',
        // En retirer un ouvrirait la pièce qu'il ferme : dessinées, ce sont les pièces qui se rapprochent.
        ...(a.auNu || b.auNu
          ? { hint: 'Deux pièces se touchent presque : un seul mur doit les séparer.', remettre: { wallIds: [a.id, b.id], label: 'N’en faire qu’un mur' } }
          : { autreId: a.id, hint: 'Un seul suffit : le plus long reste.' }),
      });
    }
  }

  // --- hauteurs qui détonnent
  const hauteurs = walls.map((w) => w.height);
  const hRef = med(hauteurs);
  /*
    LA JAMBETTE D'UN RAMPANT N'EST PAS UNE ERREUR — revue « Léon » : sous les
    toits, le mur de 1,10 m était signalé « Corrigez la hauteur de la pièce si
    c'est une erreur de scan », alors que la fiche reconnaissait le rampant.
  */
  const sousRampant = new Set(
    rooms
      .filter((r) => (r as { releve?: { plafond?: { rampant?: boolean } | null } | null }).releve?.plafond?.rampant)
      .flatMap((r) => r.wallIds ?? []),
  );
  for (const w of walls) {
    if (Math.abs(w.height - hRef) <= HAUTEUR_ECART) continue;
    if (w.height < hRef && sousRampant.has(w.id)) continue;
    issues.push({
      kind: 'hauteur',
      severity: 'info',
      wallId: w.id,
      message: `Un mur fait ${w.height.toFixed(2).replace('.', ',')} m de haut, contre ${hRef
        .toFixed(2)
        .replace('.', ',')} m ailleurs`,
      hint: 'Corrigez la hauteur de la pièce si c’est une erreur de scan.',
    });
  }

  /*
    --- DEUX PIÈCES L'UNE SUR L'AUTRE — revue « Hugo » : une chambre glissée
    sur le séjour, ou accolée à une cloison déjà mitoyenne, se posait DANS sa
    voisine. Les m² se comptaient deux fois, sans un mot. On mesure ce que
    les deux contours ont en commun (au nu quand on l'a), sur une grille de
    dix centimètres.
  */
  {
    const contours = parts
      .filter((p) => p.surface && p.surface.area > 0)
      .map((p) => ({ id: p.roomId, pts: p.surface!.nu ?? p.surface!.pts }));
    const PAS = 0.1;
    for (let i = 0; i < contours.length; i++) {
      for (let j = i + 1; j < contours.length; j++) {
        const a = contours[i];
        const b = contours[j];
        const x0 = Math.max(Math.min(...a.pts.map((q) => q.x)), Math.min(...b.pts.map((q) => q.x)));
        const x1 = Math.min(Math.max(...a.pts.map((q) => q.x)), Math.max(...b.pts.map((q) => q.x)));
        const z0 = Math.max(Math.min(...a.pts.map((q) => q.z)), Math.min(...b.pts.map((q) => q.z)));
        const z1 = Math.min(Math.max(...a.pts.map((q) => q.z)), Math.max(...b.pts.map((q) => q.z)));
        if (x1 - x0 < PAS || z1 - z0 < PAS) continue;
        let n = 0;
        for (let x = x0 + PAS / 2; x < x1; x += PAS) {
          for (let z = z0 + PAS / 2; z < z1; z += PAS) {
            if (pointInPolygon({ x, z }, a.pts) && pointInPolygon({ x, z }, b.pts)) n++;
          }
        }
        const commun = n * PAS * PAS;
        if (commun < 0.25) continue;
        issues.push({
          kind: 'superposition',
          severity: 'alerte',
          roomId: b.id,
          message: `${nameOf(rooms, a.id)} et ${nameOf(rooms, b.id)} se superposent sur ${commun
            .toFixed(1)
            .replace('.', ',')} m²`,
          hint: 'Ces m² comptent deux fois : déplacez une des pièces, ou retirez celle qui est en trop.',
        });
      }
    }
  }

  // --- pièces improbables
  for (const part of parts) {
    if (!part.surface || part.surface.area >= PIECE_MINUSCULE) continue;
    /*
      UNE PIÈCE QU'ON A NOMMÉE N'EST PAS UNE ERREUR — revue « Inès » : son WC
      de 1,26 m² se faisait conseiller « fusionnez-la ou retirez-la ». Un
      WC, une salle d'eau, un placard nommés sont ce qu'ils disent.
    */
    const nom = (rooms.find((r) => r.id === part.roomId)?.name ?? '').trim();
    if (nom && !/^pi[eè]ce( \d+)?$/i.test(nom)) continue;
    issues.push({
      kind: 'pieceMinuscule',
      severity: 'info',
      roomId: part.roomId,
      message: `${nameOf(rooms, part.roomId)} ne fait que ${part.surface.area
        .toFixed(1)
        .replace('.', ',')} m²`,
      hint: 'Un placard compte comme une pièce : fusionnez-la ou retirez-la.',
    });
  }

  /*
    LA CLOISON VUE DE L'AUTRE CÔTÉ — D7. Le refend relevé d'un seul côté se
    dessine et se compte à sa face vue ; de ce côté-ci, son nu est à une
    épaisseur SUPPOSÉE. On le dit, plutôt que d'afficher une fausse
    précision.
  */
  for (const part of parts) {
    // Une épaisseur saisie à la main est mesurée : plus rien à vérifier.
    const caches = cloisonsNonVues(part).filter((w) => w.epaisseur === undefined);
    if (caches.length === 0) continue;
    const e = Math.round(epaisseurDe(caches[0]) * 100);
    issues.push({
      kind: 'coteAVerifier',
      severity: 'info',
      roomId: part.roomId,
      wallId: caches[0].id,
      message: `${nameOf(rooms, part.roomId)} : mesure à vérifier, cloison vue d’un seul côté`,
      hint: `Le scan a vu cette cloison depuis la pièce voisine : son épaisseur (${e} cm) est supposée. Mesurez-la, ou scannez aussi ce côté.`,
    });
  }

  return issues.sort((a, b) =>
    a.severity === b.severity ? 0 : a.severity === 'alerte' ? -1 : 1,
  );
}
