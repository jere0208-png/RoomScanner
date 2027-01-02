/**
 * UN MOT D'ACCUEIL NE REMPLACE JAMAIS LA RÉPONSE À UN GESTE — refusé par le
 * superviseur design (2/01/2027) : la pièce posée à côté du plan disait quoi en
 * faire, et « Votre premier plan est prêt. » a pris sa place.
 */
import { astuce, useAstuce } from '../src/ui/astuce';

const st = () => useAstuce.getState();
const suite = () => {
  const dits: string[] = [];
  while (st().courante) {
    dits.push(st().courante!.texte);
    st().fermer();
  }
  return dits;
};
const accueil = () => astuce('Bienvenue', { fete: true, accueil: true });
beforeEach(() => useAstuce.setState({ courante: null, file: [], retenue: false }));

it.each([
  ['une réponse qui reste', { reste: true, famille: 'pieceACote' }],
  ['une réponse simple', {}],
  ['une réponse qui s’annule', { action: { label: 'Annuler', faire: () => {} } }],
])('%s est à l’écran : l’accueil attend derrière', (_, options) => {
  astuce('Réponse', options);
  accueil();
  expect(st().courante!.texte).toBe('Réponse');
  expect(suite()).toEqual(['Réponse', 'Bienvenue']);
});

it.each([
  ['qui reste', { reste: true, famille: 'pieceACote' }],
  ['simple', {}],
  ['qui s’annule', { action: { label: 'Annuler', faire: () => {} } }],
  ['d’une pièce', { famille: 'piece' }],
])('l’accueil est à l’écran : la réponse %s passe devant tout de suite', (_, options) => {
  accueil();
  astuce('Réponse', options);
  expect(st().courante!.texte).toBe('Réponse');
});

it('une réponse de plus passe encore devant l’accueil qui attend', () => {
  astuce('Un');
  accueil();
  astuce('Deux');
  astuce('Trois', { reste: true });
  expect(suite()).toEqual(['Un', 'Deux', 'Trois', 'Bienvenue']);
});

it('seul, il se dit', () => {
  accueil();
  expect(suite()).toEqual(['Bienvenue']);
});

it('le premier plan enregistré se dit comme un accueil', () => {
  const source = require('fs').readFileSync(require.resolve('../src/screens/ResultScreen.tsx'), 'utf8');
  expect(source).toMatch(/astuce\('Votre premier plan est prêt\.', \{[^}]*accueil: true/);
});
