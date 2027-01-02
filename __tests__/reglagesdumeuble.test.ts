/**
 * LES FORMES ET LES CHOIX — « fournir différents meubles […] avec beaucoup de
 * variété possible ». Chaque article du catalogue tient dans sa caisse et dans
 * son budget ; chaque choix proposé change vraiment l'image ; un réglage ne fait
 * pas sauter ce qu'on regarde.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import type { ObjectData } from 'react-native-room-scan';
import { CATALOG_ITEMS, catalogItem, catalogTransform, CATALOGUE, articlesDeLaFamille, rayonsDe } from '../src/geometry/catalogue';
import { modeleDe, PAR_SOMMET } from '../src/geometry/modeles3d';
import { appliquerLeReglage, reglagesDuMeuble, type Regle, type MeubleARegler } from '../src/geometry/reglagesDuMeuble';
import { precisionsDe } from '../src/geometry/precisions';
import { useScanStore } from '../src/store/scanStore';

const meuble = (cle: string, plus: Partial<ObjectData> = {}): ObjectData => {
  const i = catalogItem(cle)!;
  return { id: `t-${cle}`, category: i.category, modele: cle, width: i.w, depth: i.d, height: i.h, transform: catalogTransform(i, 0, 0), ...plus } as ObjectData;
};
const applique = <T extends MeubleARegler>(o: T, r: Regle): T => ({ ...o, ...(r.modele ? { modele: r.modele } : {}), width: r.width, depth: r.depth, height: r.height, attributes: r.attributes, teinte: r.sansTeinte ? undefined : o.teinte });
const dessin = (o: ObjectData) =>
  modeleDe({ id: o.id, category: o.category, modele: o.modele, width: o.width, depth: o.depth, height: o.height, attributes: o.attributes, cx: 0, cz: 0, yaw: 0, yb: 0, ...(o.teinte ? { color: o.teinte } : {}) } as Parameters<typeof modeleDe>[0]);
const triangles = (o: ObjectData) => dessin(o).groupes.reduce((n, g) => n + g.i.length / 3, 0);
const empreinte = (o: ObjectData) => {
  let s = '';
  for (const g of dessin(o).groupes) {
    let h = 0;
    for (let k = 0; k < g.v.length; k++) h = (h * 31 + Math.round(g.v[k] * 1e4)) | 0;
    s += `${g.mat}${g.couleur}${g.i.length}:${h};`;
  }
  return s;
};
const NOUVEAUX = ['canapeCourbe', 'canapeScandinave', 'canapeModulable', 'canapePanoramique', 'canapeCannele', 'banquetteLit', 'fauteuilScandinave', 'fauteuilCannele', 'fauteuilCoque', 'fauteuilOreilles', 'fauteuilBascule', 'fauteuilSuspendu', 'fauteuilJeu', 'chaiseCoque', 'chaiseCannee', 'chaiseMetal', 'chaiseBarreaux', 'chaiseHoussee', 'chaiseLuge', 'chaisePliante', 'tabouretDossier', 'tabouretMetal', 'bancTable', 'litBois', 'litPlateforme', 'litCapitonne', 'litMetal', 'litBaldaquin', 'tableTreteaux', 'tableCroisee', 'tableMetal', 'tableCannelee', 'tableMarbre', 'tablesGigognes', 'tableBasseGalet', 'tableBasseTambour', 'tableBasseVerre', 'tableBasseBloc', 'bureauTreteaux', 'bureauMetal', 'bureauTiroirs', 'bureauMural', 'secretaire', 'bureauJeu', 'tv', 'tvPied', 'tvBras', 'tvCadre', 'barreDeSon', 'etagereFlottante', 'etagereEquerres', 'etagereTablettes', 'etagereCremaillere', 'tapisUni', 'tapisMotif', 'tapisOrient', 'tapisJute', 'tapisGalet', 'tapisCouloir', 'rideaux', 'rideauxDoubles', 'voilage', 'storeEnrouleur', 'storeBateau', 'storeVenitien', 'miroirArche', 'miroirGalet', 'miroirOvale', 'miroirVerriere', 'miroirSoleil', 'murDeCadres', 'monstera', 'palmier', 'olivier', 'ficusLyre', 'sansevieria', 'cactus', 'bouquetSec'];

describe('les nouveaux modèles', () => {
  it('sont tous au catalogue, une fois', () => {
    const cles = CATALOG_ITEMS.map((i) => i.key);
    expect(new Set(cles).size).toBe(cles.length);
    expect(NOUVEAUX.filter((k) => !cles.includes(k))).toEqual([]);
    const noms = CATALOG_ITEMS.map((i) => i.label);
    expect(noms.filter((n, k) => noms.indexOf(n) !== k)).toEqual([]);
  });

  it.each(NOUVEAUX)('%s tient dans sa caisse et dans son budget', (cle) => {
    const o = meuble(cle);
    const m = dessin(o);
    const dehors = m.groupes.flatMap((g) => {
      const mal: string[] = [];
      for (let k = 0; k < g.v.length; k += PAR_SOMMET) {
        const [x, y, z] = [g.v[k], g.v[k + 1], g.v[k + 2]];
        if (!Number.isFinite(x + y + z) || Math.abs(x) > o.width / 2 + 0.0025 || Math.abs(z) > o.depth / 2 + 0.0025 || y < -0.0025 || y > o.height + 0.0025) mal.push(`${g.mat} ${x.toFixed(3)} ${y.toFixed(3)} ${z.toFixed(3)}`);
      }
      return mal.slice(0, 1);
    });
    expect(dehors).toEqual([]);
    const plafond = /^(sofa|bed)$/.test(o.category) ? 3000 : 2100;
    expect(triangles(o)).toBeLessThanOrEqual(plafond);
  });
});

describe('les choix', () => {
  const regles = CATALOG_ITEMS.filter((i) => reglagesDuMeuble(meuble(i.key)).length > 0).map((i) => i.key);

  it('les meubles qu’on choisit le plus en ont', () => {
    for (const k of ['canape3', 'lit160', 'tableRepas', 'chaise', 'tapis', 'rideaux', 'miroirArche', 'affiche', 'monstera', 'bureau', 'tv', 'etagereFlottante']) expect(regles).toContain(k);
  });

  it.each(regles)('%s : chaque choix change l’image, et la fiche le montre pris', (cle) => {
    const o = meuble(cle);
    for (const r of reglagesDuMeuble(o)) {
      // La crédence est au mur, pas sur l'évier : son épreuve est dans `dixmanques`.
      if (r.sorte !== 'choix' || (r.cle === 'Credence' && cle !== 'credence')) continue;
      const images = new Map<string, string>();
      for (const c of r.choix) {
        const neuf = applique(o, appliquerLeReglage(o, r.cle, c.valeur));
        expect([cle, r.cle, c.valeur, reglagesDuMeuble(neuf).find((x) => x.cle === r.cle)?.valeur]).toEqual([cle, r.cle, c.valeur, c.valeur]);
        images.set(c.valeur, empreinte(neuf));
      }
      expect([cle, r.cle, new Set(images.values()).size]).toEqual([cle, r.cle, r.choix.length]);
    }
  });

  it('une matière se voit même sur un meuble déjà peint', () => {
    for (const cle of regles) {
      const o = meuble(cle, { teinte: '#345678' });
      for (const r of reglagesDuMeuble(o)) {
        if (!['Bois', 'Plateau', 'Cadre', 'Matiere', 'Pot', 'Metal'].includes(r.cle) || r.sorte !== 'choix') continue;
        const [a, b] = r.choix.slice(-2).map((c) => empreinte(applique(o, appliquerLeReglage(o, r.cle, c.valeur))));
        expect([cle, r.cle, a === b]).toEqual([cle, r.cle, false]);
      }
    }
  });
});

describe('ce qu’on regarde ne saute pas', () => {
  const bas = (o: ObjectData) => o.transform[13] - o.height / 2;
  const poser = (o: ObjectData) => useScanStore.setState({ objects: [o], walls: [], rooms: [], openings: [] });
  const lu = () => useScanStore.getState().objects[0];

  it('une télé au mur garde le centre de son écran et son dos', () => {
    poser(meuble('tv'));
    const centre = lu().transform[13];
    useScanStore.getState().reglerMeuble('t-tv', 'Pouces', '75');
    expect(lu().width).toBeCloseTo(1.67, 2);
    expect(lu().transform[13]).toBeCloseTo(centre, 2);
    useScanStore.getState().reglerMeuble('t-tv', 'BarreDeSon', 'oui');
    // L'écran n'a pas bougé : la caisse descend de ce que prend la barre.
    expect(lu().transform[13] + lu().height / 2 - 0.13).toBeGreaterThan(0);
    expect(lu().transform[13] + 0.065).toBeCloseTo(centre, 2);
    expect(lu().transform[14] + lu().depth / 2).toBeCloseTo(0.04, 3);
  });

  it('une étagère garde son bas, son mur et ses livres', () => {
    poser(meuble('etagereFlottante'));
    const [b, dos] = [bas(lu()), lu().transform[14] + lu().depth / 2];
    const regler = (cle: string, v: number | string) => useScanStore.getState().reglerMeuble('t-etagereFlottante', cle, v);
    regler('Tablettes', 3);
    regler('Profondeur', 30);
    regler('Ecart', 32);
    regler('Longueur', 140);
    expect(lu().width).toBeCloseTo(1.4);
    expect(bas(lu())).toBeCloseTo(b, 3);
    expect(lu().transform[14] + lu().depth / 2).toBeCloseTo(dos, 3);
    const r = reglagesDuMeuble(lu());
    expect(r.find((x) => x.cle === 'Tablettes')).toMatchObject({ valeur: 3 });
    expect((r.find((x) => x.cle === 'Ecart') as { valeur: number }).valeur).toBeCloseTo(32, 0);
    expect(precisionsDe('etagereFlottante', lu().attributes)).toContain('Decor:200');
  });

  it('un réglage, un « Annuler » ; un choix déjà pris n’en laisse pas', () => {
    poser(meuble('lit160'));
    useScanStore.getState().reglerMeuble('t-lit160', 'Modele', 'lit180');
    expect(lu()).toMatchObject({ modele: 'lit180', width: 1.86 });
    useScanStore.getState().undo();
    expect(lu()).toMatchObject({ modele: 'lit160', width: 1.66 });
  });

  it('un meuble remplacé n’emporte pas les choix de l’ancien', () => {
    poser(meuble('canape3', { attributes: ['Housse:cuir', 'SofaType:lShaped'] }));
    useScanStore.getState().remplacerMeuble('t-canape3', catalogItem('canapeCourbe')!);
    expect(lu().attributes).toEqual(['SofaType:lShaped']);
  });
});

it('une grande famille se lit par rayons, sans perdre ni répéter un article', () => {
  for (const f of CATALOGUE) {
    const tous = articlesDeLaFamille(f);
    const ranges = rayonsDe(f.name, tous).flatMap((r) => r.articles);
    expect(ranges.map((i) => i.key).sort()).toEqual([...new Set(tous.map((i) => i.key))].sort());
  }
  const sejour = CATALOGUE.find((f) => f.name === 'Séjour')!;
  expect(rayonsDe('Séjour', articlesDeLaFamille(sejour)).map((r) => r.nom).slice(0, 2)).toEqual(['Canapés', 'Fauteuils et poufs']);
});
