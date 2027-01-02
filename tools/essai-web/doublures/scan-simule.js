/**
 * UN SCAN SIMULÉ : les murs arrivent un à un, puis le relevé complet, au format
 * que rend RoomPlan. Géométries inventées, avec le bruit d'un vrai relevé.
 *   ?scan=t2 (défaut) | studio | l | exemple (l'appartement témoin, plafond mesuré) | trente (trente pièces)
 *        | cuisine (évier, lave-linge et hotte sur un même plan de travail, un meuble haut descendu trop bas)
 *        | bains (salle de bains, WC, salle d'eau : boîtes de nuit, brunes, dos à la pièce, cuve perchée sur son meuble)
 *        | sejour (chambre et séjour : lit en travers, armoire et canapé d'angle lus en deux boîtes, meubles le nez au mur, bruns de nuit)
 *        | cuisines (un L avec îlot, colonne four et frigo intégré ; une ligne avec four sous la plaque et frigo seul)
 *        | bout (deux murs) | ouvert (deux pièces fermées, une qui ne l'est pas) | vide (aucun mur)
 *        | perdus (coupé par un appel : une pièce manque) | partie (un bout manque) | doute (la même pièce revue, peut-être)
 *        | plein (nombres à deux chiffres) | absent | refus | echec
 *   En cours d'essai, `window.essai.prochain = 'studio'` change ce que rendra le scan suivant.
 */
import { appartementExemple } from '../../../src/data/exemple';
const H = 2.5;
const LOGEMENTS = {
  t2: { murs: [[0, 0, 8, 0], [8, 0, 8, 6], [8, 6, 0, 6], [0, 6, 0, 0], [5, 0, 5, 6], [0, 4.2, 5, 4.2], [2.6, 4.2, 2.6, 6], [5, 3.6, 8, 3.6]],
    ouv: [['window', 0, 1.3, 1.3, 1.2], ['window', 0, 6.4, 1.2, 1.2], ['door', 2, 4.0, 0.9, 2.05], ['door', 4, 2.7, 0.83, 2.05], ['door', 4, 4.9, 0.83, 2.05], ['door', 6, 0.6, 0.83, 2.05], ['window', 3, 1.0, 1.0, 1.2]],
    obj: [['sofa', 4.4, 1.6, 2.0, 0.8, 0.9, -Math.PI / 2], ['table', 1.6, 2.4, 1.5, 0.74, 0.85, 0], ['bed', 6.9, 2.2, 1.5, 0.5, 2.0, 0], ['toilet', 7.6, 5.4, 0.4, 0.75, 0.6, 0]] },
  studio: { murs: [[0, 0, 5.2, 0], [5.2, 0, 5.2, 4.1], [5.2, 4.1, 0, 4.1], [0, 4.1, 0, 0], [3.6, 2.2, 3.6, 4.1], [3.6, 2.2, 5.2, 2.2]],
    ouv: [['window', 0, 2.6, 1.8, 2.1], ['door', 2, 3.6, 0.9, 2.05], ['door', 4, 0.7, 0.73, 2.05]],
    obj: [['bed', 1.0, 1.1, 1.4, 0.5, 1.9, 0], ['toilet', 4.9, 3.6, 0.4, 0.75, 0.6, 0]] },
  l: { murs: [[0, 0, 6, 0], [6, 0, 6, 3], [6, 3, 3.5, 3], [3.5, 3, 3.5, 6], [3.5, 6, 0, 6], [0, 6, 0, 0]],
    ouv: [['window', 0, 3, 1.6, 1.2], ['door', 4, 1.7, 0.9, 2.05]], obj: [['sofa', 1.2, 4.4, 2.0, 0.8, 0.9, 0]] },
};
/** Trente pièces de 3 sur 3, en six rangées de cinq : une porte, une fenêtre en façade, un lit. */
LOGEMENTS.trente = (() => {
  const murs = [], ouv = [], obj = []; const C = 6, R = 5, P = 3;
  for (let r = 0; r <= R; r++) for (let c = 0; c < C; c++) { if (r > 0) ouv.push([r === R ? 'window' : 'door', murs.length, 1.5, r === R ? 1.2 : 0.83, r === R ? 1.2 : 2.05]); murs.push([c * P, r * P, (c + 1) * P, r * P]); }
  for (let c = 0; c <= C; c++) for (let r = 0; r < R; r++) murs.push([c * P, r * P, c * P, (r + 1) * P]);
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) obj.push(['bed', c * P + 0.9, r * P + 1.1, 1.4, 0.5, 1.9, 0]);
  return { murs, ouv, obj };
})();
LOGEMENTS.bout = { murs: [[0, 0, 1.12, 0], [0, 1.08, 0, 0]], ouv: [], obj: [['storage', 0.24, 0.32, 0.35, 1.8, 0.5, 0]] };
LOGEMENTS.ouvert = { murs: [[0, 0, 4, 0], [4, 0, 4, 3.4], [4, 3.4, 0, 3.4], [0, 3.4, 0, 0], [4, 0, 7.2, 0], [7.2, 0, 7.2, 3.4], [7.2, 3.4, 4, 3.4], [0, 3.4, 0, 7], [0, 7, 4.4, 7]],
  ouv: [['door', 1, 2.6, 0.83, 2.05], ['window', 0, 2, 1.3, 1.2], ['door', 2, 1, 0.83, 2.05]], obj: [['sofa', 0.6, 5.4, 2.0, 0.8, 0.9, Math.PI / 2], ['bed', 5.9, 1.2, 1.5, 0.5, 2.0, 0]] };
