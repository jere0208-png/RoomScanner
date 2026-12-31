/**
 * LE STOCKAGE PLEIN SE DIT, ET CE QU'ON PARTAGE NE RESTE PAS.
 *
 * - iOS traduit son message : sur un téléphone en français, l'app ne
 *   reconnaissait pas toujours le stockage plein. Le natif rend maintenant
 *   un code qui ne change pas de langue, et la capture d'image le dit aussi.
 * - Les fichiers partagés (le nom et l'adresse d'un client) n'étaient jamais
 *   effacés. Ils s'écrivent dans un dossier à part, vidé au lancement.
 *
 * Le Swift ne se compile pas ici : on vérifie que les gardes sont en place.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { panne } from '../src/ui/panne';

const lire = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');
const IOS = 'modules/react-native-room-scan/ios/';
const partage = lire(`${IOS}RoomScanExport.swift`);
const app = lire('ios/RoomScanner/AppDelegate.swift');

describe('le stockage plein', () => {
  const PLACE = /reste de la place sur le téléphone/;
  // Un message que l'app ne connaît pas : seul le code parle.
  const traduit = 'Impossible d’enregistrer le fichier « Maison.pdf ».';

  it('l’export le reconnaît au code du natif, quel que soit le message', () => {
    expect(panne('export', { code: 'ENOSPC', message: traduit }).message).toMatch(PLACE);
    expect(panne('export', { code: 'WRITE_FAILED', message: traduit }).message).not.toMatch(PLACE);
  });

  it('la capture d’image aussi, par l’erreur d’origine que sa bibliothèque transmet', () => {
    const cause = (domain: string, code: string) => ({
      code: 'EUNSPECIFIED',
      message: traduit,
      userInfo: { NSUnderlyingError: { domain, code } },
    });
    expect(panne('capture', cause('NSPOSIXErrorDomain', '28')).message).toMatch(PLACE);
    expect(panne('capture', { code: 'ENOSPC', message: traduit }).message).toMatch(PLACE);
    // Une autre panne garde la consigne de la capture.
    expect(panne('capture', cause('NSPOSIXErrorDomain', '13')).message).toMatch(/dézoomez/);
    expect(panne('capture', cause('AutreDomaine', '28')).message).toMatch(/dézoomez/);
    expect(panne('capture').message).toMatch(/dézoomez/);
  });

  it('le natif rend ce code pour les deux écritures, à toute profondeur de l’erreur', () => {
    expect(partage.match(/reject\(Self\.codeDEcriture\(error\)/g)).toHaveLength(2);
    expect(partage).not.toContain('reject("WRITE_FAILED"');
    expect(partage).toContain('e.code == NSFileWriteOutOfSpaceError { return "ENOSPC" }');
    expect(partage).toContain('e.code == Int(ENOSPC) { return "ENOSPC" }');
    expect(partage).toContain('e.userInfo[NSUnderlyingErrorKey] as? NSError');
  });
});

describe('ce qu’on partage', () => {
  it('s’écrit dans le dossier « partages », et là seulement', () => {
    expect(partage.match(/url = try Self\.adresseDePartage\(filename\)/g)).toHaveLength(2);
    expect(partage.match(/temporaryDirectory/g)).toHaveLength(1);
    expect(partage).toContain('.appendingPathComponent("partages", isDirectory: true)');
    // Rien ne s'efface autour de la feuille : Mail peut encore lire le fichier.
    expect(partage).not.toContain('removeItem');
  });

  it('s’efface au lancement, avant que l’app démarre', () => {
    const lancement = app.slice(app.indexOf('didFinishLaunchingWithOptions'));
    expect(lancement.indexOf('viderLesPartages()')).toBeGreaterThan(-1);
    expect(lancement.indexOf('viderLesPartages()')).toBeLessThan(lancement.indexOf('factory.startReactNative('));
  });

  it('n’efface que ce que l’app a créé : ce dossier, et les vidéos orphelines du diagnostic', () => {
    const menage = app.slice(app.indexOf('private func viderLesPartages()'), app.indexOf('@main'));
    expect(menage.match(/removeItem/g)).toHaveLength(2);
    expect(menage).toContain('fm.removeItem(at: tmp.appendingPathComponent("partages", isDirectory: true))');
    expect(menage).toContain('where reste.lastPathComponent.hasPrefix("echoplan-seg-")');
    // Le même nom que celui que le diagnostic donne à ses vidéos.
    expect(lire(`${IOS}RoomScanDiagnostic.swift`)).toContain('"echoplan-seg-\\(UUID().uuidString).mp4"');
  });
});
