/** ESSAI, jamais fusionné : la façade coulissante, sur le simulateur et les formes du contre-expert. */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));
import { avecLesRetoursLus } from '../src/geometry/retours';
import * as RP from '../src/geometry/retoursPoses';
const marquerLesCoulissants: any = (RP as any).marquerLesCoulissants ?? ((x: any) => x);
import { BASE, devant, hasard, vide, type Hz, type Scene } from '../tools/juge/sim';
import { encombrer, PIEGES, VRAIS } from '../tools/juge/scenes';
type S = Scene & { porte?: [number, number]; n?: number };
const B = (s: Scene, u0: number, u1: number, v0: number, v1: number, w0: number, w1: number) => s.b.push({ u: [u0, u1], v: [v0, v1], w: [w0, w1] });
/** `n` panneaux sur deux rails dans [u, u+a], jusqu'à `haut`, bandeau de `bd` dans le plan de devant. */
const panneaux = (s: S, h: Hz, u: number, a: number, n: number, haut: number, o: { pas: [number, number]; bd: [number, number]; ep?: [number, number]; recul?: [number, number]; croise?: [number, number]; deborde?: [number, number]; bandeau?: boolean }) => {
  const cr = h.entre(...(o.croise ?? [0.02, 0.07])), e = h.entre(...(o.ep ?? [0.015, 0.035])), pas = h.entre(...o.pas), r = h.entre(...(o.recul ?? [0, 0.04])), bd = h.entre(...o.bd), l = (a + (n - 1) * cr) / n, d = h.nu() < 0.5 ? 0 : 1; const w1 = r + e + pas;
  for (let k = 0; k < n; k++) { const w = k % 2 === d ? w1 : r + e, x = u + k * (l - cr); B(s, x, Math.min(u + a, x + l), 0.015, haut - bd + 0.01, w - e, w); }
  if (o.bandeau !== false) B(s, u, u + a, haut - bd, haut, 0, w1 + h.entre(...(o.deborde ?? [0, 0.015]))); B(s, u, u + a, 0, 0.015, 0, w1); s.porte = [u, u + a]; s.n = n; return w1; };