// Les boîtes de RoomPlan s'y emboîtent comme dans un vrai relevé. En huitième, la hauteur du dessous ; en neuvième, ce que le natif en dit.
LOGEMENTS.cuisine = { murs: [[0, -3, 0, 0], [0, 0, 1.2, 0], [1.2, 0, 1.2, -0.62], [1.2, -0.62, 3.6, -0.62], [3.6, -0.62, 3.6, -3], [3.6, -3, 0, -3]].map(([a, b, c, d]) => [a, b + 3, c, d + 3]),
  ouv: [['door', 5, 2.6, 0.83, 2.05]], obj: [['storage', 0.66, 2.69, 1.05, 0.97, 0.62, 0, 0, { hotte: { u0: -0.66, u1: -0.06 } }], ['sink', 0.9, 2.78, 0.44, 0.25, 0.43, 0, 0.72], ['washerDryer', 0.3, 2.69, 0.6, 0.98, 0.62, Math.PI],
    ['storage', 0.6, 2.81, 1.19, 0.52, 0.38, 0, 1.7], ['storage', 1.95, 2.08, 1.4, 0.97, 0.6, 0], ['storage', 1.95, 2.17, 1.4, 1.21, 0.4, 0, 1.04], ['refrigerator', 3.25, 2.05, 0.65, 1.9, 0.65, 0]] };
