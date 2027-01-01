/** Contre-expert : le radiateur lu, dans des pièces entières, avec d'autres pièges et une autre marche que l'auteur. */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));
/**
 * LA MARCHE D'UN VRAI SCAN : une boucle au milieu de la pièce, à un ou deux mètres des murs, sans longer
 * chacun d'eux ; l'œil vise devant lui, de biais, et balaie de haut en bas. Le suivi glisse peu à peu et revient.
 */
jest.mock('../tools/epreuves/camera', () => {
  const vrai = jest.requireActual('../tools/epreuves/camera');
  return {
    ...vrai,
    filmer: (rayon: unknown, _prises: unknown[], h: any, reg: any) => {
      const { L, P } = (globalThis as any).PIECE;
      const n = reg.images ?? 120;
      const sens = h.nu() < 0.5 ? 1 : -1;
      const phi = h.entre(0, 6.28);
      const [rx, rz] = [Math.max(0.35, L / 2 - h.entre(1, 1.7)), Math.max(0.25, P / 2 - h.entre(0.95, 1.5))];
      const tours = h.entre(1.6, 2.4);
      const prises = Array.from({ length: n }, (_, k) => {
        const a = phi + sens * tours * 2 * Math.PI * ((k + h.nu()) / n);
        const oeil = [L / 2 + rx * Math.cos(a), h.entre(1.3, 1.55), P / 2 + rz * Math.sin(a)];
        const cap = a + 0.7 * Math.sin(k * 0.37 + phi) + h.bruit(0.25);
        const y = 1.15 + 0.95 * Math.sin(k * 0.9) + h.bruit(0.15);
        return { oeil, vise: [oeil[0] + 2 * Math.cos(cap), y, oeil[2] + 2 * Math.sin(cap)], passage: 0 };
      });
      const out: any[] = [];
      let g = [0, 0, 0];
      const gl = reg.glisse ?? 0;
      // Ce que le vrai relevé montre en plus : ses murs ondulent, d'un carreau de vingt centimètres à l'autre, de 15 à 25 mm.
      const [A, f1, f2, f3, f4] = [(reg.bosses ?? 0) / 1.0, h.entre(0, 6), h.entre(0, 6), h.entre(7, 13), h.entre(6, 11)];
      const bosse = (q: number[]) => A * (Math.sin((q[0] + q[2]) * f3 + f1) + Math.sin(q[1] * f4 + 3 * q[0] + f2));
      for (let k = 0; k < n; k += 8) {
        for (const x of vrai.filmer(rayon, prises.slice(k, k + 8), h, { ...reg, derive: 0 })) { const b = bosse(x.p); out.push({ ...x, p: [0, 1, 2].map((d) => x.p[d] + g[d] + b * x.n[d]) }); }
        g = g.map((v, i) => 0.85 * v + h.bruit(i === 1 ? gl / 2 : gl));
      }
      return out;
    },
  };
});
import { readFileSync, appendFileSync } from 'fs';
import { useScanStore } from '../src/store/scanStore';
import { avecLesHautsLus } from '../src/geometry/hautDeBaie';
import { avecLesFacadesLues } from '../src/geometry/facades';
import { avecLesRadiateursLus } from '../src/geometry/radiateurs';
import { deplier, nuDuMur } from '../src/geometry/retours';
import { roomParts } from '../src/geometry/floorplan';
import { buildScene } from '../src/geometry/scene3d';
import { MAQUETTE } from '../src/ui/maquette';
import { hasard } from '../tools/epreuves/scenesDuScan';
import { CONDITIONS_DU_LOGEMENT, piece, planRendu, relever, roomplanDe } from '../tools/epreuves/inventaire';
import { VRAIS, comparer } from '../tools/epreuves/radiateurs';
type H = ReturnType<typeof hasard>;
type D = [number, number];
type B = { x: D; y: D; z: D };
Object.assign(CONDITIONS_DU_LOGEMENT, {
  calme: { images: 120, flou: 1, bruitLent: 0.008, grain: 0.003, moyens: 0.25, glisse: 0.006 },
  reel: { images: 150, flou: 1, bruitLent: 0.018, grain: 0.004, moyens: 0.25, glisse: 0.022 },
  'reel ondulé': { images: 150, flou: 1, bruitLent: 0.018, grain: 0.004, moyens: 0.25, glisse: 0.022, bosses: 0.014 },
  'reel flou': { images: 150, flou: 2, bruitLent: 0.018, grain: 0.004, moyens: 0.25, glisse: 0.022 },
});
const bo = (x: number, l: number, bas: number, haut: number, z0: number, z1: number): B => ({ x: [x, x + l], y: [bas, haut], z: [z0, z1] });
interface Pose { pleins: B[]; tissus?: any[]; objets?: { category: string; boite: B }[]; lui?: B }
/** Le mur du fond, sa fenêtre `f` ; `x(l)` : une place pour une chose large de `l`. */
type Faire = (h: H, L: number, f: D, x: (l: number) => number, i: number) => Pose;
const dit = (i: number, category: string, b: B) => (i % 2 ? [{ category, boite: b }] : []);
const pieds = (x: number, l: number, bas: number, z0: number, z1: number, e = 0.04): B[] => [x, x + l - e].flatMap((a) => [z0, z1 - e].map((z) => bo(a, e, 0, bas, z, z + e)));
const P: Record<string, Faire> = {
  banquette: (h, _L, _f, x, i) => { const [l, haut, av] = [h.entre(0.8, 1.5), h.entre(0.4, 0.5), h.entre(0.3, 0.45)]; const a = x(l); const bas = i % 4 < 2 ? h.entre(0.12, 0.3) : 0; return { pleins: [bo(a, l, bas, haut, 0.01, av), ...pieds(a, l, bas, 0.01, av)], objets: dit(i, 'chair', bo(a, l, 0, haut, 0, av)) }; },
  'banc à dossier': (h, _L, _f, x, i) => { const l = h.entre(1, 1.5); const a = x(l); const j = h.entre(0.01, 0.06); return { pleins: [bo(a, l, 0.2, 0.9, j, j + 0.05), bo(a, l, 0.38, 0.44, j, j + 0.42), ...pieds(a, l, 0.38, j, j + 0.42)], objets: dit(i, 'sofa', bo(a, l, 0, 0.9, 0, 0.5)) }; },
  // Il y a bien un radiateur dessous : ce qu'on poserait serait seulement de la taille du cache.
  'cache-radiateur': (h, _L, _f, x) => { const [l, haut, av] = [h.entre(0.8, 1.7), h.entre(0.8, 0.95), h.entre(0.15, 0.22)]; const a = x(l); const b = h.nu() < 0.5 ? 0.06 : h.entre(0.08, 0.15); return { pleins: [bo(a, l, b, haut - 0.02, av - 0.02, av), bo(a, 0.02, 0, haut, 0, av), bo(a + l - 0.02, 0.02, 0, haut, 0, av), bo(a - 0.02, l + 0.04, haut - 0.02, haut, 0, av + 0.02)] }; },
  'coffre à jouets': (h, _L, _f, x, i) => { const [l, haut, av] = [h.entre(0.6, 1), h.entre(0.4, 0.55), h.entre(0.3, 0.42)]; const a = x(l); return { pleins: [bo(a, l, 0, haut, h.entre(0, 0.04), av)], objets: dit(i, 'storage', bo(a, l, 0, haut, 0, av)) }; },
  'tête de lit accrochée': (h, _L, _f, x, i) => { const l = h.entre(1.4, 1.9); const a = x(l); const e = h.entre(0.05, 0.1); const m = h.entre(0.45, 0.6); return { pleins: [bo(a, l, h.entre(0.12, 0.35), h.entre(0.95, 1.1), 0, e), bo(a + 0.05, l - 0.1, 0.22, m, e, 2)], objets: dit(i, 'bed', bo(a, l, 0, m, 0, 2)) }; },
  'chevet accroché': (h, _L, _f, x, i) => { const l = h.entre(0.36, 0.5); const a = x(l); const bas = h.entre(0.2, 0.4); return { pleins: [bo(a, l, bas, bas + h.entre(0.15, 0.3), 0, h.entre(0.2, 0.35))], objets: dit(i, 'storage', bo(a, l, bas, bas + 0.3, 0, 0.3)) }; },
  soubassement: (h, L, _f, _x, i) => { const [haut, e] = [h.entre(0.8, 1.1), h.entre(0.015, 0.07)]; const [a, b] = i % 2 ? [0, L] : [h.entre(0, 0.6), L - h.entre(0, 0.6)]; return { pleins: [bo(a, b - a, 0, haut, 0, e), bo(a, b - a, haut, haut + 0.03, 0, e + 0.02)] }; },
  'panneau mural bas': (h, _L, _f, x) => { const [l, bas] = [h.entre(0.8, 2), h.entre(0.08, 0.25)]; return { pleins: [bo(x(l), l, bas, bas + h.entre(0.6, 0.85), 0, h.entre(0.02, 0.05))] }; },
  'rideau épais court': (h, _L, f, _x, i) => ({ pleins: [], tissus: [{ x: [f[0] - h.entre(0.05, 0.25), f[1] + h.entre(0.05, 0.25)], y: [h.entre(0.08, 0.25), i % 2 ? 2.25 : h.entre(0.88, 1.05)], z: h.entre(0.08, 0.15), pli: h.entre(0.008, 0.025), onde: h.entre(20, 50) }] }),
  'tissu lisse tendu': (h, _L, f) => ({ pleins: [], tissus: [{ x: [f[0] - 0.05, f[1] + 0.05], y: [h.entre(0.08, 0.2), h.entre(0.75, 0.95)], z: h.entre(0.07, 0.13), pli: h.entre(0, 0.008), onde: h.entre(6, 20) }] }),
  'canapé contre le mur': (h, L, _f, x, i) => { const l = Math.min(L - 0.3, h.entre(1.6, 2.3)); const a = x(l); const j = h.entre(0, 0.12); return { pleins: [bo(a, l, 0.12, h.entre(0.75, 0.95), j, j + 0.22), bo(a, l, 0.12, 0.43, j, j + 0.9), bo(a, 0.18, 0.12, 0.6, j, j + 0.9), bo(a + l - 0.18, 0.18, 0.12, 0.6, j, j + 0.9)], objets: dit(i, 'sofa', bo(a, l, 0, 0.9, j, j + 0.9)) }; },
  'canapé écarté du mur': (h, L, _f, x, i) => { const l = Math.min(L - 0.3, h.entre(1.4, 2)); const a = x(l); const j = h.entre(0.12, 0.3); return { pleins: [bo(a, l, 0.12, h.entre(0.7, 0.9), j, j + 0.2), bo(a, l, 0.12, 0.42, j, j + 0.85)], objets: dit(i, 'sofa', bo(a, l, 0, 0.85, j, j + 0.85)) }; },
  'tableau épais': (h, _L, _f, x) => { const l = h.entre(0.6, 1.4); const bas = h.entre(0.3, 0.8); return { pleins: [bo(x(l), l, bas, bas + h.entre(0.5, 0.9), 0.005, h.entre(0.03, 0.07))] }; },
  'tableau posé au sol': (h, _L, _f, x) => { const l = h.entre(0.5, 1.2); return { pleins: [bo(x(l), l, h.entre(0, 0.03), h.entre(0.5, 0.95), 0.01, h.entre(0.05, 0.1))] }; },
  'climatiseur posé bas': (h, _L, _f, x) => { const [l, bas] = [h.entre(0.65, 0.8), h.entre(0.05, 0.15)]; return { pleins: [bo(x(l), l, bas, bas + 0.6, 0, h.entre(0.2, 0.24))] }; },
  'meuble TV suspendu': (h, _L, _f, x, i) => { const [l, bas] = [h.entre(1, 1.8), h.entre(0.15, 0.35)]; const a = x(l); const av = h.entre(0.25, 0.42); return { pleins: [bo(a, l, bas, bas + h.entre(0.28, 0.45), 0, av)], objets: dit(i, 'storage', bo(a, l, 0, bas + 0.4, 0, av)) }; },
  'écran sur meuble bas': (h, _L, _f, x, i) => { const [l, mh] = [h.entre(1, 1.5), h.entre(0.25, 0.4)]; const a = x(l); return { pleins: [bo(a - 0.1, l + 0.2, 0, mh, 0, 0.38), bo(a, l, mh + 0.05, mh + 0.05 + l * 0.57, h.entre(0.04, 0.1), h.entre(0.11, 0.15))], objets: dit(i, 'television', bo(a, l, mh, mh + 0.8, 0, 0.2)) }; },
  'caisson de WC': (h, _L, _f, x) => { const l = h.entre(0.5, 1.2); const a = x(l); return { pleins: [bo(a, l, 0, h.entre(0.85, 1.15), 0, h.entre(0.12, 0.2)), bo(a + l / 2 - 0.18, 0.36, 0.1, 0.4, 0.15, 0.7)] }; },
  'matelas debout': (h, _L, _f, x) => { const l = h.entre(0.9, 1.9); return { pleins: [bo(x(l), l, 0, h.entre(0.8, 1), 0, h.entre(0.08, 0.16))] }; },
  'étagère basse ouverte': (h, _L, _f, x, i) => { const [l, av] = [h.entre(0.6, 1.2), h.entre(0.12, 0.25)]; const a = x(l); const ys = [0.15, 0.45, 0.75]; return { pleins: [...ys.map((y) => bo(a, l, y, y + 0.02, 0, av)), ...ys.slice(0, 2).map((y) => bo(a + 0.03, l * h.entre(0.5, 0.95), y + 0.02, y + h.entre(0.18, 0.26), 0.01, av - 0.02))], objets: dit(i, 'storage', bo(a, l, 0, 0.8, 0, av)) }; },
  'chaises rangées': (h, _L, _f, x, i) => { const n = 2 + (i % 2); const a = x(n * 0.5); const j = h.entre(0.02, 0.1); return { pleins: Array.from({ length: n }, (_, k) => [bo(a + k * 0.5, 0.44, 0.48, 0.88, j, j + 0.03), bo(a + k * 0.5, 0.44, 0.43, 0.47, j, j + 0.42), ...pieds(a + k * 0.5, 0.44, 0.43, j, j + 0.42, 0.03)]).flat() }; },
  'mur nu': () => ({ pleins: [] }),
};
/** La forme exacte d'un radiateur, et autre chose : aucun lecteur de formes ne peut les séparer. Comptés à part. */
const JUMEAUX: Record<string, Faire> = {
  'jumeau : cheminée électrique': (h, _L, _f, x) => { const [l, bas] = [h.entre(0.9, 1.5), h.entre(0.15, 0.25)]; return { pleins: [bo(x(l), l, bas, bas + h.entre(0.42, 0.55), 0, h.entre(0.1, 0.15))] }; },
  'jumeau : table murale rabattue': (h, _L, _f, x) => { const [l, bas] = [h.entre(0.6, 0.9), h.entre(0.12, 0.25)]; return { pleins: [bo(x(l), l, bas, bas + 0.55, 0, h.entre(0.06, 0.11))] }; },
};
const SIENS: Record<string, string> = { 'vrai : panneau': 'panneau sous la fenêtre', 'vrai : convecteur': 'convecteur électrique', 'vrai : panneau ailleurs': 'panneau ailleurs', 'vrai : rideaux ouverts': 'rideaux ouverts' };
const st = () => useScanStore.getState();
function jouer(nom: string, cond: string, g: number, i: number) {
  const h = hasard(g);
  const p: any = piece(h);
  p.creux[0].v = [h.entre(0.88, 1.1), 2.15];
  const f = p.creux[0].u as D;
  let pose: any;
  if (nom in SIENS) pose = (VRAIS as any)[SIENS[nom]](h, p, f, i);
  else {
    const x = (l: number) => { const m = i % 3 ? (f[0] + f[1] - l) / 2 : p.L - f[1] > f[0] ? p.L - l - h.entre(0, 0.4) : h.entre(0, 0.4); return Math.max(0.02, Math.min(p.L - l - 0.02, m)); };
    pose = { ...P, ...JUMEAUX }[nom](h, p.L, f, x, i);
  }
  p.pleins.push(...pose.pleins);
  p.tissus.push(...(pose.tissus ?? []));
  for (const r of pose.rideau ?? []) p.tissus.push({ x: r.x, y: [r.bas, r.haut], z: r.z, pli: h.entre(0.02, 0.05), onde: h.entre(50, 110) });
  (globalThis as any).PIECE = p;
  const r = relever({ famille: 'radiateur', piece: p, apple: roomplanDe(p), ...(pose.objets?.length ? { objets: pose.objets } : {}), sien: () => false, juge: () => false } as any, h, cond);
  return { r, lui: pose.lui as B | undefined };
}
const brutDe = (r: any) => avecLesRadiateursLus(avecLesFacadesLues(avecLesHautsLus(r)));
/** Ce que tremble un mur, par carreau de vingt centimètres (mm) : au milieu du rang ; ce qu'en dit le lecteur ; ce que les carreaux ondulent entre eux. */
function tremble(cases: string, garde: (c: any) => boolean = () => true) {
  const cs = deplier(cases);
  const nu = nuDuMur(cs);
  if (!nu) return null;
  const t = new Map<string, number[]>();
  for (const c of cs) if (c.face === 0 && garde(c)) { const w = c.w - nu.a - nu.b * c.u; if (Math.abs(w) < 0.1) { const k = `${Math.floor(c.u / 0.2)},${Math.floor(c.v / 0.2)}`; t.set(k, [...(t.get(k) ?? []), ...Array(c.n).fill(w)]); } }
  const s = [...t.values()].filter((w) => w.length >= 25).map((w) => { const m = w.reduce((a, b) => a + b, 0) / w.length; return [Math.sqrt(w.reduce((a, b) => a + (b - m) ** 2, 0) / w.length), m]; });
  const med = (x: number[]) => +(1000 * ([...x].sort((a, b) => a - b)[x.length >> 1] ?? NaN)).toFixed(1);
  const moy = s.reduce((a, b) => a + b[1], 0) / s.length;
  return { lecteur: +(nu.tremble * 1000).toFixed(1), carreau: med(s.map((x) => x[0])), ondule: +(1000 * Math.sqrt(s.reduce((a, b) => a + (b[1] - moy) ** 2, 0) / s.length)).toFixed(1), carreaux: s.length, points: cs.reduce((a, c) => a + c.n, 0) };
}
test('juge', () => {
  const N = Number(process.env.N ?? 2);
  const G = Number(process.env.G ?? 500000);
  const dire = (x: string) => { if (process.env.SORTIE) appendFileSync(process.env.SORTIE, x + '\n'); else process.stdout.write(x + '\n'); };
  if (process.env.REEL) {
    const d = JSON.parse(readFileSync(process.env.REEL, 'utf8'));
    for (const m of d.points.devants) dire(`réel ${m.longueur.toFixed(2)} ${JSON.stringify(tremble(m.cases))} haut ${JSON.stringify(tremble(m.cases, (c) => c.v > 1.3))}`);
    const lu: any = brutDe({ ...d.releve, devants: d.points.devants, abords: d.points.abords });
    dire(`réel lu ${JSON.stringify(lu.radiateurs)}`);
  }
  const tous = [...Object.keys(SIENS), ...Object.keys(P), ...Object.keys(JUMEAUX)];
  const noms = process.env.CAS?.split(',') ?? tous;
  const [part, parts] = (process.env.PART ?? '0/1').split('/').map(Number);
  const taches = noms.flatMap((n) => (process.env.COND ?? 'reel').split(';').map((c) => [n, c]));
  taches.forEach(([nom, c], k) => {
    if (k % parts !== part) return;
    const t = { vrais: 0, faux: 0, rs: {} as Record<string, number>, ex: [] as string[], tr: [] as number[] };
    for (let i = 0; i < N; i++) {
      const g = G + 211 * i + 7919 * tous.indexOf(nom);
      const { r, lui } = jouer(nom, c, g, i);
      t.tr.push(tremble(r.brut.devants![2].cases)?.carreau ?? NaN);
      if (process.env.CALIBRER) { dire(`${nom} ${c} ${g} ${JSON.stringify(r.brut.devants!.map((d: any) => tremble(d.cases)))}`); continue; }
      st().reset();
      useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
      const lu: any = brutDe(r.brut);
      st().finalize(lu);
      const scene = buildScene(st().walls, st().openings, st().objects, { palette: MAQUETTE, showSurfaces: true, rooms: st().rooms } as any);
      const j = comparer(planRendu(st() as never, roomParts(st().walls, st().rooms as never) as never, scene, r.cap), lui);
      t.vrais += j.vrais; t.faux += j.faux;
      for (const x of lu.radiateurs ?? []) { const q = x.raison ?? 'posé'; t.rs[q] = (t.rs[q] ?? 0) + 1; if (!x.raison && j.faux) t.ex.push(`${g}${r.brut.objects!.length ? 'd' : ''}[${[x.a - x.de, x.bas, x.haut, x.avance].map((v: number) => v.toFixed(2)).join(' ')}]`); }
    }
    dire([nom, c, `justes ${t.vrais}`, `faux ${t.faux}/${N}`, JSON.stringify(t.rs), `tremble ${[...t.tr].sort((a, b) => a - b)[t.tr.length >> 1]}`, t.ex.slice(0, 8).join(' ')].join(' | '));
  });
}, 18_000_000);
