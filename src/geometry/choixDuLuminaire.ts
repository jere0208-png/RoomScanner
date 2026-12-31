/**
 * QUEL LUMINAIRE, POUR QUEL RÔLE, DANS QUEL STYLE — le goût des propositions.
 *
 * Le catalogue (`luminaires`) dit ce qui existe ; ici on dit ce qu'un
 * éclairagiste prendrait. Une ligne par rôle, le premier modèle qui convient au
 * point, à la pièce humide et au style l'emporte. Un modèle retiré du catalogue
 * se saute ; un rôle sans modèle rend `null`, et la proposition n'existe pas.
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
  | 'applique'
  | 'chevet'
  | 'miroir'
  | 'reglette';

type Choix = [id: string, finition?: string];
type Gout = Record<StyleDeLuminaire, Choix[]>;
const partout = (...c: Choix[]): Gout => ({ epure: c, chaleureux: c, industriel: c, naturel: c, chic: c });

const GOUTS: Record<RoleDeLuminaire, Gout> = {
  centre: {
    epure: [['disque-suspendu', 'blanc'], ['globe-opalin', 'noir']],
    chaleureux: [['abat-jour', 'lin'], ['tressee', 'naturel']],
    industriel: [['dome', 'noir'], ['cloche', 'noir']],
    naturel: [['tressee', 'naturel'], ['lamelles', 'chene'], ['papier', 'blanc']],
    chic: [['anneau', 'laiton'], ['abat-jour', 'blanc']],
  },
  plafonnier: {
    epure: [['plafonnier-disque', 'blanc'], ['plafonnier-dome', 'blanc']],
    chaleureux: [['plafonnier-tissu', 'lin'], ['plafonnier-dome', 'blanc']],
    industriel: [['plafonnier-carre', 'noir']],
    naturel: [['plafonnier-tissu', 'lin'], ['plafonnier-dome', 'blanc']],
    chic: [['plafonnier-disque', 'laiton'], ['plafonnier-dome', 'laiton']],
  },
  table: {
    epure: [['dome', 'blanc'], ['disque-suspendu', 'blanc']],
    chaleureux: [['abat-jour', 'lin'], ['dome', 'terre']],
    industriel: [['dome', 'noir']],
    naturel: [['tressee', 'naturel'], ['lamelles', 'chene']],
    chic: [['anneau', 'laiton'], ['globe-opalin', 'laiton']],
  },
  petite: {
    epure: [['cylindre', 'blanc'], ['globe-opalin', 'blanc']],
    chaleureux: [['cone-ceramique', 'terre'], ['cloche', 'blanc']],
    industriel: [['cloche', 'noir']],
    naturel: [['cone-ceramique', 'sable']],
    chic: [['verre-souffle', 'fume'], ['globe-opalin', 'laiton']],
  },
  barre: {
    epure: [['barre', 'noir']],
    chaleureux: [['trois-alignes', 'sauge'], ['barre', 'chene']],
    industriel: [['trois-alignes', 'noir'], ['barre', 'noir']],
    naturel: [['barre', 'chene']],
    chic: [['barre', 'laiton']],
  },
  spot: {
    epure: [['spot-rond', 'blanc']],
    chaleureux: [['spot-rond', 'blanc']],
    industriel: [['spot-rond', 'noir']],
    naturel: [['spot-rond', 'blanc']],
    chic: [['spot-rond', 'laiton']],
  },
  // Un mur s'éclaire de biais : le spot se tourne.
  spotMur: {
    epure: [['spot-orientable', 'blanc'], ['spot-rond', 'blanc']],
    chaleureux: [['spot-orientable', 'blanc'], ['spot-rond', 'blanc']],
    industriel: [['spot-orientable', 'noir'], ['spot-rond', 'noir']],
    naturel: [['spot-orientable', 'blanc'], ['spot-rond', 'blanc']],
    chic: [['spot-orientable', 'blanc'], ['spot-rond', 'blanc']],
  },
  rail: partout(['rail', 'noir']),
  corniche: partout(['ruban-corniche', 'blanc'], ['ruban-profile', 'blanc']),
  applique: {
    epure: [['applique-haut-bas', 'blanc']],
    chaleureux: [['applique-abat-jour', 'lin'], ['applique-globe', 'laiton']],
    industriel: [['applique-haut-bas', 'noir']],
    naturel: [['applique-disque', 'chene'], ['applique-haut-bas', 'blanc']],
    chic: [['applique-globe', 'laiton']],
  },
  chevet: {
    epure: [['liseuse', 'blanc']],
    chaleureux: [['applique-abat-jour', 'lin']],
    industriel: [['liseuse', 'noir']],
    naturel: [['applique-disque', 'chene']],
    chic: [['applique-globe', 'laiton']],
  },
  miroir: {
    epure: [['applique-globe', 'blanc']],
    chaleureux: [['applique-globe', 'laiton']],
    industriel: [['applique-globe', 'noir']],
    naturel: [['applique-globe', 'blanc']],
    chic: [['applique-globe', 'laiton']],
  },
  reglette: {
    epure: [['barre-de-miroir', 'acier']],
    chaleureux: [['barre-de-miroir', 'acier']],
    industriel: [['barre-de-miroir', 'noir']],
    naturel: [['barre-de-miroir', 'blanc']],
    chic: [['barre-de-miroir', 'acier']],
  },
};

const POINT: Record<RoleDeLuminaire, PointDeLumiere> = {
  centre: 'dcl', plafonnier: 'dcl', table: 'dcl', petite: 'dcl', barre: 'dcl', rail: 'dcl',
  spot: 'spot', spotMur: 'spot', corniche: 'led',
  applique: 'mural', chevet: 'mural', miroir: 'mural', reglette: 'mural',
};

/** Les modèles de ce rôle, le préféré d'abord. `humide` : salle d'eau, dehors. */
export function modelesDuRole(role: RoleDeLuminaire, style: StyleDeLuminaire, humide: boolean): { modele: ModeleDeLuminaire; finition?: string }[] {
  return GOUTS[role][style].flatMap(([id, finition]) => {
    const modele = modeleDe(id);
    if (!modele || !modele.points.includes(POINT[role]) || (humide && !modele.humide)) return [];
    return [{ modele, ...(finition && modele.finitions.some((f) => f.id === finition) ? { finition } : {}) }];
  });
}