LOGEMENTS.perdus = { murs: [[0, 0, 5, 0], [5, 0, 5, 4.2], [5, 4.2, 0, 4.2], [0, 4.2, 0, 0]], ouv: [['window', 0, 1.3, 1.3, 1.2], ['door', 1, 2.7, 0.83, 2.05], ['door', 3, 1.2, 0.9, 2.05]], obj: [['sofa', 2.2, 3.6, 2.0, 0.8, 0.9, Math.PI], ['table', 1.6, 1.6, 1.5, 0.74, 0.85, 0]] };
LOGEMENTS.partie = LOGEMENTS.doute = LOGEMENTS.perdus;
const MANQUE = { perdus: 'piece', partie: 'partie', doute: 'peutEtre' };
// De nuit, tout se lit brun ; RoomPlan ne sait ni où est le dos d'une baignoire, ni que la vasque et son meuble ne font qu'un.
const BRUN = { color: '#7A6B58' }, BOIS_LU = { color: '#6B5744' };
LOGEMENTS.bains = { murs: [[0, 0, 2.8, 0], [2.8, 0, 2.8, 2.4], [2.8, 2.4, 0, 2.4], [0, 2.4, 0, 0], [2.8, 0, 3.8, 0], [3.8, 0, 3.8, 2.4], [3.8, 2.4, 2.8, 2.4], [3.8, 0, 6.4, 0], [6.4, 0, 6.4, 2.4], [6.4, 2.4, 3.8, 2.4]],
  ouv: [['door', 3, 0.6, 0.73, 2.04], ['door', 6, 0.5, 0.73, 2.04], ['door', 9, 2.1, 0.73, 2.04], ['window', 3, 1.6, 0.8, 0.9], ['window', 4, 0.5, 0.4, 0.6], ['window', 8, 0.9, 0.8, 0.9]], couleur: '#9A8E7C',
  obj: [['bathtub', 1.93, 0.37, 1.68, 0.56, 0.72, Math.PI, 0, BRUN], ['storage', 0.62, 2.15, 0.79, 0.84, 0.47, Math.PI, 0, BOIS_LU], ['sink', 0.64, 2.14, 0.5, 0.19, 0.4, Math.PI, 0.7, BRUN], ['toilet', 2.5, 1.5, 0.37, 0.42, 0.55, Math.PI / 2, 0, BRUN],
    ['toilet', 3.3, 0.36, 0.37, 0.78, 0.67, 0, 0, BRUN], ['sink', 3.66, 1.35, 0.4, 0.16, 0.24, Math.PI / 2, 0.72, BRUN],
    ['bathtub', 4.17, 1.53, 0.72, 0.57, 1.69, 0, 0, BRUN], ['sink', 5.3, 0.24, 0.62, 0.86, 0.46, Math.PI, 0, BRUN], ['toilet', 6.05, 1.5, 0.38, 0.8, 0.66, -Math.PI / 2, 0, BRUN], ['washerDryer', 6.08, 0.33, 0.6, 0.85, 0.6, Math.PI, 0, BRUN]] };
