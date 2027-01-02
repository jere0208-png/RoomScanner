/**
 * LES SCÈNES DES PLANCHES : un article du catalogue dans une petite pièce, ou un logement tout prêt,
 * en nombres, tels que « Visiter » et la maquette les envoient (voir `Exploration`, `Iso3DView`).
 */
import { readFileSync } from 'fs';
import { appartementExemple, baie, couperLesMurs, meuble, mur, porteur, assembler, type PlanPret } from '../../src/data/exemple';
import { logementPret, type CleDeLogement } from '../../src/data/logements';
import { groupesDesAppareils, habillerLesTableaux } from '../../src/geometry/appareils3d';
import { mixHex } from '../../src/geometry/appearance';
import { CATALOG_ITEMS, catalogItem } from '../../src/geometry/catalogue';
import { RAIL_VIDE } from '../../src/geometry/existant';
import { rendreLeMeuble } from '../../src/geometry/vignette3d';
import { affinerSousLesLampes } from '../../src/geometry/flaques';
import { emprisesDesReflets } from '../../src/geometry/reflets';
import { baiesDuJour, baiesEteintes } from '../../src/geometry/jourvisite';
import { foyersDeLaScene, foyersEnNombres } from '../../src/geometry/lumieres';
import { maillageDeLaMaquette } from '../../src/geometry/maquette3d';
import { maillageDesMeubles, modeleDe } from '../../src/geometry/modeles3d';
import { buildScene } from '../../src/geometry/scene3d';
import { roomParts } from '../../src/geometry/floorplan';
import { maillageDeLaVisite } from '../../src/geometry/visite3d';
import { MAQUETTE, matieresDesSols, plinthesDesPieces } from '../../src/ui/maquette';

const FOND = mixHex('#8CC4F0', '#FFFFFF', 0.55);
const options = (p: PlanPret, mur: string) => ({
  palette: { ...MAQUETTE, wallInside: mur, door: '#E0A040', window: '#8CC4F0', passage: '#4A7BD0' },
  colorOpenings: false, showSurfaces: true, showTextures: true, floors: {}, rooms: p.rooms, fixtures: p.fixtures, ceiling: p.ceiling,
  matieres: matieresDesSols(p.rooms as never), plinthes: plinthesDesPieces(p.rooms as never), peintures: Object.fromEntries((p.rooms as { id: string; peinture?: string }[]).flatMap((r) => (r.peinture ? [[r.id, r.peinture]] : []))), sols: Object.fromEntries((p.rooms as { id: string; sol?: never }[]).flatMap((r) => (r.sol ? [[r.id, r.sol]] : []))), accents: {},
});

export function visite(p: PlanPret) {
  const { faces, meubles, appareils, ouvrages } = buildScene(p.walls, p.openings, p.objects, { ...options(p, '#F6F1E8'), plafonds: true } as never);
  const foyers = foyersDeLaScene(appareils ?? []);
  const m = maillageDeLaVisite(faces, { sansMeubles: true });
  return { maillage: m.maillage, aretes: m.aretes, sols: m.sols, baies: baiesDuJour(p.walls, p.openings, p.rooms as never), foyers: foyersEnNombres(foyers), emprises: emprisesDesReflets((meubles ?? []) as never), jardin: false, fond: FOND,
    meubles: affinerSousLesLampes(maillageDesMeubles(meubles ?? [], [...groupesDesAppareils(habillerLesTableaux(appareils ?? [], RAIL_VIDE), true), ...(ouvrages ?? [])], true), foyers) };
}
/** La maquette ; `soir`, ses lampes allumées et cuites (voir `soirCuit`, Iso3DView). */
export function maquette(p: PlanPret, soir = false) {
  const { faces, meubles, appareils, ouvrages } = buildScene(p.walls, p.openings, p.objects, options(p, '#FFFCF6') as never);
  const m = maillageDeLaMaquette(faces, { sansMeubles: true });
  const foyers = soir ? foyersDeLaScene(appareils ?? []) : [];
  const flux = (cuit: boolean) => maillageDesMeubles(meubles ?? [], [...groupesDesAppareils(habillerLesTableaux(appareils ?? [], RAIL_VIDE), true), ...(ouvrages ?? [])], cuit);
  return { maillage: m.maillage, orientes: m.orientes, ecorche: m.ecorche, legers: m.legers, aretes: m.aretes, sols: m.sols, fond: soir ? '#39435A' : '#FFFFFF', ...(soir ? { baies: baiesEteintes(baiesDuJour(p.walls, p.openings, p.rooms as never)), foyers: foyersEnNombres(foyers), emprises: emprisesDesReflets((meubles ?? []) as never) } : {}),
    meubles: soir ? affinerSousLesLampes(flux(true), foyers) : flux(false) };
}
/**
 * LES CAS DE LA LUMIÈRE, en une ligne de quatre pièces : un séjour très vitré, une chambre aux murs foncés,
 * un bureau aux murs vifs, une petite salle d'eau sans fenêtre.
 */
