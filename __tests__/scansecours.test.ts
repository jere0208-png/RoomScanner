/**
 * LE SCAN COUPÉ NET REVIENT — des développeurs rapportent que RoomPlan ferme
 * l'app en plein balayage (iOS 27.0 à 27.2). Un premier relevé ne laissait
 * alors rien : le brouillon ne s'écrit que s'il y a des murs, et ils n'arrivent
 * qu'à « Terminer ».
 *
 * Le fichier, lui, se déroule en vrai Swift (`tools/essais-swift/secours.swift`).
 * Ici : la relecture, le « Reprendre » de l'accueil, et qu'une copie abîmée ne
 * bloque rien.
 */
const mockMagasin = new Map<string, string>();
const mockPrendre = jest.fn(async (): Promise<string | null> => null);
const mockEffacer = jest.fn();
let mockDisquePlein = false;

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockMagasin.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    if (mockDisquePlein) throw new Error('disque plein');
    mockMagasin.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockMagasin.delete(k);
  }),
}));
jest.mock('react-native-room-scan', () => ({
  RoomScan: { prendreLeSecours: () => mockPrendre(), effacerLeSecours: () => mockEffacer() },
  scanEvents: { addListener: jest.fn(() => ({ remove: jest.fn() })) },
}));

import * as fs from 'fs';
import * as path from 'path';
import { ecrirePlansMaintenant, lacherLaCopie, useScanStore, type BrouillonScan } from '../src/store/scanStore';

const CLE = 'roomscanner.brouillon.v1';
const st = () => useScanStore.getState();
const AT = 1_800_000_000_000;

const surface = (id: string, cx: number, cz: number, length: number, alongZ = false, type = 'wall') => ({
  id,
  type,
  length,
  height: type === 'wall' ? 2.5 : 2.04,
  confidence: 'medium',
  transform: alongZ
    ? [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, cx, type === 'wall' ? 1.25 : 1.02, cz, 1]
    : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, cx, type === 'wall' ? 1.25 : 1.02, cz, 1],
});
/** Une chambre de 4 m sur 3, sa porte et son lit. */
const chambre = (p = '', d = 0) => ({
  surfaces: [
    surface(`${p}n`, 2 + d, d, 4),
    surface(`${p}s`, 2 + d, 3 + d, 4),
    surface(`${p}o`, d, 1.5 + d, 3, true),
    surface(`${p}e`, 4 + d, 1.5 + d, 3, true),
    surface(`${p}porte`, 1 + d, 3 + d, 0.83, false, 'door'),
  ],
  objects: [
    {
      id: `${p}lit`, category: 'bed', width: 1.4, height: 0.5, depth: 2, confidence: 'high',
      transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 2 + d, 0.25, 1.1 + d, 1],
    },
  ],
});
const copie = (x: object = {}) => JSON.stringify({ at: AT, sections: [], sols: [], trajet: [1, 1, 2, 1.5, 3, 2], ...chambre(), ...x });
const surLeDisque = () => {
  const b = mockMagasin.get(CLE);
  return b ? (JSON.parse(b) as BrouillonScan) : null;
};

beforeEach(() => {
  mockMagasin.clear();
  mockPrendre.mockReset().mockResolvedValue(null);
  mockEffacer.mockClear();
  mockDisquePlein = false;
  st().reset();
  useScanStore.setState({ brouillon: null, scanning: false, saves: [] });
});

