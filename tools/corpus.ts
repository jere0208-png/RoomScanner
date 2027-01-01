// Corpus : chaque pièce filmée une fois, rangée avec ce que le natif enverrait, pour rejouer les règles sans refilmer.
import * as cam from '../tools/epreuves/camera';
const vrai: any = { ...cam };
const cc = { cle: '', vus: null as unknown };
const baves: number[] = ((globalThis as any).BAVES = []);
(cam as any).filmer = (rayon: unknown, prises: unknown[], h: any, reg: any) => {
      const cle = (globalThis as any).FILM as string;
      if (cle === cc.cle) return null;
      baves.length = 0;
      if (!cle.includes('comme un vrai')) return vrai.filmer(rayon, prises, h, reg, baves);
      const out: any[] = [];
      let g = [0, 0, 0];
      for (let k = 0; k < prises.length; k += 8) {
        for (const x of vrai.filmer(rayon, prises.slice(k, k + 8).map((q: any) => ({ ...q, passage: 0 })), h, { ...reg, derive: 0 }, baves)) out.push({ ...x, p: [x.p[0] + g[0], x.p[1] + g[1], x.p[2] + g[2]] });
        { const gl = reg.glisse ?? 0.022; g = g.map((v, i) => 0.85 * v + h.bruit(i === 1 ? gl / 2 : gl)); }
      }
      return out;
};
(cam as any).retenir = (pts: unknown, h: unknown) => { const k = (globalThis as any).FILM; if (pts === null && cc.cle === k) return cc.vus; cc.vus = vrai.retenir(pts, h); cc.cle = k; return cc.vus; };
import { writeFileSync } from 'fs';
import { useScanStore } from '../src/store/scanStore';
import { roomParts } from '../src/geometry/floorplan';
import { buildScene } from '../src/geometry/scene3d';
import { MAQUETTE } from '../src/ui/maquette';
import { avecLesHautsLus } from '../src/geometry/hautDeBaie';
import { avecLesRetoursLus } from '../src/geometry/retours';
import { avecLesHautsDesMurs } from '../src/geometry/hautDesMurs';
import { hasard } from '../tools/epreuves/scenesDuScan';
import { plierHaut } from '../tools/epreuves/scenesDesRetombees';
import { baveDuScan } from '../tools/epreuves/camera';
import { CONDITIONS_DU_LOGEMENT, hauteurVraie, planRendu, relever, type Piece, type Releve } from '../tools/epreuves/inventaire';
type H = ReturnType<typeof hasard>;
type D = [number, number];
type B = { x: D; y: D; z: D };
interface Cas { bord?: number; retourne?: boolean; p: Piece; apple: any[]; vrais: B[]; objets: { category: string; boite: B }[]; porte?: number; basse?: { z: number; x: D; h: number; vrai?: number }; basse2?: { x: number; z: D; h: number } }
const st = () => useScanStore.getState();

/** Ce que rend `auDessus` (Swift), refait sur les points gardés, dans le repère du mur de RoomPlan. */
function dessus(r: Releve, renomme: boolean, bave?: number) {
  const murs = (r.brut.surfaces as any[]).filter((s) => s.type === 'wall');
  const haut = (m: any) => m.transform[13] + m.height / 2;
  const trop = murs.filter((m) => m.height >= 1.6 && murs.some((x) => haut(x) > haut(m) + 0.06 && haut(x) < haut(m) + 0.9)).sort((a, b) => b.length - a.length);
  const out: any[] = [];
  const [C, S] = [Math.cos(r.cap), Math.sin(r.cap)];
  for (const m of [...trop, ...murs.filter((x) => !trop.includes(x))]) {
    if (out.length >= 12 || m.height < 1.6) continue;
    const t = m.transform;
    const [ux, uz] = [t[0], t[2]];
    const cols = new Set<number>();
    const lus: any[] = [];
    for (const x of r.vus) {
      const [X, Z] = [x.p[0] * C - x.p[2] * S, x.p[0] * S + x.p[2] * C];
      const [dx, dz] = [X - t[12], Z - t[14]];
      const u = dx * ux + dz * uz + m.length / 2;
      const w = -dx * uz + dz * ux;
      const v = x.p[1] - 1.4 - haut(m);
      if (u < 0 || u >= m.length || v < -0.75 || v > 0.9 || w < -0.2 || w > 1.2) continue;
      const [NX, NZ] = [x.n[0] * C - x.n[2] * S, x.n[0] * S + x.n[2] * C];
      const [nu, nw] = [NX * ux + NZ * uz, -NX * uz + NZ * ux];
      let quoi = 3;
      if (Math.abs(x.n[1]) <= Math.SQRT1_2) quoi = Math.abs(nw) / Math.hypot(nu, nw) >= Math.SQRT1_2 ? (nw > 0 ? 0 : 1) : 2;
      else if (v < -0.08 && v > -0.65 && w > 0.04 && w < 0.6) cols.add(Math.floor(u * 10));
      lus.push({ u, v, w, quoi, moyen: !x.sur, loin: x.loin });
    }
    if (!trop.includes(m) && cols.size < 6) continue;
    const g = Math.min(lus.length, 5000);
    out.push({ id: renomme ? `renomme-${m.id}` : m.id, longueur: m.length, hauteur: m.height, cote: 1, place: [t[12], t[14], ux, uz], ...(bave === undefined ? {} : { bave }), points: plierHaut(Array.from({ length: g }, (_, k) => lus[Math.floor((k * lus.length) / g)])) });
  }
  return out;
}