function casDeLumiere(): PlanPret {
  const p = assembler({
    walls: couperLesMurs([porteur(mur('n', 0, 0, 13.6, 0)), porteur(mur('e', 13.6, 0, 13.6, 4)), porteur(mur('s', 13.6, 4, 0, 4)), porteur(mur('o', 0, 4, 0, 0)), mur('c1', 5, 0, 5, 4), mur('c2', 8.5, 0, 8.5, 4), mur('c3', 11.8, 0, 11.8, 4)]),
    openings: [baie('f1', 'window', 0.4, 0, 2.6, 0, 2.2, 0), baie('f2', 'window', 2.9, 0, 4.7, 0, 2.2, 0), baie('f3', 'window', 0, 3.2, 0, 0.8, 2.2, 0), baie('f4', 'window', 6.1, 0, 7.4, 0, 1.35, 0.9), baie('f5', 'window', 9.5, 0, 10.7, 0, 1.35, 0.9),
      baie('p1', 'door', 5, 2.9, 5, 3.73, 2.04), baie('p2', 'door', 8.5, 2.9, 8.5, 3.73, 2.04), baie('p3', 'door', 11.8, 2.9, 11.8, 3.73, 2.04)],
    portes: {}, pieces: [{ nom: 'Séjour', kind: 'living' as never, ici: { x: 2.5, z: 2 } }, { nom: 'Chambre', kind: 'bedroom' as never, ici: { x: 6.7, z: 2 } }, { nom: 'Bureau', kind: 'office' as never, ici: { x: 10, z: 2 } }, { nom: 'Salle d’eau', kind: 'bathroom' as never, ici: { x: 12.7, z: 2 } }],
    objects: [meuble('canape3', 3.2, 3.45, 2), meuble('tableBasse', 3, 2.2), meuble('tapisUni', 3, 2.2), meuble('lit140', 7.3, 1.9, 1), meuble('bureau', 10.2, 3.6, 2), meuble('fauteuil', 9.2, 1, 0), meuble('meubleVasque', 12.7, 0.33), meuble('wcSuspendu', 13.2, 2.2, 1)],
    plafond: [[2.5, 2], [6.7, 2], [10.2, 2], [12.7, 2]].map(([x, z], k) => ({ id: `l${k}`, kind: 'dcl' as never, at: { x, z } })),
  });
  const peints: Record<string, string> = { Chambre: '#2F4A3E', Bureau: '#D9622B' };
  for (const r of p.rooms as { name: string; peinture?: string }[]) r.peinture = peints[r.name];
  return p;
}
/**
 * LES CAS DE L'EAU ET DU VERRE, en une ligne : une petite salle d'eau sans fenêtre, une grande salle de bains
 * vitrée, une autre aux murs foncés sur sol de bois, et un séjour avec sa vitrine et ses tables de verre.
 */
