/**
 * DES PIÈCES AU HASARD — celles qu'aucun de nous n'aurait dessinées. À graine
 * fixe : la même graine rend la même pièce, donc un défaut se rejoue.
 * Formes (d'équerre, en L, en T, en U, en biais, rondes), hauteurs de 2,05 à
 * 5,5 m, sous-pentes, meubles rangés ou en vrac, appareils au plafond, noms
 * absents ou inconnus.
 */
import type { CeilingKind } from '../../src/geometry/ceiling';
import { catalogItem } from '../../src/geometry/catalogue';
import type { Pt } from '../../src/geometry/floorplan';
import type { LogementDuBanc, PieceDuBanc } from './logements';

export const alea = (graine: number) => {
  let a = (graine * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const MEUBLES: Record<string, string[]> = {
  sejour: ['canape3', 'canape2', 'canapeAngle', 'tableBasse', 'tableRepas', 'tableRonde', 'tableOvale', 'tableExtensible', 'meubleTv', 'buffet', 'biblio', 'vitrine', 'fauteuil', 'cheminee', 'tableauMural', 'piano', 'bureau', 'armoire'],
  cuisine: ['meubleBas', 'meubleBas80', 'meubleBas120', 'evier', 'plaque', 'frigo', 'meubleHaut', 'meubleHaut40', 'hotte', 'colonneFour', 'ilot', 'ilotRepas', 'tableRepas', 'tableHaute', 'lv'],
  chambre: ['lit140', 'lit160', 'lit90', 'chevet', 'chevet', 'armoire', 'armoireCoulissante', 'commode', 'bureau', 'dressing', 'coiffeuse', 'fauteuil', 'biblio'],
  sdb: ['douche', 'baignoire', 'baignoireDouche', 'meubleVasque', 'doubleVasque', 'lavabo', 'wc', 'll', 'colonneSdb', 'doucheItalienne'],
  bureau: ['bureau', 'bureau160', 'bureauAngle', 'ecran', 'armoireBureau', 'biblio', 'fauteuilBureau', 'caisson', 'canape2'],
  service: ['armoire2p', 'dressing', 'etagereMetal', 'etabli', 'll', 'sl', 'congelateur', 'ballonThermo', 'voiture', 'velo', 'bacLaver'],
  passage: ['console', 'meubleChaussures', 'miroir', 'portemanteau', 'bancEntree', 'armoire2p'],
};
const NOMS: [string, string, [number, number]][] = [
  ['Séjour', 'sejour', [12, 60]], ['Salon', 'sejour', [9, 45]], ['Salle à manger', 'sejour', [8, 30]], ['Séjour-cuisine', 'sejour', [16, 70]], ['Pièce 3', 'sejour', [8, 40]],
  ['Cuisine', 'cuisine', [4, 25]], ['Chambre', 'chambre', [6, 30]], ['Chambre 2', 'chambre', [6, 20]], ['Chambre enfant', 'chambre', [6, 18]], ['', 'chambre', [6, 25]],
  ['Salle de bains', 'sdb', [2.5, 14]], ['Salle d’eau', 'sdb', [1.8, 9]], ['WC', 'sdb', [0.9, 3]], ['Bureau', 'bureau', [4, 22]],
  ['Entrée', 'passage', [1.5, 12]], ['Couloir', 'passage', [1.5, 14]], ['Escalier', 'passage', [2, 9]], ['Palier', 'passage', [1.5, 10]],
  ['Dressing', 'service', [2, 14]], ['Buanderie', 'service', [2, 12]], ['Cellier', 'service', [1, 8]], ['Garage', 'service', [12, 45]], ['Cave', 'service', [4, 30]], ['Atelier', 'service', [8, 45]], ['Placard', 'service', [0.8, 3]],
  ['Terrasse', 'passage', [6, 40]], ['Balcon', 'passage', [2, 10]], ['Loft', 'sejour', [40, 120]], ['Pièce', 'sejour', [5, 40]],
];

export function pieceAuHasard(graine: number): { l: LogementDuBanc; p: PieceDuBanc } {
  const r = alea(graine);
  const entre = (a: number, b: number) => a + (b - a) * r();
  const parmi = <T>(t: readonly T[]): T => t[Math.floor(r() * t.length)];
  const [nom, genre, [min, max]] = parmi(NOMS);
  const aire = Math.exp(entre(Math.log(min), Math.log(max)));
  const long = nom === 'Couloir' || nom === 'Balcon' ? entre(2, 6) : Math.exp(entre(0, Math.log(2.3)));
  const L = Math.max(0.85, Math.sqrt(aire * long));
  const l = Math.max(0.8, aire / L);
  const [X, Z] = r() < 0.5 ? [L, l] : [l, L];
  const k = () => entre(0.35, 0.65);
  const forme = r();
  let pts: [number, number][];
  if (forme < 0.5 || Math.min(X, Z) < 1.6) pts = [[0, 0], [X, 0], [X, Z], [0, Z]];
  else if (forme < 0.68) { const [a, b] = [X * k(), Z * k()]; pts = [[0, 0], [X, 0], [X, b], [a, b], [a, Z], [0, Z]]; }
  else if (forme < 0.74) { const [a, b, c] = [X * entre(0.2, 0.35), X * entre(0.6, 0.8), Z * k()]; pts = [[0, 0], [X, 0], [X, c], [b, c], [b, Z], [a, Z], [a, c], [0, c]]; }
  else if (forme < 0.79) { const [a, b, c] = [X * entre(0.25, 0.4), X * entre(0.6, 0.75), Z * entre(0.35, 0.6)]; pts = [[0, 0], [X, 0], [X, Z], [b, Z], [b, c], [a, c], [a, Z], [0, Z]]; }
  else if (forme < 0.86) pts = [[0, 0], [X, 0], [X, Z * entre(0.55, 0.9)], [0, Z]];
  else if (forme < 0.9) pts = [[0, 0], [X * 1.3, 0], [0, Z * 1.3]];
  else if (forme < 0.95) pts = Array.from({ length: 16 }, (_, i) => [X / 2 + (X / 2) * Math.cos((i * Math.PI) / 8), Z / 2 + (Z / 2) * Math.sin((i * Math.PI) / 8)]);
  else { const c = Math.min(X, Z) * entre(0.2, 0.4); pts = [[c, 0], [X, 0], [X, Z], [0, Z], [0, c]]; }
  const contour: Pt[] = pts.map(([x, z]) => ({ x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 }));
  const n = contour.length;
  const cote = (i: number) => { const [a, b] = [contour[i], contour[(i + 1) % n]]; const d = Math.hypot(b.x - a.x, b.z - a.z); return { a, b, d, u: { x: (b.x - a.x) / d, z: (b.z - a.z) / d } }; };
  const h = parmi([2.5, 2.5, 2.5, 2.4, 2.6, 2.7, 2.2, 2.05, 3, 3.3, 4.2, 5.5]);

  const trous = (combien: number, large: () => number): [number, number, number, number][] =>
    Array.from({ length: combien }, () => {
      const c = cote(Math.floor(r() * n));
      const w = large();
      if (c.d < w + 0.3) return null;
      const t = entre(0.1, c.d - w - 0.1);
      return [c.a.x + c.u.x * t, c.a.z + c.u.z * t, c.a.x + c.u.x * (t + w), c.a.z + c.u.z * (t + w)] as [number, number, number, number];
    }).filter((x): x is [number, number, number, number] => !!x);

  // Les meubles : contre un mur, dos au mur, ou au milieu ; sans se traverser, sauf un sur dix.
  const meubles: [string, number, number, number][] = [];
  const pris: { x: number; z: number; r: number }[] = [];
  const vide = r() < 0.18;
  const essais = vide ? 0 : Math.round(entre(2, Math.min(12, 3 + aire / 2.5)));
  // Une cuisine est une RANGÉE, pas des meubles semés : c'est elle qu'on trouve dans un séjour ouvert.
  if (!vide && (/^(Séjour-cuisine|Loft)$/.test(nom) || (nom === 'Cuisine' && r() < 0.5))) {
    const c = cote(Math.floor(r() * n));
    const suite = [parmi(['meubleBas', 'meubleBas80', 'meubleBas120']), 'evier', ...(r() < 0.5 ? ['lv'] : []), 'plaque', 'meubleBas', 'frigo'].map((cle) => [cle, catalogItem(cle)!] as const);
    let t = entre(0.05, Math.max(0.06, c.d - suite.reduce((q, [, m]) => q + m.w, 0)));
    for (const [cle, m] of suite) {
      if (t + m.w > c.d - 0.05) break;
      const [x, z] = [c.a.x + c.u.x * (t + m.w / 2) - c.u.z * (m.d / 2 + 0.02), c.a.z + c.u.z * (t + m.w / 2) + c.u.x * (m.d / 2 + 0.02)];
      meubles.push([cle, x, z, (Math.atan2(c.u.z, c.u.x) * 180) / Math.PI]);
      pris.push({ x, z, r: Math.max(m.w, m.d) / 2 });
      t += m.w;
    }
  }
  for (let i = 0; i < essais; i++) {
    // Une cuisine ouverte a souvent un îlot ; une chambre d'enfants, deux lits.
    const cle = i === 0 && /^(Séjour-cuisine|Loft)$/.test(nom) && r() < 0.5 ? 'ilotRepas' : i < 2 && nom === 'Chambre enfant' && r() < 0.6 ? 'lit90' : parmi(MEUBLES[genre]);
    const m = catalogItem(cle);
    if (!m) throw new Error(`Meuble inconnu : ${cle}`);
    const milieu = /^(table|ilot|voiture)/.test(cle) && r() < 0.75;
    const c = cote(Math.floor(r() * n));
    let [x, z, a] = [0, 0, 0];
    if (milieu) [x, z, a] = [entre(0.2, 0.8) * X, entre(0.2, 0.8) * Z, r() < 0.85 ? parmi([0, 90]) : entre(0, 180)];
    else {
      if (c.d < m.w + 0.05) continue;
      const t = entre(m.w / 2, c.d - m.w / 2);
      [x, z] = [c.a.x + c.u.x * t - c.u.z * (m.d / 2 + 0.02), c.a.z + c.u.z * t + c.u.x * (m.d / 2 + 0.02)];
      a = (Math.atan2(c.u.z, c.u.x) * 180) / Math.PI;
    }
    const rayon = Math.max(m.w, m.d) / 2;
    const auMur = (m.base ?? 0) > 1;
    if (!auMur && r() > 0.1 && pris.some((q) => Math.hypot(q.x - x, q.z - z) < (q.r + rayon) * 0.85)) continue;
    if (!auMur) pris.push({ x, z, r: rayon });
    meubles.push([cle, x, z, a]);
  }
  const plafond: [CeilingKind, number, number][] = [];
  // Un ventilateur a ses pales : jamais dans un placard.
  if (r() < 0.35) plafond.push([parmi(['vmc', 'daaf', 'vmc', Math.min(X, Z) > 2.6 ? 'ventilateur' : 'daaf'] as const), entre(0.15, 0.85) * X, entre(0.15, 0.85) * Z]);
  const penche = n === 4 && forme < 0.5 && h <= 2.7 && r() < 0.12;
  return {
    l: { nom: `n° ${graine}`, tourne: r() < 0.3 ? entre(-45, 45) : 0, pieces: [] },
    p: {
      nom, forme: contour, h, meubles, plafond,
      portes: trous(r() < 0.9 ? 1 : 2, () => 0.83), fenetres: trous(Math.floor(r() * 3), () => entre(0.6, 2.2)),
      ...(penche ? { bas: { [Math.floor(r() * 4)]: entre(0.8, 1.6) } } : {}),
    },
  };
}
