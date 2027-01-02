/**
 * TOUTE LA CUISINE SUIT SA COULEUR — défaut 9 du débutant (01/01/2027) : une
 * cuisine recolorée, et le lave-vaisselle resté en bois au milieu.
 *
 * Le juge lit le MODÈLE, jamais une liste de clés : un article dont la façade est
 * en bois tant que personne ne l'a teinte ne doit plus montrer ce bois dans une
 * pièce accordée. Un appareil ajouté demain au catalogue sera jugé de même.
 */
import type { ObjectData } from 'react-native-room-scan';
import { accordDuMeuble, AMBIANCES } from '../src/geometry/ambiances';
import { CATALOGUE } from '../src/geometry/catalogue';
import { modeleDe } from '../src/geometry/modeles3d';
import { TEINTES } from '../src/geometry/teintes';

const article = (nom: string) => CATALOGUE.find((f) => f.name === nom)!.items.map((i) => ({ category: i.category, modele: i.key, width: i.w, depth: i.d, height: i.h }) as ObjectData);
const couleurs = (o: ObjectData, teinte?: string) =>
  modeleDe({ id: 'x', category: o.category, modele: o.modele, width: o.width, depth: o.depth, height: o.height, cx: 0, cz: 0, yaw: 0, yb: 0, color: teinte } as never).groupes.map((g) => g.couleur);
const dite = (o: ObjectData) => `${o.modele ?? 'relevé'} ${o.category} ${o.height}`;
/** Ce que le scan rend sans modèle : sa catégorie et sa boîte. */
const RELEVES = (['dishwasher', 'oven', 'stove', 'sink', 'storage'] as const).map((category) => ({ category, width: 0.6, depth: 0.6, height: 0.9 }) as ObjectData);

describe.each(AMBIANCES.filter((a) => a.palette).map((a) => [a.nom, a.palette!] as const))('ambiance %s', (_n, p) => {
  it.each(['Cuisine', 'Salle d’eau'])('%s : ce qui était de bois prend la teinte de la pièce', (famille) => {
    const usage = famille === 'Cuisine' ? 'cuisine' : 'sdb';
    // Le bois qu'une teinte recouvre : une façade. Un pied, une planche à découper gardent le leur.
    const facadeEnBois = (o: ObjectData) => couleurs(o).includes(TEINTES.chene) && !couleurs(o, '#010203').includes(TEINTES.chene);
    const restent = [...article(famille), ...(usage === 'cuisine' ? RELEVES : [])].filter((o) => facadeEnBois(o) && !accordDuMeuble(o, p, usage));
    expect(restent.map(dite)).toEqual([]);
  });

  it('les appareils encastrés ont la façade de leurs voisins, et pas une autre', () => {
    for (const modele of ['lv', 'lv45', 'frigoEncastre', 'fourBas', 'colonneFour', 'plaque', 'evier', 'meubleBas'])
      expect([modele, accordDuMeuble(article('Cuisine').find((o) => o.modele === modele)!, p, 'cuisine')?.teinte]).toEqual([modele, p.facade]);
    for (const o of RELEVES) expect([o.category, accordDuMeuble(o, p, 'cuisine')?.teinte]).toEqual([o.category, p.facade]);
    // Dans un séjour ouvert aussi : ce sont des appareils de cuisine où qu'ils soient.
    for (const o of RELEVES.slice(0, 4)) expect([o.category, accordDuMeuble(o, p, 'sejour')?.teinte]).toEqual([o.category, p.facade]);
  });

  it('un appareil qui se voit tel quel garde son inox, son verre, son émail', () => {
    for (const modele of ['frigo', 'frigoUs', 'congelateur', 'microOndes', 'caveVin', 'hotte', 'hotteInclinee']) expect([modele, accordDuMeuble(article('Cuisine').find((o) => o.modele === modele)!, p, 'cuisine')]).toEqual([modele, null]);
    for (const modele of ['lavabo', 'baignoire', 'wc', 'll', 'sl']) expect([modele, accordDuMeuble(article('Salle d’eau').find((o) => o.modele === modele)!, p, 'sdb')]).toEqual([modele, null]);
  });
});