function casDeLEau(): PlanPret {
  const P = 3, n = 0.07;
  const p = assembler({
    walls: couperLesMurs([porteur(mur('n', 0, 0, 13.4, 0)), porteur(mur('e', 13.4, 0, 13.4, P)), porteur(mur('s', 13.4, P, 0, P)), porteur(mur('o', 0, P, 0, 0)), mur('c1', 1.9, 0, 1.9, P), mur('c2', 5.3, 0, 5.3, P), mur('c3', 8.7, 0, 8.7, P)]),
    openings: [baie('f1', 'window', 3.2, 0, 4.2, 0, 1.15, 1.05), baie('f2', 'window', 6.6, 0, 7.6, 0, 1.15, 1.05), baie('f3', 'window', 10, 0, 12.2, 0, 2.2, 0),
      baie('p1', 'door', 1.9, 2.05, 1.9, 2.78, 2.04), baie('p2', 'door', 5.3, 2.05, 5.3, 2.78, 2.04), baie('p3', 'door', 8.7, 2.05, 8.7, 2.78, 2.04)],
    portes: {}, pieces: [{ nom: 'Salle d’eau', kind: 'bathroom' as never, ici: { x: 1, z: 1.5 } }, { nom: 'Salle de bains', kind: 'bathroom' as never, ici: { x: 3.6, z: 1.5 } }, { nom: 'Salle de bains 2', kind: 'bathroom' as never, ici: { x: 7, z: 1.5 } }, { nom: 'Séjour', kind: 'living' as never, ici: { x: 11, z: 1.5 } }],
    objects: [
      meuble('doucheAngle', 1.9 - 0.035 - 0.45, n + 0.45, 3), meuble('meubleVasque', n + 0.25, 1.15, 1), meuble('miroirLed', n + 0.02, 1.15, 1), meuble('wcSuspendu', n + 0.35, 2.1, 1), meuble('secheServiettes', 1.9 - 0.035 - 0.05, 1.5, 3),
      meuble('doucheItalienne', 1.935 + 0.6, n + 0.45, 2), meuble('baignoire', 5.265 - 0.375, 0.94, 3), meuble('doubleVasque', 3.1, P - n - 0.25, 0), meuble('miroir', 3.1, P - n - 0.02, 0), meuble('wc', 1.935 + 0.35, 1.9, 1),
      meuble('baignoire', 5.335 + 0.375, 0.94, 1), meuble('doucheAngle', 8.665 - 0.45, n + 0.45, 3), meuble('lavabo', 6.6, P - n - 0.225, 0), meuble('miroirRond', 6.6, P - n - 0.02, 0), meuble('wcSuspendu', 7.6, P - n - 0.35, 0), meuble('secheServiettes', 8.665 - 0.05, 1.5, 3),
      meuble('vitrine', 9.5, P - n - 0.2, 0), { ...meuble('tableTreteaux', 10.9, 1.2), attributes: ['Plateau:verre'] }, meuble('tableBasseVerre', 12.6, 2.3),
    ],
    plafond: [[1, 1.5], [3.6, 1.5], [7, 1.5], [11, 1.5]].map(([x, z], k) => ({ id: `l${k}`, kind: 'dcl' as never, at: { x, z } })),
  });
  for (const r of p.rooms as { name: string; peinture?: string; sol?: object }[]) if (r.name === 'Salle de bains 2') { r.peinture = '#2F4A3E'; r.sol = { hex: '#B98F66', motif: 'parquet' }; }
  return p;
}
/** Un logement par son nom, ou un plan en nombres dans un fichier (`/dossier/plan.json`), posé par les gestes du magasin. */
export const logement = (cle: string): PlanPret => (cle.endsWith('.json') ? JSON.parse(readFileSync(cle, 'utf8')) : cle === 'eau' ? casDeLEau() : cle === 'exemple' ? appartementExemple() : cle === 'cas' ? casDeLumiere() : logementPret(cle as CleDeLogement));
export const articles = () => CATALOG_ITEMS.map((i) => ({ cle: i.key, nom: i.label, categorie: i.category, w: i.w, d: i.d, h: i.h, base: i.base ?? 0 }));

