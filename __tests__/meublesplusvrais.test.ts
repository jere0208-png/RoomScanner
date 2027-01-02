/**
 * DES MEUBLES PLUS VRAIS, ET PLUS LÉGERS — demande du patron : « ils doivent
 * avoir un réalisme en gardant une fluidité maximale ».
 *
 * Ce qui sonnait faux : une baignoire trouée, un four sous plaque sans
 * plaque, des façades blanches sans joint, le même disque noir sous une table
 * que sous un buffet. Et le budget qui tient tout cela à soixante images.
 */
import { frCategory, furnitureStrokes, furnKind } from '../src/geometry/furniture';
import { CATALOG_ITEMS } from '../src/geometry/catalogue';
import {
  CODE_OMBRE,
  ENTETE_GROUPE,
  fabriquer,
  maillageDesMeubles,
  modeleDe,
  PAR_SOMMET,
  RENDU,
  TEINTES,
  type ModeleLocal,
  type PoseDeMeuble,
} from '../src/geometry/modeles3d';

const faire = (categorie: string, modele: string, W: number, D: number, H: number, attributs: string[] = []): ModeleLocal =>
  fabriquer(categorie, { W, D, H }, { modele, attributs, hasard: () => 0.5 } as never);
const pose = (category: string, modele: string, width: number, depth: number, height: number): PoseDeMeuble => ({
  id: `${category}-${modele}`, category, modele, width, depth, height, cx: 0, cz: 0, yaw: 0, yb: 0,
});

/** Ce qu'un regard vertical, posé en (x, z), touche en premier : la hauteur, ou rien. */
function dessus(m: ModeleLocal, x: number, z: number): number {
  let y = -Infinity;
  for (const g of m.groupes) {
    for (let k = 0; k < g.i.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map((q) => g.i[k + q] * PAR_SOMMET);
      const [ax, az, bx, bz, cx, cz] = [g.v[a], g.v[a + 2], g.v[b], g.v[b + 2], g.v[c], g.v[c + 2]];
      const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(det) < 1e-9) continue;
      const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det;
      const l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
      if (l1 >= -1e-9 && l2 >= -1e-9 && l1 + l2 <= 1 + 1e-9) y = Math.max(y, l1 * g.v[a + 1] + l2 * g.v[b + 1] + (1 - l1 - l2) * g.v[c + 1]);
    }
  }
  return y;
}

/** La force au cœur de l'ombre, telle que le natif la dégrade ((1 − d)/0,25)^1,6. */
function forceDeLOmbre(p: PoseDeMeuble): number {
  const flux = maillageDesMeubles([p]);
  expect(flux[0]).toBe(CODE_OMBRE);
  const u = flux[ENTETE_GROUPE + 6];
  return u === 0 ? 1 : Math.pow((1 - Math.abs(2 * u - 1)) / 0.25, 1.6);
}

