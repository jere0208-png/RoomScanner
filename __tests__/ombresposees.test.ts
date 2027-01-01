/**
 * L'ombre portée des meubles tient dans un seul maillage que l'œil ne dessine pas.
 */
import { readFileSync } from 'fs';

describe('l’ombre portée et les métaux, côté iPhone', () => {
  const swift = readFileSync('modules/react-native-room-scan/ios/RoomScanVisite.swift', 'utf8');
  const meubles = swift.slice(swift.indexOf('private static func noeudsDesMeubles('), swift.indexOf('private static func jourDesSommets('));
  test('aucun lot de couleur ne porte ombre : un seul maillage la porte, et pas en visite', () => {
    expect(meubles).toContain('n.castsShadow = false');
    expect(meubles).toContain('if let porteur = ombre.noeud() { out.append(porteur) }');
    expect(swift).toContain('ombrePortee: c.baies.isEmpty)');
  });
  test('l’œil ne dessine pas le porteur d’ombre', () => {
    expect(swift).toContain('n.categoryBitMask = HORS_DE_L_OEIL');
    expect(swift).toContain('cam.categoryBitMask = ~RoomScanVisite.HORS_DE_L_OEIL');
  });
  test('un métal reflète la pièce, sans lampe ni image ; le tain d’un miroir reste à part', () => {
    expect(swift).toContain('metal > 0.3, metal < 0.99, [0, 7].contains(code)');
    const reflet = swift.slice(swift.indexOf('static let nuanceurMetal'), swift.indexOf('"""', swift.indexOf('static let nuanceurMetal') + 60));
    expect(reflet).toContain('reflect(');
    expect(reflet).not.toMatch(/texture|sampler/);
  });
  test('un objet tenu emmène son ombre avec lui', () => {
    expect(swift).toContain('noeudsDesMeubles(s.flux, ambres: [], choix: choix, ombrePortee: true)');
  });
});
