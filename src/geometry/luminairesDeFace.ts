/**
 * UN LUMINAIRE, VU DE FACE — pour l'élévation d'un mur.
 *
 * Le dessin n'est pas refait à la main : il se tire du modèle 3D (`luminaires3d`),
 * face par face, d'arrière en avant. L'applique choisie est donc la même au mur,
 * dans la maquette et dans la visite, et un modèle de plus n'a rien à redessiner.
 */
import { PAR_SOMMET, RENDU } from './modeles3d';
import type { LuminaireComplet } from './luminaires';
import { fabriquerLuminaire } from './luminaires3d';

export interface AplatDeFace {
  couleur: string;
  opacite: number;
  /** Trois points par triangle, en centimètres, `y` vers le HAUT. */
  triangles: number[];
}
export interface LuminaireDeFace {
  aplats: AplatDeFace[];
  /** Son emprise (cm). */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

const cache = new Map<string, LuminaireDeFace>();
const TONS = 24;

export function luminaireDeFace(l: LuminaireComplet): LuminaireDeFace {
  const cle = JSON.stringify(l);
  const deja = cache.get(cle);
  if (deja) return deja;
  const faces: { z: number; couleur: string; opacite: number; p: number[] }[] = [];
  const b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
  for (const g of fabriquerLuminaire(l).groupes) {
    const allume = RENDU[g.mat].code === RENDU.lumiere.code;
    // Ce qui éclaire se peint d'une seule clarté : celle de chaque sommet ferait
    // ici des bandes, une par rangée de triangles.
    let clarte = 0;
    for (let k = 6; k < g.v.length; k += PAR_SOMMET) clarte += (g.v[k] * PAR_SOMMET) / g.v.length;
    const teinte = [1, 3, 5].map((i) => parseInt(g.couleur.slice(i, i + 2), 16));
    for (let t = 0; t < g.i.length; t += 3) {
      const s = [0, 1, 2].map((k) => g.i[t + k] * PAR_SOMMET);
      const m = (o: number) => (g.v[s[0] + o] + g.v[s[1] + o] + g.v[s[2] + o]) / 3;
      const p = s.flatMap((k) => [g.v[k], g.v[k + 1]]);
      const aire = (p[2] - p[0]) * (p[5] - p[1]) - (p[4] - p[0]) * (p[3] - p[1]);
      // De dos, ou par la tranche : rien à voir d'ici.
      if (aire <= 1e-4) continue;
      // Éclairé d'en haut à gauche, comme les autres appareils de cette vue.
      const jour = allume ? Math.max(0.97, clarte) : 0.8 + 0.2 * Math.max(0, m(5)) + 0.12 * m(4) - 0.08 * m(3);
      const ton = Math.round(Math.min(1.08, jour) * TONS) / TONS;
      const c = teinte.map((x) => Math.min(255, Math.round(x * ton)));
      faces.push({
        z: m(2),
        couleur: `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`,
        opacite: g.mat === 'verre' ? 0.35 : 1,
        p: p.map((x) => Math.round(x * 100) / 100),
      });
      for (let k = 0; k < 6; k += 2) {
        b.x0 = Math.min(b.x0, p[k]); b.x1 = Math.max(b.x1, p[k]);
        b.y0 = Math.min(b.y0, p[k + 1]); b.y1 = Math.max(b.y1, p[k + 1]);
      }
    }
  }
  faces.sort((p, q) => p.z - q.z);
  const aplats: AplatDeFace[] = [];
  for (const f of faces) {
    const d = aplats[aplats.length - 1];
    if (d && d.couleur === f.couleur && d.opacite === f.opacite) d.triangles.push(...f.p);
    else aplats.push({ couleur: f.couleur, opacite: f.opacite, triangles: [...f.p] });
  }
  const out = { aplats, ...b };
  if (cache.size > 60) cache.clear();
  cache.set(cle, out);
  return out;
}