describe('à la relance', () => {
  it('la pièce revient par « Reprendre », et passe sur le disque avant toute chose', async () => {
    mockPrendre.mockResolvedValue(copie());
    await st().loadSaves();
    const b = st().brouillon!;
    expect(b.at).toBe(AT);
    expect(b.walls).toHaveLength(4);
    expect(b.openings).toHaveLength(1);
    expect(b.rooms).toHaveLength(1);
    expect(b.objects.map((o) => o.category)).toEqual(['bed']);
    expect(surLeDisque()?.walls).toHaveLength(4);
    // Rien n'est entré en bibliothèque : c'est l'accueil qui propose.
    expect(st().saves).toHaveLength(0);
    st().reprendreBrouillon();
    expect(st().screen).toBe('result');
    expect(st().walls).toHaveLength(4);
    expect(st().dirty).toBe(true);
  });

  it('le même plan que si l’on avait touché « Terminer »', async () => {
    mockPrendre.mockResolvedValue(copie());
    await st().loadSaves();
    const b = st().brouillon!;
    st().finalize({ modelPath: '', ...chambre(), sections: [], sols: [] } as never);
    const nu = (l: { a: unknown; b: unknown; id: string }[]) => l.map((w) => [w.id, w.a, w.b]);
    expect(nu(b.walls)).toEqual(nu(st().walls));
    expect(nu(b.openings)).toEqual(nu(st().openings));
    expect(b.rooms.map((r) => r.name)).toEqual(st().rooms.map((r) => r.name));
  });

  it('deux passages de la même pièce, après une pause, n’en font qu’une', async () => {
    const [un, deux] = [chambre('a'), chambre('b', 0.02)];
    mockPrendre.mockResolvedValue(
      copie({ surfaces: [...un.surfaces, ...deux.surfaces], objects: [...un.objects, ...deux.objects] }),
    );
    await st().loadSaves();
    const b = st().brouillon!;
    expect(b.rooms).toHaveLength(1);
    expect(b.walls).toHaveLength(4);
    expect(b.openings).toHaveLength(1);
    expect(b.objects).toHaveLength(1);
  });

  /*
    L'IPHONE REFUSE DE RÉUNIR : ses passages arrivent bout à bout, d'une copie ou
    de « Terminer ». Une pause peut glisser de vingt centimètres.
  */
  it.each([0.05, 0.12, 0.2])('une pièce coupée puis finie, et la voisine, glissées de %s m : rien en double', (d) => {
    const une = [surface('an', 2, 0, 4), surface('ao', 0, 1, 2, true)];
    const finie = chambre('b', d);
    const voisine = [
      surface('cn', 5.6 + d, d, 3), surface('cs', 5.6 + d, 3 + d, 3),
      surface('co', 4.1 + d, 1.5 + d, 3, true), surface('ce', 7.1 + d, 1.5 + d, 3, true),
    ];
    st().finalize({
      modelPath: '', sections: [], sols: [], surfaces: [...une, ...finie.surfaces, ...voisine], objects: finie.objects,
    } as never);
    expect(st().rooms).toHaveLength(2);
    expect(st().walls.length).toBeLessThanOrEqual(9);
    const long = st().walls.reduce((s, w) => s + Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z), 0);
    // Quatorze mètres autour de la première, neuf de plus pour la voisine.
    expect(Math.abs(long - 23)).toBeLessThan(1);
    expect(st().openings).toHaveLength(1);
    expect(st().objects).toHaveLength(1);
  });

  it('un brouillon déjà là passe devant (la copie : voir `copieetbrouillon`)', async () => {
    mockPrendre.mockResolvedValue(copie());
    await st().loadSaves();
    const premier = surLeDisque();
    useScanStore.setState({ brouillon: null });
    await st().loadSaves();
    expect(st().brouillon).toEqual(premier);
    expect(surLeDisque()).toEqual(premier);
    // Son écriture se finit ici, pas pendant l'épreuve d'après.
    ecrirePlansMaintenant();
    await new Promise((r) => setTimeout(r, 20));
  });
});