describe('ce qui sonnait faux', () => {
  it('la baignoire n’est pas trouée : à travers sa cuve, on ne voit jamais le sol', () => {
    const m = faire('bathtub', 'baignoire', 1.7, 0.75, 0.56);
    for (let x = -0.83; x <= 0.83; x += 0.0213) {
      for (const z of [-0.33, -0.31, -0.29, -0.1, 0, 0.1, 0.29, 0.31, 0.33]) expect(dessus(m, x, z)).toBeGreaterThan(0.04);
    }
  });

  it('le bord d’une baignoire et d’un lavabo est d’une pièce : aucune entaille', () => {
    // Le milieu du rebord, millimètre par millimètre, à travers les anciennes jonctions du cadre.
    const bain = faire('bathtub', 'baignoire', 1.7, 0.75, 0.56);
    for (let z = -0.3; z <= 0.3; z += 0.001) for (const x of [-0.815, 0.815]) expect(dessus(bain, x, z)).toBeGreaterThan(0.559);
    for (let x = -0.78; x <= 0.78; x += 0.001) for (const z of [-0.34, 0.34]) expect(dessus(bain, x, z)).toBeGreaterThan(0.559);
    const lavabo = faire('sink', 'lavabo', 0.6, 0.45, 0.85);
    for (let z = -0.15; z <= 0.15; z += 0.001) for (const x of [-0.282, 0.282]) expect(dessus(lavabo, x, z)).toBeGreaterThan(0.849);
  });

  it('vu de dos, un meuble est fermé : le mur de devant s’efface dans la maquette', () => {
    /** Ce qu'un regard de dos, à la hauteur y, touche en premier — et si la face touchée le regarde. */
    const deDos = (m: ModeleLocal, x: number, y: number) => {
      let mieux = { z: -Infinity, face: false };
      for (const g of m.groupes) {
        for (let k = 0; k < g.i.length; k += 3) {
          const [a, b, c] = [0, 1, 2].map((q) => g.i[k + q] * PAR_SOMMET);
          const [ax, ay, bx, by, cx, cy] = [g.v[a], g.v[a + 1], g.v[b], g.v[b + 1], g.v[c], g.v[c + 1]];
          const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
          if (Math.abs(det) < 1e-9) continue;
          const l1 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / det;
          const l2 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / det;
          if (l1 < 0 || l2 < 0 || l1 + l2 > 1) continue;
          const z = l1 * g.v[a + 2] + l2 * g.v[b + 2] + (1 - l1 - l2) * g.v[c + 2];
          if (z > mieux.z) mieux = { z, face: g.v[a + 5] + g.v[b + 5] + g.v[c + 5] > 0 };
        }
      }
      return mieux;
    };
    for (const [cat, modele, W, D, H, hauteurs] of [
      ['bed', 'lit160', 1.68, 2.1, 1.05, [0.3, 0.6, 0.9]],
      ['storage', 'armoire', 1.5, 0.6, 2.1, [0.3, 1, 1.9]],
      ['sofa', 'canape3', 2.1, 0.92, 0.85, [0.3, 0.5, 0.77]],
      ['sofa', 'fauteuil', 0.85, 0.85, 0.85, [0.3, 0.5, 0.77]],
      ['bathtub', 'baignoire', 1.7, 0.75, 0.56, [0.2, 0.45]],
      ['toilet', 'wc', 0.38, 0.68, 0.78, [0.5, 0.65]],
    ] as [string, string, number, number, number, number[]][]) {
      const m = faire(cat, modele, W, D, H);
      for (const y of hauteurs) for (const x of [-0.137, 0.111]) expect([modele, y, deDos(m, x, y).face]).toEqual([modele, y, true]);
    }
  });

  it('la cuisson est encastrée : un verre noir sans foyer rond, ni manette', () => {
    const plaque = faire('stove', 'plaque', 0.6, 0.6, 0.9);
    const four = faire('oven', 'fourBas', 0.6, 0.6, 0.9);
    // Le plan de travail tout autour, le verre presque au nu.
    for (const m of [plaque, four]) expect(dessus(m, 0.297, 0)).toBeCloseTo(0.9, 2);
    expect(dessus(plaque, 0, 0)).toBeLessThan(0.906);
    // Une manette ou un foyer se fabrique au tour, couché ou debout : des normales obliques. Il n'y en a plus.
    const verre = plaque.groupes.find((g) => g.mat === 'ecran')!;
    expect(verre.i.length / 3).toBeLessThanOrEqual(12);
    // Un appareil relevé par le scan a le même dessin, et l'ancien « four sous plaque » sa plaque et son four.
    expect(faire('stove', '', 0.6, 0.6, 0.9).triangles).toBe(plaque.triangles);
    const ancien = faire('stove', 'fourEtPlaque', 0.6, 0.6, 0.9).groupes.find((g) => g.mat === 'ecran')!;
    expect(ancien.i.length).toBeGreaterThan(verre.i.length);
  });

  it('sur le plan, un four n’a pas les feux d’une plaque, et une plaque relevée ne s’appelle plus « Cuisinière »', () => {
    expect(furnitureStrokes(furnKind('oven'), 0.6, 0.6)).not.toEqual(furnitureStrokes(furnKind('stove'), 0.6, 0.6));
    expect([frCategory('stove'), frCategory('oven')]).toEqual(['Plaque de cuisson', 'Four']);
  });

  it('la douche à l’italienne est de plain-pied', () => {
    expect(dessus(faire('bathtub', 'doucheItalienne', 0.9, 0.9, 2), -0.3, 0.2)).toBeLessThan(0.01);
    expect(dessus(faire('bathtub', 'douche', 0.9, 0.9, 2), -0.3, 0.2)).toBeGreaterThan(0.04);
  });

  it('le lavabo et le meuble vasque tiennent au mur : rien ne touche le sol', () => {
    for (const m of [faire('sink', 'lavabo', 0.6, 0.45, 0.85), faire('sink', 'meubleVasque', 0.8, 0.5, 0.85)]) {
      const bas = Math.min(...m.groupes.flatMap((g) => g.v.filter((_, k) => k % PAR_SOMMET === 1)));
      expect(bas).toBeGreaterThan(0.2);
    }
  });

  it('les façades se séparent : un joint sombre derrière les portes et les tiroirs', () => {
    for (const m of [faire('storage', 'armoire', 1.5, 0.6, 2.1), faire('storage', 'commode', 0.9, 0.45, 0.85), faire('storage', 'meubleBas120', 1.2, 0.6, 0.9)]) {
      expect(m.groupes.some((g) => g.couleur === '#6E6B67' && g.i.length > 0)).toBe(true);
    }
  });

  it('l’ombre d’une table est un voile, celle d’un buffet est franche', () => {
    expect(forceDeLOmbre(pose('table', 'tableRepas', 1.6, 0.9, 0.75))).toBeLessThan(0.4);
    expect(forceDeLOmbre(pose('storage', 'armoire', 1.5, 0.6, 2.1))).toBeGreaterThan(0.95);
    // Les branches d'une étoile ne sont pas un socle : un voile, et ses roulettes.
    expect(forceDeLOmbre(pose('chair', 'fauteuilBureau', 0.62, 0.62, 1.1))).toBeLessThan(0.5);
  });

  it('des meubles côte à côte ne font qu’une ombre : aucune tache plus noire au joint', () => {
    const bas = (id: string, cx: number, yaw = 0, cz = 0): PoseDeMeuble => ({ ...pose('storage', 'meubleBas', 0.6, 0.6, 0.9), id, cx, cz, yaw });
    /** Les bouts de l'ombre, meuble par meuble, le long du mur (x), avec l'endroit de l'image où ils se lisent. */
    const bouts = (poses: PoseDeMeuble[], axe = 0) => {
      const flux = maillageDesMeubles(poses);
      const s = Array.from({ length: flux[6] }, (_, k) => flux.slice(ENTETE_GROUPE + k * PAR_SOMMET, ENTETE_GROUPE + (k + 1) * PAR_SOMMET));
      return [...new Set(s.map((v) => `${(Math.round(v[axe] * 100) / 100 + 0).toFixed(2)} ${v[6]}`))].sort();
    };
    const seul = bouts([bas('a', 0)]);
    // Seul, il a quatre files : deux bords éteints, et son cœur (0,26) où l'image est pleine.
    expect(seul).toEqual(['-0.03 0.26', '-0.43 0', '0.03 0.74', '0.43 1']);
    // Trois à la file : deux bouts arrondis, et le cœur de l'image d'un joint à l'autre.
    expect(bouts([bas('a', -0.6), bas('b', 0), bas('c', 0.6)])).toEqual(['-0.30 0.5', '-0.60 0.5', '-1.00 0', '0.30 0.5', '0.60 0.5', '1.00 1']);
    // Un jeu entre deux caissons : les ombres se rejoignent au milieu, sans fil clair.
    expect(bouts([bas('a', -0.31), bas('b', 0.31)])).toEqual(['-0.31 0.5', '-0.71 0', '0.00 0.5', '0.31 0.5', '0.71 1']);
    // Le long d'un autre mur, le même dessin.
    expect(bouts([bas('a', 0, Math.PI / 2, -0.3), bas('b', 0, Math.PI / 2, 0.3)], 2)).toEqual(['-0.30 0.5', '-0.70 0', '0.00 0.5', '0.30 0.5', '0.70 1']);
    // Trop loin, ou en retrait : chacun la sienne.
    expect(bouts([bas('a', 0), bas('b', 0.8)])).toHaveLength(8);
    expect(bouts([bas('a', 0), bas('b', 0.6, 0, 0.2)])).toHaveLength(8);
  });

  it('une porte ne pose pas d’ombre en travers de son seuil', () => {
    expect(maillageDesMeubles([pose('porte3d', '', 0.83, 0.1, 2.04)])[0]).not.toBe(CODE_OMBRE);
  });

  it('entre deux coussins, il fait plus sombre', () => {
    const jour = (m: ModeleLocal) => m.groupes.flatMap((g) => g.v.filter((_, k) => k % PAR_SOMMET === 6));
    const canape = jour(faire('sofa', 'canape3', 2.1, 0.9, 0.85));
    expect(Math.min(...canape)).toBeLessThan(0.8);
    expect(Math.max(...canape)).toBe(1);
    expect(new Set(jour(faire('table', 'tableRepas', 1.6, 0.9, 0.75)))).toEqual(new Set([1]));
  });
});

