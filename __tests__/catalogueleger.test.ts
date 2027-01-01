/**
 * LE CATALOGUE RESTE LÉGER, DANS TOUS LES RÉGLAGES POSSIBLES.
 *
 * Le budget ne se mesurait que sur l'article tel qu'il sort du catalogue, sous
 * une seule graine. Une crémaillère de trois mètres à sept planches de plantes
 * atteignait 12 460 triangles, et chaque article de plus apportait ses propres
 * teintes : autant d'appels de dessin dans la même pièce. On essaie donc trente
 * tirages par article, tout ce qui se règle, et une pièce pleine.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import { CATALOG_ITEMS, catalogItem } from '../src/geometry/catalogue';
import { Atelier, ENTETE_GROUPE, PAR_SOMMET, maillageDesMeubles, modeleDe, tonDe, type PoseDeMeuble } from '../src/geometry/modeles3d';
import { appliquerLeReglage, reglagesDuMeuble, type MeubleARegler, type Regle } from '../src/geometry/reglagesDuMeuble';

type Essai = MeubleARegler & { category: string };
const article = (cle: string): Essai => {
  const i = catalogItem(cle)!;
  return { category: i.category, modele: cle, width: i.w, depth: i.d, height: i.h, attributes: [] };
};
const pose = (o: Essai, id: string, x = 0, z = 0): PoseDeMeuble =>
  ({ id, category: o.category, modele: o.modele, width: o.width, depth: o.depth, height: o.height, attributes: o.attributes, color: o.teinte, cx: x, cz: z, yaw: 0, yb: 0 }) as PoseDeMeuble;
const regler = (o: Essai, cle: string, v: string | number): Essai => {
  const r: Regle = appliquerLeReglage(o, cle, v);
  return { ...o, modele: r.modele ?? o.modele, width: r.width, depth: r.depth, height: r.height, attributes: r.attributes };
};
const mesurer = (o: Essai, id: string) => {
  const m = modeleDe(pose(o, id));
  return { triangles: m.triangles, lots: m.groupes.length, matieres: m.groupes.map((g) => `${g.mat}|${g.couleur}`) };
};
const estUneEtagere = (cle: string) => /^etagere(flottante|equerres|tablettes|cremaillere|bureau)$/i.test(cle);
/** Un lit ou un canapé ont trois mille triangles ; le reste, deux mille cent. */
const plafond = (o: Essai) => (/^(sofa|bed)$/.test(o.category) ? 3000 : 2100);
const LOTS = 11;
const ETAGERES = CATALOG_ITEMS.map((i) => i.key).filter(estUneEtagere);

it('un ton d’une teinte déjà là ne fait pas un dessin de plus, et se voit de la clarté demandée', () => {
  const a = new Atelier();
  a.boite(0, 1, 0, 1, 0, 1, 'papier', '#808080');
  a.boite(2, 3, 0, 1, 0, 1, 'papier', tonDe('#808080', 0.5));
  const { groupes } = a.finir();
  expect(groupes.map((g) => g.couleur)).toEqual(['#808080']);
  const jours = [...new Set(groupes[0].v.filter((_, k) => k % PAR_SOMMET === 6))];
  expect(jours.map((j) => Math.pow(j, 1 / 2.2).toFixed(2))).toEqual(['1.00', '0.50']);
});

it('trente tirages de chaque article : ni trop de triangles, ni trop de matières', () => {
  const lourds: string[] = [];
  const toutes = new Set<string>();
  for (const i of CATALOG_ITEMS) {
    const o = article(i.key);
    let [t, l] = [0, 0];
    for (let g = 0; g < 30; g++) {
      const m = mesurer(o, `g${g}`);
      t = Math.max(t, m.triangles);
      l = Math.max(l, m.lots);
      for (const x of m.matieres) toutes.add(x);
    }
    if (t > plafond(o) || l > LOTS) lourds.push(`${i.key} ${t} triangles, ${l} lots`);
  }
  expect(lourds).toEqual([]);
  // Toutes les matières du catalogue : ce qu'un article neuf ajoute, il le prend d'abord à ceux qui sont là.
  expect(toutes.size).toBeLessThanOrEqual(120);
});

