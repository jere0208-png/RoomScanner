/**
 * UN OBJET PRIS EN MAIN N'EST JAMAIS PERDU — superviseur, 02/01/2027 : mur touché dans
 * « Décorer » depuis le plan, juste après une idée posée ; la maquette se monte neuve, la
 * main arrivait avant elle, et le tableau n'était nulle part. Deux chemins le perdaient :
 * la vue pas encore là, et un lot parti avant qu'on le prenne. Le Swift ne tourne pas ici :
 * on lit ses deux règles, et la doublure du banc les rejoue.
 */
import { readFileSync } from 'fs';
import { join } from 'path';

const swift = readFileSync(join(__dirname, '../modules/react-native-room-scan/ios/RoomScanVisite.swift'), 'utf8');
const regie = swift.slice(swift.indexOf('final class RoomScanVisiteRegie'), swift.indexOf('final class RoomScanVisiteManager'));

test('la régie ne laisse tomber aucun ordre quand la vue n’est pas encore montée', () => {
  expect(regie).not.toMatch(/parCle\(cle\)\?\./);
  for (const ordre of ['tenir', 'bouger', 'lacher', 'estomper']) {
    const corps = regie.slice(regie.indexOf(`func ${ordre}(`)).split('@objc')[0];
    expect(corps).toContain('quandElleEstLa(cle)');
  }
  // Ils partent à l'arrivée de la vue, après sa caméra.
  const arrivee = swift.slice(swift.indexOf('func appliquerEnAttente')).split('\n  }\n')[0];
  expect(arrivee.indexOf('poserOrbite')).toBeLessThan(arrivee.indexOf('geste(vue)'));
});

test('un lot parti avant qu’on prenne l’objet ne le reprend pas', () => {
  const corps = swift.slice(swift.indexOf('private func rendreLesTenus')).split('\n  }\n')[0];
  expect(corps).not.toContain('tenus.removeAll()');
  expect(corps).toMatch(/where t\.pris <= rang/);
  expect(swift).toMatch(/rang: ordreDesPlaces, endormie/);
  expect(swift.slice(swift.indexOf('func tenir(')).split('\n  }\n')[0]).toContain('t.pris = ordreDesPlaces');
});
