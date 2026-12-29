/**
 * LE SCAN NE GASPILLE NI LE FIL PRINCIPAL NI LES IMAGES D'ARKIT — revue
 * « performance du scan ».
 *
 * Côté natif (lu dans les sources, qu'on ne compile pas ici) : l'analyse du
 * direct quitte le fil principal, la caméra n'est lue qu'une fois par mise à
 * jour, et le releveur de couleurs ne retient plus la prise ARKit entière
 * pendant son relevé.
 */
import { readFileSync } from 'fs';
import { join } from 'path';

const lire = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('le natif ménage le fil principal et les images d’ARKit', () => {
  const manager = lire('modules/react-native-room-scan/ios/RoomScanManager.swift');
  const couleurs = lire('modules/react-native-room-scan/ios/RoomScanTexture.swift');

  it('l’analyse du direct tourne sur une file de fond, une à la fois, et revient au fil principal', () => {
    expect(manager).toContain('private let fileDuDirect = DispatchQueue(');
    expect(manager).toMatch(/guard !analyseEnCours, Date\(\)\.timeIntervalSince\(lastLiveEmit\) > 0\.5/);
    expect(manager).toMatch(/fileDuDirect\.async \{[\s\S]*?analyserLeDirect\([\s\S]*?DispatchQueue\.main\.async/);
    // Un relevé quitté ou recommencé ne reçoit pas l'analyse d'avant.
    expect(manager).toMatch(/guard self\.generationReleve == generation, !self\.abandonne/);
  });

  it('une seule lecture de la caméra par mise à jour du direct', () => {
    const debut = manager.indexOf('func captureSession(_ session: RoomCaptureSession, didUpdate room: CapturedRoom)');
    const fin = manager.indexOf('static func analyserLeDirect(');
    const corps = manager.slice(debut, fin);
    expect(corps.match(/\.currentFrame/g)).toHaveLength(1);
    expect(corps).toContain('autoreleasepool');
  });

  it('le releveur de couleurs ne garde que la caméra, l’image et la profondeur', () => {
    expect(couleurs).not.toContain('init?(frame: ARFrame)');
    expect(couleurs).toContain('init?(camera: ARCamera, image b: CVPixelBuffer, donnees: ARDepthData)');
    const tick = couleurs.slice(couleurs.indexOf('private func tick()'), couleurs.indexOf('private static func lire('));
    expect(tick).not.toContain('session.currentFrame');
  });
});