const ou = (h: Hz, L: number, a: number) => [0, L - a, h.entre(0.1, Math.max(0.11, L - a - 0.1))][Math.floor(h.nu() * 3)];
/** Un linteau : le mur au-dessus de la baie, au nu ; la baie est creusée derrière. */
const OUI: Record<string, (h: Hz) => S> = {
  'facade 2 vantaux, toute hauteur': (h) => { const s: S = vide(h), a = h.entre(1.2, Math.min(2.4, s.L - 0.3)); panneaux(s, h, ou(h, s.L, a), a, 2, s.H, { pas: [0.025, 0.06], bd: [0.03, 0.1] }); return encombrer(s, h) as S; },
  'facade 3 vantaux, toute hauteur': (h) => { const s: S = vide(h, h.entre(3.2, 4.8)), a = h.entre(2.4, s.L - 0.2); panneaux(s, h, ou(h, s.L, a), a, 3, s.H, { pas: [0.025, 0.06], bd: [0.03, 0.1] }); return encombrer(s, h) as S; },
  'facade 2 vantaux, un miroir': (h) => { const s: S = vide(h), a = h.entre(1.2, Math.min(2.4, s.L - 0.3)), u = ou(h, s.L, a); panneaux(s, h, u, a, 2, s.H, { pas: [0.025, 0.06], bd: [0.03, 0.1] }); const p = s.b[0]; s.b.shift(); s.miroir = { u: p.u, v: p.v, w: [0, 0] }; return s; },
  'facade 2 vantaux sous un linteau (2,10)': (h) => { const s: S = vide(h), a = h.entre(1.2, Math.min(1.9, s.L - 0.8)), u = h.entre(0.3, s.L - a - 0.3); panneaux(s, h, u, a, 2, h.entre(2.04, 2.15), { pas: [0.025, 0.06], bd: [0.03, 0.06] }); return s; },
  'facade 2 vantaux, un entrouvert de 20-50': (h) => { const s: S = vide(h), a = h.entre(1.4, Math.min(2.4, s.L - 0.3)), u = ou(h, s.L, a); panneaux(s, h, u, a, 2, s.H, { pas: [0.025, 0.06], bd: [0.03, 0.1] }); const g = h.entre(0.2, 0.5), p = s.b[0]; p.u = [p.u[0] + g, p.u[1] + g]; s.creux = { u: [u, u + g], v: [0.02, s.H - 0.1], w: [-0.6, 0] }; return s; },
};
const NON: Record<string, (h: Hz) => S> = {
  'baie coulissante, verre rendu plein, toute hauteur': (h) => { const s: S = vide(h), a = h.entre(1.6, Math.min(2.6, s.L - 0.3)); panneaux(s, h, ou(h, s.L, a), a, 2, s.H, { pas: [0.035, 0.06], bd: [0.05, 0.12], ep: [0.04, 0.05], recul: [0, 0.03] }); return s; },
  'baie coulissante, verre rendu plein, 2,15 sous linteau': (h) => { const s: S = vide(h), a = h.entre(1.6, Math.min(2.6, s.L - 0.3)); panneaux(s, h, ou(h, s.L, a), a, 2, 2.15, { pas: [0.035, 0.06], bd: [0.05, 0.1], ep: [0.04, 0.05], recul: [0, 0.03] }); return s; },
  'baie coulissante, 2,15, coffre de volet roulant dessus': (h) => { const s: S = vide(h), a = h.entre(1.6, Math.min(2.6, s.L - 0.3)), u = ou(h, s.L, a); const w = panneaux(s, h, u, a, 2, 2.15, { pas: [0.035, 0.06], bd: [0.05, 0.1], ep: [0.04, 0.05], recul: [0, 0.03] }); B(s, u, u + a, 2.15, s.H, 0, h.nu() < 0.5 ? w + h.entre(0, 0.03) : h.entre(0.1, 0.22)); return s; },
  'baie coulissante, vantaux epais, verre a 2 cm du cadre': (h) => { const s: S = vide(h), a = h.entre(1.6, Math.min(2.6, s.L - 0.3)); panneaux(s, h, ou(h, s.L, a), a, 2, s.H, { pas: [0.035, 0.06], bd: [0.05, 0.12], ep: [0.04, 0.05], recul: [0, 0.03] }); for (const p of s.b.slice(0, 2)) { const [[u0, u1], [v0, v1], [w0, w1]] = [p.u, p.v, p.w]; for (const [x, y, z, t] of [[u0, u0 + 0.07, v0, v1], [u1 - 0.07, u1, v0, v1], [u0, u1, v0, v0 + 0.08], [u0, u1, v1 - 0.08, v1]]) B(s, x, y, z, t, w0, w1); p.w = [w0, w1 - 0.02]; } return s; },
  'baie coulissante, verre transparent, cadres seuls': (h) => { const s: S = vide(h), a = h.entre(1.6, Math.min(2.6, s.L - 0.3)), u = ou(h, s.L, a), m = u + a / 2; for (const [x, y, w] of [[u, m + 0.03, 0.05], [m - 0.03, u + a, 0.09]]) for (const [p, q, z, t] of [[x, x + 0.07, 0, s.H], [y - 0.07, y, 0, s.H], [x, y, 0, 0.08], [x, y, s.H - 0.1, s.H]]) B(s, p, q, z, t, w - 0.04, w); s.vitre = { u: [u, u + a], v: [0, s.H], w: [0, 0] }; s.porte = [u, u + a]; return s; },
  'panneaux japonais devant une baie': (h) => { const s: S = vide(h), n = h.nu() < 0.5 ? 2 : 3, a = Math.min(s.L - 0.2, n * h.entre(0.55, 0.65)); panneaux(s, h, ou(h, s.L, a), a, n, s.H, { pas: [0.02, 0.035], bd: [0.03, 0.05], ep: [0.004, 0.006], recul: [0.03, 0.1] }); return s; },
  'double porte battante toute hauteur, un vantail entrouvert de 2-8': (h) => { const s: S = vide(h), a = h.entre(1.2, 1.7), u = h.entre(0.1, s.L - a - 0.1), m = u + a / 2, ouv = h.entre(0.02, 0.08); B(s, m, u + a, 0.01, s.H - 0.03, 0, 0.012); for (let k = 0; k < 20; k++) B(s, u + (k * a) / 40, u + ((k + 1) * a) / 40, 0.01, s.H - 0.03, 0, 0.012 + (ouv * k) / 20); s.porte = [u, u + a]; return s; },
  'deux meubles au plafond, 3-6 cm de decalage, corniche': (h) => { const s: S = vide(h), a = h.entre(1.2, Math.min(2.2, s.L - 0.2)); panneaux(s, h, ou(h, s.L, a), a, 2, s.H, { pas: [0.03, 0.06], bd: [0.05, 0.12], croise: [0, 0.001], recul: [0, 0.15] }); return s; },
  'doublage de 3-7 sur la moitie, corniche au plafond': (h) => { const s: S = vide(h), m = s.L * h.entre(0.45, 0.55), d = h.entre(0.03, 0.07); B(s, 0, m, 0, s.H, 0, d); B(s, 0, s.L, s.H - h.entre(0.05, 0.12), s.H, 0, d + h.entre(0, 0.02)); s.porte = [0, s.L]; return s; },
  'rideau et voilage sur deux tringles, caisson': (h) => { const s: S = vide(h), a = h.entre(1.4, Math.min(2.6, s.L - 0.2)), u = ou(h, s.L, a), m = u + a * h.entre(0.45, 0.55), w = h.entre(0.06, 0.1); s.t.push({ u: [u, m], v: [0.02, s.H - 0.06], w: w + 0.05, pli: h.entre(0.004, 0.015), onde: h.entre(20, 60) }, { u: [m, u + a], v: [0.02, s.H - 0.06], w, pli: h.entre(0.002, 0.008), onde: h.entre(20, 50) }); B(s, u, u + a, s.H - 0.08, s.H, 0, w + 0.08); s.porte = [u, u + a]; return s; },
};
/** Ce qui se dresse d'équerre au mur sans être un bout de cloison. */
const DRESSE: Record<string, (h: Hz) => S> = {
  'porte toute hauteur (2,40) ouverte a 90': (h) => { const s: S = vide(h, undefined, h.entre(2.42, 2.5)), u = h.entre(0.6, s.L - 0.6); B(s, u, u + 0.04, 0.01, 2.4, 0.01, h.entre(0.73, 0.93)); return s; },
  'joue de meuble 2-4 toute hauteur': (h) => { const s: S = vide(h), u = h.entre(0.6, s.L - 0.6); B(s, u, u + h.entre(0.018, 0.04), 0, s.H, 0, h.entre(0.3, 0.6)); return s; },
  'joue epaisse 5-8 a 2-10 du plafond': (h) => { const s: S = vide(h), u = h.entre(0.6, s.L - 0.6); B(s, u, u + h.entre(0.05, 0.08), 0, s.H - h.entre(0.02, 0.1), 0, h.entre(0.3, 0.6)); return s; },
  'claustra, lames de 4 tous les 10-14': (h) => { const s: S = vide(h), n = 5, p = h.entre(0.1, 0.14), u = h.entre(0.4, s.L - n * p - 0.4); for (let k = 0; k < n; k++) B(s, u + k * p, u + k * p + 0.04, 0, s.H, 0, h.entre(0.3, 0.301)); return s; },
  'rideau de separation d equerre, au plafond': (h) => { const s: S = vide(h), u = h.entre(0.7, s.L - 0.7), pr = h.entre(0.3, 0.65); for (let k = 0; k < 16; k++) { const o = h.entre(0.01, 0.03) * Math.sin(k * 1.7); B(s, u + o - 0.01, u + o + 0.03, 0.02, s.H - 0.02, (k * pr) / 16, ((k + 1) * pr) / 16); } return s; },
  'bibliotheque etroite 20-28 de large, au plafond': (h) => { const s: S = vide(h), a = h.entre(0.12, 0.2), u = h.entre(0.6, s.L - 0.8); B(s, u, u + a, 0, s.H - h.entre(0, 0.05), 0, h.entre(0.25, 0.4)); return s; },
};
const REG = { net: { ...BASE, flou: 0 }, base: BASE, 'flou 1 derive 2': { ...BASE, flou: 1, derive: 0.02 }, 'scan court': { ...BASE, images: 12 }, 'derive 4': { ...BASE, derive: 0.04 }, '8 images': { ...BASE, images: 8 }, '16 images': { ...BASE, images: 16 } } as Record<string, typeof BASE>;
it('coulissants', () => {
  const N = Number(process.env.N ?? 3), G = Number(process.env.G ?? 1); const out: any = {};
  const jeu = (genre: string, F: Record<string, (h: Hz) => S>) => Object.entries(F).forEach(([nom, f], c) => Object.entries(REG).forEach(([m, r]) => { if (process.env.F && !new RegExp(process.env.F).test(`${genre} ${nom}`)) return; const t = (out[`${genre} ${nom} | ${m}`] = { n: 0, lues: 0, marquees: 0, panneaux: 0, faux: 0, juste: 0, vus: 0, pan: {} as any });
    for (let i = 0; i < N; i++) { const h = hasard(G * 100003 + c * 977 + i * 31 + genre.length); const s = f(h); const d: any = devant(s, h, r); const p = s.porte; const z = (x: number) => x - s.cadre.d0 + h.bruit(0.04);
      const dr: any = p ? { id: 'p', type: 'door', a: { x: z(p[0]), z: 0 }, b: { x: z(p[1]), z: 0 }, height: 2.1, yCenter: 1 } : null; d.place = [d.longueur / 2, 0, 1, 0]; if (dr) d.baies = [[dr.a.x * 1000, dr.b.x * 1000]];
      const lu: any = avecLesRetoursLus({ devants: [d] } as never); const fa = lu.retours[0].facades ?? [], re = lu.retours[0].retours; t.n++; const v = s.vrai; const bon = (x: any) => !!v && Math.abs(x.de + s.cadre.d0 - v.de) < 0.06 && Math.abs(x.a + s.cadre.d0 - v.a) < 0.06 && Math.abs(x.avance - v.av) < 0.05; if (re.some(bon)) t.juste++; if (re.some((x: any) => !bon(x))) t.faux++; if (re.length) t.vus++; if (fa.length) { t.lues++; t.pan[fa[0].panneaux] = (t.pan[fa[0].panneaux] ?? 0) + 1; }
      const o: any = dr && marquerLesCoulissants([dr], lu.retours)[0]; if (o?.glisse) { t.marquees++; if (o.glisse === s.n) t.panneaux++; } } }));
  jeu('OUI', OUI); jeu('NON', NON); jeu('DRESSE', DRESSE); jeu('PIEGE', PIEGES as never); jeu('VRAI', VRAIS as never);
  require('fs').writeFileSync(process.env.SORTIE!, JSON.stringify(out));
}, 5000000);