const base = (h: H, petit = false, fenetre = true): Cas => {
  const [L, P, H0] = petit ? [h.entre(1.1, 2), h.entre(1.5, 2.6), h.entre(2.35, 2.6)] : [h.entre(2.9, 5), h.entre(2.7, 4.2), h.entre(2.35, 2.75)];
  const f = h.entre(0.9, Math.min(L - 1, 2));
  const u = h.entre(0.45, Math.max(0.46, L - f - 0.45));
  const p: Piece = { L, P, H: H0, pleins: [], tissus: [], creux: fenetre && !petit ? [{ mur: 0, u: [u, u + f], v: [0.9, Math.min(2.15, H0 - 0.3)], fond: h.entre(0.08, 0.25), verre: true }] : [] };
  return { p, apple: [], vrais: [], objets: [] };
};
/** Les murs de RoomPlan. `dit(i)` : le haut qu'il donne au mur `i`. */
function murs(c: Cas, dit: (i: number) => number) {
  const { L, P } = c.p;
  const q = [[0, 0], [L, 0], [L, P], [0, P]];
  c.apple = q.map((a, i) => ({ type: 'wall', a, b: q[(i + 1) % 4], bas: 0, haut: dit(i) }));
  for (const k of c.p.creux) c.apple.push({ type: 'window', a: [k.u[0], 0], b: [k.u[1], 0], bas: k.v[0], haut: k.v[1], porteur: 0 });
  if (c.basse) { const [x0, x1] = c.retourne ? [c.basse.x[1], c.basse.x[0]] : c.basse.x; c.apple.push({ type: 'wall', a: [x0, c.basse.z], b: [x1, c.basse.z], bas: 0, haut: c.basse.h }); }
  if (c.basse2) c.apple.push({ type: 'wall', a: [c.basse2.x, c.basse2.z[1]], b: [c.basse2.x, c.basse2.z[0]], bas: 0, haut: c.basse2.h });
  const l = c.porte ?? 0.78;
  if (l > 0) c.apple.push({ type: 'door', a: [L, P * 0.3], b: [L, P * 0.3 + l], bas: 0, haut: 2.04, porteur: 1 });
}
const rideaux = (c: Cas, h: H, haut: number, z: number, murAMur = false) => {
  const [a, b] = murAMur ? [0.05, c.p.L - 0.05] : [c.p.creux[0].u[0] - 0.3, c.p.creux[0].u[1] + 0.3];
  const e = h.entre(0.35, 0.6);
  for (const x of [[a, a + e], [b - e, b]]) c.p.tissus.push({ x: [Math.max(0.02, x[0]), Math.min(c.p.L - 0.02, x[1])], y: [0.03, haut], z, pli: h.entre(0.025, 0.045), onde: h.entre(45, 90) });
};
/** Au fond (`z = P`), sur `x`, tombant de `b` et avançant de `a`. */
const auFond = (c: Cas, x: D, b: number, a: number, jeu = 0): B => ({ x, y: [c.p.H - b, c.p.H - jeu], z: [c.p.P - a, c.p.P] });
const plusHaut = (c: Cas) => { for (const o of c.objets) o.boite = { ...o.boite, y: [0, c.p.H] }; return c; };
const V: Record<string, (h: H) => Cas> = {
  coffreRideaux: (h) => {
    const c = base(h);
    const [b, a] = [h.entre(0.17, 0.32), h.entre(0.14, 0.42)];
    const k = c.p.creux[0];
    k.v[1] = Math.min(k.v[1], c.p.H - b - 0.03);
    c.vrais = [{ x: [0, c.p.L], y: [c.p.H - b, c.p.H], z: [0, a] }];
    rideaux(c, h, c.p.H - b - 0.04, h.nu() < 0.5 ? 0.09 : a + 0.05);
    return c;
  },
  retombee: (h) => { const c = base(h); c.vrais = [auFond(c, [0, c.p.L], h.entre(0.15, 0.45), h.entre(0.14, 0.62))]; return c; },
  enL: (h) => { const c = base(h); const a = h.entre(0.2, 0.55); const f = auFond(c, [0, c.p.L], h.entre(0.18, 0.4), a); c.vrais = [f, { x: [0, a], y: f.y, z: [0, c.p.P - a] }]; return c; },
  enU: (h) => { const c = base(h); const a = h.entre(0.25, 0.5); const f = auFond(c, [0, c.p.L], h.entre(0.15, 0.3), a); c.vrais = [f, { x: [0, a], y: f.y, z: [0, c.p.P - a] }, { x: [c.p.L - a, c.p.L], y: f.y, z: [0, c.p.P - a] }]; return c; },
  miMur: (h) => { const c = base(h); c.vrais = [auFond(c, [0, c.p.L * h.entre(0.45, 0.7)], h.entre(0.18, 0.4), h.entre(0.2, 0.55))]; return c; },
  meubleDessous: (h) => {
    const c = base(h);
    const b = h.entre(0.18, 0.35);
    c.vrais = [auFond(c, [0, c.p.L], b, h.entre(0.25, 0.5))];
    const w = h.entre(0.9, c.p.L * 0.6);
    const x = h.entre(0.02, c.p.L - w - 0.02);
    const m: B = { x: [x, x + w], y: [0, c.p.H - b - h.entre(0.05, 0.4)], z: [c.p.P - h.entre(0.35, 0.6), c.p.P] };
    c.p.pleins.push(m);
    c.objets.push({ category: 'storage', boite: m });
    return c;
  },
  /** RoomPlan fait monter le meuble jusqu'au plafond, coffre compris. */
  meubleGonfle: (h) => plusHaut(V.meubleDessous(h)),
  /** Un faux plafond partiel, ou un coffrage d'éclairage : une bande basse le long d'un mur. */
  bandePlafond: (h) => { const c = base(h); c.vrais = [auFond(c, [0, c.p.L], h.entre(0.1, 0.16), h.entre(0.3, 0.62))]; return c; },
  poutreContreMur: (h) => { const c = base(h); c.vrais = [auFond(c, [0, c.p.L], h.entre(0.15, 0.28), h.entre(0.12, 0.25))]; return c; },
  petitePiece: (h) => { const c = base(h, true); c.vrais = [auFond(c, [0, c.p.L], h.entre(0.18, 0.4), h.entre(0.18, 0.4))]; return c; },
};
function basse(h: H, haut: number, entiere: boolean): Cas {
  const c = base(h);
  c.p.P = h.entre(4, 5.4);
  const [z, l] = [c.p.P * h.entre(0.42, 0.58), entiere ? c.p.L : h.entre(1.2, c.p.L - 0.9)];
  c.basse = { z, x: [0, l], h: haut };
  c.p.pleins.push({ x: [0, l], y: [0, haut], z: [z - 0.035, z + 0.035] });
  return c;
}
/** Un meuble, que RoomPlan déclare sept fois sur dix. */
const meuble = (c: Cas, h: H, b: B) => { c.p.pleins.push(b); if (h.nu() < 0.7) c.objets.push({ category: 'storage', boite: b }); return c; };
const F: Record<string, (h: H) => Cas> = {
  rien: (h) => base(h),
  hautsDeCuisineMurAMur: (h) => {
    const c = base(h, false, false);
    c.p.L = h.entre(1.9, 3.4);
    c.p.pleins.push({ x: [0, c.p.L], y: [0, 0.9], z: [c.p.P - 0.62, c.p.P] });
    return meuble(c, h, auFond(c, [0, c.p.L], h.entre(0.36, 0.75), h.entre(0.33, 0.38), h.entre(0, 0.04)));
  },
  hautsDeCuisine: (h) => { const c = base(h); return meuble(c, h, auFond(c, [0, h.entre(1.2, c.p.L - 0.5)], h.entre(0.36, 0.75), h.entre(0.33, 0.38), h.entre(0, 0.04))); },
  dressingMurAMur: (h) => { const c = base(h); return meuble(c, h, auFond(c, [0, c.p.L], c.p.H, h.entre(0.4, 0.65), h.entre(0, 0.03))); },
  etagerePleine: (h) => {
    const c = base(h);
    const [y, z] = [c.p.H - h.entre(0.25, 0.45), h.entre(0.22, 0.35)];
    c.p.pleins.push({ x: [0, c.p.L], y: [y, y + 0.025], z: [c.p.P - z, c.p.P] });
    for (let x = 0.05; x < c.p.L - 0.45;) {
      const l = h.entre(0.25, 0.45);
      if (h.nu() < 0.75) c.p.pleins.push({ x: [x, x + l], y: [y, Math.min(c.p.H - 0.01, y + h.entre(0.15, 0.4))], z: [c.p.P - z + h.entre(-0.02, 0.05), c.p.P] });
      x += l + 0.02;
    }
    return c;
  },
  poutreParallele: (h) => { const c = base(h); const [d, b] = [h.entre(0.7, 1.3), h.entre(0.15, 0.3)]; c.p.pleins.push({ x: [0, c.p.L], y: [c.p.H - b, c.p.H], z: [d, d + h.entre(0.15, 0.3)] }); return c; },
  poutreEnTravers: (h) => { const c = base(h); const [x, b] = [h.entre(0.1, c.p.L - 0.5), h.entre(0.15, 0.3)]; c.p.pleins.push({ x: [x, x + h.entre(0.15, 0.3)], y: [c.p.H - b, c.p.H], z: [0, c.p.P] }); return c; },
  fauxPlafondLarge: (h) => { const c = base(h); c.p.pleins.push(auFond(c, [0, c.p.L], h.entre(0.12, 0.3), h.entre(0.95, c.p.P * 0.5))); return c; },
  /** Le milieu descend, le tour reste haut : une gorge d'éclairage. Et l'inverse, un tour de pièce large. */
  ilotPlafond: (h) => { const c = base(h); const [m, n, b] = [h.entre(0.25, 0.6), h.entre(0.25, 0.6), h.entre(0.1, 0.18)]; c.p.pleins.push({ x: [m, c.p.L - m], y: [c.p.H - b, c.p.H], z: [n, c.p.P - n] }); return c; },
  /** La moitié de la pièce plus basse, d'un côté : le bord passe en travers de deux murs. */
  fauxPlafondMoitie: (h) => { const c = base(h); const b = h.entre(0.12, 0.3); c.p.pleins.push({ x: [0, c.p.L * h.entre(0.35, 0.6)], y: [c.p.H - b, c.p.H], z: [0, c.p.P] }); return c; },
  /** Le pied du toit est plus haut, la pente plus douce : peu de chose la sépare d'un plafond glissé. */
  rampantDoux: (h) => { const c = base(h, false, false); c.p.rampant = { y0: h.entre(1.95, 2.3), pente: h.entre(0.2, 0.45) }; return c; },
  rampant: (h) => { const c = base(h, false, false); c.p.rampant = { y0: h.entre(1.7, 2.15), pente: h.entre(0.45, 1.1) }; return c; },
  bandeau: (h) => {
    const c = base(h);
    const [b, a, k] = [h.entre(0.18, 0.32), h.entre(0.12, 0.22), c.p.creux[0].u];
    c.p.pleins.push({ x: h.nu() < 0.5 ? [0, c.p.L] : [Math.max(0, k[0] - 0.3), Math.min(c.p.L, k[1] + 0.3)], y: [c.p.H - b, c.p.H], z: [a - 0.018, a] });
    rideaux(c, h, c.p.H - 0.05, a * 0.5);
    return c;
  },
  /** La forme exacte d'un grand coffre, mais creuse : une planche de 18 mm d'un angle à l'autre, sans rideau. */
  planche: (h) => { const c = base(h); const [b, a] = [h.entre(0.3, 0.45), h.entre(0.18, 0.25)]; c.p.pleins.push({ x: [0, c.p.L], y: [c.p.H - b, c.p.H], z: [a - 0.018, a] }); return c; },
  /** La même, de tissu raide, qui pend un peu de travers. */
  lambrequin: (h) => { const c = base(h); const [b, a] = [h.entre(0.25, 0.42), h.entre(0.14, 0.25)]; c.p.tissus.push({ x: [0.01, c.p.L - 0.01], y: [c.p.H - b, c.p.H - 0.005], z: a, pli: h.entre(0, 0.01), onde: h.entre(4, 30) }); return c; },
  /** Le bandeau profond, planche ou tissu raide, d'un angle à l'autre ou non : là où le lecteur excuse la dérive. */
  bandeauProfond: (h) => {
    const c = base(h);
    const [b, a, k] = [h.entre(0.2, 0.36), h.entre(0.16, 0.28), c.p.creux[0].u];
    const x: D = h.nu() < 0.5 ? [0, c.p.L] : [Math.max(0, k[0] - 0.3), Math.min(c.p.L, k[1] + 0.3)];
    if (h.nu() < 0.5) c.p.pleins.push({ x, y: [c.p.H - b, c.p.H], z: [a - 0.018, a] });
    else c.p.tissus.push({ x: [Math.max(0.01, x[0]), Math.min(c.p.L - 0.01, x[1])], y: [c.p.H - b, c.p.H - 0.01], z: a, pli: h.entre(0, 0.008), onde: h.entre(30, 60) });
    if (h.nu() < 0.7) rideaux(c, h, c.p.H - 0.05, a * 0.5);
    return c;
  },
  /** Des placards au-dessus de la porte, d'un angle à l'autre : une entrée, des toilettes. */
  placardSurPorte: (h) => {
    const c = base(h, true);
    c.p.P = h.entre(1.6, 3); c.p.L = h.entre(1.2, 2.2);
    return meuble(c, h, { x: [c.p.L - h.entre(0.3, 0.55), c.p.L], y: [2.08, c.p.H - h.entre(0, 0.03)], z: [0, c.p.P] });
  },
  /** Le même, et RoomPlan n'a pas vu la porte. Il n'est jamais déclaré. */
  placardSansPorte: (h) => ({ ...F.placardSurPorte(h), objets: [], porte: 0 }),
  /** Le même, au-dessus d'un passage large : 1,20 à 1,50 m. */
  placardPorteLarge: (h) => { const c = F.placardSurPorte(h); c.objets = []; c.porte = h.entre(1.2, 1.5); const P = Math.max(c.p.P, 2.3); c.p.P = P; c.p.pleins[0].z[1] = P; return c; },
  /** Autour des limites de l'auteur : 27 cm d'avancée, 22 de haut, au-dessus d'une porte vue. */
  placardLimite: (h) => { const c = F.placardSurPorte(h); c.objets = []; c.p.H = 2.5; c.p.pleins[0] = { x: [c.p.L - h.entre(0.25, 0.36), c.p.L], y: [2.5 - h.entre(0.2, 0.32), 2.5 - h.entre(0, 0.02)], z: [0, c.p.P] }; return c; },
  /** Autour de l'autre limite : 27 cm d'avancée, 32 de haut, d'un angle à l'autre, sans baie, jamais déclaré. */
  meubleLimite: (h) => { const c = base(h, false, false); c.p.L = h.entre(1.9, 3.4); c.p.pleins.push(auFond(c, [0, c.p.L], h.entre(0.33, 0.45), h.entre(0.28, 0.37), h.entre(0, 0.02))); return c; },
  /** LES CLOISONS QUI S'ARRÊTENT AVANT LE PLAFOND, et c'est voulu : en épi, tête de lit ou claustra ; de bout en bout, dressing ; muret de bar. */
  cloisonBasse: (h) => basse(h, h.entre(1.65, 2.2), false),
  cloisonBasseEntiere: (h) => basse(h, h.entre(1.8, 2.2), true),
  /** La même de bout en bout, à 1,92 m ou plus : là où les voisins ont le droit de la faire monter. */
  cloisonVoisins: (h) => basse(h, h.entre(1.95, 2.2), true),
  /** Une rangée d'armoires plus hautes que la cloison, adossées à elle : un dressing. */
  cloisonArmoire: (h) => {
    const c = basse(h, h.entre(1.95, 2.1), false); const b = c.basse!; const l = b.x[1] * h.entre(0.6, 1); const e = h.entre(0.4, 0.6);
    c.p.pleins.push({ x: [0, l], y: [0, Math.min(c.p.H - 0.12, b.h + h.entre(0.1, 0.35))], z: h.nu() < 0.5 ? [b.z + 0.035, b.z + 0.035 + e] : [b.z - 0.035 - e, b.z - 0.035] });
    return c;
  },
  /** Des objets, des plantes, des boîtes posés sur la cloison, 15 à 35 cm de haut. */
  cloisonPlantes: (h) => {
    const c = basse(h, h.entre(1.85, 2.1), false); const b = c.basse!;
    for (let x = h.entre(0.02, 0.2); x < b.x[1] - 0.15;) { const l = h.entre(0.15, 0.4); c.p.pleins.push({ x: [x, Math.min(b.x[1], x + l)], y: [b.h, Math.min(c.p.H - 0.05, b.h + h.entre(0.15, 0.35))], z: [b.z - 0.09, b.z + 0.09] }); x += l + h.entre(0.05, 0.3); }
    return c;
  },
  /** Un passage étroit : le mur d'en face est à 80 cm de la cloison, du côté où l'on marche, ou de l'autre. */
  cloisonPassage: (h) => {
    const c = basse(h, h.entre(1.95, 2.15), h.nu() < 0.5); const b = c.basse!; const z = h.nu() < 0.5 ? h.entre(0.8, 0.95) : c.p.P - h.entre(0.8, 0.95);
    b.z = z; c.p.pleins[c.p.pleins.length - 1].z = [z - 0.035, z + 0.035];
    return c;
  },
  /** Un vrai mur que RoomPlan coupe, et une baie vitrée qui monte presque au plafond : au-dessus du mur, la vitre ne rend rien. */
  baieHaute: (h) => { const c = base(h); const l = c.p.L * h.entre(0.5, 0.85); const u = (c.p.L - l) * h.nu(); c.p.creux = [{ mur: 0, u: [u, u + l], v: [0.02, c.p.H - h.entre(0.03, 0.1)], fond: 0.15, verre: true }]; return c; },
  muretDeBar: (h) => basse(h, h.entre(0.95, 1.3), false),
  rideauxAuPlafond: (h) => { const c = base(h); rideaux(c, h, c.p.H - 0.02, h.entre(0.08, 0.16), h.nu() < 0.5); return c; },
  climatiseur: (h) => { const c = base(h); const l = h.entre(0.75, 1.05); const x = h.entre(0.2, c.p.L - l - 0.1); const t = h.entre(0.03, 0.12); c.p.pleins.push(auFond(c, [x, x + l], t + 0.3, 0.22, t)); return c; },
  armoireVoisine: (h) => { const c = base(h); return meuble(c, h, { x: [0, h.entre(0.5, 0.65)], y: [0, c.p.H - h.entre(0.02, 0.3)], z: [c.p.P - h.entre(1.2, 2), c.p.P] }); },
};
/** LES MIENNES. Une armoire, des objets, un passage, mais d'un angle à l'autre, ou vus d'un seul côté, ou dans l'autre sens. */
const entiere = (c: Cas) => { const b = c.basse!; const avant = b.x[1]; b.x = [0, c.p.L]; for (const q of c.p.pleins) if (q.x[1] === avant) q.x = [q.x[0], c.p.L]; return c; };
const unCote = (c: Cas): Cas => ({ ...c, bord: c.basse!.z, retourne: true });
const M: Record<string, (h: H) => Cas> = {
  armoireEntiere: (h) => { const c = entiere(F.cloisonArmoire(h)); c.retourne = h.nu() < 0.5; return c; },
  plantesEntiere: (h) => { const c = entiere(F.cloisonPlantes(h)); c.retourne = h.nu() < 0.5; return c; },
  nueUnCote: (h) => unCote(F.cloisonVoisins(h)),
  armoireUnCote: (h) => { const c = F.cloisonArmoire(h); return unCote(h.nu() < 0.5 ? entiere(c) : c); },
  plantesUnCote: (h) => { const c = F.cloisonPlantes(h); return unCote(h.nu() < 0.5 ? entiere(c) : c); },
  passageRetourne: (h) => ({ ...F.cloisonPassage(h), retourne: true }),
  /** Une armoire qui finit à 5 à 12 cm du plafond. */
  armoirePresqueAuPlafond: (h) => { const c = F.cloisonArmoire(h); c.p.pleins[c.p.pleins.length - 1].y[1] = c.p.H - h.entre(0.05, 0.12); return c; },
  /** L'INVERSE : un vrai mur, et devant lui une armoire, des boîtes sur une étagère, plus hautes que là où RoomPlan l'arrête, sans toucher le plafond. */
  vraiArmoire: (h) => { const c = base(h); const l = h.entre(1.2, c.p.L * 0.95); const x = (c.p.L - l) * h.nu(); c.p.pleins.push({ x: [x, x + l], y: [0, c.p.H - h.entre(0.13, 0.4)], z: [c.p.P - h.entre(0.4, 0.6), c.p.P] }); return c; },
  vraiArmoireMurAMur: (h) => { const c = base(h); c.p.pleins.push({ x: [0, c.p.L], y: [0, c.p.H - h.entre(0.13, 0.4)], z: [c.p.P - h.entre(0.4, 0.6), c.p.P] }); return c; },
  /** Une baie presque au plafond, et des rideaux ouverts devant. */
  baieHauteRideaux: (h) => { const c = F.baieHaute(h); rideaux(c, h, c.p.H - 0.03, h.entre(0.08, 0.16)); return c; },
};
/** UN VRAI MUR AU MILIEU : deux pièces d'un même scan, une porte entre elles, et RoomPlan qui le coupe trop bas. */
const refend = (h: H, coupe: number): Cas => {
  const c = base(h); const { L } = c.p; c.p.P = h.entre(4.6, 5.8); const H0 = c.p.H;
  const z = c.p.P * h.entre(0.42, 0.58); const e = h.entre(0.035, 0.05); const x = h.entre(0.15, L - 1); const Z: D = [z - e, z + e];
  c.p.pleins.push({ x: [0, x], y: [0, H0], z: Z }, { x: [x + 0.8, L], y: [0, H0], z: Z }, { x: [x, x + 0.8], y: [2.04, H0], z: Z });
  c.basse = { z, x: [0, L], h: H0 - coupe, vrai: H0 }; c.retourne = h.nu() < 0.5;
  return c;
};
/** Contre ce mur, d'un côté ou de l'autre, du plafond ou du sol. */
const contre = (c: Cas, h: H, y: D, a: number): Cas => { const z = c.basse!.z; const e = c.p.pleins[0].z[1] - z; c.p.pleins.push({ x: [0, c.p.L], y, z: h.nu() < 0.5 ? [z + e, z + e + a] : [z - e - a, z - e] }); return c; };
const N2: Record<string, (h: H) => Cas> = {
  refendNu: (h) => refend(h, h.entre(0.1, 0.5)),
  refendRetombee: (h) => { const b = h.entre(0.15, 0.45); const c = refend(h, b - h.entre(0, 0.1)); return contre(c, h, [c.p.H - b, c.p.H], h.entre(0.15, 0.5)); },
  refendArmoire: (h) => { const c = refend(h, h.entre(0.2, 0.5)); const i = h.nu() < 0.5 ? 0 : 1; const q = c.p.pleins[i]; const e = h.entre(0.4, 0.6); c.p.pleins.push({ x: q.x, y: [0, c.p.H - h.entre(0.13, 0.35)], z: h.nu() < 0.5 ? [q.z[1], q.z[1] + e] : [q.z[0] - e, q.z[0]] }); return c; },
  refendMeubleHaut: (h) => { const c = refend(h, h.entre(0.3, 0.5)); const q = c.p.pleins[h.nu() < 0.5 ? 0 : 1]; c.p.pleins.push({ x: q.x, y: [c.p.H - h.entre(0.65, 0.9), c.p.H - h.entre(0, 0.2)], z: [q.z[1], q.z[1] + 0.35] }); return c; },
  /** Un dressing d'angle : deux cloisons basses en équerre, armoires dedans ou non. */
  dressingDAngle: (h) => {
    const c = base(h); c.p.P = h.entre(4, 5.4); const [a, b, t] = [h.entre(1.6, c.p.L - 0.9), h.entre(1.5, 2.2), h.entre(1.95, 2.15)];
    c.p.creux = []; c.p.pleins.push({ x: [0, a], y: [0, t], z: [b - 0.035, b + 0.035] }, { x: [a - 0.035, a + 0.035], y: [0, t], z: [0.7, b] });
    c.basse = { z: b, x: [0, a], h: t }; c.basse2 = { x: a, z: [0.7, b], h: t };
    if (h.nu() < 0.6) c.p.pleins.push({ x: [0, a - 0.04], y: [0, Math.min(c.p.H - 0.13, t + h.entre(0.1, 0.35))], z: [b - 0.55, b - 0.035] });
    return c;
  },
};
Object.assign(F, M, N2);
/** Où RoomPlan arrête les murs : sous la chose, au plafond, ou n'importe où pour un seul mur. */
type Dit = 'dedans' | 'dessous' | 'plafond' | 'ailleurs' | 'renommé';
/** « à peu près » : le vrai flou, avec l'erreur d'une mesure (8 centièmes). « passe » : juste sous le seuil, quel que soit le flou. */
type Bave = 'mesurée' | 'à peu près' | 'passe' | 'inconnue';
function jouer(nom: string, dit: Dit, condition: string, graine: number, dite: Bave) {
  const h = hasard(graine);
  (globalThis as any).FILM = `${nom} ${condition} ${graine}`; (globalThis as any).BORD = undefined;
  const c = (V[nom] ?? F[nom])(h);
  c.p.pleins.push(...c.vrais);
  (globalThis as any).BORD = c.bord; (globalThis as any).LONGER = c.basse && nom.startsWith('refend') && !process.env.OBLIQUE ? c.basse.z : undefined;
  const { L, P, H: H0, rampant } = c.p;
  const [seul, chute] = [Math.floor(h.nu() * 4), h.entre(0.1, 0.5)];
  // Dans la face du volume, pas à son dessous : le relevé réel l'a fait, à 7 et 10 cm.
  const dedans = h.entre(0.04, 0.12);
  const monte = dit === 'dedans' ? dedans : 0;
  // Volet ou rideau fermé : la baie a un fond.
  if (condition.includes('comme un vrai') && nom !== 'rampant' && !nom.startsWith('baieHaute') && h.nu() < 0.6) for (const k of c.p.creux) { k.verre = false; k.fond = h.entre(0.04, 0.07); }
  murs(c, (i) => {
    const nu = rampant && i === 0 ? rampant.y0 : H0;
    const [x, z] = [[L / 2, 0.05], [L - 0.05, P / 2], [L / 2, P - 0.05], [0.05, P / 2]][i];
    const y = dit === 'plafond' || dit === 'renommé' ? nu : dit === 'dessous' || dit === 'dedans' ? Math.max(1.7, Math.min(nu, hauteurVraie(c.p, x, z) + monte)) : i === seul ? Math.min(nu, H0 - chute) : nu;
    return (nom.startsWith('baieHaute') && i === 0 && dit !== 'plafond' ? H0 - Math.min(0.5, Math.max(0.15, chute)) : y) + h.bruit(0.012);
  });
  const r = relever({ famille: 'retombee', piece: c.p, apple: c.apple, objets: c.objets, sien: () => false, juge: () => true } as never, h, condition);
  const mesure = baveDuScan((globalThis as any).BAVES);
  if (process.env.CALIBRER) {
    const nus = r.vus.filter((x) => x.p[2] < 0.25 && x.n[2] > 0.7 && x.p[1] > 0.3 && x.p[1] < 0.8 && x.p[0] > 0.3 && x.p[0] < L - 0.3).map((x) => x.p[2]).sort((a, b) => a - b);
    const m = nus[nus.length >> 1];
    const e = nus.map((z) => Math.abs(z - m)).sort((a, b) => a - b);
    process.stdout.write(`mur nu : ${nus.length} points, écart médian ${(1000 * e[e.length >> 1]).toFixed(1)} mm, 90 % ${(1000 * e[Math.floor(e.length * 0.9)]).toFixed(1)} mm\n`);
  }
  (r.brut as any).dessusDesMurs = dessus(r, dit === 'renommé', dite === 'mesurée' ? mesure : dite === 'inconnue' ? undefined : dite === 'passe' ? 1.05 : (Math.floor(10 * Math.max(0, CONDITIONS_DU_LOGEMENT[condition].flou! + hasard(graine + 5).bruit(0.08))) + 0.5) / 10);
  const { vus: _v, ...reste } = r as any;
  return { nom, dit, condition, graine, cap: r.cap, brut: reste.brut, c: { L, P, H: H0, rampant, basse: c.basse, basse2: c.basse2, pleins: c.p.pleins, vrais: c.vrais } };
}
import { appendFileSync } from 'fs';
import { gzipSync } from 'zlib';
const noms = process.env.CAS!.split(',');
const conds = process.env.COND!.split(';');
const SEUL: Record<string, Dit[]> = {};
const dits = (process.env.DIT ?? 'dedans,ailleurs').split(',') as Dit[];
const [G, N] = [Number(process.env.G), Number(process.env.N)];
writeFileSync(process.env.SORTIE!, '');
for (let i = 0; i < N; i++) for (const nom of noms) for (const c of conds) {
  const t0 = Date.now();
  const lot = dits.map((d) => jouer(nom, d, c, G + 137 * i, 'mesurée'));
  // Une pièce par ligne, serrée.
  appendFileSync(process.env.SORTIE!, gzipSync(Buffer.from(JSON.stringify(lot, (k, v) => (k === 'devants' || k === 'abords' ? undefined : v))), { level: 4 }).toString('base64') + '\n');
  if (i < 1) console.log(nom, c, Date.now() - t0, 'ms');
}
