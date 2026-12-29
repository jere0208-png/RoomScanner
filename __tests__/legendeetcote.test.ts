/**
 * LA LÉGENDE NE RECOUVRE PLUS LA COTE DU BAS — petit logement, grande échelle.
 *
 * Un studio s'imprime au 1:30 et remplit sa feuille en hauteur : la chaîne de
 * cotes qui pend sous la façade du bas descendait derrière le cadre « Murs »,
 * qui en effaçait le bout gauche. Le plan remonte et la légende descend, juste
 * de ce qui manque ; l'échelle, elle, ne bouge pas (réduire tout un plan pour
 * quelques points serait pire).
 */
import { buildScanPdf } from '../src/export/pdf';
import { detectRooms, type WallSeg } from '../src/geometry/floorplan';

const latin1 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return s;
};
const mur = (id: string, ax: number, az: number, bx: number, bz: number): WallSeg => ({
  id,
  type: 'wall',
  a: { x: ax, z: az },
  b: { x: bx, z: bz },
  height: 2.5,
  yCenter: 1.25,
  nature: 'porteur',
});

/** De quoi remplir une légende de deux colonnes, large et haute. */
const APPAREILS = ['prise', 'inter', 'tableau', 'rj45', 'applique', 'tv'].map((kind, i) => ({
  id: `a${i}`, kind, wallId: 'e', along: 0.4 + i * 0.5, height: 1.1, side: 1,
}));
const PLAFOND = ['dcl', 'vmc', 'daaf'].map((kind, i) => ({ id: `c${i}`, kind, roomId: 'r1', at: { x: 0.8, z: 1 + i }, commands: [] }));

/** Deux pièces côte à côte dans `l` × `h` mètres, et ce que leur feuille montre autour de la légende. */
const feuille = (l: number, h: number, ep?: number, equipe = false) => {
  const m = l * 0.45;
  const walls = [
    mur('n1', 0, 0, m, 0), mur('n2', m, 0, l, 0), mur('e', l, 0, l, h),
    mur('s2', l, h, m, h), mur('s1', m, h, 0, h), mur('o', 0, h, 0, 0), mur('r', m, 0, m, h),
  ].map((w) => (ep ? { ...w, epaisseur: ep } : w));
  const rooms = detectRooms(walls).map((r, i) => ({ id: `r${i + 1}`, wallIds: r.wallIds }));
  const src = latin1(
    buildScanPdf({ name: 'Essai', walls, openings: [], objects: [], rooms, fixtures: equipe ? APPAREILS : [], roomNames: { r1: 'Séjour', r2: 'Entrée' } } as never, false, {
      metre: false,
      ...(equipe ? { ceiling: PLAFOND } : {}),
    } as never),
  );
  const page = src.split('stream\n')[1];
  const mots = [...page.matchAll(/BT \/F\d ([\d.]+) Tf ([^()]*?)([-\d.]+) ([-\d.]+) Tm \(((?:[^()\\]|\\.)*)\) Tj/g)].map((m) => ({
    corps: +m[1],
    x: +m[3],
    y: +m[4],
    mot: m[5],
  }));
  // Le cadre de la légende : la première forme à son gris de bordure, et sa boîte.
  const cadre = page.split('\n').find((l) => l.includes('0.88 0.9 0.93 RG'))!;
  const pts = [...cadre.matchAll(/([-\d.]+) ([-\d.]+) [ml]\b/g)].map((m) => ({ x: +m[1], y: +m[2] }));
  const haut = Math.max(...pts.map((q) => q.y));
  const bas = Math.min(...pts.map((q) => q.y));
  const droite = Math.max(...pts.map((q) => q.x));
  // Les traits à l'encre dehors, sous le dessin : la ligne de cote du bas et ses tirets.
  const traits = [...page.matchAll(/([-\d.]+) ([-\d.]+) m ([-\d.]+) ([-\d.]+) l/g)].map((m) => m.slice(1).map(Number));
  const horizontaux = traits.filter(([x1, y1, x2, y2]) => Math.abs(y1 - y2) < 0.02 && Math.abs(x2 - x1) > 60 && y1 > haut - 40);
  const ligneDuBas = Math.min(...horizontaux.map((t) => t[1]));
  const cotes = mots.filter((m) => m.corps === 8.5 && / m$/.test(m.mot));
  const hautDesCotes = Math.max(...cotes.map((m) => m.y + 6.2));
  const echelle = mots.find((m) => /1:\d+/.test(m.mot))!.mot;
  return { haut, droite, bas, ligneDuBas, cotes, hautDesCotes, echelle, mots };
};

it('la ligne de cote du bas passe franchement au-dessus de la légende du studio', () => {
  const f = feuille(4.1, 5.2);
  expect(f.echelle).toContain('1:30');
  // Tirets compris (trois points de part et d'autre du trait), il reste du blanc.
  expect(f.ligneDuBas - 3.2 - f.haut).toBeGreaterThan(6);
});

it('et elle ne la touche dans aucun logement, à murs minces ou épais', () => {
  for (const ep of [undefined, 0.3]) {
    for (let h = 4; h <= 12; h += 0.1) {
      const f = feuille(4.1, h, ep);
      expect({ ep, h: h.toFixed(1), touche: f.ligneDuBas - 3.2 - f.haut < 1.5 }).toEqual({ ep, h: h.toFixed(1), touche: false });
    }
  }
});

it('sans remonter les cotes du haut sur le sous-titre', () => {
  const f = feuille(4.1, 5.2);
  const sousTitre = f.mots.find((m) => m.mot.startsWith('Murs, ouvertures'))!;
  expect(sousTitre.y - 2 - f.hautDesCotes).toBeGreaterThan(4);
});

it('un plan qui laisse déjà de la place ne bouge pas', () => {
  const f = feuille(6, 8);
  // La légende à seize points du cartouche, comme partout.
  expect(f.bas).toBeCloseTo(96 + 16, 1);
  expect(f.ligneDuBas - f.haut).toBeGreaterThan(20);
});

it('sous une légende large et haute, aucun chiffre ne se cache', () => {
  for (let h = 4; h <= 12; h += 0.1) {
    const f = feuille(5.5, h, 0.3, true);
    expect(f.droite).toBeGreaterThan(200);
    const caches = f.cotes.filter((c) => c.y + 6 > f.bas && c.y < f.haut && c.x < f.droite).map((c) => c.mot);
    expect({ h: h.toFixed(1), caches }).toEqual({ h: h.toFixed(1), caches: [] });
  }
});

it('l’échelle ne perd pas un cran pour autant', () => {
  // Relevées avant la correction : un studio, un T2, une maison.
  expect([feuille(4.1, 5.2), feuille(4.1, 7.2), feuille(4.1, 9.2), feuille(8, 10)].map((f) => f.echelle)).toEqual([
    '1:30', '1:40', '1:50', '1:75',
  ]);
});
