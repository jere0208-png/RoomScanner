/**
 * LES SCÈNES DES PLANCHES : un article du catalogue dans une petite pièce, ou un logement tout prêt,
 * en nombres, tels que « Visiter » et la maquette les envoient (voir `Exploration`, `Iso3DView`).
 */
import { appartementExemple, baie, couperLesMurs, meuble, mur, porteur, assembler, type PlanPret } from '../../src/data/exemple';
import { logementPret, type CleDeLogement } from '../../src/data/logements';
import { groupesDesAppareils, habillerLesTableaux } from '../../src/geometry/appareils3d';
import { mixHex } from '../../src/geometry/appearance';
import { CATALOG_ITEMS, catalogItem } from '../../src/geometry/catalogue';
import { RAIL_VIDE } from '../../src/geometry/existant';
import { affinerSousLesLampes } from '../../src/geometry/flaques';
import { baiesDuJour } from '../../src/geometry/jourvisite';
import { foyersDeLaScene, foyersEnNombres } from '../../src/geometry/lumieres';
import { maillageDeLaMaquette } from '../../src/geometry/maquette3d';
import { maillageDesMeubles, modeleDe } from '../../src/geometry/modeles3d';
import { buildScene } from '../../src/geometry/scene3d';
import { maillageDeLaVisite } from '../../src/geometry/visite3d';
import { MAQUETTE, matieresDesSols, plinthesDesPieces } from '../../src/ui/maquette';

const FOND = mixHex('#8CC4F0', '#FFFFFF', 0.55);
const options = (p: PlanPret, mur: string) => ({
  palette: { ...MAQUETTE, wallInside: mur, door: '#E0A040', window: '#8CC4F0', passage: '#4A7BD0' },
  colorOpenings: false, showSurfaces: true, showTextures: true, floors: {}, rooms: p.rooms, fixtures: p.fixtures, ceiling: p.ceiling,
  matieres: matieresDesSols(p.rooms as never), plinthes: plinthesDesPieces(p.rooms as never), peintures: {}, sols: {}, accents: {},
});

export function visite(p: PlanPret) {
  const { faces, meubles, appareils, ouvrages } = buildScene(p.walls, p.openings, p.objects, { ...options(p, '#F6F1E8'), plafonds: true } as never);
  const foyers = foyersDeLaScene(appareils ?? []);
  const m = maillageDeLaVisite(faces, { sansMeubles: true });
  return { maillage: m.maillage, aretes: m.aretes, sols: m.sols, baies: baiesDuJour(p.walls, p.openings, p.rooms as never), foyers: foyersEnNombres(foyers), jardin: false, fond: FOND,
    meubles: affinerSousLesLampes(maillageDesMeubles(meubles ?? [], [...groupesDesAppareils(habillerLesTableaux(appareils ?? [], RAIL_VIDE), true), ...(ouvrages ?? [])], true), foyers) };
}
export function maquette(p: PlanPret) {
  const { faces, meubles, appareils, ouvrages } = buildScene(p.walls, p.openings, p.objects, options(p, '#FFFCF6') as never);
  const m = maillageDeLaMaquette(faces, { sansMeubles: true });
  return { maillage: m.maillage, orientes: m.orientes, ecorche: m.ecorche, legers: m.legers, aretes: m.aretes, sols: m.sols, fond: '#FFFFFF',
    meubles: maillageDesMeubles(meubles ?? [], [...groupesDesAppareils(habillerLesTableaux(appareils ?? [], RAIL_VIDE), true), ...(ouvrages ?? [])], false) };
}
export const logement = (cle: string): PlanPret => (cle === 'exemple' ? appartementExemple() : logementPret(cle as CleDeLogement));
export const articles = () => CATALOG_ITEMS.map((i) => ({ cle: i.key, nom: i.label, categorie: i.category, w: i.w, d: i.d, h: i.h, base: i.base ?? 0 }));

/** L'article au milieu d'un mur de 5 m (ou de quoi le loger), la fenêtre à sa gauche. `carrele` : une pièce d'eau. */
export function articleSeul(cle: string) {
  const i = catalogItem(cle)!;
  const L = Math.max(4.4, i.w + 2.6), P = Math.max(4, i.d + 2.6), n = 0.07;
  const eau = /sink|bathtub|toilet|washer|dryer|stove|oven|refrigerator|dishwasher/.test(i.category) || /cuisine|meubleBas|meubleHaut|ilot|hotte|Sdb|Wc/i.test(cle);
  const seul = /^(table|tapis|piscine|spa|voiture|parasol)$/.test(i.category) && !/bureau|console|coiffeuse|secretaire/i.test(cle);
  const o = meuble(cle, L / 2, seul ? P / 2 - 0.3 : n + i.d / 2 + 0.002, 2);
  const p = assembler({
    walls: couperLesMurs([porteur(mur('n', 0, 0, L, 0)), porteur(mur('e', L, 0, L, P)), porteur(mur('s', L, P, 0, P)), porteur(mur('o', 0, P, 0, 0))]),
    openings: [baie('f', 'window', 0, 0.5, 0, 2.1, 1.35, 0.9), baie('p', 'door', L, P - 1.2, L, P - 0.37, 2.04)],
    portes: { p: { dans: 'P', pivot: 'a' } }, pieces: [{ nom: eau ? 'Cuisine' : 'Séjour', kind: (eau ? 'kitchen' : 'living') as never, ici: { x: L / 2, z: P / 2 } }], objects: [o],
  });
  const m = modeleDe({ id: o.id, category: i.category, modele: cle, width: i.w, depth: i.d, height: i.h, cx: 0, cz: 0, yaw: 0, yb: 0 } as never);
  const t = o.transform;
  return { scene: visite({ ...p, fixtures: [], ceiling: [] } as PlanPret), triangles: m.triangles, lots: m.groupes.length, centre: [t[12], (i.base ?? 0) + i.h / 2, t[14]], taille: [i.w, i.h, i.d], piece: [L, P] };
}
