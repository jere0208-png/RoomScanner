/**
 * LA VUE 3D DE L'EXPORT, SANS REPÈRES.
 *
 * Relevé du patron : « dans la page export PDF, le bloc vue 3D, enlève les
 * repères sur le modèle présenté ».
 *
 * Une perspective se montre au client : aucun repère d'appareil n'y part. La
 * pastille qui les rallumait a quitté l'écran avec « Personnaliser les vues »
 * (choix du patron : alléger).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ecran = readFileSync(join(__dirname, '..', 'src', 'screens', 'ExportScreen.tsx'), 'utf8');

describe('la vue 3D de l’export', () => {
  it('part toujours sans repères, et sans pastille pour les rallumer', () => {
    expect(ecran).toContain('reperes3D: false,');
    expect(ecran).not.toContain('setReperes3D');
  });
});