describe('l’étage ou la pièce coupés retrouvent leur plan', () => {
  /** Le rez-de-chaussée, enregistré ou non, puis le scan qui s'y ajoute, et l'app qui se ferme. */
  const panne = async (x: { range: boolean; genre: 'etage' | 'complement'; refait?: boolean }) => {
    st().finalize({ modelPath: '', ...chambre(), sections: [], sols: [] } as never);
    useScanStore.setState(x.range ? { currentSaveId: 'p1', dirty: false, client: 'C' } : { currentSaveId: null, dirty: true });
    const range = {
      id: 'p1', name: 'Maison', createdAt: Date.now() - 9000, updatedAt: Date.now() - 9000, modelPath: null, client: 'C',
      walls: st().walls, openings: st().openings, objects: st().objects, rooms: st().rooms, cleDuReleve: st().cleDuReleve ?? undefined,
    };
    if (x.genre === 'etage') st().scannerUnEtage(1);
    else st().setComplement(true);
    st().setScanning(true, x.refait);
    await new Promise((r) => setTimeout(r, 20));
    // Le processus meurt : il ne reste que le disque.
    const disque = [...mockMagasin];
    st().reset();
    await new Promise((r) => setTimeout(r, 20));
    disque.forEach(([k, v]) => mockMagasin.set(k, v));
    useScanStore.setState({ brouillon: null, scanning: false, saves: [] });
    mockPrendre.mockResolvedValue(copie({ ...chambre('h', 7), at: Date.now() + 10_000 }));
    if (x.range) {
      mockMagasin.set('roomscanner.scan.v2.p1', JSON.stringify(range));
      mockMagasin.set('roomscanner.index.v2', JSON.stringify(['p1']));
    }
    await st().loadSaves();
    if (x.range) expect(st().saves.map((s) => s.id)).toEqual(['p1']);
    return st().brouillon;
  };
  const niveaux = () => [...new Set(st().walls.map((w) => w.niveau ?? 0))].sort();

  it.each([true, false])('l’étage se pose sur son rez-de-chaussée (enregistré : %s)', async (range) => {
    const b = await panne({ range, genre: 'etage' });
    expect(b?.ajout?.genre).toBe('etage');
    expect(b?.saveId).toBe(range ? 'p1' : undefined);
    expect(surLeDisque()?.ajout?.niveau).toBe(1);
    st().reprendreBrouillon();
    expect(niveaux()).toEqual([0, 1]);
    expect(st().walls).toHaveLength(8);
    expect(st().rooms).toHaveLength(2);
    expect(st().currentSaveId).toBe(range ? 'p1' : null);
    // Sur le disque, le plan porte l'étage : une seconde panne ne le remettrait pas.
    expect(surLeDisque()?.walls).toHaveLength(8);
    expect(surLeDisque()?.ajout).toBeUndefined();
    st().undo();
    expect(niveaux()).toEqual([0]);
  });

  it('la pièce se pose à côté de son plan, sans rien y toucher', async () => {
    const b = await panne({ range: true, genre: 'complement' });
    const avant = b!.walls.map((w) => [w.id, w.a, w.b]);
    st().reprendreBrouillon();
    expect(st().walls).toHaveLength(8);
    expect(st().rooms).toHaveLength(2);
    expect(st().walls.slice(0, 4).map((w) => [w.id, w.a, w.b])).toEqual(avant);
  });

  it('un étage refait ne s’ajoute pas à celui qu’il remplace', async () => {
    const b = await panne({ range: true, genre: 'etage', refait: true });
    expect(b?.ajout).toBeUndefined();
    expect(b?.saveId).toBeUndefined();
    expect(b?.walls).toHaveLength(4);
  });

  it('un scan neuf ne garde pas la note du plan d’avant', async () => {
    mockMagasin.set('roomscanner.ajout.v1', JSON.stringify({ at: AT, genre: 'etage', niveau: 1, saveId: 'p1' }));
    st().setScanning(true);
    await new Promise((r) => setTimeout(r, 20));
    expect(mockMagasin.has('roomscanner.ajout.v1')).toBe(false);
  });
});

