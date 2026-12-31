/**
 * STOCKAGE PLEIN : LA PHOTO D'UN MUR NE DISPARAÎT PLUS SANS UN MOT.
 *
 * Lecture « robustesse » : l'écriture ratée répondait `nil`, comme une
 * annulation. On quittait le chantier en croyant la photo sur le plan.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { useAlerte } from '../src/ui/alerte';
import { prendreUnePhoto } from '../src/ui/photos';

const lire = (...p: string[]) => readFileSync(join(__dirname, '..', ...p), 'utf8');
const raison = (code: string, message: string) => Object.assign(new Error(message), { code });

beforeEach(() => useAlerte.setState({ courante: null, file: [] }));

it('une photo prise ou annulée passe telle quelle, sans message', async () => {
  const prise = { path: '/p.jpg', asset: 'A' };
  expect(await prendreUnePhoto(async () => prise)).toBe(prise);
  expect(await prendreUnePhoto(async () => null)).toBeNull();
  expect(useAlerte.getState().courante).toBeNull();
});

it.each([
  ['perdue', false],
  ['dans-les-photos', true],
])('pas de place (%s) : on le dit, et on dit où elle est', async (mot, dedans) => {
  const rendu = await prendreUnePhoto(async () => {
    throw raison('PHOTO_ECRITURE', mot);
  });
  expect(rendu).toBeNull();
  const dit = useAlerte.getState().courante!;
  expect(dit.message).toMatch(/plus assez de place/);
  expect(/dans vos Photos/.test(dit.message ?? '')).toBe(dedans);
  // Le mot du natif ne s'affiche jamais.
  expect(dit.message).not.toContain('perdue');
});

it('une autre panne n’accuse pas le stockage', async () => {
  await prendreUnePhoto(async () => {
    throw new Error('autre');
  });
  expect(useAlerte.getState().courante?.message).not.toMatch(/place/);
});

it('les deux boutons passent par là', () => {
  for (const f of ['src/screens/ResultScreen.tsx', 'src/components/WallElevation.tsx']) {
    expect(lire(f).match(/RoomScan\.takePhoto\(\)/g)).toHaveLength(1);
    expect(lire(f)).toContain('prendreUnePhoto(() => RoomScan.takePhoto())');
  }
});

/* Le Swift ne se compile pas ici : on lit son code, sans ses commentaires. */
it('le natif distingue l’échec de l’annulation, et tente quand même les Photos', () => {
  const code = lire('modules', 'react-native-room-scan', 'ios', 'RoomScanPhoto.swift')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
  const prise = code.slice(code.indexOf('didFinishPickingMediaWithInfo'), code.indexOf('imagePickerControllerDidCancel'));
  expect(code).toContain('reject?("PHOTO_ECRITURE"');
  const archive = prise.indexOf('self.archiver(fait.donnees)');
  expect(archive).toBeGreaterThan(0);
  // L'échec se rend APRÈS l'archivage, pas à sa place.
  expect(prise.indexOf('self.rater(dansLesPhotos: id != nil)')).toBeGreaterThan(archive);
  expect(code.slice(code.indexOf('private func save('))).toContain('return (chemin: nil, donnees: data)');
});
