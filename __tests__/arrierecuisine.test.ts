/**
 * UNE ARRIÈRE-CUISINE N'EST PAS UNE CUISINE — testeur « documents » du tour 1 :
 * un cellier de 2,46 m² nommé « Cellier / arrière-cuisine » se contrôlait comme
 * une cuisine, « 0 socle sur 3 exigés — il en manque 3 », parce que le mot
 * « cuisine » se lisait dans « arrière-cuisine ».
 */
import { checkElectrical, estCuisine, roomUse } from '../src/geometry/nfc15100';

describe('l’arrière-cuisine', () => {
  it.each(['Cellier / arrière-cuisine', 'Arrière-cuisine', 'arriere cuisine', 'Arrière Cuisine 2'])(
    '« %s » est un cellier',
    (nom) => {
      expect(roomUse(nom)).toBe('autre');
      expect(estCuisine(nom)).toBe(false);
      // Même quand le scan y a vu une cuisine : le nom donné prime.
      expect(estCuisine(nom, 'kitchen', true)).toBe(false);
    },
  );

  it.each(['Cuisine et arrière-cuisine', 'Cuisine avec cellier', 'Cuisine', 'Kitchenette'])('« %s » reste une cuisine', (nom) => {
    expect(estCuisine(nom)).toBe(true);
  });

  it('un séjour ouvert sur l’arrière-cuisine garde sa cuisine', () => {
    expect(estCuisine('Séjour-cuisine et arrière-cuisine')).toBe(true);
    expect(roomUse('Séjour-cuisine et arrière-cuisine')).toBe('sejour');
  });

  it('un petit cellier n’est pas en défaut de socles de cuisine', () => {
    const piece = { id: 'c', name: 'Cellier / arrière-cuisine', area: 2.46, wallIds: ['m'] };
    const constats = checkElectrical([piece], [], new Map([['m', ['c']]]));
    expect(constats.filter((i) => i.severity === 'alerte')).toEqual([]);
  });
});
