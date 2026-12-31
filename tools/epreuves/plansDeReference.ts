import type { ObjectData } from 'react-native-room-scan';
import { CATALOGUE, catalogTransform } from '../../src/geometry/catalogue';
import { pointInPolygon } from '../../src/geometry/appearance';
import { detectRooms, mergeColinear, niveauDe, roomParts, splitAtJunctions, weldCorners, type WallSeg } from '../../src/geometry/floorplan';

/**
 * QUATRE LOGEMENTS COMME ON EN RELÈVE — un studio, un T3, une maison à étage
 * et trente pièces —, meublés : le plan 2D se juge sur eux, et pas seulement
 * sur l'exemple, qu'on a sous les yeux depuis le début et où tout tient.
 */
export type NomDePlan = 'studio' | 't3' | 'maison' | 'trente';
type Trait = [ax: number, az: number, bx: number, bz: number];
type Baie = [genre: 'door' | 'window', ...Trait, dans?: string];
type Meuble = [cle: string, x: number, z: number, quarts?: number];
interface Niveau {
  murs: Trait[];
  cloisons: Trait[];
  pieces: [nom: string, x: number, z: number][];
  baies: Baie[];
  meubles: Meuble[];
}

const STUDIO: Niveau = {
  murs: [[0, 0, 6.2, 0], [6.2, 0, 6.2, 4.4], [6.2, 4.4, 0, 4.4], [0, 4.4, 0, 0]],
  cloisons: [[4.1, 2.4, 4.1, 4.4], [4.1, 2.4, 6.2, 2.4], [0, 3.4, 1.1, 3.4], [1.1, 3.4, 1.1, 4.4]],
  pieces: [['Pièce de vie', 2.5, 1.5], ['Salle d’eau', 5, 3.4], ['Placard', 0.5, 3.9]],
  baies: [
    ['window', 1.2, 0, 3, 0],
    ['window', 6.2, 0.7, 6.2, 1.7],
    ['door', 2.6, 4.4, 3.5, 4.4, 'Pièce de vie'],
    ['door', 4.1, 3.4, 4.1, 4.2, 'Pièce de vie'],
    ['door', 1.1, 3.55, 1.1, 4.25, 'Pièce de vie'],
  ],
  meubles: [
    ['canapeConvertible', 0.5, 1.6, 1], ['tableBasse', 1.9, 1.6, 1], ['tableRonde', 3.4, 2.4],
    ['frigo', 5.85, 0.36, 2], ['meubleBas120', 4.9, 0.32, 2], ['douche', 5.65, 2.95], ['lavabo', 4.75, 2.7, 2], ['wc', 5.7, 4],
  ],
};
const T3: Niveau = {
  murs: [[0, 0, 9.6, 0], [9.6, 0, 9.6, 7.2], [9.6, 7.2, 0, 7.2], [0, 7.2, 0, 0]],
  cloisons: [
    [5, 0, 5, 7.2], [0, 4.2, 5, 4.2], [2, 4.2, 2, 7.2], [3, 4.2, 3, 7.2], [2, 5.7, 3, 5.7], [5, 3.4, 9.6, 3.4], [5, 4.5, 9.6, 4.5],
  ],
  pieces: [
    ['Séjour-cuisine', 2.5, 2], ['Entrée', 1, 5.5], ['Cellier', 2.5, 5], ['WC', 2.5, 6.4], ['Salle de bains', 4, 5.5],
    ['Chambre parentale', 7, 1.7], ['Dégagement', 7, 4], ['Chambre 2', 7, 6],
  ],
  baies: [
    ['window', 0.8, 0, 2.2, 0], ['window', 3, 0, 4.4, 0], ['window', 6.4, 0, 7.8, 0], ['window', 9.6, 5.2, 9.6, 6.4], ['window', 3.6, 7.2, 4.2, 7.2],
    ['door', 0.5, 7.2, 1.4, 7.2, 'Entrée'], ['door', 0.6, 4.2, 1.43, 4.2, 'Séjour-cuisine'], ['door', 2, 6.1, 2, 6.83, 'Entrée'], ['door', 2, 4.6, 2, 5.33, 'Entrée'],
    ['door', 5, 3.55, 5, 4.1, 'Dégagement'], ['door', 5.3, 3.4, 6.13, 3.4, 'Chambre parentale'], ['door', 5.3, 4.5, 6.13, 4.5, 'Chambre 2'], ['door', 3.6, 4.2, 4.33, 4.2, 'Salle de bains'],
  ],
  meubles: [
    ['frigo', 0.4, 0.36, 2], ['meubleBas120', 1.4, 0.32, 2], ['meubleBas120', 2.62, 0.32, 2], ['tableRepas', 1.4, 2.1], ['chaise', 1, 1.4, 2], ['chaise', 1.8, 1.4, 2], ['chaise', 1, 2.8], ['chaise', 1.8, 2.8],
    ['canape3', 4.45, 2, 3], ['tableBasse', 3.3, 2, 1], ['baignoire', 4.05, 6.7], ['lavabo', 4.7, 5.2, 3], ['wc', 2.5, 6.8], ['litCoffre', 8.5, 1.7, 3], ['chevet', 9.4, 0.6, 3], ['chevet', 9.4, 2.8, 3],
    ['armoireCoulissante', 5.4, 1.6, 1], ['lit90', 8.5, 6.65, 3], ['bureauEnfant', 9.2, 5.1, 3], ['armoire2p', 5.4, 6.5, 1],
  ],
};
const REZ: Niveau = {
  murs: [[0, 0, 10, 0], [10, 0, 10, 8], [10, 8, 0, 8], [0, 8, 0, 0]],
  cloisons: [[6, 0, 6, 8], [0, 4.6, 6, 4.6], [6, 3.4, 10, 3.4], [3.4, 4.6, 3.4, 8], [6, 5, 10, 5], [7.2, 3.4, 7.2, 5]],
  pieces: [['Salon', 3, 2.3], ['Cuisine', 8, 1.7], ['Entrée', 4.7, 6.3], ['Bureau', 1.7, 6.3], ['WC', 6.6, 4.2], ['Buanderie', 8.6, 4.2], ['Garage', 8, 6.5]],
  baies: [
    ['window', 1, 0, 2.4, 0], ['window', 3.4, 0, 5, 0], ['window', 7.2, 0, 8.6, 0], ['window', 0, 5.6, 0, 6.8], ['window', 10, 3.8, 10, 4.4],
    ['door', 4.2, 8, 5.1, 8, 'Entrée'], ['door', 4.4, 4.6, 5.23, 4.6, 'Salon'], ['door', 6, 1.4, 6, 2.23, 'Cuisine'], ['door', 3.4, 6.6, 3.4, 7.43, 'Bureau'], ['door', 6.3, 5, 7.03, 5, 'Garage'],
    ['door', 8.4, 3.4, 9.13, 3.4, 'Buanderie'], ['door', 6, 6.2, 6, 7.03, 'Entrée'],
  ],
  meubles: [
    ['canape4', 0.55, 2.2, 1], ['fauteuil', 2.2, 3.6], ['tableBasse', 1.9, 2.2, 1], ['tableExtensible', 4.4, 2, 1], ['frigoUs', 9.5, 0.4, 2], ['meubleBas120', 8.4, 0.32, 2], ['meubleBas120', 7.1, 0.32, 2], ['tableHaute', 8.2, 2],
    ['bureau', 0.35, 6.2, 1], ['biblio', 1.8, 4.85, 2], ['wc', 6.6, 3.8, 2], ['ll', 9.6, 4.6, 3],
  ],
};
const ETAGE: Niveau = {
  murs: REZ.murs,
  cloisons: [[4, 0, 4, 8], [6.2, 0, 6.2, 8], [0, 4, 4, 4], [4, 3, 6.2, 3], [4, 6.8, 6.2, 6.8], [6.2, 4, 10, 4], [6.2, 5.5, 10, 5.5]],
  pieces: [['Chambre parentale', 2, 2], ['Chambre d’Élise', 2, 6], ['Salle de bains', 5.1, 1.5], ['Palier', 5.1, 5], ['WC', 5.1, 7.4], ['Chambre d’amis', 8, 2], ['Dressing', 8, 4.8], ['Chambre 4', 8, 6.8]],
  baies: [
    ['window', 1.2, 0, 2.6, 0], ['window', 4.8, 0, 5.4, 0], ['window', 7.4, 0, 8.8, 0], ['window', 1.2, 8, 2.6, 8], ['window', 7.4, 8, 8.8, 8],
    ['door', 4, 3.1, 4, 3.93, 'Chambre parentale'], ['door', 4, 4.3, 4, 5.13, 'Chambre d’Élise'], ['door', 4.7, 3, 5.43, 3, 'Salle de bains'], ['door', 4.7, 6.8, 5.43, 6.8, 'Palier'],
    ['door', 6.2, 3.1, 6.2, 3.93, 'Chambre d’amis'], ['door', 6.2, 4.4, 6.2, 5.13, 'Dressing'], ['door', 6.2, 5.7, 6.2, 6.53, 'Chambre 4'],
  ],
  meubles: [
    ['lit180', 1.05, 1.9, 1], ['armoireCoulissante', 2.4, 3.65], ['lit90', 1.05, 7.4, 1], ['bureauEnfant', 0.35, 5, 1], ['baignoire', 4.42, 1, 1], ['lavabo', 5.9, 1.6, 3], ['wc', 5.1, 7.6],
    ['lit140', 8.95, 2, 3], ['armoire2p', 6.55, 1, 1], ['lit120', 8.95, 7, 3],
  ],
};
/** Six colonnes sur cinq rangs, une baie au milieu de chaque mur : le plan le plus chargé. */
const TRENTE: Niveau = (() => {
  const [L, P] = [4, 3.2];
  const n: Niveau = { murs: [[0, 0, 24, 0], [24, 0, 24, 16], [24, 16, 0, 16], [0, 16, 0, 0]], cloisons: [], pieces: [], baies: [], meubles: [] };
  // Mur par mur, comme un relevé : deux longs traits qui se croisent ne se coupent pas l'un l'autre.
  for (let r = 1; r < 5; r++) for (let c = 0; c < 6; c++) n.cloisons.push([c * L, r * P, (c + 1) * L, r * P]);
  for (let c = 1; c < 6; c++) for (let r = 0; r < 5; r++) n.cloisons.push([c * L, r * P, c * L, (r + 1) * P]);
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 6; c++) {
      const [x, z, nom] = [c * L, r * P, `Bureau ${r * 6 + c + 1}`];
      n.pieces.push([nom, x + 2, z + 1.6]);
      n.baies.push(r ? ['door', x + 0.4, z, x + 1.23, z, nom] : ['window', x + 1.4, 0, x + 2.6, 0]);
      n.meubles.push(['bureau', x + 3.6, z + 1.6, 3]);
    }
  }
  return n;
})();