/** L'article au milieu d'un mur de 5 m (ou de quoi le loger), la fenêtre à sa gauche. `carrele` : une pièce d'eau. */
export function articleSeul(voulu: string) {
  // `tableMetal+Plateau:verre`, `cheminee@1.3x0.25x2.4` : l'article, ses réglages, ses cotes relevées.
  const [, cle, cotes, , dits] = /^(\w+)(?:@([\d.x]+))?(\+(.+))?$/.exec(voulu)!;
  const [lw, ld, lh] = (cotes ?? '').split('x').map(Number);
  const du = catalogItem(cle)!;
  const i = cotes ? { ...du, w: lw, d: ld, h: lh } : du;
  const L = Math.max(4.4, i.w + 2.6), P = Math.max(4, i.d + 2.6), n = 0.07;
  const eau = /sink|bathtub|toilet|washer|dryer|stove|oven|refrigerator|dishwasher/.test(i.category) || /cuisine|meubleBas|meubleHaut|ilot|hotte|Sdb|Wc/i.test(cle);
  const seul = /^(table|tapis|piscine|spa|voiture|parasol)$/.test(i.category) && !/bureau|console|coiffeuse|secretaire/i.test(cle);
  const o0 = meuble(cle, L / 2, seul ? P / 2 - 0.3 : n + i.d / 2 + 0.002, 2);
  const o = { ...o0, width: i.w, depth: i.d, height: i.h, transform: o0.transform.map((v, k) => (k === 13 ? (i.base ?? 0) + i.h / 2 : v)), ...(dits ? { attributes: dits.split('+') } : {}) };
  const p = assembler({
    walls: couperLesMurs([porteur(mur('n', 0, 0, L, 0)), porteur(mur('e', L, 0, L, P)), porteur(mur('s', L, P, 0, P)), porteur(mur('o', 0, P, 0, 0))]),
    openings: [baie('f', 'window', 0, 0.5, 0, 2.1, 1.35, 0.9), baie('p', 'door', L, P - 1.2, L, P - 0.37, 2.04)],
    portes: { p: { dans: 'P', pivot: 'a' } }, pieces: [{ nom: eau ? 'Cuisine' : 'Séjour', kind: (eau ? 'kitchen' : 'living') as never, ici: { x: L / 2, z: P / 2 } }], objects: [o],
  });
  const m = modeleDe({ id: o.id, category: i.category, modele: cle, width: i.w, depth: i.d, height: i.h, cx: 0, cz: 0, yaw: 0, yb: 0, attributes: o.attributes } as never);
  const t = o.transform;
  const lampe = [{ id: 'l', kind: 'dcl', at: { x: L / 2, z: P / 2 } }];
  return { scene: visite({ ...p, fixtures: [], ceiling: [] } as PlanPret), soir: () => visite({ ...p, fixtures: [], ceiling: lampe } as never), maquette: () => maquette({ ...p, fixtures: [], ceiling: [] } as PlanPret), vignette: (l: number, h: number) => rendreLeMeuble({ key: cle, category: i.category, w: i.w, d: i.d, h: i.h } as never, l, h), triangles: m.triangles, lots: m.groupes.length, centre: [t[12], (i.base ?? 0) + i.h / 2, t[14]], taille: [i.w, i.h, i.d], piece: [L, P] };
}

/** D'où regarder chaque pièce : à hauteur d'œil, de l'endroit dégagé d'où l'on voit le plus de ses meubles. */
export function vues(cle: string): [string, number[], number[]][] {
  const p = logement(cle);
  const objets = p.objects.map((o) => ({ x: o.transform[12], y: o.transform[13], z: o.transform[14], c: o.transform[0], s: o.transform[2], w: o.width, d: o.depth ?? 0.5, h: o.height }));
  const dans = (pts: { x: number; z: number }[], x: number, z: number) => pts.reduce((v, a, k) => { const b = pts[(k + 1) % pts.length]; return a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x ? !v : v; }, false);
  return roomParts(p.walls, p.rooms as never).flatMap((r, rang): [string, number[], number[]][] => {
const pts = r.surface?.pts ?? [];
    if (pts.length < 3) return [];
    const [xs, zs] = [pts.map((q) => q.x), pts.map((q) => q.z)];
    const ici = objets.filter((o) => dans(pts, o.x, o.z));
    if (ici.length < 2) return [];
    let mieux = { note: -1, oeil: [0, 0], vers: [0, 0] };
    for (let x = Math.min(...xs) + 0.35; x < Math.max(...xs); x += 0.2) for (let z = Math.min(...zs) + 0.35; z < Math.max(...zs); z += 0.2) {
      if (![[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([a, b]) => dans(pts, x + a, z + b))) continue;
      if (ici.some((o) => { const [dx, dz] = [x - o.x, z - o.z]; return Math.abs(dx * o.c - dz * o.s) < o.w / 2 + 0.3 && Math.abs(dx * o.s + dz * o.c) < o.d / 2 + 0.3; })) continue;
      for (let t = 0; t < 24; t++) {
        const [cx, cz] = [Math.cos((t * Math.PI) / 12), Math.sin((t * Math.PI) / 12)];
        const note = ici.reduce((n, o) => { const [dx, dz] = [o.x - x, o.z - z]; const l = Math.hypot(dx, dz); return (dx * cx + dz * cz) / l > 0.84 && l > 1.1 ? n + (o.w * Math.max(o.h, o.d)) / Math.sqrt(l) + 0.15 : n; }, 0);
        if (note > mieux.note) mieux = { note, oeil: [x, z], vers: [x + cx * 2.5, z + cz * 2.5] };
      }
    }
    return mieux.note < 0.6 ? [] : [[`${rang}`, [mieux.oeil[0], 1.55, mieux.oeil[1]], [mieux.vers[0], 0.85, mieux.vers[1]]]];
  });
}