// La chambre et le séjour. Le lit se lit en travers et sans tête ; l'armoire et le canapé d'angle, en deux boîtes ; la commode a les cotes d'un meuble de cuisine.
const nuit = (color, dessus, cotes, ...attributes) => ({ color, dessus, cotes, ...(attributes.length ? { attributes } : {}) }), PLACARD = 'StorageType:cabinet';
LOGEMENTS.sejour = { murs: [[0, 0, 4, 0], [4, 0, 4, 4.2], [4, 4.2, 0, 4.2], [0, 4.2, 0, 0], [4, 0, 9.4, 0], [9.4, 0, 9.4, 4.2], [9.4, 4.2, 4, 4.2]],
  ouv: [['door', 1, 3.2, 0.83, 2.04], ['window', 2, 0.9, 1.2, 1.2], ['window', 6, 2.9, 1.8, 2.15], ['door', 6, 4.7, 0.9, 2.05]], couleur: '#9A8E7C',
  obj: [['bed', 1.05, 2.1, 2.05, 0.56, 1.62, 0, 0, nuit('#6B5A49', '#8A7A68', '#4A3A2D')], ['storage', 0.24, 1.02, 0.46, 0.5, 0.4, -Math.PI / 2, 0, nuit('#5A4636', '#6E5842', '#4A382A', PLACARD)], ['storage', 0.25, 3.16, 0.41, 0.55, 0.42, -Math.PI / 2, 0.05, nuit('#5A4636', '#6E5842', '#4A382A', PLACARD)],
    ['storage', 2.42, 0.32, 0.96, 2.14, 0.6, 0, 0, nuit('#8C7E6B', '#5A4E40', '#7C6E5C', PLACARD)], ['storage', 3.35, 0.29, 0.88, 1.93, 0.53, 0, -0.03, nuit('#877965', '#5A4E40', '#7C6E5C', PLACARD)], ['storage', 1.35, 3.92, 0.82, 0.84, 0.5, Math.PI, 0, nuit('#8C7E6B', '#7A6B58', '#7C6E5C', PLACARD)],
    ['table', 3.68, 1.6, 1.16, 0.73, 0.58, Math.PI / 2, 0, nuit('#6A5038', '#7A5E42', '#3A2C22', 'TableShapeType:rectangular')], ['chair', 3.16, 1.62, 0.56, 0.92, 0.58, Math.PI / 2, 0, nuit('#2C2A2A', '#2C2A2A', '#242222', 'ChairType:swivel')],
    ['storage', 6.6, 0.25, 1.62, 0.47, 0.42, 0, 0, nuit('#4B3D3A', '#573C26', '#3E3230', PLACARD)], ['television', 6.58, 0.24, 1.24, 0.75, 0.22, 0, 0.43, nuit('#3A4350', '#22201F', '#22201F')],
    ['sofa', 6.5, 3.15, 2.45, 0.85, 0.95, Math.PI, 0, nuit('#5C5248', '#6A5F54', '#453C34', 'SofaType:lShaped')], ['sofa', 7.28, 2.3, 0.9, 0.62, 0.82, Math.PI, 0, nuit('#4F463D', '#6A5F54', '#453C34', 'SofaType:lShapedExtension')],
    ['table', 6.2, 1.85, 1.1, 0.41, 0.6, 0.03, 0, nuit('#573C26', '#5E422A', '#1E1316', 'TableShapeType:rectangular', 'TableType:coffee')], ['chair', 4.75, 1.9, 0.78, 0.83, 0.8, Math.PI / 2, 0, nuit('#6B5744', '#6B5744', '#54432F')],
    ['storage', 9.2, 1.0, 1.24, 1.92, 0.34, Math.PI / 2, 0.04, nuit('#6B5744', '#6B5744', '#54432F', 'StorageType:shelf')], ['storage', 9.13, 2.1, 0.71, 1.49, 0.51, Math.PI / 2, 0, nuit('#504334', '#504334', '#504334', 'StorageType:shelf')], ['storage', 9.14, 3.3, 1.45, 0.82, 0.46, Math.PI / 2, -0.03, nuit('#776C5E', '#7D736A', '#6B5F50', PLACARD)]] };
