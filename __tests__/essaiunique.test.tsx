/**
 * L'ESSAI SUR UN VRAI IPHONE SERA UNIQUE : le fichier qu'on en reçoit doit
 * suffire. Un relevé tel que le natif le rend, la vraie fin de scan, la vraie
 * page « Diagnostic du plan » ; puis on relit le fichier joint. Chaque nombre
 * de la liste de `docs/qualite/scan.md` y est, et le natif l'écrit sous ce nom.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { readFileSync } from 'fs';
import { join } from 'path';
import React from 'react';
import { NativeModules } from 'react-native';
import { RoomScan, type ScanResult } from 'react-native-room-scan';
import TestRenderer, { act } from 'react-test-renderer';
import { useRoomScan } from '../src/native/useRoomScan';
import { DiagnosticPlanScreen } from '../src/screens/DiagnosticPlanScreen';
import { useScanStore } from '../src/store/scanStore';
import { usePannes } from '../src/ui/journalPannes';

const lire = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');
const natif = (f: string) => lire(`modules/react-native-room-scan/ios/${f}.swift`);

const surface = (id: string, type: string, ax: number, az: number, bx: number, bz: number, h = 2.5) => {
  const L = Math.hypot(bx - ax, bz - az);
  const [x, z] = [(bx - ax) / L, (bz - az) / L];
  return { id, type, length: L, height: h, confidence: 'high', category: type,
    transform: [x, 0, z, 0, 0, 1, 0, 0, -z, 0, x, 0, (ax + bx) / 2, h / 2, (az + bz) / 2, 1] };
};
/** Un coffre de 20 cm d'avancée et 25 de haut sur une baie de 2 m, le mur nu au-dessus : le long, la hauteur, l'avancée (mm). */
const coffre = () => {
  const p: number[] = [];
  for (let x = -1100; x <= 1100; x += 20) {
    for (let y = 0; y <= 600; y += 20) p.push(x, y, Math.abs(x) <= 1000 && y <= 250 ? 200 : 0);
    if (Math.abs(x) <= 1000) for (let d = 20; d < 200; d += 20) p.push(x, 0, d);
  }
  return p;
};

const RELEVE = {
  surfaces: [
    surface('n', 'wall', 0, 0, 4, 0), surface('e', 'wall', 4, 0, 4, 3), surface('s', 'wall', 4, 3, 0, 3), surface('o', 'wall', 0, 3, 0, 0),
    { ...surface('baie', 'window', 1, 0, 3, 0, 2.1), parentId: 'n' },
  ],
  objects: [], modelPath: '', passages: 1,
  energie: { secondes: 148 },
  abords: { baie: { profondeur: coffre(), moyens: [], maillage: [], regard: { champ: 76, pres: 52, lent: 41, lus: 2000, faibles: 300 } } },
  mesures: {
    secondes: 148,
    photos: { prises: 17, filees: 57, calmes: 9, pose: 16.7, tenuePire: 7, travailPire: 85, vues: [{ lumiere: 0.4, file: 2.9 }] },
    lecture: { baies: [{ maillage: [null, 207], profondeur: [-55, 216] }], passages: 2 },
    reprises: {
      interrompu: true,
      reunion: 'gardee',
      passages: [{ coupe: true, commun: 3.4, travers: 0, memes: 2, contraires: 1, porte: [3, 9] }],
      mondes: 1, erreur: 'invalidRoomLocation', ensemble: true, reconnus: 100,
      raccord: { issue: 'retrouve', attente: 1.8, points: 5200, origine: { saut: 2, tour: 1, trou: 0.4, duree: 62, doute: true, faits: [{ a: 3.2, quoi: 'relief', vaut: 0 }, { a: 3.6, quoi: 'trou', vaut: 4 }] } },
      retours: [{ cause: 'fond', absence: 31, retrouve: true, saut: 4, suivi: [{ etat: 'relocalise', a: 0.2 }, { etat: 'normal', a: 3.1 }] }],
    },
  },
} as unknown as ScanResult;

/** Le fichier que la page joint au courrier, après un vrai « Terminer ». */
async function leFichierRecu(): Promise<Record<string, any>> {
  let commandes!: ReturnType<typeof useRoomScan>;
  const Sonde = () => ((commandes = useRoomScan()), null);
  (RoomScan.stop as jest.Mock).mockResolvedValueOnce(RELEVE);
  let arbre!: TestRenderer.ReactTestRenderer;
  act(() => {
    useScanStore.getState().reset();
    useScanStore.getState().beginScan();
    useScanStore.setState({ screen: 'scan', scanning: true } as never);
    arbre = TestRenderer.create(<Sonde />);
  });
  await act(async () => { await commandes.stop(); });
  act(() => arbre.unmount());
  const composeMailTexte = jest.fn(async (..._: string[]) => 'sent');
  (NativeModules as Record<string, unknown>).RoomScanSupport = { composeMailTexte };
  const { saves } = useScanStore.getState();
  act(() => {
    useScanStore.setState({ screen: 'diagnostic', diagnosticId: saves[0]!.id });
    arbre = TestRenderer.create(<DiagnosticPlanScreen />);
  });
  const bouton = arbre.root.findAll((n) => n.props.accessibilityLabel === 'Envoyer le diagnostic' && typeof n.props.onPress === 'function', { deep: false })[0]!;
  await act(async () => { await bouton.props.onPress(); });
  act(() => arbre.unmount());
  return JSON.parse(composeMailTexte.mock.calls[0]![4]!);
}

