import { vide, type Hz, type Scene } from './sim';
const B = (s: Scene, u0: number, u1: number, v0: number, v1: number, w0: number, w1: number) => s.b.push({ u: [u0, u1], v: [v0, v1], w: [w0, w1] });
const ang = (h: Hz, L: number, a: number): [number, number] => { const p = h.nu(); if (p < 0.3) return [0, a]; if (p < 0.6) return [L - a, L]; const u = h.entre(0.35, Math.max(0.36, L - a - 0.35)); return [u, u + a]; };
const T = (s: Scene, u: [number, number], v: [number, number], w: number, pli: number, onde: number) => s.t.push({ u, v, w, pli, onde });
/** Un lit, un canape, un bureau devant : le bas du mur se cache. */
export const encombrer = (s: Scene, h: Hz) => { if (h.nu() < 0.6) { const a = h.entre(0.9, 1.9), u = h.entre(0, Math.max(0.05, s.L - a)); B(s, u, u + a, 0, h.entre(0.45, 0.85), h.entre(0.02, 0.15), h.entre(0.7, 1)); } return s; };
export const VRAIS: Record<string, (h: Hz) => Scene> = {
  gaine: (h) => { const s = vide(h), a = h.entre(0.2, 0.6), d = h.entre(0.12, 0.32), g = h.nu() < 0.5; B(s, g ? 0 : s.L - a, g ? a : s.L, 0, s.H, 0, d); s.vrai = { de: g ? 0 : s.L - a, a: g ? a : s.L, av: d, type: 'saillie' }; return s; },
  saillie: (h) => { const s = vide(h), a = h.entre(0.2, 0.6), d = h.entre(0.08, 0.32), u = h.entre(0.35, s.L - a - 0.35); B(s, u, u + a, 0, s.H, 0, d); s.vrai = { de: u, a: u + a, av: d, type: 'saillie' }; return s; },
  doublage: (h) => { const s = vide(h), u = h.entre(0.9, s.L - 0.9), d = h.entre(0.06, 0.2), g = h.nu() < 0.5; B(s, g ? 0 : u, g ? u : s.L, 0, s.H, 0, d); s.vrai = { de: g ? 0 : u, a: g ? u : s.L, av: d, type: 'saillie' }; return s; },
  refend: (h) => { const s = vide(h), e = h.entre(0.07, 0.16), d = h.entre(0.2, 0.6), u = h.entre(0.5, s.L - 0.6); B(s, u, u + e, 0, s.H, 0, d); s.vrai = { de: u, a: u + e, av: d, type: 'refend' }; return s; },
  niche: (h) => { const s = vide(h), a = h.entre(0.5, 1.2), d = h.entre(0.1, 0.35), u = h.entre(0.35, s.L - a - 0.35); s.creux = { u: [u, u + a], v: [0, s.H], w: [-d, 0] }; s.vrai = { de: u, a: u + a, av: -d, type: 'saillie' }; return s; },
};
export const PIEGES: Record<string, (h: Hz) => Scene> = {
  'mur nu': (h) => vide(h),
  'armoire a 5-15 cm du plafond, 55-65 de fond': (h) => { const s = vide(h), [u, a] = ang(h, s.L, h.entre(0.8, 1.8)); B(s, u, a, 0, s.H - h.entre(0.05, 0.15), 0, h.entre(0.55, 0.65)); return s; },
  'colonne etroite au plafond (L 20-31, P 30-60)': (h) => { const s = vide(h), [u, a] = ang(h, s.L, h.entre(0.2, 0.31)); B(s, u, a, 0.08, s.H - h.entre(0, 0.1), 0, h.entre(0.3, 0.6)); return s; },
  'meuble a portes peu profond (28-32) au plafond': (h) => { const s = vide(h), [u, a] = ang(h, s.L, h.entre(0.4, 1.6)); B(s, u, a, 0, s.H - h.entre(0.02, 0.12), 0, h.entre(0.28, 0.32)); return s; },
  'bibliotheque ouverte 28 cm, haut a 3-13 cm': (h) => { const s = vide(h), [u, a] = ang(h, s.L, h.entre(0.8, 1.8)), t = s.H - h.entre(0.03, 0.13), d = 0.28; for (let k = 0; k <= 6; k++) B(s, u, a, k * (t - 0.03) / 6, k * (t - 0.03) / 6 + 0.02, 0, d); for (let x = u; x <= a + 0.01; x += (a - u) / 2) B(s, Math.min(x, a - 0.02), Math.min(x, a - 0.02) + 0.02, 0, t, 0, d); for (let k = 0; k < 6; k++) for (let x = u; x < a - 0.05; x += 0.2) if (h.nu() < 0.9) B(s, x, Math.min(a, x + 0.2), k * t / 6, k * t / 6 + h.entre(0.2, 0.34), 0, d - h.entre(0.01, 0.08)); return s; },
  'colonne de cuisine 60x60': (h) => { const s = vide(h), [u, a] = ang(h, s.L, h.entre(0.58, 0.62)); B(s, u, a, 0.1, h.nu() < 0.5 ? h.entre(2, 2.2) : s.H, 0, h.entre(0.56, 0.62)); return s; },
  'cuisine : meubles hauts, bas, credence': (h) => { const s = vide(h), a = h.entre(1.2, 2.4), u = h.entre(0, s.L - a); B(s, u, u + a, 0, 0.9, 0, 0.6); B(s, u, u + a, 1.4, h.nu() < 0.4 ? s.H : 2.15, 0, 0.35); return s; },
  'refrigerateur encastre, joue au plafond': (h) => { const s = vide(h), [u, a] = ang(h, s.L, 0.64); B(s, u, a, 0.05, 1.8, 0, 0.6); B(s, u, a, 1.82, s.H, 0, 0.58); B(s, u, u + 0.02, 0, s.H, 0, 0.62); B(s, a - 0.02, a, 0, s.H, 0, 0.62); return s; },
  'radiateur vertical': (h) => { const s = vide(h), a = h.entre(0.35, 0.6), u = h.entre(0.3, s.L - a - 0.3); B(s, u, u + a, 0.15, h.entre(1.8, 2.15), 0.04, h.entre(0.09, 0.14)); return s; },
  'porte ouverte contre le mur': (h) => { const s = vide(h), a = h.entre(0.73, 0.83), [u, b] = ang(h, s.L, a), w = h.entre(0.03, 0.12); B(s, u, b, 0.01, 2.04, w, w + 0.04); return s; },
  'porte toute hauteur ouverte (2,40)': (h) => { const s = vide(h, undefined, 2.45), a = h.entre(0.73, 0.83), [u, b] = ang(h, s.L, a), w = h.entre(0.03, 0.12); B(s, u, b, 0.01, 2.4, w, w + 0.04); return s; },
  'coulissante en applique': (h) => { const s = vide(h), a = h.entre(0.8, 0.95), u = h.entre(0.2, s.L - a - 0.2); B(s, u, u + a, 0.01, 2.1, 0.03, 0.07); B(s, Math.max(0, u - 0.4), Math.min(s.L, u + a + 0.4), 2.08, 2.16, 0, 0.09); return s; },
  'placard coulissant toute hauteur (2 vantaux)': (h) => { const s = vide(h), a = h.entre(1.4, 2.4), u = h.nu() < 0.5 ? 0 : s.L - a, m = u + a / 2, d = h.entre(0.035, 0.07); const g = h.nu() < 0.5; B(s, g ? u : m, g ? m : u + a, 0.02, s.H - 0.02, 0, d); return s; },
  'rideau pousse, sans fenetre au releve': (h) => { const s = vide(h), [u, a] = ang(h, s.L, h.entre(0.2, 0.5)); T(s, [u, a], [0.03, s.H - h.entre(0.02, 0.12)], h.entre(0.09, 0.16), h.entre(0.02, 0.05), h.entre(40, 110)); return s; },
  'voilage tendu devant un mur': (h) => { const s = vide(h), a = h.entre(0.5, 1.8), u = h.entre(0.1, s.L - a - 0.1); T(s, [u, u + a], [0.02, s.H - 0.03], h.entre(0.07, 0.14), h.entre(0.004, 0.012), h.entre(20, 50)); return s; },
  'miroir en pied / armoire miroir': (h) => { const s = vide(h), a = h.entre(0.6, 1.8), u = h.entre(0.1, s.L - a - 0.1); s.miroir = { u: [u, u + a], v: [0.02, h.nu() < 0.5 ? 2 : s.H - 0.02], w: [0, 0] }; B(s, h.entre(0, 1), h.entre(1.5, 2.5), 0, h.entre(0.5, 1), h.entre(0.3, 0.6), 1.1); return s; },
  'baie vitree toute hauteur': (h) => { const s = vide(h), a = h.entre(1.2, 2.2), u = h.entre(0.1, s.L - a - 0.1); s.vitre = { u: [u, u + a], v: [0, s.H - 0.1], w: [0, 0] }; s.baies = h.nu() < 0.8 ? [[u, u + a]] : []; return s; },
  'cheminee : tablette et foyer': (h) => { const s = vide(h), a = h.entre(1.1, 1.5), u = h.entre(0.4, s.L - a - 0.4); B(s, u, u + 0.2, 0, 1.05, 0, 0.3); B(s, u + a - 0.2, u + a, 0, 1.05, 0, 0.3); B(s, u - 0.05, u + a + 0.05, 1.05, 1.12, 0, 0.36); B(s, u + 0.2, u + a - 0.2, 0.75, 1.05, 0, 0.28); return s; },
  'escalier contre le mur': (h) => { const s = vide(h); const n = 12, p = Math.min(0.25, s.L / n); for (let k = 0; k < n; k++) B(s, k * p, (k + 1) * p, 0, Math.min(s.H, (k + 1) * 0.19), 0, 0.85); return s; },
  'sous un escalier (limon plein)': (h) => { const s = vide(h); for (let k = 0; k < 14; k++) B(s, k * 0.2, (k + 1) * 0.2, Math.min(s.H - 0.05, 0.6 + k * 0.17), s.H, 0, 0.8); return s; },
  'sous-pente perpendiculaire (pied-droit)': (h) => { const s = vide(h, undefined, 2.5); s.pente = { v0: h.entre(1, 1.6), w0: 0, tan: h.entre(0.7, 1.5) }; return s; },
  'mur courbe (fleche 6-15)': (h) => { const s = vide(h, h.entre(2.6, 3.4)); const fl = h.entre(0.06, 0.15); s.arc = { r: (s.L * s.L / 4 + fl * fl) / (2 * fl) }; return s; },
  'cartons / valises empiles': (h) => { const s = vide(h), a = h.entre(0.4, 0.6), [u, b] = ang(h, s.L, a); let v = 0; while (v < 2) { const e = h.entre(0.3, 0.5); B(s, u + h.entre(0, 0.05), b - h.entre(0, 0.05), v, v + e, 0, h.entre(0.3, 0.5)); v += e; } return s; },
  'mur vu en deux fois, bout par bout': (h) => { const s = vide(h, h.entre(3.4, 5.5)); const m = s.L * h.entre(0.4, 0.6); s.zone = (p) => (p % 2 === 0 ? [0.4, m - 0.5] : [m + 0.5, s.L - 0.4]); return s; },
};