describe('une copie abîmée ne bloque rien', () => {
  const murs = chambre().surfaces;
  it.each<[string, () => Promise<string | null>]>([
    ['coupée', async () => copie().slice(0, 200)],
    ['vide', async () => ''],
    ['d’un autre monde', async () => '42'],
    ['sans surfaces', async () => JSON.stringify({ at: AT })],
    ['aux matrices folles', async () => copie({ surfaces: murs.map((s) => ({ ...s, transform: [null, 1] })) })],
    ['aux murs sans longueur', async () => copie({ surfaces: murs.map((s) => ({ ...s, length: 0 })) })],
    ['que le natif refuse', async () => Promise.reject(new Error('non'))],
  ])('%s', async (_nom, rendre) => {
    mockPrendre.mockImplementation(rendre);
    await st().loadSaves();
    expect(st().brouillon).toBeNull();
    expect(st().lectureEnCours).toBe(false);
    expect(st().savesCharges).toBe(true);
    expect(surLeDisque()).toBeNull();
  });

  it('un natif qui ne répond pas laisse l’accueil s’ouvrir', async () => {
    jest.useFakeTimers();
    try {
      mockPrendre.mockImplementation(() => new Promise(() => {}));
      const lu = st().loadSaves();
      await jest.advanceTimersByTimeAsync(5000);
      await lu;
      expect(st().lectureEnCours).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('la fin normale efface la copie', () => {
  it('une fois le plan sur le disque, pas avant', async () => {
    jest.useFakeTimers();
    try {
      st().finalize({ modelPath: '', ...chambre() } as never);
      lacherLaCopie();
      await jest.advanceTimersByTimeAsync(300);
      expect(mockEffacer).not.toHaveBeenCalled();
      await jest.advanceTimersByTimeAsync(2000);
      expect(mockEffacer).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('disque plein, elle reste', async () => {
    jest.useFakeTimers();
    try {
      mockDisquePlein = true;
      st().finalize({ modelPath: '', ...chambre() } as never);
      lacherLaCopie();
      await jest.advanceTimersByTimeAsync(3000);
      expect(mockEffacer).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('le natif', () => {
  const ios = (f: string) =>
    fs.readFileSync(path.join(__dirname, '..', 'modules', 'react-native-room-scan', 'ios', f), 'utf8');
  /** Une fonction, de sa première ligne à la suivante au même retrait. */
  const corps = (s: string, debut: string) => {
    const i = s.indexOf(debut);
    expect(i).toBeGreaterThan(-1);
    return s.slice(i, s.indexOf('\n  }\n', i));
  };
  const m = ios('RoomScanManager.swift');

  it('le pont expose les deux méthodes', () => {
    expect(ios('RoomScan.m')).toContain('RCT_EXTERN_METHOD(prendreLeSecours:');
    expect(ios('RoomScan.m')).toContain('RCT_EXTERN_METHOD(effacerLeSecours)');
    expect(ios('RoomScanModule.swift')).toContain('@objc func prendreLeSecours(');
    expect(ios('RoomScanModule.swift')).toContain('@objc func effacerLeSecours()');
  });

  it('abandonner l’efface ; pause, « Terminer » et panne la mettent à jour', () => {
    expect(corps(m, 'func abandonner()')).toMatch(/secours\.fermer\(\)\s+secours\.effacer\(\)/);
    for (const f of ['func pause()', 'func stop(resolve', 'didEndWith data: CapturedRoomData']) {
      expect(corps(m, f)).toContain('copierLePassageQuiFinit()');
    }
    // Rien ne se calcule sur le fil principal : la sérialisation est dans la fermeture.
    expect(corps(m, 'private func copierLeReleve()')).toContain('secours.ecrire { Self.copieDe(');
  });

  it('un plantage ne coupe le relief que si la règle le dit', () => {
    const g = ios('RoomScanRelief.swift');
    expect(g).toMatch(/if RegleDuRelief\.renonceApresPlantage\([^)]*\) \{\s+regle\.renoncer\("plantage"\)/);
    expect(corps(g, 'func arreter()')).toContain('removeObject(forKey: Self.CLE_PLANTAGES)');
  });
});
