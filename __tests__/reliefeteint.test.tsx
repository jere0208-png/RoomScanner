/**
 * LE RELIEF ÉTEINT SE DIT AU DIAGNOSTIC — on monte le vrai écran, on touche
 * « Terminer », on lit ce que l'utilisateur lit et ce que le bouton rouge envoie.
 *
 * Rien ici n'est neuf pour l'ancien code : mêmes gestes, mêmes modules. Un
 * scan sans une seule ancre de maillage y finissait sans un mot pour le
 * particulier, et le diagnostic partait sans rien en dire. Le patron
 * demandait pourquoi l'app ne voyait pas ses coffres, et nous aussi.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Text } from 'react-native';
import { RoomScan } from 'react-native-room-scan';
import TestRenderer, { act } from 'react-test-renderer';
import { Presse } from '../src/components/Presse';
import { ScanScreen } from '../src/screens/ScanScreen';
import { envoyerDiagnostic, instantané } from '../src/diagnostic/envoi';
import { SERVEUR } from '../src/config/serveur';
import { useAccountStore } from '../src/store/accountStore';
import { useScanStore } from '../src/store/scanStore';
import { COFFRES_LUS } from '../src/geometry/coffreLidar';
import { useAstuce } from '../src/ui/astuce';
import { useUsage } from '../src/store/usage';
import { useFinDuScan } from '../src/store/finDuScan';

const SOL = -1.3;
let n = 0;
const surface = (type: string, [ax, az, bx, bz]: number[], bas = 0, haut = 2.5, id = `s${++n}`) => {
  const L = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / L;
  const uz = (bz - az) / L;
  return {
    id, type, length: L, height: haut - bas, confidence: 'high', category: type,
    transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, SOL + (bas + haut) / 2, (az + bz) / 2, 1],
  };
};
const MURS = () => [[0, 0, 4, 0], [4, 0, 4, 3], [4, 3, 0, 3], [0, 3, 0, 0]].map((m) => surface('wall', m));

let arbre: TestRenderer.ReactTestRenderer | null = null;
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
  act(() => useUsage.setState({ modeElec: true }));
});

/** « Terminer », et tout ce qui se lit après. */
async function terminer(releve: object, metier = false): Promise<string> {
  act(() => useUsage.setState({ modeElec: metier }));
  (RoomScan.stop as jest.Mock).mockResolvedValue({
    surfaces: MURS(), objects: [], modelPath: '', energie: { secondes: 134, batterie: 4, thermique: 'frais' }, ...releve,
  });
  act(() => useAstuce.setState({ courante: null, file: [] }));
  act(() => useFinDuScan.getState().fermer());
  act(() => {
    useScanStore.getState().reset();
    useScanStore.setState({ saves: [], screen: 'scan', scanning: true, paused: false, processing: false } as never);
  });
  act(() => {
    arbre = TestRenderer.create(<ScanScreen />);
  });
  const bouton = arbre!.root
    .findAllByType(Presse)
    .find((x) => x.findAllByType(Text).some((t) => t.props.children === 'Terminer'))!;
  await act(async () => {
    await bouton.props.onPress();
  });
  const a = useAstuce.getState();
  const fin = useFinDuScan.getState().fin;
  return [...[a.courante, ...a.file].map((x) => x?.texte), fin?.titre, fin?.phrase, fin?.precision].filter(Boolean).join('\n');
}

const RIEN = { ancres: 0, faces: 0, sommets: 0, classe: false };
const PLEIN = { ancres: 12, faces: 4000, sommets: 2100, classe: true };
const eteint = {
  maillage: RIEN,
  mesures: { secondes: 134, relief: { par: 'personne', eteint: 'appareil', ancresMax: 0 }, images: {} },
};

/** Le patron, 31/12/2026 : la page de fin présente le plan ; les mesures vivent dans le diagnostic. */
it('sans maillage, ou venu trop tard, la page de fin n’en dit rien', async () => {
  for (const releve of [eteint, { mesures: { ...eteint.mesures, maillageAbsent: 'retard' } }]) {
    expect(await terminer(releve)).not.toMatch(/relief/i);
    expect(await terminer(releve, true)).not.toMatch(/relief/i);
    expect(useFinDuScan.getState().fin).not.toBeNull();
  }
});

