/**
 * QUEL LUMINAIRE, POUR QUEL RÔLE, DANS QUELLE PIÈCE — le goût des propositions.
 *
 * Le catalogue (`luminaires`) dit ce qui existe ; ici on dit ce qu'un
 * éclairagiste prendrait. Une ligne par rôle et par style, le préféré d'abord ;
 * puis LA PIÈCE a son mot : une table ronde veut un luminaire rond, une chambre
 * une lumière voilée, un haut plafond quelque chose qui l'habite. Un modèle
 * retiré du catalogue se saute ; un rôle sans modèle rend une liste vide, et
 * l'idée n'existe pas.
 */
import { modeleDe, type ModeleDeLuminaire, type PointDeLumiere, type StyleDeLuminaire } from './luminaires';

export type RoleDeLuminaire =
  /** La suspension du milieu de la pièce : on passe dessous. */
  | 'centre'
  | 'plafonnier'
  /** Seule au-dessus d'une table. */
  | 'table'
  /** À plusieurs, au-dessus d'une table ou d'un chevet. */
  | 'petite'
  | 'barre'
  | 'spot'
  | 'spotMur'
  | 'rail'
  | 'corniche'
  /** Un trait de lumière au plafond. */
  | 'trait'
  | 'applique'
  | 'chevet'
  | 'miroir'
  | 'reglette';

/** Ce que la pièce dit du choix. */
export interface Gouts {
  humide?: boolean;
  hauteur?: number;
  aire?: number;
  /** Au-dessus d'un plateau rond, ou au milieu d'une pièce ronde. */
  rond?: boolean;
  /** On s'y repose : la lampe ne doit pas éblouir. */
  repos?: boolean;
  enfant?: boolean;
  /** Une pièce où l'on ne fait que passer ou ranger. */
  service?: boolean;
}

type Choix = [id: string, finition?: string];
type Gout = Record<StyleDeLuminaire, Choix[]>;
const partout = (...c: Choix[]): Gout => ({ epure: c, chaleureux: c, industriel: c, naturel: c, chic: c });

const GOUTS: Record<RoleDeLuminaire, Gout> = {
  centre: {
    epure: [['globe-opalin', 'noir'], ['disque-suspendu', 'blanc'], ['papier', 'blanc'], ['dome', 'blanc'], ['anneau', 'blanc']],
    chaleureux: [['abat-jour', 'lin'], ['tressee', 'naturel'], ['trois-globes', 'laiton'], ['lamelles', 'chene']],
    industriel: [['dome', 'noir'], ['cloche', 'noir'], ['disque-suspendu', 'noir']],
    naturel: [['tressee', 'naturel'], ['papier', 'blanc'], ['lamelles', 'chene']],
    chic: [['anneau', 'laiton'], ['trois-globes', 'laiton'], ['abat-jour', 'noir'], ['globe-opalin', 'laiton']],
  },
  plafonnier: {
    epure: [['plafonnier-disque', 'blanc'], ['plafonnier-carre', 'blanc'], ['plafonnier-dome', 'blanc']],
    chaleureux: [['plafonnier-tissu', 'lin'], ['plafonnier-dome', 'blanc'], ['plafonnier-globe', 'laiton']],
    industriel: [['plafonnier-carre', 'noir'], ['plafonnier-disque', 'noir']],
    naturel: [['plafonnier-tissu', 'lin'], ['plafonnier-dome', 'blanc']],
    chic: [['plafonnier-disque', 'laiton'], ['plafonnier-globe', 'laiton'], ['plafonnier-dome', 'laiton']],
  },
  table: {
    epure: [['dome', 'blanc'], ['disque-suspendu', 'blanc'], ['globe-opalin', 'noir']],
    chaleureux: [['abat-jour', 'lin'], ['tressee', 'naturel'], ['dome', 'terre'], ['lamelles', 'chene']],
    industriel: [['dome', 'noir'], ['cloche', 'noir']],
    naturel: [['tressee', 'naturel'], ['lamelles', 'chene'], ['papier', 'blanc']],
    chic: [['anneau', 'laiton'], ['trois-globes', 'laiton'], ['globe-opalin', 'laiton']],
  },
  petite: {
    epure: [['cylindre', 'blanc'], ['globe-opalin', 'blanc'], ['cylindre', 'noir']],
    chaleureux: [['cone-ceramique', 'terre'], ['cloche', 'blanc']],
    industriel: [['cloche', 'noir'], ['verre-souffle', 'fume'], ['cylindre', 'noir']],
    naturel: [['cone-ceramique', 'sable'], ['cone-ceramique', 'blanc']],
    chic: [['verre-souffle', 'fume'], ['globe-opalin', 'laiton'], ['cylindre', 'laiton']],
  },
  barre: {
    epure: [['barre', 'noir'], ['barre', 'blanc']],
    chaleureux: [['trois-alignes', 'sauge'], ['barre', 'chene']],
    industriel: [['trois-alignes', 'noir'], ['barre', 'noir']],
    naturel: [['barre', 'chene']],
    chic: [['barre', 'laiton']],
  },
  spot: {
    epure: [['spot-rond', 'blanc'], ['spot-carre', 'blanc'], ['spot-saillie', 'blanc']],
    chaleureux: [['spot-rond', 'blanc']],
    industriel: [['spot-saillie', 'noir'], ['spot-rond', 'noir']],
    naturel: [['spot-rond', 'blanc']],
    chic: [['spot-rond', 'laiton'], ['spot-carre', 'blanc'], ['spot-saillie', 'laiton']],
  },
  // Un mur s'éclaire de biais : le spot se tourne.
  spotMur: {
    epure: [['spot-orientable', 'blanc'], ['spot-rond', 'blanc']],
    chaleureux: [['spot-orientable', 'blanc'], ['spot-rond', 'blanc']],
    industriel: [['spot-orientable', 'noir'], ['spot-rond', 'noir']],
    naturel: [['spot-orientable', 'blanc'], ['spot-rond', 'blanc']],
    chic: [['spot-orientable', 'blanc'], ['spot-rond', 'blanc']],
  },
  rail: { ...partout(['rail', 'noir']), epure: [['rail', 'blanc'], ['rail', 'noir']] },
  corniche: partout(['ruban-corniche', 'blanc'], ['ruban-profile', 'blanc']),
  trait: { ...partout(['ruban-encastre', 'blanc'], ['ruban-profile', 'blanc']), industriel: [['ruban-profile', 'noir'], ['ruban-encastre', 'noir']] },
  applique: {
    epure: [['applique-haut-bas', 'blanc'], ['applique-disque', 'blanc']],
    chaleureux: [['applique-abat-jour', 'lin'], ['applique-globe', 'laiton']],
    industriel: [['applique-haut-bas', 'noir'], ['applique-globe', 'noir']],
    naturel: [['applique-disque', 'chene'], ['applique-haut-bas', 'blanc']],
    chic: [['applique-globe', 'laiton'], ['applique-haut-bas', 'laiton']],
  },
  chevet: {
    epure: [['liseuse', 'blanc'], ['applique-disque', 'blanc']],
    chaleureux: [['applique-abat-jour', 'lin'], ['liseuse', 'laiton']],
    industriel: [['liseuse', 'noir']],
    naturel: [['applique-disque', 'chene'], ['applique-abat-jour', 'lin']],
    chic: [['applique-globe', 'laiton'], ['liseuse', 'laiton']],
  },
  miroir: {
    epure: [['applique-globe', 'blanc'], ['applique-disque', 'blanc']],
    chaleureux: [['applique-globe', 'laiton']],
    industriel: [['applique-globe', 'noir']],
    naturel: [['applique-globe', 'blanc'], ['applique-disque', 'chene']],
    chic: [['applique-globe', 'laiton'], ['applique-disque', 'laiton']],
  },
  reglette: { ...partout(['barre-de-miroir', 'acier']), industriel: [['barre-de-miroir', 'noir']], naturel: [['barre-de-miroir', 'blanc']] },
};