const ITEMS = new Map(CATALOGUE.flatMap((f) => f.items).map((i) => [i.key, i]));
function batir(n: Niveau, niveau: number, cle: string) {
  const sol = niveau * 2.7;
  const etage = niveau ? { niveau } : {};
  const mur = ([ax, az, bx, bz]: Trait, i: number, cloison: boolean): WallSeg => ({
    id: `${cle}-${cloison ? 'c' : 'm'}${i}`, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: sol + 1.25,
    ...(cloison ? { deuxFaces: true, nature: 'cloison' as const } : { nature: 'porteur' as const }), ...etage,
  });
  const bruts = splitAtJunctions(weldCorners([...n.murs.map((t, i) => mur(t, i, false)), ...n.cloisons.map((t, i) => mur(t, i, true))]));
  // Recoller les alignés les ferait se croiser de nouveau, sur la trame.
  const walls = cle.startsWith('trente') ? bruts : mergeColinear(bruts);
  // Le placard, sans porte de pièce, est de ceux qu'on déclare.
  const trouvees = detectRooms(walls, 0.5, [], n.pieces.map(([, x, z]) => ({ x, z }))).map((r, i) => ({ id: `${cle}-p${i}`, wallIds: r.wallIds }));
  const parts = roomParts(walls, trouvees);
  const chez = (x: number, z: number) => parts.find((p) => pointInPolygon({ x, z }, p.surface?.pts ?? []))?.roomId;
  const noms = new Map(n.pieces.map(([nom, x, z]) => [chez(x, z), nom]));
  if (noms.size !== n.pieces.length || noms.has(undefined) || trouvees.length !== noms.size) throw new Error(`${cle} : ${trouvees.length} pièces, ${noms.size} noms sur ${n.pieces.length}`);
  const ids = new Map([...noms].map(([id, nom]) => [nom, id]));
  const objects = n.meubles.map(([key, x, z, quarts = 0], i): ObjectData => {
    const item = ITEMS.get(key);
    if (!item) throw new Error(`meuble inconnu : ${key}`);
    const t = catalogTransform(item, x, z, sol);
    const [cos, sin] = [Math.cos((Math.PI / 2) * quarts), Math.sin((Math.PI / 2) * quarts)];
    [t[0], t[2], t[8], t[10]] = [cos, sin, -sin, cos];
    return { id: `${cle}-o${i}`, category: item.category, width: item.w, depth: item.d, height: item.h, transform: t, modele: item.key, roomId: chez(x, z), ...etage } as ObjectData;
  });
  const openings = n.baies.map(([type, ax, az, bx, bz, dans], i): WallSeg => {
    const [h, bas] = type === 'door' ? [2.04, 0] : [1.2, 0.95];
    return { id: `${cle}-b${i}`, type, a: { x: ax, z: az }, b: { x: bx, z: bz }, height: h, yCenter: sol + bas + h / 2, ...(dans ? { roomId: ids.get(dans), pivot: 'a' as const } : {}), ...etage };
  });
  return { walls, openings, objects, rooms: trouvees.map((r) => ({ ...r, name: noms.get(r.id)!, ...etage })) };
}

/** Le plan entier, tel que `useScanStore` le tient ; la maison a deux niveaux. */
export function planDeReference(nom: NomDePlan) {
  const niveaux = { studio: [STUDIO], t3: [T3], maison: [REZ, ETAGE], trente: [TRENTE] }[nom].map((n, i) => batir(n, i, `${nom}${i}`));
  const tout = <K extends keyof (typeof niveaux)[0]>(k: K) => niveaux.flatMap((n) => n[k] as unknown[]) as (typeof niveaux)[0][K];
  return { walls: tout('walls'), openings: tout('openings'), rooms: tout('rooms'), objects: tout('objects'), fixtures: [], ceiling: [], photos: [], notes: [], mesures: [] };
}
export const auNiveau = <T extends { niveau?: number }>(l: T[], n: number) => l.filter((x) => niveauDe(x) === n);