// Deux cuisines. À gauche, un L avec îlot : colonne four, frigo intégré, lave-vaisselle entre deux meubles bas, angle pris par les deux boîtes ; à droite, une ligne simple, four sous la plaque et frigo seul.
LOGEMENTS.cuisines = { murs: [[0, 0, 4.8, 0], [4.8, 0, 4.8, 4.2], [4.8, 4.2, 0, 4.2], [0, 4.2, 0, 0], [4.8, 0, 8.2, 0], [8.2, 0, 8.2, 4.2], [8.2, 4.2, 4.8, 4.2]],
  ouv: [['window', 0, 2.55, 1.0, 1.05], ['door', 2, 3.9, 0.83, 2.04], ['window', 2, 1.2, 1.4, 1.2], ['door', 6, 2.6, 0.83, 2.04], ['window', 5, 2.6, 1.2, 1.2]], couleur: '#9A8E7C',
  obj: [['storage', 0.32, 0.31, 0.61, 2.12, 0.6, 0, 0, nuit('#8C7E6B', '#5A4E40', '#7C6E5C', PLACARD)], ['oven', 0.33, 0.33, 0.56, 0.58, 0.56, 0, 0.82, nuit('#2A2624', '#2A2624', '#2A2624')], ['refrigerator', 0.94, 0.3, 0.62, 2.08, 0.61, Math.PI, 0, nuit('#8A7C69', '#5A4E40', '#7C6E5C')],
    ['storage', 1.68, 0.31, 0.83, 0.9, 0.61, 0, 0, nuit('#857763', '#4A4038', '#7C6E5C', PLACARD)], ['dishwasher', 2.4, 0.32, 0.6, 0.84, 0.58, Math.PI, 0, nuit('#7A6B58', '#4A4038', '#6B5E50')], ['storage', 3.74, 0.3, 2.06, 0.92, 0.6, 0, -0.02, nuit('#8C7E6B', '#4A4038', '#7C6E5C', PLACARD)], ['sink', 3.15, 0.3, 0.76, 0.2, 0.44, 0, 0.71, nuit('#6E6A66', '#6E6A66', '#6E6A66')],
    ['storage', 4.48, 1.62, 2.02, 0.89, 0.62, Math.PI / 2, 0, { ...nuit('#877965', '#4A4038', '#7C6E5C', PLACARD), hotte: { u0: -0.2, u1: 0.4 } }], ['stove', 4.5, 1.72, 0.58, 0.06, 0.5, Math.PI / 2, 0.85, nuit('#1E1C1C', '#1E1C1C', '#1E1C1C')],
    ['storage', 1.68, 0.18, 0.82, 0.73, 0.35, 0, 1.42, nuit('#8C7E6B', '#5A4E40', '#7C6E5C', PLACARD)], ['storage', 3.95, 0.19, 1.62, 0.7, 0.37, 0, 1.39, nuit('#877965', '#5A4E40', '#7C6E5C', PLACARD)], ['storage', 4.62, 1.0, 0.85, 0.75, 0.34, Math.PI / 2, 1.4, nuit('#8C7E6B', '#5A4E40', '#7C6E5C', PLACARD)], ['storage', 4.63, 2.35, 0.6, 0.71, 0.33, Math.PI / 2, 1.43, nuit('#8C7E6B', '#5A4E40', '#7C6E5C', PLACARD)],
    ['storage', 2.35, 2.35, 1.72, 0.91, 0.88, 0, 0, nuit('#8C7E6B', '#4A4038', '#7C6E5C', PLACARD)], ['chair', 1.95, 3.0, 0.42, 0.98, 0.42, 0, 0, nuit('#4A3A2D', '#4A3A2D', '#3A2C22', 'ChairType:stool')], ['chair', 2.7, 3.02, 0.41, 0.97, 0.43, 0, 0, nuit('#4A3A2D', '#4A3A2D', '#3A2C22', 'ChairType:stool')],
    ['refrigerator', 5.14, 0.36, 0.6, 1.78, 0.66, 0, 0, nuit('#8E8578', '#6A6258', '#7E766A')], ['storage', 6.55, 0.31, 2.16, 0.91, 0.62, 0, 0, nuit('#6B5744', '#4A4038', '#5A4838', PLACARD)], ['stove', 6.3, 0.32, 0.6, 0.9, 0.6, 0, 0, nuit('#2E2A28', '#1E1C1C', '#2E2A28')], ['sink', 7.15, 0.31, 0.5, 0.18, 0.42, 0, 0.73, nuit('#6E6A66', '#6E6A66', '#6E6A66')], ['storage', 6.6, 0.18, 2.1, 1.12, 0.36, 0, 1.0, nuit('#6B5744', '#4A4038', '#5A4838', PLACARD)]] };