describe('ce qui se voit au premier coup d’œil', () => {
  const jours = (m: ModeleLocal, mat: string) => m.groupes.filter((g) => g.mat === mat).flatMap((g) => g.v.filter((_, k) => k % PAR_SOMMET === 6));

  it('un réfrigérateur n’est plus un bloc : portes d’acier bombées, caisse peinte plus sombre, joint noir, et sa couleur quand on la choisit', () => {
    const m = faire('refrigerator', 'frigo', 0.6, 0.65, 1.85);
    const acier = m.groupes.find((g) => g.mat === 'inox')!;
    // Le reflet glisse : d'un bord à l'autre de la face avant, la normale tourne de plus de dix degrés.
    const nx = acier.v.filter((_, k) => k % PAR_SOMMET === 3).filter((n) => Math.abs(n) < 0.3);
    expect(Math.max(...nx) - Math.min(...nx)).toBeGreaterThan(0.18);
    // Caisse, joint, socle, barres et afficheur partent dans un seul lot, en plusieurs tons.
    const noir = jours(m, 'noir');
    expect(Math.max(...noir) / Math.min(...noir)).toBeGreaterThan(4);
    expect(m.groupes).toHaveLength(2);
    expect(m.triangles).toBeLessThan(260);
    const rouge = modeleDe({ ...pose('refrigerator', 'frigo', 0.6, 0.65, 1.85), id: 'rouge', color: '#B03A2E' });
    expect(rouge.groupes.some((g) => g.mat === 'inox')).toBe(false);
    expect(rouge.groupes.find((g) => g.couleur === '#B03A2E')!.i.length).toBeGreaterThan(rouge.triangles);
  });

  it('une armoire a ses vantaux : autant de panneaux en retrait que de portes', () => {
    const m = faire('storage', 'armoire', 1.5, 0.6, 2.1);
    const z = new Set<number>();
    const xs = new Set<number>();
    for (const g of m.groupes.filter((q) => q.mat === 'laque')) {
      for (let k = 0; k < g.v.length; k += PAR_SOMMET) {
        if (Math.abs(g.v[k + 6] - 0.9) < 1e-9) { z.add(+g.v[k + 2].toFixed(4)); xs.add(+g.v[k].toFixed(4)); }
      }
    }
    expect(z.size).toBe(1);
    expect(xs.size).toBe(6);
  });
});