const POINT: Record<RoleDeLuminaire, PointDeLumiere> = {
  centre: 'dcl', plafonnier: 'dcl', table: 'dcl', petite: 'dcl', barre: 'dcl', rail: 'dcl',
  spot: 'spot', spotMur: 'spot', corniche: 'led', trait: 'led',
  applique: 'mural', chevet: 'mural', miroir: 'mural', reglette: 'mural',
};

const RONDS = /^(globe-opalin|tressee|papier|abat-jour|trois-globes|anneau|dome|disque-suspendu|plafonnier-(disque|dome|tissu|globe))$/;
/** Ce que la pièce ajoute au rang du style : plus c'est haut, plus il recule. */
function convient(role: RoleDeLuminaire, m: ModeleDeLuminaire, g: Gouts): number {
  let v = 0;
  // On s'y repose : une ampoule qu'on voit, un métal ouvert vers le bas éblouissent.
  if (g.repos && role === 'centre' && m.forme === 'bas' && m.faisceau < 120) v += 2;
  if (g.enfant && (role === 'centre' || role === 'plafonnier')) v += /papier|globe|dome|tissu/.test(m.id) ? -2 : 0;
  if (g.enfant && /verre|globes|liseuse/.test(m.id)) v += 1.5;
  if (g.rond !== undefined && (role === 'table' || role === 'centre')) v += g.rond ? (RONDS.test(m.id) ? 0 : 2) : m.id === 'trois-globes' && role === 'table' ? 1 : 0;
  // Un grand volume veut de la présence, une petite pièce non.
  const ample = (g.hauteur ?? 2.5) >= 2.9 && (g.aire ?? 12) >= 16;
  if (role === 'centre') v += ample ? (m.taille.max >= 0.75 || m.id === 'trois-globes' ? -1.2 : 0) : /trois-globes|anneau/.test(m.id) && (g.aire ?? 12) < 13 ? 1.5 : 0;
  if (role === 'plafonnier' && (g.aire ?? 12) < 4) v += m.id === 'plafonnier-globe' ? -1 : m.taille.min > 0.25 ? 2 : 0;
  if (role === 'plafonnier' && g.service) v += m.id === 'plafonnier-tissu' ? 2.5 : 0;
  return v;
}

/** Les modèles de ce rôle, le préféré d'abord. */
export function modelesDuRole(role: RoleDeLuminaire, style: StyleDeLuminaire, g: Gouts = {}): { modele: ModeleDeLuminaire; finition?: string }[] {
  return GOUTS[role][style]
    .flatMap(([id, finition], i) => {
      const modele = modeleDe(id);
      if (!modele || !modele.points.includes(POINT[role]) || (g.humide && !modele.humide)) return [];
      return [{ rang: i + convient(role, modele, g), modele, ...(finition && modele.finitions.some((f) => f.id === finition) ? { finition } : {}) }];
    })
    .sort((a, b) => a.rang - b.rang)
    .map(({ rang: _rang, ...x }) => x);
}