// L'entrée et la buanderie : placard sans porte vue, meuble à chaussures étroit, banc lu en table, lave-linge et sèche-linge l'un sur l'autre, chauffe-eau lu en rangement suspendu.
LOGEMENTS.entree = { murs: [[0, 0, 3.4, 0], [3.4, 0, 3.4, 2.2], [3.4, 2.2, 0, 2.2], [0, 2.2, 0, 0], [3.4, 0, 6, 0], [6, 0, 6, 2.2], [6, 2.2, 3.4, 2.2]],
  ouv: [['door', 3, 1.1, 0.9, 2.05], ['door', 1, 1.2, 0.73, 2.04], ['window', 4, 1.9, 0.6, 0.6]], couleur: '#9A8E7C',
  obj: [['storage', 2.4, 0.32, 1.3, 2.2, 0.62, 0, 0, nuit('#8C7E6B', '#5A4E40', '#7C6E5C', PLACARD)], ['storage', 1.2, 0.12, 0.72, 1.16, 0.22, 0, 0, nuit('#857763', '#7A6B58', '#6B5E50', PLACARD)], ['storage', 1.6, 2.0, 1.05, 0.81, 0.34, Math.PI, 0, nuit('#6B5744', '#6E5842', '#54432F', PLACARD)],
    ['washerDryer', 3.78, 0.33, 0.6, 1.72, 0.61, 0, 0, nuit('#7A6B58', '#6B5E50', '#6B5E50')], ['storage', 4.9, 0.3, 1.5, 0.88, 0.58, 0, 0, nuit('#857763', '#4A4038', '#7C6E5C', PLACARD)], ['sink', 5.3, 0.3, 0.5, 0.24, 0.42, 0, 0.66, nuit('#6E6A66', '#6E6A66', '#6E6A66')],
    ['storage', 5.68, 1.5, 0.55, 1.5, 0.55, Math.PI / 2, 0.75, nuit('#8C8478', '#8C8478', '#8C8478')], ['washerDryer', 4.0, 1.85, 0.6, 0.86, 0.6, Math.PI, 0, nuit('#7A6B58', '#6B5E50', '#6B5E50')]] };
LOGEMENTS.vide = { murs: [], ouv: [], obj: [] };
/**
 * LES IDENTIFIANTS DU NATIF — des UUID en capitales, comme `identifier.uuidString`. C'est à eux que l'app
 * reconnaît ce que le scan a vu (`duReleve`) : « obj-0 » passait pour un meuble posé à la main.
 */