describe('une poignée n’est pas une lampe', () => {
  const lin = (q: number) => (q <= 0.04045 ? q / 12.92 : ((q + 0.055) / 1.055) ** 2.4);
  const clarte = (c: string) => [1, 3, 5].reduce((t, i, k) => t + lin(parseInt(c.slice(i, i + 2), 16) / 255) * [0.2126, 0.7152, 0.0722][k], 0);

  it('l’inox garde un plafond : sa teinte et 15 %, loin du blanc, quelle que soit la lumière', () => {
    // À partir de 0,5 de métal, le natif ne plafonne plus (« metal < 0.5 », RoomScanVisite.swift) : elle sortait en trait blanc.
    expect(RENDU.inox.metal).toBeLessThan(0.5);
    // Son jour va jusqu'à 1,05, puis 15 % : sous 0,5 de lumière, soit 188 sur 255.
    expect(clarte(TEINTES.inox) * 1.05 * 1.15).toBeLessThan(0.5);
  });

  it('elle se lit sur un chêne, une laque et un verre noir', () => {
    for (const fond of [TEINTES.chene, TEINTES.laque, TEINTES.ecran]) {
      const [a, b] = [clarte(TEINTES.inox), clarte(fond)].sort((x, y) => y - x);
      expect((a + 0.05) / (b + 0.05)).toBeGreaterThan(2);
    }
  });
});

