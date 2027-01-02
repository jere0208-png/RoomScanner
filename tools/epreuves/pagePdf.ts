/**
 * CE QU'UNE FEUILLE DU PDF MONTRE VRAIMENT, relu dans son dessin et dans
 * l'ordre où il se peint : un trait que le fond blanc d'un chiffre recouvre ne
 * barre rien, un texte que le disque d'un appareil recouvre ne se lit plus.
 *
 * Une épreuve qui relisait les seuls mots ne voyait pas « Plante verte » barrée
 * par les appareils pâles de l'autre face : aucun mot ne touchait un autre mot.
 */
import { largeurDuTexte } from '../../src/export/pdf';

export interface Pt { x: number; y: number }
export interface Boite { x0: number; x1: number; y0: number; y1: number }
export interface MotPdf extends Boite { mot: string; corps: number; gras: boolean; encre: string; debout: boolean; rang: number }
export interface TraitPdf { pts: Pt[]; w: number; encre: string; tirets: boolean; rang: number }
interface Aplat { pts: Pt[]; rang: number }
export interface FeuillePdf { mots: MotPdf[]; traits: TraitPdf[]; aplats: Aplat[] }

const SIGNES: Record<string, string> = { '\x80': '€', '\x85': '…', '\x91': '‘', '\x92': '’', '\x93': '“', '\x94': '”', '\x96': '–', '\x97': '—', '\x9c': 'œ' };
const hex = (r: string, g: string, b: string) => '#' + [r, g, b].map((v) => Math.round(+v * 255).toString(16).padStart(2, '0')).join('').toUpperCase();

/** Chaque feuille d'un PDF non compressé. */
export const feuillesDuPdf = (o: Uint8Array): FeuillePdf[] =>
  Buffer.from(o).toString('latin1').split('stream\n').filter((_, i) => i % 2 === 1).map(lireLaFeuille);

export function lireLaFeuille(flux: string): FeuillePdf {
  const f: FeuillePdf = { mots: [], traits: [], aplats: [] };
  flux.split('\n').forEach((op, rang) => {
    const t = op.match(/^BT \/(F\d) ([\d.]+) Tf ([\d.]+) ([\d.]+) ([\d.]+) rg ([-\d.]+) ([-\d.]+) [-\d.]+ [-\d.]+ ([-\d.]+) ([-\d.]+) Tm \(((?:[^()\\]|\\.)*)\) Tj/);
    if (t) {
      const mot = t[10].replace(/\\(.)/g, '$1').replace(/[\x80-\x9f]/g, (c) => SIGNES[c] ?? c);
      if (!mot.trim()) return;
      const [corps, gras, c, s, x, y] = [+t[2], t[1] === 'F2', +t[6], +t[7], +t[8], +t[9]];
      const l = largeurDuTexte(mot, corps, gras);
      const [bas, haut] = [/[gjpqyç;()]/.test(mot) ? -0.2 * corps : /,/.test(mot) ? -0.14 * corps : 0, 0.72 * corps];
      const coins = [[0, bas], [l, bas], [0, haut], [l, haut]].map(([u, v]) => ({ x: x + c * u - s * v, y: y + s * u + c * v }));
      const [xs, ys] = [coins.map((p) => p.x), coins.map((p) => p.y)];
      f.mots.push({
        mot, corps, gras, rang, encre: hex(t[3], t[4], t[5]), debout: Math.abs(c) < 0.5,
        x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys),
      });
      return;
    }
    const contours = [...op.matchAll(/([-\d.]+ [-\d.]+ m(?: [-\d.]+ [-\d.]+ l)+)/g)].map((m) =>
      [...m[1].matchAll(/([-\d.]+) ([-\d.]+) [ml]/g)].map((p) => ({ x: +p[1], y: +p[2] })),
    );
    if (contours.length === 0 || / W\*? n$/.test(op)) return;
    const fin = op.replace(/ Q$/, '').match(/ ([bfsS])\*?$/)?.[1];
    const plein = (fin === 'b' || fin === 'f') && !/\/GA\d gs/.test(op);
    // À trous (pair-impair), un aplat ne se réduit pas à ses contours : il ne cache rien ici.
    if (plein && contours.length === 1) f.aplats.push({ pts: contours[0], rang });
    const stylo = op.match(/([\d.]+) ([\d.]+) ([\d.]+) RG ([\d.]+) w/);
    if (fin !== 'f' && stylo) {
      for (const c of contours) {
        f.traits.push({ pts: fin === 'S' ? c : [...c, c[0]], w: +stylo[4], encre: hex(stylo[1], stylo[2], stylo[3]), tirets: /\[[\d.]/.test(op), rang });
      }
    }
  });
  return f;
}

const dans = (p: Pt, pts: Pt[]) => {
  let d = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [a, b] = [pts[i], pts[j]];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) d = !d;
  }
  return d;
};

/** Les traits qu'on voit passer dans un mot, et les mots qui le recouvrent. */
export function ceQuiBarre(f: FeuillePdf, m: MotPdf, jeu = 0.3): { traits: TraitPdf[]; mots: MotPdf[] } {
  const b = { x0: m.x0 + jeu, x1: m.x1 - jeu, y0: m.y0 + jeu, y1: m.y1 - jeu };
  const ici = (p: Pt) => p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1;
  const traits = f.traits.filter((t) => {
    for (let i = 1; i < t.pts.length; i++) {
      const [a, z] = [t.pts[i - 1], t.pts[i]];
      if (Math.max(a.x, z.x) < b.x0 || Math.min(a.x, z.x) > b.x1 || Math.max(a.y, z.y) < b.y0 || Math.min(a.y, z.y) > b.y1) continue;
      const n = Math.max(1, Math.ceil(Math.hypot(z.x - a.x, z.y - a.y) / 0.4));
      for (let k = 0; k <= n; k++) {
        const p = { x: a.x + ((z.x - a.x) * k) / n, y: a.y + ((z.y - a.y) * k) / n };
        if (ici(p) && !f.aplats.some((q) => q.rang > t.rang && dans(p, q.pts))) return true;
      }
    }
    return false;
  });
  const mots = f.mots.filter((o) => o !== m && o.x0 + jeu < b.x1 && o.x1 - jeu > b.x0 && o.y0 + jeu < b.y1 && o.y1 - jeu > b.y0);
  return { traits, mots };
}

/** Un mot dont un aplat peint après lui cache une part. */
export const estCache = (f: FeuillePdf, m: MotPdf): boolean =>
  f.aplats.some((q) => q.rang > m.rang && [0.1, 0.3, 0.5, 0.7, 0.9].some((u) => dans({ x: m.x0 + (m.x1 - m.x0) * u, y: (m.y0 + m.y1) / 2 }, q.pts)));