/** Ce qu'il faut pour trancher, et le fichier natif qui l'écrit ; `null` : l'app le tire des points, dans `reliefs.ts`. */
const ATTENDU: Record<string, [chemin: string, natif: string | null][]> = {
  'flou réel': [
    ['mesures.photos.vues.0.file', 'RoomScanPhotoMur'], ['mesures.photos.prises', 'RoomScanPhotoMur'], ['mesures.photos.filees', 'RoomScanPhotoMur'],
    ['mesures.photos.calmes', 'RoomScanPhotoMur'], ['mesures.photos.pose', 'RoomScanPhotoMur'],
  ],
  'retour après une autre app': [
    ['mesures.reprises.interrompu', 'RoomScanManager'], ['mesures.reprises.reunion', 'RoomScanManager'],
    ['mesures.reprises.retours.0.absence', 'RoomScanRetour'], ['mesures.reprises.retours.0.retrouve', 'RoomScanRetour'],
    ['mesures.reprises.retours.0.saut', 'RoomScanRetour'], ['mesures.reprises.retours.0.suivi.1.etat', 'RoomScanRetour'],
  ],
  ouvertures: [
    ['mesures.reprises.passages.0.memes', 'RoomScanReperes'], ['mesures.reprises.passages.0.contraires', 'RoomScanReperes'],
    ['mesures.reprises.passages.0.commun', 'RoomScanReperes'], ['mesures.reprises.passages.0.travers', 'RoomScanReperes'],
  ],
  'pièce suivante': [
    ['mesures.reprises.raccord.issue', 'RoomScanManager'], ['mesures.reprises.raccord.attente', 'RoomScanManager'], ['mesures.reprises.raccord.points', 'RoomScanManager'],
    ['mesures.reprises.raccord.origine.saut', 'RoomScanRaccord'], ['mesures.reprises.raccord.origine.tour', 'RoomScanRaccord'], ['mesures.reprises.raccord.origine.trou', 'RoomScanRaccord'],
    ['mesures.reprises.raccord.origine.doute', 'RoomScanRaccord'], ['mesures.reprises.raccord.origine.faits.0.quoi', 'RoomScanRaccord'], ['mesures.reprises.raccord.origine.faits.1.a', 'RoomScanRaccord'], ['mesures.reprises.raccord.origine.faits.1.vaut', 'RoomScanRaccord'],
    ['mesures.reprises.mondes', 'RoomScanManager'], ['mesures.reprises.erreur', 'RoomScanManager'], ['mesures.reprises.ensemble', 'RoomScanManager'],
    ['mesures.reprises.reconnus', 'RoomScanManager'], ['mesures.reprises.passages.0.porte.0', 'RoomScanReperes'],
  ],
  coffre: [
    ['reliefs.hauts.mesures.0.etat', null], ['reliefs.hauts.mesures.0.avance', null], ['reliefs.hauts.mesures.0.hauteur', null],
    ['reliefs.hauts.mesures.0.regard.champ', 'RoomScanAbords'], ['reliefs.hauts.mesures.0.regard.lent', 'RoomScanAbords'],
    ['mesures.lecture.baies.0.profondeur.1', 'RoomScanLecture'],
  ],
};
const suivre = (o: any, chemin: string) => chemin.split('.').reduce((x, k) => x?.[k], o);
const nomDe = (chemin: string) => chemin.split('.').filter((k) => !/^\d+$/.test(k)).pop()!;

describe('le diagnostic d’un scan interrompu une fois suffit à trancher', () => {
  let recu: Record<string, any>;
  beforeAll(async () => { recu = await leFichierRecu(); });
  afterAll(() => { delete (NativeModules as Record<string, unknown>).RoomScanSupport; });

  it.each(Object.keys(ATTENDU))('%s : chaque nombre est dans le fichier joint', (quoi) => {
    const absents = ATTENDU[quoi]!.filter(([c]) => suivre(recu.journal.dernierScan, c) === undefined).map(([c]) => c);
    expect(absents).toEqual([]);
  });

  it('ils y arrivent tels que mesurés, et le coffre y a sa vraie avancée', () => {
    const d = recu.journal.dernierScan;
    expect(d.mesures.reprises).toEqual((RELEVE.mesures as any).reprises);
    expect(d.mesures.photos).toEqual((RELEVE.mesures as any).photos);
    expect(d.reliefs.hauts.mesures[0]).toMatchObject({ etat: 'coffre', avance: 200 });
  });

  it('le natif les écrit sous ces noms-là, et la page de qualité les cite', () => {
    const page = lire('docs/qualite/scan.md');
    const essai = page.slice(page.indexOf('## L’essai unique'));
    for (const [chemin, fichier] of Object.values(ATTENDU).flat()) {
      const nom = nomDe(chemin);
      if (fichier) expect([nom, natif(fichier).includes(`"${nom}":`) || natif(fichier).includes(`"${nom}"]`)]).toEqual([nom, true]);
      expect([nom, essai.includes(`\`${nom}\``)]).toEqual([nom, true]);
    }
  });

  it('le scan d’après l’efface : il s’envoie avant d’en refaire un', () => {
    usePannes.getState().noterScan({ secondes: 12 });
    expect(usePannes.getState().dernierScan?.mesures).toBeUndefined();
  });
});