const uuid = (genre, i) => `${{ mur: 'A0', ouv: 'B0', obj: 'C0' }[genre]}000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
let graine = 7;
const alea = () => ((graine = (graine * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
const mat = (ang, x, y, z) => { const c = Math.cos(ang), s = Math.sin(ang); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, y, z, 1]; };
/** L'appartement témoin tel que RoomPlan l'aurait rendu. Le maillage d'un plafond plat, à 2,50 m, dit sa hauteur. */
function exemple() {
  const ex = appartementExemple();
  const ids = new Map(ex.walls.map((w, i) => [w.id, uuid('mur', i)])); ex.openings.forEach((o, i) => ids.set(o.id, uuid('ouv', i)));
  const surface = (w) => { const a = Math.atan2(w.b.z - w.a.z, w.b.x - w.a.x);
    return { id: ids.get(w.id), type: w.type, length: Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z), height: w.height, parentId: ids.get(w.parentId), confidence: 'high', completedEdges: [], transform: mat(a, (w.a.x + w.b.x) / 2, w.yCenter, (w.a.z + w.b.z) / 2) }; };
  const xs = ex.walls.flatMap((w) => [w.a.x, w.b.x]), zs = ex.walls.flatMap((w) => [w.a.z, w.b.z]), pas = 0.25, minX = Math.min(...xs), minZ = Math.min(...zs);
  const cols = Math.ceil((Math.max(...xs) - minX) / pas), rows = Math.ceil((Math.max(...zs) - minZ) / pas);
  return { surfaces: [...ex.walls, ...ex.openings].map(surface), objects: ex.objects.map((o, i) => ({ ...o, id: uuid('obj', i) })), maillage: { ancres: 12, faces: 24000, volume: { pas, minX, minZ, cols, rows, plafond: Array(cols * rows).fill(250) } } };
}
function releve(nom) {
  if (nom === 'exemple') return exemple();
  const L = LOGEMENTS[nom] || LOGEMENTS.t2; graine = 7;
  const b = () => alea() * 0.008;
  const murs = L.murs.map(([ax, az, bx, bz], i) => {
    const A = { x: ax + b(), z: az + b() }, B = { x: bx + b(), z: bz + b() };
    const l = Math.hypot(B.x - A.x, B.z - A.z), a = Math.atan2(B.z - A.z, B.x - A.x);
    return { id: uuid('mur', i), type: 'wall', length: l, height: H, confidence: 'high', completedEdges: ['top', 'bottom', 'left', 'right'], ...(L.couleur ? { color: L.couleur } : {}),
      transform: mat(a, (A.x + B.x) / 2, H / 2, (A.z + B.z) / 2), ax: A.x, az: A.z, bx: B.x, bz: B.z, _a: a, _A: A };
  });
  const ouv = L.ouv.map(([type, m, t, larg, haut], i) => {
    const w = murs[m], y = type === 'door' ? haut / 2 : haut > 2 ? haut / 2 : 0.95 + haut / 2;
    return { id: uuid('ouv', i), type, length: larg + b(), height: haut, parentId: w.id, confidence: 'high',
      transform: mat(w._a, w._A.x + Math.cos(w._a) * t, y, w._A.z + Math.sin(w._a) * t) };
  });
  const objects = L.obj.map(([category, x, z, width, height, depth, ang, bas = 0, lu = {}], i) => ({ id: uuid('obj', i), category, width, height, depth, confidence: 'high', transform: mat(ang, x, bas + height / 2, z), ...lu }));
  return { surfaces: [...murs, ...ouv].map(({ _a, _A, ...s }) => s), objects };
}
export function scanner(bus, q) {
  let cas = q.get('scan') || 't2'; let n = 0, minuterie = null, pause = false;
  const jouer = () => {
    clearInterval(minuterie); n = 0; cas = window.essai?.prochain || cas; const r = releve(cas); const murs = r.surfaces.filter((s) => s.type === 'wall'), reste = r.surfaces.filter((s) => s.type !== 'wall');
    minuterie = setInterval(() => {
      if (pause) return; n = Math.min(n + 1, murs.length);
      const vus = [...murs.slice(0, n), ...reste.filter((o) => murs.slice(0, n).some((m) => m.id === o.parentId))];
      bus.dire('onInstruction', { instruction: ['normal', 'moveCloseToWall', 'slowDown', 'normal', 'normal'][n % 5] });
      bus.dire('onScanUpdate', { wallCount: n, objectCount: n > 3 ? r.objects.length : 0, doorCount: vus.filter((s) => s.type === 'door').length, windowCount: vus.filter((s) => s.type === 'window').length, surfaces: vus, ...(cas === 'plein' ? { wallCount: 24, doorCount: 14, windowCount: 16, objectCount: 28 } : {}) });
      if (cas === 'echec' && n === 4) { clearInterval(minuterie); bus.dire('onScanError', { message: 'Le suivi a été perdu.' }); }
    }, 700);
  };
  return {
    isSupported: async () => cas !== 'absent',
    cameraStatus: async () => (cas === 'refus' ? 'denied' : 'granted'), requestCamera: async () => cas !== 'refus',
    startRoomScan: async () => { pause = false; jouer(); }, 
    // Comme l'iPhone : il cherche d'abord la pièce d'avant, et le redit tant qu'il cherche.
    startAdditionalScan: async () => {
      pause = false; clearInterval(minuterie); let b = 0;
      minuterie = setInterval(() => { const cherche = ++b < 25; bus.dire('onRaccord', { cherche }); if (!cherche) jouer(); }, 100);
      return true;
    },
    pauseRoomScan() { pause = true; }, resumeRoomScan() { pause = false; }, abandonRoomScan() { clearInterval(minuterie); },
    stopRoomScan: async () => { clearInterval(minuterie); await new Promise((f) => setTimeout(f, 900)); const r = releve(cas); window.essai.livre = window.performance.now();
      return { ...r, modelPath: '', passages: 1, ...(MANQUE[cas] ? { passagesPerdus: 1, manque: MANQUE[cas] } : {}), energie: { secondes: 48, batterie: 0.02, thermique: 'frais' } }; },
    setTorch: async (on) => on,
  };
}
