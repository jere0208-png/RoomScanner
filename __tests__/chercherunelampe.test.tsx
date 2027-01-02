/**
 * ON CHERCHE UNE LAMPE PARMI LES MEUBLES, ET ON LA TROUVE — défaut 10 du débutant
 * (01/01/2027) : « lustre », « applique » répondaient « Aucun meuble à ce nom »
 * alors que l'app en a quarante. Et les mots de tous les jours : « table de nuit »
 * ne trouvait pas le chevet.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));
import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { CATALOGUE, CATALOG_ITEMS, famillesDuMeuble } from '../src/geometry/catalogue';
import { FurnitureSheet, matchItem, rangerLaRecherche } from '../src/screens/result/FurnitureSheet';

let t: TestRenderer.ReactTestRenderer | null = null;
beforeEach(() => jest.useFakeTimers());
afterEach(() => { act(() => t?.unmount()); t = null; jest.useRealTimers(); });
const onLampes = jest.fn();
const ouvrir = (quete: string, avec = true, famille: string | null = null) => {
  onLampes.mockClear();
  act(() => { t = TestRenderer.create(<FurnitureSheet visible quete={quete} onQuete={() => {}} onClose={() => {}} onPick={() => {}} familleConseillee={famille} onLampes={avec ? onLampes : undefined} />); });
};
/** Ce qu'on lit : l'espace insécable qui retient « des murs » se lit comme une autre. */
const mots = () => t!.root.findAllByType(Text).map((n) => [n.props.children].flat(9).join('')).join(' | ').replace(/\u00A0/g, ' ');
const carte = () => t!.root.findAll((n) => typeof n.type !== 'string' && /^Choisir une lampe/.test(n.props.accessibilityLabel ?? '') && !!n.props.onPress)[0];

describe('le nom d’une lampe', () => {
  it.each([
    ['lustre', 'Lustres et suspensions'], ['Lustres', 'Lustres et suspensions'], ['suspension', 'Lustres et suspensions'], ['lustre salon', 'Lustres et suspensions'],
    ['plafonnier', 'Plafonniers'], ['plafonier', 'Plafonniers'],
    ['applique', 'Appliques'], ['appliques murales', 'Appliques'], ['aplique', 'Appliques'],
    ['spot', 'Spots'], ['spots encastrés', 'Spots'], ['rail', 'Spots'],
    ['ruban led', 'Rubans lumineux'], ['luminaire', 'Lampes du plafond et des murs'], ['lampe', 'Lampes du plafond et des murs'], ['éclairage', 'Lampes du plafond et des murs'], ['ampoule', 'Lampes du plafond et des murs'],
  ])('« %s » montre « %s », et y mène', (quete, titre) => {
    ouvrir(quete);
    expect(mots()).toContain(titre);
    expect(mots()).not.toContain('Aucun meuble à ce nom');
    act(() => carte().props.onPress());
    expect(onLampes).toHaveBeenCalledTimes(1);
  });

  it('ouvert sur la cuisine aussi : pas de « Rien dans Cuisine »', () => {
    ouvrir('applique', true, 'Cuisine');
    expect(carte()).toBeTruthy();
    expect(mots()).not.toMatch(/Rien dans|Aucun meuble/);
  });

  it.each(['', 'canapé', 'table', 'lampe de chevet', 'lampe de bureau', 'lampadaire', 'plante', 'verre', 'disque', 'barre', 'sport', 'fauteuil suspendu', 'zzz'])('« %s » ne fait pas surgir les lampes du plafond', (quete) => {
    ouvrir(quete);
    expect(carte()).toBeUndefined();
  });

  it('on remplace un meuble : une lampe du plafond n’en est pas un', () => {
    ouvrir('lustre', false);
    expect(carte()).toBeUndefined();
    expect(mots()).toContain('Aucun meuble à ce nom');
  });
});

const trouve = (q: string) =>
  rangerLaRecherche(CATALOGUE.map((famille) => ({ famille, trouves: famille.items.filter((i) => matchItem(i, q, famillesDuMeuble(i.key).join(' '))) })).filter((r) => r.trouves.length), q).flatMap((r) => r.trouves.map((i) => i.key));

describe('les mots de tous les jours', () => {
  it.each([
    ['table de nuit', 'chevet'], ['tables de nuit', 'chevet'], ['table de chevet', 'chevet'], ['chaise de bureau', 'fauteuilBureau'],
    ['table de salle à manger', 'tableRepas'], ['lit 2 places', 'lit140'], ['lit deux places', 'lit140'], ['lit une place', 'lit90'], ['sommier', 'lit140'],
    ['semainier', 'commode'], ['chiffonnier', 'commode'], ['bahut', 'buffet'], ['enfilade', 'buffet'], ['range-chaussures', 'meubleChaussures'],
    ['glace', 'miroir'], ['pendule', 'horloge'], ['frigidaire', 'frigo'], ['plan de travail', 'meubleBas'], ['ballon d’eau chaude', 'cumulus'],
    ['salon de jardin', 'canapeJardin'], ['chaise longue', 'transat'], ['bbq', 'barbecue'], ['plancha', 'barbecue'], ['table à repasser', 'planche'],
    ['malle', 'coffreJouets'], ['écran plat', 'tv'], ['canapé-lit', 'canapeConvertible'], ['lit cabane', 'litEnfant'], ['table de maquillage', 'coiffeuse'],
    ['mange-debout', 'tableHaute'], ['comptoir', 'ilotRepas'], ['meuble sous vasque', 'meubleVasque'], ['porte-serviettes', 'porteServiettes'],
    ['bergère', 'fauteuilOreilles'], ['guéridon', 'boutCanape'], ['écritoire', 'secretaire'], ['repose-pied', 'pouf'], ['étagère à vin', 'caveVin'], ['porte-bouteilles', 'caveVin'],
  ])('« %s » trouve %s, parmi les premiers', (quete, cle) => {
    expect(CATALOG_ITEMS.some((i) => i.key === cle)).toBe(true);
    expect(trouve(quete).slice(0, 6)).toContain(cle);
  });

  it('« store » ne montre que des stores : pas tout ce qui range (« storage »)', () => {
    expect(trouve('store').filter((k) => !/^store/.test(k))).toEqual([]);
  });

  it('un mot connu ne ramène plus ses faux jumeaux : « glace » n’est pas « place »', () => {
    expect(trouve('glace').some((k) => /^canape/.test(k))).toBe(false);
    expect(trouve('plancha')).not.toContain('planche');
  });
});