it('le bouton rouge envoie le compte : personne, zéro ancre, et la raison', async () => {
  await terminer(eteint);
  const scan = (await instantané()).dernierScan as Record<string, any>;
  expect(scan?.maillage?.ancres).toBe(0);
  expect(scan.mesures.relief).toMatchObject({ par: 'personne', eteint: 'appareil', ancresMax: 0 });
  // De « Terminer » au plan.
  expect(scan.attentePlan).toBeGreaterThanOrEqual(0);
});

/** Le patron compare ces nombres à la cote prise au mètre : ils doivent arriver tels quels au serveur. */
it('le bouton rouge emporte l’avancée au haut de chaque baie, dans les deux matières', async () => {
  const matiere = { vus: 210, relief: 9, dessusDesBaies: 6, points: 4000 };
  const lecture = {
    murs: 4, mursNonOrientes: 0, carreaux: 640, accord: 5, maillage: matiere, profondeur: matiere,
    baies: [{ maillage: [null, 2, 3, 1], profondeur: [null, 4, 141, 139] }, { maillage: [], profondeur: [] }],
  };
  await terminer({ maillage: PLEIN, mesures: { ...eteint.mesures, lecture } });
  useAccountStore.setState({ compte: { id: 'c1', prenom: 'Sam', methode: 'email' }, jeton: 'jeton-de-test' });
  const vraieUrl = SERVEUR.url;
  SERVEUR.url = 'https://serveur.exemple';
  const corps: FormData[] = [];
  const vraiFetch = global.fetch;
  global.fetch = jest.fn(async (_: unknown, init: { body: FormData }) => {
    corps.push(init.body);
    return { json: async () => ({ ok: true }) };
  }) as never;
  try {
    expect(await envoyerDiagnostic({ message: 'coffre : 14 cm', videos: [], gestes: [] })).toBe('envoye');
  } finally {
    global.fetch = vraiFetch;
    SERVEUR.url = vraieUrl;
    useAccountStore.setState({ compte: null, jeton: null });
  }
  const fd = corps[0] as unknown as { getParts?: () => { fieldName: string; string: string }[]; get?: (n: string) => string };
  const journal = JSON.parse(fd.getParts ? fd.getParts().find((x) => x.fieldName === 'journal')!.string : fd.get!('journal'));
  expect(journal.instant.dernierScan.mesures.lecture.baies).toEqual(lecture.baies);
});

it('un rideau tiré devant la fenêtre ne pose pas de coffre au plan ; un coffre, si', async () => {
  const profil = (forme: (v: number) => number) => {
    const ecarts = Array.from({ length: 50 }, (_, i) => forme(-0.1 + (i + 0.5) * 0.02));
    return { pas: 0.02, depuis: -0.1, oriente: true, ecarts, nombres: ecarts.map(() => 12) };
  };
  const coffres = async (forme: (v: number) => number) => {
    await terminer({
      surfaces: [...MURS(), surface('window', [1, 0, 2.2, 0], 0.95, 2.1, 'f')],
      maillage: PLEIN,
      dessus: { f: profil(forme) },
    });
    return useScanStore.getState().openings.map((o) => o.coffre ?? 0);
  };
  const vrai = (v: number) => (v < 0 ? -12 : v < 0.24 ? 14 : 0);
  // Livré éteint pour la fenêtre (`COFFRES_LUS.parLaBaie`) : même un vrai coffre ne se pose pas par elle.
  expect(await coffres(vrai)).toEqual([0]);
  COFFRES_LUS.parLaBaie = true;
  try {
    expect(await coffres((v) => (v < 0.18 ? 11 : 0))).toEqual([0]);
    expect((await coffres(vrai))[0]).toBeCloseTo(0.24);
  } finally { COFFRES_LUS.parLaBaie = false; }
});