describe('l’étagère la plus grande qu’on puisse régler', () => {
  const reglage = (o: Essai, cle: string) => {
    const r = reglagesDuMeuble(o).find((x) => x.cle === cle);
    return r?.sorte === 'choix' ? r.choix.map((c): string | number => c.valeur) : r ? [r.min, r.max] : [];
  };

  it.each(ETAGERES)('%s : trois mètres, sept tablettes, tous les décors', (cle) => {
    const trop: string[] = [];
    const nu = article(cle);
    const longue = regler(nu, 'Longueur', reglage(nu, 'Longueur')[1]);
    expect(longue.width).toBe(3);
    for (let n = 2; n <= 7; n++) {
      const haute = regler(longue, 'Tablettes', n);
      for (const garniture of reglage(haute, 'Garniture')) {
        const garnie = regler(haute, 'Garniture', garniture);
        for (const support of reglage(garnie, 'Support').length ? reglage(garnie, 'Support') : ['']) {
          const tenue = support ? regler(garnie, 'Support', support) : garnie;
          // Serrée, courante, aérée ; puis le fond le plus mince et le plus large.
          const poses = [tenue, ...reglage(tenue, 'Ecart').map((v) => regler(tenue, 'Ecart', v)), ...reglage(tenue, 'Profondeur').map((v) => regler(tenue, 'Profondeur', v))];
          poses.forEach((p, k) => {
            for (const decor of k ? [0] : [0, 1500]) {
              const o = decor ? { ...p, attributes: [...(p.attributes ?? []), `Decor:${decor}`] } : p;
              for (let g = 0; g < (k ? 1 : 2); g++) {
                const m = mesurer(o, `g${g}`);
                if (m.triangles > 3000) trop.push(`${n} ${garniture} ${support} ${k} ${m.triangles}`);
              }
            }
          });
        }
      }
    }
    expect(trop.slice(0, 5)).toEqual([]);
  });

  it('et toutes ses matières, tous ses métaux : onze lots au plus', () => {
    const trop: string[] = [];
    for (const cle of ETAGERES) {
      // Trois longues planches suffisent à montrer tout ce qu'un décor peut poser.
      const o = regler(regler(article(cle), 'Longueur', 300), 'Tablettes', 3);
      for (const garniture of reglage(o, 'Garniture')) for (const matiere of reglage(o, 'Matiere')) for (const support of reglage(o, 'Support').length ? reglage(o, 'Support') : ['']) {
        const p = [['Garniture', garniture], ['Matiere', matiere], ['Support', support]].reduce((q, [c, v]) => (v ? regler(q, String(c), v) : q), o);
        for (const metal of reglage(p, 'Metal').length ? reglage(p, 'Metal') : ['']) for (const teinte of [undefined, '#7A4B3A']) {
          const m = mesurer({ ...(metal ? regler(p, 'Metal', metal) : p), teinte }, 'g0');
          if (m.lots > LOTS) trop.push(`${cle} ${garniture} ${matiere} ${support} ${metal} ${teinte ?? ''} ${m.lots}`);
        }
      }
    }
    expect(trop.slice(0, 5)).toEqual([]);
  });

  it('une planche de plus éclaircit les autres, sans déplacer ce qui reste', () => {
    for (const garniture of ['melange', 'livres', 'plantes', 'objets']) {
      const o = regler(regler(regler(article('etagereFlottante'), 'Longueur', 200), 'Garniture', garniture), 'Tablettes', 3);
      // Ce qui est posé sur la planche du bas, sommet par sommet : l'écart, lui, ne change pas.
      const surLaPremiere = (e: Essai) => {
        const vus = new Set<string>();
        for (const g of modeleDe(pose(e, 'g1')).groupes) for (let k = 0; k < g.v.length; k += PAR_SOMMET) if (g.v[k + 1] > 0.026 && g.v[k + 1] < 0.25 && Math.abs(g.v[k]) < 0.985) vus.add([0, 2].map((j) => Math.round(g.v[k + j] * 200)).join('/'));
        return vus;
      };
      let avant = surLaPremiere(o);
      for (let n = 4; n <= 7; n++) {
        const ici = surLaPremiere(regler(o, 'Tablettes', n));
        const ailleurs = [...ici].filter((p) => !avant.has(p)).length;
        expect([garniture, n, ici.size > 20, ailleurs]).toEqual([garniture, n, true, 0]);
        avant = ici;
      }
    }
  });
});

it('toutes les combinaisons de réglages des autres articles', () => {
  const trop: string[] = [];
  let cas = 0;
  const essayer = (o: Essai, cles: string[], dit: string) => {
    if (!cles.length) {
      const m = mesurer(o, 'g0');
      cas++;
      if (m.triangles > plafond(o) || m.lots > LOTS) trop.push(`${o.modele} ${dit} ${m.triangles} triangles, ${m.lots} lots`);
      return;
    }
    const r = reglagesDuMeuble(o).find((x) => x.cle === cles[0]);
    if (!r || r.sorte !== 'choix') return essayer(o, cles.slice(1), dit);
    for (const c of r.choix) essayer(regler(o, r.cle, c.valeur), cles.slice(1), `${dit} ${c.valeur}`);
  };
  for (const i of CATALOG_ITEMS) {
    if (estUneEtagere(i.key)) continue;
    const o = article(i.key);
    const cles = reglagesDuMeuble(o).map((r) => r.cle);
    if (cles.length) essayer(o, cles, '');
    // La couleur choisie au nuancier s'ajoute aux matières, elle aussi.
    const m = mesurer({ ...o, teinte: '#7A4B3A' }, 'g0');
    if (m.lots > LOTS) trop.push(`${i.key} teinté ${m.lots} lots`);
  }
  expect(cas).toBeGreaterThan(1500);
  expect(trop.slice(0, 8)).toEqual([]);
});

it('un séjour rempli de ce qu’il y a de plus varié tient en cinquante lots', () => {
  const lots = (v: number[]) => {
    let n = 0;
    for (let k = 0; k + ENTETE_GROUPE <= v.length; n++) k += ENTETE_GROUPE + v[k + 6] * PAR_SOMMET + v[k + 7];
    return n;
  };
  const SEJOUR = ['canapePanoramique', 'litCapitonne', 'tvCadre', 'meubleTv', 'tableBasseGalet', 'murDeCadres', 'monstera', 'palmier', 'olivier', 'ficusLyre', 'sansevieria', 'cactus'];
  for (const garniture of ['melange', 'livres', 'plantes', 'objets']) {
    const etagere = { ...article('etagereCremaillere'), width: 2.4, attributes: [`Garniture:${garniture}`] };
    const poses = [...SEJOUR.map(article), etagere, etagere].map((o, k) => pose(o, `s${k}`, k % 4, Math.floor(k / 4)));
    for (const visite of [false, true]) expect([garniture, visite, lots(maillageDesMeubles(poses, [], visite)) <= 50]).toEqual([garniture, visite, true]);
  }
});