describe('le budget de la fluidité', () => {
  it('ce qui a gagné en réalisme n’a pas grossi, ni en triangles ni en matières', () => {
    // Comptés avant : la baignoire 370, le lavabo 534, le meuble bas 468, l'armoire 312, la chaise 394, le fauteuil de bureau 708.
    // La chaise et le fauteuil de bureau ont repris des triangles pour un dossier galbé ; le T3, lui, en a rendu (`vraisvolumes`).
    for (const [m, tri, lots] of [
      // Revenue à 370 : un vrai mitigeur, le bec au-dessus de l'eau. Le WC et le lavabo ont rendu le double.
      [faire('bathtub', 'baignoire', 1.7, 0.75, 0.56), 370, 2],
      [faire('sink', 'lavabo', 0.6, 0.45, 0.85), 502, 2],
      [faire('storage', 'meubleBas120', 1.2, 0.6, 0.9), 334, 5],
      [faire('storage', 'armoire', 1.5, 0.6, 2.1), 210, 5],
      [faire('chair', 'chaise', 0.45, 0.5, 0.85), 410, 2],
      [faire('chair', 'fauteuilBureau', 0.62, 0.62, 1.1), 930, 3],
    ] as [ModeleLocal, number, number][]) {
      expect(m.triangles).toBeLessThanOrEqual(tri);
      expect(m.groupes.length).toBeLessThanOrEqual(lots);
    }
  });

  const modeles = CATALOG_ITEMS.map((c) => ({ cle: c.key, m: faire(c.category, c.key, c.w, c.d, c.h) }));

  it('aucun meuble du catalogue ne dépasse 3 000 triangles', () => {
    expect(modeles.filter((x) => x.m.triangles > 3000).map((x) => `${x.cle} ${x.m.triangles}`)).toEqual([]);
  });

  it('le catalogue entier tient en 650 triangles par article, en moyenne', () => {
    // Soixante mille pour cent articles : la même mesure, à l'article, depuis qu'il y en a près de deux cents.
    expect(modeles.reduce((n, x) => n + x.m.triangles, 0)).toBeLessThan(650 * modeles.length);
  });

  it('chaque nombre est fini, chaque normale unitaire', () => {
    const faux = modeles.filter(({ m }) =>
      m.groupes.some((g) => g.v.some((x) => !Number.isFinite(x)) ||
        Array.from({ length: g.v.length / PAR_SOMMET }, (_, k) => Math.hypot(...g.v.slice(k * PAR_SOMMET + 3, k * PAR_SOMMET + 6))).some((l) => Math.abs(l - 1) > 1e-6)));
    expect(faux.map((x) => x.cle)).toEqual([]);
  });
});
